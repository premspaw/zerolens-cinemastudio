// server/routes/edits/subrouters/editTableJobs.js
// Production Redis-backed Async Job Store & Progress Tracker for Edit Table
// (Prevents 30s/60s HTTP proxy timeouts on 5-minute video ingest & FFmpeg MP4 export,
// and keeps job state consistent across multi-instance Cloud Run / Railway workers.)
// Strict ZeroLens Law: File must remain <= 600 lines.

import crypto from 'crypto';
import { redisGetJson, redisSetJson } from '../../../lib/redisConfig.js';

const JOB_TTL_SEC = 2700; // 45 minutes
const LOCAL_JOB_CACHE = new Map();

function redisKey(jobId) {
  return `zerolens:edittable:job:${String(jobId || '').replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

function pruneLocalCache() {
  const cutoff = Date.now() - JOB_TTL_SEC * 1000;
  for (const [id, entry] of LOCAL_JOB_CACHE.entries()) {
    if ((entry?.updatedAtMs || 0) < cutoff) {
      LOCAL_JOB_CACHE.delete(id);
    }
  }
}

export async function createEditTableJob({ kind = 'ingest', runId = '', userId = 'guest', step = 'Queued...' }) {
  pruneLocalCache();
  const jobId = `etj-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const record = {
    jobId,
    kind,
    runId,
    userId,
    status: 'queued',
    progress: 5,
    step,
    result: null,
    error: null,
    createdAt: new Date().toISOString(),
    updatedAtMs: Date.now(),
  };
  LOCAL_JOB_CACHE.set(jobId, record);
  await redisSetJson(redisKey(jobId), record, JOB_TTL_SEC).catch(() => false);
  return record;
}

export async function updateEditTableJob(jobId, patch = {}) {
  const prev = LOCAL_JOB_CACHE.get(jobId) || (await redisGetJson(redisKey(jobId)).catch(() => null)) || { jobId };
  const next = {
    ...prev,
    ...patch,
    jobId,
    updatedAtMs: Date.now(),
  };
  LOCAL_JOB_CACHE.set(jobId, next);
  await redisSetJson(redisKey(jobId), next, JOB_TTL_SEC).catch(() => false);
  return next;
}

export async function getEditTableJob(jobId) {
  const safeId = String(jobId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) return null;
  // Jobs created by this process are authoritative here. Avoid hitting Redis
  // on every browser poll while a long GPU render is running; under Upstash
  // rate limits this can otherwise make a healthy local job look unavailable.
  const local = LOCAL_JOB_CACHE.get(safeId);
  if (local) return local;
  // Prefer Redis so multi-instance deployments always read the freshest cross-worker state
  const fromRedis = await redisGetJson(redisKey(safeId)).catch(() => null);
  if (fromRedis && typeof fromRedis === 'object') {
    LOCAL_JOB_CACHE.set(safeId, fromRedis);
    return fromRedis;
  }
  return null;
}

export function mountEditTableJobRoute(router) {
  router.get('/edit-table/jobs/:jobId', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const job = await getEditTableJob(req.params.jobId);
      if (!job) return res.status(404).json({ success: false, error: 'Job not found or expired.' });
      return res.json({ success: true, job });
    } catch (err) {
      console.error('[EDIT_TABLE_JOB_POLL_ERROR]:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Failed to read job state.' });
    }
  });
}

/**
 * Launches a long-running Edit Table operation in the background, persisting
 * progress, result, or error cleanly into Redis + local cache.
 */
export async function startEditTableAsyncJob({ kind, runId, userId, initialStep = 'Starting...', work }) {
  const job = await createEditTableJob({ kind, runId, userId, step: initialStep });

  const report = async (progress, step) => {
    await updateEditTableJob(job.jobId, {
      status: 'running',
      progress: Math.max(5, Math.min(98, Number(progress) || 10)),
      step: String(step || initialStep),
    });
  };

  setImmediate(async () => {
    try {
      await report(10, initialStep);
      const result = await work(report);
      await updateEditTableJob(job.jobId, {
        status: 'completed',
        progress: 100,
        step: 'Done',
        result,
        error: null,
      });
    } catch (err) {
      await updateEditTableJob(job.jobId, {
        status: 'failed',
        progress: 100,
        step: 'Failed',
        error: err?.message || 'Background job failed.',
      });
    }
  });

  return job;
}
