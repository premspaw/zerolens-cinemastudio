// server/routes/edits/subrouters/editTableRouter.js
// Complete Edit Table Backend Router:
// - Multi-Clip Ingest (1..5 raw videos up to 5 minutes) + FFmpeg Silence + CapsuleMotion Scan + Pipeline B Queue
// - Gemini 4 Hydrogen Pinpoint Timeline Agent (Tool-Driven Surgical Scissoring, Animations, SAM BG, Speed, SFX)
// - Nano Banana AI Background Generator behind Speaker Cutout
// - Free 0-Credit FFmpeg Pinpoint Timeline Renderer
// Strict ZeroLens Law: File must remain <= 600 lines.

import express from 'express';
import multer from 'multer';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { globalPipelineBQueue } from '../../../pipeline-b/queue/jobQueue.js';
import { transcribeWords } from '../../../pipeline-b/media/wordTranscriber.js';
import {
  MAX_EDIT_TABLE_CLIPS,
  MAX_EDIT_TABLE_DURATION_SEC,
  MAX_EDIT_TABLE_TOTAL_BYTES,
  concatAndNormalizeClips,
  runQuickCapsuleMotionScan,
  renderEditTableFfmpeg,
} from './editTableMediaHelpers.js';
import { buildInitialEdlClips } from './editTableHydrogenBrain.js';
import { detectEditorialWordCuts, probeIsHdrSource } from './editTableVideoUseSkills.js';
import { selectBestTakesAcrossClips } from './editTablePowerFeatures.js';
import { cacheCompletedMayaVideo } from './editTableMayaBridge.js';
import { mountEditTableAiRoutes } from './editTableAiRoutes.js';
import { mountEditTableJobRoute, startEditTableAsyncJob } from './editTableJobs.js';
import { startEditTableProgressHeartbeat } from './editTableProgress.js';
import { mountEditTableHistoryRoute } from './editTableHistory.js';
import { mountEditTableLibraryRoutes } from './editTableLibrary.js';
import { mountEditTableAudioSyncRoute } from './editTableAudioSync.js';
import { mountEditTableAppendRoute } from './editTableAppend.js';
import { warmGpuWorker } from '../../../lib/gpuAcceleration.js';
import { offloadEditTableToModalGpu } from './editTableGpuRender.js';
import {
  buildRunExportKey,
  buildRunProxyKey,
  cleanupRedundantRawR2Keys,
  downloadR2BatchForIngest,
  ensureLocalRawVideoFromR2,
  resolveRunUserId,
  sanitizeRunId,
  sanitizeUserId,
  startEditTableDiskJanitor,
  uploadLocalVideoToR2,
  withFfmpegSlot,
  writeEditTableRunState,
} from './editTableR2Store.js';

const uploadTmpDir = path.join(os.tmpdir(), 'zerolens-edit-table-uploads');
try { fs.mkdirSync(uploadTmpDir, { recursive: true }); } catch {}

const tableUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      try { fs.mkdirSync(uploadTmpDir, { recursive: true }); } catch {}
      cb(null, uploadTmpDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file?.originalname || '.mp4') || '.mp4';
      cb(null, `et-${Date.now()}-${crypto.randomBytes(5).toString('hex')}${ext}`);
    },
  }),
  limits: { files: MAX_EDIT_TABLE_CLIPS, fileSize: MAX_EDIT_TABLE_TOTAL_BYTES },
});

const fastAudioUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      try { fs.mkdirSync(uploadTmpDir, { recursive: true }); } catch {}
      cb(null, uploadTmpDir);
    },
    filename: (_req, _file, cb) => {
      cb(null, `et-wav-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.wav`);
    },
  }),
  limits: { files: 1, fileSize: 24 * 1024 * 1024 },
});

export function createEditTableRouter(ctx) {
  const router = express.Router();
  const { deps, storage, consumeCredits, RUNS_ROOT } = ctx;
  const runsRoot = RUNS_ROOT || path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs');
  startEditTableDiskJanitor(runsRoot);

  // GET /api/edit-table/asset/:runId/:filename — serves generated AI images & cached Maya MP4 clips
  router.get('/edit-table/asset/:runId/:filename', (req, res) => {
    const runId = String(req.params.runId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const filename = path.basename(String(req.params.filename || ''));
    if (!runId || !filename || !/\.(png|jpg|jpeg|webp|mp4|mp3|wav)$/i.test(filename)) {
      return res.status(400).json({ error: 'Invalid asset path' });
    }
    const target = path.join(runsRoot, runId, filename);
    if (!fs.existsSync(target)) return res.status(404).json({ error: 'Asset not found' });
    res.setHeader('Cache-Control', 'public, max-age=3600');
    if (req.query.download === '1') return res.download(target);
    return res.sendFile(target);
  });

  mountEditTableHistoryRoute(router, runsRoot);
  mountEditTableLibraryRoutes(router, { runsRoot, tableUpload });
  mountEditTableJobRoute(router);
  mountEditTableAudioSyncRoute(router, runsRoot);
  mountEditTableAppendRoute(router, { runsRoot, tableUpload });

  // POST /api/edit-table/maya-cache — caches a completed Maya AI clip into the run folder
  router.post('/edit-table/maya-cache', async (req, res) => {
    try {
      const { runId, videoUrl } = req.body || {};
      const cached = await cacheCompletedMayaVideo({ customRunsRoot: runsRoot, runId, videoUrl });
      return res.json({ success: true, ...cached });
    } catch (err) {
      return res.status(err?.status || 500).json({ success: false, error: err?.message || 'Failed to cache Maya clip.' });
    }
  });

  // Shared ingest pipeline for both direct-to-R2 and local multer uploads (guarded by FFmpeg semaphore)
  async function processIngestFiles({ files, runId, runFolder, userId, autoPrune, r2RawKeys = [], privateRawKey }) {
    fs.mkdirSync(runFolder, { recursive: true });
    const rawVideoPath = path.join(runFolder, 'raw_video.mp4');
    const safeUserId = sanitizeUserId(userId);

    const merged = await withFfmpegSlot(() =>
      concatAndNormalizeClips({
        files,
        outputPath: rawVideoPath,
        maxTotalDurationSec: MAX_EDIT_TABLE_DURATION_SEC,
      })
    );

    const [capsuleMotion, isHdr, r2Proxy] = await Promise.all([
      runQuickCapsuleMotionScan(rawVideoPath, merged.totalDuration),
      probeIsHdrSource(rawVideoPath),
      privateRawKey ? null : uploadLocalVideoToR2({ filePath: rawVideoPath, r2Key: buildRunProxyKey(safeUserId, runId) }).catch(() => null),
    ]);

    // Delete redundant raw R2 clips once the normalized proxy is safely in R2
    if (r2Proxy?.r2Key && r2RawKeys.length > 0) {
      void cleanupRedundantRawR2Keys(r2RawKeys);
    }

    // Audio scanning and transcription are user-triggered from Caption Studio.
    const silences = [];
    const words = [];
    const editorialCuts = detectEditorialWordCuts(words, silences, merged.totalDuration);
    const bestTakeRes =
      merged.sourceClips.length >= 2
        ? selectBestTakesAcrossClips(words, merged.sourceClips)
        : { rejectedCuts: [], keptBeatsCount: 0, droppedTakesCount: 0 };
    const allAutoCuts = [...editorialCuts, ...bestTakeRes.rejectedCuts].sort((a, b) => a.start - b.start);
    const clips = buildInitialEdlClips(merged.sourceClips, allAutoCuts, autoPrune);

    const initialState = {
      runId,
      userId: safeUserId,
      createdAt: new Date().toISOString(),
      rawVideoPath,
      ...(privateRawKey && { privateRawKey }),
      r2ProxyKey: r2Proxy?.r2Key || null,
      r2ProxyUrl: r2Proxy?.publicUrl || null,
      r2RawKeys: r2Proxy?.r2Key ? [] : r2RawKeys,
      metadata: {
        duration: merged.totalDuration,
        width: merged.width,
        height: merged.height,
        fps: merged.fps,
        hasAudio: merged.hasAudio,
        isHdr,
      },
      audioSyncComplete: false,
      sourceClips: merged.sourceClips,
      clips,
      editorialCuts,
      words,
      silences,
      capsuleMotion,
    };
    writeEditTableRunState(runFolder, initialState);
    return {
      success: true,
      runId,
      userId: safeUserId,
      rawVideoUrl: r2Proxy?.publicUrl || `/api/pipeline-b/media/${runId}/raw`,
      r2Stored: Boolean(r2Proxy?.r2Key),
      metadata: initialState.metadata,
      sourceClips: merged.sourceClips,
      clips,
      editorialCuts,
      words,
      silences,
      capsuleMotion,
    };
  }

  // POST /api/edit-table/fast-transcribe — Laptop-extracted 16kHz WAV -> instant Deepgram/Gemini captions (0 FFmpeg video load!)
  router.post('/edit-table/fast-transcribe', fastAudioUpload.single('audio'), async (req, res) => {
    const audioFile = req.file;
    const safeUserId = sanitizeUserId(req.body?.userId);
    const runId = sanitizeRunId(req.body?.runId) || `et-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const runFolder = path.join(runsRoot, runId);
    try {
      if (!audioFile?.path || !fs.existsSync(audioFile.path)) {
        return res.status(400).json({ success: false, error: 'Audio track is required.' });
      }
      fs.mkdirSync(runFolder, { recursive: true });
      const duration = Math.max(0.5, Number(req.body?.duration) || 10);
      const width = Math.max(120, Number(req.body?.width) || 1080);
      const height = Math.max(120, Number(req.body?.height) || 1920);
      const sizeBytes = Math.max(0, Number(req.body?.sizeBytes) || 0);
      const filename = String(req.body?.filename || 'video.mp4').slice(0, 120);

      const asrResult = await transcribeWords({
        videoPath: audioFile.path,
        preExtractedWavPath: audioFile.path,
        runDir: runFolder,
      }).catch(() => ({ words: [], text: '' }));

      const words = Array.isArray(asrResult?.words) ? asrResult.words : [];
      const sourceClips = [{ id: 'src-1', name: filename, duration, rawStart: 0, rawEnd: duration, sizeBytes, hasAudio: true }];
      const editorialCuts = detectEditorialWordCuts(words, [], duration);
      const clips = buildInitialEdlClips(sourceClips, editorialCuts, false);

      const initialState = {
        runId,
        userId: safeUserId,
        createdAt: new Date().toISOString(),
        rawVideoPath: path.join(runFolder, 'raw_video.mp4'),
        r2ProxyKey: null,
        r2ProxyUrl: null,
        r2RawKeys: [],
        metadata: { duration, width, height, fps: 30, hasAudio: true, isHdr: false },
        sourceClips,
        clips,
        editorialCuts,
        words,
        silences: [],
        capsuleMotion: null,
      };
      writeEditTableRunState(runFolder, initialState);

      return res.json({
        success: true,
        fastLaptopMode: true,
        runId,
        userId: safeUserId,
        rawVideoUrl: `/api/pipeline-b/media/${runId}/raw`,
        metadata: initialState.metadata,
        sourceClips,
        clips,
        editorialCuts,
        words,
        silences: [],
        capsuleMotion: null,
      });
    } catch (err) {
      return res.status(400).json({ success: false, error: err?.message || 'Fast transcription failed.' });
    } finally {
      if (audioFile?.path) { try { fs.unlinkSync(audioFile.path); } catch {} }
    }
  });

  // POST /api/edit-table/attach-r2-raw — links background direct-to-R2 raw upload to an existing fast-transcribe run
  router.post('/edit-table/attach-r2-raw', (req, res) => {
    try {
      const safeRunId = sanitizeRunId(req.body?.runId);
      const safeUserId = sanitizeUserId(req.body?.userId);
      const r2Key = String(req.body?.r2Key || '').trim();
      const publicUrl = String(req.body?.publicUrl || '').trim();
      if (!safeRunId || !r2Key.startsWith(`zeroedits/uploads/${safeUserId}/${safeRunId}/raw/`)) {
        return res.status(400).json({ success: false, error: 'Invalid runId or R2 key.' });
      }
      const runFolder = path.join(runsRoot, safeRunId);
      const stateFile = path.join(runFolder, 'edit_table.json');
      if (!fs.existsSync(stateFile)) return res.status(404).json({ success: false, error: 'Run state not found.' });
      const st = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      st.r2ProxyKey = r2Key;
      st.r2ProxyUrl = publicUrl || st.r2ProxyUrl;
      fs.writeFileSync(stateFile, JSON.stringify(st, null, 2), 'utf8');
      return res.json({ success: true, runId: safeRunId, r2Key });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to attach R2 video.' });
    }
  });

  router.post('/edit-table/ingest-recording', async (req, res, next) => {
    try {
      const take = deps.mobileDirectorCtx?.getSession(req.body?.sessionId);
      if (!take?.hasVideo || take.takeStorage !== 'r2' || !take.mediaKey) {
        return res.status(404).json({ error: 'Confirmed phone recording not found.' });
      }
      const runId = `et-${crypto.randomUUID()}`;
      const runFolder = path.join(runsRoot, runId);
      const userId = sanitizeUserId(req.body.userId);
      const job = await startEditTableAsyncJob({
        kind: 'ingest', runId, userId, initialStep: 'Opening your recording?',
        work: async (report) => {
          fs.mkdirSync(runFolder, { recursive: true });
          const input = path.join(runFolder, 'recording');
          try {
            await storage.downloadPrivateR2ToFile(take.mediaKey, input);
            if (fs.statSync(input).size > MAX_EDIT_TABLE_TOTAL_BYTES) throw new Error('Recording exceeds 500 MB.');
            await report(45, 'Transcribing and preparing the timeline?');
            return await processIngestFiles({
              files: [{ path: input, originalname: take.videoFileName || 'Recording.webm' }],
              runId, runFolder, userId, privateRawKey: take.mediaKey, autoPrune: false,
            });
          } catch (err) {
            fs.rmSync(runFolder, { recursive: true, force: true });
            throw err;
          }
        },
      });
      return res.status(202).json({ success: true, jobId: job.jobId, runId });
    } catch (err) { return next(err); }
  });

  router.post('/edit-table/ingest-r2', async (req, res) => {
    const { userId, runId: rawRunId, r2Files = [], autoPruneSilences = false, async: isAsync = false } = req.body || {};
    const runId = sanitizeRunId(rawRunId) || `et-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const runFolder = path.join(runsRoot, runId);

    const runWork = async (report = async () => {}) => {
      let downloaded = [];
      try {
        await report(20, 'Streaming uploaded video from cloud...');
        downloaded = await downloadR2BatchForIngest({ userId, runId, r2Files, uploadTmpDir });
        await report(52, 'Normalizing timeline & syncing spoken words...');
        const payload = await processIngestFiles({
          files: downloaded,
          runId,
          runFolder,
          userId,
          autoPrune: autoPruneSilences === true || autoPruneSilences === 'true',
          r2RawKeys: downloaded.map((d) => d.key),
        });
        await report(95, 'Finalizing cloud timeline...');
        return payload;
      } catch (err) {
        for (const f of downloaded) { try { if (f?.path && fs.existsSync(f.path)) fs.unlinkSync(f.path); } catch {} }
        try { if (fs.existsSync(runFolder)) fs.rmSync(runFolder, { recursive: true, force: true }); } catch {}
        throw err;
      }
    };

    if (isAsync) {
      const job = await startEditTableAsyncJob({
        kind: 'ingest',
        runId,
        userId: sanitizeUserId(userId),
        initialStep: 'Queued cloud ingest...',
        work: runWork,
      });
      return res.status(202).json({ success: true, async: true, jobId: job.jobId, runId, status: job.status });
    }

    try {
      const payload = await runWork();
      return res.json(payload);
    } catch (err) {
      return res.status(err?.status || 400).json({ success: false, error: err?.message || 'R2 ingest failed' });
    }
  });

  /**
   * POST /api/edit-table/ingest
   * Fallback multipart upload when R2 is not configured locally.
   */
  router.post('/edit-table/ingest', tableUpload.array('videos', MAX_EDIT_TABLE_CLIPS), async (req, res) => {
    const files = Array.isArray(req.files) ? req.files : [];
    const runId = `et-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const runFolder = path.join(runsRoot, runId);

    try {
      if (files.length === 0) {
        return res.status(400).json({ success: false, error: 'Drop 1 to 5 raw video clips to start editing.' });
      }
      const totalBytes = files.reduce((acc, f) => acc + (f.size || 0), 0);
      if (totalBytes > MAX_EDIT_TABLE_TOTAL_BYTES) {
        return res.status(413).json({
          success: false,
          error: `Total upload (${(totalBytes / (1024 * 1024)).toFixed(1)} MB) exceeds 500 MB cap.`,
        });
      }

      const payload = await processIngestFiles({
        files,
        runId,
        runFolder,
        userId: req.body?.userId || 'guest',
        autoPrune: req.body?.autoPruneSilences !== 'false',
      });
      return res.json(payload);
    } catch (err) {
      for (const f of files) {
        try { if (f?.path && fs.existsSync(f.path)) fs.unlinkSync(f.path); } catch {}
      }
      try { if (fs.existsSync(runFolder)) fs.rmSync(runFolder, { recursive: true, force: true }); } catch {}
      return res.status(400).json({ success: false, error: err.message || 'Ingest failed' });
    }
  });

  /**
   * GET /api/edit-table/from-run/:runId
   * Hydrates word timestamps, Pipeline B cuts, talking-point scenes, and SFX into the Edit Table.
   */
  router.get('/edit-table/from-run/:runId', async (req, res) => {
    try {
      const runId = String(req.params.runId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const runFolder = path.join(runsRoot, runId);
      const editTableFile = path.join(runFolder, 'edit_table.json');
      if (fs.existsSync(editTableFile)) {
        const editTableState = JSON.parse(fs.readFileSync(editTableFile, 'utf8'));
        if (req.query?.userId && sanitizeUserId(editTableState?.userId) !== sanitizeUserId(req.query.userId)) {
          return res.status(404).json({ success: false, error: 'Saved Edit Table footage was not found.' });
        }
        const rawVideoPath = path.join(runFolder, 'raw_video.mp4');
        if (!fs.existsSync(rawVideoPath)) {
          await ensureLocalRawVideoFromR2({ runFolder, rawVideoPath });
        }
        if (!fs.existsSync(rawVideoPath)) return res.status(404).json({ success: false, error: 'Raw Edit Table video was not found.' });
        return res.json({
          success: true,
          runId,
          rawVideoUrl: `/api/edit-table/asset/${runId}/raw_video.mp4`,
          editTableState,
        });
      }
      const stateFile = path.join(runFolder, 'state.json');
      const wordsFile = path.join(runFolder, 'words.json');
      const timelineFile = path.join(runFolder, 'timeline.json');

      let state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : null;
      if (!state) {
        const jobStatus = await globalPipelineBQueue.getJobStatus(runId).catch(() => null);
        state = jobStatus?.state || jobStatus?.result || null;
      }
      if (!state) return res.status(404).json({ success: false, error: 'Run not found' });

      const wordsJson = fs.existsSync(wordsFile) ? JSON.parse(fs.readFileSync(wordsFile, 'utf8')) : null;
      const timelineJson = fs.existsSync(timelineFile) ? JSON.parse(fs.readFileSync(timelineFile, 'utf8')) : state?.editPlan?.timeline || null;

      return res.json({
        success: true,
        runId,
        rawVideoUrl: `/api/pipeline-b/media/${runId}/raw`,
        cleanVideoUrl: `/api/pipeline-b/media/${runId}/clean`,
        state,
        words: wordsJson?.words || state?.editPlan?.words || state?.rawWords || [],
        timeline: timelineJson,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  mountEditTableAiRoutes(router, { deps, consumeCredits, runsRoot });

  /**
   * POST /api/edit-table/render-ffmpeg
   * 100% Free FFmpeg Render of the current Edit Table clips (pinpoint cuts + hyperlapse + zoom + grade + 30ms fades + loudnorm + baked callouts + safe-zone SRT).
   */
  router.post('/edit-table/render-ffmpeg', async (req, res) => {
    try {
      const {
        runId,
        clips = [],
        aspectRatio = '9:16',
        hasAudio = true,
        grade = 'none',
        burnSubtitles = false,
        editedWords = [],
        loudnorm = true,
        animations = [],
        backgrounds = [],
        sfxCues = [],
        captionStyle = 'hormozi',
        captionSizeScale = 1,
        captionYPercent,
      } = req.body || {};
      const safeRunId = String(runId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      if (!safeRunId) return res.status(400).json({ success: false, error: 'Upload a video first to render.' });

      const runFolder = path.join(runsRoot, safeRunId);
      const rawVideoPath = path.join(runFolder, 'raw_video.mp4');
      const exportName = `edit_${crypto.randomUUID()}.mp4`;
      const outputPath = path.join(runFolder, exportName);
      const localUrl = `/api/edit-table/asset/${safeRunId}/${exportName}`;
      const resolvedUserId = resolveRunUserId(runFolder, req.body?.userId);

      warmGpuWorker();
      const runExport = async (report = async () => {}) => {
        const exportPayload = {
          runFolder,
          rawVideoPath,
          outputPath,
          clips,
          aspectRatio,
          hasAudio: hasAudio !== false,
          grade,
          burnSubtitles: Boolean(burnSubtitles),
          editedWords: Array.isArray(editedWords) ? editedWords : [],
          loudnorm: loudnorm !== false,
          animations: Array.isArray(animations) ? animations : [],
          backgrounds: Array.isArray(backgrounds) ? backgrounds : [],
          sfxCues: Array.isArray(sfxCues) ? sfxCues : [],
          captionStyle,
          captionSizeScale,
          captionYPercent,
        };

        await report(25, 'Checking GPU render worker...');
        // No `.catch(() => null)`: when the GPU worker is configured, a failure throws GpuWorkerError
        // and the export fails loudly. A null return now means only "no GPU configured" (or
        // GPU_RENDER_STRICT=0), which is the one legitimate reason to render on CPU here.
        await report(35, 'GPU render worker is processing the edit...');
        const renderProgress = startEditTableProgressHeartbeat(report, {
          initialProgress: 35,
          maxProgress: 94,
          estimateProgress: (elapsedSec) => Math.round(35 + 59 * (1 - Math.exp(-elapsedSec / 170))),
          getStep: (elapsedSec) => `Rendering video · ${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')} elapsed · progress estimate`,
          errorTag: 'EDIT_TABLE_RENDER_PROGRESS',
        });
        let rendered;
        try {
          rendered = await offloadEditTableToModalGpu(exportPayload);
          if (!rendered) {
            await renderProgress.publish(40, 'Preparing source video...');
            const hasRaw = await ensureLocalRawVideoFromR2({ runFolder, rawVideoPath });
            if (!hasRaw) {
              throw Object.assign(new Error('Source raw video not found for this session.'), { status: 404 });
            }
            await renderProgress.publish(52, 'Rendering Full HD cuts, captions & sound...');
            rendered = await withFfmpegSlot(() => renderEditTableFfmpeg(exportPayload));
          }
        } finally {
          await renderProgress.stop();
        }
        const uploadStartProgress = Math.max(86, renderProgress.progress);
        const uploadProgress = startEditTableProgressHeartbeat(report, {
          initialProgress: uploadStartProgress,
          maxProgress: 98,
          estimateProgress: (elapsedSec) => uploadStartProgress + (98 - uploadStartProgress) * (1 - Math.exp(-elapsedSec / 90)),
          getStep: (elapsedSec) => `Uploading final MP4 · ${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')} elapsed · progress estimate`,
          errorTag: 'EDIT_TABLE_UPLOAD_PROGRESS',
        });
        let r2Export;
        try {
          await uploadProgress.publish(uploadStartProgress, 'Uploading final MP4 to cloud...');
          r2Export = await uploadLocalVideoToR2({
            filePath: outputPath,
            r2Key: buildRunExportKey(resolvedUserId, safeRunId),
            downloadName: `ZeroEdits_Table_${safeRunId}.mp4`,
          }).catch(() => null);
        } finally {
          await uploadProgress.stop();
        }

        return {
          success: true,
          runId: safeRunId,
          videoUrl: r2Export?.publicUrl || localUrl,
          // The rendered MP4 is already on this run's disk. Return the same-origin
          // asset route for downloads so localhost does not rewrite a signed R2 URL
          // into a Vite path and browsers do not need cross-origin blob access.
          downloadUrl: `${localUrl}?download=1`,
          r2Stored: Boolean(r2Export?.r2Key),
          ...rendered,
        };
      };

      if (req.body?.async) {
        const job = await startEditTableAsyncJob({
          kind: 'export',
          runId: safeRunId,
          userId: resolvedUserId,
          initialStep: 'Queued MP4 export...',
          work: runExport,
        });
        return res.status(202).json({ success: true, async: true, jobId: job.jobId, runId: safeRunId, status: job.status });
      }

      const payload = await runExport();
      return res.json(payload);
    } catch (err) {
      // A GpuWorkerError is an upstream failure, not a bad request from this browser — 502.
      const status = err?.isGpuWorkerError ? 502 : (err?.status || 500);
      return res.status(status).json({ success: false, error: err.message, gpuWorker: Boolean(err?.isGpuWorkerError) });
    }
  });

  return router;
}
