// server/pipeline-b/pipelineBRouter.js — HTTP REST API Router for Pipeline B
// Strict ZeroLens Law: File must remain <= 600 lines.

import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Readable } from 'stream';
import { globalPipelineBQueue, stagePrivateRecording } from './queue/jobQueue.js';
import { executePipelineBRun, exportPipelineBFinalVideo } from './pipelineBOrchestrator.js';
import { buildCleanCutVideo } from './media/ffmpegCutter.js';
import { auditPipelineBRun } from './media/qaAuditor.js';
import { generateHydrogenVisualOverlay } from './media/motionDirector.js';
import { generatePipelineBSoundEffects } from './media/sfxPlanner.js';
import { callArgonSearchTool } from './brain/argonDirector.js';
import { buildCaptionSegments } from './media/wordTranscriber.js';
import { isAsyncJobRequest, runAsyncJob, getAsyncJob } from '../routes/edits/shared/asyncJobs.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 150 * 1024 * 1024 }, // 150MB limit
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
      'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, DELETE, OPTIONS',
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

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const rawStart = parseInt(parts[0], 10);
        const rawEnd = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        const start = Number.isFinite(rawStart) ? Math.max(0, rawStart) : 0;
        const end = Number.isFinite(rawEnd) ? Math.min(fileSize - 1, rawEnd) : fileSize - 1;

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
      } else if (req.file?.buffer) {
        fs.writeFileSync(rawVideoPath, req.file.buffer);
      } else if (
        sourceR2Key.startsWith('zeroedits/uploads/') &&
        typeof storage?.downloadPrivateR2ToFile === 'function'
      ) {
        await storage.downloadPrivateR2ToFile(sourceR2Key, rawVideoPath);
      } else {
        return res.status(400).json({ success: false, error: 'No video file or valid upload key supplied' });
      }

      // Remote CDN upload (Cloudflare R2 or Google Cloud Storage)
      let publicUrl = '';
      if (sourceR2Key && !phoneSession) {
        publicUrl = `https://cdn.zerolens.in/${sourceR2Key}`;
      } else if (req.file?.buffer && typeof storage?.uploadToGCS === 'function') {
        try {
          publicUrl = await storage.uploadToGCS(req.file.buffer, `pipeline-b/${runId}/raw_video.mp4`, 'video/mp4');
        } catch (_) {}
      }

      const userScript = String(req.body?.script || req.body?.userScript || '').trim();
      const templateId = String(req.body?.templateId || 'storyExplainer').trim();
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
      const queueStatus = await globalPipelineBQueue.enqueueJob({
        runId, videoPath: rawVideoPath, cloudVideoUrl: publicUrl, privateSourceKey: phoneSession ? sourceR2Key : '', userScript, templateId, cuttingPace, engine, modelOverride, soundEffectsEnabled, ownerUserId,
        runnerFn: async (onProgress) => {
          if (phoneSession) await stagePrivateRecording(sourceR2Key, rawVideoPath, storage.downloadPrivateR2ToFile);
          return executePipelineBRun({
            runId, videoPath: rawVideoPath, cloudVideoUrl: publicUrl, userScript, templateId, cuttingPace, engine, modelOverride, soundEffectsEnabled, ownerUserId, onProgress, uploadToCloud,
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
    const rawClean = state?.cleanVideoUrl || state?.editPlan?.cleanVideoUrl;
    const resolvedCleanUrl = rawClean && (/^https?:\/\//i.test(rawClean) || cleanExists)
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
        return res.json({
          success: true,
          runId,
          status: status.status,
          currentStage: state?.currentStage || status.currentStage,
          progress: status.progress,
          queuePosition: status.queuePosition,
          error: status.error || state?.error || undefined,
          state: {
            runId,
            status: state?.status || status.status,
            currentStage: state?.currentStage || status.currentStage,
            progress: state?.progress ?? status.progress,
            error: state?.error || undefined,
          },
        });
      }
      const { resolvedMotion, resolvedSpark, resolvedSfxUrl, resolvedCleanUrl, soundEffectsTrack } =
        resolveMediaFromState(runId, path.join(runsRoot, runId), state);

      return res.json({
        success: true, runId, ...status, motionCode: resolvedMotion, sparkCode: resolvedSpark,
        cleanVideoUrl: resolvedCleanUrl, soundEffectsTrack, soundEffectsUrl: resolvedSfxUrl,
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
      } else {
        const customP = path.join(runFolder, `${type}.mp4`);
        if (fs.existsSync(customP)) targetPath = customP;
      }

      // Serve local disk file directly when present so <video crossOrigin="anonymous"> & downloads never fail on R2 CORS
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
      const isSfx = type === 'sfx' || type === 'soundeffects' || type === 'sound-effects';
      const cloudUrl = isSfx
        ? st?.cloudSfxUrl || st?.soundEffectsUrl || st?.soundEffectsTrack?.url
        : type === 'raw'
        ? st?.cloudVideoUrl
        : type === 'final'
        ? st?.finalVideoUrl || st?.cleanVideoUrl || st?.videoUrl || st?.cloudVideoUrl
        : (st?.cleanVideoUrl || st?.finalVideoUrl || st?.videoUrl || st?.cloudVideoUrl);
      const wantDownload = req.query.download === '1' || req.query.download === 'true';
      const proxyUpstreamDownload = async (upstreamUrl) => {
        const reqHeaders = req.headers.range ? { Range: req.headers.range } : undefined;
        const upstream = await fetch(upstreamUrl, {
          method: req.method === 'HEAD' ? 'HEAD' : 'GET',
          ...(reqHeaders ? { headers: reqHeaders } : {}),
        });
        if (!upstream.ok && upstream.status !== 206) return false;
        const upstreamLen = upstream.headers.get('content-length');
        const upstreamRange = upstream.headers.get('content-range');
        const ext = isSfx ? 'wav' : 'mp4';
        const rawReqName = String(req.query.filename || '').trim();
        const safeReqName = rawReqName
          ? (rawReqName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80))
          : `ZeroLens_${runId}_${type}.${ext}`;
        const finalFilename = safeReqName.toLowerCase().endsWith(`.${ext}`) ? safeReqName : `${safeReqName}.${ext}`;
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
        }
      } catch (_) {}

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
   * POST /api/pipeline-b/export
   */
  const handleExportPipelineB = async (req, res) => {
    try {
      const {
        runId,
        userId,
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

      const captionOverrides =
        words || captionStyleId || accentColor || captionSizeScale !== undefined || captionYPercent !== undefined || hideCaptions !== undefined
          ? { captionStyleId, accentColor, captionSizeScale, captionYPercent, hideCaptions, words }
          : null;
      const exported = await exportPipelineBFinalVideo({ runId, captionOverrides });

      // Deduct Shorts credits if user passed
      const effUserId = req.headers['x-user-id'] || userId;
      if (effUserId && consumeCredits) {
        try {
          await consumeCredits(effUserId, 5, 'pipeline_b_export');
        } catch (_) {}
      }

      return res.json({ success: true, runId, downloadUrl: exported.downloadUrl });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  router.post('/export', (req, res) => {
    if (isAsyncJobRequest(req)) return runAsyncJob('pipeline-b', req, res, 'export', handleExportPipelineB);
    return handleExportPipelineB(req, res);
  });

  router.get('/jobs/:jobId', (req, res) => {
    const job = getAsyncJob('pipeline-b', req.params.jobId);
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
