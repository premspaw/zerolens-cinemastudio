import { resolveRedisUrl } from '../lib/redisConfig.js';
import crypto from 'crypto';

const CONCURRENCY = Math.max(1, parseInt(process.env.HYBRID_TEMPLATE_CONCURRENCY || '1', 10));
const MAX_QUEUE_SIZE = Math.max(10, parseInt(process.env.HYBRID_TEMPLATE_MAX_QUEUE || '60', 10));
const MAX_JOBS_PER_USER = Math.max(1, parseInt(process.env.HYBRID_TEMPLATE_MAX_PER_USER || '2', 10));
const JOB_TTL_MS = 30 * 60 * 1000; // Keep job results for 30 minutes

// Local execution with optional shared status. Durable execution lives in templateDispatch.js.
class HybridTemplateJobQueue {
    constructor() {
        this.jobs = new Map(); // jobId -> jobRecord
        this.waiting = []; // [{ jobId, userKey, runner }]
        this.activeCount = 0;
        this.backendMode = 'memory';
        this.redisClient = null;
        if (process.env.HYBRID_TEMPLATE_QUEUE !== 'bullmq') void this._initRedisOptional();

        // Periodic cleanup of expired job records
        const timer = setInterval(() => this._cleanupExpired(), 5 * 60 * 1000);
        if (typeof timer.unref === 'function') timer.unref();
    }

    async _initRedisOptional() {
        const redisUrl = resolveRedisUrl() || process.env.UPSTASH_REDIS_URL?.trim();
        if (!redisUrl) {
            this.backendMode = 'memory';
            return;
        }
        let client;
        try {
            const { default: IORedis } = await import('ioredis');
            client = new IORedis(redisUrl, {
                maxRetriesPerRequest: 2,
                connectTimeout: 4000,
                lazyConnect: true,
            });
            client.on('error', () => { this.backendMode = 'memory'; });
            client.on('ready', () => {
                this.redisClient = client;
                this.backendMode = 'redis-status';
                for (const job of this.jobs.values()) void this._persistJobToRedis(job);
            });
            await client.connect();
        } catch (err) {
            this.backendMode = 'memory';
            console.warn('[HybridTemplateQueue] Redis status unavailable', err.code || err.name);
            // ioredis retries transient disconnects and emits ready on recovery.
        }
    }

    _cleanupExpired() {
        const now = Date.now();
        for (const [id, job] of this.jobs.entries()) {
            if (now - job.updatedAt > JOB_TTL_MS && (job.status === 'completed' || job.status === 'failed')) {
                this.jobs.delete(id);
            }
        }
    }

    async _persistJobToRedis(job) {
        if (this.redisClient?.status !== 'ready' || !job?.jobId) return;
        try {
            await this.redisClient.set(
                `zl:hybrid_job:${job.jobId}`,
                JSON.stringify(job),
                'EX',
                1800
            );
        } catch (_) {}
    }

    async getJob(jobId) {
        if (!jobId) return null;
        const local = this.jobs.get(jobId);
        if (local) return local;
        if (this.redisClient?.status === 'ready') {
            try {
                const raw = await this.redisClient.get(`zl:hybrid_job:${jobId}`);
                if (raw) return JSON.parse(raw);
            } catch (_) {}
        }
        return null;
    }

    getStats() {
        return {
            backendMode: this.backendMode,
            durable: false,
            maxPerUser: MAX_JOBS_PER_USER,
            concurrency: CONCURRENCY,
            activeCount: this.activeCount,
            waitingCount: this.waiting.length,
            maxQueueSize: MAX_QUEUE_SIZE,
            trackedJobs: this.jobs.size,
        };
    }

    _countUserActiveOrQueued(userKey) {
        let count = 0;
        for (const job of this.jobs.values()) {
            if (job.userKey === userKey && (job.status === 'queued' || job.status === 'rendering' || job.status === 'encoding')) {
                count += 1;
            }
        }
        return count;
    }

    _refreshQueuePositions() {
        this.waiting.forEach((entry, idx) => {
            const job = this.jobs.get(entry.jobId);
            if (job && job.status === 'queued') {
                job.queuePosition = idx + 1;
                job.stageLabel = `In render queue (#${idx + 1} of ${this.waiting.length})...`;
                job.updatedAt = Date.now();
                void this._persistJobToRedis(job);
            }
        });
    }

    /**
     * Enqueues a render task and returns the initial job record immediately.
     * @param {{ userKey: string, presetId: string, engineMode: string }} meta
     * @param {(updateProgress: (progress: number, stageLabel: string, status?: string) => void) => Promise<any>} runner
     */
    enqueue(meta, runner) {
        const userKey = String(meta?.userKey || 'guest');

        if (this.waiting.length >= MAX_QUEUE_SIZE) {
            const err = new Error('Render queue is currently busy. Please retry in a few seconds.');
            err.status = 429;
            throw err;
        }

        const userPending = this._countUserActiveOrQueued(userKey);
        if (userPending >= MAX_JOBS_PER_USER) {
            const err = new Error(`You already have ${userPending} renders in progress. Please wait for one to finish.`);
            err.status = 429;
            throw err;
        }

        const jobId = `ht_${Date.now()}_${crypto.randomBytes(16).toString('hex')}`;
        const job = {
            jobId,
            userKey,
            presetId: meta?.presetId || 'infinite_photo_zoom',
            engineMode: meta?.engineMode || 'non_ai',
            status: 'queued',
            progress: 0,
            queuePosition: this.activeCount < CONCURRENCY ? 0 : this.waiting.length + 1,
            stageLabel: this.activeCount < CONCURRENCY ? 'Starting render...' : 'Waiting in render queue...',
            result: null,
            error: null,
            createdAt: Date.now(),
            updatedAt: Date.now(),
        };

        this.jobs.set(jobId, job);
        void this._persistJobToRedis(job);

        const entry = { jobId, userKey, runner };
        if (this.activeCount < CONCURRENCY) {
            this._runEntry(entry);
        } else {
            this.waiting.push(entry);
            this._refreshQueuePositions();
        }

        return job;
    }

    async _runEntry(entry) {
        const job = this.jobs.get(entry.jobId);
        if (!job) return;

        this.activeCount += 1;
        job.status = 'rendering';
        job.queuePosition = 0;
        job.progress = 5;
        job.stageLabel = 'Initializing motion engine...';
        job.updatedAt = Date.now();
        void this._persistJobToRedis(job);

        const updateProgress = (progress, stageLabel, status = 'rendering') => {
            const current = this.jobs.get(entry.jobId);
            if (!current) return;
            current.status = status;
            current.progress = Math.max(0, Math.min(99, Math.round(Number(progress) || 0)));
            if (stageLabel) current.stageLabel = stageLabel;
            current.updatedAt = Date.now();
            void this._persistJobToRedis(current);
        };

        try {
            const result = await entry.runner(updateProgress);
            job.status = 'completed';
            job.progress = 100;
            job.stageLabel = 'Render complete!';
            job.result = result;
            job.updatedAt = Date.now();
            void this._persistJobToRedis(job);
        } catch (err) {
            job.status = 'failed';
            job.stageLabel = 'Render failed';
            job.error = err?.message || 'Unexpected render error';
            job.updatedAt = Date.now();
            void this._persistJobToRedis(job);
        } finally {
            this.activeCount = Math.max(0, this.activeCount - 1);
            this._drain();
        }
    }

    _drain() {
        while (this.activeCount < CONCURRENCY && this.waiting.length > 0) {
            const next = this.waiting.shift();
            this._refreshQueuePositions();
            if (next) {
                void this._runEntry(next);
            }
        }
    }
}

export const hybridTemplateQueue = new HybridTemplateJobQueue();
