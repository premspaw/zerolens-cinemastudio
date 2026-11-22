// server/pipeline-b/queue/jobQueue.js — Concurrency Controlled Job Queue for 100+ Users with Redis / BullMQ Support
// Upgraded: When REDIS_URL / REDISHOST is provided (e.g. Railway Redis), uses BullMQ Queue + Worker
// for distributed, crash-safe FIFO queuing across 100+ concurrent users.
// Fallback: Gracefully falls back to concurrency-capped in-memory queue with atomic state.json persistence.
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { pipeline as streamPipeline } from 'stream/promises';
import { resolveRedisUrl, isRedisReachable, createBullRedisConnection } from '../../lib/redisConfig.js';
import { executePipelineBRun } from '../pipelineBOrchestrator.js';
import {
  INSTANCE_ID,
  persistJobStateToR2,
  readJobStateFromR2,
  isRemoteJobInterruptedOrStale,
  hasRecoverableSource,
} from './r2JobState.js';

export async function stagePrivateRecording(key, file, download) {
  const temp = file + '.partial';
  try {
    await download(key, temp);
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

export class PipelineBJobQueue {
  constructor(options = {}) {
    this.maxConcurrent = Math.max(1, parseInt(process.env.PIPELINE_B_CONCURRENCY || String(options.maxConcurrent || 2), 10));
    this.activeJobs = new Map(); // runId -> JobContext (in-memory fallback)
    this.waitingQueue = [];      // Array of JobContext (in-memory fallback)
    this.completedJobs = new Map(); // runId -> JobSummary
    this._resumingRuns = new Set(); // guards against duplicate cross-instance auto-resume
    this.runsDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs');

    if (!fs.existsSync(this.runsDir)) {
      fs.mkdirSync(this.runsDir, { recursive: true });
    }

    this.redisClient = null;
    this.bullQueue = null;
    this.bullWorker = null;
    this.isBullActive = false;
    this._localRunnerMap = new Map(); // runId -> runnerFn (for custom runners in same process)

    const markInterruptedOnShutdown = () => {
      void this._markInFlightJobsInterrupted();
    };
    process.once('SIGTERM', markInterruptedOnShutdown);
    process.once('SIGINT', markInterruptedOnShutdown);

    this._initPromise = this._initBullMQ();
  }

  async _markInFlightJobsInterrupted() {
    const inFlight = [...this.activeJobs.values(), ...this.waitingQueue];
    if (inFlight.length === 0) return;
    console.warn(`[PIPELINE-B-QUEUE] Shutdown signal received — marking ${inFlight.length} in-flight job(s) INTERRUPTED in R2 for seamless resume.`);
    await Promise.allSettled(
      inFlight.map((job) => {
        job.status = 'INTERRUPTED';
        job.currentStage = 'RESUMING_ON_NEW_SERVER';
        return this.saveState(job, { awaitR2: true });
      })
    );
  }

  async _disableBullFallback(reason = '') {
    if (!this.isBullActive && !this.redisClient && !this.bullQueue && !this.bullWorker) return;
    this.isBullActive = false;
    console.warn(`[PIPELINE-B-QUEUE] Disabling BullMQ/Redis and switching to local concurrency queue (${reason || 'redis unavailable'}).`);
    const worker = this.bullWorker;
    const queue = this.bullQueue;
    const client = this.redisClient;
    this.bullWorker = null;
    this.bullQueue = null;
    this.redisClient = null;
    try { await worker?.close?.(); } catch (_) {}
    try { await queue?.close?.(); } catch (_) {}
    try { client?.disconnect?.(); } catch (_) {}
  }

  async _initBullMQ() {
    if (process.env.DISABLE_REDIS_QUEUES === '1' || process.env.PIPELINE_B_USE_REDIS === '0') {
      console.log('[PIPELINE-B-QUEUE] Redis queues disabled by env — using in-memory concurrency queue.');
      return;
    }
    const redisUrl = resolveRedisUrl({ allowLocalDefault: false });
    if (!redisUrl) {
      console.log('[PIPELINE-B-QUEUE] No REDIS_URL/REDISHOST set — using in-memory concurrency queue.');
      return;
    }

    const reachable = await isRedisReachable(redisUrl, 3000);
    if (!reachable) {
      console.warn('[PIPELINE-B-QUEUE] Redis unreachable — falling back to in-memory concurrency queue.');
      return;
    }

    try {
      const { Queue, Worker } = await import('bullmq');
      this.redisClient = await createBullRedisConnection(redisUrl);
      this.redisClient.on('error', (err) => {
        const msg = err?.message || String(err);
        console.warn('[PIPELINE-B-REDIS] Redis notice:', msg);
        if (/max number of clients|max clients/i.test(msg)) {
          void this._disableBullFallback(msg);
        }
      });

      this.bullQueue = new Queue('pipeline-b-jobs', {
        connection: this.redisClient,
        defaultJobOptions: {
          attempts: 2,
          backoff: { type: 'exponential', delay: 3000 },
          removeOnComplete: { age: 3600, count: 100 },
          removeOnFail: { age: 3600, count: 100 },
        },
      });

      const workerDisabled = process.env.PIPELINE_B_ROLE === 'web' || process.env.DISABLE_LOCAL_PIPELINE_B_WORKER === '1';
      if (!workerDisabled) {
        this.bullWorker = new Worker(
          'pipeline-b-jobs',
          async (job) => {
            const {
              runId,
              videoPath,
              cloudVideoUrl = '',
              userScript = '',
              templateId = 'storyExplainer',
              cuttingPace = 'normal',
              engine = '',
              modelOverride = '',
              soundEffectsEnabled = true,
              ownerUserId = '',
            } = job.data || {};
            const jobCtx = {
              runId, videoPath, userScript, templateId,
              status: 'PROCESSING', currentStage: 'ANALYSIS_STARTED', progress: 10,
              startedAt: new Date().toISOString(), extra: {},
            };

            this.activeJobs.set(runId, jobCtx);
            await this.saveState(jobCtx);
            await job.updateProgress(10);

            const onProgress = (stage, progress, extra = {}) => {
              jobCtx.currentStage = stage;
              jobCtx.progress = progress;
              jobCtx.extra = { ...jobCtx.extra, ...extra };
              void this.saveState(jobCtx);
              void job.updateProgress(progress).catch(() => {});
            };

            try {
              const runFolder = path.join(this.runsDir, runId);
              if (!fs.existsSync(runFolder)) fs.mkdirSync(runFolder, { recursive: true });
              let resolvedVideoPath = videoPath;
              const customRunner = this._localRunnerMap.get(runId);
              if (job.data.privateSourceKey && !customRunner) {
                const { downloadPrivateR2ToFile } = await import('../../../services/storageService.js');
                resolvedVideoPath = path.join(runFolder, 'raw_video.mp4');
                await stagePrivateRecording(job.data.privateSourceKey, resolvedVideoPath, downloadPrivateR2ToFile);
              }
              if ((!resolvedVideoPath || !fs.existsSync(resolvedVideoPath)) && cloudVideoUrl && /^https?:\/\//i.test(cloudVideoUrl)) {
                resolvedVideoPath = path.join(runFolder, 'raw_video.mp4');
                const dl = await fetch(cloudVideoUrl);
                if (!dl.ok) throw new Error(`Failed to fetch source video from R2 (${dl.status})`);
                fs.writeFileSync(resolvedVideoPath, Buffer.from(await dl.arrayBuffer()));
              }

              const result = customRunner
                ? await customRunner(onProgress)
                : await executePipelineBRun({
                    runId,
                    videoPath: resolvedVideoPath,
                    cloudVideoUrl,
                    userScript,
                    templateId,
                    cuttingPace,
                    engine,
                    modelOverride,
                    soundEffectsEnabled,
                    ownerUserId,
                    onProgress,
                  });

              if (!customRunner && result) {
                await this.uploadRunMediaToCloud(runId, result);
              }

              jobCtx.status = 'COMPLETED';
              jobCtx.currentStage = 'PREVIEW_READY';
              jobCtx.progress = 100;
              jobCtx.completedAt = new Date().toISOString();
              jobCtx.result = result;
              this.completedJobs.set(runId, jobCtx);
              await this.saveState(jobCtx);
              return result;
            } catch (err) {
              jobCtx.status = 'FAILED';
              jobCtx.error = err.message || 'Processing failed';
              jobCtx.completedAt = new Date().toISOString();
              this.completedJobs.set(runId, jobCtx);
              await this.saveState(jobCtx);
              throw err;
            } finally {
              this.activeJobs.delete(runId);
              this._localRunnerMap.delete(runId);
            }
          },
          {
            connection: this.redisClient,
            concurrency: this.maxConcurrent,
            lockDuration: 600000,
            stalledInterval: 120000,
            maxStalledCount: 2,
            drainDelay: 15,
          }
        );

        this.bullWorker.on('error', (err) => {
          const msg = err?.message || String(err);
          console.warn('[PIPELINE-B-WORKER] Worker notice:', msg);
          if (/max number of clients|max clients/i.test(msg)) {
            void this._disableBullFallback(msg);
          }
        });
      }

      // Release Redis connections cleanly when Cloud Run scales down or replaces a revision
      const cleanupOnSignal = () => { void this._disableBullFallback('process shutdown'); };
      process.once('SIGTERM', cleanupOnSignal);
      process.once('SIGINT', cleanupOnSignal);

      this.isBullActive = true;
      console.log(`[PIPELINE-B-QUEUE] ✅ BullMQ + Redis active (${workerDisabled ? 'producer-only' : `concurrency: ${this.maxConcurrent}`})`);
    } catch (err) {
      console.warn('[PIPELINE-B-QUEUE] Could not init BullMQ, using in-memory fallback:', err.message);
    }
  }

  /**
   * Registers or enqueues a new video processing job.
   */
  async enqueueJob({
    runId,
    videoPath,
    cloudVideoUrl = '',
    privateSourceKey = '',
    userScript = '',
    templateId = 'storyExplainer',
    cuttingPace = 'normal',
    engine = '',
    modelOverride = '',
    soundEffectsEnabled = true,
    ownerUserId = '',
    runnerFn,
  }) {
    if (!runId) throw new Error('runId is required to enqueue a job');
    await this._initPromise;

    const initialJob = {
      runId,
      videoPath,
      cloudVideoUrl,
      privateSourceKey: privateSourceKey || '',
      userScript,
      templateId,
      cuttingPace,
      engine,
      modelOverride,
      soundEffectsEnabled,
      ownerUserId: ownerUserId || undefined,
      resumeAttempt: 0,
      status: 'QUEUED',
      currentStage: 'WAITING_IN_QUEUE',
      progress: 5,
      createdAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
      error: null,
      result: null,
    };

    if (this.isBullActive && this.bullQueue) {
      try {
        if (typeof runnerFn === 'function') {
          this._localRunnerMap.set(runId, runnerFn);
        }
        await this.saveState(initialJob, { awaitR2: true });
        await this.bullQueue.add(
          'process-video',
          { runId, videoPath, cloudVideoUrl, privateSourceKey, userScript, templateId, cuttingPace, engine, modelOverride, soundEffectsEnabled, ownerUserId },
          { jobId: runId }
        );
        return await this.getJobStatus(runId);
      } catch (redisErr) {
        console.warn('[PIPELINE-B-QUEUE] Redis enqueue failed, falling back to local concurrency queue:', redisErr?.message);
        this._localRunnerMap.delete(runId);
        await this._disableBullFallback(redisErr?.message || 'enqueue error');
      }
    }

    // In-memory fallback (with durable R2 state mirror for cross-instance Cloud Run resilience)
    const job = { ...initialJob, runnerFn };
    this.waitingQueue.push(job);
    await this.saveState(job, { awaitR2: true });
    this.processNext();
    return await this.getJobStatus(runId);
  }

  /**
   * Dispatches the next available job if below max concurrency (in-memory fallback).
   */
  async processNext() {
    if (this.activeJobs.size >= this.maxConcurrent || this.waitingQueue.length === 0) {
      return;
    }

    const job = this.waitingQueue.shift();
    if (!job) return;

    this.activeJobs.set(job.runId, job);
    job.status = 'PROCESSING';
    job.currentStage = 'ANALYSIS_STARTED';
    job.startedAt = new Date().toISOString();
    job.progress = 10;
    await this.saveState(job, { awaitR2: true });

    const heartbeatTimer = setInterval(() => {
      if (job.status === 'PROCESSING') {
        void this.saveState(job);
      }
    }, 15_000);
    heartbeatTimer.unref?.();

    try {
      console.log(`[JOB-QUEUE] Starting Run ${job.runId} (${this.activeJobs.size}/${this.maxConcurrent} active)`);
      const onProgress = (stage, progress, extra = {}) => {
        job.currentStage = stage;
        job.progress = progress;
        job.extra = { ...job.extra, ...extra };
        if (extra?.cleanVideoUrl) job.cleanVideoUrl = extra.cleanVideoUrl;
        if (extra?.cloudCleanUrl) job.cloudCleanUrl = extra.cloudCleanUrl;
        void this.saveState(job);
      };
      const result = typeof job.runnerFn === 'function'
        ? await job.runnerFn(onProgress)
        : await executePipelineBRun({
            runId: job.runId,
            videoPath: job.videoPath,
            cloudVideoUrl: job.cloudVideoUrl,
            userScript: job.userScript,
            templateId: job.templateId,
            cuttingPace: job.cuttingPace || 'normal',
            engine: job.engine || '',
            modelOverride: job.modelOverride || '',
            soundEffectsEnabled: job.soundEffectsEnabled !== false,
            ownerUserId: job.ownerUserId || '',
            onProgress,
          });

      if (result && !/^https?:\/\//i.test(result.cleanVideoUrl || '')) {
        await this.uploadRunMediaToCloud(job.runId, result);
      }

      job.status = 'COMPLETED';
      job.currentStage = 'PREVIEW_READY';
      job.progress = 100;
      job.completedAt = new Date().toISOString();
      job.result = result;
      this.completedJobs.set(job.runId, job);
    } catch (err) {
      console.error(`[JOB-QUEUE] Job ${job.runId} failed:`, err);
      job.status = 'FAILED';
      job.error = err.message || 'Processing failed';
      job.completedAt = new Date().toISOString();
      this.completedJobs.set(job.runId, job);
    } finally {
      clearInterval(heartbeatTimer);
      this.activeJobs.delete(job.runId);
      await this.saveState(job, { awaitR2: true });
      setImmediate(() => this.processNext());
    }
  }

  async uploadRunMediaToCloud(runId, result) {
    if (!runId || !result) return;
    try {
      const storage = await import('../../../services/storageService.js');
      const runFolder = path.join(this.runsDir, runId);
      const up = async (f, k, m) => {
        if (!fs.existsSync(f)) return null;
        if (storage?.isR2Configured?.() && typeof storage?.uploadFileToR2 === 'function') {
          return storage.uploadFileToR2(f, k, m).catch(() => null);
        }
        if (typeof storage?.uploadToGCS === 'function') {
          return storage.uploadToGCS(fs.readFileSync(f), k, m).catch(() => null);
        }
        return null;
      };
      const [cleanCloud, sfxCloud] = await Promise.all([
        up(path.join(runFolder, 'clean_video.mp4'), `pipeline-b/${runId}/clean_video.mp4`, 'video/mp4'),
        up(path.join(runFolder, 'sfx.wav'), `pipeline-b/${runId}/sfx.wav`, 'audio/wav'),
      ]);
      if (cleanCloud) {
        result.cleanVideoUrl = cleanCloud;
        result.cloudCleanUrl = cleanCloud;
        result.videoUrl = cleanCloud;
        if (result.editPlan) result.editPlan.cleanVideoUrl = cleanCloud;
      }
      if (sfxCloud) {
        result.cloudSfxUrl = sfxCloud;
        result.soundEffectsUrl = `/api/pipeline-b/media/${runId}/sfx`;
        if (result.soundEffectsTrack) result.soundEffectsTrack.url = `/api/pipeline-b/media/${runId}/sfx`;
        if (result.editPlan) result.editPlan.soundEffectsUrl = `/api/pipeline-b/media/${runId}/sfx`;
      }
    } catch (_) {}
  }

  async _resumeRemoteJob(remoteState) {
    const runId = remoteState?.runId;
    if (!runId || this._resumingRuns.has(runId) || this.activeJobs.has(runId)) return;
    if (this.waitingQueue.some((j) => j.runId === runId)) return;

    this._resumingRuns.add(runId);
    const nextAttempt = (Number(remoteState.resumeAttempt) || 0) + 1;
    console.warn(`[PIPELINE-B-QUEUE] ♻️ Auto-resuming interrupted/stale run ${runId} on ${INSTANCE_ID} (attempt ${nextAttempt})`);

    const runFolder = path.join(this.runsDir, runId);
    if (!fs.existsSync(runFolder)) fs.mkdirSync(runFolder, { recursive: true });
    const rawVideoPath = path.join(runFolder, 'raw_video.mp4');

    const resumedJob = {
      runId,
      videoPath: rawVideoPath,
      cloudVideoUrl: remoteState.cloudVideoUrl || '',
      privateSourceKey: remoteState.privateSourceKey || '',
      userScript: remoteState.userScript || '',
      templateId: remoteState.templateId || 'storyExplainer',
      cuttingPace: remoteState.cuttingPace || 'normal',
      engine: remoteState.engine || '',
      modelOverride: remoteState.modelOverride || '',
      soundEffectsEnabled: remoteState.soundEffectsEnabled !== false,
      ownerUserId: remoteState.ownerUserId || undefined,
      resumeAttempt: nextAttempt,
      status: 'PROCESSING',
      currentStage: 'RESUMING_ON_NEW_SERVER',
      progress: Math.max(10, Number(remoteState.progress) || 10),
      createdAt: remoteState.createdAt || new Date().toISOString(),
      startedAt: new Date().toISOString(),
      completedAt: null,
      error: null,
      result: null,
      runnerFn: async (onProgress) => {
        const storage = await import('../../../services/storageService.js');
        if (!fs.existsSync(rawVideoPath) || fs.statSync(rawVideoPath).size < 1024) {
          if (remoteState.privateSourceKey && typeof storage?.downloadPrivateR2ToFile === 'function') {
            await stagePrivateRecording(remoteState.privateSourceKey, rawVideoPath, storage.downloadPrivateR2ToFile);
          } else if (remoteState.cloudVideoUrl && /^https?:\/\//i.test(remoteState.cloudVideoUrl)) {
            const dl = await fetch(remoteState.cloudVideoUrl);
            if (!dl.ok || !dl.body) throw new Error(`Could not re-download source video from R2 (HTTP ${dl.status})`);
            const nodeStream = typeof dl.body.pipe === 'function' ? dl.body : Readable.fromWeb(dl.body);
            await streamPipeline(nodeStream, fs.createWriteStream(rawVideoPath));
          } else {
            throw new Error('Source recording is unavailable for automatic resume.');
          }
        }
        const uploadToCloud = typeof storage?.uploadToGCS === 'function' ? storage.uploadToGCS.bind(storage) : null;
        const uploadFileToR2 =
          storage?.isR2Configured?.() && typeof storage?.uploadFileToR2 === 'function'
            ? storage.uploadFileToR2.bind(storage)
            : null;
        return executePipelineBRun({
          runId,
          videoPath: rawVideoPath,
          cloudVideoUrl: remoteState.cloudVideoUrl || '',
          userScript: remoteState.userScript || '',
          templateId: remoteState.templateId || 'storyExplainer',
          cuttingPace: remoteState.cuttingPace || 'normal',
          engine: remoteState.engine || '',
          modelOverride: remoteState.modelOverride || '',
          soundEffectsEnabled: remoteState.soundEffectsEnabled !== false,
          ownerUserId: remoteState.ownerUserId || '',
          onProgress,
          uploadToCloud,
          uploadFileToR2,
        });
      },
    };

    try {
      this.waitingQueue.push(resumedJob);
      await this.saveState(resumedJob, { awaitR2: true });
      this.processNext();
    } finally {
      setTimeout(() => this._resumingRuns.delete(runId), 5000).unref?.();
    }
  }

  /**
   * Retrieves the current real-time status of a job.
   */
  async getJobStatus(runId) {
    if (this.activeJobs.has(runId)) {
      const job = this.activeJobs.get(runId);
      const cleanVideoUrl = job.cleanVideoUrl || job.extra?.cleanVideoUrl;
      const cloudCleanUrl = job.cloudCleanUrl || job.extra?.cloudCleanUrl;
      return {
        runId,
        status: job.status,
        currentStage: job.currentStage,
        progress: job.progress,
        isActive: true,
        queuePosition: 0,
        ...(cleanVideoUrl ? { cleanVideoUrl } : {}),
        ...(cloudCleanUrl ? { cloudCleanUrl } : {}),
        result: job.result,
        state: {
          runId,
          status: job.status === 'COMPLETED' ? 'completed' : 'processing',
          currentStage: job.currentStage,
          progress: job.progress,
          ownerUserId: job.ownerUserId,
          ...(cleanVideoUrl ? { cleanVideoUrl } : {}),
          ...(cloudCleanUrl ? { cloudCleanUrl } : {}),
          ...(job.privateSourceKey ? { privateSourceKey: job.privateSourceKey } : {}),
          ...(job.cloudVideoUrl ? { cloudVideoUrl: job.cloudVideoUrl } : {}),
        },
      };
    }

    if (this.isBullActive && this.bullQueue) {
      try {
        const bullJob = await this.bullQueue.getJob(runId);
        if (bullJob) {
          const state = await bullJob.getState();
          if (state === 'waiting' || state === 'delayed') {
            const waiting = await this.bullQueue.getWaiting(0, 200);
            const idx = waiting.findIndex((j) => j.id === runId);
            const pos = idx !== -1 ? idx + 1 : waiting.length + 1;
            return {
              runId,
              status: 'QUEUED',
              currentStage: 'WAITING_IN_QUEUE',
              progress: 5,
              isActive: false,
              queuePosition: pos,
              estimatedWaitSec: pos * 12,
            };
          }
        }
      } catch (_) {}

      if (this.redisClient) {
        try {
          const raw = await this.redisClient.get(`pipeline-b:job:${runId}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            const innerResult = parsed.result || (parsed.editPlan?.editPlan ? parsed.editPlan : null);
            const resolvedEditPlan = innerResult?.editPlan || parsed.editPlan || null;
            const resolvedState = {
              ...parsed,
              ...(innerResult || {}),
              editPlan: resolvedEditPlan,
            };
            return {
              runId,
              status: parsed.status || 'PROCESSING',
              currentStage: parsed.currentStage || 'PROCESSING',
              progress: parsed.progress ?? 10,
              error: parsed.error || null,
              result: innerResult || resolvedState,
              state: resolvedState,
            };
          }
        } catch (_) {}
      }
    }

    const waitIdx = this.waitingQueue.findIndex((j) => j.runId === runId);
    if (waitIdx !== -1) {
      const queued = this.waitingQueue[waitIdx];
      return {
        runId,
        status: 'QUEUED',
        currentStage: queued?.currentStage || 'WAITING_IN_QUEUE',
        progress: queued?.progress || 5,
        isActive: false,
        queuePosition: waitIdx + 1,
        estimatedWaitSec: (waitIdx + 1) * 12,
        state: {
          runId,
          status: 'queued',
          currentStage: queued?.currentStage || 'WAITING_IN_QUEUE',
          progress: queued?.progress || 5,
          ownerUserId: queued?.ownerUserId,
        },
      };
    }

    if (this.completedJobs.has(runId)) {
      const job = this.completedJobs.get(runId);
      return {
        runId,
        status: job.status,
        currentStage: job.currentStage,
        progress: job.progress,
        error: job.error,
        result: job.result,
        completedAt: job.completedAt,
      };
    }

    // Fallback 1: Read state.json from local disk
    const diskState = this.readStateFromDisk(runId);
    if (diskState) {
      const innerResult = diskState.result || (diskState.editPlan?.editPlan ? diskState.editPlan : null);
      const resolvedEditPlan = innerResult?.editPlan || diskState.editPlan || diskState.manifest || diskState;
      const resolvedState = {
        ...diskState,
        ...(innerResult || {}),
        editPlan: resolvedEditPlan,
      };
      return {
        runId,
        status: diskState.status || 'COMPLETED',
        currentStage: diskState.currentStage || 'PREVIEW_READY',
        progress: diskState.progress ?? 100,
        error: diskState.error || null,
        cleanVideoUrl: resolvedState.cleanVideoUrl,
        cloudCleanUrl: resolvedState.cloudCleanUrl,
        result: innerResult || resolvedState,
        state: resolvedState,
      };
    }

    // Fallback 2: Hydrate strongly-consistent job_state.json from Cloudflare R2
    // Handles Cloud Run multi-instance scaling, container restarts, and revision rollouts.
    const remoteState = await readJobStateFromR2(runId);
    if (remoteState) {
      if (isRemoteJobInterruptedOrStale(remoteState)) {
        if (hasRecoverableSource(remoteState) && (Number(remoteState.resumeAttempt) || 0) < 2) {
          void this._resumeRemoteJob(remoteState);
          return {
            runId,
            status: 'PROCESSING',
            currentStage: 'RESUMING_ON_NEW_SERVER',
            progress: Math.max(10, Number(remoteState.progress) || 10),
            resumed: true,
            ...(remoteState.cleanVideoUrl ? { cleanVideoUrl: remoteState.cleanVideoUrl } : {}),
            state: {
              ...remoteState,
              status: 'processing',
              currentStage: 'RESUMING_ON_NEW_SERVER',
              progress: Math.max(10, Number(remoteState.progress) || 10),
            },
          };
        }
        return {
          runId,
          status: 'FAILED',
          currentStage: 'FAILED',
          progress: Number(remoteState.progress) || 0,
          error: 'Server updated while editing your video. Please retry (your credits were refunded).',
          state: remoteState,
        };
      }

      const innerResult = remoteState.result || (remoteState.editPlan?.editPlan ? remoteState.editPlan : null);
      const resolvedEditPlan = innerResult?.editPlan || remoteState.editPlan || remoteState.manifest || null;
      const resolvedState = {
        ...remoteState,
        ...(innerResult || {}),
        ...(resolvedEditPlan ? { editPlan: resolvedEditPlan } : {}),
      };
      return {
        runId,
        status: remoteState.status || 'PROCESSING',
        currentStage: remoteState.currentStage || 'PROCESSING',
        progress: remoteState.progress ?? 10,
        error: remoteState.error || null,
        ...(resolvedState.cleanVideoUrl ? { cleanVideoUrl: resolvedState.cleanVideoUrl } : {}),
        ...(resolvedState.cloudCleanUrl ? { cloudCleanUrl: resolvedState.cloudCleanUrl } : {}),
        result: innerResult || resolvedState,
        state: resolvedState,
      };
    }

    return {
      runId,
      status: 'NOT_FOUND',
      currentStage: 'UNKNOWN',
      progress: 0,
    };
  }

  /**
   * Returns live queue metrics (BullMQ/Redis when active, otherwise in-memory).
   */
  async getQueueMetrics() {
    if (this.isBullActive && this.bullQueue) {
      try {
        const counts = await this.bullQueue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
        return {
          mode: 'bullmq-redis',
          maxConcurrent: this.maxConcurrent,
          activeCount: counts.active || 0,
          waitingCount: (counts.waiting || 0) + (counts.delayed || 0),
          completedCount: counts.completed || 0,
          failedCount: counts.failed || 0,
        };
      } catch (_) {}
    }

    return {
      mode: 'in-memory',
      maxConcurrent: this.maxConcurrent,
      activeCount: this.activeJobs.size,
      waitingCount: this.waitingQueue.length,
      completedCount: this.completedJobs.size,
      failedCount: 0,
    };
  }

  /**
   * Saves state to disk, Redis (if connected), and Cloudflare R2 (for multi-instance Cloud Run resilience).
   */
  async saveState(job, { awaitR2 = false } = {}) {
    const resObj = job.result && typeof job.result === 'object' ? job.result : null;
    const payload = {
      runId: job.runId,
      instanceId: INSTANCE_ID,
      status: job.status,
      currentStage: job.currentStage,
      progress: job.progress,
      userScript: job.userScript,
      templateId: job.templateId,
      cuttingPace: job.cuttingPace,
      engine: job.engine,
      modelOverride: job.modelOverride,
      soundEffectsEnabled: job.soundEffectsEnabled,
      ownerUserId: job.ownerUserId || resObj?.ownerUserId || resObj?.editPlan?.ownerUserId,
      cloudVideoUrl: job.cloudVideoUrl || resObj?.cloudVideoUrl || '',
      privateSourceKey: job.privateSourceKey || '',
      resumeAttempt: Number(job.resumeAttempt) || 0,
      error: job.error,
      cleanVideoUrl: resObj?.cleanVideoUrl || job.cleanVideoUrl || job.extra?.cleanVideoUrl,
      cloudCleanUrl: resObj?.cloudCleanUrl || job.cloudCleanUrl || job.extra?.cloudCleanUrl,
      cloudSfxUrl: resObj?.cloudSfxUrl,
      soundEffectsUrl: resObj?.soundEffectsUrl,
      soundEffectsTrack: resObj?.soundEffectsTrack,
      motionCode: resObj?.motionCode,
      sparkCode: resObj?.sparkCode,
      tokenUsage: resObj?.tokenUsage,
      costBreakdown: resObj?.costBreakdown,
      shortsCharged: resObj?.shortsCharged,
      manifest: resObj?.manifest,
      editPlan: resObj?.editPlan || resObj,
      result: resObj,
      createdAt: job.createdAt,
      updatedAt: new Date().toISOString(),
    };

    if (this.redisClient) {
      try {
        await this.redisClient.set(`pipeline-b:job:${job.runId}`, JSON.stringify(payload), 'EX', 86400);
      } catch (_) {}
    }

    try {
      const runFolder = path.join(this.runsDir, job.runId);
      if (!fs.existsSync(runFolder)) fs.mkdirSync(runFolder, { recursive: true });
      fs.writeFileSync(path.join(runFolder, 'state.json'), JSON.stringify(payload, null, 2), 'utf8');
    } catch (err) {
      console.warn(`[JOB-QUEUE] Could not persist state for ${job.runId}:`, err.message);
    }

    const r2Write = persistJobStateToR2(job.runId, payload);
    if (awaitR2) {
      await r2Write;
    }
  }

  readStateFromDisk(runId) {
    try {
      const statePath = path.join(this.runsDir, runId, 'state.json');
      if (fs.existsSync(statePath)) {
        return JSON.parse(fs.readFileSync(statePath, 'utf8'));
      }
    } catch (_) {}
    return null;
  }

  /**
   * Prunes old local run folders (> maxAgeHours) so a mounted Railway Volume
   * stays well under the 5 GB Hobby cap while keeping heroCache & recent runs intact.
   */
  pruneOldWorkspaceRuns(maxAgeHours = 48) {
    try {
      if (!fs.existsSync(this.runsDir)) return 0;
      const cutoff = Date.now() - Math.max(1, maxAgeHours) * 3600 * 1000;
      let removed = 0;
      for (const entry of fs.readdirSync(this.runsDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const full = path.join(this.runsDir, entry.name);
        try {
          if (fs.statSync(full).mtimeMs < cutoff) {
            fs.rmSync(full, { recursive: true, force: true });
            removed++;
          }
        } catch (_) {}
      }
      if (removed > 0) console.log(`[PIPELINE-B-CLEANUP] Pruned ${removed} expired run folder(s) > ${maxAgeHours}h from workspace.`);
      return removed;
    } catch (_) {
      return 0;
    }
  }
}

// Global singleton instance for the server
export const globalPipelineBQueue = new PipelineBJobQueue({ maxConcurrent: 2 });
setTimeout(() => globalPipelineBQueue.pruneOldWorkspaceRuns(48), 5000).unref?.();
setInterval(() => globalPipelineBQueue.pruneOldWorkspaceRuns(48), 6 * 3600 * 1000).unref?.();
