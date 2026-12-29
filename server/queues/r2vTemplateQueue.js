/**
 * ZeroLens R2V Template Recreate — Production BullMQ + Redis Job Queue
 *
 * Designed for mass-traffic template launches:
 *   - Uses BullMQ + Redis (`r2v-template-recreate-jobs`) when REDIS_URL / REDISHOST is reachable.
 *   - Persists job state in Redis (`r2v:job:<jobId>`, 6h TTL) so polls survive across requests.
 *   - Uses `attempts: 1` + `lockDuration: 900_000` (15m) so billed Omni/MAYA/HappyWan renders
 *     never trigger duplicate billed retries.
 *   - Enforces bounded concurrency (`R2V_MAX_CONCURRENT_JOBS`, default 3) and max queue depth
 *     (`R2V_MAX_QUEUE_DEPTH`, default 100) so traffic spikes queue cleanly instead of OOMing or
 *     triggering upstream 429s.
 *   - Includes a Redis-backed (with in-memory fallback) 360p Free Trial guard:
 *       - Per-user free 360p limit (`R2V_FREE_360P_PER_USER`, default 1)
 *       - Global daily free 360p cap (`R2V_FREE_360P_DAILY_CAP`, default 100)
 *   - Falls back cleanly to a bounded in-memory queue when Redis is unavailable locally.
 */

import {
  resolveRedisUrl,
  isRedisReachable,
  createBullRedisConnection,
  redisSetJson,
  redisGetJson,
} from '../lib/redisConfig.js';

const DEFAULT_CONCURRENCY = Math.max(1, parseInt(process.env.R2V_MAX_CONCURRENT_JOBS || '3', 10));
const DEFAULT_MAX_QUEUE_DEPTH = Math.max(10, parseInt(process.env.R2V_MAX_QUEUE_DEPTH || '100', 10));
const JOB_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const JOB_REDIS_TTL_SEC = Math.floor(JOB_TTL_MS / 1000);

const FREE_360P_PER_USER = Math.max(0, parseInt(process.env.R2V_FREE_360P_PER_USER || '1', 10));
const FREE_360P_DAILY_CAP = Math.max(0, parseInt(process.env.R2V_FREE_360P_DAILY_CAP || '100', 10));

function todayUtcKey() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

export class R2VTemplateJobQueue {
  constructor(options = {}) {
    this.concurrency = options.concurrency || DEFAULT_CONCURRENCY;
    this.maxQueueDepth = options.maxQueueDepth || DEFAULT_MAX_QUEUE_DEPTH;
    this.freePerUserLimit = options.freePerUserLimit ?? FREE_360P_PER_USER;
    this.freeDailyCap = options.freeDailyCap ?? FREE_360P_DAILY_CAP;
    this.disableRedis = Boolean(options.disableRedis || process.env.DISABLE_REDIS_QUEUES === '1');

    this.jobs = new Map(); // jobId -> jobRecord
    this._runners = new Map(); // jobId -> async () => void

    // In-memory bounded concurrency fallback
    this._activeLocal = 0;
    this._waitingLocal = []; // [{ jobId, runner }]
    this._completedLocal = 0;
    this._failedLocal = 0;

    // In-memory fallback counters for 360p free trial
    this._freeUserCounts = new Map(); // userId -> count
    this._freeDailyCounts = new Map(); // YYYY-MM-DD -> count

    // In-memory fallback for single-video ₹60 / ₹90 Razorpay paid passes
    this._paidPasses = new Map(); // userId -> Array<{ tier: '720p'|'best', txId: string, grantedAt: number }>

    this.redisClient = null;
    this.bullQueue = null;
    this.bullWorker = null;
    this.bullActive = false;
    this._initPromise = null;

    const pruneTimer = setInterval(() => this._pruneExpiredJobs(), 15 * 60 * 1000);
    if (typeof pruneTimer.unref === 'function') pruneTimer.unref();

    if (!this.disableRedis) {
      void this.init();
    }
  }

  async init() {
    if (this.disableRedis) return;
    if (this._initPromise) return this._initPromise;
    this._initPromise = this._connectBull().catch((err) => {
      console.warn('[R2V-TEMPLATE-QUEUE] Falling back to in-memory queue:', err?.message || err);
    });
    return this._initPromise;
  }

  async _connectBull() {
    const redisUrl = resolveRedisUrl({ allowLocalDefault: false });
    if (!redisUrl) {
      console.log('[R2V-TEMPLATE-QUEUE] No REDIS_URL set — using bounded in-memory queue.');
      return;
    }

    const reachable = await isRedisReachable(redisUrl, 3000);
    if (!reachable) {
      console.warn('[R2V-TEMPLATE-QUEUE] Redis unreachable — using bounded in-memory queue.');
      return;
    }

    const { Queue, Worker } = await import('bullmq');
    this.redisClient = await createBullRedisConnection(redisUrl);
    this.redisClient.on('error', (err) => {
      const msg = err?.message || String(err);
      console.warn('[R2V-TEMPLATE-REDIS] Redis notice:', msg);
      if (/max number of clients|max clients|max requests limit exceeded/i.test(msg)) {
        void this._disableBullFallback(msg);
      }
    });

    this.bullQueue = new Queue('r2v-template-recreate-jobs', {
      connection: this.redisClient,
      defaultJobOptions: {
        // Never auto-retry billed AI video renders at the queue layer
        attempts: 1,
        removeOnComplete: { age: 3600, count: 250 },
        removeOnFail: { age: 3600, count: 250 },
      },
    });

    this.bullWorker = new Worker(
      'r2v-template-recreate-jobs',
      async (bullJob) => {
        const jobId = bullJob.data?.jobId;
        const runner = jobId ? this._runners.get(jobId) : null;
        if (!runner) {
          console.warn(`[R2V-TEMPLATE-QUEUE] No local runner found for ${jobId} (prior restart); skipping.`);
          return { skipped: true };
        }
        try {
          return await runner();
        } finally {
          this._runners.delete(jobId);
        }
      },
      {
        connection: this.redisClient,
        concurrency: this.concurrency,
        lockDuration: 900_000, // 15 minutes
        stalledInterval: 300_000,
        maxStalledCount: 0,
      }
    );

    this.bullWorker.on('error', (err) => {
      console.warn('[R2V-TEMPLATE-WORKER] Worker notice:', err?.message || err);
    });

    this.bullActive = true;
    console.log(`[R2V-TEMPLATE-QUEUE] ✅ BullMQ + Redis active (concurrency=${this.concurrency}, maxDepth=${this.maxQueueDepth})`);
  }

  async _disableBullFallback(reason) {
    if (!this.bullActive) return;
    this.bullActive = false;
    console.warn(`[R2V-TEMPLATE-QUEUE] Switching to in-memory queue (${reason})`);
    try { await this.bullWorker?.close(); } catch (_) {}
    try { await this.bullQueue?.close(); } catch (_) {}
    try { this.redisClient?.disconnect?.(); } catch (_) {}
    this.bullWorker = null;
    this.bullQueue = null;
    this.redisClient = null;
  }

  _pruneExpiredJobs() {
    const now = Date.now();
    for (const [id, rec] of this.jobs.entries()) {
      if (['completed', 'failed'].includes(rec.status) && now - (rec.updatedAt || rec.createdAt || 0) > JOB_TTL_MS) {
        this.jobs.delete(id);
      }
    }
  }

  async saveJob(record) {
    if (!record?.jobId) return;
    record.updatedAt = Date.now();
    this.jobs.set(record.jobId, record);
    if (this.redisClient && this.bullActive) {
      await redisSetJson(this.redisClient, `r2v:job:${record.jobId}`, record, JOB_REDIS_TTL_SEC).catch(() => {});
    }
  }

  async getJob(jobId) {
    if (!jobId) return null;
    const local = this.jobs.get(jobId);
    if (local) return local;
    if (this.redisClient && this.bullActive) {
      const fromRedis = await redisGetJson(this.redisClient, `r2v:job:${jobId}`).catch(() => null);
      if (fromRedis) {
        this.jobs.set(jobId, fromRedis);
        return fromRedis;
      }
    }
    return null;
  }

  /**
   * Check whether a user can claim a free 360p trial without consuming it yet.
   */
  async checkFree360pEligibility(userId, { isAdmin = false } = {}) {
    if (isAdmin) {
      return { eligible: true, reason: 'admin', remainingUserTrials: 999, dailyRemaining: 999 };
    }
    if (this.freePerUserLimit <= 0 || this.freeDailyCap <= 0) {
      return { eligible: false, reason: 'disabled', remainingUserTrials: 0, dailyRemaining: 0 };
    }
    const dayKey = todayUtcKey();
    let userUsed = this._freeUserCounts.get(userId) || 0;
    let dailyUsed = this._freeDailyCounts.get(dayKey) || 0;

    if (this.redisClient && this.bullActive) {
      try {
        const [uRaw, dRaw] = await Promise.all([
          userId ? this.redisClient.get(`r2v:free360p:user:${userId}`) : null,
          this.redisClient.get(`r2v:free360p:day:${dayKey}`),
        ]);
        if (uRaw !== null) userUsed = Math.max(userUsed, parseInt(uRaw, 10) || 0);
        if (dRaw !== null) dailyUsed = Math.max(dailyUsed, parseInt(dRaw, 10) || 0);
      } catch (_) {}
    }

    const remainingUserTrials = Math.max(0, this.freePerUserLimit - userUsed);
    const dailyRemaining = Math.max(0, this.freeDailyCap - dailyUsed);

    if (remainingUserTrials <= 0) {
      return { eligible: false, reason: 'user_limit_reached', remainingUserTrials: 0, dailyRemaining };
    }
    if (dailyRemaining <= 0) {
      return { eligible: false, reason: 'daily_cap_reached', remainingUserTrials, dailyRemaining: 0 };
    }
    return { eligible: true, reason: 'ok', remainingUserTrials, dailyRemaining };
  }

  /**
   * Atomically reserve 1 free 360p trial slot for the user + global daily cap.
   */
  async claimFree360pTrial(userId, { isAdmin = false } = {}) {
    if (isAdmin) return { claimed: true, reason: 'admin' };
    const status = await this.checkFree360pEligibility(userId, { isAdmin });
    if (!status.eligible) return { claimed: false, reason: status.reason };

    const dayKey = todayUtcKey();
    if (this.redisClient && this.bullActive) {
      try {
        const userKey = `r2v:free360p:user:${userId}`;
        const dailyKey = `r2v:free360p:day:${dayKey}`;
        const [newUserCount, newDailyCount] = await Promise.all([
          this.redisClient.incr(userKey),
          this.redisClient.incr(dailyKey),
        ]);
        // Expire daily key after 48h; user key persists 30 days
        await Promise.all([
          this.redisClient.expire(dailyKey, 48 * 3600),
          this.redisClient.expire(userKey, 30 * 24 * 3600),
        ]);
        if (newUserCount > this.freePerUserLimit || newDailyCount > this.freeDailyCap) {
          // Roll back over-claim
          await Promise.all([
            this.redisClient.decr(userKey),
            this.redisClient.decr(dailyKey),
          ]).catch(() => {});
          return {
            claimed: false,
            reason: newUserCount > this.freePerUserLimit ? 'user_limit_reached' : 'daily_cap_reached',
          };
        }
        this._freeUserCounts.set(userId, newUserCount);
        this._freeDailyCounts.set(dayKey, newDailyCount);
        return { claimed: true, reason: 'ok' };
      } catch (_) {
        // Fall through to in-memory counter
      }
    }

    const nextUser = (this._freeUserCounts.get(userId) || 0) + 1;
    const nextDay = (this._freeDailyCounts.get(dayKey) || 0) + 1;
    if (nextUser > this.freePerUserLimit) return { claimed: false, reason: 'user_limit_reached' };
    if (nextDay > this.freeDailyCap) return { claimed: false, reason: 'daily_cap_reached' };
    this._freeUserCounts.set(userId, nextUser);
    this._freeDailyCounts.set(dayKey, nextDay);
    return { claimed: true, reason: 'ok' };
  }

  /**
   * Release a claimed 360p free trial slot if the generation fails before completion.
   */
  async releaseFree360pTrial(userId, { isAdmin = false } = {}) {
    if (isAdmin || !userId) return;
    const dayKey = todayUtcKey();
    const curUser = this._freeUserCounts.get(userId) || 0;
    if (curUser > 0) this._freeUserCounts.set(userId, curUser - 1);
    const curDay = this._freeDailyCounts.get(dayKey) || 0;
    if (curDay > 0) this._freeDailyCounts.set(dayKey, curDay - 1);

    if (this.redisClient && this.bullActive) {
      try {
        await Promise.all([
          this.redisClient.decr(`r2v:free360p:user:${userId}`),
          this.redisClient.decr(`r2v:free360p:day:${dayKey}`),
        ]);
      } catch (_) {}
    }
  }

  /**
   * Grant a 1-video paid template pass after Razorpay confirms a ₹60 (720p) or ₹90 (best) payment.
   */
  async grantPaidPass(userId, tier = '720p', txId = '') {
    if (!userId) return;
    const normalizedTier = tier === 'best' ? 'best' : '720p';
    const pass = { tier: normalizedTier, txId: String(txId || ''), grantedAt: Date.now() };
    const list = this._paidPasses.get(userId) || [];
    if (!txId || !list.some((p) => p.txId && p.txId === txId)) {
      list.push(pass);
      this._paidPasses.set(userId, list);
    }
    if (this.redisClient && this.bullActive) {
      try {
        const key = `r2v:paidpass:${userId}`;
        const existing = (await redisGetJson(this.redisClient, key)) || [];
        if (!txId || !existing.some((p) => p.txId && p.txId === txId)) {
          existing.push(pass);
          await redisSetJson(this.redisClient, key, existing, 24 * 3600);
        }
      } catch (_) {}
    }
  }

  /**
   * Check whether a user has an unused paid pass covering the requested tier ('best' also covers '720p').
   */
  async hasPaidPass(userId, tier = '720p') {
    if (!userId) return false;
    const wanted = tier === 'best' ? 'best' : '720p';
    const matches = (p) => (wanted === 'best' ? p?.tier === 'best' : (p?.tier === '720p' || p?.tier === 'best'));

    const local = this._paidPasses.get(userId) || [];
    if (local.some(matches)) return true;

    if (this.redisClient && this.bullActive) {
      try {
        const fromRedis = (await redisGetJson(this.redisClient, `r2v:paidpass:${userId}`)) || [];
        if (fromRedis.some(matches)) {
          this._paidPasses.set(userId, fromRedis);
          return true;
        }
      } catch (_) {}
    }
    return false;
  }

  /**
   * Consume 1 unused paid pass for the requested tier. Returns the consumed pass or null.
   */
  async consumePaidPass(userId, tier = '720p') {
    if (!userId) return null;
    const wanted = tier === 'best' ? 'best' : '720p';
    const matches = (p) => (wanted === 'best' ? p?.tier === 'best' : (p?.tier === '720p' || p?.tier === 'best'));

    let list = this._paidPasses.get(userId) || [];
    if (!list.some(matches) && this.redisClient && this.bullActive) {
      try {
        list = (await redisGetJson(this.redisClient, `r2v:paidpass:${userId}`)) || [];
      } catch (_) {}
    }
    const idx = list.findIndex(matches);
    if (idx < 0) return null;
    const [consumed] = list.splice(idx, 1);
    this._paidPasses.set(userId, list);

    if (this.redisClient && this.bullActive) {
      await redisSetJson(this.redisClient, `r2v:paidpass:${userId}`, list, 24 * 3600).catch(() => {});
    }
    return consumed;
  }

  /**
   * Enqueue a template generation job.
   * Paid 720p jobs get higher BullMQ priority (priority: 1) than free 360p trials (priority: 5).
   */
  async enqueue(jobId, runner, { priority = 5 } = {}) {
    if (!this.disableRedis && !this._initPromise) {
      void this.init();
    }

    if (this.bullActive && this.bullQueue) {
      try {
        const counts = await this.bullQueue.getJobCounts('waiting', 'active', 'delayed');
        const depth = (counts.waiting || 0) + (counts.active || 0);
        if (depth >= this.maxQueueDepth) {
          throw Object.assign(new Error('Render queue is busy right now. Please retry in a minute.'), { status: 429 });
        }
        this._runners.set(jobId, runner);
        await this.bullQueue.add(
          'recreate-r2v',
          { jobId, queuedAt: Date.now() },
          { jobId, priority }
        );
        return {
          mode: 'bullmq',
          queuePosition: (counts.waiting || 0) + 1,
          activeCount: counts.active || 0,
        };
      } catch (err) {
        if (err?.status === 429) throw err;
        this._runners.delete(jobId);
        console.warn('[R2V-TEMPLATE-QUEUE] BullMQ add failed, running in local queue:', err?.message || err);
      }
    }

    const totalLocal = this._activeLocal + this._waitingLocal.length;
    if (totalLocal >= this.maxQueueDepth) {
      throw Object.assign(new Error('Render queue is busy right now. Please retry in a minute.'), { status: 429 });
    }

    const queuePosition = this._activeLocal < this.concurrency ? 0 : this._waitingLocal.length + 1;
    this._waitingLocal.push({ jobId, runner, priority });
    // Keep paid (lower priority number) jobs ahead of free trials in local queue too
    this._waitingLocal.sort((a, b) => a.priority - b.priority);
    this._drainLocal();
    return {
      mode: 'memory',
      queuePosition,
      activeCount: this._activeLocal,
    };
  }

  _drainLocal() {
    while (this._activeLocal < this.concurrency && this._waitingLocal.length > 0) {
      const next = this._waitingLocal.shift();
      this._activeLocal += 1;
      Promise.resolve()
        .then(() => next.runner())
        .then(() => {
          this._completedLocal += 1;
        })
        .catch((err) => {
          this._failedLocal += 1;
          console.error(`[R2V-TEMPLATE-QUEUE] Local job ${next.jobId} threw:`, err?.message || err);
        })
        .finally(() => {
          this._activeLocal = Math.max(0, this._activeLocal - 1);
          this._drainLocal();
        });
    }
  }

  async getQueuePosition(jobId) {
    if (this.bullActive && this.bullQueue) {
      try {
        const waiting = await this.bullQueue.getWaiting(0, this.maxQueueDepth);
        const idx = waiting.findIndex((j) => j?.id === jobId || j?.data?.jobId === jobId);
        return idx >= 0 ? idx + 1 : 0;
      } catch (_) {}
    }
    const idx = this._waitingLocal.findIndex((item) => item.jobId === jobId);
    return idx >= 0 ? idx + 1 : 0;
  }

  async getHealth() {
    if (this.bullActive && this.bullQueue) {
      try {
        const counts = await this.bullQueue.getJobCounts('waiting', 'active', 'completed', 'failed');
        return {
          mode: 'bullmq',
          concurrency: this.concurrency,
          maxQueueDepth: this.maxQueueDepth,
          free360pPerUser: this.freePerUserLimit,
          free360pDailyCap: this.freeDailyCap,
          ...counts,
        };
      } catch (_) {}
    }
    return {
      mode: 'memory',
      concurrency: this.concurrency,
      maxQueueDepth: this.maxQueueDepth,
      free360pPerUser: this.freePerUserLimit,
      free360pDailyCap: this.freeDailyCap,
      waiting: this._waitingLocal.length,
      active: this._activeLocal,
      completed: this._completedLocal,
      failed: this._failedLocal,
    };
  }

  async close() {
    try { await this.bullWorker?.close(); } catch (_) {}
    try { await this.bullQueue?.close(); } catch (_) {}
    try { this.redisClient?.disconnect?.(); } catch (_) {}
    this.bullActive = false;
  }
}

export const r2vTemplateQueue = new R2VTemplateJobQueue();
