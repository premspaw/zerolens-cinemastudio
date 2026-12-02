import { mountMobileDirector } from '../../mobileDirector.js';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import fetch from 'node-fetch';
import * as defaultStorageService from '../../../../services/storageService.js';
import { callGeminiModel } from '../../editsPipelineA.js';
import { redisGetJson, redisSetJson } from '../../../lib/redisConfig.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

// Durable async job store for long-running /api/transcribe-audio, /api/generate,
// /api/code, /api/audio-story, and /api/story-beat-reel requests.
// Prevents Cloudflare HTTP 524 (100s origin timeout) AND multi-instance Cloud Run
// 404s by mirroring job status to local disk + R2 when configured.
const EDITS_ASYNC_JOBS = new Map();
const EDITS_JOB_TTL_MS = 45 * 60 * 1000;
const EDITS_JOBS_DIR = path.join(process.cwd(), 'workspace', 'edits-jobs');
let activeJobStorage = null;

function isSafeJobId(jobId) {
  return typeof jobId === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(jobId);
}

function editsJobDiskPath(jobId) {
  return path.join(EDITS_JOBS_DIR, `${jobId}.json`);
}

function serializeEditsJob(job) {
  if (!job) return null;
  return {
    jobId: job.jobId,
    stage: job.stage,
    progressText: job.progressText || '',
    status: job.status,
    httpStatus: job.httpStatus,
    result: job.result,
    error: job.error,
    timings: job.timings && Object.keys(job.timings).length ? job.timings : undefined,
    costByModel: job.costByModel && Object.keys(job.costByModel).length ? job.costByModel : undefined,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

async function persistEditsJob(job, { awaitR2 = false } = {}) {
  if (!job || !isSafeJobId(job.jobId)) return;
  const serialized = serializeEditsJob(job);
  const raw = JSON.stringify(serialized);
  try {
    if (!fs.existsSync(EDITS_JOBS_DIR)) fs.mkdirSync(EDITS_JOBS_DIR, { recursive: true });
    fs.writeFileSync(editsJobDiskPath(job.jobId), raw, 'utf8');
  } catch (_) {}
  const redisPromise = redisSetJson(`zerolens:edits-job:${job.jobId}`, raw, 2700).catch(() => false);
  const st = activeJobStorage;
  let r2Promise = Promise.resolve();
  if (st && typeof st.writeToR2 === 'function' && raw.length < 25 * 1024 * 1024) {
    r2Promise = st.writeToR2(`edits-jobs/${job.jobId}.json`, raw, 'application/json').catch(() => {});
  }
  if (awaitR2) {
    await Promise.race([
      Promise.allSettled([redisPromise, r2Promise]),
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
  }
}

async function loadEditsJob(jobId) {
  if (!isSafeJobId(jobId)) return null;
  const inMem = EDITS_ASYNC_JOBS.get(jobId);
  if (inMem) return inMem;

  // 1. Fast multi-instance check via Redis / Upstash (<5ms)
  try {
    const fromRedis = await redisGetJson(`zerolens:edits-job:${jobId}`);
    if (fromRedis && fromRedis.jobId === jobId) {
      if (fromRedis.status !== 'running') {
        EDITS_ASYNC_JOBS.set(jobId, fromRedis);
      }
      return fromRedis;
    }
  } catch (_) {}

  // 2. Durable multi-instance source of truth: check R2, with local disk as cache/fallback.
  const st = activeJobStorage;
  if (st && typeof st.readFromR2 === 'function') {
    try {
      const raw = await Promise.race([
        st.readFromR2(`edits-jobs/${jobId}.json`),
        new Promise((resolve) => setTimeout(() => resolve(null), 5000)),
      ]);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.jobId === jobId) {
          if (parsed.status !== 'running') {
            EDITS_ASYNC_JOBS.set(jobId, parsed);
          }
          try {
            if (!fs.existsSync(EDITS_JOBS_DIR)) fs.mkdirSync(EDITS_JOBS_DIR, { recursive: true });
            fs.writeFileSync(editsJobDiskPath(jobId), raw, 'utf8');
          } catch (_) {}
          return parsed;
        }
      }
    } catch (_) {}
  }

  try {
    const diskFile = editsJobDiskPath(jobId);
    if (fs.existsSync(diskFile)) {
      const parsed = JSON.parse(fs.readFileSync(diskFile, 'utf8'));
      if (parsed && parsed.jobId === jobId) {
        if (parsed.status !== 'running') {
          EDITS_ASYNC_JOBS.set(jobId, parsed);
        }
        return parsed;
      }
    }
  } catch (_) {}

  return null;
}

function pruneExpiredEditsJobs() {
  const cutoff = Date.now() - EDITS_JOB_TTL_MS;
  for (const [id, job] of EDITS_ASYNC_JOBS.entries()) {
    if (job.status !== 'running' && job.updatedAt < cutoff) {
      EDITS_ASYNC_JOBS.delete(id);
      try { fs.rmSync(editsJobDiskPath(id), { force: true }); } catch (_) {}
    }
  }
}

function isAsyncJobRequest(req) {
  return (
    req.query?.async === '1' ||
    req.query?.async === 'true' ||
    req.headers?.['x-async-job'] === '1' ||
    req.body?.async === true
  );
}

function runAsyncEditsJob(req, res, stage, handler) {
  pruneExpiredEditsJobs();
  const jobId = crypto.randomUUID();
  const now = Date.now();
  const job = {
    jobId,
    stage,
    progressText: '',
    status: 'running',
    httpStatus: 200,
    result: null,
    error: null,
    timings: {},
    costByModel: {},
    createdAt: now,
    updatedAt: now,
    setProgress(nextStage, nextText) {
      if (nextStage) this.stage = nextStage;
      if (typeof nextText === 'string') this.progressText = nextText;
      this.updatedAt = Date.now();
      void persistEditsJob(this);
    },
    recordStage(stageName, durationMs, meta = {}) {
      if (!stageName) return;
      const ms = Math.max(0, Math.round(Number(durationMs) || 0));
      this.timings[stageName] = (this.timings[stageName] || 0) + ms;
      const modelKey = String(meta?.model || '').trim();
      if (modelKey) {
        const prev = this.costByModel[modelKey] || { calls: 0, ms: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };
        const pTok = Number(meta.promptTokens) || 0;
        const cTok = Number(meta.completionTokens) || 0;
        const tTok = Number(meta.totalTokens) || (pTok + cTok);
        this.costByModel[modelKey] = {
          calls: prev.calls + 1,
          ms: prev.ms + ms,
          promptTokens: prev.promptTokens + pTok,
          completionTokens: prev.completionTokens + cTok,
          totalTokens: prev.totalTokens + tTok,
        };
      }
      this.updatedAt = Date.now();
    },
  };
  EDITS_ASYNC_JOBS.set(jobId, job);
  void persistEditsJob(job);

  // Attach job handle to req so downstream handlers can publish live progress
  req.editsJob = job;

  // Periodic heartbeat while running so multi-instance readers & TTL checks see it's alive
  const heartbeat = setInterval(() => {
    if (job.status === 'running') {
      job.updatedAt = Date.now();
      void persistEditsJob(job);
    } else {
      clearInterval(heartbeat);
    }
  }, 15000);
  if (typeof heartbeat.unref === 'function') heartbeat.unref();

  // Capture handler's Express response without holding the HTTP socket open.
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
      clearInterval(heartbeat);
      this.headersSent = true;
      const totalMs = Date.now() - job.createdAt;
      job.timings.totalMs = totalMs;
      job.httpStatus = this.statusCode || 200;
      if (payload && typeof payload === 'object' && payload.data && typeof payload.data === 'object') {
        payload.data.timings = { ...(payload.data.timings || {}), ...job.timings };
        if (Object.keys(job.costByModel).length) {
          payload.data.costByModel = { ...(payload.data.costByModel || {}), ...job.costByModel };
        }
      }
      job.result = payload;
      job.status = job.httpStatus >= 400 || payload?.success === false ? 'failed' : 'completed';
      job.error = job.status === 'failed' ? payload?.error || `${stage} failed (HTTP ${job.httpStatus})` : null;
      job.updatedAt = Date.now();
      console.log(
        `[EDITS-JOB] ${stage} (${jobId.slice(0, 8)}) ${job.status} in ${(totalMs / 1000).toFixed(1)}s | timings=${JSON.stringify(job.timings)}${Object.keys(job.costByModel).length ? ` | models=${JSON.stringify(job.costByModel)}` : ''}`
      );
      void persistEditsJob(job, { awaitR2: true });
      return this;
    },
    send(payload) {
      return this.json(typeof payload === 'string' ? { success: false, error: payload } : payload);
    },
  };

  Promise.resolve()
    .then(() => handler(req, captureRes, job))
    .catch((err) => {
      if (settled) return;
      settled = true;
      clearInterval(heartbeat);
      job.timings.totalMs = Date.now() - job.createdAt;
      job.httpStatus = 500;
      job.status = 'failed';
      job.error = err?.message || `${stage} failed`;
      job.result = { success: false, error: job.error };
      job.updatedAt = Date.now();
      void persistEditsJob(job, { awaitR2: true });
    });

  return res.status(202).json({
    success: true,
    async: true,
    jobId,
    stage,
    status: 'running',
  });
}


export function createEditsContext(router, deps = {}) {
  const storage = deps.storageService || defaultStorageService;
  activeJobStorage = storage;
  const consumeCredits = deps.consumeCredits;

  const STORYBANK_DIR = path.join(process.cwd(), 'data', 'storybank');
  const PROJECTS_DIR = path.join(STORYBANK_DIR, 'projects');
  const PROJECTS_INDEX_FILE = path.join(PROJECTS_DIR, 'index.json');
  const SESSIONS_FILE = path.join(STORYBANK_DIR, 'whatsapp-sessions.json');
  const CREATOR_CONTEXT_FILE = path.join(STORYBANK_DIR, 'creator-context.json');
  const PERSONAL_MD_FILE = path.join(STORYBANK_DIR, 'personal.md');
  const USER_JSON_DIR = path.join(STORYBANK_DIR, 'users');
  const RUNS_ROOT = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs');

  // Ensure directories exist
  const ensureDirs = () => {
    if (!fs.existsSync(STORYBANK_DIR)) fs.mkdirSync(STORYBANK_DIR, { recursive: true });
    if (!fs.existsSync(PROJECTS_DIR)) fs.mkdirSync(PROJECTS_DIR, { recursive: true });
    if (!fs.existsSync(USER_JSON_DIR)) fs.mkdirSync(USER_JSON_DIR, { recursive: true });
    if (!fs.existsSync(RUNS_ROOT)) fs.mkdirSync(RUNS_ROOT, { recursive: true });
    if (!fs.existsSync(PROJECTS_INDEX_FILE)) {
      fs.writeFileSync(PROJECTS_INDEX_FILE, JSON.stringify({ projects: [] }, null, 2), 'utf8');
    }
  };
  ensureDirs();

  // ──────────────────────────────────────────────────────────────────────────
  // Per-user ZeroEdits reel & script library in R2 (same pattern as YourVoice:
  // one JSON file per user at users/<userId>/<storeName>.json with local disk
  // fallback so data survives refresh, server restarts, and device changes).
  // Strict multi-tenant isolation: shared placeholder IDs (anon, default-creator,
  // guest, etc.) are NEVER read or written as a shared library.
  // ──────────────────────────────────────────────────────────────────────────
  const SHARED_PLACEHOLDER_USER_IDS = new Set([
    '',
    'anon',
    'anonymous',
    'default',
    'default-creator',
    'default_creator',
    'guest',
    'public',
    'unknown',
    'null',
    'undefined',
  ]);
  const isSharedPlaceholderUserId = (raw) =>
    SHARED_PLACEHOLDER_USER_IDS.has(String(raw || '').trim().toLowerCase());
  const cleanReelsUserId = (raw) =>
    String(raw || 'anon').trim().replace(/[^\w-]+/g, '_') || 'anon';
  const reelsUserId = (req) => {
    const raw = req.headers['x-user-id'] || req.body?.userId || req.query?.userId || '';
    if (isSharedPlaceholderUserId(raw)) return null;
    return cleanReelsUserId(raw);
  };
  const resolveVerifiedReelsUserId = async (req) => {
    if (req.headers.authorization && typeof deps.requireAuth === 'function') {
      try {
        const user = await deps.requireAuth(req);
        if (user?.id && !isSharedPlaceholderUserId(user.id)) {
          return cleanReelsUserId(user.id);
        }
        return null;
      } catch (_) {
        // Never fall back to a spoofable query/header/shared ID when a Bearer token fails verification
        return null;
      }
    }
    return reelsUserId(req);
  };
  const isSafeProjectId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(id);
  const reelsDbPath = (userId) => `users/${userId}/zeroedits-reels.json`;
  const scriptsDbPath = (userId) => `users/${userId}/zeroedits-scripts.json`;
  const r2JsonReady = () =>
    storage && typeof storage.readFromR2 === 'function' && typeof storage.writeToR2 === 'function';

  const userDiskFile = (userId, storeName) =>
    path.join(USER_JSON_DIR, `${cleanReelsUserId(userId)}__${storeName}.json`);

  const readUserJson = async (userId, storeName, fallbackValue, legacyFilePath = null) => {
    const uid = cleanReelsUserId(userId);
    const r2Key = `users/${uid}/${storeName}.json`;
    const diskPath = userDiskFile(uid, storeName);
    if (r2JsonReady()) {
      try {
        const raw = await storage.readFromR2(r2Key);
        if (raw) {
          const parsed = JSON.parse(raw);
          try {
            ensureDirs();
            fs.writeFileSync(diskPath, JSON.stringify(parsed, null, 2), 'utf8');
          } catch (_) {}
          return parsed;
        }
      } catch (_) {}
    }
    try {
      if (fs.existsSync(diskPath)) {
        return JSON.parse(fs.readFileSync(diskPath, 'utf8'));
      }
      if (legacyFilePath && fs.existsSync(legacyFilePath)) {
        return JSON.parse(fs.readFileSync(legacyFilePath, 'utf8'));
      }
    } catch (_) {}
    return fallbackValue;
  };

  const writeUserJson = async (userId, storeName, data, legacyFilePath = null) => {
    const uid = cleanReelsUserId(userId);
    const r2Key = `users/${uid}/${storeName}.json`;
    const diskPath = userDiskFile(uid, storeName);
    const payload = JSON.stringify(data, null, 2);
    try {
      ensureDirs();
      fs.writeFileSync(diskPath, payload, 'utf8');
      if (legacyFilePath) {
        fs.writeFileSync(legacyFilePath, payload, 'utf8');
      }
    } catch (_) {}
    if (r2JsonReady()) {
      try {
        await storage.writeToR2(r2Key, JSON.stringify(data), 'application/json');
      } catch (err) {
        console.warn(`[EDITS-API] R2 write failed for ${r2Key}:`, err?.message || err);
      }
    }
    return data;
  };

  const sanitizeAndFilterReels = (list) => {
    if (!Array.isArray(list)) return { cleaned: [], changed: false };
    let changed = false;
    const cleaned = [];
    for (const r of list) {
      if (!r || typeof r !== 'object') {
        changed = true;
        continue;
      }
      if (
        typeof r?.audioStory?.finalVideoUrl === 'string' &&
        !r.audioStory.finalVideoUrl.startsWith('https://') &&
        /\/api\/audio-story\/media\/story-2026-11-15/i.test(r.audioStory.finalVideoUrl)
      ) {
        changed = true;
        continue;
      }
      const isPipelineB = r.pipeline === 'pipeline-b' || Boolean(r.pipelineBRunId);
      if (isPipelineB) {
        const runId =
          r.pipelineBRunId ||
          r.editPlan?.runId ||
          (typeof r.videoUrl === 'string' ? r.videoUrl.match(/run-b-[^/?#&]+/)?.[0] : '') ||
          '';
        const rawVideoUrl = r.videoUrl || r.editPlan?.cleanVideoUrl || '';
        const hasHttpsVideo = typeof rawVideoUrl === 'string' && /^https?:\/\//i.test(rawVideoUrl);
        const runFolder = runId ? path.join(RUNS_ROOT, String(runId)) : '';
        const localCleanExists =
          Boolean(runFolder) &&
          (fs.existsSync(path.join(runFolder, 'clean_video.mp4')) ||
            fs.existsSync(path.join(runFolder, 'clean.mp4')));
        const isLegacyDeadRun = /^run-b-2026-11-(?:15|16T0[0-8])/i.test(String(runId));
        const isActivelyRunning =
          r.generationStatus === 'rendering' || r.generationStatus === 'storyboarding';
        if (!hasHttpsVideo && !localCleanExists && (isLegacyDeadRun || !isActivelyRunning)) {
          changed = true;
          continue;
        }
        const sfxUrl = r.soundEffectsTrack?.url || r.editPlan?.soundEffectsUrl || '';
        const hasHttpsSfx = typeof sfxUrl === 'string' && /^https?:\/\//i.test(sfxUrl);
        const localSfxExists = Boolean(runFolder) && fs.existsSync(path.join(runFolder, 'sfx.wav'));
        let nextReel = r;
        if (!hasHttpsVideo && typeof r.editPlan?.cleanVideoUrl === 'string' && /^https?:\/\//i.test(r.editPlan.cleanVideoUrl)) {
          nextReel = { ...nextReel, videoUrl: r.editPlan.cleanVideoUrl };
          changed = true;
        }
        if (sfxUrl && !hasHttpsSfx && !localSfxExists) {
          nextReel = { ...nextReel, soundEffectsTrack: undefined };
          if (nextReel.editPlan && typeof nextReel.editPlan === 'object') {
            const { soundEffectsUrl: _s, soundEffectsTrack: _t, ...restPlan } = nextReel.editPlan;
            nextReel.editPlan = restPlan;
          }
          changed = true;
        }
        cleaned.push(nextReel);
        continue;
      }
      cleaned.push(r);
    }
    return { cleaned, changed };
  };

  const readUserReels = async (userId) => {
    if (!userId || isSharedPlaceholderUserId(userId)) return [];
    const uid = cleanReelsUserId(userId);
    const parsed = await readUserJson(uid, 'zeroedits-reels', []);
    const rawList = Array.isArray(parsed) ? parsed : [];
    const ownedOnly = rawList.filter((r) => !r?.ownerUserId || cleanReelsUserId(r.ownerUserId) === uid);
    const { cleaned, changed } = sanitizeAndFilterReels(ownedOnly);
    if (changed || ownedOnly.length !== rawList.length) {
      writeUserJson(uid, 'zeroedits-reels', cleaned).catch(() => {});
    }
    return cleaned;
  };

  const DEFAULT_META_API_KEY = process.env.DEFAULT_META_API_KEY || '';
  const META_MODELS = {
    wonder: process.env.META_WONDER_MODEL_ID || 'muse-wonder-1.0',
    spark: process.env.META_SPARK_MODEL_ID || 'muse-spark-1.3',
    sparkContributor: process.env.META_SPARK_FALLBACK_MODEL_ID || 'muse-spark-1.3-contributor',
    spark12: 'muse-spark-1.2',
    spark12Contributor: 'muse-spark-1.2-contributor',
    spark11: 'muse-spark-1.1',
    image: process.env.META_IMAGE_MODEL_ID || 'muse-image-1.0',
    sam: process.env.META_SAM_MODEL_ID || 'sam-3.1',
    voice: process.env.META_VOICE_MODEL_ID || 'muse-voice-transcribe-1.0',
  };

  const getMetaBaseUrl = () =>
    (process.env.META_BASE_URL || process.env.MODEL_API_BASE_URL || 'https://api.meta.ai/v1')
      .trim()
      .replace(/\/+$/, '');

  const getModelApiKey = () => {
    return (
      process.env.MODEL_API_KEY ||
      process.env.META_API_KEY ||
      process.env.MUSE_API_KEY ||
      DEFAULT_META_API_KEY
    ).trim();
  };

  const callMetaChat = async ({
    model = META_MODELS.wonder,
    models = null,
    systemPrompt = '',
    userPrompt = '',
    maxTokens = 4096,
    reasoningEffort = 'low',
    timeoutMs = 45000,
    returnMeta = false,
  }) => {
    const apiKey = getModelApiKey();
    const baseUrl = getMetaBaseUrl();
    const candidateModels = Array.isArray(models) && models.length > 0 ? models : [model];
    let lastErr = null;

    for (const activeModel of candidateModels) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const messages = [];
        if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
        messages.push({ role: 'user', content: userPrompt });

        const resp = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: activeModel,
            reasoning_effort: reasoningEffort,
            messages,
            max_tokens: maxTokens,
          }),
          signal: controller.signal,
        });

        if (!resp.ok) {
          const errText = await resp.text().catch(() => '');
          throw new Error(`Meta API (${activeModel}) HTTP ${resp.status}: ${errText.slice(0, 200)}`);
        }
        const data = await resp.json();
        const choice = data?.choices?.[0];
        const content = String(choice?.message?.content || '').trim();
        if (!content) {
          throw new Error(
            `Meta API (${activeModel}) returned empty content (finish_reason: ${choice?.finish_reason || 'unknown'})`
          );
        }
        if (returnMeta) {
          return {
            content,
            modelUsed: data?.model || activeModel,
            finishReason: choice?.finish_reason || 'stop',
            usage: data?.usage || null,
          };
        }
        return content;
      } catch (err) {
        lastErr = err;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr || new Error('Meta API request failed');
  };

  const parseJsonFromText = (rawText) => {
    if (!rawText) return null;
    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```\s*$/i, '')
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch (_) {
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        try {
          return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
        } catch (_) {}
      }
      return null;
    }
  };

  const memorySessions = new Map();
  try {
    if (fs.existsSync(SESSIONS_FILE)) {
      const preloaded = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
      if (preloaded && typeof preloaded === 'object') {
        for (const [sid, val] of Object.entries(preloaded)) memorySessions.set(sid, val);
      }
    }
  } catch (e) {
    console.warn('[script-session] Failed to preload sessions file:', e.message);
  }

  let sessionWriteTimer = null;
  let sessionWriteInFlight = Promise.resolve();
  const scheduleSessionsFlush = () => {
    if (sessionWriteTimer) clearTimeout(sessionWriteTimer);
    sessionWriteTimer = setTimeout(() => {
      sessionWriteTimer = null;
      const snapshot = JSON.stringify(Object.fromEntries(memorySessions));
      sessionWriteInFlight = sessionWriteInFlight
        .then(() => fs.promises.writeFile(SESSIONS_FILE, snapshot, 'utf8'))
        .catch((err) => {
          console.warn('[script-session] Async persist failed:', err.message);
        });
    }, 150);
  };

  const getSession = id => memorySessions.get(id);
  const mobileDirectorProject = deps.VERTEX_PROJECT_ID || process.env.VERTEX_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || process.env.GOOGLE_PROJECT_ID;
  const mobileDirectorKeyFile = typeof deps.VERTEX_KEY === 'string' ? deps.VERTEX_KEY : undefined;
  deps.mobileDirectorCtx = {
    getSession,
    project: mobileDirectorProject,
    keyFile: mobileDirectorKeyFile,
  };
  const sendTake = mountMobileDirector(router, {
    root: STORYBANK_DIR, getSession, storage,
    project: mobileDirectorProject,
    location: process.env.MOBILE_DIRECTOR_LIVE_REGION || deps.VERTEX_REGION || (deps.VERTEX_LOCATION && deps.VERTEX_LOCATION !== 'global' ? deps.VERTEX_LOCATION : '') || 'us-central1',
    keyFile: mobileDirectorKeyFile,
    updateSession(id, changes) {
      const session = { ...getSession(id), ...changes, updatedAt: new Date().toISOString() };
      memorySessions.set(id, session);
      scheduleSessionsFlush();
    },
    analyze: options => callGeminiModel({ deps, ...options }),
  });

  return {
    deps, storage, consumeCredits, upload, EDITS_ASYNC_JOBS, isAsyncJobRequest, runAsyncEditsJob, loadEditsJob,
    STORYBANK_DIR, PROJECTS_DIR, PROJECTS_INDEX_FILE, SESSIONS_FILE, CREATOR_CONTEXT_FILE, PERSONAL_MD_FILE, USER_JSON_DIR, RUNS_ROOT,
    ensureDirs, isSharedPlaceholderUserId, cleanReelsUserId, reelsUserId, resolveVerifiedReelsUserId, isSafeProjectId, reelsDbPath, scriptsDbPath,
    r2JsonReady, userDiskFile, readUserJson, writeUserJson, sanitizeAndFilterReels, readUserReels,
    DEFAULT_META_API_KEY, META_MODELS, getMetaBaseUrl, getModelApiKey, callMetaChat, parseJsonFromText,
    memorySessions, scheduleSessionsFlush, getSession, sendTake,
  };
}
