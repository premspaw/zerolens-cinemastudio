// server/routes/museVideoRoutes.js
// Express routes for Meta Muse Video 2 (model: "muse-video-2.0")
// Primary provider: Higgsfield API (POST https://api.higgsfield.ai/meta/muse-video-2.0/reference-to-video
//   -> poll GET https://api.higgsfield.ai/requests/{request_id}/status -> download video.url)
// Fallback provider: Meta Direct API (POST /v1/videos) if HF_CREDENTIALS/HF_KEY is not set.
// Supports 4–30s clips, up to 20 images (@Image1..), up to 5 audios (@Audio1..), up to 5 videos (@Video1..).

import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import multer from 'multer';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const execFileAsync = promisify(execFile);

const RATIO_OUTPUT_SIZES = {
  '16:9': { w: 1280, h: 720 },
  '9:16': { w: 720, h: 1280 },
  '4:3': { w: 960, h: 720 },
  '3:4': { w: 720, h: 960 },
  '1:1': { w: 720, h: 720 },
  '21:9': { w: 1680, h: 720 },
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const GENERATED_DIR = path.join(ROOT_DIR, 'public', 'generated');

const DEFAULT_META_BASE_URL = 'https://api.meta.ai/v1';
const HIGGSFIELD_BASE_URL = 'https://api.higgsfield.ai';
const HIGGSFIELD_MUSE_R2V_ENDPOINT = `${HIGGSFIELD_BASE_URL}/meta/muse-video-2.0/reference-to-video`;
const HIGGSFIELD_MUSE_T2V_ENDPOINT = `${HIGGSFIELD_BASE_URL}/meta/muse-video-2.0/text-to-video`;
const HIGGSFIELD_MUSE_EDIT_ENDPOINT = `${HIGGSFIELD_BASE_URL}/meta/muse-video-2.0/edit`;
const MUSE_VIDEO_MODEL = 'muse-video-2.0';
const ALLOWED_RATIOS = new Set(['16:9', '9:16', '4:3', '3:4', '1:1', '21:9', 'auto']);
const HIGGSFIELD_ALLOWED_RATIOS = new Set(['16:9', '9:16', '4:3', '3:4', '1:1', '21:9']);
const ALLOWED_MODERATIONS = new Set(['low', 'auto']);

function getHiggsfieldKey() {
  return (process.env.HF_CREDENTIALS || process.env.HF_KEY || '').trim();
}

function getMetaApiKey() {
  return (
    process.env.META_MUSE_VIDEO_API_KEY ||
    process.env.MUSE_API_KEY ||
    process.env.MODEL_API_KEY ||
    process.env.META_API_KEY ||
    ''
  ).trim();
}

function getMetaBaseUrl() {
  return (
    process.env.META_BASE_URL ||
    process.env.MODEL_API_BASE_URL ||
    DEFAULT_META_BASE_URL
  ).trim().replace(/\/+$/, '');
}

function buildSafetyIdentifier(userId) {
  if (!userId || userId === 'anonymous' || userId === 'guest') return undefined;
  return crypto
    .createHash('sha256')
    .update(`zerolens:${String(userId)}`)
    .digest('hex')
    .slice(0, 32);
}

/**
 * Convert a local path, data URL, or remote HTTP(S) URL into a base64 data URL
 * so Meta's servers never fail with 400 trying to fetch private/localhost URLs.
 */
async function resolveMediaToDataUrl(input, fallbackMime = 'image/jpeg') {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('data:')) {
    return trimmed;
  }

  // Local /uploads/... file on disk
  if (trimmed.startsWith('/uploads/')) {
    const localPath = path.join(ROOT_DIR, 'public', trimmed.replace(/^\/+/, ''));
    if (fs.existsSync(localPath)) {
      const buf = await fs.promises.readFile(localPath);
      const ext = path.extname(localPath).toLowerCase();
      const mime =
        ext === '.png' ? 'image/png' :
        ext === '.webp' ? 'image/webp' :
        ext === '.wav' ? 'audio/wav' :
        ext === '.mp3' ? 'audio/mpeg' :
        ext === '.mp4' ? 'video/mp4' :
        fallbackMime;
      return `data:${mime};base64,${buf.toString('base64')}`;
    }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const resp = await fetch(trimmed, { signal: AbortSignal.timeout(20000) });
      if (!resp.ok) {
        // Fall back to passing the public URL directly if fetch fails
        return trimmed;
      }
      const contentType = (resp.headers.get('content-type') || fallbackMime).split(';')[0].trim();
      const arrBuf = await resp.arrayBuffer();
      const buf = Buffer.from(arrBuf);
      // Keep base64 payloads reasonable (< 12MB); otherwise pass public URL
      if (buf.length > 12 * 1024 * 1024) {
        return trimmed;
      }
      return `data:${contentType};base64,${buf.toString('base64')}`;
    } catch {
      return trimmed;
    }
  }

  return null;
}

async function prepareReferenceImages(rawImages = []) {
  const out = [];
  for (const item of (Array.isArray(rawImages) ? rawImages : []).slice(0, 20)) {
    if (!item) continue;
    if (typeof item === 'object' && item.file_id) {
      out.push({ file_id: String(item.file_id) });
      continue;
    }
    const raw = typeof item === 'string' ? item : item.image_url || item.url;
    if (!raw) continue;
    if (raw.startsWith('file-')) {
      out.push({ file_id: raw });
      continue;
    }
    const resolved = await resolveMediaToDataUrl(raw, 'image/jpeg');
    if (resolved) {
      out.push({ image_url: resolved });
    }
  }
  return out;
}

/**
 * Normalize an uploaded voice sample (audio OR video clip like .mp4/.mov/.webm/.m4a/.ogg)
 * into a clean 16-bit PCM WAV (<= 15s, 24kHz mono) so Meta Muse Video 2's @Audio1
 * voice cloning never rejects browser recordings or video clips.
 */
async function normalizeAudioToWavDataUrl(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Fast-path: already a compact WAV or MP3 data URL (< 6 MB)
  if (/^data:audio\/(wav|wave|x-wav|mpeg|mp3);base64,/i.test(trimmed) && trimmed.length < 8 * 1024 * 1024) {
    return trimmed;
  }

  const tmpId = `muse_aud_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const inPath = path.join(os.tmpdir(), `${tmpId}_in`);
  const outPath = path.join(os.tmpdir(), `${tmpId}_out.wav`);

  try {
    let inputBuf = null;
    if (trimmed.startsWith('data:')) {
      const b64 = trimmed.split(',')[1] || '';
      inputBuf = Buffer.from(b64, 'base64');
    } else if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/generated/')) {
      const localPath = path.join(ROOT_DIR, 'public', trimmed.replace(/^\/+/, ''));
      if (fs.existsSync(localPath)) {
        inputBuf = await fs.promises.readFile(localPath);
      }
    } else if (/^https?:\/\//i.test(trimmed)) {
      const resp = await fetch(trimmed, { signal: AbortSignal.timeout(20000) });
      if (resp.ok) {
        inputBuf = Buffer.from(await resp.arrayBuffer());
      }
    }

    if (!inputBuf || inputBuf.length === 0) {
      return await resolveMediaToDataUrl(trimmed, 'audio/wav');
    }

    await fs.promises.writeFile(inPath, inputBuf);
    await execFileAsync('ffmpeg', [
      '-y',
      '-i', inPath,
      '-vn',
      '-t', '15',
      '-ac', '1',
      '-ar', '24000',
      '-c:a', 'pcm_s16le',
      outPath,
    ], { timeout: 30000 });

    const outBuf = await fs.promises.readFile(outPath);
    return `data:audio/wav;base64,${outBuf.toString('base64')}`;
  } catch (err) {
    console.warn('[museVideoRoutes] ffmpeg audio normalization fallback:', err?.message);
    return await resolveMediaToDataUrl(trimmed, 'audio/wav');
  } finally {
    await fs.promises.unlink(inPath).catch(() => {});
    await fs.promises.unlink(outPath).catch(() => {});
  }
}

async function prepareReferenceAudios(rawAudios = []) {
  const out = [];
  for (const item of (Array.isArray(rawAudios) ? rawAudios : []).slice(0, 5)) {
    if (!item) continue;
    if (typeof item === 'object' && item.file_id) {
      out.push({ file_id: String(item.file_id) });
      continue;
    }
    const raw = typeof item === 'string' ? item : item.audio_url || item.url;
    if (!raw) continue;
    if (raw.startsWith('file-')) {
      out.push({ file_id: raw });
      continue;
    }
    const resolved = await normalizeAudioToWavDataUrl(raw);
    if (resolved) {
      out.push({ audio_url: resolved });
    }
  }
  return out;
}

async function uploadBufferToMetaFiles(buf, filename, mimeType, apiKey, baseUrl) {
  const form = new FormData();
  form.append('purpose', 'user_data');
  form.append('file', new Blob([buf], { type: mimeType }), filename);

  const resp = await fetch(`${baseUrl}/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.id) {
    throw new Error(data?.error?.message || `Meta Files API upload failed (${resp.status})`);
  }
  return data.id;
}

/**
 * Normalize an uploaded driving/motion reference video to Meta Muse Video 2's strict rules:
 * - Exact output dimensions for the target ratio (padded so the whole body stays in frame)
 * - Exact 24 fps, rotation applied to pixels (no rotation metadata), H.264 + stereo AAC, <= 30s
 * Then upload to Meta Files API to obtain a clean file_id.
 */
async function normalizeAndUploadVideoForMuse(rawInput, targetRatio, apiKey, baseUrl) {
  const size = RATIO_OUTPUT_SIZES[targetRatio] || RATIO_OUTPUT_SIZES['9:16'];
  const tmpId = `muse_ref_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const inPath = path.join(os.tmpdir(), `${tmpId}_in.mp4`);
  const outPath = path.join(os.tmpdir(), `${tmpId}_out.mp4`);

  try {
    let inputBuf = null;
    if (rawInput.startsWith('data:')) {
      const b64 = rawInput.split(',')[1] || '';
      inputBuf = Buffer.from(b64, 'base64');
    } else if (rawInput.startsWith('/uploads/') || rawInput.startsWith('/generated/')) {
      const localPath = path.join(ROOT_DIR, 'public', rawInput.replace(/^\/+/, ''));
      if (fs.existsSync(localPath)) {
        inputBuf = await fs.promises.readFile(localPath);
      }
    } else if (/^https?:\/\//i.test(rawInput)) {
      const resp = await fetch(rawInput, { signal: AbortSignal.timeout(30000) });
      if (resp.ok) {
        inputBuf = Buffer.from(await resp.arrayBuffer());
      }
    }

    if (!inputBuf || inputBuf.length === 0) {
      return /^https?:\/\//i.test(rawInput) ? { video_url: rawInput } : null;
    }

    await fs.promises.writeFile(inPath, inputBuf);

    // Pad to exact target dimensions so full body stays in frame (Meta Muse Guide Sec 1 & Sec 6),
    // exact 24 fps, stereo 48kHz audio, max 30s, pixel rotation applied cleanly.
    const vf = `scale=${size.w}:${size.h}:force_original_aspect_ratio=decrease,pad=${size.w}:${size.h}:(ow-iw)/2:(oh-ih)/2:black,fps=24,setsar=1`;
    await execFileAsync('ffmpeg', [
      '-y',
      '-i', inPath,
      '-t', '30',
      '-vf', vf,
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-preset', 'fast',
      '-crf', '20',
      '-c:a', 'aac',
      '-ac', '2',
      '-ar', '48000',
      '-b:a', '128k',
      '-movflags', '+faststart',
      '-metadata:s:v:0', 'rotate=0',
      outPath,
    ], { timeout: 60000 });

    const outBuf = await fs.promises.readFile(outPath);
    const fileId = await uploadBufferToMetaFiles(outBuf, `${tmpId}.mp4`, 'video/mp4', apiKey, baseUrl);
    return { file_id: fileId };
  } finally {
    await fs.promises.unlink(inPath).catch(() => {});
    await fs.promises.unlink(outPath).catch(() => {});
  }
}

async function prepareReferenceVideos(rawVideos = [], targetRatio = '9:16', apiKey = '', baseUrl = '') {
  const out = [];
  for (const item of (Array.isArray(rawVideos) ? rawVideos : []).slice(0, 5)) {
    if (!item) continue;
    if (typeof item === 'object') {
      if (item.video_id) { out.push({ video_id: String(item.video_id) }); continue; }
      if (item.file_id) { out.push({ file_id: String(item.file_id) }); continue; }
      if (item.video_url) {
        const prepared = await normalizeAndUploadVideoForMuse(String(item.video_url), targetRatio, apiKey, baseUrl);
        if (prepared) out.push(prepared);
        continue;
      }
    }
    const raw = String(item).trim();
    if (!raw) continue;
    if (raw.startsWith('video_')) { out.push({ video_id: raw }); continue; }
    if (raw.startsWith('file-')) { out.push({ file_id: raw }); continue; }
    const prepared = await normalizeAndUploadVideoForMuse(raw, targetRatio, apiKey, baseUrl);
    if (prepared) out.push(prepared);
  }
  return out;
}

function sanitizePromptTags(prompt, { imageCount = 0, audioCount = 0, videoCount = 0, hasPreviousVideo = false } = {}) {
  let clean = String(prompt || '').trim();
  const maxVideoIndex = videoCount + (hasPreviousVideo ? 1 : 0);

  // Meta Muse Video 2 tags (@Image1, @Video1, @Audio1) are case-sensitive.
  // Normalize lowercase/mixed-case tags from Cinema Studio (@image1 -> @Image1)
  // and strip out-of-range tags so Meta never returns 400.
  clean = clean.replace(/@image(\d+)\b/gi, (_, numStr) => {
    const n = Number(numStr);
    return n >= 1 && n <= imageCount ? `@Image${n}` : '';
  });
  clean = clean.replace(/@audio(\d+)\b/gi, (_, numStr) => {
    const n = Number(numStr);
    return n >= 1 && n <= audioCount ? `@Audio${n}` : '';
  });
  clean = clean.replace(/@video(\d+)\b/gi, (_, numStr) => {
    const n = Number(numStr);
    return n >= 1 && n <= maxVideoIndex ? `@Video${n}` : '';
  });

  // Meta rejects "Copy the audio from @Audio1 as is" when previous_video is set
  if (hasPreviousVideo) {
    clean = clean.replace(/Copy the audio from @Audio\d+ as is\.?/gi, '').trim();
  }

  return clean.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Resolve an image/video/audio input (https:// URL, data: URI, or /uploads/ path) into a
 * publicly accessible https:// URL required by Higgsfield's API schema.
 */
async function resolveMediaToPublicUrl(input, storageService, userId = 'anon', kind = 'image', fallbackMime = 'image/jpeg') {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^https:\/\//i.test(trimmed)) {
    return trimmed.replace(/pub-05a4fe33e706492e8d437c36f9a8aa94\.r2\.dev/g, 'cdn.zerolens.in');
  }
  if (/^http:\/\//i.test(trimmed)) {
    return trimmed;
  }

  let buf = null;
  let mime = fallbackMime;
  if (trimmed.startsWith('data:')) {
    const m = trimmed.match(/^data:([^;]+);base64,(.+)$/i);
    if (m) {
      mime = m[1].split(';')[0].trim() || fallbackMime;
      buf = Buffer.from(m[2], 'base64');
    }
  } else if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/generated/')) {
    const localPath = path.join(ROOT_DIR, 'public', trimmed.replace(/^\/+/, ''));
    if (fs.existsSync(localPath)) {
      buf = await fs.promises.readFile(localPath);
      const ext = path.extname(localPath).toLowerCase();
      mime =
        ext === '.png' ? 'image/png' :
        ext === '.webp' ? 'image/webp' :
        ext === '.wav' ? 'audio/wav' :
        ext === '.mp3' ? 'audio/mpeg' :
        ext === '.mp4' ? 'video/mp4' :
        fallbackMime;
    }
  }

  if (!buf || buf.length === 0) return null;

  const ext = (mime.split('/')[1] || (kind === 'video' ? 'mp4' : kind === 'audio' ? 'wav' : 'jpg')).replace(/[^a-z0-9]/gi, '') || 'bin';
  const safeUser = String(userId || 'anon').replace(/[^a-zA-Z0-9_-]/g, '') || 'anon';
  const key = `users/${safeUser}/muse-refs/${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;

  if (typeof storageService?.uploadToR2 === 'function') {
    return await storageService.uploadToR2(buf, key, mime);
  }
  if (typeof storageService?.uploadToGCS === 'function') {
    return await storageService.uploadToGCS(buf, key, mime);
  }
  return null;
}

async function prepareHiggsfieldImages(rawImages = [], storageService, userId) {
  const out = [];
  for (const item of (Array.isArray(rawImages) ? rawImages : []).slice(0, 20)) {
    if (!item) continue;
    const raw = typeof item === 'string' ? item : item.image_url || item.url;
    if (!raw) continue;
    const pubUrl = await resolveMediaToPublicUrl(raw, storageService, userId, 'image', 'image/jpeg');
    if (pubUrl && /^https?:\/\//i.test(pubUrl)) out.push(pubUrl);
  }
  return out;
}

async function prepareHiggsfieldVideos(rawVideos = [], storageService, userId) {
  const out = [];
  for (const item of (Array.isArray(rawVideos) ? rawVideos : []).slice(0, 5)) {
    if (!item) continue;
    const raw = typeof item === 'string' ? item : item.video_url || item.url;
    if (!raw) continue;
    const pubUrl = await resolveMediaToPublicUrl(raw, storageService, userId, 'video', 'video/mp4');
    if (pubUrl && /^https?:\/\//i.test(pubUrl)) out.push(pubUrl);
  }
  return out;
}

async function prepareHiggsfieldAudios(rawAudios = [], storageService, userId) {
  const out = [];
  for (const item of (Array.isArray(rawAudios) ? rawAudios : []).slice(0, 5)) {
    if (!item) continue;
    const raw = typeof item === 'string' ? item : item.audio_url || item.url;
    if (!raw) continue;
    if (/^https?:\/\/.+\.(wav|mp3|m4a|aac|ogg)(\?|$)/i.test(raw)) {
      out.push(raw.replace(/pub-05a4fe33e706492e8d437c36f9a8aa94\.r2\.dev/g, 'cdn.zerolens.in'));
      continue;
    }
    const normalizedDataUrl = await normalizeAudioToWavDataUrl(raw);
    const pubUrl = await resolveMediaToPublicUrl(normalizedDataUrl || raw, storageService, userId, 'audio', 'audio/wav');
    if (pubUrl && /^https?:\/\//i.test(pubUrl)) out.push(pubUrl);
  }
  return out;
}

export default function createMuseVideoRouter(deps = {}) {
  const router = express.Router();
  const { consumeCredits, refundCredits, uploadVideoToSupabase, storageService } = deps;

  const voiceExtractUpload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, os.tmpdir()),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').slice(0, 10) || '.bin';
        cb(null, `muse_vext_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`);
      },
    }),
    limits: { fileSize: 150 * 1024 * 1024 },
  });

  // POST /api/muse-video/extract-voice — strips video and returns ONLY clean 15s 24kHz mono WAV audio
  router.post('/extract-voice', voiceExtractUpload.single('file'), async (req, res) => {
    const uploadedPath = req.file?.path;
    if (!uploadedPath) {
      return res.status(400).json({ error: 'No audio or video file uploaded.' });
    }
    const outPath = `${uploadedPath}_voice.wav`;
    try {
      await execFileAsync('ffmpeg', [
        '-y',
        '-i', uploadedPath,
        '-vn',
        '-t', '15',
        '-ac', '1',
        '-ar', '24000',
        '-c:a', 'pcm_s16le',
        outPath,
      ], { timeout: 45000 });

      const wavBuf = await fs.promises.readFile(outPath);
      if (!wavBuf || wavBuf.length < 100) {
        return res.status(400).json({ error: 'No audible voice track was found in this video.' });
      }
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wavBuf.length));
      return res.send(wavBuf);
    } catch (err) {
      console.error('[museVideoRoutes] /extract-voice error:', err?.message);
      return res.status(422).json({
        error: 'Could not extract audio from this video. Make sure the video has a voice track.',
      });
    } finally {
      await fs.promises.unlink(uploadedPath).catch(() => {});
      await fs.promises.unlink(outPath).catch(() => {});
    }
  });

  // In-memory tracker for active/recent Muse Video 2 jobs (persisted URL + refund guard)
  const jobStore = new Map();

  // Periodically prune old entries (> 2 hours)
  const pruneOldJobs = () => {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const [id, entry] of jobStore.entries()) {
      if (entry.createdAt < cutoff) jobStore.delete(id);
    }
  };

  // POST /api/muse-video/generate & /api/muse-video/edit
  router.post(['/generate', '/edit'], async (req, res) => {
    pruneOldJobs();
    const hfKey = getHiggsfieldKey();
    const useHiggsfield = Boolean(hfKey) && process.env.MUSE_USE_DIRECT_META !== '1';
    const apiKey = getMetaApiKey();
    if (!useHiggsfield && !apiKey) {
      return res.status(503).json({
        error: 'Meta Muse Video 2 is not configured on this server (missing HF_CREDENTIALS / MODEL_API_KEY).',
      });
    }

    const {
      prompt: rawPrompt = '',
      mode = '',
      videoUrl = '',
      sourceVideo = '',
      editVideoUrl = '',
      referenceImages = [],
      referenceAudios = [],
      referenceVideos = [],
      previousVideo = null,
      duration = 10,
      aspectRatio = '9:16',
      ratio,
      moderation,
      userId,
      creditCost = 0,
      folder = 'ugc',
      projectId = 'ugc-studio',
      engineLabel = 'Muse Pro',
    } = req.body || {};

    const rawEditVideo = String(
      editVideoUrl || videoUrl || (typeof sourceVideo === 'string' ? sourceVideo : sourceVideo?.url || sourceVideo?.videoUrl || '') || ''
    ).trim();
    const isEditRequest =
      req.path === '/edit' ||
      String(mode || '').trim().toLowerCase() === 'edit' ||
      Boolean(rawEditVideo);

    if (!String(rawPrompt || '').trim()) {
      return res.status(400).json({ error: 'A video prompt is required.' });
    }

    const isAutoDuration = String(duration || '').trim().toLowerCase() === 'auto';
    const clampedDuration = isAutoDuration
      ? (useHiggsfield ? 10 : 'auto')
      : Math.max(4, Math.min(30, Math.round(Number(duration) || 10)));
    const requestedRatio = String(ratio || aspectRatio || '9:16').trim();
    const safeRatio = ALLOWED_RATIOS.has(requestedRatio) ? requestedRatio : '9:16';
    const hfRatio = HIGGSFIELD_ALLOWED_RATIOS.has(safeRatio) ? safeRatio : '16:9';
    const requestedModeration = typeof moderation === 'string' ? moderation.trim().toLowerCase() : '';
    const safeModeration = ALLOWED_MODERATIONS.has(requestedModeration) ? requestedModeration : undefined;
    const safeFolder = String(folder || 'ugc').trim() || 'ugc';
    const safeProjectId = String(projectId || 'ugc-studio').trim() || 'ugc-studio';
    const safeEngineLabel = String(engineLabel || 'Muse Pro').trim() || 'Muse Pro';

    let chargedAmount = 0;
    const effectiveUserId = req.utilityUser?.id || req.user?.id || userId || null;

    try {
      // ── PATH A: Higgsfield API (Edit: /edit | R2V: /reference-to-video | T2V: /text-to-video) ──
      if (useHiggsfield) {
        const hfImages = await prepareHiggsfieldImages(referenceImages, storageService, effectiveUserId);
        const hfAudios = isEditRequest ? [] : await prepareHiggsfieldAudios(referenceAudios, storageService, effectiveUserId);
        const rawVideosWithPrev = [...(Array.isArray(referenceVideos) ? referenceVideos : [])];
        if (rawEditVideo && !rawVideosWithPrev.includes(rawEditVideo)) {
          rawVideosWithPrev.unshift(rawEditVideo);
        }
        if (previousVideo && rawVideosWithPrev.length < 5) {
          const prevUrl = typeof previousVideo === 'string' ? previousVideo : previousVideo?.video_url || previousVideo?.url;
          if (prevUrl && /^https?:\/\//i.test(prevUrl)) rawVideosWithPrev.push(prevUrl);
        }
        const hfVideos = await prepareHiggsfieldVideos(rawVideosWithPrev, storageService, effectiveUserId);

        const resolvedEditVideoUrl = isEditRequest ? (hfVideos[0] || '') : '';
        if (isEditRequest && !resolvedEditVideoUrl) {
          return res.status(400).json({
            error: 'Muse Video 2.0 Edit requires a valid source video URL.',
          });
        }

        const hasAnyReference = hfImages.length > 0 || hfVideos.length > 0 || hfAudios.length > 0;
        const targetEndpoint = isEditRequest
          ? HIGGSFIELD_MUSE_EDIT_ENDPOINT
          : hasAnyReference
          ? HIGGSFIELD_MUSE_R2V_ENDPOINT
          : HIGGSFIELD_MUSE_T2V_ENDPOINT;

        const safePrompt = sanitizePromptTags(rawPrompt, {
          imageCount: hfImages.length,
          audioCount: hfAudios.length,
          videoCount: hfVideos.length,
          hasPreviousVideo: false,
        }).slice(0, 32000);

        const requestedCredits = Math.max(0, Math.round(Number(creditCost) || 0));
        if (requestedCredits > 0 && effectiveUserId && typeof consumeCredits === 'function') {
          const creditRes = await consumeCredits(effectiveUserId, requestedCredits, isEditRequest ? 'muse_video_2_edit' : 'muse_video_2_generation');
          if (creditRes && creditRes.ok === false) {
            return res.status(402).json({ error: creditRes.error || 'Insufficient credits.' });
          }
          chargedAmount = requestedCredits;
        }

        // Strict schema match (additionalProperties: false on /edit, /reference-to-video, and /text-to-video)
        const hfPayload = isEditRequest
          ? {
              prompt: safePrompt,
              duration: clampedDuration,
              video_url: resolvedEditVideoUrl,
              resolution: '720p',
              aspect_ratio: hfRatio,
              ...(hfImages.length > 0 ? { image_urls: hfImages.slice(0, 20) } : {}),
            }
          : hasAnyReference
          ? {
              prompt: safePrompt,
              duration: clampedDuration,
              resolution: '720p',
              aspect_ratio: hfRatio,
              video_urls: hfVideos,
              ...(hfImages.length > 0 ? { image_urls: hfImages } : {}),
              ...(hfAudios.length > 0 ? { audio_urls: hfAudios } : {}),
            }
          : {
              prompt: safePrompt,
              duration: clampedDuration,
              resolution: '720p',
              aspect_ratio: hfRatio,
            };

        console.log('[museVideoRoutes] Submitting to Higgsfield Muse 2.0:', {
          mode: isEditRequest ? 'edit' : hasAnyReference ? 'reference-to-video' : 'text-to-video',
          endpoint: targetEndpoint,
          duration: hfPayload.duration,
          aspect_ratio: hfPayload.aspect_ratio,
          images: hfImages.length,
          videos: hfVideos.length,
          audios: hfAudios.length,
        });

        const hfResp = await fetch(targetEndpoint, {
          method: 'POST',
          headers: {
            Authorization: `Key ${hfKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(hfPayload),
        });

        const hfData = await hfResp.json().catch(() => ({}));
        if (!hfResp.ok || !hfData?.request_id) {
          if (chargedAmount > 0 && effectiveUserId && typeof refundCredits === 'function') {
            await refundCredits(effectiveUserId, chargedAmount, 'muse_video_2_submit_failed').catch(() => {});
          }
          const errMsg =
            hfData?.detail ||
            hfData?.error?.message ||
            hfData?.message ||
            `Higgsfield Muse Video 2.0 rejected the request (${hfResp.status}).`;
          return res.status(hfResp.status >= 400 && hfResp.status < 500 ? hfResp.status : 502).json({
            error: typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg),
            details: hfData,
          });
        }

        const jobId = hfData.request_id;
        jobStore.set(jobId, {
          createdAt: Date.now(),
          provider: 'higgsfield',
          statusUrl: hfData.status_url || `${HIGGSFIELD_BASE_URL}/requests/${encodeURIComponent(jobId)}/status`,
          userId: effectiveUserId,
          aspectRatio: hfRatio,
          prompt: safePrompt.slice(0, 1000),
          folder: safeFolder,
          projectId: safeProjectId,
          engineLabel: safeEngineLabel,
          chargedAmount,
          refunded: false,
          persistedUrl: null,
          downloading: null,
        });

        return res.json({
          ok: true,
          jobId,
          metaVideoId: jobId,
          provider: 'higgsfield',
          model: MUSE_VIDEO_MODEL,
          status: hfData.status || 'queued',
          progress: 10,
          seconds: String(clampedDuration),
        });
      }

      // ── PATH B: Meta Direct API fallback (when HF_CREDENTIALS is not configured) ──
      const baseUrl = getMetaBaseUrl();
      const preparedImages = await prepareReferenceImages(referenceImages);
      const preparedAudios = await prepareReferenceAudios(referenceAudios);
      const preparedVideos = await prepareReferenceVideos(referenceVideos, safeRatio, apiKey, baseUrl);

      let preparedPrevious = undefined;
      if (previousVideo) {
        if (typeof previousVideo === 'object') {
          if (previousVideo.video_id) preparedPrevious = { video_id: String(previousVideo.video_id) };
          else if (previousVideo.file_id) preparedPrevious = { file_id: String(previousVideo.file_id) };
          else if (previousVideo.video_url) preparedPrevious = { video_url: String(previousVideo.video_url) };
        } else if (typeof previousVideo === 'string') {
          const pv = previousVideo.trim();
          if (pv.startsWith('video_')) preparedPrevious = { video_id: pv };
          else if (pv.startsWith('file-')) preparedPrevious = { file_id: pv };
          else if (/^https?:\/\//i.test(pv)) preparedPrevious = { video_url: pv };
        }
      }

      const safePrompt = sanitizePromptTags(rawPrompt, {
        imageCount: preparedImages.length,
        audioCount: preparedAudios.length,
        videoCount: preparedVideos.length,
        hasPreviousVideo: Boolean(preparedPrevious),
      });

      // Deduct credits if configured
      const requestedCredits = Math.max(0, Math.round(Number(creditCost) || 0));
      if (requestedCredits > 0 && effectiveUserId && typeof consumeCredits === 'function') {
        const creditRes = await consumeCredits(effectiveUserId, requestedCredits, 'muse_video_2_generation');
        if (creditRes && creditRes.ok === false) {
          return res.status(402).json({ error: creditRes.error || 'Insufficient credits.' });
        }
        chargedAmount = requestedCredits;
      }

      const payload = {
        model: MUSE_VIDEO_MODEL,
        prompt: safePrompt,
        duration: clampedDuration,
        ratio: safeRatio,
        resolution: '720p',
      };

      if (preparedImages.length > 0) payload.reference_images = preparedImages;
      if (preparedAudios.length > 0) payload.reference_audios = preparedAudios;
      if (preparedVideos.length > 0) payload.reference_videos = preparedVideos;
      if (preparedPrevious) payload.previous_video = preparedPrevious;
      if (safeModeration) payload.moderation = safeModeration;

      const safetyId = buildSafetyIdentifier(effectiveUserId);
      if (safetyId) payload.safety_identifier = safetyId;

      const metaResp = await fetch(`${baseUrl}/videos`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const metaData = await metaResp.json().catch(() => ({}));
      if (!metaResp.ok) {
        if (chargedAmount > 0 && effectiveUserId && typeof refundCredits === 'function') {
          await refundCredits(effectiveUserId, chargedAmount, 'muse_video_2_submit_failed').catch(() => {});
        }
        const errMsg =
          metaData?.error?.message ||
          metaData?.message ||
          `Meta Muse Video 2 rejected the request (${metaResp.status}).`;
        return res.status(metaResp.status >= 400 && metaResp.status < 500 ? metaResp.status : 502).json({
          error: errMsg,
          code: metaData?.error?.code,
          details: metaData?.error,
        });
      }

      const jobId = metaData.id;
      jobStore.set(jobId, {
        createdAt: Date.now(),
        userId: effectiveUserId,
        aspectRatio: safeRatio === 'auto' ? '16:9' : safeRatio,
        prompt: safePrompt.slice(0, 1000),
        folder: safeFolder,
        projectId: safeProjectId,
        engineLabel: safeEngineLabel,
        chargedAmount,
        refunded: false,
        persistedUrl: null,
        downloading: null,
      });

      return res.json({
        ok: true,
        jobId,
        metaVideoId: jobId,
        provider: 'meta',
        model: metaData.model || MUSE_VIDEO_MODEL,
        status: metaData.status || 'queued',
        progress: metaData.progress || 0,
        size: metaData.size,
        seconds: metaData.seconds || String(clampedDuration),
      });
    } catch (err) {
      if (chargedAmount > 0 && effectiveUserId && typeof refundCredits === 'function') {
        await refundCredits(effectiveUserId, chargedAmount, 'muse_video_2_error').catch(() => {});
      }
      console.error('[museVideoRoutes] /generate error:', err);
      return res.status(500).json({
        error: err?.message || 'Failed to start Meta Muse Video 2 generation.',
      });
    }
  });

  // GET /api/muse-video/status/:jobId
  router.get('/status/:jobId', async (req, res) => {
    const hfKey = getHiggsfieldKey();
    const apiKey = getMetaApiKey();

    const jobId = String(req.params.jobId || '').trim();
    if (!jobId) {
      return res.status(400).json({ error: 'Missing jobId' });
    }

    const tracked = jobStore.get(jobId) || {
      createdAt: Date.now(),
      provider: (hfKey && !jobId.startsWith('video_')) ? 'higgsfield' : 'meta',
      userId: null,
      chargedAmount: 0,
      refunded: false,
      persistedUrl: null,
      downloading: null,
    };

    if (tracked.persistedUrl) {
      return res.json({
        status: 'completed',
        progress: 100,
        videoUrl: tracked.persistedUrl,
        url: tracked.persistedUrl,
        metaVideoId: jobId,
      });
    }

    // ── Poll Higgsfield API ────────────────────────────────────────────────────
    if (tracked.provider === 'higgsfield' || (hfKey && !jobId.startsWith('video_'))) {
      if (!hfKey) {
        return res.status(503).json({ error: 'Higgsfield credentials are not configured.' });
      }
      try {
        const statusUrl = tracked.statusUrl || `${HIGGSFIELD_BASE_URL}/requests/${encodeURIComponent(jobId)}/status`;
        const pollResp = await fetch(statusUrl, {
          headers: { Authorization: `Key ${hfKey}` },
        });
        const pollData = await pollResp.json().catch(() => ({}));
        if (!pollResp.ok) {
          return res.status(pollResp.status).json({
            error: pollData?.error || pollData?.detail || `Failed to check Higgsfield Muse status (${pollResp.status})`,
          });
        }

        const st = String(pollData.status || '').toLowerCase();
        if (st === 'failed' || st === 'nsfw' || st === 'canceled') {
          if (tracked.chargedAmount > 0 && !tracked.refunded && tracked.userId && typeof refundCredits === 'function') {
            tracked.refunded = true;
            await refundCredits(tracked.userId, tracked.chargedAmount, 'muse_video_2_failed').catch(() => {});
          }
          return res.json({
            status: 'failed',
            error:
              pollData?.error ||
              (st === 'nsfw'
                ? 'Video generation was blocked by safety moderation (NSFW).'
                : st === 'canceled'
                  ? 'Video generation was canceled.'
                  : 'Higgsfield Muse Video 2.0 generation failed.'),
          });
        }

        if (st === 'completed') {
          const remoteVideoUrl = pollData?.video?.url || pollData?.url;
          if (!remoteVideoUrl) {
            return res.status(502).json({ error: 'Higgsfield Muse Video 2.0 completed without video.url.' });
          }

          if (!tracked.downloading) {
            tracked.downloading = (async () => {
              const contentResp = await fetch(remoteVideoUrl);
              if (!contentResp.ok) {
                throw new Error(`Failed to download completed Higgsfield Muse MP4 (${contentResp.status})`);
              }
              const arrBuf = await contentResp.arrayBuffer();
              const videoBuf = Buffer.from(arrBuf);
              const filename = `muse-video-${jobId.replace(/[^a-zA-Z0-9_-]/g, '')}-${Date.now()}.mp4`;

              if (typeof uploadVideoToSupabase === 'function') {
                try {
                  const uploadedUrl = await uploadVideoToSupabase(
                    videoBuf,
                    tracked.userId || 'anon',
                    tracked.aspectRatio || '9:16',
                    tracked.folder || 'ugc',
                    tracked.prompt || '',
                    tracked.engineLabel || 'Muse Pro',
                    {
                      projectId: tracked.projectId || 'ugc-studio',
                      metaVideoId: jobId,
                      provider: 'higgsfield',
                    }
                  );
                  if (uploadedUrl && typeof uploadedUrl === 'string' && !uploadedUrl.startsWith('data:')) {
                    return uploadedUrl;
                  }
                } catch (upErr) {
                  console.warn('[museVideoRoutes] Supabase video upload fallback:', upErr?.message);
                }
              }

              await fs.promises.mkdir(GENERATED_DIR, { recursive: true });
              const localPath = path.join(GENERATED_DIR, filename);
              await fs.promises.writeFile(localPath, videoBuf);
              return `/generated/${filename}`;
            })();
            jobStore.set(jobId, tracked);
          }

          const persistedUrl = await tracked.downloading;
          tracked.persistedUrl = persistedUrl;
          tracked.downloading = null;
          jobStore.set(jobId, tracked);

          return res.json({
            status: 'completed',
            progress: 100,
            provider: 'higgsfield',
            videoUrl: persistedUrl,
            url: persistedUrl,
            metaVideoId: jobId,
          });
        }

        return res.json({
          status: st === 'in_progress' ? 'in_progress' : 'queued',
          progress: st === 'in_progress' ? 55 : 15,
          provider: 'higgsfield',
          metaVideoId: jobId,
        });
      } catch (err) {
        console.error('[museVideoRoutes] Higgsfield /status error:', err);
        return res.status(500).json({
          error: err?.message || 'Failed to poll Higgsfield Muse Video 2.0 job.',
        });
      }
    }

    if (!apiKey) {
      return res.status(503).json({ error: 'Meta Muse Video 2 is not configured.' });
    }

    try {
      const baseUrl = getMetaBaseUrl();
      const pollResp = await fetch(`${baseUrl}/videos/${encodeURIComponent(jobId)}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });

      const pollData = await pollResp.json().catch(() => ({}));
      if (!pollResp.ok) {
        return res.status(pollResp.status).json({
          error: pollData?.error?.message || `Failed to check Muse Video 2 status (${pollResp.status})`,
        });
      }

      if (pollData.status === 'failed') {
        if (tracked.chargedAmount > 0 && !tracked.refunded && tracked.userId && typeof refundCredits === 'function') {
          tracked.refunded = true;
          await refundCredits(tracked.userId, tracked.chargedAmount, 'muse_video_2_failed').catch(() => {});
        }
        return res.json({
          status: 'failed',
          error: pollData?.error?.message || 'Meta Muse Video 2 generation failed.',
          code: pollData?.error?.code,
          retryable: Boolean(pollData?.error?.retryable),
          blockReasons: pollData?.error?.block_reasons,
        });
      }

      if (pollData.status === 'completed') {
        // Deduplicate concurrent downloads while polling
        if (!tracked.downloading) {
          tracked.downloading = (async () => {
            const contentResp = await fetch(`${baseUrl}/videos/${encodeURIComponent(jobId)}/content`, {
              headers: { Authorization: `Bearer ${apiKey}` },
            });
            if (!contentResp.ok) {
              throw new Error(`Failed to download completed Muse Video 2 MP4 (${contentResp.status})`);
            }
            const arrBuf = await contentResp.arrayBuffer();
            const videoBuf = Buffer.from(arrBuf);
            const filename = `muse-video-${jobId.replace(/[^a-zA-Z0-9_-]/g, '')}-${Date.now()}.mp4`;

            // Persist to Supabase/GCS under the requested studio folder ('cinema' or 'ugc')
            if (typeof uploadVideoToSupabase === 'function') {
              try {
                const uploadedUrl = await uploadVideoToSupabase(
                  videoBuf,
                  tracked.userId || 'anon',
                  tracked.aspectRatio || '9:16',
                  tracked.folder || 'ugc',
                  tracked.prompt || '',
                  tracked.engineLabel || 'Muse Pro',
                  {
                    projectId: tracked.projectId || 'ugc-studio',
                    metaVideoId: jobId,
                    duration: pollData.seconds,
                  }
                );
                if (uploadedUrl && typeof uploadedUrl === 'string' && !uploadedUrl.startsWith('data:')) {
                  return uploadedUrl;
                }
              } catch (upErr) {
                console.warn('[museVideoRoutes] Supabase video upload fallback to local:', upErr?.message);
              }
            }

            // Local fallback under /generated/ (never /uploads/, which UGC Gallery filters out as reference assets)
            await fs.promises.mkdir(GENERATED_DIR, { recursive: true });
            const localPath = path.join(GENERATED_DIR, filename);
            await fs.promises.writeFile(localPath, videoBuf);
            return `/generated/${filename}`;
          })();
          jobStore.set(jobId, tracked);
        }

        const persistedUrl = await tracked.downloading;
        tracked.persistedUrl = persistedUrl;
        tracked.downloading = null;
        jobStore.set(jobId, tracked);

        return res.json({
          status: 'completed',
          progress: 100,
          provider: 'meta',
          videoUrl: persistedUrl,
          url: persistedUrl,
          metaVideoId: jobId,
          size: pollData.size,
          seconds: pollData.seconds,
        });
      }

      return res.json({
        status: pollData.status || 'in_progress',
        progress: Number(pollData.progress) || 0,
        provider: 'meta',
        metaVideoId: jobId,
      });
    } catch (err) {
      console.error('[museVideoRoutes] /status error:', err);
      return res.status(500).json({
        error: err?.message || 'Failed to poll Meta Muse Video 2 job.',
      });
    }
  });

  // GET /api/muse-video/list — proxies GET /v1/videos (limit, order, cursor)
  router.get('/list', async (req, res) => {
    const apiKey = getMetaApiKey();
    if (!apiKey) {
      return res.status(503).json({ error: 'Meta Muse Video 2 is not configured.' });
    }
    try {
      const baseUrl = getMetaBaseUrl();
      const params = new URLSearchParams();
      if (req.query.limit !== undefined) {
        const limit = Math.max(1, Math.min(100, Math.round(Number(req.query.limit) || 20)));
        params.set('limit', String(limit));
      }
      if (req.query.order === 'asc' || req.query.order === 'desc') {
        params.set('order', req.query.order);
      }
      if (typeof req.query.cursor === 'string' && req.query.cursor.trim()) {
        params.set('cursor', req.query.cursor.trim());
      }
      const qs = params.toString();
      const resp = await fetch(`${baseUrl}/videos${qs ? `?${qs}` : ''}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return res.status(resp.status).json({
          error: data?.error?.message || `Failed to list Muse Video 2 jobs (${resp.status})`,
        });
      }
      return res.json(data);
    } catch (err) {
      console.error('[museVideoRoutes] /list error:', err);
      return res.status(500).json({ error: err?.message || 'Failed to list Meta Muse Video 2 jobs.' });
    }
  });

  // GET /api/muse-video/content/:jobId — proxies GET /v1/videos/{video_id}/content
  router.get('/content/:jobId', async (req, res) => {
    const apiKey = getMetaApiKey();
    if (!apiKey) {
      return res.status(503).json({ error: 'Meta Muse Video 2 is not configured.' });
    }
    const jobId = String(req.params.jobId || '').trim();
    if (!jobId) {
      return res.status(400).json({ error: 'Missing jobId' });
    }
    try {
      const baseUrl = getMetaBaseUrl();
      const contentResp = await fetch(`${baseUrl}/videos/${encodeURIComponent(jobId)}/content`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!contentResp.ok) {
        const errData = await contentResp.json().catch(() => ({}));
        return res.status(contentResp.status).json({
          error: errData?.error?.message || `Failed to download Muse Video 2 content (${contentResp.status})`,
        });
      }
      res.setHeader('Content-Type', contentResp.headers.get('content-type') || 'video/mp4');
      const buf = Buffer.from(await contentResp.arrayBuffer());
      return res.send(buf);
    } catch (err) {
      console.error('[museVideoRoutes] /content error:', err);
      return res.status(500).json({ error: err?.message || 'Failed to download Meta Muse Video 2 content.' });
    }
  });

  return router;
}
