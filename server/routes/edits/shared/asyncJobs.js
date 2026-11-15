import crypto from 'crypto';

const JOB_STORES = new Map();
const DEFAULT_TTL_MS = 15 * 60 * 1000;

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

