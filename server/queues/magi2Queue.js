// server/queues/magi2Queue.js
// Request-driven (stateless-friendly) job tracker for Tein AI video models
// ("magi-2" and "happywan-prime" — both POST https://api.tein.ai/v1/generate).
// Compatible with Cloud Run Request-based billing (--cpu-throttling):
// - submitJob() calls POST https://api.tein.ai/v1/generate synchronously (~1s -> HTTP 202 with Tein job ID)
// - pollJob() calls GET https://api.tein.ai/v1/jobs/{id} during each frontend GET /api/magi2/status/:jobId request
// No background CPU polling loop required! Persists job metadata in memory + Redis (if configured).
// The Topview MAGI-2 fallback only ever applies to "magi-2" (it has no HappyWan equivalent).

import { resolveRedisUrl, isRedisReachable, createBullRedisConnection, redisSetJson, redisGetJson } from '../lib/redisConfig.js';
import {
  isTopviewMagi2Configured,
  submitTopviewMagi2Prediction,
  pollTopviewMagi2PredictionOnce,
} from '../services/topviewMagi2Fallback.js';

const TEIN_GENERATE_ENDPOINT = 'https://api.tein.ai/v1/generate';
const TEIN_JOB_STATUS_BASE = 'https://api.tein.ai/v1/jobs';
const TEIN_MAGI2_MODEL = 'magi-2';
const TEIN_HAPPYWAN_MODEL = 'happywan-prime';
const TEIN_HAPPYWAN_STANDARD_MODEL = 'happywan-standard';
const TEIN_SUPPORTED_MODELS = new Set([TEIN_MAGI2_MODEL, TEIN_HAPPYWAN_MODEL, TEIN_HAPPYWAN_STANDARD_MODEL]);
const JOB_TTL_MS = 6 * 60 * 60 * 1000; // retain job state for 6h (HappyWan renders run 20-30 min)
const JOB_REDIS_TTL_SEC = Math.floor(JOB_TTL_MS / 1000);
// Tein status GETs must never hang the /status request: a stuck socket would freeze the
// UI's polling loop. A timeout is treated as transient and simply retried on the next poll.
const TEIN_POLL_TIMEOUT_MS = 25000;
// Enqueueing a long HappyWan Prime render can take a while before Tein returns its job id.
const TEIN_SUBMIT_TIMEOUT_MS = 180000;
// Consecutive 404s from Tein mean the provider really has no such job (it expires jobs it
// has finished or dropped) — only then is the shot failed instead of waiting forever.
const TEIN_POLL_NOT_FOUND_LIMIT = 6;
// Consecutive unreachable/failed status checks before a shot is released (with refund).
const TEIN_POLL_ERROR_LIMIT = 60;
// Downloading a finished 1080p clip can take a while; never let it block finalization.
const VIDEO_DOWNLOAD_TIMEOUT_MS = 240000;

function resolveTeinModel(raw) {
  const candidate = String(raw || '').trim().toLowerCase();
  return TEIN_SUPPORTED_MODELS.has(candidate) ? candidate : TEIN_MAGI2_MODEL;
}

function teinModelLabel(model) {
  if (model === TEIN_HAPPYWAN_STANDARD_MODEL) return 'HappyWan Standard';
  return model === TEIN_HAPPYWAN_MODEL ? 'HappyWan Prime' : 'Magic 2';
}

function getTeinApiKey(override) {
  const raw = override || process.env.TEIN_API_KEY || '';
  return String(raw).trim();
}

export class Magi2JobQueue {
  constructor() {
    this.jobs = new Map(); // jobId -> jobRecord
    this.finalizing = new Set(); // prevent duplicate finalization on concurrent polls
    this.redisClient = null;
    this.isRedisActive = false;
    this._deps = {};
    this._initPromise = this._initRedis();
  }

  attachDeps(deps = {}) {
    this._deps = { ...this._deps, ...deps };
  }

  async _disableBullFallback() {
    this.isRedisActive = false;
    const client = this.redisClient;
    this.redisClient = null;
    try { client?.disconnect?.(); } catch (_) {}
  }

  async _initRedis() {
    if (process.env.DISABLE_REDIS_QUEUES === '1' || process.env.MAGI2_USE_REDIS === '0') {
      return;
    }
    const redisUrl = resolveRedisUrl({ allowLocalDefault: process.env.NODE_ENV !== 'production' });
    if (!redisUrl) return;
    const reachable = await isRedisReachable(redisUrl, 3000);
    if (!reachable) return;

    try {
      this.redisClient = await createBullRedisConnection(redisUrl);
      this.redisClient.on('error', (err) => {
        const msg = err?.message || String(err);
        console.warn('[MAGIC2-REDIS] Redis notice:', msg);
        if (/max number of clients|max clients/i.test(msg)) {
          this.isRedisActive = false;
          try { this.redisClient?.disconnect?.(); } catch (_) {}
          this.redisClient = null;
        }
      });
      this.isRedisActive = true;
    } catch (err) {
      console.warn('[MAGIC2-REDIS] Redis unavailable, using in-memory store:', err?.message || err);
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
    try {
      const safe = {
        jobId: record.jobId,
        userId: record.userId,
        projectId: record.projectId,
        aspectRatio: record.aspectRatio,
        status: record.status,
        provider: record.provider || 'tein',
        model: record.model || TEIN_MAGI2_MODEL,
        topviewFallbackAttempted: Boolean(record.topviewFallbackAttempted),
        requestId: record.requestId || null,
        videoUrl: record.videoUrl || null,
        savedOnServer: Boolean(record.savedOnServer),
        error: record.error || null,
        refunded: Boolean(record.refunded),
        canceled: Boolean(record.canceled),
        payload: {
          model: record.payload?.model || record.model || TEIN_MAGI2_MODEL,
          aspect_ratio: record.payload?.aspect_ratio || '16:9',
          duration: record.payload?.duration || 5,
          resolution: record.payload?.resolution || '720p',
          mode: record.payload?.mode || 'text_to_video',
          prompt: record.payload?.prompt || '',
          generate_audio: record.payload?.generate_audio !== false,
          ...(record.payload?.first_frame_image ? { first_frame_image: record.payload.first_frame_image } : {}),
          ...(record.payload?.last_frame_image ? { last_frame_image: record.payload.last_frame_image } : {}),
          ...(Array.isArray(record.payload?.images) && record.payload.images.length ? { images: record.payload.images } : {}),
          ...(Array.isArray(record.payload?.videos) && record.payload.videos.length ? { videos: record.payload.videos } : {}),
          ...(Array.isArray(record.payload?.audios) && record.payload.audios.length ? { audios: record.payload.audios } : {}),
        },
        creditCost: record.creditCost || 0,
        usageCost: record.usageCost ?? null,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      };
      if (this.isRedisActive && this.redisClient) {
        await this.redisClient.set(`magi2:job:${record.jobId}`, JSON.stringify(safe), 'EX', JOB_REDIS_TTL_SEC);
      } else {
        await redisSetJson(`magi2:job:${record.jobId}`, safe, JOB_REDIS_TTL_SEC);
      }
    } catch (_) {}
  }

  async _loadRecord(jobId) {
    const local = this.jobs.get(jobId);
    if (local) return local;
    await this._initPromise;
    if (this.isRedisActive && this.redisClient) {
      try {
        const raw = await this.redisClient.get(`magi2:job:${jobId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.jobs.set(jobId, parsed);
          return parsed;
        }
      } catch (_) {}
    }
    const fromKv = await redisGetJson(`magi2:job:${jobId}`).catch(() => null);
    if (fromKv && fromKv.jobId === jobId) {
      this.jobs.set(jobId, fromKv);
      return fromKv;
    }
    return null;
  }

  async getHealth() {
    await this._initPromise;
    return {
      queueMode: this.isRedisActive ? 'request-driven-redis' : 'request-driven-memory',
      configured: Boolean(getTeinApiKey()) || isTopviewMagi2Configured(),
      provider: getTeinApiKey() ? 'tein' : (isTopviewMagi2Configured() ? 'topview' : 'unconfigured'),
      fallbackProvider: isTopviewMagi2Configured() ? 'topview' : null,
      endpoint: TEIN_GENERATE_ENDPOINT,
      model: TEIN_MAGI2_MODEL,
      models: [...TEIN_SUPPORTED_MODELS],
    };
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
          { jobId: record.jobId, engine: record.model || TEIN_MAGI2_MODEL }
        );
      }
    } catch (err) {
      console.warn('[MAGIC2] Credit refund warning:', err?.message || err);
    }
  }

  // Submit directly to Tein AI POST /v1/generate during the HTTP request (~1s -> HTTP 202 with id).
  // Automatically falls back to Topview MAGI-2 (sandai/magi-2/*) if Tein is unconfigured or errors.
  async enqueue({
    jobId,
    userId,
    projectId = 'default',
    payload,
    model,
    aspectRatio = payload?.aspect_ratio || '16:9',
    creditCost = 0,
    teinApiKey = '',
    pricingSnapshot = null,
    referenceVideoDurations = [],
  }) {
    await this._initPromise;
    this._pruneOldJobs();

    const resolvedModel = resolveTeinModel(model || payload?.model);
    const modelLabel = teinModelLabel(resolvedModel);
    const normalizedPayload = { ...payload, model: resolvedModel };

    const apiKey = getTeinApiKey(teinApiKey);
    // Topview MAGI-2 is a Magic 2 substitute only — HappyWan Prime has no fallback provider.
    const hasTopviewFallback = resolvedModel === TEIN_MAGI2_MODEL && isTopviewMagi2Configured();
    if (!apiKey && !hasTopviewFallback) {
      throw new Error(
        resolvedModel === TEIN_MAGI2_MODEL
          ? 'Neither TEIN_API_KEY nor TOPVIEW_API_PLATFORM_KEY is configured on the server.'
          : `${modelLabel} requires TEIN_API_KEY to be configured on the server.`
      );
    }

    let provider = 'tein';
    let topviewFallbackAttempted = false;
    let requestId = null;
    let immediateUrl = null;
    let usageCost = null;
    let teinSubmitErr = null;

    if (apiKey) {
      try {
        const teinBody = { ...normalizedPayload, model: resolvedModel };

        const res = await fetch(TEIN_GENERATE_ENDPOINT, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(teinBody),
          signal: AbortSignal.timeout(TEIN_SUBMIT_TIMEOUT_MS),
        });

        const rawText = await res.text();
        let json = null;
        try { json = JSON.parse(rawText); } catch (_) {}

        if (!res.ok) {
          const rawErr =
            json?.error?.message ||
            json?.error ||
            json?.message ||
            json?.detail ||
            `Tein ${modelLabel} error (HTTP ${res.status}): ${rawText.slice(0, 220)}`;
          throw new Error(typeof rawErr === 'string' ? rawErr : JSON.stringify(rawErr));
        }

        requestId = json?.id || null;
        immediateUrl =
          (Array.isArray(json?.data) && json.data[0]?.url) ||
          json?.url ||
          json?.video_url ||
          json?.output?.url ||
          null;
        usageCost = json?.usage?.cost ?? null;

        if (!requestId && !immediateUrl) {
          throw new Error(`Tein ${modelLabel} did not return a job ID or video URL.`);
        }
      } catch (err) {
        teinSubmitErr = err;
        console.warn(`[MAGIC2] Tein AI primary submit failed for ${jobId} (${modelLabel}): ${err?.message || err}`);
      }
    }

    if ((!apiKey || teinSubmitErr) && hasTopviewFallback) {
      console.log(`[MAGIC2] Routing ${jobId} to Topview MAGI-2 fallback...`);
      const tvRes = await submitTopviewMagi2Prediction({ ...normalizedPayload, aspect_ratio: aspectRatio }, { idempotencyKey: jobId });
      provider = 'topview';
      topviewFallbackAttempted = true;
      requestId = tvRes.taskId || null;
      immediateUrl = tvRes.videoUrl || null;
      usageCost = tvRes.chargedUsd ?? null;
    } else if (teinSubmitErr) {
      throw teinSubmitErr;
    }

    const now = Date.now();
    const record = {
      jobId,
      userId,
      projectId,
      model: resolvedModel,
      payload: normalizedPayload,
      aspectRatio,
      creditCost,
      // Frozen price at acceptance time: admin price edits cannot reprice this job.
      pricingSnapshot: pricingSnapshot || null,
      referenceVideoDurations: Array.isArray(referenceVideoDurations) ? referenceVideoDurations : [],
      provider,
      topviewFallbackAttempted,
      status: immediateUrl ? 'completed' : 'in_progress',
      requestId,
      videoUrl: immediateUrl || null,
      savedOnServer: false,
      usageCost,
      error: null,
      canceled: false,
      refunded: false,
      createdAt: now,
      updatedAt: now,
    };

    this.jobs.set(jobId, record);

    if (immediateUrl) {
      await this._finalizeSuccess(record, immediateUrl);
    } else {
      await this._syncRecordToRedis(record);
    }

    return {
      jobId,
      requestId,
      provider,
      status: record.status,
      videoUrl: record.videoUrl,
      queuePosition: 0,
      queueMode: this.isRedisActive ? 'request-driven-redis' : 'request-driven-memory',
    };
  }

  // Stateless poll: queries active provider (Tein AI or Topview fallback) on demand when frontend polls /status/:jobId
  async getJob(jobId, teinApiKeyOverride = '') {
    const record = await this._loadRecord(jobId);
    if (!record) return null;

    const modelLabel = teinModelLabel(resolveTeinModel(record.model || record.payload?.model));

    // Terminal states return immediately without calling provider
    if (['completed', 'failed', 'canceled'].includes(record.status)) {
      return {
        ...record,
        queuePosition: 0,
        queueMode: this.isRedisActive ? 'request-driven-redis' : 'request-driven-memory',
      };
    }

    // ── Branch A: Topview MAGI-2 Fallback Poll ──────────────────────────────
    if (record.provider === 'topview' && record.requestId && !this.finalizing.has(jobId)) {
      try {
        const poll = await pollTopviewMagi2PredictionOnce(record.requestId);
        if (!poll.transient) {
          if (poll.chargedUsd !== null && poll.chargedUsd !== undefined) {
            record.usageCost = poll.chargedUsd;
          }
          if (poll.status === 'completed') {
            if (poll.videoUrl) {
              this.finalizing.add(jobId);
              try {
                await this._finalizeSuccess(record, poll.videoUrl);
              } finally {
                this.finalizing.delete(jobId);
              }
            } else {
              record.status = 'failed';
              record.error = 'Topview Magic 2 completed without returning a video URL.';
              record.updatedAt = Date.now();
              await this._refundIfNeeded(record, 'magi2_topview_empty_url');
              await this._syncRecordToRedis(record);
            }
          } else if (poll.status === 'failed' || poll.status === 'payment_required') {
            record.status = 'failed';
            record.error = poll.status === 'payment_required'
              ? `Topview Magic 2 balance insufficient (shortfall: ${poll.shortfallUsd || 'unknown'} USD).`
              : (poll.error || 'Topview Magic 2 generation failed.');
            record.updatedAt = Date.now();
            await this._refundIfNeeded(record, `magi2_topview_${poll.status}`);
            await this._syncRecordToRedis(record);
          } else {
            record.status = poll.status === 'created' ? 'queued' : 'in_progress';
            record.updatedAt = Date.now();
          }
        }
      } catch (err) {
        console.warn(`[MAGIC2] Transient Topview status poll warning for ${jobId}:`, err?.message || err);
      }

      return {
        ...record,
        queuePosition: 0,
        queueMode: this.isRedisActive ? 'request-driven-redis' : 'request-driven-memory',
      };
    }

    // ── Branch B: Tein AI Primary Poll (with auto-fallback to Topview on failure) ──
    const apiKey = getTeinApiKey(teinApiKeyOverride);
    if (record.requestId && apiKey && !this.finalizing.has(jobId)) {
      try {
        const statusUrl = `${TEIN_JOB_STATUS_BASE}/${encodeURIComponent(record.requestId)}`;
        const pollRes = await fetch(statusUrl, {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(TEIN_POLL_TIMEOUT_MS),
        });

        if (pollRes.ok) {
          record.providerNotFoundCount = 0;
          record.providerErrorCount = 0;
          const pollJson = await pollRes.json().catch(() => null);
          if (pollJson) {
            if (pollJson?.usage?.cost !== undefined) record.usageCost = pollJson.usage.cost;
            const st = String(pollJson.status || '').toLowerCase();
            const polledUrl =
              (Array.isArray(pollJson.data) && (pollJson.data[0]?.url || pollJson.data[0]?.video_url || (typeof pollJson.data[0] === 'string' ? pollJson.data[0] : null))) ||
              pollJson.data?.url ||
              pollJson.data?.video_url ||
              (Array.isArray(pollJson.output) && (pollJson.output[0]?.url || (typeof pollJson.output[0] === 'string' ? pollJson.output[0] : null))) ||
              pollJson.output?.url ||
              pollJson.output?.video_url ||
              pollJson.result?.url ||
              pollJson.result?.video_url ||
              pollJson.videoUrl ||
              pollJson.video_url ||
              pollJson.url ||
              null;

            if (polledUrl || st === 'completed' || st === 'succeeded' || st === 'done' || st === 'success' || st === 'finished') {
              if (polledUrl) {
                this.finalizing.add(jobId);
                try {
                  await this._finalizeSuccess(record, polledUrl);
                } finally {
                  this.finalizing.delete(jobId);
                }
              } else {
                record.status = 'failed';
                record.error = `Tein ${modelLabel} completed without returning a video URL.`;
                record.updatedAt = Date.now();
                await this._refundIfNeeded(record, 'magi2_empty_url');
                await this._syncRecordToRedis(record);
              }
            } else if (st === 'failed' || st === 'error' || st === 'canceled' || st === 'cancelled' || st === 'nsfw') {
              const rawFail =
                pollJson.error?.message ||
                pollJson.error ||
                pollJson.message ||
                (st === 'nsfw'
                  ? 'Blocked by safety filter (NSFW).'
                  : st === 'canceled' || st === 'cancelled'
                  ? 'Generation was canceled.'
                  : 'Magic 2 generation failed.');
              const failText = typeof rawFail === 'string' ? rawFail : JSON.stringify(rawFail);

              // Auto-fallback to Topview MAGI-2 on Tein provider/capacity failures (never override NSFW,
              // user cancel, or HappyWan Prime — Topview only stands in for Magic 2).
              const canFallbackToTopview =
                (st === 'failed' || st === 'error') &&
                !/nsfw|safety|prohibited|policy/i.test(failText) &&
                !record.topviewFallbackAttempted &&
                resolveTeinModel(record.model || record.payload?.model) === TEIN_MAGI2_MODEL &&
                isTopviewMagi2Configured();

              if (canFallbackToTopview) {
                record.topviewFallbackAttempted = true;
                try {
                  console.warn(`[MAGIC2] Tein job ${record.requestId} failed (${failText}); falling back to Topview MAGI-2...`);
                  const tvRes = await submitTopviewMagi2Prediction({ ...record.payload, aspect_ratio: record.aspectRatio || record.payload?.aspect_ratio }, {
                    idempotencyKey: `${record.jobId}-tv`,
                  });
                  record.provider = 'topview';
                  record.requestId = tvRes.taskId || record.requestId;
                  record.error = null;
                  record.updatedAt = Date.now();
                  if (tvRes.videoUrl) {
                    this.finalizing.add(jobId);
                    try {
                      await this._finalizeSuccess(record, tvRes.videoUrl);
                    } finally {
                      this.finalizing.delete(jobId);
                    }
                  } else {
                    record.status = 'in_progress';
                    await this._syncRecordToRedis(record);
                  }
                } catch (tvErr) {
                  console.warn(`[MAGIC2] Topview fallback also failed for ${jobId}:`, tvErr?.message || tvErr);
                  record.status = 'failed';
                  record.error = failText;
                  record.updatedAt = Date.now();
                  await this._refundIfNeeded(record, `magi2_${st}`);
                  await this._syncRecordToRedis(record);
                }
              } else {
                record.status = st === 'canceled' || st === 'cancelled' ? 'canceled' : 'failed';
                record.error = failText;
                record.updatedAt = Date.now();
                await this._refundIfNeeded(record, `magi2_${st}`);
                await this._syncRecordToRedis(record);
              }
            } else {
              record.status = st === 'queued' ? 'queued' : 'in_progress';
              record.updatedAt = Date.now();
            }
          }
        } else if (pollRes.status === 404) {
          // Tein no longer knows this job. Give it a few polls (deployments / eventual
          // consistency) before declaring the shot lost, then refund.
          record.providerNotFoundCount = (record.providerNotFoundCount || 0) + 1;
          record.updatedAt = Date.now();
          if (record.providerNotFoundCount >= TEIN_POLL_NOT_FOUND_LIMIT) {
            record.status = 'failed';
            record.error = `Tein ${modelLabel} no longer recognises this job (it expired before completing).`;
            await this._refundIfNeeded(record, 'magi2_provider_job_missing');
            await this._syncRecordToRedis(record);
          }
        } else if (pollRes.status === 401 || pollRes.status === 403) {
          // A rejected API key means nothing will ever complete — fail fast and refund.
          record.status = 'failed';
          record.error = `Tein ${modelLabel} rejected the server API key (HTTP ${pollRes.status}).`;
          record.updatedAt = Date.now();
          await this._refundIfNeeded(record, 'magi2_provider_auth_failed');
          await this._syncRecordToRedis(record);
        } else {
          // 5xx / 429 / maintenance: keep waiting, but release the shot if the provider
          // has been failing for a long stretch (client polls back off, so this is minutes).
          record.providerErrorCount = (record.providerErrorCount || 0) + 1;
          record.updatedAt = Date.now();
          if (record.providerErrorCount >= TEIN_POLL_ERROR_LIMIT) {
            record.status = 'failed';
            record.error = `Tein ${modelLabel} status API keeps failing (HTTP ${pollRes.status} on ${record.providerErrorCount} checks).`;
            await this._refundIfNeeded(record, 'magi2_provider_unreachable');
            await this._syncRecordToRedis(record);
          }
        }
      } catch (err) {
        console.warn(`[MAGIC2] Transient Tein status poll warning for ${jobId}:`, err?.message || err);
        // Only give up when the provider has been unreachable for a long stretch — a single
        // timeout or 5xx must never end a shot that is still rendering.
        record.providerErrorCount = (record.providerErrorCount || 0) + 1;
        if (record.providerErrorCount >= TEIN_POLL_ERROR_LIMIT) {
          record.status = 'failed';
          record.error = `Tein ${modelLabel} status API is unreachable (${record.providerErrorCount} failed checks): ${err?.message || err}`;
          record.updatedAt = Date.now();
          await this._refundIfNeeded(record, 'magi2_provider_unreachable');
          await this._syncRecordToRedis(record);
        }
      }
    }

    return {
      ...record,
      queuePosition: 0,
      queueMode: this.isRedisActive ? 'request-driven-redis' : 'request-driven-memory',
    };
  }

  async _finalizeSuccess(record, remoteVideoUrl) {
    let finalUrl = remoteVideoUrl;
    let savedOnServer = false;
    const modelLabel = teinModelLabel(resolveTeinModel(record.model || record.payload?.model));
    try {
      if (typeof this._deps.uploadVideoToSupabase === 'function') {
        const dlRes = await fetch(remoteVideoUrl, { signal: AbortSignal.timeout(VIDEO_DOWNLOAD_TIMEOUT_MS) });
        if (dlRes.ok) {
          const arrayBuf = await dlRes.arrayBuffer();
          const buf = Buffer.from(arrayBuf);
          const storedUrl = await this._deps.uploadVideoToSupabase(
            buf,
            record.userId || 'anon',
            record.aspectRatio || record.payload?.aspect_ratio || '16:9',
            'cinema',
            record.payload?.prompt || `${modelLabel} Video`,
            modelLabel,
            {
              projectId: record.projectId || 'default',
              project_id: record.projectId || 'default',
              jobId: record.jobId,
              requestId: record.requestId || null,
              duration: record.payload?.duration || 5,
              resolution: record.payload?.resolution || '720p',
            }
          );
          if (storedUrl && typeof storedUrl === 'string') {
            finalUrl = storedUrl;
            savedOnServer = true;
          }
        }
      }
    } catch (persistErr) {
      console.warn('[MAGIC2] Video storage persist fallback to provider URL:', persistErr?.message || persistErr);
    }

    record.status = 'completed';
    record.videoUrl = finalUrl;
    record.savedOnServer = savedOnServer;
    record.updatedAt = Date.now();
    await this._syncRecordToRedis(record);
  }

  async cancelJob(jobId) {
    const record = await this._loadRecord(jobId);
    if (!record) return { found: false };
    if (['completed', 'failed', 'canceled'].includes(record.status)) {
      return { found: true, status: record.status };
    }

    record.canceled = true;
    record.status = 'canceled';
    record.error = 'Canceled by user.';
    record.updatedAt = Date.now();

    await this._refundIfNeeded(record, 'magi2_canceled_by_user');
    await this._syncRecordToRedis(record);
    return { found: true, status: 'canceled' };
  }
}

export const magi2Queue = new Magi2JobQueue();
export default magi2Queue;
