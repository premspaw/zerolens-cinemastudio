import { execFile } from 'node:child_process';
import { mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import ffprobe from 'ffprobe-static';
import { fetchAllowedProxyResource } from '../utils/safeProxy.js';
import { VIVIX_MAX_MOTION_BYTES, VIVIX_MAX_MOTION_SECONDS, VIVIX_MODEL_ID, VIVIX_RESOLUTION } from '../../src/config/vivixVideo.js';

const API = 'https://api.vivix.ai/v1';
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_BASE64_LENGTH = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;
const runProbe = promisify(execFile);

const requestError = (status, message) => Object.assign(new Error(message), { status });

export function vivixCdnUrl(value) {
  if (typeof value === 'string' && value.trim()) {
    try {
      const url = new URL(value.trim());
      const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
      const isPublicHost = Boolean(
        host
        && host.includes('.')
        && net.isIP(host) === 0
        && host !== 'localhost'
        && !host.endsWith('.localhost')
        && !host.endsWith('.local')
        && !host.endsWith('.internal')
      );
      if (
        url.protocol === 'https:'
        && !url.username
        && !url.password
        && (!url.port || url.port === '443')
        && isPublicHost
      ) {
        return url.href;
      }
      console.warn('[Vivix] Rejected unsafe media URL:', `${url.protocol}//${url.host}${url.pathname}`);
    } catch {
      console.warn('[Vivix] Rejected unparseable media URL');
    }
  } else {
    console.warn('[Vivix] Missing media URL in API response');
  }
  throw requestError(502, 'Vivix returned an invalid media URL.');
}

function imageMime(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (bytes.toString('ascii', 4, 8) === 'ftyp' && /^(heic|heix|hevc|hevx)$/.test(bytes.toString('ascii', 8, 12))) return 'image/heic';
  throw requestError(415, 'Vivix keyframes must be JPEG, PNG, WebP, or HEIC images.');
}

async function readImage(source, loadMedia) {
  if (source.startsWith('data:')) {
    const separator = source.indexOf(',');
    const header = source.slice(0, separator);
    const encoded = source.slice(separator + 1);
    if (separator < 0 || !/^data:image\/(jpeg|png|webp|heic);base64$/i.test(header)) {
      throw requestError(415, 'The keyframe is not a supported image.');
    }
    if (encoded.length > MAX_BASE64_LENGTH) throw requestError(413, 'A Vivix keyframe must be 10 MB or smaller.');
    return Buffer.from(encoded, 'base64');
  }
  const { buffer } = await loadMedia(source, { maxBytes: MAX_IMAGE_BYTES });
  return buffer;
}

const isWebmFile = (buffer) => buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
    && buffer.subarray(0, 64).includes(Buffer.from('webm'));
const isMp4File = (buffer) => buffer.toString('ascii', 4, 8) === 'ftyp';

async function probeDuration(buffer, demuxer, kind) {
  const directory = await mkdtemp(join(tmpdir(), 'vivix-reference-'));
  const input = join(directory, 'input');
  try {
    await writeFile(input, buffer);
    const { stdout } = await runProbe(ffprobe.path || 'ffprobe', [
      '-v', 'error', '-protocol_whitelist', 'file', '-f', demuxer,
      '-show_entries', 'format=duration:stream=codec_type',
      '-of', 'json', input,
    ], { timeout: 8000, maxBuffer: 64 * 1024, windowsHide: true });
    const { format, streams } = JSON.parse(stdout);
    const duration = Number(format?.duration);
    if (!streams?.some(({ codec_type }) => codec_type === kind) || !(duration > 0 && duration <= VIVIX_MAX_MOTION_SECONDS)) {
      throw requestError(422, `Each Vivix ${kind} reference must be 15 seconds or shorter.`);
    }
    return duration;
  } catch (error) {
    if (error.status) throw error;
    throw requestError(422, `The ${kind} reference could not be read.`);
  } finally {
    await rm(input, { force: true });
    await rmdir(directory);
  }
}

async function inspectMotion(buffer) {
  const isWebm = isWebmFile(buffer);
  if (!isMp4File(buffer) && !isWebm) throw requestError(415, 'Motion references must be MP4, MOV, or WebM.');
  const duration = await probeDuration(buffer, isWebm ? 'matroska' : 'mov', 'video');
  if (isWebm) return { duration, mime: 'video/webm', ext: 'webm' };
  const isMov = buffer.toString('ascii', 8, 12) === 'qt  ';
  return { duration, mime: isMov ? 'video/quicktime' : 'video/mp4', ext: isMov ? 'mov' : 'mp4' };
}

function audioFormat(buffer) {
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE') return ['wav', 'audio/wav', 'wav'];
  if (buffer.toString('ascii', 0, 3) === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)) return ['mp3', 'audio/mpeg', 'mp3'];
  if (isMp4File(buffer)) return ['mov', 'audio/mp4', 'm4a'];
  if (buffer.toString('ascii', 0, 4) === 'OggS') return ['ogg', 'audio/ogg', 'ogg'];
  if (isWebmFile(buffer)) return ['matroska', 'audio/webm', 'webm'];
  throw requestError(415, 'Vivix audio references must be MP3, WAV, M4A, OGG, or WebM.');
}

export function createVivixVideoService({
  apiKey,
  fetchImpl = fetch,
  loadMedia = fetchAllowedProxyResource,
} = {}) {
  async function request(path, options = {}) {
    let response;
    try {
      response = await fetchImpl(`${API}${path}`, {
        ...options,
        redirect: 'error',
        headers: { ...options.headers, Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(45000),
      });
    } catch {
      throw requestError(503, 'Vivix could not be reached.');
    }
    const payload = await response.json().catch(() => null);
    if (response.ok && payload?.code === 0 && payload.data) return payload.data;
    if (response.status === 402) throw requestError(503, 'The Vivix workspace balance is unavailable or too low.');
    if (response.status === 401 || response.status === 403) {
      if ([30001, 30009].includes(payload?.code)) throw requestError(422, 'Vivix rejected the shot prompt or keyframe.');
      throw requestError(503, 'The Vivix workspace could not authorize this request.');
    }
    if (response.status === 429) throw requestError(429, 'Vivix is at capacity. Try again shortly.');
    if (response.status === 404) throw requestError(404, 'Vivix could not find the video job.');
    if (payload?.code === 10010) throw requestError(503, 'The selected model is unavailable for this Vivix workspace.');
    if (response.status === 400 || response.status === 415) {
      throw requestError(422, 'Vivix rejected the shot settings or keyframe. Check the images and try again.');
    }
    throw requestError(502, 'Vivix returned an unexpected response.');
  }

  async function uploadImage(source) {
    const bytes = await readImage(source, loadMedia);
    if (bytes.length > MAX_IMAGE_BYTES) throw requestError(413, 'A Vivix keyframe must be 10 MB or smaller.');
    const mime = imageMime(bytes);
    const body = new FormData();
    body.append('file', new Blob([bytes], { type: mime }), `keyframe.${mime.split('/')[1]}`);
    const data = await request('/files/images', { method: 'POST', body });
    return vivixCdnUrl(data.url || data.file_url);
  }

  async function uploadMotionReference(source) {
    const { buffer } = await loadMedia(source, { maxBytes: VIVIX_MAX_MOTION_BYTES });
    return uploadMotionBuffer(buffer);
  }

  async function uploadMotionBuffer(buffer) {
    if (buffer.length > VIVIX_MAX_MOTION_BYTES) throw requestError(413, 'Motion references must be 20 MB or smaller.');
    const { duration, mime, ext } = await inspectMotion(buffer);
    const body = new FormData();
    body.append('file', new Blob([buffer], { type: mime }), `motion.${ext}`);
    const data = await request('/files/videos', { method: 'POST', body });
    return { url: vivixCdnUrl(data.url || data.file_url), duration };
  }

  async function uploadAudioReference(source) {
    const { buffer } = await loadMedia(source, { maxBytes: MAX_IMAGE_BYTES });
    if (buffer.length > MAX_IMAGE_BYTES) throw requestError(413, 'Vivix audio references must be 10 MB or smaller.');
    const [demuxer, mime, ext] = audioFormat(buffer);
    const duration = await probeDuration(buffer, demuxer, 'audio');
    const body = new FormData();
    body.append('file', new Blob([buffer], { type: mime }), `audio.${ext}`);
    const data = await request('/files/audios', { method: 'POST', body });
    return { url: vivixCdnUrl(data.url || data.file_url), duration };
  }

  async function prepareShot({ prompt, duration, aspectRatio, firstFrame, lastFrame, referenceImages = [], videos = [], audios = [], resolution = VIVIX_RESOLUTION }) {
    const base = {
      prompt,
      duration,
      aspect_ratio: aspectRatio,
      resolution,
      output_format: 'mp4',
    };
    if (!firstFrame) {
      const images = await Promise.all(referenceImages.map(uploadImage));
      return {
        ...base,
        ...(images.length ? { ref_images: images.map((url) => ({ url })) } : {}),
        ...(videos.length ? { ref_videos: videos.map(({ url }) => ({ url })) } : {}),
        ...(audios.length ? { ref_audios: audios.map(({ url }) => ({ url })) } : {}),
      };
    }
    const opening = await uploadImage(firstFrame);
    const closing = lastFrame === firstFrame ? opening : lastFrame ? await uploadImage(lastFrame) : null;
    return { ...base, first_frame_image: opening, ...(closing ? { last_frame_image: closing } : {}) };
  }

  async function submitShot(shot, model = VIVIX_MODEL_ID, seed) {
    const data = await request('/videos/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, seed, jobs: [shot] }),
    });
    const jobId = data.results?.[0]?.job_id;
    if (typeof jobId !== 'string' || !/^[\w-]{1,128}$/.test(jobId)) {
      throw requestError(502, 'Vivix did not return a valid video job ID.');
    }
    return jobId;
  }

  const checkShot = (jobId) => request(`/videos/jobs/${encodeURIComponent(jobId)}`);

  return { prepareShot, submitShot, checkShot, uploadMotionReference, uploadMotionBuffer, uploadAudioReference };
}
