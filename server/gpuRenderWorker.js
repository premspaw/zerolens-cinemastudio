// server/gpuRenderWorker.js — Dedicated Scale-to-Zero Cloud Run NVIDIA L4 GPU Render Worker
// Handles ONLY heavy video rendering for Z Animator (Pipeline A) and Z Editor (Pipeline B).
// Deployed with --min-instances=0 so it bills $0 when idle and spins up only on active renders.

import express from 'express';
import multer from 'multer';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { detectGpuCapabilities } from './lib/gpuAcceleration.js';
import { renderClayReelToMp4 } from './routes/clayPipelineRenderer.js';
import { compositeHydrogenFinalMp4 } from './pipeline-b/media/overlayCompositor.js';
import { buildCleanCutVideo } from './pipeline-b/media/ffmpegCutter.js';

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
      if (result.thumbnailPath && fs.existsSync(result.thumbnailPath)) {
        try {
          const thumbBuf = fs.readFileSync(result.thumbnailPath);
          if (thumbBuf.length > 0 && thumbBuf.length < 180_000) {
            res.setHeader('x-thumbnail-b64', thumbBuf.toString('base64'));
          }
        } catch (_) {}
      }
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

app.listen(PORT, '0.0.0.0', () => {
  const caps = detectGpuCapabilities();
  console.log(`[GPU-WORKER] Listening on :${PORT} | GPU=${caps.hasGpuDevice} | NVENC=${caps.useNvenc} | GPU-Chromium=${caps.useGpuChromium}`);
});

