import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import { isHyperframesCompositionHtml, renderHyperframesHtmlWithFallback } from '../../lib/hyperframesRenderer.js';
import { fetchAllowedProxyResource as defaultFetchAllowed } from '../../utils/safeProxy.js';
import { decomposeVideoUrl as defaultDecomposeVideoUrl } from '../../services/reaVideoService.js';
import { renderWidgetHtml } from '../ui/widgetRenderer.js';
import { emitMcpJobEvent } from '../mcpLiveBus.js';

const MAX_HTML_CHARS = 250_000;
export const MOTION_RENDER_COST = 10;
const STITCH_MOVIE_COST = 5;

const ASPECT_DIMENSIONS = {
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
  '1:1': { width: 1080, height: 1080 }
};

export function getProductionToolDefinitions() {
  return [
    {
      name: 'render_motion_video',
      description:
        'Renders a self-contained HyperFrames HTML motion graphic, explainer, title sequence, or animated reel directly into a downloadable MP4 video in the user\'s ZeroLens account (no local HyperFrames install needed). Returns a generation_id to poll with check_generation. Costs 10 Shorts credits flat (refunded on failure). Optionally muxes a public HTTPS audio_url (voiceover or music) onto the rendered MP4. Confirm the concept, aspect_ratio, and 10-credit cost with the user before calling.',
      inputSchema: {
        type: 'object',
        properties: {
          html: {
            type: 'string',
            description:
              'Complete self-contained HyperFrames HTML document containing a root element with data-composition-id, data-start, data-duration, data-width, and data-height (e.g., 1080x1920 for 9:16 or 1920x1080 for 16:9). Use deterministic GSAP/CSS/SVG/Canvas animations.'
          },
          title: {
            type: 'string',
            description: 'Short title for the motion video (saved in the user\'s ZeroLens project).'
          },
          aspect_ratio: {
            type: 'string',
            enum: ['9:16', '16:9', '1:1'],
            description: 'Target aspect ratio: "9:16" (Vertical Reel/Shorts), "16:9" (Landscape/YouTube), "1:1" (Square). Default: "9:16"',
            default: '9:16'
          },
          fps: {
            type: 'number',
            enum: [30, 60],
            description: 'Frame rate (30 or 60). Default: 30',
            default: 30
          },
          audio_url: {
            type: 'string',
            description: 'Optional public HTTPS URL of a voiceover or music track (MP3/WAV/M4A) to mux onto the rendered MP4.'
          },
          project_id: {
            type: 'string',
            description: 'Target project or folder ID. Default: "default"'
          },
          user_confirmed: {
            type: 'boolean',
            description: 'Confirmation flag indicating the user approved starting the 10-credit motion render.',
            default: true
          }
        },
        required: ['html']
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
    },
    {
      name: 'stitch_movie_clips',
      description:
        'Assembles 2 to 12 ordered video clips (from generate_video, render_motion_video, or user-provided public video URLs) into one seamless, normalized MP4 movie in the user\'s ZeroLens account, optionally adding or mixing a soundtrack/voiceover audio_url. Returns a generation_id to poll with check_generation. Costs 5 Shorts credits flat (refunded on failure). Confirm the scene order and 5-credit cost with the user before calling.',
      inputSchema: {
        type: 'object',
        properties: {
          clip_urls: {
            type: 'array',
            items: { type: 'string' },
            minItems: 2,
            maxItems: 12,
            description: 'Ordered array of 2 to 12 public HTTPS video URLs to concatenate into the final movie.'
          },
          title: {
            type: 'string',
            description: 'Title of the final stitched movie or edit.'
          },
          aspect_ratio: {
            type: 'string',
            enum: ['16:9', '9:16', '1:1'],
            description: 'Output aspect ratio to normalize all clips to. Default: "16:9"',
            default: '16:9'
          },
          audio_url: {
            type: 'string',
            description: 'Optional public HTTPS audio URL (music or voiceover) to add to the stitched movie.'
          },
          audio_mix_mode: {
            type: 'string',
            enum: ['replace', 'mix'],
            description: 'When audio_url is provided: "replace" replaces clip audio with audio_url; "mix" blends audio_url underneath clip audio. Default: "replace"',
            default: 'replace'
          },
          project_id: {
            type: 'string',
            description: 'Target project or folder ID. Default: "default"'
          },
          user_confirmed: {
            type: 'boolean',
            description: 'Confirmation flag indicating the user approved starting the 5-credit movie stitch.',
            default: true
          }
        },
        required: ['clip_urls']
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
    },
    {
      name: 'decompose_video',
      description:
        'Reverse-engineers any public HTTPS reference video URL shot-by-shot using JuneYaooo/rea-video (with automatic HyperFrames measure fallback), returning a complete VIDEO.md blueprint (cuts, pacing, shot types, captions, overlays, audio beats, and AI prompt cues). Optionally accepts swap_character, swap_object, and swap_location so you can cleanly exchange entities when remaking the video using ZeroLens\'s skills, templates, generate_image, generate_video (Maya/HappyWan/Magi 2), render_motion_video, and stitch_movie_clips. Free (0 credits).',
      inputSchema: {
        type: 'object',
        properties: {
          video_url: {
            type: 'string',
            description: 'Public HTTPS URL of the reference video to analyze (e.g., from the user\'s ZeroLens project or a public link).'
          },
          language: {
            type: 'string',
            description: 'Analysis language code (e.g. "en", "hi", "kn"). Default: "en"',
            default: 'en'
          },
          swap_character: {
            type: 'string',
            description: 'Optional new character/subject to replace the original person/character across every remade shot.'
          },
          swap_object: {
            type: 'string',
            description: 'Optional new product/object to replace the original hero object across every remade shot.'
          },
          swap_location: {
            type: 'string',
            description: 'Optional new setting/location to replace the original background/location across every remade shot.'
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
    }
  ];
}

function getFfmpegBin() {
  return process.env.REELS_FFMPEG_PATH || ffmpegPath || 'ffmpeg';
}

function getFfprobeBin() {
  return process.env.REELS_FFPROBE_PATH || 'ffprobe';
}

function getFfmpegThreads() {
  const n = parseInt(process.env.FFMPEG_THREADS || '2', 10);
  return String(Number.isFinite(n) && n > 0 ? n : 2);
}

// Limit concurrent FFmpeg stitch jobs (default 1 on 2-vCPU / 2GiB RAM-backed /tmp containers).
const MAX_CONCURRENT_FFMPEG = Math.max(1, Math.min(2, parseInt(process.env.MCP_STITCH_CONCURRENCY || '1', 10) || 1));
let activeFfmpegJobs = 0;
const ffmpegWaitQueue = [];

function withFfmpegSlot(fn) {
  return new Promise((resolve, reject) => {
    const start = () => {
      activeFfmpegJobs++;
      Promise.resolve()
        .then(fn)
        .then(resolve, reject)
        .finally(() => {
          activeFfmpegJobs--;
          const next = ffmpegWaitQueue.shift();
          if (next) next();
        });
    };
    if (activeFfmpegJobs < MAX_CONCURRENT_FFMPEG) {
      start();
    } else {
      ffmpegWaitQueue.push(start);
    }
  });
}

function killProcessGroup(child, signal = 'SIGKILL') {
  if (!child || !child.pid) return;
  try {
    if (process.platform !== 'win32') {
      // Negative PID kills the entire detached process group so no orphan ffmpeg eats CPU.
      process.kill(-child.pid, signal);
    } else {
      child.kill(signal);
    }
  } catch {
    try { child.kill(signal); } catch {}
  }
}

export function formatFfmpegErrorSummary(stderr, { code = null, signal = null, timedOut = false, timeoutMs = 0 } = {}) {
  const rawLines = String(stderr || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  // Drop noisy ffmpeg banner lines and frame progress ticks; keep only meaningful tail lines.
  const meaningful = rawLines.filter(
    (l) => !/^(frame=\s*\d+|ffmpeg version |built with |configuration:|lib(av|sw|post))/i.test(l)
  );
  const tail = (meaningful.length > 0 ? meaningful : rawLines).slice(-30).join('\n');
  const statusTag = timedOut
    ? `timeout after ${Math.round(timeoutMs / 1000)}s (SIGKILL)`
    : signal
      ? `killed by signal ${signal}`
      : `exit code ${code}`;
  return `ffmpeg failed (${statusTag})${tail ? `:\n${tail}` : ''}`;
}

function runSpawnedProcess(bin, args, { timeoutMs = 180_000, allowNonZero = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
      windowsHide: true
    });

    const MAX_CAPTURE_CHARS = 128 * 1024;
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;
    let forceKillTimer = null;

    const appendCap = (prev, chunk) => {
      const next = prev + chunk;
      return next.length > MAX_CAPTURE_CHARS ? next.slice(-MAX_CAPTURE_CHARS) : next;
    };

    child.stdout?.on('data', (d) => { stdout = appendCap(stdout, d.toString()); });
    child.stderr?.on('data', (d) => { stderr = appendCap(stderr, d.toString()); });

    const timeoutTimer = setTimeout(() => {
      timedOut = true;
      killProcessGroup(child, 'SIGTERM');
      forceKillTimer = setTimeout(() => killProcessGroup(child, 'SIGKILL'), 2_000);
      forceKillTimer.unref?.();
    }, timeoutMs);
    timeoutTimer.unref?.();

    const finish = (err, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutTimer);
      if (forceKillTimer) clearTimeout(forceKillTimer);
      if (err) {
        killProcessGroup(child, 'SIGKILL');
        reject(err);
      } else {
        resolve(result);
      }
    };

    child.on('error', (err) => {
      finish(new Error(`${bin} spawn error: ${err.message}`));
    });

    child.on('close', (code, signal) => {
      if (timedOut || (!allowNonZero && code !== 0)) {
        const msg = formatFfmpegErrorSummary(stderr, { code, signal, timedOut, timeoutMs });
        const error = new Error(msg);
        error.code = code;
        error.signal = signal;
        error.timedOut = timedOut;
        finish(error);
        return;
      }
      finish(null, { stdout, stderr, code, signal });
    });
  });
}

async function runFfmpeg(args, timeoutMs = 180_000) {
  return runSpawnedProcess(getFfmpegBin(), args, { timeoutMs });
}

function parseFpsString(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (s.includes('/')) {
    const [num, den] = s.split('/').map(Number);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) return +(num / den).toFixed(3);
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? +n.toFixed(3) : null;
}

function parseProbeFromFfmpegStderr(stderr = '') {
  const text = String(stderr || '');
  const vLine = text.match(/Stream #\d+:\d+[^:]*:\s*Video:\s*([^\r\n]+)/i)?.[1] || '';
  const aLine = text.match(/Stream #\d+:\d+[^:]*:\s*Audio:\s*([^\r\n]+)/i)?.[1] || '';
  const dim = vLine.match(/,\s*(\d{2,5})x(\d{2,5})(?:\s|\[|,|$)/);
  const fpsMatch = vLine.match(/(\d+(?:\.\d+)?)\s*fps/i);
  const pixFmtMatch = vLine.match(/Video:\s*[^\s,(]+(?:\s*\([^)]*\))?,\s*([a-z0-9_]+)/i);
  const srMatch = aLine.match(/(\d{4,6})\s*Hz/i);
  return {
    codec: vLine ? vLine.split(/[,\s(]/)[0].toLowerCase() : null,
    width: dim ? Number(dim[1]) : null,
    height: dim ? Number(dim[2]) : null,
    fps: fpsMatch ? parseFpsString(fpsMatch[1]) : null,
    pixFmt: pixFmtMatch ? pixFmtMatch[1].toLowerCase() : null,
    hasAudio: Boolean(aLine),
    audioCodec: aLine ? aLine.split(/[,\s(]/)[0].toLowerCase() : null,
    audioSampleRate: srMatch ? Number(srMatch[1]) : null,
    audioChannels: aLine ? (/\bmono\b/i.test(aLine) ? 1 : /\bstereo\b/i.test(aLine) ? 2 : null) : null
  };
}

export async function probeVideoClip(filePath) {
  // Prefer ffprobe (fast, structured JSON), fallback to ffmpeg -i stderr when ffprobe is unavailable.
  try {
    const { stdout } = await runSpawnedProcess(
      getFfprobeBin(),
      ['-v', 'error', '-show_streams', '-of', 'json', filePath],
      { timeoutMs: 20_000 }
    );
    const data = JSON.parse(stdout || '{}');
    const streams = Array.isArray(data.streams) ? data.streams : [];
    const v = streams.find((s) => s.codec_type === 'video');
    const a = streams.find((s) => s.codec_type === 'audio');
    return {
      codec: v?.codec_name ? String(v.codec_name).toLowerCase() : null,
      width: v?.width ? Number(v.width) : null,
      height: v?.height ? Number(v.height) : null,
      fps: parseFpsString(v?.avg_frame_rate) || parseFpsString(v?.r_frame_rate),
      pixFmt: v?.pix_fmt ? String(v.pix_fmt).toLowerCase() : null,
      hasAudio: Boolean(a),
      audioCodec: a?.codec_name ? String(a.codec_name).toLowerCase() : null,
      audioSampleRate: a?.sample_rate ? Number(a.sample_rate) : null,
      audioChannels: a?.channels ? Number(a.channels) : null
    };
  } catch {
    const { stderr } = await runSpawnedProcess(
      getFfmpegBin(),
      ['-hide_banner', '-i', filePath],
      { timeoutMs: 20_000, allowNonZero: true }
    );
    return parseProbeFromFfmpegStderr(stderr);
  }
}

async function hasAudioStream(filePath) {
  try {
    const info = await probeVideoClip(filePath);
    return Boolean(info?.hasAudio);
  } catch {
    return false;
  }
}

export function canFastConcatClips(probes, { stripAudio = false } = {}) {
  if (!Array.isArray(probes) || probes.length < 2) return false;
  const first = probes[0];
  if (!first?.codec || !first?.width || !first?.height || !first?.pixFmt) return false;
  return probes.every((p) => {
    if (!p) return false;
    const videoMatch =
      p.codec === first.codec &&
      p.width === first.width &&
      p.height === first.height &&
      p.pixFmt === first.pixFmt &&
      (first.fps == null || p.fps == null || Math.abs(p.fps - first.fps) <= 0.1);
    if (!videoMatch) return false;
    if (stripAudio) return true;
    if (p.hasAudio !== first.hasAudio) return false;
    if (!first.hasAudio) return true;
    return (
      p.audioCodec === first.audioCodec &&
      p.audioSampleRate === first.audioSampleRate &&
      p.audioChannels === first.audioChannels
    );
  });
}

function makeEven(n) {
  const v = Math.max(2, Math.round(Number(n) || 720));
  return v % 2 === 0 ? v : v - 1;
}

export function buildNormalizeClipArgs({
  inputPath,
  outputPath,
  width,
  height,
  fps = 24,
  stripAudio = false,
  hasAudio = false,
  threads = getFfmpegThreads(),
  preset = 'ultrafast'
}) {
  const safeW = makeEven(width);
  const safeH = makeEven(height);
  const safeFps = Number.isFinite(fps) && fps > 0 ? Math.round(fps) : 24;
  const args = [
    '-y',
    '-i', inputPath,
    '-vf', `scale=${safeW}:${safeH}:force_original_aspect_ratio=decrease,pad=${safeW}:${safeH}:(ow-iw)/2:(oh-ih)/2:black,fps=${safeFps},format=yuv420p`,
    '-map', '0:v:0'
  ];
  if (stripAudio || !hasAudio) {
    args.push('-an');
  } else {
    args.push('-map', '0:a:0', '-c:a', 'aac', '-ar', '44100', '-ac', '2', '-b:a', '192k');
  }
  args.push(
    '-c:v', 'libx264',
    '-preset', preset,
    '-crf', '23',
    '-threads', String(threads),
    '-video_track_timescale', '15360',
    outputPath
  );
  return args;
}

async function muxAudioIntoMp4(videoPath, audioPath, outPath, mode = 'replace') {
  if (mode === 'mix' && await hasAudioStream(videoPath)) {
    await runFfmpeg([
      '-y',
      '-i', videoPath,
      '-i', audioPath,
      '-filter_complex', '[1:a]volume=0.35[bg];[0:a][bg]amix=inputs=2:duration=first:dropout_transition=2[aout]',
      '-map', '0:v:0',
      '-map', '[aout]',
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest',
      '-movflags', '+faststart',
      outPath
    ]);
    return;
  }
  await runFfmpeg([
    '-y',
    '-i', videoPath,
    '-i', audioPath,
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    '-movflags', '+faststart',
    outPath
  ]);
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
    console.warn(`[MCP Production] Refund warning (${reason}):`, err?.message || err);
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
      { projectId, source: 'mcp_production' }
    );
    if (typeof uploaded === 'string') return uploaded;
    if (uploaded?.url) return uploaded.url;
  }
  throw new Error('Video storage upload service is not configured on this server.');
}

/**
 * Execute render_motion_video: renders HyperFrames HTML to MP4 asynchronously and tracks via check_generation.
 */
export async function executeRenderMotionVideo(args, user, deps = {}) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const html = args?.html;

  if (!html || typeof html !== 'string' || !html.trim()) {
    throw new Error('Missing or empty html parameter.');
  }
  if (html.length > MAX_HTML_CHARS) {
    throw new Error(`HTML composition exceeds maximum size (${MAX_HTML_CHARS} characters).`);
  }
  if (!isHyperframesCompositionHtml(html)) {
    throw new Error(
      'HTML must be a valid HyperFrames composition containing data-composition-id and timing attributes (data-start / data-duration). Read zerolens://guides/hyperframes-contract for the exact template.'
    );
  }
  const renderer = deps.renderHyperframesHtmlWithFallback || renderHyperframesHtmlWithFallback;
  return startMotionJob(args, user, deps, 'hyperframes-motion', options => renderer({ ...options, html }));
}

// Template and custom animations use one billing, audio, storage and refund path.
export async function startMotionJob(args, user, deps, engine, render) {
  const { title, aspect_ratio, fps, audio_url, project_id = 'default' } = args;
  if (audio_url && (typeof audio_url !== 'string' || !/^https:\/\//i.test(audio_url.trim()))) {
    throw new Error('audio_url must be a valid public HTTPS URL.');
  }

  const safeAspect = ASPECT_DIMENSIONS[aspect_ratio] ? aspect_ratio : '9:16';
  const safeFps = fps === 60 ? 60 : 30;
  const safeTitle = String(title || 'ZeroLens Motion Video').slice(0, 140);

  if (deps.consumeCredits) {
    await deps.consumeCredits(user.id, MOTION_RENDER_COST, `MCP Animation (${safeAspect} @ ${safeFps}fps)`);
  }

  const generationId = `gen_mot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  if (deps.updateJobStatus) {
    await deps.updateJobStatus(generationId, 'processing', {
      userId: user.id,
      type: 'video',
      engine,
      prompt: safeTitle,
      aspectRatio: safeAspect,
      progress: 10,
      projectId: project_id
    });
  }

  const fetchSafe = deps.fetchAllowedProxyResource || defaultFetchAllowed;

  const runAsync = async () => {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-mcp-motion-'));
    try {
      const rawOutPath = path.join(workDir, 'motion_raw.mp4');
      const result = await render({
        outputPath: rawOutPath,
        fps: safeFps,
        quality: 'looks',
        runCheck: true,
        timeoutMs: 240_000
      });

      if (!result?.rendered || !result?.outputPath || !fs.existsSync(result.outputPath)) {
        throw new Error(result?.reason || 'The animation did not produce a video.');
      }

      let finalMp4Path = result.outputPath;
      if (audio_url) {
        if (deps.updateJobStatus) {
          await deps.updateJobStatus(generationId, 'processing', { userId: user.id, progress: 75 });
        }
        const audioRes = await fetchSafe(audio_url.trim(), { maxBytes: 50 * 1024 * 1024 });
        const audioPath = path.join(workDir, 'audio_track');
        fs.writeFileSync(audioPath, audioRes.buffer);
        const muxedPath = path.join(workDir, 'motion_muxed.mp4');
        await muxAudioIntoMp4(result.outputPath, audioPath, muxedPath, 'replace');
        finalMp4Path = muxedPath;
      }

      if (deps.updateJobStatus) {
        await deps.updateJobStatus(generationId, 'processing', { userId: user.id, progress: 90 });
      }

      const mp4Buffer = fs.readFileSync(finalMp4Path);
      const videoUrl = await persistMp4Result(mp4Buffer, user, {
        aspectRatio: safeAspect,
        title: safeTitle,
        engine,
        projectId: project_id,
        deps
      });

      if (deps.updateJobStatus) {
        await deps.updateJobStatus(generationId, 'completed', {
          userId: user.id,
          type: 'video',
          engine,
          prompt: safeTitle,
          aspectRatio: safeAspect,
          url: videoUrl,
          videoUrl,
          progress: 100
        });
      }
    } catch (err) {
      const msg = err?.message || 'Motion video render failed';
      console.error(`[MCP Motion Worker] Failed ${generationId}:`, msg);
      await refundUserCredits(user, MOTION_RENDER_COST, `MCP Motion Render failed refund (${generationId})`, deps);
      if (deps.updateJobStatus) {
        await deps.updateJobStatus(generationId, 'failed', {
          userId: user.id,
          type: 'video',
          engine,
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
    engine,
    aspect_ratio: safeAspect,
    fps: safeFps,
    credits_used: MOTION_RENDER_COST,
    message: 'Your animation has started. Check progress for the finished video.',
    widget_html: renderWidgetHtml({
      generationId,
      type: 'video',
      status: 'processing',
      progress: 10,
      prompt: safeTitle,
      model: 'ZeroLens HyperFrames Motion',
      appBaseUrl
    })
  };
}

/**
 * Execute stitch_movie_clips: normalizes & concatenates 2-12 clips + optional audio into one MP4 movie.
 */
export async function executeStitchMovieClips(args, user, deps = {}) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const {
    clip_urls,
    title = 'ZeroLens Stitched Movie',
    aspect_ratio = '16:9',
    audio_url,
    audio_mix_mode = 'replace',
    project_id = 'default'
  } = args || {};

  if (!Array.isArray(clip_urls) || clip_urls.length < 2 || clip_urls.length > 12) {
    throw new Error('clip_urls must be an array of between 2 and 12 public HTTPS video URLs.');
  }
  for (const u of clip_urls) {
    if (typeof u !== 'string' || !/^https:\/\//i.test(u.trim())) {
      throw new Error(`Invalid clip URL: every entry in clip_urls must be an HTTPS URL.`);
    }
  }
  if (audio_url && (typeof audio_url !== 'string' || !/^https:\/\//i.test(audio_url.trim()))) {
    throw new Error('audio_url must be a valid public HTTPS URL.');
  }

  const safeAspect = ASPECT_DIMENSIONS[aspect_ratio] ? aspect_ratio : '16:9';
  const { width, height } = ASPECT_DIMENSIONS[safeAspect];
  const safeTitle = String(title || 'ZeroLens Stitched Movie').slice(0, 140);
  const safeMixMode = audio_mix_mode === 'mix' ? 'mix' : 'replace';

  if (deps.consumeCredits) {
    await deps.consumeCredits(user.id, STITCH_MOVIE_COST, `MCP Movie Stitch (${clip_urls.length} clips, ${safeAspect})`);
  }

  const generationId = `gen_mov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  if (deps.updateJobStatus) {
    await deps.updateJobStatus(generationId, 'processing', {
      userId: user.id,
      type: 'video',
      engine: 'zerolens-movie-stitcher',
      prompt: safeTitle,
      aspectRatio: safeAspect,
      progress: 10,
      projectId: project_id
    });
  }

  const fetchSafe = deps.fetchAllowedProxyResource || defaultFetchAllowed;
  const customStitcher = deps.stitchMovieFiles;

  const runAsync = async () => {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-mcp-stitch-'));
    try {
      const normalizedPaths = [];

      if (customStitcher) {
        const outPath = path.join(workDir, 'stitched.mp4');
        await customStitcher({ clipUrls: clip_urls, audioUrl: audio_url, outPath, width, height, mixMode: safeMixMode });
        const mp4Buffer = fs.readFileSync(outPath);
        const videoUrl = await persistMp4Result(mp4Buffer, user, {
          aspectRatio: safeAspect,
          title: safeTitle,
          engine: 'zerolens-movie-stitcher',
          projectId: project_id,
          deps
        });
        if (deps.updateJobStatus) {
          await deps.updateJobStatus(generationId, 'completed', {
            userId: user.id,
            type: 'video',
            engine: 'zerolens-movie-stitcher',
            prompt: safeTitle,
            aspectRatio: safeAspect,
            url: videoUrl,
            videoUrl,
            progress: 100
          });
        }
        return;
      }

      await withFfmpegSlot(async () => {
        const rawPaths = [];
        const probes = [];
        const stripClipAudio = Boolean(audio_url && safeMixMode === 'replace');

        // 1. Download all raw clips and probe their codec, resolution, fps, pix_fmt, and audio.
        for (let i = 0; i < clip_urls.length; i++) {
          const media = await fetchSafe(clip_urls[i].trim(), { maxBytes: 150 * 1024 * 1024 });
          const rawClip = path.join(workDir, `raw_${i}.mp4`);
          fs.writeFileSync(rawClip, media.buffer);
          rawPaths.push(rawClip);
          probes.push(await probeVideoClip(rawClip));

          if (deps.updateJobStatus) {
            const pct = Math.min(45, 15 + Math.round(((i + 1) / clip_urls.length) * 30));
            await deps.updateJobStatus(generationId, 'processing', { userId: user.id, progress: pct });
          }
        }

        const joinedPath = path.join(workDir, 'joined.mp4');
        let usedFastPath = false;

        // 2. Fast path: if codec, resolution, fps, pix_fmt (and audio when kept) all match, skip re-encoding.
        if (canFastConcatClips(probes, { stripAudio: stripClipAudio })) {
          const listPath = path.join(workDir, 'list.txt');
          fs.writeFileSync(
            listPath,
            rawPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'),
            'utf8'
          );
          try {
            await runFfmpeg([
              '-y',
              '-f', 'concat',
              '-safe', '0',
              '-i', listPath,
              '-c', 'copy',
              ...(stripClipAudio ? ['-an'] : []),
              '-movflags', '+faststart',
              joinedPath
            ]);
            usedFastPath = true;
            // Free raw clips from RAM-backed /tmp immediately.
            for (const p of rawPaths) { try { fs.rmSync(p, { force: true }); } catch {} }
          } catch (fastErr) {
            console.warn(`[MCP Stitch Worker] Fast concat copy failed for ${generationId}, falling back to normalize:`, fastErr?.message || fastErr);
          }
        }

        // 3. Slow path (only when clips differ or stream-copy failed):
        //    keep source resolution (do NOT upscale 720p to 1080p), ultrafast crf 23, strip audio when replacing.
        if (!usedFastPath) {
          const firstValid = probes.find((p) => p?.width && p?.height);
          const targetW = makeEven(firstValid ? firstValid.width : width);
          const targetH = makeEven(firstValid ? firstValid.height : height);
          const targetFps = firstValid?.fps ? Math.round(firstValid.fps) : 24;

          for (let i = 0; i < rawPaths.length; i++) {
            const rawClip = rawPaths[i];
            const normClip = path.join(workDir, `norm_${i}.mp4`);
            await runFfmpeg(buildNormalizeClipArgs({
              inputPath: rawClip,
              outputPath: normClip,
              width: targetW,
              height: targetH,
              fps: targetFps,
              stripAudio: stripClipAudio,
              hasAudio: Boolean(probes[i]?.hasAudio)
            }));
            normalizedPaths.push(normClip);
            // Delete each raw clip right after normalizing to reduce peak /tmp RAM pressure.
            try { fs.rmSync(rawClip, { force: true }); } catch {}

            if (deps.updateJobStatus) {
              const pct = Math.min(72, 45 + Math.round(((i + 1) / rawPaths.length) * 27));
              await deps.updateJobStatus(generationId, 'processing', { userId: user.id, progress: pct });
            }
          }

          const listPath = path.join(workDir, 'list.txt');
          fs.writeFileSync(
            listPath,
            normalizedPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'),
            'utf8'
          );
          await runFfmpeg([
            '-y',
            '-f', 'concat',
            '-safe', '0',
            '-i', listPath,
            '-c', 'copy',
            '-movflags', '+faststart',
            joinedPath
          ]);
          for (const p of normalizedPaths) { try { fs.rmSync(p, { force: true }); } catch {} }
        }

        // 4. Mux audio in one stream-copy pass when audio_url is provided.
        let finalPath = joinedPath;
        if (audio_url) {
          if (deps.updateJobStatus) {
            await deps.updateJobStatus(generationId, 'processing', { userId: user.id, progress: 84 });
          }
          const audioMedia = await fetchSafe(audio_url.trim(), { maxBytes: 50 * 1024 * 1024 });
          const audioPath = path.join(workDir, 'voice');
          fs.writeFileSync(audioPath, audioMedia.buffer);
          const mixedPath = path.join(workDir, 'final.mp4');
          await muxAudioIntoMp4(joinedPath, audioPath, mixedPath, safeMixMode);
          try { fs.rmSync(joinedPath, { force: true }); } catch {}
          try { fs.rmSync(audioPath, { force: true }); } catch {}
          finalPath = mixedPath;
        }

        if (deps.updateJobStatus) {
          await deps.updateJobStatus(generationId, 'processing', { userId: user.id, progress: 92 });
        }

        const mp4Buffer = fs.readFileSync(finalPath);
        const videoUrl = await persistMp4Result(mp4Buffer, user, {
          aspectRatio: safeAspect,
          title: safeTitle,
          engine: 'zerolens-movie-stitcher',
          projectId: project_id,
          deps
        });

        if (deps.updateJobStatus) {
          await deps.updateJobStatus(generationId, 'completed', {
            userId: user.id,
            type: 'video',
            engine: 'zerolens-movie-stitcher',
            prompt: safeTitle,
            aspectRatio: safeAspect,
            url: videoUrl,
            videoUrl,
            progress: 100
          });
        }
        emitMcpJobEvent(user.id, 'completed', {
          jobId: generationId,
          tool: 'stitch_movie_clips',
          type: 'video',
          prompt: safeTitle,
          model: 'zerolens-movie-stitcher',
          aspect: safeAspect,
          projectId: project_id,
          status: 'completed',
          loading: false,
          url: videoUrl,
          urls: [videoUrl]
        });
      });
    } catch (err) {
      const msg = err?.message || 'Movie stitching failed';
      console.error(`[MCP Stitch Worker] Failed ${generationId}:`, msg);
      await refundUserCredits(user, STITCH_MOVIE_COST, `MCP Movie Stitch failed refund (${generationId})`, deps);
      if (deps.updateJobStatus) {
        await deps.updateJobStatus(generationId, 'failed', {
          userId: user.id,
          type: 'video',
          engine: 'zerolens-movie-stitcher',
          prompt: safeTitle,
          progress: 0
        }, msg);
      }
      emitMcpJobEvent(user.id, 'failed', {
        jobId: generationId,
        tool: 'stitch_movie_clips',
        type: 'video',
        prompt: safeTitle,
        model: 'zerolens-movie-stitcher',
        aspect: safeAspect,
        projectId: project_id,
        status: 'failed',
        loading: false,
        error: msg
      });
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
    engine: 'zerolens-movie-stitcher',
    clip_count: clip_urls.length,
    aspect_ratio: safeAspect,
    credits_used: STITCH_MOVIE_COST,
    message: `Stitching ${clip_urls.length} clips into "${safeTitle}" (${safeAspect}). Poll check_generation with generation_id "${generationId}" for the final movie MP4 URL.`,
    widget_html: renderWidgetHtml({
      generationId,
      type: 'video',
      status: 'processing',
      progress: 10,
      prompt: safeTitle,
      model: 'ZeroLens Movie Stitcher',
      appBaseUrl
    })
  };
}

/**
 * Execute decompose_video: runs rea-video decompose on a public HTTPS video URL and returns VIDEO.md + swap rules.
 */
export async function executeDecomposeVideo(args, user, deps = {}) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const videoUrl = String(args?.video_url || '').trim();
  if (!videoUrl || !/^https:\/\//i.test(videoUrl)) {
    throw new Error('video_url must be a valid public HTTPS URL.');
  }

  const lang = String(args?.language || 'en').trim();
  const swapCharacter = String(args?.swap_character || '').trim();
  const swapObject = String(args?.swap_object || '').trim();
  const swapLocation = String(args?.swap_location || '').trim();

  const decomposeFn = deps.decomposeVideoUrl || defaultDecomposeVideoUrl;
  const fetchSafe = deps.fetchAllowedProxyResource || defaultFetchAllowed;
  const result = await decomposeFn(videoUrl, { lang, fetchSafe });

  const entitySwaps = {
    ...(swapCharacter ? { character: swapCharacter } : {}),
    ...(swapObject ? { object: swapObject } : {}),
    ...(swapLocation ? { location: swapLocation } : {})
  };

  return {
    status: 'completed',
    video_url: videoUrl,
    engine: result?.engine || 'rea-video',
    rea_video_used: Boolean(result?.reaVideoUsed),
    entity_swaps: entitySwaps,
    blueprint_markdown: result?.videoMd || '',
    next_steps: [
      '1. Call list_creative_skills / load_creative_skill (or list_templates) matching the visual style found in blueprint_markdown.',
      '2. Convert every shot into ZeroLens prompts — strictly replacing any original character, object, or location with entity_swaps (never leaking the original entity).',
      '3. Confirm the shot plan, engine tier (maya / happywan-prime / magi-2 / hyperframes), and estimated Shorts credits with the user.',
      '4. Generate keyframes (generate_image), video shots (generate_video), motion plates (render_motion_video), voiceover/SFX (generate_voiceover / generate_sfx), and assemble the final MP4 with stitch_movie_clips.'
    ]
  };
}
