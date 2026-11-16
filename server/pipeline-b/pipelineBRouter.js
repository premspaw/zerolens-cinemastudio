// server/pipeline-b/pipelineBRouter.js — HTTP REST API Router for Pipeline B
// Strict ZeroLens Law: File must remain <= 600 lines.

import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { globalPipelineBQueue } from './queue/jobQueue.js';
import { executePipelineBRun, exportPipelineBFinalVideo } from './pipelineBOrchestrator.js';
import { buildCleanCutVideo } from './media/ffmpegCutter.js';
import { auditPipelineBRun } from './media/qaAuditor.js';
import { generateHydrogenVisualOverlay } from './media/motionDirector.js';
import { callArgonSearchTool } from './brain/argonDirector.js';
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
        };
        res.writeHead(200, head);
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
      const runId = requestedRunId || `run-b-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      const runFolder = path.join(runsRoot, runId);
      if (!fs.existsSync(runFolder)) fs.mkdirSync(runFolder, { recursive: true });

      const rawVideoPath = path.join(runFolder, 'raw_video.mp4');
      const sourceR2Key = String(req.body?.r2Key || '').trim();

      if (req.file?.buffer) {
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
      if (sourceR2Key) {
        publicUrl = `https://cdn.zerolens.in/${sourceR2Key}`;
      } else if (req.file?.buffer && typeof storage?.uploadToGCS === 'function') {
        try {
          publicUrl = await storage.uploadToGCS(req.file.buffer, `pipeline-b/${runId}/raw_video.mp4`, 'video/mp4');
        } catch (_) {}
      }

      const userScript = String(req.body?.script || req.body?.userScript || '').trim();
      const templateId = String(req.body?.templateId || 'storyExplainer').trim();
      const cuttingPace = ['fast', 'normal', 'slow'].includes(req.body?.cuttingPace) ? req.body.cuttingPace : 'normal';

      // Enqueue the job immediately into our BullMQ / concurrency controller
      const queueStatus = await globalPipelineBQueue.enqueueJob({
        runId,
        videoPath: rawVideoPath,
        cloudVideoUrl: publicUrl,
        userScript,
        templateId,
        cuttingPace,
        runnerFn: async (onProgress) => {
          const result = await executePipelineBRun({
            runId, videoPath: rawVideoPath, cloudVideoUrl: publicUrl, userScript, templateId, cuttingPace, onProgress,
          });
          if (typeof storage?.uploadToGCS === 'function') {
            const up = async (file, key, mime) => (fs.existsSync(file) ? storage.uploadToGCS(fs.readFileSync(file), key, mime).catch(() => null) : null);
            const [cleanCloud, sfxCloud] = await Promise.all([
              up(path.join(runFolder, 'clean_video.mp4'), `pipeline-b/${runId}/clean_video.mp4`, 'video/mp4'),
              up(path.join(runFolder, 'sfx.wav'), `pipeline-b/${runId}/sfx.wav`, 'audio/wav'),
            ]);
            if (cleanCloud) {
              result.cleanVideoUrl = cleanCloud;
              result.videoUrl = cleanCloud;
              if (result.editPlan) result.editPlan.cleanVideoUrl = cleanCloud;
            }
            if (sfxCloud) {
              result.soundEffectsUrl = sfxCloud;
              if (result.soundEffectsTrack) result.soundEffectsTrack.url = sfxCloud;
              if (result.editPlan) result.editPlan.soundEffectsUrl = sfxCloud;
            }
            try { fs.writeFileSync(path.join(runFolder, 'state.json'), JSON.stringify(result, null, 2)); } catch (_) {}
          }
          return result;
        },
      });

      return res.json({
        success: true,
        runId,
        status: queueStatus.status,
        currentStage: queueStatus.currentStage,
        queuePosition: queueStatus.queuePosition,
        state: {
          runId,
          status: queueStatus.status.toLowerCase(),
          currentStage: queueStatus.currentStage,
          progress: queueStatus.progress || 10,
        },
        videoUrl: publicUrl || `/api/pipeline-b/media/${runId}/clean`,
      });
    } catch (err) {
      console.error('[PIPELINE-B-ROUTER] Upload failed:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * GET /api/pipeline-b/status/:runId
   */
  router.get('/status/:runId', async (req, res) => {
    try {
      const { runId } = req.params;
      const status = await globalPipelineBQueue.getJobStatus(runId);
      const state = status.state || status.result || {
        runId,
        status: status.status === 'COMPLETED' ? 'completed' : 'processing',
        currentStage: status.currentStage,
        progress: status.progress,
      };
      const runFolder = path.join(runsRoot, runId);
      const reelTsxPath = path.join(runFolder, 'TalkingHeadReel.tsx');
      const diskMotionCode = fs.existsSync(reelTsxPath) ? fs.readFileSync(reelTsxPath, 'utf8') : '';
      const resolvedMotion = state?.motionCode || state?.editPlan?.motionCode || diskMotionCode || '';
      const resolvedSpark = state?.sparkCode || state?.editPlan?.sparkCode || resolvedMotion || '';

      const sfxExists = fs.existsSync(path.join(runFolder, 'sfx.wav'));
      const resolvedSfxUrl = state?.soundEffectsUrl || state?.editPlan?.soundEffectsUrl || (sfxExists ? `/api/pipeline-b/media/${runId}/sfx` : undefined);

      return res.json({
        success: true, runId, ...status, motionCode: resolvedMotion, sparkCode: resolvedSpark,
        cleanVideoUrl: state?.cleanVideoUrl || state?.editPlan?.cleanVideoUrl || undefined,
        soundEffectsTrack: state?.soundEffectsTrack || state?.editPlan?.soundEffectsTrack || (resolvedSfxUrl ? { url: resolvedSfxUrl } : undefined),
        soundEffectsUrl: resolvedSfxUrl,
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
      const status = await globalPipelineBQueue.getJobStatus(runId);
      const state = status.result || status;
      const runFolder = path.join(runsRoot, runId);
      const reelTsxPath = path.join(runFolder, 'TalkingHeadReel.tsx');
      const diskMotionCode = fs.existsSync(reelTsxPath) ? fs.readFileSync(reelTsxPath, 'utf8') : '';
      const resolvedMotion = state?.motionCode || state?.editPlan?.motionCode || diskMotionCode || '';
      const resolvedSpark = state?.sparkCode || state?.editPlan?.sparkCode || resolvedMotion || '';

      const sfxExists = fs.existsSync(path.join(runFolder, 'sfx.wav'));
      const resolvedSfxUrl = state?.soundEffectsUrl || state?.editPlan?.soundEffectsUrl || (sfxExists ? `/api/pipeline-b/media/${runId}/sfx` : undefined);

      return res.json({
        success: true, motionCode: resolvedMotion, sparkCode: resolvedSpark,
        cleanVideoUrl: state?.cleanVideoUrl || state?.editPlan?.cleanVideoUrl || undefined,
        soundEffectsTrack: state?.soundEffectsTrack || state?.editPlan?.soundEffectsTrack || (resolvedSfxUrl ? { url: resolvedSfxUrl } : undefined),
        soundEffectsUrl: resolvedSfxUrl, state,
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
        if (fs.existsSync(clean1)) targetPath = clean1;
        else if (fs.existsSync(clean2)) targetPath = clean2;
      } else if (type === 'final') {
        const finalP = path.join(runFolder, 'final.mp4');
        const cleanP = path.join(runFolder, 'clean_video.mp4');
        if (fs.existsSync(finalP)) targetPath = finalP;
        else if (fs.existsSync(cleanP)) targetPath = cleanP;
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

      if (targetPath && fs.existsSync(targetPath)) return streamFileWithRange(targetPath, req, res, contentType);
      const stFile = path.join(runFolder, 'state.json');
      let st = fs.existsSync(stFile) ? JSON.parse(fs.readFileSync(stFile, 'utf8')) : null;
      if (!st) {
        const jobStatus = await globalPipelineBQueue.getJobStatus(runId).catch(() => null);
        st = jobStatus?.state || jobStatus?.result || null;
      }
      const isSfx = type === 'sfx' || type === 'soundeffects' || type === 'sound-effects';
      const cloudUrl = isSfx
        ? st?.soundEffectsUrl || st?.soundEffectsTrack?.url
        : type === 'raw'
        ? st?.cloudVideoUrl
        : (st?.cleanVideoUrl || st?.finalVideoUrl || st?.videoUrl);
      if (cloudUrl && /^https?:\/\//i.test(cloudUrl)) return res.redirect(302, cloudUrl);

      // Probe R2 CDN key directly in case container restarted and ephemeral state.json was cleared
      try {
        const storage = await import('../../services/storageService.js');
        if (storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
          const r2Key = isSfx
            ? `pipeline-b/${runId}/sfx.wav`
            : type === 'final'
            ? `pipeline-b/${runId}/final.mp4`
            : type === 'clean'
            ? `pipeline-b/${runId}/clean_video.mp4`
            : null;
          if (r2Key) {
            const candidateUrl = storage.getPublicUrl(r2Key);
            const head = await fetch(candidateUrl, { method: 'HEAD' }).catch(() => null);
            if (head?.ok) return res.redirect(302, candidateUrl);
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
            if (merged.length === 0) {
              merged.push({ ...cut });
            } else {
              const prev = merged[merged.length - 1];
              if (cut.start <= prev.end + 0.05) {
                prev.end = Math.max(prev.end, cut.end);
              } else {
                merged.push({ ...cut });
              }
            }
          }

          // Derive keepSegments as spaces between cuts
          let curr = 0.0;
          for (let i = 0; i < merged.length; i++) {
            const cut = merged[i];
            if (cut.start > curr + 0.05) {
              const dur = +(cut.start - curr).toFixed(2);
              newSegments.push({
                idx: newSegments.length,
                rawStart: +curr.toFixed(2),
                rawEnd: +cut.start.toFixed(2),
                editStart: +runningEdit.toFixed(2),
                editEnd: +(runningEdit + dur).toFixed(2),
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
              idx: newSegments.length,
              rawStart: +curr.toFixed(2),
              rawEnd: +rawDuration.toFixed(2),
              editStart: +runningEdit.toFixed(2),
              editEnd: +(runningEdit + dur).toFixed(2),
              layout: newSegments.length % 2 === 1 ? 'SIDE_BY_SIDE_50' : 'TOP_BOTTOM_50',
              zoom: 1.08,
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

        // Update state
        if (state.manifest) {
          state.manifest.edlSegments = newSegments;
          state.manifest.totalDuration = +runningEdit.toFixed(2);
        }
        if (state.editPlan) {
          state.editPlan.edlSegments = newSegments;
          state.editPlan.cuts = updatedCuts;
          state.editPlan.cleanDuration = +runningEdit.toFixed(2);
          state.editPlan.totalDuration = +runningEdit.toFixed(2);
          state.editPlan.cutDuration = Math.max(0, +(rawDuration - runningEdit).toFixed(2));
          state.editPlan.keepSegments = newSegments.map((s) => ({
            start: s.rawStart,
            end: s.rawEnd,
            duration: +(s.rawEnd - s.rawStart).toFixed(2),
            layout: s.layout,
          }));
          if (customCaptionOverrides && typeof customCaptionOverrides === 'object') {
            state.editPlan.customCaptionOverrides = customCaptionOverrides;
            if (Array.isArray(state.editPlan.transcript)) {
              state.editPlan.transcript = state.editPlan.transcript.map((seg) => {
                if (customCaptionOverrides[seg.id] !== undefined) {
                  return { ...seg, text: customCaptionOverrides[seg.id] };
                }
                return seg;
              });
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

        // Ensure motionCode is available (Argon -> Hydrogen chain)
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

        state.updatedAt = new Date().toISOString();
        fs.writeFileSync(stateFile, JSON.stringify(state, null, 2), 'utf8');
      }

      return res.json({
        success: true,
        runId,
        motionCode: state.motionCode || '',
        sparkCode: state.sparkCode || state.motionCode || '',
        soundEffectsTrack: state.soundEffectsTrack || (fs.existsSync(path.join(runFolder, 'sfx.wav')) ? { url: `/api/pipeline-b/media/${runId}/sfx` } : undefined),
        soundEffectsUrl: state.soundEffectsUrl || `/api/pipeline-b/media/${runId}/sfx`,
        state,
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
      const { runId, userId } = req.body || {};
      if (!runId) return res.status(400).json({ success: false, error: 'runId is required' });

      const exported = await exportPipelineBFinalVideo({ runId });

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
        downloadUrl: exported.downloadUrl,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  router.post('/export', (req, res) => {
    if (isAsyncJobRequest(req)) {
      return runAsyncJob('pipeline-b', req, res, 'export', handleExportPipelineB);
    }
    return handleExportPipelineB(req, res);
  });

  router.get('/jobs/:jobId', (req, res) => {
    const job = getAsyncJob('pipeline-b', req.params.jobId);
    if (!job) {
      return res.status(404).json({ success: false, error: 'Job not found or expired. Please retry.' });
    }
    return res.json({
      success: true,
      jobId: job.jobId,
      stage: job.stage,
      status: job.status,
      httpStatus: job.httpStatus,
      result: job.result,
      error: job.error,
      elapsedMs: Date.now() - job.createdAt,
    });
  });

  /**
   * GET /api/pipeline-b/jobs (Queue diagnostic dashboard)
   */
  router.get('/jobs', async (req, res) => {
    const metrics = await globalPipelineBQueue.getQueueMetrics();
    res.json(metrics);
  });

  return router;
}
