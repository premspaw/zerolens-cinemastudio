/**
 * ZeroLens Motion Transfer Studio — Production BullMQ + Redis Job Queue
 *
 * Mirrors Pipeline B's battle-tested queue pattern:
 *   - Uses BullMQ + Redis (`motion-transfer-jobs`) when REDIS_URL / REDISHOST is reachable.
 *   - Uses `attempts: 1` + `lockDuration: 900_000` (15m) so long 30s Seedance/Omni renders
 *     never trigger duplicate billed retries or stall-lock timeouts.
 *   - Gracefully falls back to a bounded in-memory concurrency queue if Redis is offline
 *     or hits max-clients.
 *   - Sweeps expired temporary scratch directories every 30 minutes so Railway / Cloud Run
 *     ephemeral disks never fill up.
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  resolveRedisUrl,
  isRedisReachable,
  createBullRedisConnection,
} from '../lib/redisConfig.js';

const SCRATCH_ROOT = path.join(os.tmpdir(), 'zerolens-motion-transfer');
const DEFAULT_CONCURRENCY = Math.max(1, parseInt(process.env.MT_MAX_CONCURRENT_JOBS || '2', 10));
const SCRATCH_TTL_MS = Math.max(30 * 60 * 1000, parseInt(process.env.MT_SCRATCH_TTL_MS || String(2 * 60 * 60 * 1000), 10));

class MotionTransferJobQueue {
  constructor() {
    this.concurrency = DEFAULT_CONCURRENCY;
    this.redisClient = null;
    this.bullQueue = null;
    this.bullWorker = null;
    this.bullActive = false;
    this._initPromise = null;

    // Local runner registry (maps queue job key -> async execution thunk)
    this._runners = new Map();

    // In-memory bounded concurrency fallback
    this._activeLocal = 0;
    this._waitingLocal = [];
    this._completedLocal = 0;
    this._failedLocal = 0;

    this._startScratchSweeper();
    void this.init();
  }

  async init() {
    if (this._initPromise) return this._initPromise;
    this._initPromise = this._connectBull().catch((err) => {
      console.warn('[MOTION-TRANSFER-QUEUE] Falling back to in-memory concurrency queue:', err?.message || err);
    });
    return this._initPromise;
  }

  async _connectBull() {
    const redisUrl = resolveRedisUrl({ allowLocalDefault: false });
    if (!redisUrl) {
      console.log('[MOTION-TRANSFER-QUEUE] No REDIS_URL set — using in-memory concurrency queue.');
      return;
    }

    const reachable = await isRedisReachable(redisUrl, 3000);
    if (!reachable) {
      console.warn('[MOTION-TRANSFER-QUEUE] Redis unreachable — using in-memory concurrency queue.');
      return;
    }

    const { Queue, Worker } = await import('bullmq');
    this.redisClient = await createBullRedisConnection(redisUrl);
    this.redisClient.on('error', (err) => {
      const msg = err?.message || String(err);
      console.warn('[MOTION-TRANSFER-REDIS] Redis notice:', msg);
      if (/max number of clients|max clients/i.test(msg)) {
        void this._disableBullFallback(msg);
      }
    });

    this.bullQueue = new Queue('motion-transfer-jobs', {
      connection: this.redisClient,
      defaultJobOptions: {
        // Never auto-retry billed renders at the queue layer (adapter handles safe retries)
        attempts: 1,
        removeOnComplete: { age: 3600, count: 100 },
        removeOnFail: { age: 3600, count: 100 },
      },
    });

    this.bullWorker = new Worker(
      'motion-transfer-jobs',
      async (bullJob) => {
        const key = bullJob.data?.runnerKey;
        const runner = key ? this._runners.get(key) : null;
        if (!runner) {
          console.warn(`[MOTION-TRANSFER-QUEUE] No local runner found for ${key} (likely from prior restart); skipping.`);
          return { skipped: true };
        }
        try {
          return await runner();
        } finally {
          this._runners.delete(key);
        }
      },
      {
        connection: this.redisClient,
        concurrency: this.concurrency,
        lockDuration: 15 * 60 * 1000, // 15-minute lock for long 30s multi-shot renders
      }
    );

    this.bullWorker.on('error', (err) => {
      const msg = String(err?.message || err || '');
      if (/max requests limit exceeded|max number of clients/i.test(msg)) {
        void this._disableBullFallback(msg);
        return;
      }
      console.warn('[MOTION-TRANSFER-WORKER] BullMQ notice:', msg);
    });

    this.bullActive = true;
    console.log(`[MOTION-TRANSFER-QUEUE] ✅ BullMQ + Redis active (concurrency: ${this.concurrency})`);
  }

  async _disableBullFallback(reason) {
    if (!this.bullActive) return;
    this.bullActive = false;
    console.warn(`[MOTION-TRANSFER-QUEUE] Disabling BullMQ due to Redis limit (${reason}); switching to in-memory queue.`);
    try { await this.bullWorker?.close(); } catch (_) {}
    try { await this.bullQueue?.close(); } catch (_) {}
    this.bullWorker = null;
    this.bullQueue = null;
  }

  _runInMemory(runnerFn) {
    return new Promise((resolve, reject) => {
      const task = async () => {
        this._activeLocal += 1;
        try {
          const out = await runnerFn();
          this._completedLocal += 1;
          resolve(out);
        } catch (err) {
          this._failedLocal += 1;
          reject(err);
        } finally {
          this._activeLocal = Math.max(0, this._activeLocal - 1);
          const next = this._waitingLocal.shift();
          if (next) next();
        }
      };
      if (this._activeLocal < this.concurrency) {
        task();
      } else {
        this._waitingLocal.push(task);
      }
    });
  }

  /**
   * Enqueues a Motion Transfer job onto BullMQ (if active) or bounded in-memory queue.
   */
  async enqueue(jobId, meta = {}, runnerFn) {
    await this.init();
    const runnerKey = `${jobId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    if (this.bullActive && this.bullQueue) {
      this._runners.set(runnerKey, runnerFn);
      try {
        await this.bullQueue.add(
          meta.type || 'motion-transfer',
          { jobId, runnerKey, ...meta },
          { jobId: runnerKey }
        );
        return { mode: 'bullmq-redis', queueJobId: runnerKey };
      } catch (err) {
        this._runners.delete(runnerKey);
        console.warn('[MOTION-TRANSFER-QUEUE] BullMQ add failed, running in-memory fallback:', err?.message || err);
      }
    }

    // Fire-and-forget bounded in-memory execution
    this._runInMemory(runnerFn).catch(() => {});
    return { mode: 'in-memory-fallback', queueJobId: runnerKey };
  }

  async getMetrics() {
    if (this.bullActive && this.bullQueue) {
      try {
        const counts = await this.bullQueue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
        return {
          mode: 'bullmq-redis',
          concurrency: this.concurrency,
          ...counts,
        };
      } catch (_) {
        // fall through to local metrics
      }
    }
    return {
      mode: 'in-memory-fallback',
      concurrency: this.concurrency,
      waiting: this._waitingLocal.length,
      active: this._activeLocal,
      completed: this._completedLocal,
      failed: this._failedLocal,
    };
  }

  _startScratchSweeper() {
    const sweep = () => {
      try {
        if (!fs.existsSync(SCRATCH_ROOT)) return;
        const now = Date.now();
        for (const entry of fs.readdirSync(SCRATCH_ROOT, { withFileTypes: true })) {
          if (entry.name === '_jobs') continue; // Preserve persisted job history JSONs
          const full = path.join(SCRATCH_ROOT, entry.name);
          try {
            const stat = fs.statSync(full);
            if (now - stat.mtimeMs > SCRATCH_TTL_MS) {
              fs.rmSync(full, { recursive: true, force: true });
            }
          } catch (_) {}
        }
      } catch (_) {}
    };
    const timer = setInterval(sweep, 30 * 60 * 1000);
    timer.unref?.();
  }
}

export const globalMotionTransferQueue = new MotionTransferJobQueue();
