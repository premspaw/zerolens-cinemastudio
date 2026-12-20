import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import ffmpegPath from 'ffmpeg-static';
import { isHyperframesCompositionHtml, renderHyperframesHtmlWithFallback } from '../../lib/hyperframesRenderer.js';
import { fetchAllowedProxyResource as defaultFetchAllowed } from '../../utils/safeProxy.js';
import { decomposeVideoUrl as defaultDecomposeVideoUrl } from '../../services/reaVideoService.js';
import { renderWidgetHtml } from '../ui/widgetRenderer.js';
import { emitMcpJobEvent } from '../mcpLiveBus.js';

const execFileAsync = promisify(execFile);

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

function getFfmpegThreads() {
  const n = parseInt(process.env.FFMPEG_THREADS || '2', 10);
  return String(Number.isFinite(n) && n > 0 ? n : 2);
}

async function runFfmpeg(args, timeoutMs = 300_000) {
  await execFileAsync(getFfmpegBin(), args, {
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true
  });
}

async function hasAudioStream(filePath) {
  try {
    await execFileAsync(getFfmpegBin(), ['-hide_banner', '-i', filePath], {
      timeout: 30_000,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true
    });
    return false;
  } catch (err) {
    const output = `${err?.stderr || ''}\n${err?.stdout || ''}`;
    return /Stream #\d+:\d+[^:]*:\s*Audio:/i.test(output);
  }
}

export function buildNormalizeClipArgs({
  inputPath,
  outputPath,
  width,
  height,
  hasAudio,
  threads = getFfmpegThreads(),
  preset = 'superfast'
}) {
  const args = ['-y', '-i', inputPath];
  if (!hasAudio) {
    // Generate full-length silence (paired with -shortest below) so every normalized
    // clip has a matching stereo 44.1kHz AAC track for clean stream-copy concatenation.
    args.push('-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo');
  }
  args.push(
    '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black,fps=30,format=yuv420p`,
    '-map', '0:v:0',
    '-map', hasAudio ? '0:a:0' : '1:a:0',
    '-c:v', 'libx264',
    '-preset', preset,
    '-crf', '21',
    '-threads', String(threads),
    '-r', '30',
    '-video_track_timescale', '15360',
    '-c:a', 'aac',
    '-ar', '44100',
    '-ac', '2',
    '-b:a', '192k'
  );
  if (!hasAudio) {
    args.push('-shortest');
  }
  args.push(outputPath);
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
      '-ar', '44100',
      '-ac', '2',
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
    '-ar', '44100',
    '-ac', '2',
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

      for (let i = 0; i < clip_urls.length; i++) {
        const media = await fetchSafe(clip_urls[i].trim(), { maxBytes: 150 * 1024 * 1024 });
        const rawClip = path.join(workDir, `raw_${i}.mp4`);
        const normClip = path.join(workDir, `norm_${i}.mp4`);
        fs.writeFileSync(rawClip, media.buffer);

        // Normalize every clip to matching dimensions, 30fps, yuv420p, timescale, and stereo 44.1kHz AAC audio
        // (injects real full-length silent audio via anullsrc if the source clip has no audio stream).
        const clipHasAudio = await hasAudioStream(rawClip);
        await runFfmpeg(buildNormalizeClipArgs({
          inputPath: rawClip,
          outputPath: normClip,
          width,
          height,
          hasAudio: clipHasAudio
        }));
        normalizedPaths.push(normClip);

        if (deps.updateJobStatus) {
          const pct = Math.min(70, 15 + Math.round(((i + 1) / clip_urls.length) * 55));
          await deps.updateJobStatus(generationId, 'processing', { userId: user.id, progress: pct });
        }
      }

      const concatListPath = path.join(workDir, 'concat.txt');
      fs.writeFileSync(
        concatListPath,
        normalizedPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'),
        'utf8'
      );

      const stitchedPath = path.join(workDir, 'stitched.mp4');
      try {
        // Fast path: all clips share identical codec, resolution, fps, timescale, and audio params.
        await runFfmpeg([
          '-y',
          '-f', 'concat',
          '-safe', '0',
          '-i', concatListPath,
          '-c', 'copy',
          '-movflags', '+faststart',
          stitchedPath
        ]);
      } catch (copyErr) {
        console.warn(`[MCP Stitch Worker] Stream-copy concat failed for ${generationId}, falling back to re-encode:`, copyErr?.message || copyErr);
        await runFfmpeg([
          '-y',
          '-f', 'concat',
          '-safe', '0',
          '-i', concatListPath,
          '-c:v', 'libx264',
          '-preset', 'superfast',
          '-crf', '20',
          '-threads', getFfmpegThreads(),
          '-c:a', 'aac',
          '-ar', '44100',
          '-ac', '2',
          '-b:a', '192k',
          '-movflags', '+faststart',
          stitchedPath
        ]);
      }

      let finalPath = stitchedPath;
      if (audio_url) {
        if (deps.updateJobStatus) {
          await deps.updateJobStatus(generationId, 'processing', { userId: user.id, progress: 82 });
        }
        const audioMedia = await fetchSafe(audio_url.trim(), { maxBytes: 50 * 1024 * 1024 });
        const audioPath = path.join(workDir, 'soundtrack');
        fs.writeFileSync(audioPath, audioMedia.buffer);
        const mixedPath = path.join(workDir, 'stitched_audio.mp4');
        await muxAudioIntoMp4(stitchedPath, audioPath, mixedPath, safeMixMode);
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
