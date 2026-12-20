/**
 * ZeroLens MCP FFmpeg Video Tools
 * Exposes safe, server-side FFmpeg probing and editing (`ffmpeg_probe_video` & `ffmpeg_edit_video`)
 * so MCP clients (Claude, ChatGPT, Rive animation workflows, and video editors) can inspect and
 * post-process any public HTTPS video URL without local FFmpeg installation.
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import ffmpegPath from 'ffmpeg-static';
import { renderWidgetHtml } from '../ui/widgetRenderer.js';
import { fetchAllowedProxyResource } from '../../utils/safeProxy.js';
import { buildCameraMotionScaleCropFilter } from '../../routes/edits/subrouters/editTablePowerFeatures.js';

const execFileAsync = promisify(execFile);

export const FFMPEG_EDIT_COST = 3; // 3 Shorts credits flat per edit pass
const MAX_MEDIA_BYTES = 180 * 1024 * 1024;
const MAX_AUDIO_BYTES = 50 * 1024 * 1024;

const ASPECT_DIMENSIONS = {
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
  '1:1': { width: 1080, height: 1080 }
};

const VALID_CAMERA_MOTIONS = new Set([
  'none',
  'zoom_in',
  'zoom_out',
  'beast_punch',
  'pan_left',
  'pan_right'
]);

async function defaultFetchAllowed(url, opts = {}) {
  const { buffer, contentType } = await fetchAllowedProxyResource(url, {
    maxBytes: opts.maxBytes || MAX_MEDIA_BYTES,
    timeoutMs: opts.timeoutMs || 45_000
  });
  return { buffer, contentType };
}

function getFfmpegBin() {
  return process.env.REELS_FFMPEG_PATH || ffmpegPath || 'ffmpeg';
}

function getFfmpegThreads() {
  const n = parseInt(process.env.FFMPEG_THREADS || '2', 10);
  return String(Number.isFinite(n) && n > 0 ? n : 2);
}

async function runFfmpegArgs(args, timeoutMs = 300_000) {
  return execFileAsync(getFfmpegBin(), args, {
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true
  });
}

/**
 * Parses FFmpeg stderr stream info (works with ffmpeg-static without requiring ffprobe).
 */
export function parseFfmpegProbeStderr(stderr = '', fileSizeBytes = 0) {
  const text = String(stderr || '');
  const durMatch = text.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/);
  const durationSec = durMatch
    ? Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + Number(durMatch[3])
    : null;

  const bitrateMatch = text.match(/bitrate:\s*(\d+)\s*kb\/s/i);
  const bitrateKbps = bitrateMatch ? Number(bitrateMatch[1]) : null;

  const videoLineMatch = text.match(/Stream #\d+:\d+[^:]*:\s*Video:\s*([^\r\n]+)/i);
  const audioLineMatch = text.match(/Stream #\d+:\d+[^:]*:\s*Audio:\s*([^\r\n]+)/i);

  let width = null;
  let height = null;
  let fps = null;
  let videoCodec = null;
  if (videoLineMatch) {
    const vLine = videoLineMatch[1];
    videoCodec = vLine.split(/[,\s(]/)[0] || null;
    const dimMatch = vLine.match(/,\s*(\d{2,5})x(\d{2,5})(?:\s|\[|,|$)/);
    if (dimMatch) {
      width = Number(dimMatch[1]);
      height = Number(dimMatch[2]);
    }
    const fpsMatch = vLine.match(/(\d+(?:\.\d+)?)\s*fps/i);
    if (fpsMatch) {
      fps = Number(fpsMatch[1]);
    }
  }

  let audioCodec = null;
  if (audioLineMatch) {
    audioCodec = audioLineMatch[1].split(/[,\s(]/)[0] || null;
  }

  let aspectRatio = null;
  if (width && height) {
    const r = width / height;
    if (Math.abs(r - 9 / 16) < 0.08) aspectRatio = '9:16';
    else if (Math.abs(r - 16 / 9) < 0.08) aspectRatio = '16:9';
    else if (Math.abs(r - 1) < 0.08) aspectRatio = '1:1';
    else aspectRatio = `${width}:${height}`;
  }

  return {
    duration_sec: durationSec !== null ? Number(durationSec.toFixed(3)) : null,
    width,
    height,
    aspect_ratio: aspectRatio,
    fps,
    video_codec: videoCodec,
    audio_codec: audioCodec,
    has_audio: Boolean(audioLineMatch),
    bitrate_kbps: bitrateKbps,
    file_size_bytes: fileSizeBytes
  };
}

async function probeLocalMediaFile(filePath, fileSizeBytes = 0) {
  const bin = getFfmpegBin();
  try {
    const { stderr } = await execFileAsync(bin, ['-hide_banner', '-i', filePath], {
      timeout: 30_000,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true
    });
    return parseFfmpegProbeStderr(stderr, fileSizeBytes);
  } catch (err) {
    // ffmpeg -i without an output exits with code 1 while printing stream metadata to stderr
    if (err?.stderr && /Input #0|Duration:|Stream #0/i.test(err.stderr)) {
      return parseFfmpegProbeStderr(err.stderr, fileSizeBytes);
    }
    throw new Error(`FFmpeg probe failed: ${err?.message || 'Unable to read media streams'}`);
  }
}

/**
 * Builds valid FFmpeg `atempo` chain for any playback rate between 0.25 and 4.0
 * (FFmpeg atempo accepts 0.5..2.0 per stage).
 */
export function buildAtempoFilterChain(rate) {
  const safe = Math.max(0.25, Math.min(4.0, Number(rate) || 1.0));
  if (Math.abs(safe - 1.0) < 0.001) return '';
  const stages = [];
  let rem = safe;
  while (rem > 2.0) {
    stages.push('atempo=2.0');
    rem /= 2.0;
  }
  while (rem < 0.5) {
    stages.push('atempo=0.5');
    rem /= 0.5;
  }
  stages.push(`atempo=${rem.toFixed(4)}`);
  return stages.join(',');
}

async function refundUserCredits(user, amount, reason, deps) {
  try {
    if (deps.refundCredits) {
      await deps.refundCredits(user.id, amount, reason);
      return;
    }
    const dbClient = deps.supabaseAdmin || deps.supabase;
    if (dbClient) {
      const { data: profile } = await dbClient
        .from('profiles')
        .select('shorts_balance')
        .eq('id', user.id)
        .maybeSingle();
      if (profile) {
        await dbClient
          .from('profiles')
          .update({ shorts_balance: (profile.shorts_balance || 0) + amount })
          .eq('id', user.id);
      }
    }
  } catch (err) {
    console.warn(`[MCP FFmpeg] Refund warning (${reason}):`, err?.message || err);
  }
}

async function persistMp4Result(mp4Buffer, user, { aspectRatio, title, engine, projectId, deps }) {
  if (deps.uploadVideoToSupabase) {
    const uploaded = await deps.uploadVideoToSupabase(
      mp4Buffer,
      user.id,
      aspectRatio,
      'generated',
      title,
      engine,
      { projectId, source: 'mcp_ffmpeg' }
    );
    if (typeof uploaded === 'string') return uploaded;
    if (uploaded?.url) return uploaded.url;
  }
  throw new Error('Video storage upload service is not configured on this server.');
}

export function getFfmpegToolDefinitions() {
  return [
    {
      name: 'ffmpeg_probe_video',
      description:
        'Inspects any public HTTPS video or audio URL using server-side FFmpeg and returns exact metadata (duration_sec, width, height, aspect_ratio, fps, video_codec, audio_codec, has_audio, bitrate_kbps, file_size_bytes). Ideal before trimming, syncing Rive/motion animations, or editing clips with ffmpeg_edit_video. Free (0 credits).',
      inputSchema: {
        type: 'object',
        properties: {
          video_url: {
            type: 'string',
            description: 'Public HTTPS URL of the video or audio file to inspect.'
          }
        },
        required: ['video_url']
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true
      },
      provided_tool_annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true
      }
    },
    {
      name: 'ffmpeg_edit_video',
      description:
        'Runs server-side FFmpeg post-production on any public HTTPS video URL (including Rive exports, render_motion_video outputs, AI clips, or user footage): frame-accurate trim (start_sec/end_sec), speed ramp (playback_rate 0.25x-4.0x with synced audio), smooth FFmpeg camera motion (zoom_in, zoom_out, beast_punch, pan_left, pan_right), aspect-ratio reframing (9:16, 16:9, 1:1), audio muxing/ducking (replace or mix), -14 LUFS loudness mastering, and fade in/out. Returns generation_id to poll via check_generation. Costs 3 Shorts credits flat.',
      inputSchema: {
        type: 'object',
        properties: {
          video_url: {
            type: 'string',
            description: 'Public HTTPS URL of the input video to edit with FFmpeg.'
          },
          title: {
            type: 'string',
            description: 'Short title for the edited MP4 output (saved in ZeroLens project).'
          },
          start_sec: {
            type: 'number',
            description: 'Optional trim start timestamp in seconds (>= 0).'
          },
          end_sec: {
            type: 'number',
            description: 'Optional trim end timestamp in seconds (> start_sec).'
          },
          playback_rate: {
            type: 'number',
            description: 'Speed multiplier between 0.25 (slow motion) and 4.0 (fast forward). Default: 1.0',
            default: 1.0
          },
          aspect_ratio: {
            type: 'string',
            enum: ['keep', '9:16', '16:9', '1:1'],
            description: 'Target output aspect ratio (center-crops cleanly). Default: "keep"',
            default: 'keep'
          },
          camera_motion: {
            type: 'string',
            enum: ['none', 'zoom_in', 'zoom_out', 'beast_punch', 'pan_left', 'pan_right'],
            description: 'Optional smooth FFmpeg zoompan camera movement. Default: "none"',
            default: 'none'
          },
          audio_url: {
            type: 'string',
            description: 'Optional public HTTPS audio URL (voiceover, SFX, or music) to mux onto the video.'
          },
          audio_mix_mode: {
            type: 'string',
            enum: ['replace', 'mix'],
            description: 'How audio_url is combined: "replace" swaps original audio; "mix" layers audio_url with original audio. Default: "replace"',
            default: 'replace'
          },
          audio_volume: {
            type: 'number',
            description: 'Volume multiplier (0.05 to 2.0) for audio_url when provided. Default: 0.35 for mix, 1.0 for replace.'
          },
          normalize_audio: {
            type: 'boolean',
            description: 'Apply broadcast -14 LUFS loudnorm mastering to the output audio. Default: false',
            default: false
          },
          fade_in_sec: {
            type: 'number',
            description: 'Optional smooth fade-in duration in seconds (0 to 5). Default: 0',
            default: 0
          },
          fade_out_sec: {
            type: 'number',
            description: 'Optional smooth fade-out duration in seconds (0 to 5). Default: 0',
            default: 0
          },
          mute_audio: {
            type: 'boolean',
            description: 'Strip all audio from the output MP4. Default: false',
            default: false
          },
          project_id: {
            type: 'string',
            description: 'Target ZeroLens project or folder ID. Default: "default"',
            default: 'default'
          },
          user_confirmed: {
            type: 'boolean',
            description: 'Confirmation flag indicating the user approved starting the 3-credit FFmpeg edit.',
            default: true
          }
        },
        required: ['video_url']
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false
      },
      provided_tool_annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false
      },
      _meta: {
        ui: {
          resourceUri: 'ui://zerolens/video-result.html'
        }
      }
    }
  ];
}

export async function executeFfmpegProbeVideo(args, user, deps = {}) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }
  const videoUrl = String(args?.video_url || '').trim();
  if (!videoUrl || !/^https:\/\//i.test(videoUrl)) {
    throw new Error('video_url must be a valid public HTTPS URL.');
  }

  if (typeof deps.probeVideo === 'function') {
    const info = await deps.probeVideo(videoUrl);
    return { video_url: videoUrl, ...info };
  }

  const fetchSafe = deps.fetchAllowedProxyResource || defaultFetchAllowed;
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-mcp-probe-'));
  try {
    const res = await fetchSafe(videoUrl, { maxBytes: MAX_MEDIA_BYTES });
    const inPath = path.join(workDir, 'probe_input');
    fs.writeFileSync(inPath, res.buffer);
    const meta = await probeLocalMediaFile(inPath, res.buffer.length);
    return {
      video_url: videoUrl,
      content_type: res.contentType || null,
      ...meta
    };
  } finally {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  }
}

// Fetch the source once so both parts use the same bytes and exact split point.
// Reserve the combined price before starting either job. Each worker refunds
// its own part on render failure. Refund unstarted parts here if enqueue fails.
export async function splitFootage({ video_url, split_sec, title, project_id }, user, deps) {
  const fetchSafe = deps.fetchAllowedProxyResource || defaultFetchAllowed;
  const source = await fetchSafe(video_url, { maxBytes: MAX_MEDIA_BYTES });
  const cached = { ...deps, fetchAllowedProxyResource: async () => source };
  const probe = await executeFfmpegProbeVideo({ video_url }, user, cached);
  const duration = probe.duration_sec;
  if (!Number.isFinite(duration) || !probe.width || !probe.height) throw new Error('Choose a video with a readable duration.');
  const cut = split_sec === undefined ? Math.round(duration * 500) / 1000 : split_sec;
  if (!Number.isFinite(cut) || cut < 0.25 || duration - cut < 0.25) {
    throw new Error('Choose a split point leaving at least a quarter second in each clip.');
  }
  const cost = 2 * FFMPEG_EDIT_COST;
  await deps.consumeCredits(user.id, cost, 'MCP Split Footage (two clips)');
  const prepaid = { ...cached, consumeCredits: undefined, probeVideo: async () => probe };
  const clips = [];
  try {
    for (const range of [{ start_sec: 0, end_sec: cut }, { start_sec: cut, end_sec: duration }]) {
      const job = await executeFfmpegEditVideo({
        video_url, project_id, ...range, title: String(title || 'Split footage').slice(0, 125) + ' · Part ' + (clips.length + 1)
      }, user, prepaid);
      clips.push({ ...range, generation_id: job.generation_id });
    }
  } catch (err) {
    await refundUserCredits(user, (2 - clips.length) * FFMPEG_EDIT_COST, 'Split footage job could not start', deps);
    if (!clips.length) throw err;
    return { status: 'partial', clips, credits_used: FFMPEG_EDIT_COST, message: 'Only the first clip started. The second clip could not start.' };
  }
  return { status: 'processing', clips, credits_used: cost, split_sec: cut };
}

export async function executeFfmpegEditVideo(args, user, deps = {}) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const {
    video_url,
    title = 'ZeroLens Video Edit',
    start_sec,
    end_sec,
    playback_rate = 1.0,
    aspect_ratio = 'keep',
    camera_motion = 'none',
    audio_url,
    audio_mix_mode = 'replace',
    audio_volume,
    normalize_audio = false,
    fade_in_sec = 0,
    fade_out_sec = 0,
    mute_audio = false,
    project_id = 'default'
  } = args || {};

  const cleanVideoUrl = String(video_url || '').trim();
  if (!cleanVideoUrl || !/^https:\/\//i.test(cleanVideoUrl)) {
    throw new Error('video_url must be a valid public HTTPS URL.');
  }
  if (audio_url && (typeof audio_url !== 'string' || !/^https:\/\//i.test(audio_url.trim()))) {
    throw new Error('audio_url must be a valid public HTTPS URL.');
  }

  const startSec = start_sec !== undefined && start_sec !== null ? Number(start_sec) : null;
  const endSec = end_sec !== undefined && end_sec !== null ? Number(end_sec) : null;
  if (startSec !== null && (!Number.isFinite(startSec) || startSec < 0)) {
    throw new Error('start_sec must be a non-negative number.');
  }
  if (endSec !== null && (!Number.isFinite(endSec) || endSec <= (startSec ?? 0))) {
    throw new Error('end_sec must be greater than start_sec.');
  }

  const rate = Number(playback_rate);
  if (!Number.isFinite(rate) || rate < 0.25 || rate > 4.0) {
    throw new Error('playback_rate must be a number between 0.25 and 4.0.');
  }

  const safeMotion = VALID_CAMERA_MOTIONS.has(camera_motion) ? camera_motion : 'none';
  const safeAspect = aspect_ratio === 'keep' || ASPECT_DIMENSIONS[aspect_ratio] ? aspect_ratio : 'keep';
  const safeFadeIn = Math.max(0, Math.min(5, Number(fade_in_sec) || 0));
  const safeFadeOut = Math.max(0, Math.min(5, Number(fade_out_sec) || 0));
  const safeMixMode = audio_mix_mode === 'mix' ? 'mix' : 'replace';
  const safeTitle = String(title || 'ZeroLens Video Edit').slice(0, 140);

  if (deps.consumeCredits) {
    await deps.consumeCredits(user.id, FFMPEG_EDIT_COST, `MCP FFmpeg Edit (${safeAspect}, ${safeMotion})`);
  }

  const generationId = `gen_ff_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  if (deps.updateJobStatus) {
    await deps.updateJobStatus(generationId, 'processing', {
      userId: user.id,
      type: 'video',
      engine: 'ffmpeg-editor',
      prompt: safeTitle,
      aspectRatio: safeAspect === 'keep' ? '16:9' : safeAspect,
      progress: 10,
      projectId: project_id
    });
  }

  const fetchSafe = deps.fetchAllowedProxyResource || defaultFetchAllowed;
  const runFfmpeg = deps.runFfmpeg || runFfmpegArgs;

  const runAsync = async () => {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-mcp-ffmpeg-'));
    try {
      const videoRes = await fetchSafe(cleanVideoUrl, { maxBytes: MAX_MEDIA_BYTES });
      const inVideoPath = path.join(workDir, 'input.mp4');
      fs.writeFileSync(inVideoPath, videoRes.buffer);

      let probe = { duration_sec: 10, width: 1080, height: 1920, has_audio: true, aspect_ratio: '9:16' };
      try {
        probe = typeof deps.probeVideo === 'function'
          ? await deps.probeVideo(cleanVideoUrl)
          : await probeLocalMediaFile(inVideoPath, videoRes.buffer.length);
      } catch {
        // Continue with safe defaults if probe could not read optional fields
      }

      if (deps.updateJobStatus) {
        await deps.updateJobStatus(generationId, 'processing', { userId: user.id, progress: 30 });
      }

      let inAudioPath = null;
      if (audio_url && !mute_audio) {
        const audioRes = await fetchSafe(audio_url.trim(), { maxBytes: MAX_AUDIO_BYTES });
        inAudioPath = path.join(workDir, 'input_audio');
        fs.writeFileSync(inAudioPath, audioRes.buffer);
      }

      const rawDur = Number(probe.duration_sec) || 10;
      const trimStart = startSec ?? 0;
      const trimEnd = endSec !== null ? Math.min(endSec, rawDur > 0 ? rawDur : endSec) : rawDur;
      const clippedDur = Math.max(0.25, trimEnd - trimStart);
      const outputDur = Math.max(0.25, clippedDur / rate);

      const targetDim = ASPECT_DIMENSIONS[safeAspect] || {
        width: probe.width ? Math.floor(probe.width / 2) * 2 : 1080,
        height: probe.height ? Math.floor(probe.height / 2) * 2 : 1920
      };

      const vFilters = [];
      if (Math.abs(rate - 1.0) >= 0.001) {
        vFilters.push(`setpts=${(1 / rate).toFixed(5)}*PTS`);
      }

      if (safeMotion !== 'none') {
        vFilters.push(
          buildCameraMotionScaleCropFilter({
            outW: targetDim.width,
            outH: targetDim.height,
            zoom: 1.0,
            cameraMotion: safeMotion,
            segEditDur: outputDur
          })
        );
      } else if (safeAspect !== 'keep') {
        vFilters.push(
          `fps=30,scale=${targetDim.width}:${targetDim.height}:force_original_aspect_ratio=increase,` +
          `crop=${targetDim.width}:${targetDim.height},setsar=1`
        );
      } else {
        vFilters.push('fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1');
      }

      if (safeFadeIn > 0) {
        vFilters.push(`fade=t=in:st=0:d=${safeFadeIn.toFixed(2)}`);
      }
      if (safeFadeOut > 0 && outputDur > safeFadeOut + 0.1) {
        const fadeOutStart = Math.max(0, outputDur - safeFadeOut);
        vFilters.push(`fade=t=out:st=${fadeOutStart.toFixed(2)}:d=${safeFadeOut.toFixed(2)}`);
      }
      vFilters.push('format=yuv420p');

      const ffArgs = ['-y'];
      if (startSec !== null && startSec > 0) {
        ffArgs.push('-ss', startSec.toFixed(3));
      }
      // Limit the source clip before speed filters or a second input for audio.
      if (endSec !== null) {
        ffArgs.push('-t', clippedDur.toFixed(3));
      }
      ffArgs.push('-i', inVideoPath);
      if (inAudioPath) {
        ffArgs.push('-i', inAudioPath);
      }

      const outPath = path.join(workDir, 'edited_output.mp4');
      const atempoChain = buildAtempoFilterChain(rate);
      const volDefault = safeMixMode === 'mix' ? 0.35 : 1.0;
      const vol = Math.max(0.05, Math.min(2.0, Number(audio_volume) || volDefault));

      if (mute_audio) {
        ffArgs.push('-vf', vFilters.join(','), '-an');
      } else if (inAudioPath && safeMixMode === 'mix' && probe.has_audio) {
        const origAChain = [
          'aresample=async=1:first_pts=0',
          atempoChain || null
        ].filter(Boolean).join(',');
        const postAChain = [
          normalize_audio ? 'loudnorm=I=-14:TP=-1.5:LRA=11' : null,
          safeFadeIn > 0 ? `afade=t=in:st=0:d=${safeFadeIn.toFixed(2)}` : null,
          safeFadeOut > 0 && outputDur > safeFadeOut + 0.1
            ? `afade=t=out:st=${Math.max(0, outputDur - safeFadeOut).toFixed(2)}:d=${safeFadeOut.toFixed(2)}`
            : null
        ].filter(Boolean);

        const filterComplex = [
          `[0:v]${vFilters.join(',')}[vout]`,
          `[0:a]${origAChain}[a0]`,
          `[1:a]volume=${vol.toFixed(2)}[a1]`,
          `[a0][a1]amix=inputs=2:duration=first:dropout_transition=2${postAChain.length ? ',' + postAChain.join(',') : ''}[aout]`
        ].join(';');

        ffArgs.push('-filter_complex', filterComplex, '-map', '[vout]', '-map', '[aout]');
      } else if (inAudioPath) {
        const aChain = [
          `volume=${vol.toFixed(2)}`,
          normalize_audio ? 'loudnorm=I=-14:TP=-1.5:LRA=11' : null,
          safeFadeIn > 0 ? `afade=t=in:st=0:d=${safeFadeIn.toFixed(2)}` : null,
          safeFadeOut > 0 && outputDur > safeFadeOut + 0.1
            ? `afade=t=out:st=${Math.max(0, outputDur - safeFadeOut).toFixed(2)}:d=${safeFadeOut.toFixed(2)}`
            : null
        ].filter(Boolean).join(',');
        ffArgs.push(
          '-vf', vFilters.join(','),
          '-map', '0:v:0',
          '-map', '1:a:0',
          '-af', aChain,
          '-shortest'
        );
      } else if (probe.has_audio) {
        const aChain = [
          'aresample=async=1:first_pts=0',
          atempoChain || null,
          normalize_audio ? 'loudnorm=I=-14:TP=-1.5:LRA=11' : null,
          safeFadeIn > 0 ? `afade=t=in:st=0:d=${safeFadeIn.toFixed(2)}` : null,
          safeFadeOut > 0 && outputDur > safeFadeOut + 0.1
            ? `afade=t=out:st=${Math.max(0, outputDur - safeFadeOut).toFixed(2)}:d=${safeFadeOut.toFixed(2)}`
            : null
        ].filter(Boolean).join(',');
        ffArgs.push('-vf', vFilters.join(','), '-af', aChain);
      } else {
        ffArgs.push('-vf', vFilters.join(','), '-an');
      }

      ffArgs.push(
        '-c:v', 'libx264',
        '-preset', 'superfast',
        '-crf', '19',
        '-threads', getFfmpegThreads(),
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart'
      );
      if (!mute_audio && (inAudioPath || probe.has_audio)) {
        ffArgs.push('-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2');
      }
      ffArgs.push(outPath);

      if (deps.updateJobStatus) {
        await deps.updateJobStatus(generationId, 'processing', { userId: user.id, progress: 55 });
      }

      await runFfmpeg(ffArgs, 300_000);

      if (!fs.existsSync(outPath)) {
        throw new Error('FFmpeg completed without producing an output MP4.');
      }

      if (deps.updateJobStatus) {
        await deps.updateJobStatus(generationId, 'processing', { userId: user.id, progress: 88 });
      }

      const mp4Buffer = fs.readFileSync(outPath);
      const resolvedAspect = safeAspect === 'keep' ? (probe.aspect_ratio || '16:9') : safeAspect;
      const videoUrl = await persistMp4Result(mp4Buffer, user, {
        aspectRatio: resolvedAspect,
        title: safeTitle,
        engine: 'ffmpeg-editor',
        projectId: project_id,
        deps
      });

      if (deps.updateJobStatus) {
        await deps.updateJobStatus(generationId, 'completed', {
          userId: user.id,
          type: 'video',
          engine: 'ffmpeg-editor',
          prompt: safeTitle,
          aspectRatio: resolvedAspect,
          url: videoUrl,
          videoUrl,
          progress: 100
        });
      }
    } catch (err) {
      const msg = err?.message || 'FFmpeg video edit failed';
      console.error(`[MCP FFmpeg Worker] Failed ${generationId}:`, msg);
      await refundUserCredits(user, FFMPEG_EDIT_COST, `MCP FFmpeg Edit failed refund (${generationId})`, deps);
      if (deps.updateJobStatus) {
        await deps.updateJobStatus(generationId, 'failed', {
          userId: user.id,
          type: 'video',
          engine: 'ffmpeg-editor',
          prompt: safeTitle,
          progress: 0
        }, msg);
      }
    } finally {
      try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
    }
  };

  setImmediate(() => {
    runAsync().catch(() => {});
  });

  const appBaseUrl = process.env.PUBLIC_APP_URL || 'https://zerolens.in';
  return {
    generation_id: generationId,
    status: 'processing',
    engine: 'ffmpeg-editor',
    aspect_ratio: safeAspect,
    camera_motion: safeMotion,
    playback_rate: rate,
    credits_used: FFMPEG_EDIT_COST,
    message: `Started FFmpeg video edit (${safeAspect}, motion: ${safeMotion}, speed: ${rate}x). Poll check_generation with generation_id "${generationId}" to retrieve the final MP4 URL.`,
    widget_html: renderWidgetHtml({
      generationId,
      type: 'video',
      status: 'processing',
      progress: 10,
      prompt: safeTitle,
      model: 'ZeroLens FFmpeg Video Editor',
      appBaseUrl
    })
  };
}
