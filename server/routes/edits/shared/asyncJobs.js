import crypto from 'crypto';
import * as defaultStorageService from '../../../../services/storageService.js';
import { redisGetJson, redisSetJson } from '../../../lib/redisConfig.js';

const JOB_STORES = new Map();
const DEFAULT_TTL_MS = 30 * 60 * 1000;

function isSafeAsyncJobId(jobId) {
  return typeof jobId === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(jobId);
}

async function persistSharedAsyncJob(namespace, job) {
  if (!job || !isSafeAsyncJobId(job.jobId)) return;
  const raw = JSON.stringify(job);
  const key = `zerolens:async-job:${namespace}:${job.jobId}`;
  void redisSetJson(key, raw, 2700).catch(() => {});
  if (typeof defaultStorageService?.writeToR2 === 'function' && raw.length < 25 * 1024 * 1024) {
    void defaultStorageService.writeToR2(`edits-jobs/${namespace}-${job.jobId}.json`, raw, 'application/json').catch(() => {});
  }
}

function getStore(namespace) {
  let store = JOB_STORES.get(namespace);
  if (!store) {
    store = new Map();
    JOB_STORES.set(namespace, store);
  }
  return store;
}

function pruneStore(store) {
  const cutoff = Date.now() - DEFAULT_TTL_MS;
  for (const [id, job] of store.entries()) {
    if (job.updatedAt < cutoff) {
      store.delete(id);
    }
  }
}

export function isAsyncJobRequest(req) {
  return (
    req.query?.async === '1' ||
    req.query?.async === 'true' ||
    req.headers?.['x-async-job'] === '1' ||
    req.body?.async === true
  );
}

export function runAsyncJob(namespace, req, res, stage, handler) {
  const store = getStore(namespace);
  pruneStore(store);

  const jobId = crypto.randomUUID();
  const now = Date.now();
  const job = {
    jobId,
    stage,
    status: 'running',
    httpStatus: 200,
    result: null,
    error: null,
    createdAt: now,
    updatedAt: now,
  };
  store.set(jobId, job);
  void persistSharedAsyncJob(namespace, job);

  let settled = false;
  const captureRes = {
    statusCode: 200,
    headersSent: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      if (settled) return this;
      settled = true;
      this.headersSent = true;
      job.httpStatus = this.statusCode || 200;
      job.result = payload;
      job.status = job.httpStatus >= 400 || payload?.success === false ? 'failed' : 'completed';
      job.error = job.status === 'failed' ? payload?.error || `${stage} failed (HTTP ${job.httpStatus})` : null;
      job.updatedAt = Date.now();
      void persistSharedAsyncJob(namespace, job);
      return this;
    },
    send(payload) {
      return this.json(typeof payload === 'string' ? { success: false, error: payload } : payload);
    },
  };

  Promise.resolve()
    .then(() => handler(req, captureRes))
    .catch((err) => {
      if (settled) return;
      settled = true;
      job.httpStatus = 500;
      job.status = 'failed';
      job.error = err?.message || `${stage} failed`;
      job.result = { success: false, error: job.error };
      job.updatedAt = Date.now();
      void persistSharedAsyncJob(namespace, job);
    });

  return res.status(202).json({
    success: true,
    async: true,
    jobId,
    stage,
    status: 'running',
  });
}

export function getAsyncJob(namespace, jobId) {
  const store = getStore(namespace);
  return store.get(jobId) || null;
}

export async function loadAsyncJob(namespace, jobId) {
  if (!isSafeAsyncJobId(jobId)) return null;
  const inMem = getAsyncJob(namespace, jobId);
  if (inMem) return inMem;

  const fromRedis = await redisGetJson(`zerolens:async-job:${namespace}:${jobId}`).catch(() => null);
  if (fromRedis && fromRedis.jobId === jobId) {
    if (fromRedis.status !== 'running') getStore(namespace).set(jobId, fromRedis);
    return fromRedis;
  }

  if (typeof defaultStorageService?.readFromR2 === 'function') {
    try {
      const raw = await Promise.race([
        defaultStorageService.readFromR2(`edits-jobs/${namespace}-${jobId}.json`),
        new Promise((resolve) => setTimeout(() => resolve(null), 4000)),
      ]);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.jobId === jobId) {
          if (parsed.status !== 'running') getStore(namespace).set(jobId, parsed);
          return parsed;
        }
      }
    } catch (_) {}
  }
  return null;
}

