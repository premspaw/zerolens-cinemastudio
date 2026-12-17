/**
 * Lightweight per-user live event bus for Cloud MCP generations.
 * Broadcasts job start / completion / failure events to any open ZeroLens UI tab
 * so Cinema Gallery shows live generating cards and finished media without a manual refresh.
 */
import { EventEmitter } from 'events';

const bus = new EventEmitter();
bus.setMaxListeners(200);

// Map<userId, Map<jobId, jobSnapshot>>
const userJobs = new Map();
const JOB_TTL_MS = 5 * 60 * 1000;

function pruneUserJobs(userId) {
  const jobs = userJobs.get(userId);
  if (!jobs) return;
  const now = Date.now();
  for (const [id, job] of jobs.entries()) {
    if (now - (job.updatedAt || job.ts || 0) > JOB_TTL_MS) {
      jobs.delete(id);
    }
  }
  if (jobs.size === 0) userJobs.delete(userId);
}

export function emitMcpJobEvent(userId, eventType, payload = {}) {
  if (!userId) return;
  const key = String(userId);
  if (!userJobs.has(key)) userJobs.set(key, new Map());

  const jobId = String(payload.jobId || payload.generation_id || `mcp_${Date.now()}`);
  const snapshot = {
    ...payload,
    jobId,
    eventType,
    ts: payload.ts || Date.now(),
    updatedAt: Date.now(),
  };

  userJobs.get(key).set(jobId, snapshot);
  pruneUserJobs(key);

  bus.emit(`user:${key}`, snapshot);
}

export function getActiveMcpJobs(userId) {
  if (!userId) return [];
  const key = String(userId);
  pruneUserJobs(key);
  const jobs = userJobs.get(key);
  if (!jobs) return [];
  return Array.from(jobs.values()).sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

export function subscribeMcpUserEvents(userId, listener) {
  if (!userId || typeof listener !== 'function') return () => {};
  const channel = `user:${String(userId)}`;
  bus.on(channel, listener);
  return () => bus.off(channel, listener);
}
