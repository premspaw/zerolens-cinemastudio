import express from 'express';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { spawn } from 'child_process';
import fetch from 'node-fetch';
import { handleAudioStoryMedia, renderClayReelToMp4, buildClayReelHtml, logGenerationLog } from '../../editsPipelineA.js';
import { spliceSparkCodeBeats } from '../spark/spliceBeats.js';
import { EDITS_PIPELINES } from '../pipelineRegistry.js';
import { editsRenderQueue } from '../../../lib/editsQueue.js';
import { getH264VideoEncodeArgs, detectGpuCapabilities } from '../../../lib/gpuAcceleration.js';
import {
  isHyperframesAvailable,
  isHyperframesCompositionHtml,
  checkHyperframesProject,
  renderHyperframesHtmlWithFallback,
} from '../../../lib/hyperframesRenderer.js';
import { resolveOverlayCaptureFps } from './editTableHtmlFrames.js';

// Helper: HTTP 206 Partial Content streaming
export const streamFileWithRange = (filePath, req, res, contentType = 'video/mp4') => {
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, error: 'File not found' });
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;
  const isDownload = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
  const disposition = isDownload ? `attachment; filename="${path.basename(filePath)}"` : `inline; filename="${path.basename(filePath)}"`;

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = end - start + 1;
    const fileStream = fs.createReadStream(filePath, { start, end });
    res.on('close', () => {
      if (!res.writableEnded) {
        try { fileStream.destroy(); } catch {}
      }
    });
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': contentType,
      'Content-Disposition': disposition,
    });
    fileStream.pipe(res);
  } else {
    const fileStream = fs.createReadStream(filePath);
    res.on('close', () => {
      if (!res.writableEnded) {
        try { fileStream.destroy(); } catch {}
      }
    });
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Content-Disposition': disposition,
    });
    fileStream.pipe(res);
  }
};

export function createRenderExportRouter(ctx) {
  const router = express.Router();
  const {
    deps, storage, consumeCredits, upload, EDITS_ASYNC_JOBS, isAsyncJobRequest, runAsyncEditsJob,
    STORYBANK_DIR, PROJECTS_DIR, PROJECTS_INDEX_FILE, SESSIONS_FILE, CREATOR_CONTEXT_FILE, PERSONAL_MD_FILE, USER_JSON_DIR, RUNS_ROOT,
    ensureDirs, cleanReelsUserId, reelsUserId, resolveVerifiedReelsUserId, isSafeProjectId, reelsDbPath, scriptsDbPath,
    r2JsonReady, userDiskFile, readUserJson, writeUserJson, sanitizeAndFilterReels, readUserReels,
    DEFAULT_META_API_KEY, META_MODELS, getMetaBaseUrl, getModelApiKey, callMetaChat, parseJsonFromText,
    memorySessions, scheduleSessionsFlush, getSession, sendTake,
  } = ctx;

  const rendersCacheDir = path.join(STORYBANK_DIR, 'renders');
  const pruneOldRenderFiles = (maxAgeHours = 48) => {
    try {
      if (!fs.existsSync(rendersCacheDir)) return;
      const cutoff = Date.now() - maxAgeHours * 3600 * 1000;
      for (const name of fs.readdirSync(rendersCacheDir)) {
        const fp = path.join(rendersCacheDir, name);
        try {
          const st = fs.statSync(fp);
          if (st.isFile() && st.mtimeMs < cutoff) fs.unlinkSync(fp);
        } catch (_) {}
      }
    } catch (_) {}
  };
  setTimeout(() => pruneOldRenderFiles(48), 8000).unref?.();
  setInterval(() => pruneOldRenderFiles(48), 6 * 3600 * 1000).unref?.();

  router.get('/edits/queue-status', (_req, res) => {
    return res.json({ success: true, data: editsRenderQueue.getStats() });
  });

  router.get('/edits/render-capabilities', async (_req, res) => {
    const hyperframes = await isHyperframesAvailable();
    const gpu = detectGpuCapabilities();
    return res.json({
      success: true,
      data: {
        esbuildPretranspile: true,
        cdnCacheOverlayCompositor: true,
        ffmpegFpsModeCfr: true,
        editTableOverlayFps: resolveOverlayCaptureFps(),
        hyperframesPipelineAEnabled: true,
        hyperframes,
        gpu,
      },
    });
  });

  router.post('/render-video/hyperframes-check', async (req, res) => {
    const html = typeof req.body?.html === 'string' ? req.body.html : '';
    if (!isHyperframesCompositionHtml(html)) {
      return res.status(400).json({
        success: false,
        error: 'HTML is not a HyperFrames composition (requires data-composition-id and timing attributes).',
      });
    }
    const stagedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-hf-check-'));
    try {
      fs.writeFileSync(path.join(stagedDir, 'index.html'), html, 'utf8');
      const result = await checkHyperframesProject(stagedDir);
      return res.json({ success: Boolean(result.ok), ...result });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'HyperFrames check failed' });
    } finally {
      try { fs.rmSync(stagedDir, { recursive: true, force: true }); } catch {}
    }
  });

  const resolvePipelineBAudioForRemux = (runIdParam, cleanUrlParam, sfxUrlParam = '') => {
    let resolvedRunId = String(runIdParam || '').trim();
    const extractRunId = (urlStr) => {
      if (typeof urlStr !== 'string') return '';
      const m1 = urlStr.match(/\/api\/pipeline-b\/media\/([a-zA-Z0-9_-]{3,80})\/(?:clean|final|raw|sfx)/);
      if (m1) return m1[1];
      const m2 = urlStr.match(/\/pipeline-b\/([a-zA-Z0-9_-]{3,80})\//);
      if (m2) return m2[1];
      const m3 = urlStr.match(/(run-b-[a-zA-Z0-9_-]{3,80})/);
      if (m3) return m3[1];
      return '';
    };
    if (!resolvedRunId) resolvedRunId = extractRunId(cleanUrlParam) || extractRunId(sfxUrlParam);

    let cleanAudioPath = null;
    let sfxAudioPath = null;
    let cleanFallbackUrl = '';
    let sfxFallbackUrl = '';
    if (/^[a-zA-Z0-9_-]{3,80}$/.test(resolvedRunId)) {
      const baseRunsDir = path.resolve(process.cwd(), 'workspace', 'pipeline-b', 'runs');
      const runDir = path.resolve(baseRunsDir, resolvedRunId);
      if (runDir.startsWith(baseRunsDir + path.sep)) {
        for (const candidateName of ['clean_video.mp4', 'raw_video.mp4', 'final.mp4']) {
          const p = path.join(runDir, candidateName);
          if (fs.existsSync(p) && fs.statSync(p).size > 100) {
            cleanAudioPath = p;
            break;
          }
        }
        const sfxP = path.join(runDir, 'sfx.wav');
        if (fs.existsSync(sfxP) && fs.statSync(sfxP).size > 100) {
          sfxAudioPath = sfxP;
        }
        const statePath = path.join(runDir, 'state.json');
        if ((!cleanAudioPath || !sfxAudioPath) && fs.existsSync(statePath)) {
          try {
            const st = JSON.parse(fs.readFileSync(statePath, 'utf8'));
            if (!cleanAudioPath) {
              cleanFallbackUrl = st.cloudCleanVideoUrl || st.cleanVideoUrl || st.editPlan?.cleanVideoUrl || st.rawVideoUrl || '';
            }
            if (!sfxAudioPath) {
              sfxFallbackUrl = st.cloudSfxUrl || st.soundEffectsUrl || st.soundEffectsTrack?.url || '';
            }
          } catch {}
        }
      }
    }
    return { cleanAudioPath, sfxAudioPath, cleanFallbackUrl, sfxFallbackUrl, resolvedRunId };
  };

  const downloadAudioSourceToTemp = async (urlOrPath, destPath) => {
    const raw = String(urlOrPath || '').trim();
    if (!raw || raw.startsWith('blob:') || raw.startsWith('data:')) return null;
    if (raw.startsWith('/uploads/') || raw.startsWith('/assets/')) {
      const localPath = path.join(process.cwd(), 'public', raw.replace(/^\/+/, ''));
      if (fs.existsSync(localPath)) return localPath;
      const rootLocal = path.join(process.cwd(), raw.replace(/^\/+/, ''));
      if (fs.existsSync(rootLocal)) return rootLocal;
    }
    const fetchTarget = raw.startsWith('/api/')
      ? `http://127.0.0.1:${process.env.PORT || 8080}${raw}`
      : raw;
    if (/^https?:\/\//i.test(fetchTarget)) {
      const { default: fetch } = await import('node-fetch');
      const resp = await fetch(fetchTarget, { signal: AbortSignal.timeout(30000) });
      if (!resp.ok) return null;
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length < 256) return null;
      fs.writeFileSync(destPath, buf);
      return destPath;
    }
    return null;
  };

  const probeHasAudioStream = (mediaPath) => new Promise((resolve) => {
    if (!mediaPath || !fs.existsSync(mediaPath)) return resolve(false);
    const proc = spawn('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', mediaPath]);
    let out = '';
    const timer = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch (_) {}
      resolve(false);
    }, 15000);
    proc.stdout.on('data', (d) => { out += d.toString(); });
    proc.on('close', (code) => {
      clearTimeout(timer);
      resolve(code === 0 && out.trim().length > 0);
    });
    proc.on('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
  });

  // Helper: Transcode or remux WebM/MP4/H.264 Annex-B or JPEG frame sequence to H.264 MP4 + synced audio
  const remuxToH264Mp4 = async (inputBuffer, opts = {}) => {
    const {
      runId = '',
      cleanVideoUrl = '',
      sfxUrl = '',
      fps = 30,
      frameFiles = [],
      audioSourceBuffer = null,
    } = opts;
    const tempId = crypto.randomBytes(8).toString('hex');
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), `zeroedits-remux-${tempId}-`));
    const outputPath = path.join(tempDir, 'out.mp4');

    try {
      const videoInputArgs = [];
      if (Array.isArray(frameFiles) && frameFiles.length > 0) {
        const sorted = [...frameFiles].sort((a, b) => {
          const na = Number(String(a.fieldname || '').replace(/\D+/g, '')) || 0;
          const nb = Number(String(b.fieldname || '').replace(/\D+/g, '')) || 0;
          return na - nb;
        });
        sorted.forEach((f, idx) => {
          fs.writeFileSync(path.join(tempDir, `frame_${String(idx).padStart(6, '0')}.jpg`), f.buffer);
        });
        videoInputArgs.push('-framerate', String(fps), '-i', path.join(tempDir, 'frame_%06d.jpg'));
      } else {
        const isAnnexB = inputBuffer.length >= 4
          && inputBuffer[0] === 0 && inputBuffer[1] === 0
          && (inputBuffer[2] === 1 || (inputBuffer[2] === 0 && inputBuffer[3] === 1));
        const isMp4 = inputBuffer.length >= 8 && inputBuffer.subarray(4, 8).toString('ascii') === 'ftyp';
        const ext = isAnnexB ? 'h264' : (isMp4 ? 'mp4' : 'webm');
        const inputPath = path.join(tempDir, `in.${ext}`);
        fs.writeFileSync(inputPath, inputBuffer);
        if (isAnnexB) {
          videoInputArgs.push('-f', 'h264', '-framerate', String(fps), '-i', inputPath);
        } else {
          videoInputArgs.push('-i', inputPath);
        }
      }

      let {
        cleanAudioPath,
        sfxAudioPath,
        cleanFallbackUrl,
        sfxFallbackUrl,
        resolvedRunId,
      } = resolvePipelineBAudioForRemux(runId, cleanVideoUrl, sfxUrl);

      let hasVoiceAudio = await probeHasAudioStream(cleanAudioPath);
      if (!hasVoiceAudio && Buffer.isBuffer(audioSourceBuffer) && audioSourceBuffer.length > 256) {
        const uploadedAudioPath = path.join(tempDir, 'uploaded_audio_source.mp4');
        fs.writeFileSync(uploadedAudioPath, audioSourceBuffer);
        if (await probeHasAudioStream(uploadedAudioPath)) {
          cleanAudioPath = uploadedAudioPath;
          hasVoiceAudio = true;
        }
      }
      if (!hasVoiceAudio && resolvedRunId && typeof storage?.getPublicUrl === 'function') {
        const r2CleanUrl = storage.getPublicUrl(`pipeline-b/${resolvedRunId}/clean_video.mp4`);
        if (r2CleanUrl) {
          const fetchedR2Clean = await downloadAudioSourceToTemp(
            r2CleanUrl,
            path.join(tempDir, 'voice_r2_source.mp4')
          ).catch(() => null);
          if (fetchedR2Clean && await probeHasAudioStream(fetchedR2Clean)) {
            cleanAudioPath = fetchedR2Clean;
            hasVoiceAudio = true;
          }
        }
      }
      if (!hasVoiceAudio && (cleanVideoUrl || cleanFallbackUrl)) {
        const fetchedClean = await downloadAudioSourceToTemp(
          cleanVideoUrl || cleanFallbackUrl,
          path.join(tempDir, 'voice_source.mp4')
        ).catch(() => null);
        if (fetchedClean && await probeHasAudioStream(fetchedClean)) {
          cleanAudioPath = fetchedClean;
          hasVoiceAudio = true;
        }
      }

      let hasSfx = false;
      const isCustomSwappedSfx = Boolean(
        sfxUrl &&
        (!resolvedRunId || !String(sfxUrl).includes(`/api/pipeline-b/media/${resolvedRunId}/sfx`))
      );
      if (isCustomSwappedSfx) {
        const fetchedCustomSfx = await downloadAudioSourceToTemp(
          sfxUrl,
          path.join(tempDir, 'sfx_custom_source.wav')
        ).catch(() => null);
        if (fetchedCustomSfx && await probeHasAudioStream(fetchedCustomSfx)) {
          sfxAudioPath = fetchedCustomSfx;
          hasSfx = true;
        }
      }
      if (!hasSfx) {
        hasSfx = await probeHasAudioStream(sfxAudioPath);
      }
      if (!hasSfx && resolvedRunId && typeof storage?.getPublicUrl === 'function') {
        const r2SfxUrl = storage.getPublicUrl(`pipeline-b/${resolvedRunId}/sfx.wav`);
        if (r2SfxUrl) {
          const fetchedR2Sfx = await downloadAudioSourceToTemp(
            r2SfxUrl,
            path.join(tempDir, 'sfx_r2_source.wav')
          ).catch(() => null);
          if (fetchedR2Sfx && await probeHasAudioStream(fetchedR2Sfx)) {
            sfxAudioPath = fetchedR2Sfx;
            hasSfx = true;
          }
        }
      }
      if (!hasSfx && (sfxUrl || sfxFallbackUrl)) {
        const fetchedSfx = await downloadAudioSourceToTemp(
          sfxUrl || sfxFallbackUrl,
          path.join(tempDir, 'sfx_source.wav')
        ).catch(() => null);
        if (fetchedSfx && await probeHasAudioStream(fetchedSfx)) {
          sfxAudioPath = fetchedSfx;
          hasSfx = true;
        }
      }
      hasSfx = Boolean(hasSfx && sfxAudioPath && fs.existsSync(sfxAudioPath));

      if (!hasVoiceAudio && !hasSfx && (resolvedRunId || cleanVideoUrl)) {
        console.warn(`[EDITS-API] remuxToH264Mp4: No audio stream found for runId=${resolvedRunId || 'none'} cleanVideoUrl=${cleanVideoUrl || 'none'}`);
      }

      const runFfmpegMux = (useSfx) => new Promise((resolve, reject) => {
        const ffArgs = ['-y', ...videoInputArgs];
        if (hasVoiceAudio) ffArgs.push('-i', cleanAudioPath);
        if (useSfx) ffArgs.push('-i', sfxAudioPath);

        if (hasVoiceAudio && useSfx) {
          ffArgs.push(
            '-filter_complex',
            '[1:a]aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[voiceOut][voiceKey];[2:a]aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo,volume=1.45[sfxBase];[sfxBase][voiceKey]sidechaincompress=threshold=0.10:ratio=1.8:attack=18:release=160[sfxDuck];[voiceOut][sfxDuck]amix=inputs=2:duration=first:dropout_transition=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.95[outa]',
            '-map', '0:v:0',
            '-map', '[outa]',
            '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
            '-shortest'
          );
        } else if (hasVoiceAudio) {
          ffArgs.push(
            '-map', '0:v:0',
            '-map', '1:a:0',
            '-af', 'aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo',
            '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
            '-shortest'
          );
        } else if (useSfx) {
          ffArgs.push(
            '-map', '0:v:0',
            '-map', '1:a:0',
            '-af', 'aresample=async=1:first_pts=0,aformat=sample_rates=44100:channel_layouts=stereo',
            '-c:a', 'aac', '-b:a', '192k',
            '-shortest'
          );
        } else {
          ffArgs.push('-map', '0:v:0');
        }

        ffArgs.push(
          ...getH264VideoEncodeArgs({ preset: 'fast', crf: 17, profile: 'high' }),
          '-movflags', '+faststart',
          outputPath
        );

        const proc = spawn('ffmpeg', ffArgs);
        let stderr = '';
        const timer = setTimeout(() => {
          try { proc.kill('SIGKILL'); } catch (_) {}
          reject(new Error('FFmpeg remux timed out after 120s'));
        }, 120000);
        proc.stderr.on('data', (d) => { stderr += d.toString(); });
        proc.on('close', (code) => {
          clearTimeout(timer);
          if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
            resolve();
          } else {
            reject(new Error(`FFmpeg exited with code ${code}: ${stderr.slice(-400)}`));
          }
        });
        proc.on('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
      });

      if (hasSfx) {
        try {
          await runFfmpegMux(true);
        } catch (sfxMuxErr) {
          console.warn('[EDITS-API] remuxToH264Mp4 SFX mix failed, retrying without SFX:', sfxMuxErr.message);
          await runFfmpegMux(false);
        }
      } else {
        await runFfmpegMux(false);
      }

      if (hasVoiceAudio && !(await probeHasAudioStream(outputPath))) {
        console.warn('[EDITS-API] remuxToH264Mp4 output missed audio stream, forcing voice-only remux...');
        await runFfmpegMux(false);
      }

      return fs.readFileSync(outputPath);
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (_) {}
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // 7. Video Export, Remuxing & Cloudflare R2 Uploads
  // ──────────────────────────────────────────────────────────────────────────
  const rawBodyParser = express.raw({
    type: (r) => !String(r.headers['content-type'] || '').toLowerCase().includes('multipart/form-data'),
    limit: '250mb',
  });

  router.post('/remux-mp4', rawBodyParser, upload.any(), async (req, res) => {
    try {
      const files = Array.isArray(req.files) ? req.files : (req.file ? [req.file] : []);
      const videoFile = files.find((f) => f.fieldname === 'video');
      const uploadedAudioFile = files.find((f) => ['audioSource', 'audio', 'voice'].includes(f.fieldname));
      const frameFiles = files.filter((f) => /^frame_\d+/i.test(f.fieldname));
      let videoBuffer = null;
      if (videoFile && videoFile.buffer) {
        videoBuffer = videoFile.buffer;
      } else if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        videoBuffer = req.body;
      }

      if ((!videoBuffer || videoBuffer.length === 0) && frameFiles.length === 0) {
        return res.status(400).json({ success: false, error: 'No video payload received' });
      }

      // Check & deduct Shorts credits BEFORE running FFmpeg remux (claims client spend if already paid)
      let verifiedUserId = req.headers['x-user-id'] || req.query.userId || null;
      if (req.headers.authorization && typeof deps.requireAuth === 'function') {
        try {
          const authUser = await deps.requireAuth(req);
          if (authUser?.id) verifiedUserId = authUser.id;
        } catch (_) {}
      }
      const creditFn = deps.claimOrCreateSpend || consumeCredits;
      if (verifiedUserId && creditFn) {
        try {
          await creditFn(verifiedUserId, 5, 'zeroedits_story_render');
        } catch (credErr) {
          const status = credErr?.status || (String(credErr?.message || '').includes('Insufficient') ? 402 : 400);
          return res.status(status).json({ success: false, error: credErr.message });
        }
      }

      console.log(`[EDITS-API] Remuxing video (${videoBuffer?.length || 0} bytes, ${frameFiles.length} frames, runId=${req.query.runId || 'none'})...`);
      let finalBuffer = videoBuffer;
      try {
        finalBuffer = await editsRenderQueue.run('remux-mp4', () => remuxToH264Mp4(videoBuffer || Buffer.alloc(0), {
          runId: req.query.runId || '',
          cleanVideoUrl: req.query.cleanVideoUrl || '',
          sfxUrl: req.query.sfxUrl || '',
          fps: Math.max(24, Math.min(60, Number(req.query.fps) || 30)),
          frameFiles,
          audioSourceBuffer: uploadedAudioFile?.buffer || null,
        }));
        console.log(`[EDITS-API] ✅ FFmpeg remux complete (${finalBuffer.length} bytes)`);
      } catch (remuxErr) {
        const expectsAudioMux = Boolean(req.query.runId || req.query.cleanVideoUrl || uploadedAudioFile);
        if (frameFiles.length > 0 || !videoBuffer || expectsAudioMux) {
          throw remuxErr;
        }
        console.warn('[EDITS-API] FFmpeg remux fallback, using raw buffer:', remuxErr.message);
      }

      // Upload to Cloudflare R2 in background and attach CDN header
      const exportUserId = reelsUserId(req);
      const exportFileName = `users/${exportUserId}/zeroedits/exports/zeroedits_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
      let exportR2Url = null;
      try {
        if (storage && typeof storage.uploadToGCS === 'function') {
          const r2Url = await storage.uploadToGCS(finalBuffer, exportFileName, 'video/mp4');
          if (r2Url) {
            exportR2Url = r2Url;
            res.setHeader('X-CDN-Url', r2Url);
            res.setHeader('X-R2-Bucket', process.env.R2_BUCKET_NAME || 'zerolensbucket-cdn');
            console.log(`[EDITS-API] ✅ Export saved to R2: ${r2Url}`);
          }
        }
      } catch (r2Err) {
        console.warn('[EDITS-API] Optional R2 upload failed (continuing stream):', r2Err.message);
      }

      // Durable generation log: the finished video's R2 URL + export credits
      await logGenerationLog(deps, {
        req,
        engine: 'spark',
        stage: 'export',
        credits: verifiedUserId ? 5 : 0,
        status: 'ready',
        videoUrl: exportR2Url,
      });

      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', finalBuffer.length);
      const isDl = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
      res.setHeader('Content-Disposition', `${isDl ? 'attachment' : 'inline'}; filename="zeroedits_reel.mp4"`);
      return res.status(200).send(finalBuffer);
    } catch (err) {
      console.error('[EDITS-API] /remux-mp4 error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // Pipeline A has no server Remotion renderer in this deployment, so the
  // browser canvas recorder produces the picture and THIS endpoint is where
  // the sound actually enters the file: voice tracks at their start offsets
  // plus the SFX bed, mixed with a limiter and muxed into the MP4.
  router.post('/mux-export-audio', upload.fields([{ name: 'video', maxCount: 1 }, { name: 'audio', maxCount: 24 }]), async (req, res) => {
    const tempId = crypto.randomBytes(8).toString('hex');
    const tempDir = os.tmpdir();
    const written = [];
    try {
      const videoFile = req.files?.video?.[0];
      if (!videoFile?.buffer?.length) {
        return res.status(400).json({ success: false, error: 'No video payload received' });
      }
      const audioFiles = req.files?.audio || [];
      if (!audioFiles.length) {
        console.warn('[EDITS-API] /mux-export-audio called without audio files; remuxing video to H.264 MP4');
        const remuxed = await editsRenderQueue.run('mux-export-audio-remux', () => remuxToH264Mp4(videoFile.buffer));
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', remuxed.length);
        const isDl = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
        res.setHeader('Content-Disposition', `${isDl ? 'attachment' : 'inline'}; filename="zeroedits_reel.mp4"`);
        return res.send(remuxed);
      }
      let starts = []; let kinds = [];
      try { starts = JSON.parse(req.body?.starts || '[]'); } catch (_) {}
      try { kinds = JSON.parse(req.body?.kinds || '[]'); } catch (_) {}

      const videoExt = /mp4/i.test(videoFile.mimetype || '') || /\.mp4$/i.test(videoFile.originalname || '') ? 'mp4' : 'webm';
      const videoPath = path.join(tempDir, `zeroedits-mux-v-${tempId}.${videoExt}`);
      fs.writeFileSync(videoPath, videoFile.buffer); written.push(videoPath);
      const audioPaths = audioFiles.map((f, i) => {
        const p = path.join(tempDir, `zeroedits-mux-a-${tempId}-${i}.bin`);
        fs.writeFileSync(p, f.buffer); written.push(p);
        return p;
      });
      const outputPath = path.join(tempDir, `zeroedits-mux-out-${tempId}.mp4`); written.push(outputPath);

      // Pipeline A A7/A8 mix: voice at unity, SFX/bed side-chain ducked
      // under the voice, then loudness-normalized to -14 LUFS / -1 dBTP.
      const filters = [];
      const voiceLabels = [];
      const sfxLabels = [];
      audioPaths.forEach((_, i) => {
        const startMs = Math.max(0, Math.round((Number(starts[i]) || 0) * 1000));
        const isSfx = kinds[i] === 'sfx' || kinds[i] === 'bed' || kinds[i] === 'ambience';
        const gain = isSfx ? 0.7 : 1.0;
        filters.push(`[${i + 1}:a]adelay=${startMs}|${startMs},volume=${gain}[a${i}]`);
        (isSfx ? sfxLabels : voiceLabels).push(`[a${i}]`);
      });
      let mixLabel = null;
      if (voiceLabels.length && sfxLabels.length) {
        const voiceMix = voiceLabels.length > 1 ? `${voiceLabels.join('')}amix=inputs=${voiceLabels.length}:duration=longest:normalize=0[voice]` : null;
        if (voiceMix) { filters.push(voiceMix); }
        const voiceLabel = voiceMix ? '[voice]' : voiceLabels[0];
        const sfxMix = sfxLabels.length > 1 ? `${sfxLabels.join('')}amix=inputs=${sfxLabels.length}:duration=longest:normalize=0[sfxraw]` : null;
        if (sfxMix) { filters.push(sfxMix); }
        const sfxLabel = sfxMix ? '[sfxraw]' : sfxLabels[0];
        // Voice feeds both the mix (via asplit) and the ducker side-chain.
        filters.push(`${voiceLabel}asplit=2[voiceMix][voiceKey]`);
        filters.push(`${sfxLabel}[voiceKey]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=250[sfxduck]`);
        filters.push(`[voiceMix][sfxduck]amix=inputs=2:duration=longest:normalize=0[mixed]`);
        mixLabel = '[mixed]';
      } else {
        const only = voiceLabels.length ? voiceLabels : sfxLabels;
        if (only.length > 1) {
          filters.push(`${only.join('')}amix=inputs=${only.length}:duration=longest:normalize=0[mixed]`);
          mixLabel = '[mixed]';
        } else {
          mixLabel = only[0];
        }
      }
      filters.push(`${mixLabel}loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.95[aout]`);
      const audioMap = '[aout]';
      const args = ['-y', '-i', videoPath];
      audioPaths.forEach((p) => args.push('-i', p));
      args.push(
        '-filter_complex', filters.join(';'),
        '-map', '0:v', '-map', audioMap,
        ...getH264VideoEncodeArgs({ preset: 'fast', crf: 17, profile: 'high' }),
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
        outputPath
      );
      await editsRenderQueue.run('mux-export-audio', () => new Promise((resolve, reject) => {
        const proc = spawn(process.env.REELS_FFMPEG_PATH || 'ffmpeg', args);
        let stderr = '';
        const timer = setTimeout(() => {
          try { proc.kill('SIGKILL'); } catch (_) {}
          reject(new Error('FFmpeg audio mux timed out after 120s'));
        }, 120000);
        proc.stderr.on('data', (d) => { stderr += d.toString(); });
        proc.on('close', (code) => {
          clearTimeout(timer);
          if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) resolve();
          else reject(new Error(`FFmpeg mux exited with code ${code}: ${stderr.slice(-300)}`));
        });
        proc.on('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
      }));
      const outBuffer = fs.readFileSync(outputPath);
      // Pipeline A A10: credits are charged exactly once — here, on a
      // successful export with sound. Never before render, never on failure.
      let muxUserId = req.headers['x-user-id'] || req.body?.userId;
      if (req.headers.authorization && typeof deps.requireAuth === 'function') {
        try {
          const authUser = await deps.requireAuth(req);
          if (authUser?.id) muxUserId = authUser.id;
        } catch (_) {}
      }
      const creditFn = deps.claimOrCreateSpend || consumeCredits;
      if (muxUserId && creditFn) {
        try { await creditFn(muxUserId, 5, 'zeroedits_story_render'); } catch (credErr) { console.warn('[EDITS-API] Export credit deduction warning:', credErr.message); }
      }
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', outBuffer.length);
      const isDl = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
      res.setHeader('Content-Disposition', `${isDl ? 'attachment' : 'inline'}; filename="zeroedits_reel.mp4"`);
      res.send(outBuffer);
      // Fire-and-forget: archive the finished export to R2 + generation_logs
      (async () => {
        try {
          let r2Url = null;
          if (storage && typeof storage.uploadToGCS === 'function') {
            r2Url = await storage.uploadToGCS(
              outBuffer,
              `users/${reelsUserId(req)}/zeroedits/exports/zeroedits_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`,
              'video/mp4'
            );
          }
          await logGenerationLog(deps, {
            req,
            engine: 'spark',
            stage: 'export',
            status: 'ready',
            videoUrl: r2Url || null,
          });
        } catch (_) {}
      })();
      return;
    } catch (err) {
      console.error('[EDITS-API] /mux-export-audio error:', err);
      // Fallback: If audio filter failed, transcode raw video to H.264 MP4 so download succeeds
      try {
        const videoFile = req.files?.video?.[0];
        if (videoFile?.buffer?.length) {
          console.warn('[EDITS-API] Mux failed, falling back to remuxToH264Mp4 so user receives their video');
          const remuxed = await remuxToH264Mp4(videoFile.buffer);
          res.setHeader('Content-Type', 'video/mp4');
          res.setHeader('Content-Length', remuxed.length);
          const isDl = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
          res.setHeader('Content-Disposition', `${isDl ? 'attachment' : 'inline'}; filename="zeroedits_reel.mp4"`);
          return res.status(200).send(remuxed);
        }
      } catch (_) {}
      return res.status(500).json({ success: false, error: err.message });
    } finally {
      written.forEach((p) => { try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch (_) {} });
    }
  });

  // Deduplicated in-flight renders & recent status cache so background /prepare
  // and foreground /render-video share the exact same Chromium + FFmpeg job.
  const inflightRenders = new Map();
  const renderStatusCache = new Map();

  const resolveAudioToTempFile = async (srcUrl, tempDir, tag) => {
    const raw = String(srcUrl || '').trim();
    if (!raw || raw.startsWith('blob:')) return null;
    const urlExtMatch = raw.split('?')[0].match(/\.(m4a|mp3|wav|ogg|aac|webm)$/i);
    const ext = urlExtMatch ? urlExtMatch[0].toLowerCase() : '.bin';
    const outFile = path.join(tempDir, `rv-audio-${tag}${ext}`);
    const sfxMatch = raw.match(/\/api\/sfx\/([^/?#]+)/i);
    if (sfxMatch?.[1]) {
      const safeName = path.basename(decodeURIComponent(sfxMatch[1])).replace(/[^a-zA-Z0-9._-]/g, '');
      const localSfx = path.join(process.cwd(), 'public', 'sfx', safeName);
      if (fs.existsSync(localSfx)) return localSfx;
      if (storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
        try {
          const r2Res = await fetch(storage.getPublicUrl(`sfx/${safeName}`), { signal: AbortSignal.timeout(30000) });
          if (r2Res.ok) {
            fs.writeFileSync(outFile, Buffer.from(await r2Res.arrayBuffer()));
            return outFile;
          }
        } catch (_) {}
      }
    }
    const uploadMatch = raw.match(/\/api\/audio-uploads\/([^/?#]+)/i);
    if (uploadMatch?.[1]) {
      const safeName = path.basename(decodeURIComponent(uploadMatch[1])).replace(/[^a-zA-Z0-9._-]/g, '');
      const localUpload = path.join(process.cwd(), 'workspace', 'audio-uploads', safeName);
      if (fs.existsSync(localUpload)) return localUpload;
      if (storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
        try {
          const r2Res = await fetch(storage.getPublicUrl(`audio-uploads/${safeName}`), { signal: AbortSignal.timeout(30000) });
          if (r2Res.ok) {
            fs.writeFileSync(outFile, Buffer.from(await r2Res.arrayBuffer()));
            return outFile;
          }
        } catch (_) {}
      }
    }
    if (raw.startsWith('data:')) {
      const commaIdx = raw.indexOf(',');
      if (commaIdx < 0) return null;
      fs.writeFileSync(outFile, Buffer.from(raw.slice(commaIdx + 1), 'base64'));
      return outFile;
    }
    if (raw.startsWith('/')) {
      const localPublic = path.join(process.cwd(), 'public', raw.replace(/^\/+/, ''));
      if (fs.existsSync(localPublic)) return localPublic;
      const localUrl = `http://127.0.0.1:${process.env.PORT || 3002}${raw}`;
      const r = await fetch(localUrl, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) return null;
      fs.writeFileSync(outFile, Buffer.from(await r.arrayBuffer()));
      return outFile;
    }
    if (/^https?:\/\//i.test(raw)) {
      const r = await fetch(raw, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) return null;
      fs.writeFileSync(outFile, Buffer.from(await r.arrayBuffer()));
      return outFile;
    }
    if (fs.existsSync(raw)) return raw;
    return null;
  };

  const parseRenderPayload = (body = {}) => {
    const {
      sparkCode,
      reelHtml,
      storyboard,
      beats = [],
      format = 'clay3d',
      world = 'studio',
      duration = 15,
      fps = 30,
      aspectRatio = '9:16',
      audioTracks = [],
      soundEffectsUrl = '',
      soundEffectsEnabled = true,
      mobileFriendly = false,
    } = body || {};

    if (!sparkCode && !reelHtml && !storyboard && (!Array.isArray(beats) || beats.length === 0)) {
      return { error: 'sparkCode, reelHtml, or storyboard is required' };
    }

    const durNum = Math.max(Number(duration) || 0, Number(storyboard?.duration) || 0) || 10;
    const effectiveStoryboard = storyboard
      ? { ...storyboard, duration: durNum }
      : {
          duration: durNum,
          beats: Array.isArray(beats) && beats.length > 0 ? beats : [],
          format: format || 'clay3d',
          world: world || 'studio',
        };

    const normalizedAudioTracks = Array.isArray(audioTracks)
      ? audioTracks
          .filter((t) => t && t.url)
          .map((t) => ({ url: String(t.url), start: Number(t.start) || 0 }))
      : [];

    const renderHash = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          sparkCode: sparkCode || '',
          reelHtml: reelHtml || '',
          storyboard: effectiveStoryboard,
          format,
          world,
          duration: durNum,
          fps: Number(fps) || 30,
          aspectRatio,
          audioTracks: normalizedAudioTracks,
          soundEffectsUrl: soundEffectsEnabled ? (soundEffectsUrl || '') : '',
          soundEffectsEnabled: Boolean(soundEffectsEnabled),
          sfxMixV: 2,
          renderQualityV: 4,
          mobileFriendly: Boolean(mobileFriendly),
        })
      )
      .digest('hex')
      .slice(0, 24);

    const cacheDir = path.join(STORYBANK_DIR, 'renders');
    const cachedMp4Path = path.join(cacheDir, `${renderHash}.mp4`);
    return {
      sparkCode,
      reelHtml,
      effectiveStoryboard,
      format,
      world,
      durNum,
      fps: Number(fps) || 30,
      aspectRatio,
      normalizedAudioTracks,
      soundEffectsUrl,
      soundEffectsEnabled: Boolean(soundEffectsEnabled),
      mobileFriendly: Boolean(mobileFriendly),
      renderHash,
      cacheDir,
      cachedMp4Path,
    };
  };

  const ensureBundledMp4 = (parsed, { onProgress, onQueuePosition } = {}) => {
    const {
      sparkCode,
      reelHtml,
      effectiveStoryboard,
      durNum,
      fps,
      aspectRatio,
      normalizedAudioTracks,
      soundEffectsUrl,
      soundEffectsEnabled,
      mobileFriendly,
      renderHash,
      cacheDir,
      cachedMp4Path,
    } = parsed;

    if (fs.existsSync(cachedMp4Path) && fs.statSync(cachedMp4Path).size > 1000) {
      const existingR2Url =
        typeof storage?.isR2Configured === 'function' && storage.isR2Configured() && typeof storage?.getPublicUrl === 'function'
          ? storage.getPublicUrl(`renders/${renderHash}.mp4`)
          : null;
      return Promise.resolve({ outFilePath: cachedMp4Path, r2Url: existingR2Url });
    }

    const existing = inflightRenders.get(renderHash);
    if (existing) {
      if (typeof onProgress === 'function') {
        existing.progressListeners.add(onProgress);
        onProgress(existing.progress);
      }
      if (typeof onQueuePosition === 'function') {
        existing.queueListeners.add(onQueuePosition);
      }
      return existing.promise.finally(() => {
        if (typeof onProgress === 'function') existing.progressListeners.delete(onProgress);
        if (typeof onQueuePosition === 'function') existing.queueListeners.delete(onQueuePosition);
      });
    }

    const entry = {
      progress: 0.02,
      progressListeners: new Set(typeof onProgress === 'function' ? [onProgress] : []),
      queueListeners: new Set(typeof onQueuePosition === 'function' ? [onQueuePosition] : []),
      promise: null,
    };

    const notifyProgress = (p) => {
      const clamped = Math.min(0.99, Math.max(0, Number(p) || 0));
      entry.progress = clamped;
      renderStatusCache.set(renderHash, {
        status: 'rendering',
        progress: clamped,
        downloadPath: `/api/render-video/file/${renderHash}`,
        updatedAt: Date.now(),
      });
      entry.progressListeners.forEach((fn) => {
        try { fn(clamped); } catch (_) {}
      });
    };

    const notifyQueue = (pos, total) => {
      renderStatusCache.set(renderHash, {
        status: 'queued',
        progress: 0.01,
        queuePosition: pos,
        totalWaiting: total,
        downloadPath: `/api/render-video/file/${renderHash}`,
        updatedAt: Date.now(),
      });
      entry.queueListeners.forEach((fn) => {
        try { fn(pos, total); } catch (_) {}
      });
    };

    renderStatusCache.set(renderHash, {
      status: 'rendering',
      progress: 0.02,
      downloadPath: `/api/render-video/file/${renderHash}`,
      updatedAt: Date.now(),
    });

    entry.promise = editsRenderQueue
      .run(
        'render-video',
        async () => {
          if (fs.existsSync(cachedMp4Path) && fs.statSync(cachedMp4Path).size > 1000) {
            const existingR2Url =
              typeof storage?.isR2Configured === 'function' && storage.isR2Configured() && typeof storage?.getPublicUrl === 'function'
                ? storage.getPublicUrl(`renders/${renderHash}.mp4`)
                : null;
            return { outFilePath: cachedMp4Path, r2Url: existingR2Url };
          }

          const mixWavPath = null;
          const isLandscape = aspectRatio === '16:9';
          const hasExternalAudio = normalizedAudioTracks.length > 0 || (soundEffectsEnabled && Boolean(soundEffectsUrl));

          // Pre-fetch voiceover & SFX tracks in parallel WITH the GPU/Chromium video render so
          // audio inputs are already on disk in 0ms the instant video rendering finishes.
          const prefetchTempDir = hasExternalAudio
            ? fs.mkdtempSync(path.join(os.tmpdir(), 'zl-rv-audio-'))
            : null;
          const prefetchedAudioPromise = hasExternalAudio
            ? (async () => {
                const voicePromises = normalizedAudioTracks.map((t, i) =>
                  resolveAudioToTempFile(t.url, prefetchTempDir, `v-${i}`)
                    .then((f) => (f && fs.existsSync(f) ? { path: f, start: t.start, kind: 'voice' } : null))
                    .catch(() => null)
                );
                const sfxPromise =
                  soundEffectsEnabled && soundEffectsUrl
                    ? resolveAudioToTempFile(soundEffectsUrl, prefetchTempDir, 'sfx')
                        .then((sf) => (sf && fs.existsSync(sf) ? { path: sf, start: 0, kind: 'sfx' } : null))
                        .catch(() => null)
                    : Promise.resolve(mixWavPath ? { path: mixWavPath, start: 0, kind: 'sfx' } : null);
                const [voices, sfxItem] = await Promise.all([Promise.all(voicePromises), sfxPromise]);
                const resolvedInputs = voices.filter(Boolean);
                if (sfxItem) resolvedInputs.push(sfxItem);
                return resolvedInputs;
              })()
            : Promise.resolve([]);

          const renderVideoTrack = async () => {
            if (reelHtml && isHyperframesCompositionHtml(reelHtml)) {
              notifyProgress(0.12);
              const hfRes = await renderHyperframesHtmlWithFallback({
                html: reelHtml,
                fps,
                quality: 'looks',
                runCheck: true,
              });
              if (hfRes.rendered && hfRes.outputPath) {
                notifyProgress(hasExternalAudio ? 0.9 : 0.96);
                return { outMp4Path: hfRes.outputPath, engine: 'hyperframes' };
              }
              console.warn(`[/api/render-video] HyperFrames path skipped (${hfRes.reason}); falling back to standard renderer.`);
            }
            return renderClayReelToMp4({
              html: reelHtml || undefined,
              sparkCode: sparkCode || undefined,
              storyboard: effectiveStoryboard,
              mixWavPath: hasExternalAudio ? null : mixWavPath,
              width: isLandscape ? 1920 : 1080,
              height: isLandscape ? 1080 : 1920,
              fps,
              duration: durNum,
              mobileFriendly,
              onProgress: (p) => notifyProgress(hasExternalAudio ? p * 0.92 : p),
            });
          };

          const [rendered, resolvedInputs] = await Promise.all([
            renderVideoTrack(),
            prefetchedAudioPromise,
          ]);

          if (!rendered?.outMp4Path || !fs.existsSync(rendered.outMp4Path)) {
            if (prefetchTempDir) {
              try { fs.rmSync(prefetchTempDir, { recursive: true, force: true }); } catch (_) {}
            }
            throw new Error('Renderer did not produce an MP4 output file.');
          }

          const workDirToClean = path.dirname(rendered.outMp4Path);
          let finalMp4Path = rendered.outMp4Path;
          let muxedOutPath = null;

          try {
            if (hasExternalAudio) {
              try {
                const tempDir = workDirToClean;

                if (resolvedInputs.length > 0) {
                  muxedOutPath = path.join(tempDir, 'out_muxed.mp4');
                  const filters = [];
                  const voiceLabels = [];
                  const sfxLabels = [];
                  resolvedInputs.forEach((item, i) => {
                    const startMs = Math.max(0, Math.round((Number(item.start) || 0) * 1000));
                    const isSfx = item.kind === 'sfx';
                    const gain = isSfx ? (normalizedAudioTracks.length > 0 ? 0.22 : 0.75) : 1.0;
                    // Normalize mono/stereo & arbitrary mobile sample rates (e.g. iPhone .m4a / 16kHz wav) to 48kHz stereo before adelay/sidechaincompress
                    filters.push(
                      `[${i + 1}:a]aresample=48000:async=1:first_pts=0,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,adelay=${startMs}|${startMs},volume=${gain}[a${i}]`
                    );
                    (isSfx ? sfxLabels : voiceLabels).push(`[a${i}]`);
                  });

                  let mixLabel = null;
                  if (voiceLabels.length && sfxLabels.length) {
                    const voiceMix = voiceLabels.length > 1 ? `${voiceLabels.join('')}amix=inputs=${voiceLabels.length}:duration=longest:normalize=0[voice]` : null;
                    if (voiceMix) filters.push(voiceMix);
                    const voiceLabel = voiceMix ? '[voice]' : voiceLabels[0];
                    const sfxMix = sfxLabels.length > 1 ? `${sfxLabels.join('')}amix=inputs=${sfxLabels.length}:duration=longest:normalize=0[sfxraw]` : null;
                    if (sfxMix) filters.push(sfxMix);
                    const sfxLabel = sfxMix ? '[sfxraw]' : sfxLabels[0];
                    filters.push(`${voiceLabel}loudnorm=I=-14:TP=-1.5:LRA=11,asplit=2[voiceMix][voiceKey]`);
                    filters.push(`${sfxLabel}[voiceKey]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=250[sfxduck]`);
                    filters.push(`[voiceMix][sfxduck]amix=inputs=2:duration=longest:normalize=0[mixed]`);
                    mixLabel = '[mixed]';
                  } else {
                    const only = voiceLabels.length ? voiceLabels : sfxLabels;
                    if (only.length > 1) {
                      filters.push(`${only.join('')}amix=inputs=${only.length}:duration=longest:normalize=0[mixed]`);
                      mixLabel = '[mixed]';
                    } else {
                      mixLabel = only[0];
                    }
                  }
                  // Final EBU R128 loudnorm (-14 LUFS, TP -1.5 dBTP, LRA 11, 48kHz — matching compile-ad)
                  // applied ONCE on the final mixed output (voice + ducked SFX, voice-only, or SFX-only).
                  filters.push(`${mixLabel}loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.95,apad[aout]`);

                  const ffMuxArgs = ['-y', '-i', rendered.outMp4Path];
                  resolvedInputs.forEach((item) => ffMuxArgs.push('-i', item.path));
                  ffMuxArgs.push(
                    '-filter_complex', filters.join(';'),
                    '-map', '0:v', '-map', '[aout]',
                    '-c:v', 'copy',
                    '-c:a', 'aac', '-b:a', '192k',
                    '-t', String(durNum),
                    '-movflags', '+faststart',
                    muxedOutPath
                  );

                  await new Promise((resolve, reject) => {
                    const proc = spawn(process.env.REELS_FFMPEG_PATH || 'ffmpeg', ffMuxArgs);
                    let stderr = '';
                    const timer = setTimeout(() => {
                      try { proc.kill('SIGKILL'); } catch (_) {}
                      reject(new Error('FFmpeg render-video mux timed out after 120s'));
                    }, 120000);
                    proc.stderr.on('data', (d) => { stderr += d.toString(); });
                    proc.on('close', (code) => {
                      clearTimeout(timer);
                      if (code === 0 && fs.existsSync(muxedOutPath) && fs.statSync(muxedOutPath).size > 1000) resolve();
                      else reject(new Error(`FFmpeg render-video mux failed (${code}): ${stderr.slice(-300)}`));
                    });
                    proc.on('error', (err) => {
                      clearTimeout(timer);
                      reject(err);
                    });
                  });

                  finalMp4Path = muxedOutPath;
                }
              } catch (muxErr) {
                console.warn('[/api/render-video] Audio mux warning (returning video):', muxErr?.message);
              } finally {
                if (prefetchTempDir) {
                  try { fs.rmSync(prefetchTempDir, { recursive: true, force: true }); } catch (_) {}
                }
              }
            }

            if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
            const tmpCachePath = `${cachedMp4Path}.${process.pid}.${Date.now()}.tmp`;
            fs.copyFileSync(finalMp4Path, tmpCachePath);
            fs.renameSync(tmpCachePath, cachedMp4Path);
          } finally {
            try {
              if (workDirToClean && workDirToClean.includes('zerolens-clay-a6-')) {
                fs.rmSync(workDirToClean, { recursive: true, force: true });
              }
            } catch (_) {}
          }

          // Archive to Cloudflare R2 asynchronously in the background so the finished local MP4
          // is marked `ready` and streamed to the user immediately (saves 3–10s of upload wait).
          if (typeof storage?.isR2Configured === 'function' && storage.isR2Configured() && typeof storage?.uploadToR2 === 'function') {
            (async () => {
              try {
                const uploadedR2Url = await storage.uploadToR2(
                  fs.createReadStream(cachedMp4Path),
                  `renders/${renderHash}.mp4`,
                  'video/mp4'
                );
                if (uploadedR2Url) {
                  const existingSt = renderStatusCache.get(renderHash);
                  if (existingSt && existingSt.status === 'ready') {
                    renderStatusCache.set(renderHash, { ...existingSt, r2Url: uploadedR2Url, updatedAt: Date.now() });
                  }
                }
              } catch (r2Err) {
                console.warn('[/api/render-video] Background R2 upload skipped:', r2Err?.message);
              }
            })();
          }

          return { outFilePath: cachedMp4Path, r2Url: null };
        },
        { onQueuePosition: notifyQueue }
      )
      .then((resObj) => {
        renderStatusCache.set(renderHash, {
          status: 'ready',
          progress: 1,
          downloadPath: `/api/render-video/file/${renderHash}`,
          r2Url: resObj.r2Url || null,
          updatedAt: Date.now(),
        });
        return resObj;
      })
      .catch((err) => {
        renderStatusCache.set(renderHash, {
          status: 'failed',
          progress: 0,
          error: err?.message || 'Render failed',
          updatedAt: Date.now(),
        });
        throw err;
      })
      .finally(() => {
        inflightRenders.delete(renderHash);
      });

    inflightRenders.set(renderHash, entry);
    return entry.promise;
  };

  // Background pre-bundle endpoint: starts Chromium + FFmpeg + Voice/SFX mux right after preview loads
  // so clicking Download serves the bundled MP4 instantly with zero wait.
  router.post('/render-video/prepare', (req, res) => {
    const parsed = parseRenderPayload(req.body || {});
    if (parsed.error) return res.status(400).json({ success: false, error: parsed.error });
    const { renderHash, cachedMp4Path } = parsed;
    const downloadPath = `/api/render-video/file/${renderHash}`;
    if (fs.existsSync(cachedMp4Path) && fs.statSync(cachedMp4Path).size > 1000) {
      const existingR2Url =
        typeof storage?.isR2Configured === 'function' && storage.isR2Configured() && typeof storage?.getPublicUrl === 'function'
          ? storage.getPublicUrl(`renders/${renderHash}.mp4`)
          : null;
      return res.json({ success: true, renderHash, status: 'ready', progress: 1, downloadPath, ...(existingR2Url ? { r2Url: existingR2Url } : {}) });
    }
    ensureBundledMp4(parsed).catch((err) => {
      console.warn(`[/api/render-video/prepare] Background bundle failed (${renderHash}):`, err?.message);
    });
    const cur = renderStatusCache.get(renderHash);
    return res.status(202).json({
      success: true,
      renderHash,
      status: cur?.status || 'rendering',
      progress: cur?.progress ?? 0.02,
      downloadPath,
    });
  });

  router.get('/render-video/status/:hash', async (req, res) => {
    const safeHash = String(req.params.hash || '').trim();
    if (!/^[a-f0-9]{16,32}$/i.test(safeHash)) {
      return res.status(400).json({ success: false, error: 'Invalid render hash' });
    }
    const filePath = path.join(STORYBANK_DIR, 'renders', `${safeHash}.mp4`);
    const downloadPath = `/api/render-video/file/${safeHash}`;
    if (!inflightRenders.has(safeHash) && fs.existsSync(filePath) && fs.statSync(filePath).size > 1000) {
      const stCached = renderStatusCache.get(safeHash);
      const existingR2Url =
        stCached?.r2Url ||
        (typeof storage?.isR2Configured === 'function' && storage.isR2Configured() && typeof storage?.getPublicUrl === 'function'
          ? storage.getPublicUrl(`renders/${safeHash}.mp4`)
          : null);
      return res.json({ success: true, renderHash: safeHash, status: 'ready', progress: 1, downloadPath, ...(existingR2Url ? { r2Url: existingR2Url } : {}) });
    }
    const st = renderStatusCache.get(safeHash);
    if (st) {
      return res.json({ success: true, renderHash: safeHash, ...st });
    }
    // Multi-instance check: if another container finished & uploaded to R2, report ready immediately!
    if (typeof storage?.isR2Configured === 'function' && storage.isR2Configured() && typeof storage?.getPublicUrl === 'function') {
      try {
        const r2Url = storage.getPublicUrl(`renders/${safeHash}.mp4`);
        if (r2Url) {
          const headRes = await fetch(r2Url, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
          if (headRes.ok) {
            return res.json({ success: true, renderHash: safeHash, status: 'ready', progress: 1, downloadPath, r2Url });
          }
        }
      } catch (_) {}
    }
    return res.json({ success: true, renderHash: safeHash, status: 'missing', progress: 0, downloadPath });
  });

  router.post('/render-video', async (req, res) => {
    try {
      const parsed = parseRenderPayload(req.body || {});
      if (parsed.error) {
        return res.status(400).json({ success: false, error: parsed.error });
      }
      const { renderHash, cachedMp4Path } = parsed;

      if (fs.existsSync(cachedMp4Path) && fs.statSync(cachedMp4Path).size > 1000) {
        const stat = fs.statSync(cachedMp4Path);
        const downloadPath = `/api/render-video/file/${renderHash}`;
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', stat.size);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('X-Render-Download-Path', downloadPath);
        res.setHeader('Access-Control-Expose-Headers', 'X-Render-Download-Path, Content-Disposition, Content-Length');
        res.setHeader('Content-Disposition', 'attachment; filename="Zeroedits_Reel.mp4"');
        const stream = fs.createReadStream(cachedMp4Path);
        res.on('close', () => {
          if (!res.writableEnded) {
            try { stream.destroy(); } catch {}
          }
        });
        return stream.pipe(res);
      }

      // Keep long-running 30s-60s render streams alive on Node HTTP + reverse proxies
      req.setTimeout?.(600000);
      res.setTimeout?.(600000);

      // Stream live progress events followed by --VIDEO--\n + binary MP4
      // (consumed natively by useVideoExportState.ts)
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('X-Accel-Buffering', 'no');
      if (typeof res.flushHeaders === 'function') res.flushHeaders();

      const emitProgress = (p) => {
        if (res.writableEnded || res.destroyed) return;
        try {
          res.write(`${JSON.stringify({ type: 'progress', progress: Math.min(0.99, Math.max(0, Number(p) || 0)) })}\n`);
        } catch (_) {}
      };
      emitProgress(0.02);

      const { outFilePath, r2Url } = await ensureBundledMp4(parsed, {
        onProgress: emitProgress,
        onQueuePosition: (pos, total) => {
          if (res.writableEnded || res.destroyed) return;
          try {
            res.write(`${JSON.stringify({ type: 'queue', queuePosition: pos, totalWaiting: total })}\n`);
          } catch (_) {}
        },
      });

      emitProgress(1);
      try {
        res.write(
          `${JSON.stringify({
            type: 'ready',
            renderHash,
            downloadPath: `/api/render-video/file/${renderHash}`,
            ...(r2Url ? { r2Url } : {}),
          })}\n`
        );
      } catch (_) {}
      res.write('--VIDEO--\n');
      const outStream = fs.createReadStream(outFilePath);
      req.on('close', () => outStream.destroy());
      outStream.pipe(res);
      return;
    } catch (err) {
      console.error('[/api/render-video] Render error:', err);
      const statusCode = Number(err?.statusCode) || 500;
      if (res.headersSent) {
        try {
          res.write(
            `${JSON.stringify({
              type: 'error',
              error: err.message,
              ...(err?.queuePosition ? { queuePosition: err.queuePosition } : {}),
              ...(err?.retryAfter ? { retryAfter: err.retryAfter } : {}),
            })}\n`
          );
          res.end();
        } catch (_) {}
        return;
      }
      if (err?.retryAfter) res.setHeader('Retry-After', String(err.retryAfter));
      return res.status(statusCode).json({
        success: false,
        error: err.message,
        ...(err?.queuePosition ? { queuePosition: err.queuePosition } : {}),
      });
    }
  });

  // Direct GET attachment endpoint for rendered Pipeline A MP4s (essential for mobile browsers)
  router.get('/render-video/file/:hash', async (req, res) => {
    try {
      const safeHash = String(req.params.hash || '').trim();
      if (!/^[a-f0-9]{16,32}$/i.test(safeHash)) {
        return res.status(400).json({ success: false, error: 'Invalid render hash' });
      }
      const rawName = String(req.query.filename || 'Zeroedits_Reel.mp4').trim();
      const safeName = (rawName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'Zeroedits_Reel.mp4').slice(0, 80);
      const finalName = safeName.toLowerCase().endsWith('.mp4') ? safeName : `${safeName}.mp4`;

      const filePath = path.join(STORYBANK_DIR, 'renders', `${safeHash}.mp4`);
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (!fs.existsSync(filePath)) {
        // Fallback to R2 CDN if local render cache was cleared or served by a different Cloud Run instance
        if (typeof storage?.isR2Configured === 'function' && storage.isR2Configured() && typeof storage?.getPublicUrl === 'function') {
          const r2Url = storage.getPublicUrl(`renders/${safeHash}.mp4`);
          if (r2Url) {
            const reqHeaders = req.headers.range ? { Range: req.headers.range } : undefined;
            const r2Resp = await fetch(r2Url, {
              method: req.method === 'HEAD' ? 'HEAD' : 'GET',
              ...(reqHeaders ? { headers: reqHeaders } : {}),
            });
            if (r2Resp.ok || r2Resp.status === 206) {
              res.status(r2Resp.status === 206 ? 206 : 200);
              res.setHeader('Content-Type', 'video/mp4');
              res.setHeader('Accept-Ranges', 'bytes');
              res.setHeader('Cache-Control', 'private, max-age=3600');
              res.setHeader('Content-Disposition', `attachment; filename="${finalName}"`);
              const cl = r2Resp.headers.get('content-length');
              const cr = r2Resp.headers.get('content-range');
              if (cl) res.setHeader('Content-Length', cl);
              if (cr) res.setHeader('Content-Range', cr);
              if (req.method === 'HEAD') return res.end();
              if (r2Resp.body) {
                const { Readable } = await import('stream');
                // node-fetch returns a Node Readable (has .pipe); native fetch returns Web ReadableStream
                const nodeStream = typeof r2Resp.body.pipe === 'function'
                  ? r2Resp.body
                  : Readable.fromWeb(r2Resp.body);
                nodeStream.on('error', () => {
                  if (!res.headersSent) res.status(502).end();
                  else res.destroy();
                });
                req.on('close', () => {
                  if (typeof nodeStream.destroy === 'function') nodeStream.destroy();
                });
                return nodeStream.pipe(res);
              }
            }
          }
        }
        return res.status(404).json({ success: false, error: 'Rendered video expired or not found' });
      }
      const stat = fs.statSync(filePath);
      if (!stat.size || stat.size < 1000) {
        return res.status(404).json({ success: false, error: 'Rendered video is incomplete' });
      }

      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('Content-Disposition', `attachment; filename="${finalName}"`);

      const range = req.headers.range;
      if (range && req.method !== 'HEAD') {
        const parts = range.replace(/bytes=/, '').split('-');
        const rawStart = parseInt(parts[0], 10);
        const rawEnd = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
        const start = Number.isFinite(rawStart) ? Math.max(0, rawStart) : 0;
        const end = Number.isFinite(rawEnd) ? Math.min(stat.size - 1, rawEnd) : stat.size - 1;
        if (start >= stat.size || end < start) {
          res.setHeader('Content-Range', `bytes */${stat.size}`);
          return res.status(416).end();
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
        res.setHeader('Content-Length', end - start + 1);
        const stream = fs.createReadStream(filePath, { start, end });
        req.on('close', () => stream.destroy());
        return stream.pipe(res);
      }

      // Guard against Cloud Run's 32 MiB HTTP/1.1 non-ranged response cap by redirecting large 1080p MP4s
      // to a presigned R2 URL with ResponseContentDisposition: attachment so mobile browsers save instead of playing inline.
      if (
        req.method !== 'HEAD' &&
        stat.size > 24 * 1024 * 1024 &&
        typeof storage?.isR2Configured === 'function' &&
        storage.isR2Configured()
      ) {
        const r2Key = `renders/${safeHash}.mp4`;
        const signedUrl =
          typeof storage?.createR2ReadUrl === 'function'
            ? await storage.createR2ReadUrl({
                key: r2Key,
                contentType: 'video/mp4',
                downloadName: finalName,
                expiresIn: 1800,
              }).catch(() => null)
            : null;
        const fallbackUrl = typeof storage?.getPublicUrl === 'function' ? storage.getPublicUrl(r2Key) : null;
        const redirectTarget = signedUrl || fallbackUrl;
        if (redirectTarget) {
          res.setHeader('Cache-Control', 'no-store');
          return res.redirect(302, redirectTarget);
        }
      }

      res.setHeader('Content-Length', stat.size);
      if (req.method === 'HEAD') {
        return res.status(200).end();
      }
      const stream = fs.createReadStream(filePath);
      req.on('close', () => stream.destroy());
      return stream.pipe(res);
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to read render file' });
    }
  });

  router.all('/audio-story/media/:runId', (req, res) => {
    return handleAudioStoryMedia(req, res);
  });

  return router;
}
