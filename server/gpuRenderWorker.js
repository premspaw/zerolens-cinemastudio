// server/gpuRenderWorker.js — Dedicated Scale-to-Zero GPU Render Worker
// Handles ONLY heavy video rendering for Z Animator (Pipeline A), Z Editor (Pipeline B) and
// Edit Table. Only this file serves /render/edit-table.
//
// Deploy target: Modal T4 via `python -m modal deploy modal_gpu_worker.py` (min_containers=0,
// so it bills $0 when idle and boots only when a render arrives). That deploy prints the
// endpoint URL — copy it verbatim into GPU_RENDER_WORKER_URL; a URL missing the trailing
// -<function>.<region> segment 404s at Modal's edge before it ever reaches this server.
// `scripts/deploy-gpu-worker.ps1` is the legacy Cloud Run path and is NOT the active deploy.
//
// /health is public (registered before verifyWorkerSecret) so `npm run gpu:doctor` can tell
// "wrong address" (404) from "wrong secret" (401) without rendering anything.

import express from 'express';
import multer from 'multer';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { detectGpuCapabilities } from './lib/gpuAcceleration.js';
import { renderClayReelToMp4 } from './routes/clayPipelineRenderer.js';
import { compositeHydrogenFinalMp4 } from './pipeline-b/media/overlayCompositor.js';
import { buildCleanCutVideo } from './pipeline-b/media/ffmpegCutter.js';
import { renderEditTableFfmpeg } from './routes/edits/subrouters/editTableMediaHelpers.js';

process.env.GPU_RENDER_WORKER_MODE = '1';

const app = express();
const PORT = Number(process.env.PORT) || 8080;
const WORKER_SECRET = String(process.env.GPU_RENDER_WORKER_SECRET || '').trim();

const uploadTmpDir = path.join(os.tmpdir(), 'zerolens-gpu-worker-uploads');
fs.mkdirSync(uploadTmpDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadTmpDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file?.originalname || '.bin') || '.bin';
      cb(null, `gpu-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: {
    fileSize: 500 * 1024 * 1024, // 500 MB max input video
    fieldSize: 25 * 1024 * 1024, // 25 MB max HTML/TSX payload
  },
});

function verifyWorkerSecret(req, res, next) {
  if (!WORKER_SECRET) return next();
  const provided = String(req.headers['x-gpu-worker-secret'] || '').trim();
  const a = Buffer.from(provided);
  const b = Buffer.from(WORKER_SECRET);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ success: false, error: 'Unauthorized GPU worker request' });
  }
  return next();
}

app.get('/health', (_req, res) => {
  const caps = detectGpuCapabilities();
  res.json({
    ok: true,
    service: 'zerolens-gpu-render-worker',
    // Advertised so a caller can tell THIS app apart from the depth-only
    // zerolens-motion-gpu-worker app (which only exposes /health + /depth-extract).
    routes: ['/render/z-animator', '/render/z-editor-composite', '/render/z-editor-cut', '/render/edit-table'],
    scaleToZero: true,
    gpu: caps,
  });
});

// ── Z Animator (Pipeline A) GPU Render Endpoint ─────────────────────────────
app.post(
  '/render/z-animator',
  verifyWorkerSecret,
  upload.fields([{ name: 'mixWav', maxCount: 1 }]),
  async (req, res) => {
    const startedAt = Date.now();
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-gpu-za-'));
    const uploadedWav = req.files?.mixWav?.[0]?.path || null;
    try {
      const html = String(req.body?.html || '');
      const sparkCode = String(req.body?.sparkCode || '');
      if (!html && !sparkCode) {
        return res.status(400).json({ success: false, error: 'Missing html or sparkCode' });
      }
      const width = Math.max(360, Math.min(2160, Number(req.body?.width) || 1080));
      const height = Math.max(360, Math.min(3840, Number(req.body?.height) || 1920));
      const fps = Math.max(24, Math.min(60, Number(req.body?.fps) || 30));
      const duration = Math.max(2, Math.min(90, Number(req.body?.duration) || 10));
      const mobileFriendly = req.body?.mobileFriendly === '1' || req.body?.mobileFriendly === 'true';

      const result = await renderClayReelToMp4({
        html: html || undefined,
        sparkCode: sparkCode || '',
        mixWavPath: uploadedWav,
        outDir: workDir,
        width,
        height,
        fps,
        duration,
        mobileFriendly,
        skipRemoteGpu: true,
      });

      const mp4Buf = fs.readFileSync(result.outMp4Path);
      // Never put base64 thumbnails in HTTP headers: Node's 16 KB header limit and Modal's 64 KB
      // aiohttp line limit reject large x-thumbnail-b64 headers with Header overflow / 500.
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', mp4Buf.length);
      res.setHeader('x-render-ms', String(Date.now() - startedAt));
      return res.status(200).send(mp4Buf);
    } catch (err) {
      console.error('[GPU-WORKER] /render/z-animator failed:', err);
      return res.status(500).json({ success: false, error: err?.message || 'GPU render failed' });
    } finally {
      try { fs.rmSync(workDir, { recursive: true, force: true }); } catch (_) {}
      if (uploadedWav) {
        try { fs.unlinkSync(uploadedWav); } catch (_) {}
      }
    }
  }
);

// ── Z Editor (Pipeline B) GPU Overlay Composite Endpoint ────────────────────
app.post(
  '/render/z-editor-composite',
  verifyWorkerSecret,
  upload.fields([
    { name: 'cleanVideo', maxCount: 1 },
    { name: 'sfxAudio', maxCount: 1 },
  ]),
  async (req, res) => {
    const startedAt = Date.now();
    const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-gpu-ze-'));
    const cleanFile = req.files?.cleanVideo?.[0]?.path || '';
    const sfxFile = req.files?.sfxAudio?.[0]?.path || '';
    try {
      if (!cleanFile || !fs.existsSync(cleanFile)) {
        return res.status(400).json({ success: false, error: 'Missing cleanVideo upload' });
      }
      const sparkCode = String(req.body?.sparkCode || '');
      const assContent = String(req.body?.assContent || '');
      if (sparkCode) {
        fs.writeFileSync(path.join(runDir, 'MasterReel.tsx'), sparkCode, 'utf8');
      }
      const outputPath = path.join(runDir, 'final.mp4');
      await compositeHydrogenFinalMp4({
        runDir,
        cleanPath: cleanFile,
        sfxPath: sfxFile || '',
        outputPath,
        captionOverrides: assContent ? { burnCaptions: true, rawAssContent: assContent } : null,
        skipRemoteGpu: true,
      });

      const stat = fs.statSync(outputPath);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', stat.size);
      res.setHeader('x-render-ms', String(Date.now() - startedAt));
      const stream = fs.createReadStream(outputPath);
      stream.on('end', () => {
        try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (_) {}
        if (cleanFile) try { fs.unlinkSync(cleanFile); } catch (_) {}
        if (sfxFile) try { fs.unlinkSync(sfxFile); } catch (_) {}
      });
      stream.on('error', () => {
        try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (_) {}
        if (cleanFile) try { fs.unlinkSync(cleanFile); } catch (_) {}
        if (sfxFile) try { fs.unlinkSync(sfxFile); } catch (_) {}
      });
      return stream.pipe(res);
    } catch (err) {
      console.error('[GPU-WORKER] /render/z-editor-composite failed:', err);
      try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (_) {}
      if (cleanFile) try { fs.unlinkSync(cleanFile); } catch (_) {}
      if (sfxFile) try { fs.unlinkSync(sfxFile); } catch (_) {}
      return res.status(500).json({ success: false, error: err?.message || 'GPU composite failed' });
    }
  }
);

// ── Z Editor (Pipeline B) NVENC GPU Clean-Cut & Voice Polish Endpoint ───────
app.post(
  '/render/z-editor-cut',
  verifyWorkerSecret,
  upload.fields([{ name: 'rawVideo', maxCount: 1 }]),
  async (req, res) => {
    const startedAt = Date.now();
    const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-gpu-cut-'));
    const rawFile = req.files?.rawVideo?.[0]?.path || '';
    try {
      if (!rawFile || !fs.existsSync(rawFile)) {
        return res.status(400).json({ success: false, error: 'Missing rawVideo upload' });
      }
      const edlSegments = JSON.parse(String(req.body?.edlSegments || '[]'));
      const rawDuration = Number(req.body?.rawDuration) || 0;
      const hasAudio = req.body?.hasAudio !== 'false' && req.body?.hasAudio !== '0';
      const fps = Math.max(24, Math.min(60, Number(req.body?.fps) || 30));
      const width = Number(req.body?.width) || 0;
      const height = Number(req.body?.height) || 0;
      const outputPath = path.join(runDir, 'clean.mp4');

      const result = await buildCleanCutVideo({
        rawVideoPath: rawFile,
        edlSegments,
        outputPath,
        rawDuration,
        hasAudio,
        fps,
        width,
        height,
        skipRemoteGpu: true,
      });
      if (result?.fallbackUsed || !fs.existsSync(outputPath) || fs.statSync(outputPath).size < 1024) {
        throw new Error(result?.stderrTail || 'GPU cut did not produce clean video');
      }

      const stat = fs.statSync(outputPath);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', stat.size);
      res.setHeader('x-render-ms', String(Date.now() - startedAt));
      const stream = fs.createReadStream(outputPath);
      const cleanup = () => {
        try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (_) {}
        if (rawFile) try { fs.unlinkSync(rawFile); } catch (_) {}
      };
      stream.on('end', cleanup);
      stream.on('error', cleanup);
      return stream.pipe(res);
    } catch (err) {
      console.error('[GPU-WORKER] /render/z-editor-cut failed:', err);
      try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (_) {}
      if (rawFile) try { fs.unlinkSync(rawFile); } catch (_) {}
      return res.status(500).json({ success: false, error: err?.message || 'GPU cut failed' });
    }
  }
);

// ── Edit Table Full HD 1080x1920 NVENC GPU Render Endpoint ──────────────────
app.post(
  '/render/edit-table',
  verifyWorkerSecret,
  upload.fields([
    { name: 'rawVideo', maxCount: 1 },
    // Must stay above the number of maya_/overlay_/sfx_ assets in editTableGpuRender.js's
    // `assets` set: exceeding maxCount makes multer reject the request, the offload returns
    // null, and the export silently falls back to CPU — the exact symptom we just chased.
    { name: 'assets', maxCount: 64 },
  ]),
  async (req, res) => {
    const startedAt = Date.now();
    const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-gpu-et-'));
    const uploadedRaw = req.files?.rawVideo?.[0]?.path || '';
    const uploadedAssets = Array.isArray(req.files?.assets) ? req.files.assets : [];
    try {
      const r2ReadUrl = String(req.body?.r2ReadUrl || '').trim();
      const rawVideoPath = path.join(runDir, 'raw_video.mp4');
      if (r2ReadUrl && /^https:\/\//i.test(r2ReadUrl)) {
        const dl = await fetch(r2ReadUrl, { signal: AbortSignal.timeout(180000) });
        if (!dl.ok || !dl.body) {
          throw new Error(`Could not stream R2 raw video (${dl.status})`);
        }
        const nodeStream = typeof dl.body.pipe === 'function' ? dl.body : Readable.fromWeb(dl.body);
        await pipeline(nodeStream, fs.createWriteStream(rawVideoPath));
      } else if (uploadedRaw && fs.existsSync(uploadedRaw)) {
        fs.copyFileSync(uploadedRaw, rawVideoPath);
      } else {
        return res.status(400).json({ success: false, error: 'Missing rawVideo or r2ReadUrl' });
      }

      for (const asset of uploadedAssets) {
        const safeName = path.basename(asset?.originalname || asset?.filename || '');
        if (safeName && asset?.path && fs.existsSync(asset.path)) {
          fs.copyFileSync(asset.path, path.join(runDir, safeName));
        }
      }

      const bodyPayload = JSON.parse(String(req.body?.payload || '{}'));
      const outputPath = path.join(runDir, 'edit_table_export.mp4');
      const result = await renderEditTableFfmpeg({
        rawVideoPath,
        outputPath,
        clips: bodyPayload.clips || [],
        aspectRatio: bodyPayload.aspectRatio || '9:16',
        hasAudio: bodyPayload.hasAudio !== false,
        grade: bodyPayload.grade || 'none',
        burnSubtitles: Boolean(bodyPayload.burnSubtitles),
        editedWords: Array.isArray(bodyPayload.editedWords) ? bodyPayload.editedWords : [],
        loudnorm: bodyPayload.loudnorm !== false,
        animations: Array.isArray(bodyPayload.animations) ? bodyPayload.animations : [],
        backgrounds: Array.isArray(bodyPayload.backgrounds) ? bodyPayload.backgrounds : [],
        sfxCues: Array.isArray(bodyPayload.sfxCues) ? bodyPayload.sfxCues : [],
        captionStyle: bodyPayload.captionStyle || 'hormozi',
        captionSizeScale: bodyPayload.captionSizeScale ?? 1,
        captionYPercent: bodyPayload.captionYPercent,
        fullHd: true,
        skipRemoteGpu: true,
      });

      if (!fs.existsSync(outputPath) || fs.statSync(outputPath).size < 2048) {
        throw new Error('GPU Edit Table export did not produce a valid MP4.');
      }

      res.setHeader('x-edit-table-result', JSON.stringify(result));
      const caps = detectGpuCapabilities();
      const stat = fs.statSync(outputPath);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', stat.size);
      res.setHeader('x-render-ms', String(Date.now() - startedAt));
      res.setHeader('x-gpu-nvenc', caps.useNvenc ? '1' : '0');
      const stream = fs.createReadStream(outputPath);
      const cleanup = () => {
        try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (_) {}
        if (uploadedRaw) try { fs.unlinkSync(uploadedRaw); } catch (_) {}
        for (const a of uploadedAssets) {
          if (a?.path) try { fs.unlinkSync(a.path); } catch (_) {}
        }
      };
      stream.on('end', cleanup);
      stream.on('error', cleanup);
      return stream.pipe(res);
    } catch (err) {
      console.error('[GPU-WORKER] /render/edit-table failed:', err);
      try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (_) {}
      if (uploadedRaw) try { fs.unlinkSync(uploadedRaw); } catch (_) {}
      for (const a of uploadedAssets) {
        if (a?.path) try { fs.unlinkSync(a.path); } catch (_) {}
      }
      return res.status(500).json({ success: false, error: err?.message || 'GPU Edit Table render failed' });
    }
  }
);

app.listen(PORT, '0.0.0.0', () => {
  const caps = detectGpuCapabilities();
  console.log(`[GPU-WORKER] Listening on :${PORT} | GPU=${caps.hasGpuDevice} | NVENC=${caps.useNvenc} | GPU-Chromium=${caps.useGpuChromium}`);
});

