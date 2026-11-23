// server/pipeline-b/queue/r2JobState.js
// Durable Cloudflare R2 job-state mirror for Pipeline B.
// Keeps multi-instance Cloud Run deployments, autoscaling hops, and revision rollouts
// from ever losing job status or returning NOT_FOUND while a video is editing or finished.

import crypto from 'crypto';

export const INSTANCE_ID = `${process.env.K_REVISION || process.env.HOSTNAME || 'local'}:${crypto.randomBytes(3).toString('hex')}`;
const STALE_HEARTBEAT_MS = Number(process.env.PIPELINE_B_STALE_HEARTBEAT_MS) || 45_000;

let _storageModPromise = null;
const getStorage = async () => {
  if (!_storageModPromise) {
    _storageModPromise = import('../../../services/storageService.js').catch(() => null);
  }
  return _storageModPromise;
};

// Serialize R2 state writes per runId so an earlier async tick can never overwrite COMPLETED/FAILED
const _writeChains = new Map();

export const getJobStateR2Key = (runId) => `pipeline-b/${runId}/job_state.json`;

/**
 * Mirrors Pipeline B job state JSON to R2 with CacheControl: no-store.
 * Safe no-op when R2 is not configured.
 */
export async function persistJobStateToR2(runId, payload) {
  if (!runId || !payload) return false;
  const storage = await getStorage();
  if (!storage?.isR2Configured?.() || typeof storage?.writeToR2 !== 'function') return false;

  const enriched = {
    ...payload,
    instanceId: payload.instanceId || INSTANCE_ID,
    heartbeatAt: new Date().toISOString(),
    updatedAt: payload.updatedAt || new Date().toISOString(),
  };

  const prev = _writeChains.get(runId) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      try {
        await storage.writeToR2(getJobStateR2Key(runId), JSON.stringify(enriched), 'application/json', 'no-store');
        return true;
      } catch (err) {
        console.warn(`[PIPELINE-B-R2-STATE] Failed to persist state for ${runId}:`, err?.message || err);
        return false;
      }
    });

  _writeChains.set(runId, next);
  next.finally(() => {
    if (_writeChains.get(runId) === next) _writeChains.delete(runId);
  });
  return next;
}

/**
 * Reads strongly consistent Pipeline B job state directly via S3 GetObject from R2.
 * Returns null if not found or R2 is unavailable.
 */
export async function readJobStateFromR2(runId) {
  if (!runId) return null;
  const storage = await getStorage();
  if (!storage?.isR2Configured?.() || typeof storage?.readFromR2 !== 'function') return null;

  try {
    const raw = await storage.readFromR2(getJobStateR2Key(runId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (err) {
    const code = err?.name || err?.Code || err?.$metadata?.httpStatusCode;
    if (code !== 'NoSuchKey' && code !== 404 && !/NoSuchKey|NotFound|404/i.test(err?.message || '')) {
      console.warn(`[PIPELINE-B-R2-STATE] Could not read state for ${runId}:`, err?.message || err);
    }
    return null;
  }
}

/**
 * Returns true if a remote job was explicitly interrupted by a revision rollout (SIGTERM)
 * or its owning container stopped heartbeating beyond STALE_HEARTBEAT_MS.
 */
export function isRemoteJobInterruptedOrStale(remoteState) {
  if (!remoteState || typeof remoteState !== 'object') return false;
  if (remoteState.status === 'INTERRUPTED') return true;
  if (remoteState.status !== 'PROCESSING' && remoteState.status !== 'QUEUED') return false;
  if (remoteState.instanceId && remoteState.instanceId === INSTANCE_ID) return false;
  const lastBeat = Date.parse(remoteState.heartbeatAt || remoteState.updatedAt || '');
  if (!Number.isFinite(lastBeat)) return true;
  return Date.now() - lastBeat > STALE_HEARTBEAT_MS;
}

/**
 * Checks whether a remote job has a cloud-accessible source video so a healthy container can resume it.
 */
export function hasRecoverableSource(remoteState) {
  if (!remoteState || typeof remoteState !== 'object') return false;
  if (remoteState.privateSourceKey && typeof remoteState.privateSourceKey === 'string') return true;
  if (remoteState.cloudVideoUrl && /^https?:\/\//i.test(remoteState.cloudVideoUrl)) return true;
  return false;
}

