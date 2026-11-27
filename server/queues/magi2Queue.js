// server/queues/magi2Queue.js
// BullMQ + Redis FIFO queue (strict concurrency: 1) for Higgsfield MAGI-2 (sand/magi-2/reference-to-video).
// Higgsfield allows 1 concurrent generation per account across all MAGI-2 modes — this queue guarantees
// requests execute sequentially without concurrency rejections, with automatic in-memory FIFO fallback
// when Redis is disabled or unavailable.

import { resolveRedisUrl, isRedisReachable, createBullRedisConnection } from '../lib/redisConfig.js';

const HIGGSFIELD_MAGI2_ENDPOINT = 'https://api.higgsfield.ai/sand/magi-2/reference-to-video';
const MAGI2_QUEUE_NAME = 'magi2-video-jobs';
const POLL_INTERVAL_MS = 8000; // Gentle 8s polling interval so we never hammer Higgsfield
const MAX_POLL_DURATION_MS = 30 * 60 * 1000; // 30 min ceiling for queued / 30s 1080p renders
const MAX_CONSECUTIVE_POLL_ERRORS = 10; // Tolerate transient network/5xx/429 hiccups
const JOB_TTL_MS = 4 * 60 * 60 * 1000; // retain completed/failed state for 4h

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getHfCredentials(override) {
  const raw = override || process.env.HF_CREDENTIALS || process.env.HF_KEY || '';
  return String(raw).trim();
}

export class Magi2JobQueue {
  constructor() {
    this.jobs = new Map(); // jobId -> jobRecord
    this.memoryQueue = []; // FIFO array of jobIds when running in memory mode
    this.memoryRunning = false;
    this.activeJobId = null;

    this.redisClient = null;
    this.bullQueue = null;
    this.bullWorker = null;
    this.isBullActive = false;

    this._deps = {};
    this._initPromise = this._initBullMQ();
  }

  attachDeps(deps = {}) {
    this._deps = { ...this._deps, ...deps };
  }

  async _disableBullFallback(reason = '') {
    if (!this.isBullActive && !this.redisClient && !this.bullQueue && !this.bullWorker) return;
    this.isBullActive = false;
    console.warn(`[MAGI2-QUEUE] Switching to in-memory FIFO queue (${reason || 'redis unavailable'}).`);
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
    if (process.env.DISABLE_REDIS_QUEUES === '1' || process.env.MAGI2_USE_REDIS === '0') {
      console.log('[MAGI2-QUEUE] Redis queues disabled by env — using in-memory FIFO queue (concurrency: 1).');
      return;
    }
    const redisUrl = resolveRedisUrl({ allowLocalDefault: false });
    if (!redisUrl) {
      console.log('[MAGI2-QUEUE] No REDIS_URL/REDISHOST set — using in-memory FIFO queue (concurrency: 1).');
      return;
    }
    const reachable = await isRedisReachable(redisUrl, 3000);
    if (!reachable) {
      console.warn('[MAGI2-QUEUE] Redis unreachable — using in-memory FIFO queue (concurrency: 1).');
      return;
    }

    try {
      const { Queue, Worker } = await import('bullmq');
      this.redisClient = await createBullRedisConnection(redisUrl);
      this.redisClient.on('error', (err) => {
        const msg = err?.message || String(err);
        console.warn('[MAGI2-REDIS] Redis notice:', msg);
        if (/max number of clients|max clients/i.test(msg)) {
          void this._disableBullFallback(msg);
        }
      });

      this.bullQueue = new Queue(MAGI2_QUEUE_NAME, {
        connection: this.redisClient,
        defaultJobOptions: {
          attempts: 1, // Never auto-retry paid video generations without explicit user action
          removeOnComplete: { age: 3600, count: 200 },
          removeOnFail: { age: 3600, count: 200 },
        },
      });

      this.bullWorker = new Worker(
        MAGI2_QUEUE_NAME,
        async (bullJob) => {
          const { jobId } = bullJob.data || {};
          await this._executeJob(jobId);
        },
        {
          connection: this.redisClient,
          concurrency: 1, // Strict Higgsfield MAGI-2 account concurrency limit = 1
          lockDuration: 35 * 60 * 1000, // Keep lock alive for up to 35m long Higgsfield renders
          stalledInterval: 120000,
        }
      );

      this.bullWorker.on('error', (err) => {
        console.warn('[MAGI2-WORKER] Worker error:', err?.message || err);
      });

      this.isBullActive = true;
      console.log('[MAGI2-QUEUE] BullMQ + Redis active (concurrency: 1).');
    } catch (err) {
      console.warn('[MAGI2-QUEUE] Failed to init BullMQ, falling back to memory FIFO:', err?.message || err);
      await this._disableBullFallback(err?.message);
    }
  }

  _pruneOldJobs() {
    const now = Date.now();
    for (const [id, rec] of this.jobs.entries()) {
      if (['completed', 'failed', 'canceled'].includes(rec.status) && now - rec.updatedAt > JOB_TTL_MS) {
        this.jobs.delete(id);
      }
    }
  }

  async _syncRecordToRedis(record) {
    if (!this.isBullActive || !this.redisClient) return;
    try {
      const safe = {
        jobId: record.jobId,
        userId: record.userId,
        projectId: record.projectId,
        status: record.status,
        requestId: record.requestId || null,
        statusUrl: record.statusUrl || null,
        cancelUrl: record.cancelUrl || null,
        videoUrl: record.videoUrl || null,
        savedOnServer: Boolean(record.savedOnServer),
        error: record.error || null,
        aspectRatio: record.payload?.aspect_ratio || '16:9',
        duration: record.payload?.duration || 5,
        prompt: record.payload?.prompt || '',
        creditCost: record.creditCost || 0,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      };
      await this.redisClient.set(`magi2:job:${record.jobId}`, JSON.stringify(safe), 'EX', 14400);
    } catch (_) {}
  }

  async getJob(jobId) {
    const local = this.jobs.get(jobId);
    if (local) {
      const queuePosition = this._computeQueuePosition(jobId);
      return {
        ...local,
        queuePosition,
        queueMode: this.isBullActive ? 'bullmq-redis' : 'memory-fifo',
      };
    }
    if (this.isBullActive && this.redisClient) {
      try {
        const raw = await this.redisClient.get(`magi2:job:${jobId}`);
        if (raw) {
          return {
            ...JSON.parse(raw),
            queuePosition: 0,
            queueMode: 'bullmq-redis',
          };
        }
      } catch (_) {}
    }
    return null;
  }

  _computeQueuePosition(jobId) {
    const rec = this.jobs.get(jobId);
    if (!rec || rec.status !== 'queued') return 0;
    const idx = this.memoryQueue.indexOf(jobId);
    if (idx >= 0) return idx + (this.activeJobId ? 1 : 0);
    // Estimate in BullMQ mode from queued records
    let pos = 1;
    for (const [id, r] of this.jobs.entries()) {
      if (id === jobId) return pos;
      if (r.status === 'queued' || r.status === 'in_progress') pos += 1;
    }
    return pos;
  }

  async getHealth() {
    await this._initPromise;
    let waiting = this.memoryQueue.length;
    let active = this.activeJobId ? 1 : 0;
    if (this.isBullActive && this.bullQueue) {
      try {
        const counts = await this.bullQueue.getJobCounts('waiting', 'active', 'delayed');
        waiting = (counts.waiting || 0) + (counts.delayed || 0);
        active = counts.active || 0;
      } catch (_) {}
    }
    return {
      queueMode: this.isBullActive ? 'bullmq-redis' : 'memory-fifo',
      concurrency: 1,
      waiting,
      active,
      configured: Boolean(getHfCredentials()),
    };
  }

  async enqueue({
    jobId,
    userId,
    projectId = 'default',
    payload,
    creditCost = 0,
    hfCredentials = '',
  }) {
    await this._initPromise;
    this._pruneOldJobs();

    const now = Date.now();
    const record = {
      jobId,
      userId,
      projectId,
      payload,
      creditCost,
      hfCredentials: getHfCredentials(hfCredentials),
      status: 'queued',
      requestId: null,
      statusUrl: null,
      cancelUrl: null,
      videoUrl: null,
      error: null,
      canceled: false,
      refunded: false,
      createdAt: now,
      updatedAt: now,
    };

    this.jobs.set(jobId, record);
    await this._syncRecordToRedis(record);

    if (this.isBullActive && this.bullQueue) {
      await this.bullQueue.add('generate', { jobId }, { jobId });
    } else {
      this.memoryQueue.push(jobId);
      void this._drainMemoryQueue();
    }

    return {
      jobId,
      status: record.status,
      queuePosition: this._computeQueuePosition(jobId),
      queueMode: this.isBullActive ? 'bullmq-redis' : 'memory-fifo',
    };
  }

  async _drainMemoryQueue() {
    if (this.memoryRunning) return;
    this.memoryRunning = true;
    try {
      while (this.memoryQueue.length > 0) {
        const nextId = this.memoryQueue.shift();
        if (!nextId) continue;
        await this._executeJob(nextId);
      }
    } finally {
      this.memoryRunning = false;
      this.activeJobId = null;
    }
  }

  async _refundIfNeeded(record, reason) {
    if (record.refunded || !record.creditCost || !record.userId) return;
    record.refunded = true;
    try {
      if (typeof this._deps.refundCredits === 'function') {
        await this._deps.refundCredits(
          record.userId,
          record.creditCost,
          reason || 'magi2_generation_failed',
          { jobId: record.jobId, engine: 'magi-2' }
        );
      }
    } catch (err) {
      console.warn('[MAGI2-QUEUE] Credit refund warning:', err?.message || err);
    }
  }

  async _executeJob(jobId) {
    const record = this.jobs.get(jobId);
    if (!record || record.canceled || record.status === 'canceled') return;

    this.activeJobId = jobId;
    record.status = 'in_progress';
    record.updatedAt = Date.now();
    await this._syncRecordToRedis(record);

    const creds = getHfCredentials(record.hfCredentials);
    if (!creds) {
      record.status = 'failed';
      record.error = 'Higgsfield credentials (HF_CREDENTIALS / HF_KEY) are not configured on the server.';
      record.updatedAt = Date.now();
      await this._refundIfNeeded(record, 'magi2_missing_credentials');
      await this._syncRecordToRedis(record);
      this.activeJobId = null;
      return;
    }

    try {
      // 1. Submit to Higgsfield MAGI-2 Reference-to-Video
      const submitRes = await fetch(HIGGSFIELD_MAGI2_ENDPOINT, {
        method: 'POST',
        headers: {
          'Authorization': `Key ${creds}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(record.payload),
      });

      const submitText = await submitRes.text();
      let submitJson = null;
      try { submitJson = JSON.parse(submitText); } catch (_) {}

      if (!submitRes.ok) {
        const rawErr = submitJson?.error || submitJson?.detail || submitJson?.message || `Higgsfield MAGI-2 submit error (${submitRes.status})`;
        const errStr = typeof rawErr === 'string' ? rawErr : JSON.stringify(rawErr);
        console.error(`[MAGI2-QUEUE] Submit failed (${submitRes.status}) for job ${jobId}:`, errStr, '| payload summary:', {
          duration: record.payload?.duration,
          aspect_ratio: record.payload?.aspect_ratio,
          images: record.payload?.image_urls?.length || 0,
          videos: record.payload?.video_urls?.length || 0,
          audios: record.payload?.audio_urls?.length || 0,
        });
        if (/model_unavailable/i.test(errStr)) {
          throw new Error('MAGI-2 is temporarily unavailable on Higgsfield (model_unavailable). Your credits have been refunded — please try again shortly or switch to Seedance 2.5.');
        }
        throw new Error(errStr);
      }

      const requestId = submitJson?.request_id || submitJson?.id || null;
      const statusUrl = submitJson?.status_url || (requestId ? `https://api.higgsfield.ai/requests/${requestId}/status` : null);
      const cancelUrl = submitJson?.cancel_url || (requestId ? `https://api.higgsfield.ai/requests/${requestId}/cancel` : null);

      record.requestId = requestId;
      record.statusUrl = statusUrl;
      record.cancelUrl = cancelUrl;
      record.updatedAt = Date.now();
      await this._syncRecordToRedis(record);

      // Handle synchronous completion if returned directly
      if (submitJson?.status === 'completed' && submitJson?.video?.url) {
        await this._finalizeSuccess(record, submitJson.video.url);
        return;
      }

      if (!statusUrl) {
        throw new Error('Higgsfield MAGI-2 did not return a request_id or status_url.');
      }

      // 2. Poll patiently until terminal status (8s interval, up to 30m, tolerant of transient hiccups)
      const deadline = Date.now() + MAX_POLL_DURATION_MS;
      let consecutiveErrors = 0;
      while (Date.now() < deadline) {
        if (record.canceled || record.status === 'canceled') return;
        await sleep(POLL_INTERVAL_MS);
        if (record.canceled || record.status === 'canceled') return;

        let pollRes;
        try {
          pollRes = await fetch(statusUrl, {
            method: 'GET',
            headers: { 'Authorization': `Key ${creds}` },
          });
        } catch (netErr) {
          consecutiveErrors += 1;
          console.warn(`[MAGI2-QUEUE] Transient poll network error (${consecutiveErrors}/${MAX_CONSECUTIVE_POLL_ERRORS}):`, netErr?.message || netErr);
          if (consecutiveErrors >= MAX_CONSECUTIVE_POLL_ERRORS) {
            throw new Error(`MAGI-2 status polling failed after ${MAX_CONSECUTIVE_POLL_ERRORS} network errors.`);
          }
          continue;
        }

        if (!pollRes.ok) {
          if (pollRes.status === 404 || pollRes.status === 429 || pollRes.status >= 500) {
            consecutiveErrors += 1;
            if (consecutiveErrors < MAX_CONSECUTIVE_POLL_ERRORS) {
              if (pollRes.status === 429) await sleep(5000);
              continue;
            }
          }
          const errTxt = await pollRes.text().catch(() => '');
          throw new Error(`MAGI-2 status check failed (${pollRes.status}): ${errTxt.slice(0, 180)}`);
        }

        consecutiveErrors = 0;
        const pollJson = await pollRes.json();
        const st = String(pollJson?.status || '').toLowerCase();

        if (st === 'completed') {
          const rawVideoUrl = pollJson?.video?.url || pollJson?.url || pollJson?.output?.video?.url;
          if (!rawVideoUrl) throw new Error('MAGI-2 completed without a video URL.');
          await this._finalizeSuccess(record, rawVideoUrl);
          return;
        }

        if (st === 'failed' || st === 'nsfw' || st === 'canceled') {
          const failMsg = st === 'nsfw'
            ? 'Blocked by safety filter (NSFW).'
            : st === 'canceled'
            ? 'Generation was canceled.'
            : (pollJson?.error || 'MAGI-2 generation failed.');
          record.status = st === 'canceled' ? 'canceled' : 'failed';
          record.error = failMsg;
          record.updatedAt = Date.now();
          await this._refundIfNeeded(record, `magi2_${st}`);
          await this._syncRecordToRedis(record);
          return;
        }
      }

      throw new Error('MAGI-2 generation timed out while waiting for Higgsfield.');
    } catch (err) {
      if (record.canceled || record.status === 'canceled') return;
      console.error(`[MAGI2-QUEUE] Execution error for job ${jobId}:`, err?.message || err);
      record.status = 'failed';
      record.error = err?.message || 'MAGI-2 generation failed.';
      record.updatedAt = Date.now();
      await this._refundIfNeeded(record, 'magi2_execution_error');
      await this._syncRecordToRedis(record);
    } finally {
      if (this.activeJobId === jobId) this.activeJobId = null;
    }
  }

  async _finalizeSuccess(record, remoteVideoUrl) {
    let finalUrl = remoteVideoUrl;
    let savedOnServer = false;
    // Persist generated 1080p MP4 permanently under users/<userId>/cinema/ & Supabase assets table
    try {
      if (typeof this._deps.uploadVideoToSupabase === 'function') {
        const dlRes = await fetch(remoteVideoUrl);
        if (dlRes.ok) {
          const arrayBuf = await dlRes.arrayBuffer();
          const buf = Buffer.from(arrayBuf);
          const storedUrl = await this._deps.uploadVideoToSupabase(
            buf,
            record.userId || 'anon',
            record.payload?.aspect_ratio || '16:9',
            'cinema',
            record.payload?.prompt || 'MAGI-2 Reference Video',
            'MAGI-2',
            {
              projectId: record.projectId || 'default',
              project_id: record.projectId || 'default',
              jobId: record.jobId,
              requestId: record.requestId || null,
              duration: record.payload?.duration || 5,
            }
          );
          if (storedUrl && typeof storedUrl === 'string') {
            finalUrl = storedUrl;
            savedOnServer = true;
          }
        }
      }
    } catch (persistErr) {
      console.warn('[MAGI2-QUEUE] Video storage persist fallback to provider URL:', persistErr?.message || persistErr);
    }

    record.status = 'completed';
    record.videoUrl = finalUrl;
    record.savedOnServer = savedOnServer;
    record.updatedAt = Date.now();
    await this._syncRecordToRedis(record);
  }

  async cancelJob(jobId) {
    const record = this.jobs.get(jobId);
    if (!record) return { found: false };
    if (['completed', 'failed', 'canceled'].includes(record.status)) {
      return { found: true, status: record.status };
    }

    record.canceled = true;
    record.status = 'canceled';
    record.error = 'Canceled by user.';
    record.updatedAt = Date.now();

    // Remove from memory queue if still waiting
    const memIdx = this.memoryQueue.indexOf(jobId);
    if (memIdx >= 0) this.memoryQueue.splice(memIdx, 1);

    // Attempt to remove from BullMQ if still waiting
    if (this.isBullActive && this.bullQueue) {
      try {
        const bJob = await this.bullQueue.getJob(jobId);
        if (bJob) await bJob.remove();
      } catch (_) {}
    }

    // Cancel upstream on Higgsfield if already submitted
    if (record.cancelUrl) {
      try {
        const creds = getHfCredentials(record.hfCredentials);
        if (creds) {
          await fetch(record.cancelUrl, {
            method: 'POST',
            headers: { 'Authorization': `Key ${creds}` },
          });
        }
      } catch (_) {}
    }

    await this._refundIfNeeded(record, 'magi2_canceled_by_user');
    await this._syncRecordToRedis(record);
    return { found: true, status: 'canceled' };
  }
}

export const magi2Queue = new Magi2JobQueue();
export default magi2Queue;

