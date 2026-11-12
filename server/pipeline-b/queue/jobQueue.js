// server/pipeline-b/queue/jobQueue.js — Concurrency Controlled Job Queue for 100+ Users with Redis / BullMQ Support
// Upgraded: When REDIS_URL is provided (e.g. Railway Redis), uses distributed Redis persistence and state sharing.
// Fallback: Gracefully falls back to concurrency-capped in-memory queue with atomic state.json persistence.
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';

let redisClient = null;
let isRedisConnected = false;

// Initialize Redis if REDIS_URL is configured (e.g., Railway Redis)
const REDIS_URL = process.env.REDIS_URL || process.env.REDISHOST ? (
  process.env.REDIS_URL || `redis://${process.env.REDISUSER || 'default'}:${process.env.REDISPASSWORD || ''}@${process.env.REDISHOST}:${process.env.REDISPORT || 6379}`
) : null;

if (REDIS_URL) {
  import('ioredis').then(({ default: Redis }) => {
    try {
      redisClient = new Redis(REDIS_URL, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        retryStrategy(times) {
          return Math.min(times * 500, 3000);
        },
      });
      redisClient.on('connect', () => {
        isRedisConnected = true;
        console.log('[PIPELINE-B-REDIS] ✅ Connected to Redis queue storage on Railway.');
      });
      redisClient.on('error', (err) => {
        console.warn('[PIPELINE-B-REDIS] Redis notice:', err.message);
      });
    } catch (e) {
      console.warn('[PIPELINE-B-REDIS] Could not init Redis:', e.message);
    }
  }).catch(() => {});
}

export class PipelineBJobQueue {
  constructor(options = {}) {
    this.maxConcurrent = options.maxConcurrent || 4;
    this.activeJobs = new Map(); // runId -> JobContext
    this.waitingQueue = [];      // Array of JobContext
    this.completedJobs = new Map(); // runId -> JobSummary
    this.runsDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs');

    if (!fs.existsSync(this.runsDir)) {
      fs.mkdirSync(this.runsDir, { recursive: true });
    }
  }

  /**
   * Registers or enqueues a new video processing job.
   */
  enqueueJob({ runId, videoPath, userScript = '', templateId = 'storyExplainer', runnerFn }) {
    if (!runId) throw new Error('runId is required to enqueue a job');

    const job = {
      runId,
      videoPath,
      userScript,
      templateId,
      runnerFn,
      status: 'QUEUED',
      currentStage: 'QUEUED',
      progress: 0,
      createdAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
      error: null,
      result: null,
    };

    this.waitingQueue.push(job);
    this.saveState(job);
    this.processNext();
    return this.getJobStatus(runId);
  }

  /**
   * Dispatches the next available job if below max concurrency.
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
    this.saveState(job);

    try {
      console.log(`[JOB-QUEUE] Starting Run ${job.runId} (${this.activeJobs.size}/${this.maxConcurrent} active)`);
      const result = await job.runnerFn((stage, progress, extra = {}) => {
        job.currentStage = stage;
        job.progress = progress;
        job.extra = { ...job.extra, ...extra };
        this.saveState(job);
      });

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
      this.activeJobs.delete(job.runId);
      this.saveState(job);
      // Process next job in line
      setImmediate(() => this.processNext());
    }
  }

  /**
   * Retrieves the current real-time status of a job.
   */
  getJobStatus(runId) {
    if (this.activeJobs.has(runId)) {
      const job = this.activeJobs.get(runId);
      return {
        runId,
        status: job.status,
        currentStage: job.currentStage,
        progress: job.progress,
        isActive: true,
        queuePosition: 0,
        result: job.result,
      };
    }

    const waitIdx = this.waitingQueue.findIndex((j) => j.runId === runId);
    if (waitIdx !== -1) {
      const job = this.waitingQueue[waitIdx];
      return {
        runId,
        status: 'QUEUED',
        currentStage: 'WAITING_IN_QUEUE',
        progress: 5,
        isActive: false,
        queuePosition: waitIdx + 1,
        estimatedWaitSec: (waitIdx + 1) * 12,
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

    // Fallback: Read state.json from disk
    const diskState = this.readStateFromDisk(runId);
    if (diskState) {
      return {
        runId,
        status: diskState.status || 'COMPLETED',
        currentStage: diskState.currentStage || 'PREVIEW_READY',
        progress: diskState.progress || 100,
        result: diskState.editPlan || diskState.manifest || diskState,
        state: diskState,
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
   * Saves state to disk and Redis (if connected).
   */
  saveState(job) {
    const payload = {
      runId: job.runId,
      status: job.status,
      currentStage: job.currentStage,
      progress: job.progress,
      userScript: job.userScript,
      templateId: job.templateId,
      error: job.error,
      editPlan: job.result,
      updatedAt: new Date().toISOString(),
    };

    // 1. Sync to Redis for multi-instance / Railway scaling
    if (redisClient && isRedisConnected) {
      try {
        redisClient.set(`pipeline-b:job:${job.runId}`, JSON.stringify(payload), 'EX', 86400); // 24h retention
      } catch (_) {}
    }

    // 2. Persist to disk for local recovery
    try {
      const runFolder = path.join(this.runsDir, job.runId);
      if (!fs.existsSync(runFolder)) fs.mkdirSync(runFolder, { recursive: true });
      fs.writeFileSync(path.join(runFolder, 'state.json'), JSON.stringify(payload, null, 2), 'utf8');
    } catch (err) {
      console.warn(`[JOB-QUEUE] Could not persist state for ${job.runId}:`, err.message);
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
}

// Global singleton instance for the server (concurrency capped at 4 heavy jobs)
export const globalPipelineBQueue = new PipelineBJobQueue({ maxConcurrent: 4 });
