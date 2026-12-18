import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import Redis from 'ioredis';
import { Queue, Worker } from 'bullmq';
import { resolveRedisUrl } from '../lib/redisConfig.js';

const busy = () => Object.assign(new Error('Render queue busy. Please retry shortly.'), { status: 429 });
const unavailable = () => Object.assign(new Error('Render service temporarily unavailable.'), { status: 503 });

export function createTemplateDispatch(local, processRender) {
    if (process.env.HYBRID_TEMPLATE_QUEUE !== 'bullmq') {
        return {
            root: os.tmpdir(),
            getStats: () => local.getStats(),
            getJob: id => local.getJob(id),
            checkReady() {},
            enqueue: (meta, data) => local.enqueue(meta, progress =>
                processRender({ ...data, presetId: meta.presetId }, progress)),
        };
    }

    const root = process.env.HYBRID_TEMPLATE_SHARED_DIR;
    const url = resolveRedisUrl() || process.env.UPSTASH_REDIS_URL;
    if (process.env.DISABLE_REDIS_QUEUES === '1') throw new Error('BullMQ conflicts with DISABLE_REDIS_QUEUES');
    if (!url || !root || !path.isAbsolute(root)) {
        throw new Error('BullMQ requires Redis and an absolute private HYBRID_TEMPLATE_SHARED_DIR');
    }
    fs.accessSync(root, fs.constants.R_OK | fs.constants.W_OK);
    const { concurrency, maxPerUser, maxQueueSize } = local.getStats();
    const name = process.env.HYBRID_TEMPLATE_QUEUE_NAME || 'hybrid-templates-v1';
    const connection = new Redis(url, { maxRetriesPerRequest: 1, connectTimeout: 4000 });
    const queue = new Queue(name, { connection });
    const report = err => console.warn('[HybridTemplates] Queue error', err.code || err.name);
    connection.on('error', report);
    queue.on('error', report);

    // API and worker processes must see the same private directory at the same path.
    let worker, workerConnection;
    if (process.env.HYBRID_TEMPLATE_ROLE !== 'api') {
        workerConnection = connection.duplicate({ maxRetriesPerRequest: null });
        workerConnection.on('error', report);
        worker = new Worker(name, async job => {
            const { tmpDir, localFiles, localAudioPath } = job.data;
            if (path.dirname(tmpDir) !== path.resolve(root) ||
                !/^zerolens-hybrid-\d+-[a-f0-9]{8}$/.test(path.basename(tmpDir)) ||
                localFiles.some(file => path.dirname(file.path) !== tmpDir) ||
                (localAudioPath && path.dirname(localAudioPath) !== tmpDir)) {
                throw new Error('Invalid render workspace');
            }
            const update = (progress, stageLabel, status = 'rendering') =>
                void job.updateProgress({ progress, stageLabel, status }).catch(report);
            update(1, 'Starting render...');
            return processRender(job.data, update);
        }, { connection: workerConnection, concurrency, maxStalledCount: 1 });
        worker.on('error', report);
    }

    function checkReady() {
        if (connection.status !== 'ready') throw unavailable();
    }

    return {
        root, durable: true, checkReady,
        async close() {
            await worker?.close();
            await queue.close();
            workerConnection?.disconnect();
            connection.disconnect();
        },
        async getStats() {
            const stats = { backendMode: 'bullmq', durable: true, concurrency, maxQueueSize };
            try {
                checkReady();
                const counts = await queue.getJobCounts('active', 'waiting');
                return { ...stats, ready: true, activeCount: counts.active, waitingCount: counts.waiting };
            } catch { return { ...stats, ready: false }; }
        },
        async enqueue(meta, data) {
            checkReady();
            const jobId = 'ht_' + crypto.randomUUID();
            // Serialize admissions across API replicas. Read only the bounded pending set.
            const key = name + ':admission';
            for (let attempt = 0; ; attempt++) {
                if (await connection.set(key, jobId, 'PX', 10000, 'NX')) break;
                if (attempt === 5) throw busy();
                await new Promise(resolve => setTimeout(resolve, 40 + Math.random() * 100));
            }
            try {
                const pending = await queue.getJobs(['waiting', 'active'], 0, maxQueueSize + concurrency);
                if (pending.length >= maxQueueSize + concurrency ||
                    pending.filter(j => j?.data.userKey === meta.userKey).length >= maxPerUser) throw busy();
                if (await connection.get(key) !== jobId) throw busy();
                const retention = { age: 1800, count: 2000 };
                await queue.add('render', { ...meta, ...data }, {
                    jobId, attempts: 1, removeOnComplete: retention, removeOnFail: retention,
                });
                return { jobId, status: 'queued', queuePosition: pending.length + 1, stageLabel: 'Queued' };
            } finally {
                await connection.eval("if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) end", 1, key, jobId).catch(report);
            }
        },
        async getJob(id) {
            try {
                checkReady();
                if (!/^ht_[a-f0-9-]{36}$/.test(id)) return null;
                const job = await queue.getJob(id);
                if (!job) return null;
                const base = { jobId: id, queuePosition: 0 };
                if (job.finishedOn) {
                    return job.failedReason
                        ? { ...base, status: 'failed', error: 'Render failed. Please try again.' }
                        : { ...base, status: 'completed', progress: 100, result: job.returnvalue };
                }
                return { ...base, status: 'queued', progress: 0, stageLabel: 'Queued', ...job.progress };
            } catch { return { unavailable: true }; }
        },
    };
}
