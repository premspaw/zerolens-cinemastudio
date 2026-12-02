// server/pipeline-b/pipelineBRouter.js — HTTP REST API Router for Pipeline B
// Strict ZeroLens Law: File must remain <= 600 lines.

import express from 'express';
import multer from 'multer';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { Readable } from 'stream';
import { globalPipelineBQueue, stagePrivateRecording } from './queue/jobQueue.js';
import { executePipelineBRun, exportPipelineBFinalVideo } from './pipelineBOrchestrator.js';
import { buildCleanCutVideo } from './media/ffmpegCutter.js';
import { probeMediaExact } from './media/mediaProbe.js';
import { auditPipelineBRun } from './media/qaAuditor.js';
import { generateHydrogenVisualOverlay } from './media/motionDirector.js';
import { generatePipelineBSoundEffects } from './media/sfxPlanner.js';
import { callArgonSearchTool } from './brain/argonDirector.js';
import { buildCaptionSegments } from './media/wordTranscriber.js';
import { isAsyncJobRequest, runAsyncJob, getAsyncJob, loadAsyncJob } from '../routes/edits/shared/asyncJobs.js';

const MAX_PIPELINE_B_BYTES = Number(process.env.PIPELINE_B_MAX_BYTES) || 500 * 1024 * 1024;
const MAX_PIPELINE_B_DURATION_SEC = Number(process.env.PIPELINE_B_MAX_DURATION_SEC) || 180;

const uploadTmpDir = path.join(os.tmpdir(), 'zerolens-pipeline-b-uploads');
try { fs.mkdirSync(uploadTmpDir, { recursive: true }); } catch {}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      try { fs.mkdirSync(uploadTmpDir, { recursive: true }); } catch {}
      cb(null, uploadTmpDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file?.originalname || '.mp4') || '.mp4';
      cb(null, `pb-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: MAX_PIPELINE_B_BYTES },
});

export default function createPipelineBRouter(deps = {}) {
  const router = express.Router();
  const storage = deps.storageService;
  const consumeCredits = deps.consumeCredits;
  const runsRoot = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs');

  const SHARED_PLACEHOLDER_IDS = new Set([
    '', 'anon', 'anonymous', 'default', 'default-creator', 'default_creator', 'guest', 'public', 'unknown', 'null', 'undefined',
  ]);
  const cleanUserId = (raw) => String(raw || '').trim().replace(/[^\w-]+/g, '_');
  const resolvePipelineBUserId = async (req) => {
    if (req.headers?.authorization && typeof deps.requireAuth === 'function') {
      try {
        const user = await deps.requireAuth(req);
        const uid = cleanUserId(user?.id);
        return uid && !SHARED_PLACEHOLDER_IDS.has(uid.toLowerCase()) ? uid : null;
      } catch (_) {
        return null;
      }
    }
    const raw = req.headers?.['x-user-id'] || req.body?.userId || req.query?.userId || '';
    const uid = cleanUserId(raw);
    return uid && !SHARED_PLACEHOLDER_IDS.has(uid.toLowerCase()) ? uid : null;
  };
  const readDiskRunOwner = (runFolder) => {
    try {
      const sf = path.join(runFolder, 'state.json');
      if (!fs.existsSync(sf)) return '';
      const st = JSON.parse(fs.readFileSync(sf, 'utf8'));
      return cleanUserId(st?.ownerUserId || st?.editPlan?.ownerUserId || '');
    } catch (_) {
      return '';
    }
  };
  const assertRunAccess = async (req, runFolder, state = null) => {
    const ownerId = cleanUserId(
      state?.ownerUserId || state?.editPlan?.ownerUserId || state?.result?.ownerUserId || readDiskRunOwner(runFolder)
    );
    if (!ownerId || SHARED_PLACEHOLDER_IDS.has(ownerId.toLowerCase())) return { allowed: true, ownerId: '' };
    const callerId = await resolvePipelineBUserId(req);
    if (!callerId || callerId !== ownerId) {
      return { allowed: false, ownerId, callerId };
    }
    return { allowed: true, ownerId, callerId };
  };

  router.use((req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': '*',
    });
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  const streamFileWithRange = (filePath, req, res, contentType = 'video/mp4') => {
    try {
      if (!fs.existsSync(filePath)) {
        if (!res.headersSent) res.status(404).json({ error: 'File not found' });
        return;
      }
      const stat = fs.statSync(filePath);
      const fileSize = stat.size;
      const range = req.headers.range;
      const isDownload = req.query.download === '1' || req.query.download === 'true';
      const downloadName = path.basename(filePath) || 'ZeroLens_Edited.mp4';
      const dispHeader = isDownload ? { 'Content-Disposition': `attachment; filename="${downloadName}"` } : {};

      const MAX_RANGE_CHUNK = 8 * 1024 * 1024; // Keep every HTTP/1.1 chunk well below Cloud Run's 32 MiB response ceiling
      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const rawStart = parseInt(parts[0], 10);
        const requestedEnd = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        const start = Number.isFinite(rawStart) ? Math.max(0, rawStart) : 0;
        const cappedEnd = Math.min(fileSize - 1, start + MAX_RANGE_CHUNK - 1);
        const end = Number.isFinite(requestedEnd) ? Math.min(cappedEnd, requestedEnd) : cappedEnd;

        if (start >= fileSize || end < start) {
          res.writeHead(416, {
            'Content-Range': `bytes */${fileSize}`,
            'Access-Control-Allow-Origin': '*',
          });
          return res.end();
        }

        const chunksize = end - start + 1;
        const file = fs.createReadStream(filePath, { start, end });
        file.on('error', () => {
          if (!res.headersSent) res.status(500).end();
          else res.destroy();
        });
        req.on('close', () => file.destroy());

        const head = {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
          'Access-Control-Allow-Headers': '*',
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunksize,
          'Content-Type': contentType,
          ...dispHeader,
        };
        res.writeHead(206, head);
        file.pipe(res);
      } else {
        const head = {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
          'Access-Control-Allow-Headers': '*',
          'Accept-Ranges': 'bytes',
          'Content-Length': fileSize,
          'Content-Type': contentType,
          ...dispHeader,
        };
        res.writeHead(200, head);
        if (req.method === 'HEAD') {
          return res.end();
        }
        const stream = fs.createReadStream(filePath);
        stream.on('error', () => {
          if (!res.headersSent) res.status(500).end();
          else res.destroy();
        });
        req.on('close', () => stream.destroy());
        stream.pipe(res);
      }
    } catch (err) {
      if (!res.headersSent) res.status(500).json({ error: err.message });
    }
  };

  /**
   * POST /api/pipeline-b/upload
   * Receives video and enqueues background processing.
   */
  router.post('/upload', upload.single('video'), async (req, res) => {
    try {
      const requestedRunId = String(req.body?.runId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const phoneSession = req.body?.phoneSession;
      if (phoneSession && (req.file || req.body.r2Key)) return res.status(400).json({ error: 'Supply one recording source.' });
      const runId = (phoneSession ? crypto.randomUUID() : requestedRunId) || `run-b-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      const runFolder = path.join(runsRoot, runId);
      if (!fs.existsSync(runFolder)) fs.mkdirSync(runFolder, { recursive: true });

      const rawVideoPath = path.join(runFolder, 'raw_video.mp4');
      let sourceR2Key = String(req.body?.r2Key || '').trim();
      if (sourceR2Key.startsWith('zeroedits/uploads/phone/')) return res.sendStatus(403);
      if (phoneSession) {
        const take = deps.mobileDirectorCtx?.getSession(phoneSession);
        if (!take?.hasVideo || take.takeStorage !== 'r2') return res.status(404).json({ error: 'Confirmed phone recording not found.' });
        sourceR2Key = take.mediaKey;
      }

      if (phoneSession) {
        if (!storage?.downloadPrivateR2ToFile) return res.status(503).json({ error: 'Private storage is unavailable.' });
      } else if (req.file?.path && fs.existsSync(req.file.path)) {
        const uploadedSize = fs.statSync(req.file.path).size;
        if (uploadedSize > MAX_PIPELINE_B_BYTES) {
          try { fs.unlinkSync(req.file.path); } catch {}
          return res.status(413).json({
            success: false,
            error: `Video exceeds maximum size of ${Math.round(MAX_PIPELINE_B_BYTES / (1024 * 1024))} MB.`,
          });
        }
        try {
          fs.renameSync(req.file.path, rawVideoPath);
        } catch (_) {
          fs.copyFileSync(req.file.path, rawVideoPath);
          try { fs.unlinkSync(req.file.path); } catch {}
        }
      } else if (req.file?.buffer) {
        if (req.file.buffer.length > MAX_PIPELINE_B_BYTES) {
          return res.status(413).json({
            success: false,
            error: `Video exceeds maximum size of ${Math.round(MAX_PIPELINE_B_BYTES / (1024 * 1024))} MB.`,
          });
        }
        fs.writeFileSync(rawVideoPath, req.file.buffer);
      } else if (
        sourceR2Key.startsWith('zeroedits/uploads/') &&
        typeof storage?.downloadPrivateR2ToFile === 'function'
      ) {
        await storage.downloadPrivateR2ToFile(sourceR2Key, rawVideoPath);
      } else {
        return res.status(400).json({ success: false, error: 'No video file or valid upload key supplied' });
      }

      // Server-side ingest cap: enforce size & exact ffprobe duration BEFORE R2 upload or job enqueue
      if (!phoneSession && fs.existsSync(rawVideoPath)) {
        const sizeBytes = fs.statSync(rawVideoPath).size;
        if (sizeBytes > MAX_PIPELINE_B_BYTES) {
          try { fs.rmSync(runFolder, { recursive: true, force: true }); } catch {}
          return res.status(413).json({
            success: false,
            error: `Video (${(sizeBytes / (1024 * 1024)).toFixed(1)} MB) exceeds max allowed size (${Math.round(MAX_PIPELINE_B_BYTES / (1024 * 1024))} MB).`,
          });
        }
        const ingestProbe = await probeMediaExact(rawVideoPath).catch(() => null);
        if (!ingestProbe || !Number.isFinite(ingestProbe.duration) || ingestProbe.duration <= 0) {
          try { fs.rmSync(runFolder, { recursive: true, force: true }); } catch {}
          return res.status(400).json({
            success: false,
            error: 'Uploaded file is not a valid readable video.',
          });
        }
        if (ingestProbe.duration > MAX_PIPELINE_B_DURATION_SEC + 0.5) {
          try { fs.rmSync(runFolder, { recursive: true, force: true }); } catch {}
          return res.status(413).json({
            success: false,
            error: `Video is ${ingestProbe.duration.toFixed(1)}s long (server cap: ${MAX_PIPELINE_B_DURATION_SEC}s). Please trim before uploading.`,
          });
        }
      }

      // Remote CDN upload (Cloudflare R2 or Google Cloud Storage)
      // Note: both phoneSession and /api/r2 keys (zeroedits/uploads/...) live in REELS_PRIVATE_R2_BUCKET,
      // so we store them as privateSourceKey for cross-instance self-healing rather than fabricating a public CDN URL.
      const isPrivateBucketKey = Boolean(phoneSession || sourceR2Key.startsWith('zeroedits/uploads/'));
      let publicUrl = '';
      if (sourceR2Key && !isPrivateBucketKey) {
        publicUrl = `https://cdn.zerolens.in/${sourceR2Key}`;
      } else if (req.file && fs.existsSync(rawVideoPath)) {
        try {
          if (typeof storage?.uploadFileToR2 === 'function' && storage?.isR2Configured?.()) {
            publicUrl = await storage.uploadFileToR2(rawVideoPath, `pipeline-b/${runId}/raw_video.mp4`, 'video/mp4');
          } else if (typeof storage?.uploadToGCS === 'function') {
            publicUrl = await storage.uploadToGCS(fs.readFileSync(rawVideoPath), `pipeline-b/${runId}/raw_video.mp4`, 'video/mp4');
          }
        } catch (upErr) {
          console.warn(`[PIPELINE-B-ROUTER] Raw video R2 backup skipped for ${runId}:`, upErr?.message || upErr);
        }
      }

      const userScript = String(req.body?.script || req.body?.userScript || '').trim();
      const rawTemplateId = String(req.body?.templateId || 'storyExplainer').trim();
      // Active Pipeline B talking-head templates: storyExplainer (Yapping), motion3d (3D Motion), imageStory (Image Story), auto.
      // Coming-soon templates (cutout, clay3d, gallery) fall back cleanly to Yapping Style.
      const ACTIVE_PIPELINE_B_TEMPLATES = new Set(['storyExplainer', 'yappingStory', 'motion3d', 'imageStory', 'auto']);
      const templateId = ACTIVE_PIPELINE_B_TEMPLATES.has(rawTemplateId) ? rawTemplateId : 'storyExplainer';
      const cuttingPace = ['fast', 'normal', 'slow'].includes(req.body?.cuttingPace) ? req.body.cuttingPace : 'normal';
      const engine = String(req.body?.engine || '').trim();
      const modelOverride = String(req.body?.modelOverride || req.body?.coderModel || '').trim();
      const soundEffectsEnabled =
        req.body?.soundEffectsEnabled !== 'false' &&
        req.body?.soundEffectsEnabled !== false &&
        req.body?.soundEffectsEnabled !== '0';
      const ownerUserId = (await resolvePipelineBUserId(req)) || '';

      // Enqueue the job immediately into our BullMQ / concurrency controller
      const uploadToCloud = typeof storage?.uploadToGCS === 'function' ? storage.uploadToGCS.bind(storage) : null;
      const uploadFileToR2 =
        storage?.isR2Configured?.() && typeof storage?.uploadFileToR2 === 'function'
          ? storage.uploadFileToR2.bind(storage)
          : null;
      const queueStatus = await globalPipelineBQueue.enqueueJob({
        runId, videoPath: rawVideoPath, cloudVideoUrl: publicUrl, privateSourceKey: isPrivateBucketKey ? sourceR2Key : '', userScript, templateId, cuttingPace, engine, modelOverride, soundEffectsEnabled, ownerUserId,
        runnerFn: async (onProgress) => {
          if (phoneSession) await stagePrivateRecording(sourceR2Key, rawVideoPath, storage.downloadPrivateR2ToFile);
          return executePipelineBRun({
            runId, videoPath: rawVideoPath, cloudVideoUrl: publicUrl, userScript, templateId, cuttingPace, engine, modelOverride, soundEffectsEnabled, ownerUserId, onProgress, uploadToCloud, uploadFileToR2,
          });
        },
      });

      return res.json({
        success: true, runId, status: queueStatus.status, currentStage: queueStatus.currentStage, queuePosition: queueStatus.queuePosition,
        state: { runId, status: queueStatus.status.toLowerCase(), currentStage: queueStatus.currentStage, progress: queueStatus.progress || 10 },
        videoUrl: publicUrl || `/api/pipeline-b/media/${runId}/clean`,
      });
    } catch (err) {
      console.error('[PIPELINE-B-ROUTER] Upload failed:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  const resolveMediaFromState = (runId, runFolder, state) => {
    const reelTsxPath = path.join(runFolder, 'TalkingHeadReel.tsx');
    const diskMotionCode = fs.existsSync(reelTsxPath) ? fs.readFileSync(reelTsxPath, 'utf8') : '';
    const resolvedMotion = state?.motionCode || state?.editPlan?.motionCode || diskMotionCode || '';
    const resolvedSpark = state?.sparkCode || state?.editPlan?.sparkCode || resolvedMotion || '';
    const sfxExists = fs.existsSync(path.join(runFolder, 'sfx.wav'));
    const cleanExists = fs.existsSync(path.join(runFolder, 'clean_video.mp4')) || fs.existsSync(path.join(runFolder, 'clean.mp4'));
    const rawSfx = state?.soundEffectsUrl || state?.cloudSfxUrl || state?.editPlan?.soundEffectsUrl || state?.soundEffectsTrack?.url;
    const resolvedSfxUrl = sfxExists || rawSfx
      ? `/api/pipeline-b/media/${runId}/sfx`
      : undefined;
    const rawClean = state?.cleanVideoUrl || state?.cloudCleanUrl || state?.editPlan?.cleanVideoUrl;
    const resolvedCleanUrl = rawClean && (/^https?:\/\//i.test(rawClean) || rawClean.startsWith('/api/pipeline-b/media/') || cleanExists)
      ? rawClean
      : (cleanExists ? `/api/pipeline-b/media/${runId}/clean` : undefined);
    const rawTrack = state?.soundEffectsTrack || state?.editPlan?.soundEffectsTrack;
    const soundEffectsTrack = resolvedSfxUrl ? { ...(rawTrack || {}), url: resolvedSfxUrl } : undefined;
    return { resolvedMotion, resolvedSpark, resolvedSfxUrl, resolvedCleanUrl, soundEffectsTrack };
  };

  /**
   * GET /api/pipeline-b/status/:runId
   */
  router.get('/status/:runId', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    try {
      const { runId } = req.params;
      const runFolder = path.join(runsRoot, runId);
      const status = await globalPipelineBQueue.getJobStatus(runId);
      const state = status.state || status.result || {
        runId, status: status.status === 'COMPLETED' ? 'completed' : 'processing',
        currentStage: status.currentStage, progress: status.progress,
      };
      const access = await assertRunAccess(req, runFolder, { ...status, ...state });
      if (!access.allowed) {
        return res.status(403).json({ success: false, error: 'Forbidden: this video belongs to another user.' });
      }
      const isDone =
        status.status === 'COMPLETED' ||
        state?.status === 'completed' ||
        state?.currentStage === 'PREVIEW_READY';
      if (!isDone) {
        const cleanReadyOnDisk =
          fs.existsSync(path.join(runFolder, 'clean_video.mp4')) &&
          fs.statSync(path.join(runFolder, 'clean_video.mp4')).size > 1024;
        const cleanReadyInCloud = Boolean(
          status.cloudCleanUrl || state?.cloudCleanUrl || /^https?:\/\//i.test(status.cleanVideoUrl || state?.cleanVideoUrl || '')
        );
        const earlyCleanUrl =
          cleanReadyOnDisk ||
          cleanReadyInCloud ||
          state?.currentStage === 'CLEAN_CUT_READY' ||
          status.currentStage === 'CLEAN_CUT_READY'
            ? `/api/pipeline-b/media/${runId}/clean`
            : undefined;
        return res.json({
          success: true,
          runId,
          status: status.status,
          currentStage: state?.currentStage || status.currentStage,
          progress: status.progress,
          queuePosition: status.queuePosition,
          ...(earlyCleanUrl ? { cleanVideoUrl: earlyCleanUrl, cleanCutReady: true } : {}),
          error: status.error || state?.error || undefined,
          state: {
            runId,
            status: state?.status || status.status,
            currentStage: state?.currentStage || status.currentStage,
            progress: state?.progress ?? status.progress,
            ...(earlyCleanUrl ? { cleanVideoUrl: earlyCleanUrl, cleanCutReady: true } : {}),
            error: state?.error || undefined,
          },
        });
      }
      const { resolvedMotion, resolvedSpark, resolvedSfxUrl, resolvedCleanUrl, soundEffectsTrack } =
        resolveMediaFromState(runId, path.join(runsRoot, runId), state);

      return res.json({
        success: true, runId, ...status, motionCode: resolvedMotion, sparkCode: resolvedSpark,
        cleanVideoUrl: resolvedCleanUrl, soundEffectsTrack, soundEffectsUrl: resolvedSfxUrl,
        wordsUrl: `/api/pipeline-b/media/${runId}/words`,
        timelineUrl: `/api/pipeline-b/media/${runId}/timeline`,
        tokenUsage: state?.tokenUsage || state?.editPlan?.tokenUsage || undefined,
        costBreakdown: state?.costBreakdown || state?.editPlan?.costBreakdown || undefined,
        shortsCharged: state?.shortsCharged ?? state?.costBreakdown?.shortsDeducted ?? undefined,
        state,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * GET /api/pipeline-b/preview/:runId
   */
  router.get('/preview/:runId', async (req, res) => {
    try {
      const { runId } = req.params;
      const runFolder = path.join(runsRoot, runId);
      const status = await globalPipelineBQueue.getJobStatus(runId);
      const state = status.result || status;
      const access = await assertRunAccess(req, runFolder, state);
      if (!access.allowed) {
        return res.status(403).json({ success: false, error: 'Forbidden: this video belongs to another user.' });
      }
      const { resolvedMotion, resolvedSpark, resolvedSfxUrl, resolvedCleanUrl, soundEffectsTrack } =
        resolveMediaFromState(runId, runFolder, state);

      return res.json({
        success: true, motionCode: resolvedMotion, sparkCode: resolvedSpark,
        cleanVideoUrl: resolvedCleanUrl, soundEffectsTrack, soundEffectsUrl: resolvedSfxUrl, state,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * GET /api/pipeline-b/media/:runId/:type
   */
  router.get('/media/:runId/:type', async (req, res) => {
    try {
      const { runId, type } = req.params;
      const runFolder = path.join(runsRoot, runId);

      let targetPath = null;
      let contentType = 'video/mp4';
      if (type === 'clean') {
        const clean1 = path.join(runFolder, 'clean_video.mp4');
        const clean2 = path.join(runFolder, 'clean.mp4');
        const rawP = path.join(runFolder, 'raw_video.mp4');
        if (fs.existsSync(clean1)) targetPath = clean1;
        else if (fs.existsSync(clean2)) targetPath = clean2;
        else if (fs.existsSync(rawP)) targetPath = rawP;
      } else if (type === 'final') {
        const finalP = path.join(runFolder, 'final.mp4');
        const cleanP = path.join(runFolder, 'clean_video.mp4');
        const clean2 = path.join(runFolder, 'clean.mp4');
        const rawP = path.join(runFolder, 'raw_video.mp4');
        if (fs.existsSync(finalP)) targetPath = finalP;
        else if (fs.existsSync(cleanP)) targetPath = cleanP;
        else if (fs.existsSync(clean2)) targetPath = clean2;
        else if (fs.existsSync(rawP)) targetPath = rawP;
      } else if (type === 'raw') {
        const rawP = path.join(runFolder, 'raw_video.mp4');
        if (fs.existsSync(rawP)) targetPath = rawP;
      } else if (type === 'sfx' || type === 'soundeffects' || type === 'sound-effects') {
        const sfxP = path.join(runFolder, 'sfx.wav');
        if (fs.existsSync(sfxP)) {
          targetPath = sfxP;
          contentType = 'audio/wav';
        }
      } else if (type === 'timeline') {
        const tlP = path.join(runFolder, 'timeline.json');
        if (fs.existsSync(tlP)) {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          return res.send(fs.readFileSync(tlP, 'utf8'));
        }
        // Fallback to state.json or R2 timeline.json after container restart
        const stFile = path.join(runFolder, 'state.json');
        let st = fs.existsSync(stFile) ? JSON.parse(fs.readFileSync(stFile, 'utf8')) : null;
        if (!st) {
          const jobStatus = await globalPipelineBQueue.getJobStatus(runId).catch(() => null);
          st = jobStatus?.state || jobStatus?.result || null;
        }
        const embeddedTimeline = st?.timeline || st?.editPlan?.timeline;
        if (embeddedTimeline) {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          return res.json(embeddedTimeline);
        }
        try {
          const storage = await import('../../services/storageService.js');
          if (storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
            const tlUrl = storage.getPublicUrl(`pipeline-b/${runId}/timeline.json`);
            if (tlUrl) {
              const up = await fetch(tlUrl);
              if (up.ok) {
                res.setHeader('Content-Type', 'application/json');
                res.setHeader('Cache-Control', 'no-store');
                return res.send(await up.text());
              }
            }
          }
        } catch (_) {}
        return res.status(404).json({ error: 'Timeline not found' });
      } else if (type === 'words') {
        const wP = path.join(runFolder, 'words.json');
        if (fs.existsSync(wP)) {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          return res.send(fs.readFileSync(wP, 'utf8'));
        }
        const stFile = path.join(runFolder, 'state.json');
        let st = fs.existsSync(stFile) ? JSON.parse(fs.readFileSync(stFile, 'utf8')) : null;
        if (!st) {
          const jobStatus = await globalPipelineBQueue.getJobStatus(runId).catch(() => null);
          st = jobStatus?.state || jobStatus?.result || null;
        }
        const editWords = st?.editPlan?.editWords || st?.manifest?.editWords;
        if (Array.isArray(editWords) && editWords.length > 0) {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          return res.json({
            version: 1,
            runId,
            fps: 30,
            duration: Number(st?.editPlan?.cleanDuration || st?.manifest?.totalDuration || 10),
            words: editWords,
            phrases: st?.editPlan?.editedTranscript || [],
          });
        }
        try {
          const storage = await import('../../services/storageService.js');
          if (storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
            const wUrl = storage.getPublicUrl(`pipeline-b/${runId}/words.json`);
            if (wUrl) {
              const up = await fetch(wUrl);
              if (up.ok) {
                res.setHeader('Content-Type', 'application/json');
                res.setHeader('Cache-Control', 'no-store');
                return res.send(await up.text());
              }
            }
          }
        } catch (_) {}
        return res.status(404).json({ error: 'words.json not found' });
      } else {
        const customP = path.join(runFolder, `${type}.mp4`);
        if (fs.existsSync(customP)) targetPath = customP;
      }

      const isSfx = type === 'sfx' || type === 'soundeffects' || type === 'sound-effects';
      const wantDownload = req.query.download === '1' || req.query.download === 'true';
      const ext = isSfx ? 'wav' : 'mp4';
      const rawReqName = String(req.query.filename || '').trim();
      const safeReqName = rawReqName
        ? (rawReqName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80))
        : `ZeroLens_${runId}_${type}.${ext}`;
      const finalFilename = safeReqName.toLowerCase().endsWith(`.${ext}`) ? safeReqName : `${safeReqName}.${ext}`;

      // Cloud Run enforces a hard 32 MiB HTTP/1.1 response cap. For full downloads (?download=1) or
      // non-Range video responses > 20 MiB, redirect straight to Cloudflare R2 (presigned with Content-Disposition
      // when downloading) so large 1080x1920 MP4s NEVER trigger Cloud Run 500 "Response size was too large"!
      const CLOUD_RUN_SAFE_DIRECT_BYTES = 20 * 1024 * 1024;
      const localSize = targetPath && fs.existsSync(targetPath) ? fs.statSync(targetPath).size : 0;
      const needsR2Redirect =
        !isSfx &&
        req.method !== 'HEAD' &&
        !req.headers.range &&
        (wantDownload || localSize > CLOUD_RUN_SAFE_DIRECT_BYTES);

      if (needsR2Redirect) {
        try {
          const storageMod = await import('../../services/storageService.js');
          if (storageMod?.isR2Configured?.()) {
            const preferredKey =
              type === 'final'
                ? `pipeline-b/${runId}/final.mp4`
                : type === 'clean'
                ? `pipeline-b/${runId}/clean_video.mp4`
                : `pipeline-b/${runId}/raw_video.mp4`;
            // Ensure local file is persisted to R2 before redirecting
            if (targetPath && fs.existsSync(targetPath)) {
              const pubCheckUrl = typeof storageMod.getPublicUrl === 'function' ? storageMod.getPublicUrl(preferredKey) : '';
              let existsOnR2 = false;
              if (pubCheckUrl) {
                const h = await fetch(pubCheckUrl, { method: 'HEAD', signal: AbortSignal.timeout(6000) }).catch(() => null);
                existsOnR2 = Boolean(h?.ok);
              }
              if (!existsOnR2 && typeof storageMod.uploadFileToR2 === 'function') {
                await storageMod.uploadFileToR2(targetPath, preferredKey, 'video/mp4').catch(() => null);
              }
            }
            const candidateKeys =
              type === 'final'
                ? [`pipeline-b/${runId}/final.mp4`, `pipeline-b/${runId}/clean_video.mp4`, `pipeline-b/${runId}/raw_video.mp4`]
                : type === 'clean'
                ? [`pipeline-b/${runId}/clean_video.mp4`, `pipeline-b/${runId}/raw_video.mp4`]
                : [`pipeline-b/${runId}/raw_video.mp4`];
            for (const r2Key of candidateKeys) {
              const pubUrl = typeof storageMod.getPublicUrl === 'function' ? storageMod.getPublicUrl(r2Key) : '';
              if (!pubUrl) continue;
              const h = await fetch(pubUrl, { method: 'HEAD', signal: AbortSignal.timeout(6000) }).catch(() => null);
              if (!h?.ok) continue;
              const redirectUrl =
                typeof storageMod.createR2ReadUrl === 'function'
                  ? (await storageMod.createR2ReadUrl({
                      key: r2Key,
                      contentType: 'video/mp4',
                      ...(wantDownload ? { downloadName: finalFilename } : {}),
                      expiresIn: 1800,
                    }).catch(() => null)) || pubUrl
                  : pubUrl;
              res.setHeader('Cache-Control', 'no-store');
              return res.redirect(302, redirectUrl);
            }
          }
        } catch (redirErr) {
          console.warn('[PIPELINE-B-MEDIA] R2 redirect fallback warning:', redirErr?.message);
        }
      }

      // Serve local disk file directly when present (Range requests are capped at 8 MiB per 206 chunk)
      if (targetPath && fs.existsSync(targetPath)) {
        return streamFileWithRange(targetPath, req, res, contentType);
      }

      // Redirect/proxy R2 CDN when local file was cleaned up or container restarted
      const stFile = path.join(runFolder, 'state.json');
      let st = fs.existsSync(stFile) ? JSON.parse(fs.readFileSync(stFile, 'utf8')) : null;
      if (!st) {
        const jobStatus = await globalPipelineBQueue.getJobStatus(runId).catch(() => null);
        st = jobStatus?.state || jobStatus?.result || null;
      }
      const cloudUrl = isSfx
        ? st?.cloudSfxUrl || st?.soundEffectsUrl || st?.soundEffectsTrack?.url
        : type === 'raw'
        ? st?.cloudVideoUrl
        : type === 'final'
        ? st?.finalVideoUrl || st?.cloudCleanUrl || st?.cleanVideoUrl || st?.videoUrl || st?.cloudVideoUrl
        : (st?.cloudCleanUrl || st?.cleanVideoUrl || st?.finalVideoUrl || st?.videoUrl || st?.cloudVideoUrl);
      const proxyUpstreamDownload = async (upstreamUrl) => {
        // For non-Range video GETs > 20 MiB, redirect straight to upstream R2 URL to avoid Cloud Run 32 MiB 500 error
        let reqHeaders;
        if (req.headers.range) {
          const m = String(req.headers.range).match(/bytes=(\d+)-(\d*)/i);
          if (m) {
            const rStart = Number(m[1]) || 0;
            const maxEnd = rStart + 8 * 1024 * 1024 - 1;
            const rEnd = m[2] ? Math.min(Number(m[2]), maxEnd) : maxEnd;
            reqHeaders = { Range: `bytes=${rStart}-${rEnd}` };
          } else {
            reqHeaders = { Range: req.headers.range };
          }
        } else if (!isSfx && req.method !== 'HEAD') {
          const headCheck = await fetch(upstreamUrl, { method: 'HEAD', signal: AbortSignal.timeout(8000) }).catch(() => null);
          const upSize = Number(headCheck?.headers?.get('content-length') || 0);
          if (headCheck?.ok && (wantDownload || upSize > CLOUD_RUN_SAFE_DIRECT_BYTES)) {
            res.setHeader('Cache-Control', 'no-store');
            res.redirect(302, upstreamUrl);
            return true;
          }
        }
        const upstream = await fetch(upstreamUrl, {
          method: req.method === 'HEAD' ? 'HEAD' : 'GET',
          ...(reqHeaders ? { headers: reqHeaders } : {}),
        });
        if (!upstream.ok && upstream.status !== 206) return false;
        const upstreamLen = upstream.headers.get('content-length');
        const upstreamRange = upstream.headers.get('content-range');
        const upstreamType = (upstream.headers.get('content-type') || '').toLowerCase();
        const safeContentType =
          !isSfx && (!upstreamType || upstreamType.includes('octet-stream'))
            ? 'video/mp4'
            : (upstreamType || contentType);
        res.setHeader('Content-Type', safeContentType);
        if (upstreamLen) res.setHeader('Content-Length', upstreamLen);
        if (upstreamRange) res.setHeader('Content-Range', upstreamRange);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader(
          'Content-Disposition',
          `${wantDownload ? 'attachment' : 'inline'}; filename="${finalFilename}"`
        );
        if (req.method === 'HEAD') {
          res.status(upstream.status === 206 ? 206 : 200).end();
          return true;
        }
        if (!upstream.body) return false;
        res.status(upstream.status === 206 ? 206 : 200);
        const nodeStream = typeof upstream.body.pipe === 'function' ? upstream.body : Readable.fromWeb(upstream.body);
        nodeStream.on('error', () => {
          if (!res.headersSent) res.status(502).end();
          else res.destroy();
        });
        req.on('close', () => {
          if (typeof nodeStream.destroy === 'function') nodeStream.destroy();
        });
        nodeStream.pipe(res);
        return true;
      };

      if (cloudUrl && /^https?:\/\//i.test(cloudUrl)) {
        const proxied = await proxyUpstreamDownload(cloudUrl).catch(() => false);
        if (proxied) return;
      }

      // Probe R2 CDN keys directly in case container restarted and ephemeral state.json was cleared
      try {
        const storage = await import('../../services/storageService.js');
        if (storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
          const candidateKeys = isSfx
            ? [`pipeline-b/${runId}/sfx.wav`]
            : type === 'final'
            ? [`pipeline-b/${runId}/final.mp4`, `pipeline-b/${runId}/clean_video.mp4`, `pipeline-b/${runId}/raw_video.mp4`]
            : type === 'clean'
            ? [`pipeline-b/${runId}/clean_video.mp4`, `pipeline-b/${runId}/raw_video.mp4`]
            : [`pipeline-b/${runId}/raw_video.mp4`];
          for (const r2Key of candidateKeys) {
            const candidateUrl = storage.getPublicUrl(r2Key);
            if (!candidateUrl) continue;
            const proxied = await proxyUpstreamDownload(candidateUrl).catch(() => false);
            if (proxied) return;
          }
          // Last-resort fallback for private-bucket uploads (phoneSession or /api/r2) before clean_video.mp4 lands
          if (!isSfx && st?.privateSourceKey && typeof storage?.createPrivateR2ReadUrl === 'function') {
            const signedUrl = await storage.createPrivateR2ReadUrl({
              key: st.privateSourceKey,
              contentType: 'video/mp4',
              expiresIn: 300,
            }).catch(() => '');
            if (signedUrl) {
              const proxied = await proxyUpstreamDownload(signedUrl).catch(() => false);
              if (proxied) return;
            }
          }
        }
      } catch (_) {}

      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).json({ success: false, error: `Media (${type}) not ready yet or not found for run ${runId}` });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * POST /api/pipeline-b/resume & /rebuild-cuts
   * Allows users to review, trim, and rebuild cuts from the Review Board
   */
  const handleResumeOrRebuild = async (req, res) => {
    try {
      const { runId, customApprovedCuts, customCaptionOverrides } = req.body || {};
      if (!runId) return res.status(400).json({ success: false, error: 'runId is required' });

      const runFolder = path.join(runsRoot, runId);
      const stateFile = path.join(runFolder, 'state.json');
      if (!fs.existsSync(stateFile)) {
        return res.status(404).json({ success: false, error: `Run state not found for ${runId}` });
      }

      const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      const access = await assertRunAccess(req, runFolder, state);
      if (!access.allowed) {
        return res.status(403).json({ success: false, error: 'Forbidden: this video belongs to another user.' });
      }
      const rawVideoPath = state.rawVideoPath || path.join(runFolder, 'raw_video.mp4');
      const cleanVideoPath = path.join(runFolder, 'clean_video.mp4');
      const rawDuration = Number(state.metadata?.duration) || Number(state.manifest?.totalDuration) || 30.0;

      let newSegments = [];
      let updatedCuts = [];
      let runningEdit = 0.0;

      if (Array.isArray(customApprovedCuts)) {
        const isDirectKeepSegments =
          customApprovedCuts.length > 0 &&
          customApprovedCuts.every((c) => c && typeof c.rawStart === 'number' && typeof c.rawEnd === 'number' && !c.type && !c.reason);

        if (isDirectKeepSegments) {
          // Direct keep-segments passed (e.g. from tests)
          newSegments = customApprovedCuts.map((cut, idx) => {
            const dur = Math.max(0.1, +(cut.rawEnd - cut.rawStart).toFixed(2));
            const seg = {
              idx,
              editStart: +runningEdit.toFixed(2),
              editEnd: +(runningEdit + dur).toFixed(2),
              rawStart: +cut.rawStart.toFixed(2),
              rawEnd: +cut.rawEnd.toFixed(2),
              layout: cut.layout || (idx % 2 === 1 ? 'SIDE_BY_SIDE_50' : 'TOP_BOTTOM_50'),
              zoom: cut.zoom || 1.1,
            };
            runningEdit += dur;
            return seg;
          });
          updatedCuts = state.editPlan?.cuts || [];
        } else {
          // Cuts to remove (silences, fillers, stutters) from the Review Board
          updatedCuts = customApprovedCuts
            .map((c, i) => ({
              id: c.id || `cut_${i}`,
              start: Math.max(0, Math.min(rawDuration, Number(c.start) || 0)),
              end: Math.max(0, Math.min(rawDuration, Number(c.end) || 0)),
              type: c.type || 'filler',
              affectedText: c.affectedText || c.cutWord || 'Detected Pause / Stutter',
              cutWord: c.cutWord || c.affectedText || 'Pause / Stutter',
              reason: c.reason || 'User modified cut interval',
            }))
            .filter((c) => c.end > c.start)
            .sort((a, b) => a.start - b.start);

          // Merge overlapping cuts
          const merged = [];
          for (const cut of updatedCuts) {
            const prev = merged[merged.length - 1];
            if (prev && cut.start <= prev.end + 0.05) prev.end = Math.max(prev.end, cut.end);
            else merged.push({ ...cut });
          }

          // Derive keepSegments as spaces between cuts
          let curr = 0.0;
          for (const cut of merged) {
            if (cut.start > curr + 0.05) {
              const dur = +(cut.start - curr).toFixed(2);
              newSegments.push({
                idx: newSegments.length, rawStart: +curr.toFixed(2), rawEnd: +cut.start.toFixed(2),
                editStart: +runningEdit.toFixed(2), editEnd: +(runningEdit + dur).toFixed(2),
                layout: newSegments.length % 2 === 1 ? 'SIDE_BY_SIDE_50' : 'TOP_BOTTOM_50',
                zoom: newSegments.length % 2 === 1 ? 1.15 : 1.08,
              });
              runningEdit += dur;
            }
            curr = cut.end;
          }

          if (curr < rawDuration - 0.05) {
            const dur = +(rawDuration - curr).toFixed(2);
            newSegments.push({
              idx: newSegments.length, rawStart: +curr.toFixed(2), rawEnd: +rawDuration.toFixed(2),
              editStart: +runningEdit.toFixed(2), editEnd: +(runningEdit + dur).toFixed(2),
              layout: newSegments.length % 2 === 1 ? 'SIDE_BY_SIDE_50' : 'TOP_BOTTOM_50', zoom: 1.08,
            });
            runningEdit += dur;
          }

          if (newSegments.length === 0) {
            newSegments.push({
              idx: 0,
              rawStart: 0.0,
              rawEnd: +rawDuration.toFixed(2),
              editStart: 0.0,
              editEnd: +rawDuration.toFixed(2),
              layout: 'TOP_BOTTOM_50',
              zoom: 1.08,
            });
            runningEdit = rawDuration;
          }
        }

        // Re-cut clean video with FFmpeg
        await buildCleanCutVideo({
          rawVideoPath,
          edlSegments: newSegments,
          outputPath: cleanVideoPath,
          rawDuration,
          hasAudio: state.metadata?.hasAudio !== false,
          width: state.metadata?.width,
          height: state.metadata?.height,
        });

        // Rebuild captions & surviving transcript words on the new editStart..editEnd timeline
        const rawWordsPool = Array.isArray(state.rawWords) && state.rawWords.length
          ? state.rawWords
          : Array.isArray(state.editPlan?.transcript)
            ? state.editPlan.transcript.flatMap((seg) => Array.isArray(seg.words) ? seg.words : [])
            : [];
        const mappedWords = [];
        for (const w of rawWordsPool) {
          const wStart = Number(w?.start);
          const wEnd = Number(w?.end);
          if (!Number.isFinite(wStart) || !Number.isFinite(wEnd)) continue;
          const mid = (wStart + wEnd) / 2;
          const seg = newSegments.find((s) => mid >= s.rawStart - 0.03 && mid <= s.rawEnd + 0.03);
          if (!seg) continue;
          const clampedStart = Math.max(seg.rawStart, wStart);
          const clampedEnd = Math.min(seg.rawEnd, Math.max(clampedStart + 0.05, wEnd));
          mappedWords.push({
            word: String(w.word || w.text || '').trim(),
            start: +(seg.editStart + (clampedStart - seg.rawStart)).toFixed(2),
            end: +(seg.editStart + (clampedEnd - seg.rawStart)).toFixed(2),
          });
        }
        const rebuiltCaptions = mappedWords.length
          ? buildCaptionSegments(mappedWords).map((c) => ({
              start: c.start,
              end: c.end,
              words: c.words.map((w) => w.word),
            }))
          : null;

        // Update state
        if (state.manifest) {
          state.manifest.edlSegments = newSegments;
          state.manifest.totalDuration = +runningEdit.toFixed(2);
          if (rebuiltCaptions) state.manifest.captions = rebuiltCaptions;
        }
        if (state.editPlan) {
          state.editPlan.edlSegments = newSegments;
          state.editPlan.cuts = updatedCuts;
          state.editPlan.cleanDuration = +runningEdit.toFixed(2);
          state.editPlan.totalDuration = +runningEdit.toFixed(2);
          state.editPlan.cutDuration = Math.max(0, +(rawDuration - runningEdit).toFixed(2));
          const sumCut = (pred) => +(updatedCuts.filter(pred).reduce((s, c) => s + Math.max(0, (c.end || 0) - (c.start || 0)), 0)).toFixed(2);
          state.editPlan.cutSilenceDuration = sumCut((c) => c.type === 'silence' || !c.type);
          state.editPlan.cutFillerDuration = sumCut((c) => c.type === 'filler');
          state.editPlan.cutRepetitionDuration = sumCut((c) => c.type === 'stutter' || c.type === 'repetition');
          state.editPlan.cutSilenceSegmentsCount = updatedCuts.filter((c) => c.type === 'silence' || !c.type).length;
          state.editPlan.cutFillersCount = updatedCuts.filter((c) => c.type === 'filler').length;
          state.editPlan.cutRepetitionsCount = updatedCuts.filter((c) => c.type === 'stutter' || c.type === 'repetition').length;
          if (rebuiltCaptions) state.editPlan.captions = rebuiltCaptions;
          if (mappedWords.length) state.editPlan.words = mappedWords;
          state.editPlan.keepSegments = newSegments.map((s) => ({
            start: s.rawStart, end: s.rawEnd, duration: +(s.rawEnd - s.rawStart).toFixed(2), layout: s.layout,
          }));
          if (customCaptionOverrides && typeof customCaptionOverrides === 'object') {
            state.editPlan.customCaptionOverrides = customCaptionOverrides;
            if (Array.isArray(state.editPlan.transcript)) {
              state.editPlan.transcript = state.editPlan.transcript.map((seg) =>
                customCaptionOverrides[seg.id] !== undefined ? { ...seg, text: customCaptionOverrides[seg.id] } : seg
              );
            }
          }
        }

        // Re-run QA report
        const qaReport = await auditPipelineBRun({
          cleanVideoPath,
          edlSegments: newSegments,
          rawDuration,
        });
        if (state.editPlan) state.editPlan.qaReport = qaReport;

        // Ensure motionCode is available (Argon/Neon -> Coder chain)
        if (!state.motionCode) {
          try {
            state.motionCode = await generateHydrogenVisualOverlay({
              manifest: state.manifest,
              editPlan: state.editPlan,
              cleanVideoPath,
              duration: runningEdit,
              runId,
            });
            state.sparkCode = state.motionCode;
          } catch {}
        }

        // Regenerate/sync ElevenLabs SFX track onto the updated cut timeline when enabled
        const shouldGenerateSfx =
          req.body?.soundEffectsEnabled !== false &&
          req.body?.soundEffectsEnabled !== 'false' &&
          state.soundEffectsEnabled !== false;
        if (shouldGenerateSfx) {
          try {
            const sfxResult = await generatePipelineBSoundEffects({
              runDir: runFolder,
              manifest: state.manifest,
              editPlan: state.editPlan,
              duration: Math.max(1, Number(runningEdit) || Number(state.editPlan?.cleanDuration) || 10),
              runId,
              topic: state.manifest?.scenes?.[0]?.title || state.editPlan?.title || '',
            });
            if (sfxResult?.success) {
              state.soundEffectsUrl = sfxResult.soundEffectsUrl;
              state.soundEffectsTrack = {
                url: sfxResult.soundEffectsUrl,
                cues: sfxResult.cues || [],
                count: sfxResult.cueCount || 0,
              };
              if (state.editPlan) {
                state.editPlan.soundEffectsUrl = sfxResult.soundEffectsUrl;
                state.editPlan.soundEffectsTrack = state.soundEffectsTrack;
              }
            }
          } catch (sfxErr) {
            console.warn('[PIPELINE-B-RESUME] SFX rebuild warning:', sfxErr.message);
          }
        }

        if (typeof storage?.uploadToGCS === 'function') {
          if (fs.existsSync(cleanVideoPath)) {
            const cleanCloud = await storage.uploadToGCS(fs.readFileSync(cleanVideoPath), `pipeline-b/${runId}/clean_video_${Date.now()}.mp4`, 'video/mp4').catch(() => null);
            if (cleanCloud) {
              state.cleanVideoUrl = cleanCloud;
              state.videoUrl = cleanCloud;
              if (state.editPlan) state.editPlan.cleanVideoUrl = cleanCloud;
            }
          }
          const sfxWavPath = path.join(runFolder, 'sfx.wav');
          if (shouldGenerateSfx && fs.existsSync(sfxWavPath)) {
            const sfxCloud = await storage.uploadToGCS(fs.readFileSync(sfxWavPath), `pipeline-b/${runId}/sfx.wav`, 'audio/wav').catch(() => null);
            if (sfxCloud) state.cloudSfxUrl = sfxCloud;
          }
        }
        state.updatedAt = new Date().toISOString();
        fs.writeFileSync(stateFile, JSON.stringify(state, null, 2), 'utf8');
      }

      const { resolvedMotion, resolvedSpark, resolvedSfxUrl, resolvedCleanUrl, soundEffectsTrack } =
        resolveMediaFromState(runId, runFolder, state);

      return res.json({
        success: true, runId, motionCode: resolvedMotion, sparkCode: resolvedSpark,
        cleanVideoUrl: resolvedCleanUrl, soundEffectsTrack, soundEffectsUrl: resolvedSfxUrl, state,
      });
    } catch (err) {
      console.error('[PIPELINE-B-RESUME] Rebuild failed:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  const resumeOrRebuildRoute = (req, res) => {
    if (isAsyncJobRequest(req)) {
      return runAsyncJob('pipeline-b', req, res, 'resume', handleResumeOrRebuild);
    }
    return handleResumeOrRebuild(req, res);
  };

  router.post('/resume', resumeOrRebuildRoute);
  router.post('/rebuild-cuts', resumeOrRebuildRoute);

  /**
   * POST /api/pipeline-b/search
   * Live Google Search Grounding for Argon 4
   */
  router.post('/search', async (req, res) => {
    try {
      const query = String(req.body?.query || '').trim();
      if (!query) return res.status(400).json({ success: false, error: 'Query is required' });
      const searchRes = await callArgonSearchTool(query);
      return res.json({ success: true, ...searchRes });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * PATCH /api/pipeline-b/timeline/:runId
   * Persists preview edits (overlays, sfxCues, titleCard) back to timeline.json so export matches preview 1:1.
   * When an overlay moves in time, any SFX cues bound to its eventId automatically shift by the same delta.
   * Note: Caption edits are intentionally excluded — Caption Studio owns captions via words.json.
   */
  router.patch('/timeline/:runId', async (req, res) => {
    try {
      const { runId } = req.params;
      const runFolder = path.join(runsRoot, runId);
      const timelinePath = path.join(runFolder, 'timeline.json');
      const statePath = path.join(runFolder, 'state.json');

      let state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : null;
      const access = await assertRunAccess(req, runFolder, state);
      if (!access.allowed) {
        return res.status(403).json({ success: false, error: 'Forbidden: this video belongs to another user.' });
      }
      if (!fs.existsSync(timelinePath) && !state?.editPlan?.timeline) {
        return res.status(404).json({ success: false, error: `timeline.json not found for ${runId}` });
      }

      const current = fs.existsSync(timelinePath)
        ? JSON.parse(fs.readFileSync(timelinePath, 'utf8'))
        : { ...state.editPlan.timeline };

      const { overlays, sfxCues, titleCard } = req.body || {};
      let sfxDirty = Boolean(current.sfxDirty);

      if (Array.isArray(overlays)) {
        // Track time shifts per eventId so bound SFX cues move with their overlay automatically
        const prevByEvent = new Map((current.overlays || []).map((ov) => [ov.eventId, ov]));
        const shiftByEvent = new Map();
        const disabledEvents = new Set();
        current.overlays = overlays.map((ov, idx) => {
          const eventId = String(ov.eventId || `ov-${idx + 1}`);
          const prev = prevByEvent.get(eventId);
          const nextStart = Math.max(0, Number(ov.start) || 0);
          const nextEnd = Math.max(nextStart, Number(ov.end) || nextStart);
          if (prev && Number.isFinite(Number(prev.start))) {
            const delta = +(nextStart - Number(prev.start)).toFixed(3);
            if (Math.abs(delta) >= 0.01) shiftByEvent.set(eventId, delta);
          }
          if (ov.enabled === false || ov.skipped === true || ov.deleted === true) {
            disabledEvents.add(eventId);
          }
          return {
            ...(prev || {}),
            ...ov,
            eventId,
            start: nextStart,
            end: nextEnd,
          };
        });
        if (!Array.isArray(sfxCues) && (shiftByEvent.size > 0 || disabledEvents.size > 0) && Array.isArray(current.sfxCues)) {
          current.sfxCues = current.sfxCues.map((cue) => {
            const delta = shiftByEvent.get(cue.eventId) || 0;
            const disabled = disabledEvents.has(cue.eventId);
            if (delta !== 0 || disabled) sfxDirty = true;
            return {
              ...cue,
              time: Math.max(0, +((Number(cue.time) || 0) + delta).toFixed(3)),
              ...(disabled ? { enabled: false } : {}),
            };
          });
        }
      }

      if (Array.isArray(sfxCues)) {
        current.sfxCues = sfxCues.map((c, idx) => ({
          id: c.id || `sfx-${idx + 1}`,
          eventId: c.eventId || `ov-${idx + 1}`,
          time: Math.max(0, Number(c.time) || 0),
          transientOffsetSec: Number(c.transientOffsetSec) || 0,
          kind: c.kind || c.type || 'pop',
          description: c.description || c.prompt || '',
          enabled: c.enabled !== false && c.deleted !== true,
        }));
        sfxDirty = true;
      }

      if (titleCard && typeof titleCard === 'object') {
        current.titleCard = {
          ...(current.titleCard || {}),
          enabled: titleCard.enabled !== false,
          text: String(titleCard.text ?? current.titleCard?.text ?? '').trim(),
          subtitle: String(titleCard.subtitle ?? current.titleCard?.subtitle ?? '').trim(),
          start: Math.max(0, Number(titleCard.start ?? current.titleCard?.start ?? 0)),
          end: Math.max(0, Number(titleCard.end ?? current.titleCard?.end ?? 2.4)),
          accentColor: titleCard.accentColor || current.titleCard?.accentColor || '#00F5D4',
        };
      }

      current.sfxDirty = sfxDirty;
      current.updatedAt = new Date().toISOString();
      if (!fs.existsSync(runFolder)) fs.mkdirSync(runFolder, { recursive: true });
      fs.writeFileSync(timelinePath, JSON.stringify(current, null, 2), 'utf8');

      if (state) {
        if (!state.editPlan) state.editPlan = {};
        state.editPlan.timeline = current;
        if (current.titleCard) state.editPlan.titleCard = current.titleCard;
        state.updatedAt = current.updatedAt;
        try { fs.writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf8'); } catch {}
      }
      if (typeof storage?.uploadToGCS === 'function') {
        storage.uploadToGCS(Buffer.from(JSON.stringify(current, null, 2), 'utf8'), `pipeline-b/${runId}/timeline.json`, 'application/json').catch(() => {});
      }

      return res.json({ success: true, runId, timeline: current });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * POST /api/pipeline-b/export
   */
  const handleExportPipelineB = async (req, res) => {
    try {
      const {
        runId,
        userId,
        burnCaptions,
        captionStyleId,
        captionSizeScale,
        captionYPercent,
        hideCaptions,
        accentColor,
        words,
      } = req.body || {};
      if (!runId) return res.status(400).json({ success: false, error: 'runId is required' });
      const access = await assertRunAccess(req, path.join(runsRoot, runId));
      if (!access.allowed) {
        return res.status(403).json({ success: false, error: 'Forbidden: this video belongs to another user.' });
      }

      // Pipeline B default: NO burned-in captions (Caption Studio uses words.json).
      // Only burn captions when caller explicitly requests burnCaptions: true.
      const captionOverrides = burnCaptions === true
        ? { burnCaptions: true, captionStyleId, accentColor, captionSizeScale, captionYPercent, hideCaptions, words }
        : null;
      const exported = await exportPipelineBFinalVideo({ runId, captionOverrides });

      // Deduct Shorts credits if user passed
      const effUserId = req.headers['x-user-id'] || userId;
      if (effUserId && consumeCredits) {
        try {
          await consumeCredits(effUserId, 5, 'pipeline_b_export');
        } catch (_) {}
      }

      return res.json({
        success: true,
        runId,
        ...(exported.r2Url ? { r2Url: exported.r2Url } : {}),
        downloadUrl: exported.downloadUrl,
        wordsUrl: exported.wordsUrl || `/api/pipeline-b/media/${runId}/words`,
        timelineUrl: exported.timelineUrl || `/api/pipeline-b/media/${runId}/timeline`,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  router.post('/export', (req, res) => {
    if (isAsyncJobRequest(req)) return runAsyncJob('pipeline-b', req, res, 'export', handleExportPipelineB);
    return handleExportPipelineB(req, res);
  });

  router.get('/jobs/:jobId', async (req, res) => {
    const job = await loadAsyncJob('pipeline-b', req.params.jobId);
    if (!job) return res.status(404).json({ success: false, error: 'Job not found or expired. Please retry.' });
    return res.json({
      success: true, jobId: job.jobId, stage: job.stage, status: job.status,
      httpStatus: job.httpStatus, result: job.result, error: job.error, elapsedMs: Date.now() - job.createdAt,
    });
  });

  router.get('/jobs', async (req, res) => {
    const metrics = await globalPipelineBQueue.getQueueMetrics();
    res.json(metrics);
  });

  return router;
}
