import { mountMobileDirector } from './mobileDirector.js';
import express from 'express';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { spawn } from 'child_process';
import multer from 'multer';
import fetch from 'node-fetch';
import * as defaultStorageService from '../../services/storageService.js';
import {
  handleAiDecide,
  handleGenerateStoryboard,
  handleGenerateSparkCode,
  handleGetCodeProviders,
  handleCompareSparkCode,
  handleAudioStory,
  handleAudioStoryMedia,
  handleProceduralStory,
  handleProceduralStoryMedia,
  handleVoiceover,
  handleTranscribeAudio,
  generateSceneImageNanoBanana,
  callGeminiModel,
  logGenerationLog,
  renderClayReelToMp4,
  buildClayReelHtml,
  getActiveBrain,
  setActiveBrain,
  AVAILABLE_BRAINS,
} from './editsPipelineA.js';
import { spliceSparkCodeBeats } from './edits/spark/spliceBeats.js';
import { sfxRequestKey, renderOnce, planSceneSoundCues } from './edits/shared/sfxDirector.js';
import { callUnifiedDirectorLLM } from './edits/shared/llm.js';
import { buildPipelineATemplateCode } from './edits/spark/templateFallback.js';
import {
  scanAllZAnimatorSkills,
  loadZAnimatorMemory,
  trainZAnimatorMemory,
} from './zAnimatorBrain.js';
import { EDITS_PIPELINES, getEditsPipeline } from './edits/pipelineRegistry.js';
import createPipelineBRouter from '../pipeline-b/pipelineBRouter.js';
import {
  HYDROGEN_MODEL,
  invokeHydrogenSceneCoder,
  generateTier2ComponentCode,
  buildStandaloneSceneOverlayTsx,
  computePostZoomSafeBox,
  extractSpeakerReferenceFrame,
} from '../pipeline-b/media/motionDirector.js';
import { editsRenderQueue } from '../lib/editsQueue.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

// In-memory async job store for long-running /api/generate and /api/code requests.
// Prevents Cloudflare HTTP 524 (100s origin timeout) on domain-level requests.
const EDITS_ASYNC_JOBS = new Map();
const EDITS_JOB_TTL_MS = 15 * 60 * 1000;

function pruneExpiredEditsJobs() {
  const cutoff = Date.now() - EDITS_JOB_TTL_MS;
  for (const [id, job] of EDITS_ASYNC_JOBS.entries()) {
    if (job.status !== 'running' && job.updatedAt < cutoff) {
      EDITS_ASYNC_JOBS.delete(id);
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
    status: 'running',
    httpStatus: 200,
    result: null,
    error: null,
    createdAt: now,
    updatedAt: now,
  };
  EDITS_ASYNC_JOBS.set(jobId, job);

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
    .then(() => handler(req, captureRes, job))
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

export default function createEditsRouter(deps = {}) {
  const router = express.Router();
  const storage = deps.storageService || defaultStorageService;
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
  // ──────────────────────────────────────────────────────────────────────────
  const cleanReelsUserId = (raw) =>
    String(raw || 'anon').trim().replace(/[^\w-]+/g, '_') || 'anon';
  const reelsUserId = (req) =>
    cleanReelsUserId(req.headers['x-user-id'] || req.body?.userId || req.query?.userId || 'anon');
  const resolveVerifiedReelsUserId = async (req) => {
    if (req.headers.authorization && typeof deps.requireAuth === 'function') {
      try {
        const user = await deps.requireAuth(req);
        if (user?.id) return cleanReelsUserId(user.id);
      } catch (_) {}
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
    const parsed = await readUserJson(userId, 'zeroedits-reels', []);
    const rawList = Array.isArray(parsed) ? parsed : [];
    const { cleaned, changed } = sanitizeAndFilterReels(rawList);
    if (changed) {
      writeUserJson(userId, 'zeroedits-reels', cleaned).catch(() => {});
    }
    return cleaned;
  };

  router.get('/zeroedits/reels', async (req, res) => {
    const userId = await resolveVerifiedReelsUserId(req);
    const reels = await readUserReels(userId);
    return res.json({ success: true, data: reels, userId, storage: r2JsonReady() ? 'r2+disk' : 'disk' });
  });

  const persistAudioDataUri = async (rawUrl, userId) => {
    const val = typeof rawUrl === 'string' ? rawUrl.trim() : '';
    if (!val || !val.startsWith('data:')) return val;
    const match = val.match(/^data:([^;]+);base64,(.+)$/i);
    if (!match) return val;
    const mime = match[1] || 'audio/wav';
    const ext = mime.includes('mpeg') || mime.includes('mp3') ? 'mp3' : mime.includes('ogg') ? 'ogg' : mime.includes('webm') ? 'webm' : 'wav';
    const buf = Buffer.from(match[2], 'base64');
    if (!buf.length) return '';
    const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 20);
    if (storage && typeof storage.uploadToGCS === 'function') {
      try {
        const key = `users/${userId}/zeroedits/audio/${hash}.${ext}`;
        const cdnUrl = await storage.uploadToGCS(buf, key, mime);
        if (cdnUrl) return cdnUrl;
      } catch (err) {
        console.warn('[EDITS-API] R2 audio upload failed, falling back to local public:', err?.message);
      }
    }
    try {
      const localDir = path.join(process.cwd(), 'public', 'audio', 'voiceovers');
      if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });
      const fileName = `${hash}.${ext}`;
      const localPath = path.join(localDir, fileName);
      if (!fs.existsSync(localPath)) fs.writeFileSync(localPath, buf);
      return `/audio/voiceovers/${fileName}`;
    } catch (_) {
      return val;
    }
  };

  router.put('/zeroedits/reels', async (req, res) => {
    try {
      const userId = await resolveVerifiedReelsUserId(req);
      if (!Array.isArray(req.body?.reels)) {
        return res.status(400).json({ success: false, error: 'reels array is required' });
      }
      const rawIncoming = req.body.reels.filter((r) => r && r.id);
      const incoming = await Promise.all(
        rawIncoming.map(async (r) => {
          const next = { ...r };
          if (Array.isArray(next.voiceTracks)) {
            next.voiceTracks = await Promise.all(
              next.voiceTracks.map(async (vt) =>
                vt && typeof vt.url === 'string' && vt.url.startsWith('data:')
                  ? { ...vt, url: await persistAudioDataUri(vt.url, userId) }
                  : vt
              )
            );
          }
          if (next.soundEffectsTrack && typeof next.soundEffectsTrack.url === 'string' && next.soundEffectsTrack.url.startsWith('data:')) {
            next.soundEffectsTrack = {
              ...next.soundEffectsTrack,
              url: await persistAudioDataUri(next.soundEffectsTrack.url, userId),
            };
          }
          return next;
        })
      );
      const existing = await readUserReels(userId);
      const mergedMap = new Map();
      for (const r of existing) {
        if (r?.id) mergedMap.set(r.id, r);
      }
      for (const r of incoming) {
        const prev = mergedMap.get(r.id);
        const mergedVoiceTracks = Array.isArray(r.voiceTracks) && r.voiceTracks.length > 0
          ? r.voiceTracks.map((vt, idx) => {
              if (vt && !vt.url && Array.isArray(prev?.voiceTracks) && prev.voiceTracks[idx]?.url) {
                return { ...vt, url: prev.voiceTracks[idx].url };
              }
              return vt;
            })
          : prev?.voiceTracks;
        const mergedSfx =
          r.soundEffectsTrack?.url
            ? r.soundEffectsTrack
            : prev?.soundEffectsTrack?.url
            ? prev.soundEffectsTrack
            : r.soundEffectsTrack;
        mergedMap.set(
          r.id,
          prev
            ? {
                ...prev,
                ...r,
                sparkCode: r.sparkCode || prev.sparkCode || '',
                storyboard: r.storyboard || prev.storyboard,
                beats:
                  Array.isArray(r.beats) && r.beats.length > 0
                    ? r.beats
                    : prev.beats,
                voiceTracks: mergedVoiceTracks,
                soundEffectsTrack: mergedSfx,
                videoUrl: r.videoUrl || prev.videoUrl,
                finalDownloadUrl: r.finalDownloadUrl || prev.finalDownloadUrl,
              }
            : r
        );
      }
      const reels = sanitizeAndFilterReels(Array.from(mergedMap.values())).cleaned.slice(-100);
      await writeUserJson(userId, 'zeroedits-reels', reels);
      console.log(`[EDITS-API] 💾 Saved ${reels.length} reels (disk${r2JsonReady() ? '+R2' : ''}) for user ${userId}`);
      return res.json({ success: true, userId, count: reels.length, path: reelsDbPath(userId), reels });
    } catch (err) {
      console.error('[EDITS-API] PUT /zeroedits/reels failed:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/zeroedits/reels/delete', async (req, res) => {
    try {
      const userId = await resolveVerifiedReelsUserId(req);
      const id = req.body?.id;
      if (!id) return res.status(400).json({ success: false, error: 'id is required' });
      const reels = (await readUserReels(userId)).filter((r) => r?.id !== id);
      await writeUserJson(userId, 'zeroedits-reels', reels);
      return res.json({ success: true, userId, count: reels.length });
    } catch (err) {
      console.error('[EDITS-API] POST /zeroedits/reels/delete failed:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Per-user ZeroEdits Script Room workspace in R2 + Disk
  // Persists drafts, savedScripts (with episode recall), taggedScriptIds,
  // lockedDrafts, and active Film Writer / Z Agent settings per user.
  // ──────────────────────────────────────────────────────────────────────────
  const emptyScriptWorkspace = () => ({
    drafts: {},
    standaloneDraft: null,
    standaloneStory: '',
    lockedDrafts: {},
    savedScripts: [],
    taggedScriptIds: [],
    settings: {
      agentTemplate: 'creator-voice',
      skill: 'film-storyteller',
      filmFormat: 'film',
      filmDelivery: 'standalone',
      filmDeliverable: 'full_script',
      filmLanguage: 'English',
      filmGenre: 'Drama',
      scriptLength: 45,
      episodeNumber: 1,
      totalPlannedEpisodes: 6,
      seriesTitle: '',
      seriesEngine: '',
      activeSeriesId: null,
    },
    updatedAt: null,
  });

  router.get('/zeroedits/scripts', async (req, res) => {
    try {
      const userId = await resolveVerifiedReelsUserId(req);
      const raw = await readUserJson(userId, 'zeroedits-scripts', emptyScriptWorkspace());
      const workspace = {
        ...emptyScriptWorkspace(),
        ...(raw && typeof raw === 'object' ? raw : {}),
        settings: {
          ...emptyScriptWorkspace().settings,
          ...(raw?.settings && typeof raw.settings === 'object' ? raw.settings : {}),
        },
        savedScripts: Array.isArray(raw?.savedScripts) ? raw.savedScripts : [],
        taggedScriptIds: Array.isArray(raw?.taggedScriptIds) ? raw.taggedScriptIds : [],
      };
      return res.json({
        success: true,
        userId,
        data: workspace,
        storage: r2JsonReady() ? 'r2+disk' : 'disk',
      });
    } catch (err) {
      console.error('[EDITS-API] GET /zeroedits/scripts failed:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.put('/zeroedits/scripts', async (req, res) => {
    try {
      const userId = await resolveVerifiedReelsUserId(req);
      const body = req.body?.workspace || req.body || {};
      const current = await readUserJson(userId, 'zeroedits-scripts', emptyScriptWorkspace());
      const next = {
        ...emptyScriptWorkspace(),
        ...(current && typeof current === 'object' ? current : {}),
        drafts: body.drafts && typeof body.drafts === 'object' ? body.drafts : (current?.drafts || {}),
        standaloneDraft: body.standaloneDraft !== undefined ? body.standaloneDraft : (current?.standaloneDraft || null),
        standaloneStory: typeof body.standaloneStory === 'string' ? body.standaloneStory : (current?.standaloneStory || ''),
        lockedDrafts: body.lockedDrafts && typeof body.lockedDrafts === 'object' ? body.lockedDrafts : (current?.lockedDrafts || {}),
        savedScripts: Array.isArray(body.savedScripts)
          ? body.savedScripts.slice(0, 120)
          : (Array.isArray(current?.savedScripts) ? current.savedScripts : []),
        taggedScriptIds: Array.isArray(body.taggedScriptIds)
          ? body.taggedScriptIds.slice(0, 30)
          : (Array.isArray(current?.taggedScriptIds) ? current.taggedScriptIds : []),
        settings: {
          ...emptyScriptWorkspace().settings,
          ...(current?.settings || {}),
          ...(body.settings && typeof body.settings === 'object' ? body.settings : {}),
        },
        updatedAt: new Date().toISOString(),
      };
      await writeUserJson(userId, 'zeroedits-scripts', next);
      return res.json({
        success: true,
        userId,
        savedCount: next.savedScripts.length,
        path: scriptsDbPath(userId),
        updatedAt: next.updatedAt,
      });
    } catch (err) {
      console.error('[EDITS-API] PUT /zeroedits/scripts failed:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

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

  router.get('/meta/models', async (req, res) => {
    try {
      const apiKey = getModelApiKey();
      const baseUrl = getMetaBaseUrl();
      const r = await fetch(`${baseUrl}/models`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const remote = r.ok ? await r.json() : null;
      return res.json({
        success: true,
        baseUrl,
        configuredModels: META_MODELS,
        remoteModels: remote?.data || Object.values(META_MODELS).map((id) => ({ id, owned_by: 'meta' })),
      });
    } catch (err) {
      return res.json({
        success: true,
        baseUrl: getMetaBaseUrl(),
        configuredModels: META_MODELS,
        remoteModels: Object.values(META_MODELS).map((id) => ({ id, owned_by: 'meta' })),
      });
    }
  });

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

  // ──────────────────────────────────────────────────────────────────────────
  // 1. Studio Projects CRUD (/api/studio/project)
  // ──────────────────────────────────────────────────────────────────────────
  router.get('/studio/project', (req, res) => {
    try {
      ensureDirs();
      const { id } = req.query;
      if (id !== undefined) {
        if (!isSafeProjectId(id)) {
          return res.status(400).json({ success: false, error: 'Invalid project id' });
        }
        const file = path.join(PROJECTS_DIR, `${id}.json`);
        if (!fs.existsSync(file)) {
          return res.status(404).json({ success: false, error: 'Project not found' });
        }
        const project = JSON.parse(fs.readFileSync(file, 'utf8'));
        return res.json({ success: true, project });
      }

      if (!fs.existsSync(PROJECTS_INDEX_FILE)) {
        return res.json({ success: true, projects: [] });
      }

      const indexData = JSON.parse(fs.readFileSync(PROJECTS_INDEX_FILE, 'utf8'));
      const projects = [];
      for (const item of indexData.projects || []) {
        const file = path.join(PROJECTS_DIR, `${item.id}.json`);
        if (fs.existsSync(file)) {
          try {
            projects.push(JSON.parse(fs.readFileSync(file, 'utf8')));
          } catch {
            projects.push(item);
          }
        } else {
          projects.push(item);
        }
      }
      projects.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
      return res.json({ success: true, projects });
    } catch (err) {
      console.error('[EDITS-API] Failed to get projects:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/studio/project', (req, res) => {
    try {
      ensureDirs();
      const body = req.body || {};
      if (!body.title || !body.formatType) {
        return res.status(400).json({ success: false, error: 'Missing title or formatType' });
      }

      if (body.id !== undefined && !isSafeProjectId(body.id)) {
        return res.status(400).json({ success: false, error: 'Invalid project id' });
      }
      const id = body.id || `proj-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const now = new Date().toISOString();

      const fullProject = {
        id,
        title: body.title,
        formatType: body.formatType,
        description: body.description || '',
        storyPrompt: body.storyPrompt || '',
        goal: body.goal || 'personal-brand',
        lockedMemory: {
          isToneLocked: Boolean(body.lockedMemory?.isToneLocked),
          tonality: body.lockedMemory?.tonality || 'punchy',
          toneBible: body.lockedMemory?.toneBible || '',
          isVoiceLocked: Boolean(body.lockedMemory?.isVoiceLocked),
          voice: body.lockedMemory?.voice || 'EN-IN',
          voiceSpeed: body.lockedMemory?.voiceSpeed ?? 1.0,
          voicePitch: body.lockedMemory?.voicePitch ?? 1.0,
          isTemplateLocked: Boolean(body.lockedMemory?.isTemplateLocked),
          template: body.lockedMemory?.template || 'cutout',
          templateStyleName: body.lockedMemory?.templateStyleName || '',
          visualRules: body.lockedMemory?.visualRules || '',
          aspectRatio: body.lockedMemory?.aspectRatio || '9:16',
        },
        seriesMeta: body.seriesMeta || undefined,
        databaseFileName: `${id}.md`,
        activityLog: [
          ...(Array.isArray(body.activityLog) ? body.activityLog : []),
          { timestamp: now, action: 'PROJECT_SAVED', details: `Saved project "${body.title}"` }
        ],
        createdAt: body.createdAt || now,
        updatedAt: now,
      };

      // Write project JSON & MD
      fs.writeFileSync(path.join(PROJECTS_DIR, `${id}.json`), JSON.stringify(fullProject, null, 2), 'utf8');

      // Update index
      let index = { projects: [] };
      if (fs.existsSync(PROJECTS_INDEX_FILE)) {
        try {
          index = JSON.parse(fs.readFileSync(PROJECTS_INDEX_FILE, 'utf8'));
        } catch (_) {}
      }
      index.projects = (index.projects || []).filter(p => p.id !== id);
      index.projects.unshift({
        id,
        title: fullProject.title,
        formatType: fullProject.formatType,
        updatedAt: now,
      });
      fs.writeFileSync(PROJECTS_INDEX_FILE, JSON.stringify(index, null, 2), 'utf8');

      return res.json({ success: true, project: fullProject });
    } catch (err) {
      console.error('[EDITS-API] Failed to save project:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.delete('/studio/project', (req, res) => {
    try {
      const { id } = req.query;
      if (!isSafeProjectId(id)) {
        return res.status(400).json({ success: false, error: 'Invalid project id' });
      }
      const file = path.join(PROJECTS_DIR, `${id}.json`);
      if (fs.existsSync(file)) fs.unlinkSync(file);
      const mdFile = path.join(PROJECTS_DIR, `${id}.md`);
      if (fs.existsSync(mdFile)) fs.unlinkSync(mdFile);

      if (fs.existsSync(PROJECTS_INDEX_FILE)) {
        try {
          const index = JSON.parse(fs.readFileSync(PROJECTS_INDEX_FILE, 'utf8'));
          index.projects = (index.projects || []).filter(p => p.id !== id);
          fs.writeFileSync(PROJECTS_INDEX_FILE, JSON.stringify(index, null, 2), 'utf8');
        } catch (_) {}
      }
      return res.json({ success: true });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 2. Script Sessions (/api/script-session)
  // ──────────────────────────────────────────────────────────────────────────
  const memorySessions = new Map();
  try {
    if (fs.existsSync(SESSIONS_FILE)) {
      const initial = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
      if (initial && typeof initial === 'object') {
        for (const [sid, val] of Object.entries(initial)) {
          memorySessions.set(sid, val);
        }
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
  router.get('/script-session', (req, res) => {
    const id = req.query.session || req.query.sessionId;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,160}$/.test(id)) return res.status(400).json({ error: 'Session required' });
    const session = getSession(id);
    if (!session) return res.status(404).json({ error: 'Recording session not found' });
    if (session.expiresAt && Date.now() > session.expiresAt && !session.hasVideo) {
      return res.status(410).json({ error: 'This phone link expired. Open a fresh phone link from Script Room.' });
    }
    res.set('Cache-Control', 'no-store');
    if (req.query.media === '1') return sendTake(session, res);
    const { mediaKey, creatorId, phoneUpload, takeNonce, ...visible } = session;
    return res.json({ success: true, session: visible });
  });

  router.post('/script-session', async (req, res) => {
    try {
      const { sessionId, title, beats, activeBeatIndex, status } = req.body || {};
      const sid = sessionId || 'prem-live-session';
      if (typeof sid !== 'string' || !/^[a-zA-Z0-9_-]{1,160}$/.test(sid) || Object.hasOwn(Object.prototype, sid)) return res.sendStatus(400);
      const creator = req.headers.authorization && typeof deps.requireAuth === 'function' ? await deps.requireAuth(req) : null;
      const previous = getSession(sid);
      if (previous?.creatorId && previous.creatorId !== creator?.id) return res.sendStatus(403);
      const sessionData = {
        ...previous,
        creatorId: previous?.creatorId || creator?.id || null,
        expiresAt: previous?.expiresAt || Date.now() + 24 * 3600000,
        cloudExpiresAt: previous?.cloudExpiresAt || Date.now() + 3600000,
        sessionId: sid,
        title: title || 'Live Reel Session',
        beats: beats || [],
        activeBeatIndex: activeBeatIndex || 0,
        status: previous?.hasVideo ? 'completed' : status || previous?.status || 'ready',
        updatedAt: new Date().toISOString(),
      };
      memorySessions.set(sid, sessionData);
      scheduleSessionsFlush();

      const { mediaKey, creatorId, phoneUpload, takeNonce, ...visible } = sessionData;
      return res.json({ success: true, session: visible });
    } catch (err) {
      return res.status(err?.status || 500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 3a. Script Agent Training (/api/script-training/*) — Per-User in R2 + Disk
  // The creator's own scripts, knowledge docs, edit-lessons, and active skills
  // (including `film-storyteller`). Persisted per user at users/<userId>/script-training.json.
  // ──────────────────────────────────────────────────────────────────────────
  const TRAINING_FILE = path.join(STORYBANK_DIR, 'script-training.json');
  const emptyTraining = () => ({
    examples: [],
    docs: [],
    lessons: [],
    profile: null,
    activeTemplate: 'creator-voice',
    activeSkills: ['film-storyteller', 'creator-voice'],
    updatedAt: null,
  });

  const loadTraining = async (userId = 'anon') => {
    try {
      const parsed = await readUserJson(userId, 'script-training', null, TRAINING_FILE);
      if (parsed && typeof parsed === 'object') {
        return {
          ...emptyTraining(),
          ...parsed,
          examples: Array.isArray(parsed.examples) ? parsed.examples : [],
          docs: Array.isArray(parsed.docs) ? parsed.docs : [],
          lessons: Array.isArray(parsed.lessons) ? parsed.lessons : [],
          activeTemplate: parsed.activeTemplate || 'creator-voice',
          activeSkills: Array.isArray(parsed.activeSkills) && parsed.activeSkills.length
            ? parsed.activeSkills
            : ['film-storyteller', 'creator-voice'],
        };
      }
    } catch (_) {}
    return emptyTraining();
  };

  const saveTraining = async (data, userId = 'anon') => {
    ensureDirs();
    data.updatedAt = new Date().toISOString();
    await writeUserJson(userId, 'script-training', data, TRAINING_FILE);
    return data;
  };

  const STOP = new Set('the a an and or to of in on for with is are was were be been it its this that i you he she we they my your his her our their me him them us so but if then than too very just about from into over after before not no yes do does did have has had will would can could should am an at by as'.split(' '));
  const wordsOf = (t) => String(t || '').toLowerCase().match(/[a-z0-9']+/g) || [];
  const sentencesOf = (t) => String(t || '').split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);

  function analyzeVoiceProfile(examples, docs, lessons) {
    const scripts = examples.map(e => e.script || '').filter(Boolean);
    if (!scripts.length) return null;
    const all = scripts.join('\n');
    const sentences = scripts.flatMap(sentencesOf);
    const avgSentenceWords = sentences.length ? +(sentences.reduce((n, s) => n + wordsOf(s).length, 0) / sentences.length).toFixed(1) : 0;
    // Frequent 3-word phrases the creator actually says
    const grams = new Map();
    for (const s of sentences) {
      const w = wordsOf(s);
      for (let i = 0; i + 3 <= w.length; i++) {
        const g = w.slice(i, i + 3).join(' ');
        if (w.slice(i, i + 3).some(x => STOP.has(x) && x.length < 3)) continue;
        grams.set(g, (grams.get(g) || 0) + 1);
      }
    }
    const signaturePhrases = [...grams.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([g]) => g);
    const classifyHook = (line) => {
      const l = line.toLowerCase();
      if (/^(stop|never|don't|dont|avoid|quit)\b/.test(l)) return 'Warning / stop-doing-this opening';
      if (l.endsWith('?')) return 'Question opening';
      if (/^(i used to|i was|i thought|i believed|nobody told me|the truth)/.test(l)) return 'Confession / belief-shift opening';
      if (/^\d+|^(three|3|five|5|seven|7)\b/.test(l)) return 'Number / list opening';
      if (/^(imagine|picture this|one day|last week|when i)/.test(l)) return 'Story-scene opening';
      return 'Direct statement opening';
    };
    const hookCounts = new Map();
    const hookExamples = [];
    const ctaExamples = [];
    for (const script of scripts) {
      const lines = script.split(/\n+/).map(s => s.trim()).filter(Boolean);
      const first = lines[0] || sentencesOf(script)[0] || '';
      if (first) { hookCounts.set(classifyHook(first), (hookCounts.get(classifyHook(first)) || 0) + 1); if (hookExamples.length < 6) hookExamples.push(first.slice(0, 180)); }
      const last = lines[lines.length - 1] || '';
      if (last && last !== first && ctaExamples.length < 5) ctaExamples.push(last.slice(0, 180));
    }
    const hookPatterns = [...hookCounts.entries()].sort((a, b) => b[1] - a[1]).map(([pattern, count]) => ({ pattern, count }));
    const totalWords = wordsOf(all).length;
    return {
      examplesCount: scripts.length,
      docsCount: docs.length,
      lessonsCount: lessons.length,
      totalWords,
      avgSentenceWords,
      cadence: avgSentenceWords <= 9 ? 'Short, punchy sentences. One idea per line.' : avgSentenceWords <= 16 ? 'Medium sentences, conversational flow.' : 'Long, flowing sentences with build-up.',
      signatureHookStyle: hookPatterns[0]?.pattern || 'Direct statement opening',
      hookPatterns, hookExamples, ctaExamples, signaturePhrases,
      voiceRules: [
        `Average sentence is ~${avgSentenceWords} words — match that rhythm.`,
        hookPatterns[0] ? `Favourite opening: ${hookPatterns[0].pattern.toLowerCase()}.` : '',
        signaturePhrases.length ? `Reuse the creator's real phrases where natural: ${signaturePhrases.slice(0, 6).join('; ')}.` : '',
        lessons.length ? `Apply ${lessons.length} lesson(s) learned from the creator's own edits.` : '',
      ].filter(Boolean),
      trainedAt: new Date().toISOString(),
    };
  }

  const scoreByTask = (text, task) => {
    const terms = [...new Set(wordsOf(task).filter(w => w.length > 3 && !STOP.has(w)))];
    const hay = String(text || '').toLowerCase();
    return terms.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0);
  };
  const pickExamples = (training, task, k = 4) => [...training.examples]
    .map((e, i) => ({ e, i, s: scoreByTask(`${e.title} ${e.topic || ''} ${e.script}`, task) }))
    .sort((a, b) => b.s - a.s || b.i - a.i).slice(0, k).map(x => x.e);
  const chunkDocText = (text, size = 1200) => {
    const paras = String(text || '').split(/\n+/).map(p => p.trim()).filter(p => p.length > 20);
    const chunks = [];
    let current = '';
    for (const para of paras) {
      if (para.length > size) {
        if (current) { chunks.push(current); current = ''; }
        for (let i = 0; i < para.length; i += size) chunks.push(para.slice(i, i + size));
      } else if ((current + '\n' + para).length > size) {
        chunks.push(current); current = para;
      } else current = current ? `${current}\n${para}` : para;
    }
    if (current) chunks.push(current);
    return chunks;
  };
  const pickDocChunks = (training, task, k = 4) => training.docs.flatMap(d =>
    chunkDocText(d.content).map(text => ({ doc: d.name, text }))
  ).map((c, i) => ({ c, i, s: scoreByTask(c.text, task) })).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, k).map(x => x.c);

  router.get('/script-training', async (req, res) => {
    const userId = reelsUserId(req);
    const t = await loadTraining(userId);
    return res.json({
      success: true,
      userId,
      examples: t.examples,
      docs: t.docs.map(d => ({ ...d, content: undefined, chars: (d.content || '').length })),
      lessons: t.lessons.slice(-30),
      profile: t.profile,
      activeTemplate: t.activeTemplate || 'creator-voice',
      activeSkills: t.activeSkills || ['film-storyteller', 'creator-voice'],
      updatedAt: t.updatedAt,
    });
  });

  router.post('/script-training/settings', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const t = await loadTraining(userId);
      if (req.body?.activeTemplate) {
        t.activeTemplate = req.body.activeTemplate === 'film-writer' ? 'film-writer' : 'creator-voice';
      }
      if (Array.isArray(req.body?.activeSkills)) {
        t.activeSkills = req.body.activeSkills;
      }
      await saveTraining(t, userId);
      return res.json({ success: true, userId, activeTemplate: t.activeTemplate, activeSkills: t.activeSkills });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/script-training/examples', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const t = await loadTraining(userId);
      const incoming = [];
      const addOne = (title, script, topic = '', notes = '') => {
        const clean = String(script || '').trim();
        if (clean.length < 20) return;
        incoming.push({ id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title: String(title || clean.split('\n')[0] || 'My script').slice(0, 140), topic: String(topic || '').slice(0, 200), script: clean.slice(0, 20000), notes: String(notes || '').slice(0, 1000), createdAt: new Date().toISOString() });
      };
      if (Array.isArray(req.body?.examples)) req.body.examples.forEach(e => addOne(e.title, e.script || e.text, e.topic, e.notes));
      else if (req.body?.text) String(req.body.text).split(/\n\s*(?:---|\*\*\*|##)\s*\n/).forEach((chunk, i) => addOne(req.body.title ? `${req.body.title} ${i + 1}` : '', chunk));
      else addOne(req.body?.title, req.body?.script, req.body?.topic, req.body?.notes);
      if (!incoming.length) return res.status(400).json({ success: false, error: 'Paste a script of at least a few lines.' });
      t.examples = [...incoming, ...t.examples].slice(0, 300);
      t.profile = analyzeVoiceProfile(t.examples, t.docs, t.lessons);
      await saveTraining(t, userId);
      return res.json({ success: true, userId, added: incoming.length, total: t.examples.length, profile: t.profile });
    } catch (err) { return res.status(500).json({ success: false, error: err.message }); }
  });

  router.post('/script-training/docs', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const name = String(req.body?.name || 'Knowledge doc').slice(0, 160);
      const content = String(req.body?.content || '').trim();
      if (content.length < 40) return res.status(400).json({ success: false, error: 'That document looks empty — paste or upload a .txt / .md file with your script knowledge.' });
      const t = await loadTraining(userId);
      const doc = { id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name, content: content.slice(0, 200000), createdAt: new Date().toISOString() };
      t.docs = [doc, ...t.docs].slice(0, 50);
      t.profile = analyzeVoiceProfile(t.examples, t.docs, t.lessons);
      await saveTraining(t, userId);
      return res.json({ success: true, userId, doc: { id: doc.id, name: doc.name, chars: doc.content.length }, total: t.docs.length, profile: t.profile });
    } catch (err) { return res.status(500).json({ success: false, error: err.message }); }
  });

  router.post('/script-training/lessons', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const before = String(req.body?.before || '').slice(0, 20000);
      const after = String(req.body?.after || '').slice(0, 20000);
      if (!after.trim() || before === after) return res.json({ success: true, learned: false });
      const t = await loadTraining(userId);
      t.lessons = [...t.lessons, { id: `les-${Date.now()}`, before, after, note: String(req.body?.note || 'Creator edited the script — future drafts should follow the edited version.').slice(0, 500), createdAt: new Date().toISOString() }].slice(-100);
      t.profile = analyzeVoiceProfile(t.examples, t.docs, t.lessons);
      await saveTraining(t, userId);
      return res.json({ success: true, userId, learned: true, lessons: t.lessons.length, profile: t.profile });
    } catch (err) { return res.status(500).json({ success: false, error: err.message }); }
  });

  router.delete('/script-training/:kind/:id', async (req, res) => {
    const userId = reelsUserId(req);
    const t = await loadTraining(userId);
    if (req.params.kind === 'examples') t.examples = t.examples.filter(e => e.id !== req.params.id);
    if (req.params.kind === 'docs') t.docs = t.docs.filter(d => d.id !== req.params.id);
    t.profile = analyzeVoiceProfile(t.examples, t.docs, t.lessons);
    await saveTraining(t, userId);
    return res.json({ success: true, userId, profile: t.profile });
  });

  router.post('/script-training/analyze', async (req, res) => {
    const userId = reelsUserId(req);
    const t = await loadTraining(userId);
    t.profile = analyzeVoiceProfile(t.examples, t.docs, t.lessons);
    await saveTraining(t, userId);
    if (!t.profile) return res.status(400).json({ success: false, error: 'Add at least one of your own scripts first — Z needs your words to learn your voice.' });
    return res.json({ success: true, userId, profile: t.profile });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 3b. Film Writer Skill (film-storyteller) & Per-User Series Continuity Store
  // ──────────────────────────────────────────────────────────────────────────
  const SERIES_FILE = path.join(STORYBANK_DIR, 'script-series.json');
  const loadSeriesStore = async (userId = 'anon') => {
    try {
      const parsed = await readUserJson(userId, 'script-series', null, SERIES_FILE);
      if (Array.isArray(parsed)) return parsed;
      if (Array.isArray(parsed?.series)) return parsed.series;
    } catch (_) {}
    return [];
  };
  const saveSeriesStore = async (seriesList, userId = 'anon') => {
    ensureDirs();
    await writeUserJson(
      userId,
      'script-series',
      { updatedAt: new Date().toISOString(), series: seriesList },
      SERIES_FILE
    );
    return seriesList;
  };

  const loadFilmStorytellerSkillText = () => {
    const candidates = [
      path.join(process.cwd(), '.agents', 'skills', 'film-storyteller', 'SKILL.md'),
      path.join(process.cwd(), '.agent', 'skills', 'film-storyteller', 'SKILL.md'),
      path.join(process.cwd(), 'data', 'z-animator', 'skills', 'film-storyteller', 'SKILL.md'),
    ];
    for (const p of candidates) {
      try {
        if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
      } catch (_) {}
    }
    return '';
  };

  router.get('/script-skills', (req, res) => {
    const skillText = loadFilmStorytellerSkillText();
    return res.json({
      success: true,
      skills: [
        {
          id: 'film-writer',
          skillName: 'film-storyteller',
          name: 'Film Writer',
          description: 'Develop and write original scripts for films, documentaries, episodic series, YouTube videos, and short-form storytelling with continuity, claim ledgers, and scene screenplays.',
          loaded: Boolean(skillText),
          formats: ['film', 'documentary', 'youtube', 'short_form'],
          deliveries: ['standalone', 'series'],
          deliverables: ['full_script', 'outline', 'treatment', 'concept', 'episode_plan', 'series_bible', 'revision'],
          operations: ['develop', 'outline', 'draft', 'revise', 'critique'],
        },
        {
          id: 'creator-voice',
          skillName: 'creator-voice',
          name: 'Creator Voice (Z)',
          description: 'Personal short-form spoken scripts trained on your memories, hooks, and natural speaking cadence.',
          loaded: true,
          formats: ['short_form'],
          deliveries: ['standalone'],
          deliverables: ['full_script', 'revision'],
          operations: ['draft', 'revise'],
        },
      ],
    });
  });

  router.get('/script-series', async (req, res) => {
    const userId = reelsUserId(req);
    const series = await loadSeriesStore(userId);
    return res.json({ success: true, userId, series });
  });

  router.post('/script-series', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const body = req.body || {};
      const list = await loadSeriesStore(userId);
      const id = String(body.id || `ser-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      const existingIdx = list.findIndex((s) => s.id === id);
      const base = existingIdx >= 0 ? list[existingIdx] : {
        id,
        title: 'Untitled Series',
        format: 'film',
        genre: 'Drama',
        logline: '',
        storyEngine: '',
        seasonArc: '',
        worldRules: '',
        totalPlannedEpisodes: 6,
        characters: [],
        continuity: {
          established_facts: [],
          changes: [],
          unresolved_threads: [],
          episode_payoff: '',
          season_progression: '',
        },
        episodes: [],
        createdAt: new Date().toISOString(),
      };
      const updated = {
        ...base,
        title: String(body.title ?? base.title).slice(0, 180),
        format: ['film', 'documentary', 'youtube', 'short_form'].includes(body.format) ? body.format : base.format,
        genre: String(body.genre ?? base.genre).slice(0, 120),
        logline: String(body.logline ?? base.logline).slice(0, 1000),
        storyEngine: String(body.storyEngine ?? base.storyEngine).slice(0, 1000),
        seasonArc: String(body.seasonArc ?? base.seasonArc).slice(0, 1500),
        worldRules: String(body.worldRules ?? base.worldRules).slice(0, 1500),
        totalPlannedEpisodes: Math.max(1, Math.min(20, Number(body.totalPlannedEpisodes || base.totalPlannedEpisodes) || 6)),
        characters: Array.isArray(body.characters) ? body.characters : base.characters,
        continuity: body.continuity && typeof body.continuity === 'object' ? {
          established_facts: Array.isArray(body.continuity.established_facts) ? body.continuity.established_facts : (base.continuity?.established_facts || []),
          changes: Array.isArray(body.continuity.changes) ? body.continuity.changes : (base.continuity?.changes || []),
          unresolved_threads: Array.isArray(body.continuity.unresolved_threads) ? body.continuity.unresolved_threads : (base.continuity?.unresolved_threads || []),
          episode_payoff: String(body.continuity.episode_payoff ?? base.continuity?.episode_payoff ?? ''),
          season_progression: String(body.continuity.season_progression ?? base.continuity?.season_progression ?? ''),
        } : base.continuity,
        episodes: Array.isArray(body.episodes) ? body.episodes : base.episodes,
        updatedAt: new Date().toISOString(),
      };
      if (existingIdx >= 0) list[existingIdx] = updated;
      else list.unshift(updated);
      await saveSeriesStore(list.slice(0, 50), userId);
      return res.json({ success: true, userId, series: updated, allSeries: list.slice(0, 50) });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.delete('/script-series/:id', async (req, res) => {
    const userId = reelsUserId(req);
    const list = (await loadSeriesStore(userId)).filter((s) => s.id !== req.params.id);
    await saveSeriesStore(list, userId);
    return res.json({ success: true, userId, series: list });
  });

  // Call the configured LLM (Meta Muse Wonder first, then Gemini, then OpenAI-compatible). Returns text or null.
  const callScriptLLM = async (prompt, options = {}) => {
    const sysPrompt = options.systemPrompt || 'You are Z, a master short-form video script director. Return ONLY valid JSON without markdown code fences.';
    const maxTokens = options.maxTokens || 2048;
    try {
      const metaText = await callMetaChat({
        model: 'muse-wonder-1.0',
        systemPrompt: sysPrompt,
        userPrompt: prompt,
        maxTokens,
        reasoningEffort: options.reasoningEffort || 'low',
      });
      if (metaText) return metaText;
    } catch (metaErr) {
      console.warn('[EDITS-API] Meta Muse Wonder script-brain fallback:', metaErr.message);
    }
    try {
      const gemRes = await callGeminiModel({
        deps,
        systemInstruction: sysPrompt,
        userPrompt: prompt,
        jsonMode: true,
        temperature: options.temperature ?? 0.75,
        maxOutputTokens: maxTokens,
        preferredModels: [process.env.SCRIPT_MODEL, 'gemini-3.8-flash', 'gemini-4-argon', 'gemini-3.1-pro-preview'].filter(Boolean),
      });
      if (gemRes?.text) return gemRes.text;
    } catch (_) {}
    if (typeof deps.openaiChat === 'function') {
      try { return await deps.openaiChat([{ role: 'system', content: sysPrompt }, { role: 'user', content: prompt }], 'gpt-4o', true); } catch (_) {}
    }
    return null;
  };

  // Build a complete, format-specific Film Storyteller v1.0 response when LLM is unavailable or returns partial data
  const buildFilmStorytellerFallback = ({
    topic,
    format,
    delivery,
    deliverable,
    language,
    targetSeconds,
    episodeNumber = 1,
    seriesTitle = '',
    continuityInput = {},
    genre = '',
    audience = '',
  }) => {
    const cleanTopic = (topic || 'An unspoken turning point').trim();
    const shortTopic = cleanTopic.split('\n')[0].slice(0, 80);
    const isSeries = delivery === 'series';
    const isDoc = format === 'documentary';
    const isYoutube = format === 'youtube';
    const isFilm = format === 'film';
    const epTag = isSeries ? ` — Episode ${episodeNumber}` : '';
    const workingTitle = seriesTitle ? `${seriesTitle}: Ep ${episodeNumber} — ${shortTopic}` : `${shortTopic}${epTag}`;

    const assumptions = [
      `Target duration set to ${targetSeconds}s (${Math.round(targetSeconds / 60 * 10) / 10} min) for ${format}${isSeries ? ' series episode' : ''}.`,
      isDoc ? 'Unverified factual details and pending contributor responses are explicitly marked with [SOURCE REQUIRED] and [INTERVIEW RESPONSE PENDING] placeholders.' : 'Characters and dramatic situations are constructed around concrete agency, pressure, and observable behavior.',
    ];

    const story = isDoc
      ? {
          logline_or_question: `What actually drives ${shortTopic}, and what does the evidence reveal when tested against conventional assumptions?`,
          audience_promise: `Trace the verifiable timeline, contributor accounts, and competing explanations behind ${shortTopic}.`,
          central_conflict_or_uncertainty: `Public perception attributes ${shortTopic} to a single cause, while field records point to a structural tension.`,
          theme: 'How close observation changes what we assume to be settled fact.',
          ending_or_conclusion: `Return to the opening observation with a conclusion proportional to the documented evidence${isSeries ? ', while teeing up the next investigative thread for the following episode' : ''}.`,
        }
      : isYoutube
      ? {
          logline_or_question: `Why ${shortTopic} works differently than most people expect — and the concrete mechanism that proves it.`,
          audience_promise: `Understand the exact mechanism, see a real-world test case, and walk away with a clear takeaway on ${shortTopic}.`,
          central_conflict_or_uncertainty: `The common approach fails under real pressure because it ignores the underlying constraint.`,
          theme: 'Clarity earned through testing and direct demonstration.',
          ending_or_conclusion: `Deliver the final synthesis that answers the opening question${isSeries ? ' and sets up the next part of the series' : ''}.`,
        }
      : {
          logline_or_question: `Confronted with ${shortTopic}, a determined protagonist must risk their hardest-won stability to make an irreversible choice under pressure.`,
          audience_promise: `Follow a grounded character decision where every attempt to resolve ${shortTopic} raises the personal cost.`,
          central_conflict_or_uncertainty: `External pressure demands compromise, while the protagonist's internal contradiction makes retreat impossible.`,
          theme: 'What a person is willing to trade when their stated belief is tested by real cost.',
          ending_or_conclusion: `A decisive confrontation resolves the immediate objective while revealing the lasting consequence of the choice${isSeries ? ' and shifting the series power dynamic' : ''}.`,
        };

    const characters = isDoc
      ? [
          {
            id: 'char-narrator',
            name: 'NARRATOR',
            role: 'Investigative Guide',
            goal: `Establish the factual record around ${shortTopic} without overstating unverified claims.`,
            contradiction: 'Must balance urgency of the question with strict evidentiary restraint.',
            arc: 'Moves from initial observation to a nuanced, evidence-backed conclusion.',
          },
          {
            id: 'char-contrib-1',
            name: 'PRIMARY CONTRIBUTOR',
            role: 'Firsthand Witness / Subject',
            goal: 'Account for what happened on the ground when the issue first surfaced.',
            contradiction: 'Direct proximity provides detail but carries personal stakes.',
            arc: 'Provides the concrete turning point that reframes the timeline.',
          },
        ]
      : [
          {
            id: 'char-1',
            name: 'ARJUN',
            role: 'Protagonist',
            goal: `Resolve the crisis at the heart of ${shortTopic} before the deadline closes.`,
            contradiction: 'Wants control and certainty, yet the only workable path requires exposing his own mistake.',
            arc: isSeries ? `Episode ${episodeNumber}: Commits to the cost of the truth, altering his standing for the season.` : 'Moves from guarded self-protection to a consequential, irreversible choice.',
          },
          {
            id: 'char-2',
            name: 'MEERA',
            role: 'Counterpart / Catalyst',
            goal: 'Protect the people affected by the outcome, even if it disrupts Arjun’s plan.',
            contradiction: 'Shares the objective but refuses Arjun’s methods.',
            arc: 'Forces the central confrontation by withholding easy absolution.',
          },
        ];

    const sceneCount = targetSeconds <= 90 ? 3 : targetSeconds <= 240 ? 4 : 5;
    const perSceneSec = Math.max(10, Math.round(targetSeconds / sceneCount));

    const scenes = isDoc
      ? [
          {
            id: 'sc-1',
            heading: 'INT. ARCHIVE / FIELD LOCATION - DAY (OPENING OBSERVATION)',
            purpose: 'Open with a concrete observation and contradiction that establishes the central question.',
            action: '[PROPOSED FOOTAGE] Close shot of physical records and field environment related to the subject. Ambient room tone before narration begins.',
            lines: [
              { kind: 'on_screen_text', speaker: null, text: `${shortTopic.toUpperCase()}` },
              { kind: 'narration', speaker: 'NARRATOR', text: `On paper, the record of ${shortTopic} looks straightforward. Look closer at the timeline, and a critical gap appears.` },
              { kind: 'sound_cue', speaker: null, text: 'Low ambient field recording; subtle tape click.' },
            ],
            turn: 'The surface explanation fails to account for the primary discrepancy.',
            estimated_duration_seconds: perSceneSec,
            claim_ids: ['claim-1'],
            continuity_notes: isSeries ? `Connects to Episode ${episodeNumber} investigative question.` : 'Establishes opening factual premise.',
          },
          {
            id: 'sc-2',
            heading: 'INT. INTERVIEW SET / WORKSPACE - DAY (EVIDENCE & CONTEXT)',
            purpose: 'Establish who is affected and test the initial explanation against primary evidence.',
            action: '[PROPOSED FOOTAGE] Framed interview setup with primary contributor; cutaways to archival documents [ARCHIVAL MATERIAL NEEDED - SOURCE REQUIRED].',
            lines: [
              { kind: 'narration', speaker: 'NARRATOR', text: `To understand why this matters now, we have to look at what changed before anyone was paying attention.` },
              { kind: 'dialogue', speaker: 'INTERVIEWER (QUESTION)', text: `When did you first realize the official account of ${shortTopic} didn't match what you were seeing firsthand?` },
              { kind: 'on_screen_text', speaker: null, text: '[INTERVIEW RESPONSE PENDING — PRIMARY CONTRIBUTOR]' },
            ],
            turn: 'Firsthand inquiry complicates the initial assumption and narrows the timeline.',
            estimated_duration_seconds: perSceneSec,
            claim_ids: ['claim-2'],
            continuity_notes: 'Marks contributor testimony as pending verification.',
          },
          {
            id: 'sc-3',
            heading: 'EXT. PRIMARY SITE - LATE AFTERNOON (COUNTEREVIDENCE & LIMITATIONS)',
            purpose: 'Examine the strongest credible alternative explanation and acknowledge evidentiary limits.',
            action: '[PROPOSED FOOTAGE] Wide observational shot of the site; diagram overlay comparing the two competing explanations.',
            lines: [
              { kind: 'narration', speaker: 'NARRATOR', text: `There is a second explanation that deserves serious weight. Even with the available records [SOURCE REQUIRED], one piece of the chain remains contested.` },
              { kind: 'narration', speaker: 'NARRATOR', text: `What the evidence does show—without speculation—is where the decision point actually occurred.` },
            ],
            turn: 'Separates verified mechanism from unsupported speculation.',
            estimated_duration_seconds: targetSeconds - perSceneSec * 2,
            claim_ids: ['claim-1', 'claim-2'],
            continuity_notes: isSeries ? `Leaves the secondary archive question open for Episode ${episodeNumber + 1}.` : 'Resolves the core question proportionally to the evidence.',
          },
        ]
      : [
          {
            id: 'sc-1',
            heading: 'INT. WORKROOM - NIGHT',
            purpose: 'Establish the character, concrete objective, and immediate pressure.',
            action: `Arjun checks the time against the open file on ${shortTopic}. His hands stay steady until he notices the missing page.`,
            lines: [
              { kind: 'sound_cue', speaker: null, text: 'Fluorescent hum; rain against the window.' },
              { kind: 'dialogue', speaker: 'ARJUN', text: `If this goes out as written at eight, we don't get a second pass.` },
              { kind: 'dialogue', speaker: 'MEERA', text: `Then don't send the version you know is incomplete.` },
            ],
            turn: 'Meera forces Arjun to confront the omission he hoped to ignore.',
            estimated_duration_seconds: perSceneSec,
            claim_ids: [],
            continuity_notes: isSeries ? `Carries forward canon from Episode ${Math.max(1, episodeNumber - 1)}.` : 'Sets up the central object and deadline.',
          },
          {
            id: 'sc-2',
            heading: 'INT. CORRIDOR / BRIEFING ROOM - CONTINUOUS',
            purpose: 'Escalate the cost as the attempted shortcut makes the situation harder.',
            action: 'Arjun tries to intercept the ledger before the briefing starts. The door opens early—he is out of time.',
            lines: [
              { kind: 'dialogue', speaker: 'ARJUN', text: `Give me ten minutes with the raw log. That's all I'm asking.` },
              { kind: 'dialogue', speaker: 'MEERA', text: `You already had ten minutes. Now they're waiting for an answer.` },
            ],
            turn: 'The easy exit closes; only a public choice remains.',
            estimated_duration_seconds: perSceneSec,
            claim_ids: [],
            continuity_notes: 'Escalates relationship tension between Arjun and Meera.',
          },
          {
            id: 'sc-3',
            heading: 'INT. BRIEFING ROOM - NIGHT',
            purpose: 'Bring the central conflict to a decisive choice and show the immediate consequence.',
            action: 'Arjun places the unedited file on the table instead of the prepared summary. Silence across the room.',
            lines: [
              { kind: 'dialogue', speaker: 'ARJUN', text: `Look at page four first. That's the part we almost buried.` },
              { kind: 'on_screen_text', speaker: null, text: isSeries ? `END OF EPISODE ${episodeNumber}` : 'FADE OUT.' },
            ],
            turn: 'Arjun chooses accuracy over self-protection, accepting the fallout.',
            estimated_duration_seconds: Math.max(10, targetSeconds - perSceneSec * 2),
            claim_ids: [],
            continuity_notes: isSeries ? `Payoff for Episode ${episodeNumber}; sets up fallout for Episode ${episodeNumber + 1}.` : 'Fulfills the opening setup.',
          },
        ];

    const structure = scenes.map((sc, idx) => ({
      id: `struct-${idx + 1}`,
      label: idx === 0 ? 'Act I — Setup & Disruption' : idx === scenes.length - 1 ? 'Act III — Resolution & Payoff' : `Act II — Escalation & Reversal`,
      purpose: sc.purpose,
      development: sc.action,
      payoff: sc.turn,
      scene_ids: [sc.id],
    }));

    const sources = isDoc
      ? [
          {
            id: 'src-1',
            title: 'User-supplied brief & project context',
            locator: 'Request brief',
            inspected: true,
            limitations: 'Primary external archival documents must be verified before final narration lock.',
          },
        ]
      : [];

    const claims = isDoc
      ? [
          {
            id: 'claim-1',
            text: `Core premise and timeline questions surrounding ${shortTopic}.`,
            source_ids: ['src-1'],
            status: 'attributed',
            scene_ids: ['sc-1', 'sc-3'],
          },
          {
            id: 'claim-2',
            text: `Specific field metrics and firsthand contributor quotes require primary source verification [SOURCE REQUIRED].`,
            source_ids: ['src-1'],
            status: 'unsupported',
            scene_ids: ['sc-2', 'sc-3'],
          },
        ]
      : [];

    const continuity = {
      established_facts: Array.isArray(continuityInput?.established_facts) && continuityInput.established_facts.length
        ? continuityInput.established_facts
        : [`Core focus established: ${shortTopic}`],
      changes: [
        isSeries
          ? `Episode ${episodeNumber} shifts the central investigation/conflict into the open.`
          : `The opening equilibrium is permanently altered by the final scene choice.`,
      ],
      unresolved_threads: isSeries
        ? [
            ...(Array.isArray(continuityInput?.unresolved_threads) ? continuityInput.unresolved_threads : []),
            `Consequences of Episode ${episodeNumber}'s final reveal carry into Episode ${episodeNumber + 1}.`,
          ]
        : [],
      episode_payoff: scenes[scenes.length - 1]?.turn || 'Delivers the promised turn.',
      season_progression: isSeries
        ? (continuityInput?.season_progression || `Episode ${episodeNumber} advances the overarching season arc while delivering a standalone episode resolution.`)
        : 'Standalone work — complete arc in one installment.',
    };

    const allSpokenText = scenes
      .flatMap((s) => (s.lines || []).filter((l) => l.kind === 'dialogue' || l.kind === 'narration').map((l) => l.text))
      .join(' ');
    const spokenWords = wordsOf(allSpokenText).length;

    return {
      schema_version: '1.0',
      project_id: null,
      request_id: `req-${Date.now()}`,
      status: isDoc ? 'research_pending' : 'complete',
      format,
      delivery,
      deliverable,
      title: workingTitle,
      language: language || 'English',
      assumptions,
      story,
      characters,
      structure,
      scenes,
      sources,
      claims,
      continuity,
      timing: {
        spoken_word_count: spokenWords,
        assumed_delivery_rate: '135 wpm plus dramatic pauses and action beats',
        estimated_total_seconds: targetSeconds,
        method: 'Spoken word count + scene action timing estimate',
        limitations: 'Estimate until confirmed by table read or recorded performance.',
      },
      review: {
        checks_performed: [
          'Foundation check: concrete objective/question and stakes verified',
          'Progression check: causal scene turns verified',
          isDoc ? 'Evidentiary check: unverified claims marked with explicit placeholders' : 'Character check: subtext and observable action prioritized over clichés',
          'Anti-cliché pass: generic openings and empty abstractions removed',
        ],
        changes_made: [
          'Structured scenes with explicit purpose, action, lines, and causal turn',
        ],
        remaining_issues: isDoc ? ['Primary archival sources and interview responses pending capture.'] : [],
      },
      next_actions: isSeries
        ? [`Review Episode ${episodeNumber} scenes`, `Lock canon changes into Series Bible before drafting Episode ${episodeNumber + 1}`]
        : ['Read scenes aloud to confirm pacing and spoken rhythm'],
    };
  };

  // Convert a Film Storyteller v1.0 object (or hybrid LLM response) into a normalized draft that supports both Film Storyteller UI and Beat/Storyboard UI
  const normalizeFilmStorytellerDraft = (rawObj, fallbackParams) => {
    const base = buildFilmStorytellerFallback(fallbackParams);
    if (!rawObj || typeof rawObj !== 'object') {
      return attachBeatsToFilmDraft(base, fallbackParams.targetSeconds);
    }

    const scenes = Array.isArray(rawObj.scenes) && rawObj.scenes.length > 0
      ? rawObj.scenes.map((sc, idx) => ({
          id: String(sc.id || `sc-${idx + 1}`),
          heading: String(sc.heading || `SCENE ${idx + 1}`),
          purpose: String(sc.purpose || ''),
          action: String(sc.action || ''),
          lines: Array.isArray(sc.lines)
            ? sc.lines.map((l) => ({
                kind: ['dialogue', 'narration', 'on_screen_text', 'sound_cue'].includes(l?.kind) ? l.kind : 'dialogue',
                speaker: l?.speaker ? String(l.speaker) : null,
                text: String(l?.text || '').trim(),
              })).filter((l) => l.text)
            : [],
          turn: String(sc.turn || ''),
          estimated_duration_seconds: Number(sc.estimated_duration_seconds) || Math.max(5, Math.round(fallbackParams.targetSeconds / Math.max(1, rawObj.scenes.length))),
          claim_ids: Array.isArray(sc.claim_ids) ? sc.claim_ids.map(String) : [],
          continuity_notes: String(sc.continuity_notes || ''),
        }))
      : base.scenes;

    const merged = {
      schema_version: '1.0',
      project_id: rawObj.project_id ?? fallbackParams.project_id ?? null,
      request_id: rawObj.request_id ?? `req-${Date.now()}`,
      status: ['complete', 'draft', 'needs_input', 'research_pending'].includes(rawObj.status) ? rawObj.status : base.status,
      format: ['film', 'documentary', 'youtube', 'short_form'].includes(rawObj.format) ? rawObj.format : fallbackParams.format,
      delivery: ['standalone', 'series'].includes(rawObj.delivery) ? rawObj.delivery : fallbackParams.delivery,
      deliverable: rawObj.deliverable || fallbackParams.deliverable,
      title: String(rawObj.title || base.title),
      language: String(rawObj.language || fallbackParams.language || 'English'),
      assumptions: Array.isArray(rawObj.assumptions) && rawObj.assumptions.length ? rawObj.assumptions.map(String) : base.assumptions,
      story: {
        logline_or_question: String(rawObj.story?.logline_or_question || base.story.logline_or_question),
        audience_promise: String(rawObj.story?.audience_promise || base.story.audience_promise),
        central_conflict_or_uncertainty: String(rawObj.story?.central_conflict_or_uncertainty || base.story.central_conflict_or_uncertainty),
        theme: String(rawObj.story?.theme || base.story.theme),
        ending_or_conclusion: String(rawObj.story?.ending_or_conclusion || base.story.ending_or_conclusion),
      },
      characters: Array.isArray(rawObj.characters) && rawObj.characters.length
        ? rawObj.characters.map((c, i) => ({
            id: String(c.id || `char-${i + 1}`),
            name: String(c.name || `Character ${i + 1}`),
            role: String(c.role || ''),
            goal: String(c.goal || ''),
            contradiction: String(c.contradiction || ''),
            arc: String(c.arc || ''),
          }))
        : base.characters,
      structure: Array.isArray(rawObj.structure) && rawObj.structure.length
        ? rawObj.structure.map((s, i) => ({
            id: String(s.id || `struct-${i + 1}`),
            label: String(s.label || `Section ${i + 1}`),
            purpose: String(s.purpose || ''),
            development: String(s.development || ''),
            payoff: String(s.payoff || ''),
            scene_ids: Array.isArray(s.scene_ids) ? s.scene_ids.map(String) : [],
          }))
        : base.structure,
      scenes,
      sources: Array.isArray(rawObj.sources) ? rawObj.sources : base.sources,
      claims: Array.isArray(rawObj.claims) ? rawObj.claims : base.claims,
      continuity: {
        established_facts: Array.isArray(rawObj.continuity?.established_facts) ? rawObj.continuity.established_facts.map(String) : base.continuity.established_facts,
        changes: Array.isArray(rawObj.continuity?.changes) ? rawObj.continuity.changes.map(String) : base.continuity.changes,
        unresolved_threads: Array.isArray(rawObj.continuity?.unresolved_threads) ? rawObj.continuity.unresolved_threads.map(String) : base.continuity.unresolved_threads,
        episode_payoff: String(rawObj.continuity?.episode_payoff || base.continuity.episode_payoff),
        season_progression: String(rawObj.continuity?.season_progression || base.continuity.season_progression),
      },
      timing: {
        spoken_word_count: Number(rawObj.timing?.spoken_word_count) || base.timing.spoken_word_count,
        assumed_delivery_rate: String(rawObj.timing?.assumed_delivery_rate || base.timing.assumed_delivery_rate),
        estimated_total_seconds: Number(rawObj.timing?.estimated_total_seconds) || fallbackParams.targetSeconds,
        method: String(rawObj.timing?.method || base.timing.method),
        limitations: String(rawObj.timing?.limitations || base.timing.limitations),
      },
      review: {
        checks_performed: Array.isArray(rawObj.review?.checks_performed) ? rawObj.review.checks_performed.map(String) : base.review.checks_performed,
        changes_made: Array.isArray(rawObj.review?.changes_made) ? rawObj.review.changes_made.map(String) : base.review.changes_made,
        remaining_issues: Array.isArray(rawObj.review?.remaining_issues) ? rawObj.review.remaining_issues.map(String) : base.review.remaining_issues,
      },
      next_actions: Array.isArray(rawObj.next_actions) ? rawObj.next_actions.map(String) : base.next_actions,
    };

    return attachBeatsToFilmDraft(merged, fallbackParams.targetSeconds);
  };

  const attachBeatsToFilmDraft = (filmDraft, targetSeconds) => {
    const beatsFromScenes = (filmDraft.scenes || []).map((sc, idx) => {
      const spokenLines = (sc.lines || [])
        .map((l) => {
          if (l.kind === 'dialogue' && l.speaker) return `${l.speaker}: ${l.text}`;
          if (l.kind === 'narration') return l.speaker ? `${l.speaker} (V.O.): ${l.text}` : l.text;
          if (l.kind === 'on_screen_text') return `[TEXT: ${l.text}]`;
          if (l.kind === 'sound_cue') return `[SFX: ${l.text}]`;
          return l.text;
        })
        .filter(Boolean)
        .join('\n');

      return {
        phase: sc.heading || `Scene ${idx + 1}`,
        spokenLine: spokenLines || sc.action || sc.purpose || `Scene ${idx + 1}`,
        deliveryCue: sc.purpose ? `${sc.purpose}${sc.turn ? ` → Turn: ${sc.turn}` : ''}` : sc.turn || '',
        visualCutaway: sc.action || '',
        bRollWindow: sc.continuity_notes || '',
        durationSec: Number(sc.estimated_duration_seconds) || Math.max(5, Math.round(targetSeconds / Math.max(1, filmDraft.scenes.length))),
      };
    });

    const fallbackBeats = beatsFromScenes.length > 0
      ? beatsFromScenes
      : (filmDraft.structure || []).map((st, idx) => ({
          phase: st.label || `Part ${idx + 1}`,
          spokenLine: `${st.development || st.purpose}${st.payoff ? ` (${st.payoff})` : ''}`,
          deliveryCue: st.purpose || '',
          visualCutaway: st.payoff || '',
          durationSec: Math.max(5, Math.round(targetSeconds / Math.max(1, filmDraft.structure.length))),
        }));

    return {
      ...filmDraft,
      agentTemplate: 'film-writer',
      skillUsed: 'film-storyteller',
      targetDurationSec: filmDraft.timing?.estimated_total_seconds || targetSeconds,
      directorNote: `${filmDraft.format.toUpperCase()} (${filmDraft.delivery}) · ${filmDraft.deliverable}: ${filmDraft.story?.logline_or_question || ''}`,
      treatment: `${filmDraft.story?.logline_or_question || ''}\n\nPromise: ${filmDraft.story?.audience_promise || ''}\nConflict/Uncertainty: ${filmDraft.story?.central_conflict_or_uncertainty || ''}\nTheme: ${filmDraft.story?.theme || ''}`,
      loopPayoff: filmDraft.story?.ending_or_conclusion || filmDraft.continuity?.episode_payoff || '',
      whyThisWorks: (filmDraft.review?.checks_performed || []).join(' · '),
      hooks: [
        filmDraft.story?.logline_or_question
          ? { hookText: filmDraft.story.logline_or_question, badge: 'Premise / Question', whyItWorks: filmDraft.story.audience_promise }
          : null,
        filmDraft.scenes?.[0]?.lines?.[0]?.text
          ? { hookText: filmDraft.scenes[0].lines[0].text, badge: 'Opening Line', whyItWorks: filmDraft.scenes[0].purpose }
          : null,
      ].filter(Boolean),
      beats: fallbackBeats,
    };
  };

  const parseDraftJson = (raw) => {
    if (!raw) return null;
    try {
      const match = String(raw).match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(match ? match[0] : raw);
      if (parsed && (Array.isArray(parsed.scenes) || parsed.schema_version === '1.0' || parsed.story)) {
        return parsed;
      }
      const beats = (Array.isArray(parsed.beats) ? parsed.beats : []).map(b => ({
        phase: String(b.phase || b.label || ''), spokenLine: String(b.spokenLine || b.text || '').trim(),
        deliveryCue: String(b.deliveryCue || ''), visualCutaway: String(b.visualCutaway || ''), durationSec: Number(b.durationSec) || undefined,
        ...(Array.isArray(b.teleprompterPhrases) ? { teleprompterPhrases: b.teleprompterPhrases } : {}),
      })).filter(b => b.spokenLine);
      if (!beats.length) return null;
      return { ...parsed, beats };
    } catch (_) { return null; }
  };

  // Offline fallback: still personalised — builds from the creator's examples, phrases and story.
  const buildLocalDraft = (storyIdea, targetSeconds, training, examples, userName) => {
    const profile = training.profile;
    const storyLines = sentencesOf(storyIdea).slice(0, 8);
    const topic = (storyIdea.split('\n')[0] || 'your story').slice(0, 90);
    const hookSeed = examples[0]?.script?.split('\n').find(Boolean) || '';
    const phrase = profile?.signaturePhrases?.[0] ? ` ${profile.signaturePhrases[0]}.` : '';
    const phases = [
      ['Hook', hookSeed && hookSeed.length < 140 ? hookSeed : `Stop doing ${topic.toLowerCase()} the hard way. Watch this.`],
      ['The story', storyLines[0] || `Here is what actually happened with ${topic.toLowerCase()}.${phrase}`],
      ['The turn', storyLines[1] || 'The moment it clicked was not effort — it was the order I did things in.'],
      ['The proof', storyLines[2] || 'When I changed that one thing, everything after it became easier.'],
      ['Payoff', storyLines[3] || 'That is how one small change does the work of ten big ones.'],
      ['Your move', (profile?.ctaExamples?.[0] || 'Tell me — what part of this have you felt too?')],
    ];
    const per = Math.max(3, Math.round(targetSeconds / phases.length));
    return {
      title: `${topic} — in your voice`, targetDurationSec: targetSeconds,
      directorNote: profile ? `Written from your ${profile.examplesCount} training script(s) — your ${profile.signatureHookStyle.toLowerCase()}, ~${profile.avgSentenceWords}-word sentences.` : 'Add your own scripts in Train My Agent and Z will write in your voice, not a template.',
      treatment: 'Hook → story → turn → proof → payoff → your move, grounded only in the story you gave.',
      loopPayoff: 'The payoff answers the hook, so viewers rewatch the opening.',
      hooks: phases.slice(0, 1).map(([_, line]) => ({ hookText: line, badge: profile?.signatureHookStyle || 'Your style', whyItWorks: 'Taken from how your own best scripts open.' })),
      beats: phases.map(([phase, spokenLine], i) => ({ phase, spokenLine, deliveryCue: i === 0 ? 'Look straight at the lens, high energy' : 'Natural, like talking to one person', visualCutaway: i === 0 ? 'Kinetic title card' : 'Talking head with supporting visual', durationSec: per })),
      whyThisWorks: 'It follows the structure and rhythm learned from your own scripts.',
    };
  };

  // ──────────────────────────────────────────────────────────────────────────
  // 3. Script Brain AI (/api/script-brain) — supports Film Writer (film-storyteller) & Creator Voice
  // ──────────────────────────────────────────────────────────────────────────
  router.post('/script-brain', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const body = req.body || {};
      const storyIdea = String(body.storyIdea || body.topic || '').trim();
      const userName = String(body.userName || body.creatorVoice?.userName || 'Creator');
      const training = await loadTraining(userId);
      const examples = pickExamples(training, `${storyIdea} ${body.userInstruction || body.revision_request || ''}`);
      const docChunks = pickDocChunks(training, `${storyIdea} ${body.userInstruction || body.revision_request || ''}`);
      const profile = training.profile || analyzeVoiceProfile(training.examples, training.docs, training.lessons);
      const recentLessons = training.lessons.slice(-4);

      const recalledScripts = Array.isArray(body.recalledScripts) ? body.recalledScripts : [];
      const recalledContextBlock = recalledScripts.length
        ? `\nTAGGED / RECALLED PREVIOUS EPISODES & SAVED SCRIPTS (You MUST maintain continuity with these episodes, remember what was already covered, carry forward characters/facts/unresolved threads, and avoid repeating Episode 1's exact beats when writing the next episode):\n${recalledScripts
            .map(
              (rs, idx) =>
                `--- Recalled Script #${idx + 1}: ${rs.episodeNumber ? `Episode ${rs.episodeNumber} — ` : ''}${rs.title || 'Saved Script'} ---\n${
                  rs.summary ? `Summary: ${rs.summary}\n` : ''
                }${
                  rs.continuity?.established_facts?.length
                    ? `Established Facts: ${rs.continuity.established_facts.join('; ')}\n`
                    : ''
                }${
                  rs.continuity?.unresolved_threads?.length
                    ? `Unresolved Threads: ${rs.continuity.unresolved_threads.join('; ')}\n`
                    : ''
                }Script Content:\n${String(rs.scriptText || '').slice(0, 2200)}`
            )
            .join('\n\n')}`
        : '';

      const useFilmStoryteller =
        body.template === 'film-writer' ||
        body.agentTemplate === 'film-writer' ||
        body.skill === 'film-storyteller' ||
        ['film', 'documentary', 'youtube'].includes(body.format) ||
        body.delivery === 'series' ||
        Boolean(body.deliverable);

      if (useFilmStoryteller) {
        const format = ['film', 'documentary', 'youtube', 'short_form'].includes(body.format) ? body.format : 'film';
        const delivery = ['standalone', 'series'].includes(body.delivery) ? body.delivery : 'standalone';
        const deliverable = ['concept', 'outline', 'treatment', 'full_script', 'episode_plan', 'series_bible', 'revision'].includes(body.deliverable)
          ? body.deliverable
          : (body.currentScript || body.existing_script ? 'revision' : 'full_script');
        const operation = ['develop', 'outline', 'draft', 'revise', 'critique'].includes(body.operation)
          ? body.operation
          : (body.currentScript || body.existing_script ? 'revise' : 'draft');
        const defaultDur = format === 'short_form' ? 45 : format === 'youtube' ? 300 : format === 'documentary' ? 240 : 180;
        const targetSeconds = Number(body.target_duration_seconds || body.targetSeconds) > 0
          ? Number(body.target_duration_seconds || body.targetSeconds)
          : defaultDur;
        const language = String(body.language || 'English');
        const writingSystem = String(body.writing_system || 'Default');
        const genre = String(body.genre || (format === 'documentary' ? 'Investigative Nonfiction' : 'Drama'));
        const tone = String(body.tone || 'Grounded, specific, human');
        const audience = String(body.audience || 'Engaged viewers');
        const episodeNumber = Math.max(1, Number(body.episodeNumber) || 1);
        const totalPlannedEpisodes = Math.max(1, Math.min(20, Number(body.totalPlannedEpisodes) || 6));
        const seriesId = body.seriesId || body.project_id || null;

        // Load series continuity if part of a planned series
        const allSeries = await loadSeriesStore(userId);
        const linkedSeries = seriesId ? allSeries.find((s) => s.id === seriesId) : null;
        const recalledFacts = recalledScripts.flatMap((rs) => rs?.continuity?.established_facts || []);
        const recalledThreads = recalledScripts.flatMap((rs) => rs?.continuity?.unresolved_threads || []);
        const mergedContinuity = {
          established_facts: [
            ...new Set([
              ...(linkedSeries?.continuity?.established_facts || []),
              ...(Array.isArray(body.continuity?.established_facts) ? body.continuity.established_facts : []),
              ...recalledFacts,
            ]),
          ],
          changes: Array.isArray(body.continuity?.changes) ? body.continuity.changes : (linkedSeries?.continuity?.changes || []),
          unresolved_threads: [
            ...new Set([
              ...(linkedSeries?.continuity?.unresolved_threads || []),
              ...(Array.isArray(body.continuity?.unresolved_threads) ? body.continuity.unresolved_threads : []),
              ...recalledThreads,
            ]),
          ],
          episode_payoff: String(body.continuity?.episode_payoff || ''),
          season_progression: String(body.continuity?.season_progression || linkedSeries?.seasonArc || ''),
        };

        const previousEpisodesSummary = linkedSeries?.episodes?.length
          ? linkedSeries.episodes
              .map((ep) => `Episode ${ep.episodeNumber} (${ep.title}): ${ep.summary || ep.payoff || ''}`)
              .join('\n')
          : '';

        const skillInstructions = loadFilmStorytellerSkillText();

        const systemPrompt = [
          'You are the ZeroLens Film Writer agent running the `film-storyteller` skill.',
          'Follow every rule in the Film Storyteller skill specification below, and output ONLY a single valid JSON object matching Section 14 (schema_version "1.0") with no Markdown fences.',
          skillInstructions,
        ].filter(Boolean).join('\n\n');

        const filmPrompt = [
          `OPERATION: ${operation}`,
          `FORMAT: ${format}`,
          `DELIVERY: ${delivery}${delivery === 'series' ? ` (Episode ${episodeNumber} of ${linkedSeries?.totalPlannedEpisodes || totalPlannedEpisodes}${linkedSeries?.title ? ` — "${linkedSeries.title}"` : ''})` : ''}`,
          `REQUESTED DELIVERABLE: ${deliverable}`,
          `LANGUAGE: ${language} (${writingSystem})`,
          `GENRE & TONE: ${genre} | ${tone}`,
          `AUDIENCE: ${audience}`,
          `TARGET DURATION: ${targetSeconds} seconds (~${Math.round((targetSeconds / 60) * 135)} spoken words)`,
          body.goal ? `INTENDED OUTCOME / GOAL: ${body.goal}` : '',
          `\nTOPIC / PREMISE / BRIEF:\n${storyIdea || 'Develop a focused, specific original concept and script.'}`,
          recalledContextBlock,
          body.source_material || body.memoriesSummary
            ? `\nSUPPLIED SOURCE MATERIAL (distinguish verified facts from inferences; never fabricate citations or quotes):\n${String(body.source_material || body.memoriesSummary).slice(0, 4000)}`
            : '',
          body.reference_material || body.instagramTaste
            ? `\nREFERENCE MATERIAL (extract structural principles only, never copy wording):\n${String(body.reference_material || body.instagramTaste).slice(0, 2000)}`
            : '',
          body.production_constraints ? `\nPRODUCTION CONSTRAINTS:\n${String(body.production_constraints)}` : '',
          body.required_elements ? `\nREQUIRED ELEMENTS:\n${JSON.stringify(body.required_elements)}` : '',
          body.excluded_elements ? `\nEXCLUDED ELEMENTS:\n${JSON.stringify(body.excluded_elements)}` : '',
          delivery === 'series'
            ? `\nSERIES CONTINUITY & CANON:\n- Series Title: ${linkedSeries?.title || body.seriesTitle || 'Planned Series'}\n- Planned Episodes: ${linkedSeries?.totalPlannedEpisodes || totalPlannedEpisodes} episodes (currently writing Episode ${episodeNumber})\n- Story Engine: ${linkedSeries?.storyEngine || body.storyEngine || 'Recurring investigation / character pressure'}\n- Season Arc: ${mergedContinuity.season_progression || 'Develop across episodes'}\n- Established Facts: ${mergedContinuity.established_facts.join('; ') || 'Episode 1 foundation'}\n- Unresolved Threads: ${mergedContinuity.unresolved_threads.join('; ') || 'None yet'}\n${previousEpisodesSummary ? `- Previous Episodes:\n${previousEpisodesSummary}` : ''}`
            : '',
          profile
            ? `\nCREATOR VOICE PROFILE (blend naturally where appropriate to the format):\n- Cadence: ${profile.cadence}\n- Signature phrases: ${profile.signaturePhrases.slice(0, 6).join('; ') || '—'}`
            : '',
          docChunks.length
            ? `\nUPLOADED KNOWLEDGE DOCS:\n${docChunks.map((c) => `[${c.doc}] ${c.text}`).join('\n\n')}`
            : '',
          body.currentScript || body.existing_script
            ? `\nEXISTING SCRIPT TO REVISE (preserve stable IDs and approved canon):\n${JSON.stringify(body.currentScript || body.existing_script).slice(0, 5000)}`
            : '',
          body.userInstruction || body.revision_request
            ? `\nREVISION / DIRECTION REQUEST:\n${body.userInstruction || body.revision_request}`
            : '',
          `\nReturn ONLY one JSON object adhering strictly to Section 14 schema_version "1.0":
{
  "schema_version": "1.0",
  "project_id": ${JSON.stringify(seriesId)},
  "request_id": "req-${Date.now()}",
  "status": "${format === 'documentary' ? 'research_pending' : 'complete'}",
  "format": "${format}",
  "delivery": "${delivery}",
  "deliverable": "${deliverable}",
  "title": "Working title",
  "language": "${language}",
  "assumptions": ["..."],
  "story": {
    "logline_or_question": "...",
    "audience_promise": "...",
    "central_conflict_or_uncertainty": "...",
    "theme": "...",
    "ending_or_conclusion": "..."
  },
  "characters": [
    { "id": "char-1", "name": "...", "role": "...", "goal": "...", "contradiction": "...", "arc": "..." }
  ],
  "structure": [
    { "id": "struct-1", "label": "...", "purpose": "...", "development": "...", "payoff": "...", "scene_ids": ["sc-1"] }
  ],
  "scenes": [
    {
      "id": "sc-1",
      "heading": "INT./EXT. LOCATION - DAY/NIGHT",
      "purpose": "...",
      "action": "...",
      "lines": [
        { "kind": "dialogue", "speaker": "CHARACTER", "text": "..." },
        { "kind": "narration", "speaker": "NARRATOR", "text": "..." },
        { "kind": "on_screen_text", "speaker": null, "text": "..." },
        { "kind": "sound_cue", "speaker": null, "text": "..." }
      ],
      "turn": "...",
      "estimated_duration_seconds": 30,
      "claim_ids": ["claim-1"],
      "continuity_notes": "..."
    }
  ],
  "sources": [
    { "id": "src-1", "title": "...", "locator": "...", "inspected": true, "limitations": "..." }
  ],
  "claims": [
    { "id": "claim-1", "text": "...", "source_ids": ["src-1"], "status": "verified", "scene_ids": ["sc-1"] }
  ],
  "continuity": {
    "established_facts": ["..."],
    "changes": ["..."],
    "unresolved_threads": ["..."],
    "episode_payoff": "...",
    "season_progression": "..."
  },
  "timing": {
    "spoken_word_count": 150,
    "assumed_delivery_rate": "135 wpm",
    "estimated_total_seconds": ${targetSeconds},
    "method": "Spoken word count + action beats",
    "limitations": "Estimate until table read"
  },
  "review": {
    "checks_performed": ["Foundation", "Progression", "Character/Evidence", "Experience", "Ending", "Practical fit"],
    "changes_made": ["..."],
    "remaining_issues": []
  },
  "next_actions": ["..."]
}`,
        ].filter(Boolean).join('\n');

        const rawLlm = await callScriptLLM(filmPrompt, { systemPrompt, maxTokens: 6144, temperature: 0.72 });
        const parsedLlm = parseDraftJson(rawLlm);
        const draft = normalizeFilmStorytellerDraft(parsedLlm, {
          project_id: seriesId,
          topic: storyIdea,
          format,
          delivery,
          deliverable,
          language,
          targetSeconds,
          episodeNumber,
          seriesTitle: linkedSeries?.title || body.seriesTitle || '',
          continuityInput: mergedContinuity,
          genre,
          audience,
        });

        // If delivery === 'series', automatically persist/update the series & episode continuity per user in R2 + Disk
        let savedSeries = null;
        if (delivery === 'series') {
          const sid = seriesId || `ser-${Date.now()}`;
          const seriesList = await loadSeriesStore(userId);
          const idx = seriesList.findIndex((s) => s.id === sid);
          const existingSeries = idx >= 0 ? seriesList[idx] : {
            id: sid,
            title: body.seriesTitle || draft.title.split(':')[0] || draft.title,
            format,
            genre,
            logline: draft.story?.logline_or_question || '',
            storyEngine: body.storyEngine || draft.story?.central_conflict_or_uncertainty || '',
            seasonArc: draft.continuity?.season_progression || '',
            worldRules: body.worldRules || '',
            totalPlannedEpisodes,
            characters: draft.characters || [],
            continuity: draft.continuity,
            episodes: [],
            createdAt: new Date().toISOString(),
          };

          const epEntry = {
            episodeNumber,
            title: draft.title,
            deliverable,
            status: draft.status,
            summary: draft.story?.logline_or_question || '',
            payoff: draft.continuity?.episode_payoff || draft.story?.ending_or_conclusion || '',
            draft,
            updatedAt: new Date().toISOString(),
          };
          const eps = Array.isArray(existingSeries.episodes) ? [...existingSeries.episodes] : [];
          const epIdx = eps.findIndex((e) => Number(e.episodeNumber) === episodeNumber);
          if (epIdx >= 0) eps[epIdx] = epEntry;
          else eps.push(epEntry);
          eps.sort((a, b) => Number(a.episodeNumber) - Number(b.episodeNumber));

          savedSeries = {
            ...existingSeries,
            format,
            genre,
            totalPlannedEpisodes: Number(body.totalPlannedEpisodes || existingSeries.totalPlannedEpisodes) || 6,
            logline: existingSeries.logline || draft.story?.logline_or_question || '',
            seasonArc: draft.continuity?.season_progression || existingSeries.seasonArc || '',
            characters: draft.characters?.length ? draft.characters : existingSeries.characters,
            continuity: {
              established_facts: [...new Set([...(existingSeries.continuity?.established_facts || []), ...(draft.continuity?.established_facts || [])])],
              changes: draft.continuity?.changes || [],
              unresolved_threads: draft.continuity?.unresolved_threads || [],
              episode_payoff: draft.continuity?.episode_payoff || '',
              season_progression: draft.continuity?.season_progression || existingSeries.seasonArc || '',
            },
            episodes: eps,
            updatedAt: new Date().toISOString(),
          };

          if (idx >= 0) seriesList[idx] = savedSeries;
          else seriesList.unshift(savedSeries);
          await saveSeriesStore(seriesList.slice(0, 50), userId);
          draft.project_id = savedSeries.id;
        }

        if (body.output_mode === 'json') {
          return res.json(draft);
        }

        return res.json({
          success: true,
          userId,
          data: draft,
          script: draft,
          series: savedSeries,
          skill: 'film-storyteller',
          trainedOn: {
            examples: training.examples.length,
            docs: training.docs.length,
            lessons: training.lessons.length,
            usedExamples: examples.map((e) => e.title),
            usedDocs: [...new Set(docChunks.map((c) => c.doc))],
            model: parsedLlm ? 'llm-film-storyteller' : 'film-storyteller-engine',
          },
        });
      }

      const targetSeconds = Number(body.targetSeconds) > 0 ? Number(body.targetSeconds) : 45;

      const prompt = [
        `You are Z, a script writer who writes ONLY in the voice of ${userName}. Return ONLY valid JSON, no markdown.`,
        profile ? `\nCREATOR VOICE PROFILE (learned from their own scripts):\n- Cadence: ${profile.cadence}\n- Sentences average ${profile.avgSentenceWords} words\n- Favourite opening: ${profile.signatureHookStyle}\n- Their real phrases: ${profile.signaturePhrases.join('; ') || '—'}\n- Rules: ${profile.voiceRules.join(' ')}` : '\nNo voice profile yet — write naturally and conversationally.',
        examples.length ? `\nTHE CREATOR'S OWN SCRIPTS (copy this voice, rhythm and structure — never copy their facts into a different story):\n${examples.map((e, i) => `--- Example ${i + 1}: ${e.title} ---\n${e.script.slice(0, 2500)}`).join('\n\n')}` : '',
        docChunks.length ? `\nSCRIPT KNOWLEDGE DOCS (follow these rules):\n${docChunks.map(c => `[${c.doc}] ${c.text}`).join('\n\n')}` : '',
        recentLessons.length ? `\nLESSONS FROM THE CREATOR'S EDITS (the "after" is how they actually want it):\n${recentLessons.map(l => `Before: ${l.before.slice(0, 500)}\nAfter: ${l.after.slice(0, 500)}`).join('\n\n')}` : '',
        recalledContextBlock,
        body.creatorVoice ? `\nCreator preferences: cadence=${body.creatorVoice.voiceCadence || ''}; thinking=${body.creatorVoice.thinkingStyle || ''}; phrases=${(body.creatorVoice.signaturePhrases || []).join('; ')}` : '',
        body.memoriesSummary ? `\nCreator memories (grounding only):\n${String(body.memoriesSummary).slice(0, 3000)}` : '',
        body.currentScript ? `\nCURRENT SCRIPT TO REVISE:\n${JSON.stringify(body.currentScript).slice(0, 4000)}` : '',
        `\nTASK: Write a spoken script of ~${targetSeconds} seconds (~${Math.round(targetSeconds * 2.4)} words) about:\n${storyIdea || 'the creator story'}`,
        body.userInstruction ? `Creator instruction: ${body.userInstruction}` : '',
        `\nJSON shape: {"title":"","directorNote":"1 line on choices","treatment":"","loopPayoff":"","targetDurationSec":${targetSeconds},"hooks":[{"hookText":"","badge":"","whyItWorks":""}],"beats":[{"phase":"Hook","spokenLine":"","deliveryCue":"","visualCutaway":"","durationSec":5,"teleprompterPhrases":[{"words":"exact 3-6 spoken words","pitch":"pitch up|warm|steady|drop","cue":"eye lock|lean in|0.4s pause","pauseMs":300,"emphasisWords":["key"]}]}],"whyThisWorks":""}`,
        'Beats must sum to about the target seconds. Every spokenLine must sound sayable out loud in the creator voice above. Break each beat cleanly into teleprompterPhrases (3-6 words per breath line; concatenated words must match spokenLine verbatim, with short bracket-ready pitch/delivery cues).',
      ].filter(Boolean).join('\n');

      const llmDraft = parseDraftJson(await callScriptLLM(prompt));
      const draft = (llmDraft && Array.isArray(llmDraft.beats)) ? llmDraft : buildLocalDraft(storyIdea, targetSeconds, { ...training, profile }, examples, userName);
      draft.targetDurationSec = draft.targetDurationSec || targetSeconds;
      return res.json({ success: true, userId, data: draft, script: draft, trainedOn: { examples: training.examples.length, docs: training.docs.length, lessons: training.lessons.length, usedExamples: examples.map(e => e.title), usedDocs: [...new Set(docChunks.map(c => c.doc))], model: llmDraft ? 'llm' : 'local-voice-engine' } });
    } catch (err) {
      console.error('[EDITS-API] script-brain error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // Legacy template handler kept below is unreachable; the trained handler above answers first.
  router.post('/script-brain-legacy-template', async (req, res) => {
    try {
      const body = req.body || {};
      const storyIdea = String(body.storyIdea || body.topic || '').trim();
      const targetSeconds = [30, 45, 60, 90, 120].includes(Number(body.targetSeconds)) ? Number(body.targetSeconds) : 45;
      const userName = String(body.userName || 'Creator');

      // Generate structured storytelling beats
      const defaultBeats = [
        {
          id: 1,
          label: 'Hook',
          phase: 'Hook',
          tone: 'tension',
          duration: '5s',
          durationSec: 5,
          start: 0,
          end: 5,
          spokenLine: `Stop doing ${storyIdea ? `this with "${storyIdea}"` : 'content the hard way'}. Watch this.`,
          script: `Stop doing ${storyIdea ? `this with "${storyIdea}"` : 'content the hard way'}. Watch this.`,
          deliveryCue: 'Look straight at lens, high energy, immediate punch',
          visualCutaway: 'Pop-up badge with warning icon + kinetic text',
        },
        {
          id: 2,
          label: 'Mechanism',
          phase: 'Mechanism',
          tone: 'proof',
          duration: '10s',
          durationSec: 10,
          start: 5,
          end: 15,
          spokenLine: `The exact bottleneck isn't effort—it's how the narrative is sequenced from raw thought to finished cut.`,
          script: `The exact bottleneck isn't effort—it's how the narrative is sequenced from raw thought to finished cut.`,
          deliveryCue: 'Lean in slightly, deliberate breakdown pacing',
          visualCutaway: 'Split screen diagram showing legacy flow vs. automated loop',
        },
        {
          id: 3,
          label: 'Turn',
          phase: 'Turn',
          tone: 'shift',
          duration: '15s',
          durationSec: 15,
          start: 15,
          end: 30,
          spokenLine: `When you lock your tonality first, every frame, caption, and cut aligns automatically without second-guessing.`,
          script: `When you lock your tonality first, every frame, caption, and cut aligns automatically without second-guessing.`,
          deliveryCue: 'Warm smile, confident revelation',
          visualCutaway: 'Animated paper card floating in 3D perspective with neon accent',
        },
        {
          id: 4,
          label: 'Payoff',
          phase: 'Payoff',
          tone: 'action',
          duration: '15s',
          durationSec: 15,
          start: 30,
          end: 45,
          spokenLine: `That's how one creator outputs ten viral stories in the time others spend on a single draft.`,
          script: `That's how one creator outputs ten viral stories in the time others spend on a single draft.`,
          deliveryCue: 'Direct callout, decisive final delivery',
          visualCutaway: 'Impact badge + final brand lockup',
        },
      ];

      return res.json({
        success: true,
        script: {
          title: storyIdea ? `${storyIdea} — Director Cut` : 'Viral Explainer Reel',
          targetSeconds,
          hooks: [
            `Stop doing ${storyIdea || 'this'} the old way.`,
            `The truth about ${storyIdea || 'video edits'} nobody admits.`,
            `Here's how I completely changed my workflow in 45 seconds.`,
          ],
          beats: defaultBeats,
          creator: userName,
        },
      });
    } catch (err) {
      console.error('[EDITS-API] script-brain error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 4. Brand Profile & Gallery Sync (/api/you/*)
  // ──────────────────────────────────────────────────────────────────────────
  router.get('/you/brand-profile', (req, res) => {
    try {
      if (fs.existsSync(CREATOR_CONTEXT_FILE)) {
        const data = JSON.parse(fs.readFileSync(CREATOR_CONTEXT_FILE, 'utf8'));
        return res.json({ success: true, data: data.brandProfile || data });
      }
      return res.json({
        success: true,
        data: {
          websiteUrl: 'https://zerolens.in',
          brandName: 'ZeroLens',
          tonality: 'editorial_warm',
          colors: ['#141414', '#ECEAE3', '#E4491B'],
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/you/brand-profile', async (req, res) => {
    try {
      const { url } = req.body || {};
      const targetUrl = url || 'https://zerolens.in';
      let aiProfile = null;
      try {
        const raw = await callMetaChat({
          model: 'muse-wonder-1.0',
          systemPrompt: 'Analyze a creator or brand URL and return ONLY valid JSON: {"title":"","description":"","tonality":"editorial_warm","colors":["#0A0B0E","#D5FF40","#FFFFFF","#14161D"]}',
          userPrompt: `Analyze brand identity and aesthetic for URL: ${targetUrl}`,
          maxTokens: 1024,
          reasoningEffort: 'low',
        });
        aiProfile = parseJsonFromText(raw);
      } catch (_) {}

      return res.json({
        success: true,
        data: {
          websiteUrl: targetUrl,
          title: aiProfile?.title || 'ZeroLens Editorial Studio',
          description: aiProfile?.description || 'High craft creator studio with tactile tonality and Meta AI director.',
          tonality: aiProfile?.tonality || 'editorial_warm',
          colors: Array.isArray(aiProfile?.colors) && aiProfile.colors.length ? aiProfile.colors : ['#0A0B0E', '#D5FF40', '#FFFFFF', '#14161D'],
          analyzedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/you/gallery-sync', (req, res) => {
    try {
      if (fs.existsSync(CREATOR_CONTEXT_FILE)) {
        const data = JSON.parse(fs.readFileSync(CREATOR_CONTEXT_FILE, 'utf8'));
        return res.json({ success: true, galleryClips: data.galleryClips || [] });
      }
      return res.json({ success: true, galleryClips: [] });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/you/gallery-sync', (req, res) => {
    try {
      const { galleryClips } = req.body || {};
      let data = {};
      if (fs.existsSync(CREATOR_CONTEXT_FILE)) {
        try { data = JSON.parse(fs.readFileSync(CREATOR_CONTEXT_FILE, 'utf8')); } catch (_) {}
      }
      data.galleryClips = galleryClips || [];
      fs.writeFileSync(CREATOR_CONTEXT_FILE, JSON.stringify(data, null, 2), 'utf8');
      return res.json({ success: true, count: data.galleryClips.length });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/you/voice-brain', (req, res) => {
    try {
      let rawBank = '';
      if (fs.existsSync(PERSONAL_MD_FILE)) {
        rawBank = fs.readFileSync(PERSONAL_MD_FILE, 'utf8');
      }
      return res.json({
        success: true,
        voiceNotes: rawBank,
        hasArchive: Boolean(rawBank),
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/you/voice-brain', async (req, res) => {
    try {
      const { text, audioTranscript, title } = req.body || {};
      const note = text || audioTranscript || '';
      if (note && fs.existsSync(PERSONAL_MD_FILE)) {
        fs.appendFileSync(PERSONAL_MD_FILE, `\n\n### ${title || 'Captured Note'} (${new Date().toLocaleDateString()})\n${note}`, 'utf8');
      }

      let aiMem = null;
      if (note.trim()) {
        try {
          const raw = await callMetaChat({
            model: 'muse-wonder-1.0',
            systemPrompt: 'You are Zee, a personal story memory analyst. Return ONLY valid JSON: {"category":"insight","title":"","zeeAnalysis":"","followUpQuestion":"","emotionTone":"","tags":["","",""],"reelHookIdea":""}',
            userPrompt: `Creator note (${title || 'Untitled'}):\n${note}`,
            maxTokens: 1024,
            reasoningEffort: 'low',
          });
          aiMem = parseJsonFromText(raw);
        } catch (err) {
          console.warn('[EDITS-API] voice-brain Meta fallback:', err.message);
        }
      }

      return res.json({
        success: true,
        memory: {
          category: aiMem?.category || 'insight',
          title: aiMem?.title || title || 'Creator Story Moment',
          story: note,
          zeeAnalysis: aiMem?.zeeAnalysis || 'Perceptive insight into storytelling rhythm and personal voice.',
          followUpQuestion: aiMem?.followUpQuestion || 'How does this moment shape your core mission for this season?',
          emotionTone: aiMem?.emotionTone || 'Authentic and focused',
          tags: Array.isArray(aiMem?.tags) && aiMem.tags.length ? aiMem.tags : ['craft', 'director', 'story'],
          reelHookIdea: aiMem?.reelHookIdea || `Here is the one thing about ${title || 'creating'} that changed everything for me.`,
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 4b. Wonder Storyboard Generation (/api/generate) — Meta muse-wonder-1.0
  // ──────────────────────────────────────────────────────────────────────────
  const buildFallbackBeats = (topic, totalSeconds = 15) => {
    const cleanTopic = String(topic || 'ZeroEdits Story').trim();
    const beatCount = totalSeconds >= 30 ? 5 : 4;
    const step = +(totalSeconds / beatCount).toFixed(1);
    const phases = [
      { label: 'THE HOOK', tone: 'tension', camera: 'Snap Zoom 1.18x', motion: 'Spring Scale Kinetic Pop' },
      { label: 'THE PROBLEM', tone: 'proof', camera: 'Slow Push-In', motion: 'Split Card Slide-Up' },
      { label: 'THE MECHANISM', tone: 'shift', camera: 'Dynamic Pan', motion: 'Neon Highlight Sweep' },
      { label: 'THE BREAKTHROUGH', tone: 'action', camera: 'Locked Center', motion: '3D Card Flip & Glow' },
      { label: 'THE PAYOFF', tone: 'action', camera: 'Punch Out', motion: 'Final Brand Lockup' },
    ];
    return Array.from({ length: beatCount }, (_, idx) => {
      const p = phases[idx] || phases[phases.length - 1];
      const start = +(idx * step).toFixed(1);
      const end = idx === beatCount - 1 ? totalSeconds : +((idx + 1) * step).toFixed(1);
      const durNum = +(end - start).toFixed(1);
      return {
        id: idx + 1,
        label: p.label,
        start,
        end,
        durNum,
        duration: `${durNum}s`,
        headline: idx === 0 ? cleanTopic.slice(0, 48).toUpperCase() : `${p.label}: ${cleanTopic.slice(0, 32)}`,
        script:
          idx === 0
            ? `Most people get "${cleanTopic}" completely backwards. Watch what happens when you flip the sequence.`
            : idx === 1
            ? `The real bottleneck isn't speed—it's how each visual beat connects to the spoken hook.`
            : idx === 2
            ? `By locking the narrative rhythm first, every frame and kinetic callout lands with precision.`
            : `That is how you turn "${cleanTopic}" into a high-retention vertical reel in seconds.`,
        visualDesc: `${p.motion} on dark obsidian #0A0B0E stage with #D5FF40 neon lime accents`,
        motion: p.motion,
        camera: p.camera,
        tone: p.tone,
      };
    });
  };

  router.post('/ai-decide', async (req, res) => {
    return handleAiDecide(req, res, deps);
  });

  router.get('/edits/jobs/:jobId', (req, res) => {
    const job = EDITS_ASYNC_JOBS.get(req.params.jobId);
    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found or expired. Please retry.',
      });
    }
    return res.json({
      success: true,
      jobId: job.jobId,
      stage: job.stage,
      status: job.status,
      httpStatus: job.httpStatus,
      result: job.result,
      error: job.error,
      elapsedMs: (job.status === 'running' ? Date.now() : job.updatedAt) - job.createdAt,
      timings: job.timings,
    });
  });

  router.post('/generate', async (req, res, next) => {
    try {
      const body = req.body || {};
      // Pass through to Veo/Omni if this is an image-to-video or model-specific request from another studio
      if (body.image || body.model || body.motionPrompt || body.nodeId) {
        return next();
      }
      if (isAsyncJobRequest(req) && body.chainSilentAnimation === true &&
          body.voiceEnabled === false && body.voiceoverEnabled === false && body.soundEffectsEnabled === false) {
        return runAsyncEditsJob(req, res, 'storyboard', async (jobReq, jobRes, job) => {
          const capture = () => ({
            statusCode: 200, payload: null,
            status(code) { this.statusCode = code; return this; },
            json(payload) { this.payload = payload; return this; },
          });
          const plan = capture();
          await handleGenerateStoryboard(jobReq, plan, deps);
          job.timings = { storyboardMs: Date.now() - job.createdAt };
          if (!plan.payload?.success) return jobRes.status(plan.statusCode || 500).json(plan.payload);
          const data = plan.payload.data;
          const duration = parseFloat(data.timing || body.timing) || 15;
          const beats = data.beats.map(b => ({ ...b, tone: b.tone || 'tension', motionBeats: b.motionBeats ?? b.motion_beats }));
          const format = data.format || body.format;
          const storyboard = { ...data.storyboard, duration, beats, format, theme: data.theme,
            characterBible: data.characterBible || data.storyboard?.characterBible || null };
          job.stage = 'animation';
          const codeStart = Date.now();
          const code = capture();
          const codeReq = Object.create(jobReq);
          codeReq.body = { storyboard, beats, duration, timing: Math.round(duration) + 's',
            format, engine: body.engine, theme: data.theme, topic: body.prompt };
          try {
            await handleGenerateSparkCode(codeReq, code, deps);
          } catch (err) {
            code.payload = { success: false, error: err.message };
          }
          job.timings.animationMs = Date.now() - codeStart;
          return jobRes.json({ ...plan.payload, animationResult: code.payload || { success: false, error: 'Animation generation returned no result.' }, timings: job.timings });
        });
      }
      if (isAsyncJobRequest(req)) {
        return runAsyncEditsJob(req, res, 'generate', (jobReq, jobRes) =>
          handleGenerateStoryboard(jobReq, jobRes, deps)
        );
      }
      return await handleGenerateStoryboard(req, res, deps);
    } catch (err) {
      console.error('[EDITS-API] /generate error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 5. Code Generation & Spark Live Runner (/api/code) — Meta muse-spark-1.3
  // ──────────────────────────────────────────────────────────────────────────
  // Visual direction per template/format. The client always sends `format`
  // (clay3d, paperCard, anime, …) — it must steer the generated animation,
  // otherwise every template renders as the same caption card.
  const FORMAT_DIRECTIONS = {
    clay3d: 'CLAY 3D (plasticine stop-motion): warm cream world (#FBE8D3 bg, #FFFDF7 clay cards, coral #E76F51 + amber #F4A261 accents, ink #2B2118). Every beat MUST show a tactile clay scene built from soft rounded shapes: a blobby clay character (big rounded body, simple eyes/mouth, matte radial-gradient shading, thick soft shadow) plus clay props matching the beat, all with chunky rounded corners (borderRadius 36-60), squash-and-stretch bounce, and STEPPED stop-motion movement (quantize motion time to 8fps steps, e.g. Math.floor(currentTime*8)/8). No dark backgrounds, no neon lime.',
    paperCard: 'PAPER CARD: warm paper world (#F4EFE6 bg, #FFFEFB torn-edge cards, ink #1C1A17, deep green #2D4A43 + lime accents), layered paper shadows, slight card rotations, print-like typography.',
    paperCut: 'PAPER CUT diorama: layered cut-paper scenery (#F8FAFC sky layers, deep green #2D4A43, lime #D5FF40 accents), flat layered shapes with paper-drop shadows sliding at different speeds (parallax), scissor-cut edges.',
    blackNeon: 'BLACK NEON: pure black bg, neon cyan #00F0FF + lime glow, glowing borders/text-shadow, high contrast, subtle scanline energy.',
    anime: 'ANIME: dark #181824 world, cel-shaded bold shapes, hot pink #FF3366 accent, speed lines and impact-frame flashes on beat changes, chunky Impact-style headlines.',
    glass: 'GLASS: deep slate #1E1E2E world, frosted glass cards (rgba(255,255,255,0.12) + backdrop blur look via layered translucency), sky #64B5F6 accents, soft floating motion.',
    minimal: 'MINIMAL EDITORIAL: clean off-white #F7F7F2 bg, ink #111111, white cards, one accent colour, generous whitespace, quiet fades — no bounce, no glow.',
    procedural: 'PROCEDURAL: generative-math look — animated gradient meshes, orbiting particles/grids driven by deterministic functions of currentTime, indigo #1E1B4B + orange #F97316 + cyan #00F0FF.',
    cutout: 'CUTOUT: bold codebase-animation look on obsidian #0A0B0E with lime #D5FF40 + yellow #FFE600 + cyan #00D9FF, punchy pop-up cards, kinetic words, sticker-style cutout shapes with thick outlines.',
    imageStory: 'IMAGE STORYTELLER: cinematic dusk palette (#16193B, plum #9E4F6E, warm #FFE17D), full-bleed illustrated scene panels per beat with slow Ken Burns drift, film-grain vignette, elegant serif-ish headlines.',
    gallery: 'GALLERY B-ROLL: photo-led scenes — large framed visual panels that swap per beat on obsidian, lime #D5FF40 accents, captions as lower-third bars.',
    storyExplainer: 'YAPPING EXPLAINER: high-energy talking-head companion graphics on dark #14182B, lime #D5FF40 + yellow #FFE600 pop-up cards, 3-second visual bursts per beat, big kinetic words.',
    auto: 'AI DECIDES: pick the visual world that best fits the topic, but keep it ONE consistent world for the whole reel (not a mix).',
  };
  const directionForFormat = (format) => FORMAT_DIRECTIONS[String(format || 'auto')] || FORMAT_DIRECTIONS.auto;

  const buildDynamicSparkComponent = ({ topic, duration, beats, format = 'auto' }) => {
    const safeBeats = Array.isArray(beats) && beats.length > 0
      ? beats.map((b, i) => ({
          id: i + 1,
          label: String(b.label || `BEAT ${i + 1}`),
          headline: String(b.headline || b.label || topic || `SCENE ${i + 1}`),
          script: String(b.script || b.spokenLine || ''),
          visualDesc: String(b.visualDesc || ''),
          motion: String(b.motion || 'Spring Pop'),
          camera: String(b.camera || '1.1x Push'),
          start: Number(b.start) || 0,
          end: Number(b.end) || duration,
        }))
      : buildFallbackBeats(topic, duration);

    const serializedBeats = JSON.stringify(safeBeats);
    const serializedTopic = JSON.stringify(String(topic || 'ZeroLens AI Edits'));

    // Fallback template follows the selected format too — clay must look like
    // clay, not like the default caption card.
    const darkBase = { bg: '#0A0B0E', ink: '#FFFFFF', sub: '#C0C2B8', card: '#14161D', border: '#2A2E3D', accent: '#D5FF40', onAccent: '#0A0B0E', accentSoft: 'rgba(213,255,64,0.45)', glow: 'radial-gradient(circle at 80% 18%, rgba(213, 255, 64, 0.16) 0%, rgba(20, 22, 29, 0.92) 52%, #0A0B0E 100%)', font: "'Poppins', 'Montserrat', sans-serif", radius: 44 };
    const palettes = {
      clay3d: { bg: '#FBE8D3', ink: '#2B2118', sub: '#8A6D5C', card: '#FFFDF7', border: '#14161D', accent: '#E76F51', onAccent: '#FFFDF7', accentSoft: 'rgba(231,111,81,0.4)', glow: 'radial-gradient(circle at 80% 18%, rgba(244, 162, 97, 0.35) 0%, rgba(251,232,211,0) 55%)', font: "'Montserrat', 'Poppins', sans-serif", radius: 48 },
      paperCard: { bg: '#F4EFE6', ink: '#1C1A17', sub: '#6B6257', card: '#FFFEFB', border: '#D8CDBB', accent: '#2D4A43', onAccent: '#FFFFFF', accentSoft: 'rgba(45,74,67,0.35)', glow: 'radial-gradient(circle at 80% 18%, rgba(213,255,64,0.20) 0%, rgba(244,239,230,0) 55%)', font: "'Poppins', 'Montserrat', sans-serif", radius: 28 },
      paperCut: { bg: '#F8FAFC', ink: '#1C1A17', sub: '#5C665F', card: '#FFFFFF', border: '#C9D4CE', accent: '#2D4A43', onAccent: '#FFFFFF', accentSoft: 'rgba(45,74,67,0.35)', glow: 'radial-gradient(circle at 80% 18%, rgba(213,255,64,0.25) 0%, rgba(248,250,252,0) 55%)', font: "'Poppins', 'Montserrat', sans-serif", radius: 28 },
      minimal: { bg: '#F7F7F2', ink: '#111111', sub: '#6E6E66', card: '#FFFFFF', border: '#E3E3DA', accent: '#111111', onAccent: '#FFFFFF', accentSoft: 'rgba(17,17,17,0.25)', glow: 'none', font: "'Poppins', 'Montserrat', sans-serif", radius: 24 },
      blackNeon: { ...darkBase, accent: '#00F0FF', onAccent: '#00181C', accentSoft: 'rgba(0,240,255,0.4)', glow: 'radial-gradient(circle at 80% 18%, rgba(0, 240, 255, 0.18) 0%, rgba(10,11,14,0) 55%)' },
      anime: { ...darkBase, bg: '#181824', card: '#222238', border: '#3A3A55', accent: '#FF3366', onAccent: '#FFFFFF', accentSoft: 'rgba(255,51,102,0.4)', glow: 'radial-gradient(circle at 80% 18%, rgba(255, 51, 102, 0.20) 0%, rgba(24,24,36,0) 55%)' },
      glass: { ...darkBase, bg: '#1E1E2E', card: 'rgba(255,255,255,0.10)', border: 'rgba(255,255,255,0.22)', accent: '#64B5F6', onAccent: '#0B1520', accentSoft: 'rgba(100,181,246,0.4)', glow: 'radial-gradient(circle at 80% 18%, rgba(100, 181, 246, 0.20) 0%, rgba(30,30,46,0) 55%)' },
    };
    const palette = palettes[String(format)] || darkBase;
    const isClay = String(format) === 'clay3d';
    const clayVars = isClay
      ? '  const clayT = Math.floor(currentTime * 8) / 8;\n  const squashY = 1 + Math.sin(clayT * 5) * 0.05;\n  const bobY = Math.abs(Math.sin(clayT * 5)) * -16;\n'
      : '';
    // Deterministic motion helpers (HyperFrames rule: everything visible is a
    // function of timeline time) so even this guaranteed fallback ANIMATES —
    // camera punch-in, eased entrances/exits and ambient floating shapes —
    // instead of reading as static text popping.
    const motionVars = [
      '  const clamp01 = (v) => Math.max(0, Math.min(1, v));',
      '  const easeOutBack = (t) => { const c = 1.70158; const u = clamp01(t) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };',
      '  const beatT = Math.max(0, currentTime - (beat.start || 0));',
      '  const enter = easeOutBack(clamp01(beatT / 0.45));',
      '  const exitFade = clamp01((beatSpan - beatT) / 0.3);',
      '  const camZoom = 1 + beatProgress * 0.05;',
      '  const floatAt = (i, sp, amp) => Math.sin(currentTime * sp + i * 1.93) * amp;',
    ].join('\n') + '\n';
    const ambientShapes = [
      '{[0, 1, 2, 3, 4, 5].map((i) => (',
      '  <div key={i} style={{',
      '    position: "absolute",',
      '    left: `${8 + (i * 16) % 78}%`,',
      '    top: `${10 + (i * 23) % 62}%`,',
      '    width: 54 + (i % 3) * 38,',
      '    height: 54 + (i % 3) * 38,',
      `    borderRadius: i % 2 ? "50%" : "${palette.radius / 2}px",`,
      `    border: \`4px solid ${palette.accentSoft}\`,`,
      '    transform: `translateY(${floatAt(i, 0.9 + i * 0.13, 26)}px) rotate(${currentTime * (i % 2 ? 14 : -11) + i * 40}deg)`,',
      '    opacity: 0.55,',
      '    pointerEvents: "none"',
      '  }} />',
      '))}',
      `<div style={{ position: "absolute", right: -140, top: "34%", width: 420, height: 420, borderRadius: "50%", border: \`6px dashed ${palette.accentSoft}\`, transform: \`rotate(\${currentTime * 9}deg)\`, opacity: 0.5, pointerEvents: "none" }} />`,
    ].join('\n        ');
    const clayScene = isClay ? [
      '<div style={{ position: "relative", width: "100%", height: 470, background: "linear-gradient(180deg, #FFE7C7 0%, #FBD9AE 70%, #F4C48B 100%)", borderRadius: 48, border: "6px solid #14161D", overflow: "hidden", boxShadow: "0 30px 60px rgba(90, 50, 20, 0.35)" }}>',
      '  <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 120, background: "#E9A05B", borderTop: "6px solid #14161D" }} />',
      '  <div style={{ position: "absolute", bottom: 88, left: "50%", transform: `translateX(-50%) translateY(${bobY}px) scale(${2 - squashY}, ${squashY})`, width: 250, height: 235, background: "radial-gradient(circle at 34% 28%, #FFE066 0%, #FFD23F 55%, #F0B429 100%)", borderRadius: "46% 54% 52% 48% / 55% 55% 45% 45%", border: "8px solid #14161D", boxShadow: "10px 16px 0 rgba(0,0,0,0.18)" }}>',
      '    <div style={{ position: "absolute", top: 62, left: 46, width: 44, height: 54, background: "#FFFFFF", borderRadius: 99, border: "5px solid #14161D" }}><div style={{ position: "absolute", bottom: 8, left: "50%", transform: "translateX(-50%)", width: 18, height: 24, background: "#14161D", borderRadius: 99 }} /></div>',
      '    <div style={{ position: "absolute", top: 62, right: 46, width: 44, height: 54, background: "#FFFFFF", borderRadius: 99, border: "5px solid #14161D" }}><div style={{ position: "absolute", bottom: 8, left: "50%", transform: "translateX(-50%)", width: 18, height: 24, background: "#14161D", borderRadius: 99 }} /></div>',
      '    <div style={{ position: "absolute", bottom: 44, left: "50%", transform: "translateX(-50%)", width: 74, height: 34, borderBottom: "7px solid #14161D", borderRadius: "0 0 60px 60px" }} />',
      '  </div>',
      '  <div style={{ position: "absolute", top: 26, right: 30, background: "#E76F51", color: "#FFFDF7", border: "5px solid #14161D", borderRadius: 999, padding: "10px 22px", fontSize: 22, fontWeight: 800 }}>{beat.visualDesc ? "CLAY SCENE" : "CLAY 3D"}</div>',
      '</div>',
    ].join('\n        ') : '';

    return `import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Zap, ArrowUpRight, Layers, Play } from 'lucide-react';

const BEATS = ${serializedBeats};
const TOPIC = ${serializedTopic};

export default function SparkStoryReel({ currentTime = 0, duration = ${duration} }) {
  const totalDur = duration > 0 ? duration : ${duration};
  const progress = Math.min(1, Math.max(0, currentTime / totalDur));
  const activeIndex = Math.min(
    BEATS.length - 1,
    Math.max(
      0,
      BEATS.findIndex((b) => currentTime >= b.start && currentTime <= b.end) !== -1
        ? BEATS.findIndex((b) => currentTime >= b.start && currentTime <= b.end)
        : Math.floor(progress * BEATS.length)
    )
  );
  const beat = BEATS[activeIndex] || BEATS[0];
  const beatSpan = Math.max(0.5, (beat.end || totalDur) - (beat.start || 0));
  const beatProgress = Math.min(1, Math.max(0, (currentTime - (beat.start || 0)) / beatSpan));
  const words = String(beat.script || '').split(/\\s+/).filter(Boolean);
  const activeWordIdx = Math.min(words.length - 1, Math.floor(beatProgress * words.length));
${motionVars}${clayVars}  return (
    <div style={{
      width: '1080px',
      height: '1920px',
      position: 'relative',
      backgroundColor: '${palette.bg}',
      color: '${palette.ink}',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '84px 64px',
      fontFamily: "${palette.font}"
    }}>
      {/* Ambient Glow */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: '${palette.glow}',
        pointerEvents: 'none'
      }} />

      {/* Ambient animated shapes — continuous deterministic motion */}
        ${ambientShapes}

      {/* Top HUD Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '14px',
          fontSize: '24px',
          fontWeight: 800,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: '${palette.onAccent}',
          backgroundColor: '${palette.accent}',
          padding: '14px 28px',
          borderRadius: '999px',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.25)'
        }}>
          <Sparkles size={26} />
          <span>{beat.label} • {activeIndex + 1}/{BEATS.length}</span>
        </div>
        <div style={{
          fontSize: '24px',
          fontWeight: 700,
          color: '${palette.sub}',
          backgroundColor: '${palette.card}',
          border: '2px solid ${palette.border}',
          padding: '12px 24px',
          borderRadius: '999px'
        }}>
          {currentTime.toFixed(1)}s / {totalDur}s
        </div>
      </div>

      {/* Center Kinetic Story Stage */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '42px',
        zIndex: 10,
        transform: \`scale(\${camZoom.toFixed(3)})\`
      }}>
        ${clayScene}
        <div style={{
          width: '100%',
          backgroundColor: '${palette.card}',
          border: '3px solid ${palette.border}',
          borderRadius: '${palette.radius}px',
          padding: '64px 52px',
          boxShadow: '0 36px 80px rgba(0, 0, 0, 0.65)',
          opacity: Math.max(0, Math.min(enter, exitFade)),
          transform: \`scale(\${((0.96 + Math.sin(beatProgress * Math.PI) * 0.04) * (0.72 + 0.28 * enter)).toFixed(3)}) translateY(\${((1 - enter) * 70).toFixed(1)}px)\`
        }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '22px',
            color: '${palette.accent}',
            fontWeight: 800,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            marginBottom: '28px'
          }}>
            <Zap size={24} />
            <span>{beat.camera} • {beat.motion}</span>
          </div>

          <h1 style={{
            fontSize: '68px',
            lineHeight: 1.08,
            fontWeight: 900,
            margin: '0 0 36px 0',
            letterSpacing: '-0.02em',
            color: '${palette.ink}',
            textTransform: 'uppercase'
          }}>
            {beat.headline || TOPIC}
          </h1>

          {/* Karaoke Active Word Highlighting */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '14px',
            marginTop: '16px'
          }}>
            {words.map((word, wIdx) => {
              const isCurrent = wIdx === activeWordIdx;
              const isPast = wIdx < activeWordIdx;
              return (
                <span
                  key={wIdx}
                  style={{
                    fontSize: '40px',
                    fontWeight: 800,
                    padding: '6px 16px',
                    borderRadius: '16px',
                    backgroundColor: isCurrent ? '${palette.accent}' : 'transparent',
                    color: isCurrent ? '${palette.onAccent}' : isPast ? '${palette.ink}' : '${palette.sub}',
                    transition: 'all 0.12s ease'
                  }}
                >
                  {word}
                </span>
              );
            })}
          </div>
        </div>

        {/* Visual Direction Pill */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          backgroundColor: '${palette.card}',
          border: '2px solid ${palette.border}',
          borderRadius: '28px',
          padding: '28px 36px',
          color: '${palette.sub}',
          fontSize: '24px',
          fontWeight: 600
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <Layers size={28} color="${palette.accent}" />
            <span>{beat.visualDesc}</span>
          </div>
          <ArrowUpRight size={30} color="${palette.accent}" />
        </div>
      </div>

      {/* Timeline Scrubber Bar */}
      <div style={{ zIndex: 10, width: '100%' }}>
        <div style={{
          display: 'flex',
          gap: '12px',
          marginBottom: '20px'
        }}>
          {BEATS.map((b, idx) => {
            const active = idx === activeIndex;
            const done = idx < activeIndex;
            return (
              <div
                key={idx}
                style={{
                  flex: 1,
                  height: '12px',
                  borderRadius: '999px',
                  backgroundColor: active ? '${palette.accent}' : done ? '${palette.accentSoft}' : '${palette.border}'
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}`;
  };

  // LLM-generated TSX must be parse-checked before it reaches the preview:
  // one bad token ("Unexpected token, expected ','") otherwise kills the whole
  // render with no recovery. Repair the common faults, validate with the
  // TypeScript parser when available, and let the caller fall back if invalid.
  const repairSparkCode = (code) => {
    let cleaned = String(code || '')
      .replace(/^```(?:tsx|jsx|typescript|javascript)?\s*/i, '')
      .replace(/\s*```\s*$/i, '')
      .replace(/[“”„]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(new RegExp('[\\u200B-\\u200D\\uFEFF]', 'g'), '')
      .trim();
    if (cleaned && !/\bimport\s+React\b/.test(cleaned)) {
      cleaned = `import React from 'react';\n${cleaned}`;
    }
    return cleaned;
  };

  // Structural scanner: catches unterminated '...' / "..." strings (a raw
  // newline inside one), unterminated templates/comments, and unbalanced
  // delimiters. Runs even when the TS parser is present, as a second opinion.
  const structuralSyntaxError = (code) => {
    const stack = []; // { ch: '{'|'('|']' ... } delimiters and template markers
    let mode = 'code'; // code | single | double | template | lineComment | blockComment
    let line = 1;
    let prev = ''; // last significant char seen in code mode (for quote context)
    for (let i = 0; i < code.length; i++) {
      const ch = code[i];
      const next = code[i + 1];
      if (ch === '\n') {
        line++;
        if (mode === 'single' || mode === 'double') return `Unterminated string constant at line ${line - 1}`;
        if (mode === 'lineComment') mode = 'code';
        continue;
      }
      if (mode === 'lineComment') continue;
      if (mode === 'blockComment') { if (ch === '*' && next === '/') { mode = 'code'; i++; } continue; }
      if (mode === 'single' || mode === 'double') {
        if (ch === '\\') { i++; continue; }
        if ((mode === 'single' && ch === "'") || (mode === 'double' && ch === '"')) { mode = 'code'; prev = ch; }
        continue;
      }
      if (mode === 'template') {
        if (ch === '\\') { i++; continue; }
        if (ch === '`') { mode = 'code'; prev = ch; continue; }
        if (ch === '$' && next === '{') { stack.push('`{'); mode = 'code'; i++; }
        continue;
      }
      // mode === 'code'
      if (ch === '/' && next === '/') { mode = 'lineComment'; i++; continue; }
      if (ch === '/' && next === '*') { mode = 'blockComment'; i++; continue; }
      // A quote only opens a string in expression context. After a letter,
      // digit or closing delimiter it is JSX text / an apostrophe (Don't).
      const quoteContext = prev === '' || '=({[,;:!&|?+-*/%<>~^'.includes(prev);
      if (ch === "'" && quoteContext) { mode = 'single'; prev = ch; continue; }
      if (ch === '"' && quoteContext) { mode = 'double'; prev = ch; continue; }
      if (ch === '`' && quoteContext) { mode = 'template'; prev = ch; continue; }
      if (ch === '{' || ch === '(' || ch === '[') { stack.push(ch); prev = ch; continue; }
      if (ch === '}' || ch === ')' || ch === ']') {
        const top = stack[stack.length - 1];
        if (ch === '}' && top === '`{') { stack.pop(); mode = 'template'; prev = ch; continue; }
        const open = ch === '}' ? '{' : ch === ')' ? '(' : '[';
        if (top !== open) return `Unbalanced '${ch}' at line ${line}`;
        stack.pop();
        prev = ch;
        continue;
      }
      if (!/\s/.test(ch)) prev = ch;
    }
    if (mode === 'single' || mode === 'double') return 'Unterminated string constant at end of file';
    if (mode === 'template') return 'Unterminated template string at end of file';
    if (mode === 'blockComment') return 'Unterminated comment at end of file';
    if (stack.length) return 'Unbalanced braces/parens — code looks truncated';
    return null;
  };

  let tsModulePromise = null;
  const sparkCodeSyntaxError = async (code) => {
    // The TypeScript parser runs FIRST — it is a real parser and understands
    // regex literals, JSX text apostrophes and template nesting. The cheap
    // structural scanner is only a fallback for when TS cannot load at all:
    // it cannot see regex literals (e.g. /["']/g or /\{/), so running it first
    // was false-rejecting valid Spark code and forcing the text-only fallback.
    try {
      tsModulePromise = tsModulePromise || import('typescript');
      const mod = await tsModulePromise;
      const ts = mod.default || mod;
      const result = ts.transpileModule(code, {
        fileName: 'animation.tsx',
        reportDiagnostics: true,
        compilerOptions: {
          jsx: ts.JsxEmit.React,
          target: ts.ScriptTarget.ES2020,
          module: ts.ModuleKind.CommonJS,
        },
      });
      const errors = (result.diagnostics || []).filter((d) => d.category === ts.DiagnosticCategory.Error);
      if (!errors.length) return null;
      const d = errors[0];
      const msg = typeof d.messageText === 'object' ? d.messageText.messageText : String(d.messageText);
      if (typeof d.start === 'number' && d.file) {
        const pos = d.file.getLineAndCharacterOfPosition(d.start);
        return `${msg} at line ${pos.line + 1}:${pos.character + 1}`;
      }
      return msg;
    } catch {
      // TS parser unavailable — fall back to the structural scanner so broken
      // code is still caught, and never block generation harder than that.
      return structuralSyntaxError(code);
    }
  };

  router.post('/code', async (req, res) => {
    if (isAsyncJobRequest(req)) {
      return runAsyncEditsJob(req, res, 'code', (jobReq, jobRes) =>
        handleGenerateSparkCode(jobReq, jobRes, deps)
      );
    }
    return handleGenerateSparkCode(req, res, deps);
  });

  // Provider Selection: list configured models, verified pricing, and budget tiers
  router.get('/edits/providers', (req, res) => {
    return handleGetCodeProviders(req, res, deps);
  });

  // Fair Side-by-Side Comparison: generate code with multiple providers from the same storyboard
  router.post('/code/compare', async (req, res) => {
    return handleCompareSparkCode(req, res, deps);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 5b. Procedural Story & Audio Story (/api/procedural-story, /api/audio-story)
  // ──────────────────────────────────────────────────────────────────────────
  router.post('/procedural-story', upload.any(), async (req, res) => {
    return handleProceduralStory(req, res, deps);
  });

  router.get('/procedural-story/media/:runId', (req, res) => {
    return handleProceduralStoryMedia(req, res);
  });

  router.post('/audio-story', upload.any(), async (req, res) => {
    return handleAudioStory(req, res, deps);
  });

  // Pipeline registry: template → its exact files, file-by-file.
  // GET /api/edits/pipelines           → every pipeline
  // GET /api/edits/pipelines?format=clay3d → just that pipeline's files
  router.get('/edits/pipelines', (req, res) => {
    const format = String(req.query.format || '');
    if (format) {
      const pipeline = getEditsPipeline(format);
      if (!pipeline) return res.status(404).json({ success: false, error: `Unknown edits pipeline: ${format}` });
      return res.json({ success: true, format, pipeline });
    }
    return res.json({ success: true, pipelines: EDITS_PIPELINES });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Admin Brain Switcher: Gemini 4 Argon, Meta Muse, OpenAI Codex, Claude
  // ──────────────────────────────────────────────────────────────────────────
  router.get('/admin/brain', (req, res) => {
    return res.json({
      success: true,
      activeBrain: getActiveBrain(),
      availableBrains: AVAILABLE_BRAINS,
    });
  });

  router.post('/admin/brain', (req, res) => {
    try {
      const { brain = 'argon' } = req.body || {};
      const updated = setActiveBrain(brain);
      return res.json({
        success: true,
        message: `Primary AI Brain switched to: ${updated.label}`,
        activeBrain: updated,
      });
    } catch (err) {
      return res.status(400).json({
        success: false,
        error: err?.message || 'Failed to switch primary brain',
      });
    }
  });

  // Image Storyteller 2 — Universal Visual Storyteller workflow (exactly 5
  // Nano Banana 2 Lite frames, story-driven timing, per-scene camera moves).
  router.post('/audio-story-2', upload.any(), async (req, res) => {
    req.imageStoryteller2 = true;
    return handleAudioStory(req, res, deps);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 6. Voiceover, Sound Effects, Audio & Procedural
  // ──────────────────────────────────────────────────────────────────────────
  router.post('/voiceover', async (req, res) => {
    return handleVoiceover(req, res);
  });

  // ── Z Animator Brain & Dynamic Skill Discovery (/api/z-animator/*) ──
  router.get('/z-animator/status', (req, res) => {
    try {
      const skills = scanAllZAnimatorSkills({ force: Boolean(req.query.refresh) });
      const memory = loadZAnimatorMemory();
      return res.json({
        success: true,
        agentName: 'Z Animator',
        skillCount: skills.length,
        totalSkills: skills.length,
        skills: skills.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
        })),
        memory: {
          updatedAt: memory.updatedAt,
          generationCount: memory.generationCount || 0,
          generationsCount: memory.generationCount || 0,
          coreDirectivesCount: (memory.coreDirectives || []).length,
          learnedRulesCount: (memory.learnedRules || []).length,
          learnedRules: (memory.learnedRules || []).slice(0, 20),
          assetMemoryCount: (memory.assetMemory || []).length,
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/z-animator/train', (req, res) => {
    try {
      const { rule = '', category = 'user-trained', template = '', assetNote = '' } = req.body || {};
      const updated = trainZAnimatorMemory({ rule, category, template, assetNote });
      const skills = scanAllZAnimatorSkills({ force: true });
      return res.json({
        success: true,
        totalSkills: skills.length,
        learnedRulesCount: (updated.learnedRules || []).length,
        learnedRules: (updated.learnedRules || []).slice(0, 20),
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ── Create-mode sound effects: multi-layer foley & soundscape engine
  // Synthesizes per-beat entrance whooshes, tactile bass impacts, mid-beat kinetic pops,
  // transition risers, and a warm studio ambient bed (WAV → M4A) normalized to -1.5 dBFS.
  const SFX_SAMPLE_RATE = 24000;
  const sfxKindFor = (description) => {
    const text = String(description || '').toLowerCase();
    if (!text.trim() || /^none$/i.test(text.trim()) || /\b(no (?:sound|sfx|effect)|silence|silent)\b/.test(text)) return null;
    if (/\b(sword|blade|slice|slash|katana|knife|cut|razor|sheath|dagger)\b/.test(text)) return 'whoosh';
    if (/\b(camera|shutter|photo|snap|flash|lens|picture|portrait)\b/.test(text)) return 'camera_shutter';
    if (/\b(type|typing|keyboard|code|terminal|key tap|text message|chat)\b/.test(text)) return 'keyboard';
    if (/\b(money|cash|coin|revenue|profit|dollar|rupee|wealth|register|million|gold)\b/.test(text)) return 'coin_chime';
    if (/\b(page|book|paper|letter|write|scroll|document|card|rustle)\b/.test(text)) return 'page_turn';
    if (/\b(clay|plasticine|sculpt|mold|squish|wooden|tactile|toy|wood|knock)\b/.test(text)) return 'clay_pop';
    if (/\b(idea|brain|discover|magic|unlock|solution|genius|shimmer|chime|bell|truth|eureka)\b/.test(text)) return 'bell_chime';
    if (/\b(heart|heartbeat|fear|danger|shock|tension|pulse|nervous|secret)\b/.test(text)) return 'heartbeat';
    if (/\b(fire|flame|burn|ember|sizzle|heat|cook|torch)\b/.test(text)) return 'fire_crackle';
    if (/\b(rain|raindrop|drizzle|downpour)\b/.test(text)) return 'rain';
    if (/\b(footstep|footsteps|walking|running steps|stomp)\b/.test(text)) return 'footstep';
    if (/\b(splash|splatter|water|ocean|river|wave|liquid|drip|pour|tea|coffee)\b/.test(text)) return 'splash';
    if (/\b(riser|build|swell|ascend)\b/.test(text)) return 'riser';
    if (/\b(thunder|explosion|impact|slam|boom|thud|hit|crash|punch|bass drop|808|meteor)\b/.test(text)) return 'impact';
    if (/\b(zap|electric|glitch|laser|spark|static|neon|cyber|synth)\b/.test(text)) return 'zap';
    if (/\b(whoosh|swoosh|swish|sweep|wind|wipe|transition|pan|air)\b/.test(text)) return 'whoosh';
    if (/\b(click|tap|tick|button)\b/.test(text)) return 'click';
    if (/\b(pop|bubble|pluck)\b/.test(text)) return 'pop';
    return null;
  };
  const planSfxCues = (beats, duration) => {
    const selected = [];
    const sorted = [...beats].sort((a, b) => Number(a.start || 0) - Number(b.start || 0));
    const usedBeatPrimaryKinds = new Set();
    let lastKind = null;

    sorted.forEach((beat, bIdx) => {
      const start = Number(beat.start);
      const end = Number(beat.end);
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || start >= duration) return;
      const beatDur = end - start;

      // 1. Check explicit AI-judged sfxCues from Wonder AI first
      const aiSfxCues = Array.isArray(beat.sfxCues) ? beat.sfxCues : [];
      const soundObj = beat.sound && typeof beat.sound === 'object' ? beat.sound : {};
      const narrativeContext = [
        ...aiSfxCues.map((c) => `${c?.query || ''} ${c?.category || ''} ${c?.reason || ''}`),
        soundObj.impact,
        soundObj.whoosh,
        soundObj.riser,
        soundObj.ambience,
        beat.script,
        beat.text,
        beat.visualDesc,
        beat.headline,
        beat.motion,
      ]
        .filter((v) => v && String(v).toLowerCase() !== 'none')
        .join(' ');

      let chosenKind = null;
      for (const aiCue of aiSfxCues) {
        const candidate = sfxKindFor(`${aiCue?.query || ''} ${aiCue?.category || ''}`);
        if (candidate && candidate !== lastKind) {
          chosenKind = candidate;
          break;
        }
      }

      if (!chosenKind) {
        const contextualKind = sfxKindFor(narrativeContext);
        if (contextualKind && contextualKind !== lastKind) {
          chosenKind = contextualKind;
        }
      }

      if (!chosenKind) {
        // No literal sound cause in this scene → NO effect. Inventing one
        // per scene (the old fallback pool) made the track random, loud
        // and continuous. Silence is the correct design choice here.
        lastKind = null;
        return;
      }

      lastKind = chosenKind;

      const primaryCueMeta = aiSfxCues[0];
      const offsetSec =
        typeof primaryCueMeta?.offsetSec === 'number'
          ? Math.max(0.03, Math.min(beatDur * 0.45, primaryCueMeta.offsetSec))
          : bIdx === 0
            ? 0.06
            : Math.min(0.22, beatDur * 0.16);

      selected.push({
        time: +Math.max(0, Math.min(duration - 0.12, start + offsetSec)).toFixed(3),
        kind: chosenKind,
        gain: 0.3,
        description:
          primaryCueMeta?.query ||
          primaryCueMeta?.reason ||
          `Scene ${bIdx + 1} AI-judged ${chosenKind} for "${String(beat.headline || beat.script || '').slice(0, 36)}"`,
      });

      // Optional secondary cue ONLY if AI explicitly judged a 2nd distinct cue or on climax transition
      if (aiSfxCues.length > 1 && beatDur >= 2.2) {
        const secondKind = sfxKindFor(`${aiSfxCues[1]?.query || ''} ${aiSfxCues[1]?.category || ''}`);
        if (secondKind && secondKind !== chosenKind) {
          selected.push({
            time: +Math.max(0, Math.min(duration - 0.15, start + Math.min(beatDur - 0.25, (aiSfxCues[1].offsetSec || 0.55) * beatDur))).toFixed(3),
            kind: secondKind,
            gain: 0.2,
            description: aiSfxCues[1]?.query || `Scene ${bIdx + 1} secondary accent`,
          });
        }
      } else if (bIdx === sorted.length - 2 && beatDur >= 2.4 && !usedBeatPrimaryKinds.has('riser')) {
        usedBeatPrimaryKinds.add('riser');
        selected.push({
          time: +Math.max(0, Math.min(duration - 0.18, end - 0.38)).toFixed(3),
          kind: 'riser',
          gain: 0.25,
          description: 'Climax build riser',
        });
      }
    });
    return selected.sort((a, b) => a.time - b.time);
  };
  const sfxCueSample = (kind, t, length, random) => {
    const p = Math.max(0, Math.min(1, t / length));
    const noise = random() * 2 - 1;
    if (kind === 'camera_shutter') {
      const click1 = (noise * 0.7 + Math.sin(2 * Math.PI * 2200 * t) * 0.3) * Math.exp(-95 * t);
      const click2 = t > 0.055 ? (noise * 0.65 + Math.sin(2 * Math.PI * 1650 * (t - 0.055)) * 0.35) * Math.exp(-85 * (t - 0.055)) : 0;
      return (click1 + click2 * 0.85) * 0.55;
    }
    if (kind === 'keyboard') {
      const step = Math.floor(t / 0.085);
      const lt = t - step * 0.085;
      const freq = 1400 + (step % 3) * 260;
      return (noise * 0.6 + Math.sin(2 * Math.PI * freq * lt) * 0.4) * Math.exp(-90 * lt) * 0.42;
    }
    if (kind === 'coin_chime') {
      const bell1 = Math.sin(2 * Math.PI * 2637 * t) * Math.exp(-9 * t);
      const bell2 = t > 0.06 ? Math.sin(2 * Math.PI * 3520 * (t - 0.06)) * Math.exp(-7.5 * (t - 0.06)) : 0;
      return (bell1 * 0.45 + bell2 * 0.55) * 0.46;
    }
    if (kind === 'page_turn') {
      const env = Math.sin(Math.PI * p) ** 1.4;
      const shimmer = Math.sin(2 * Math.PI * (600 + 500 * p) * t) * 0.15;
      return (noise * 0.85 + shimmer) * env * 0.36;
    }
    if (kind === 'clay_pop') {
      const pitch = 210 + 490 * Math.exp(-26 * t);
      const body = Math.sin(2 * Math.PI * pitch * t) * Math.exp(-16 * t);
      const woodTap = noise * Math.exp(-65 * t) * 0.25;
      return (body * 0.8 + woodTap) * 0.54;
    }
    if (kind === 'bell_chime') {
      const f1 = Math.sin(2 * Math.PI * 880 * t) * Math.exp(-4.8 * t);
      const f2 = Math.sin(2 * Math.PI * 1318.5 * t) * Math.exp(-6.2 * t) * 0.6;
      const f3 = Math.sin(2 * Math.PI * 1760 * t) * Math.exp(-8.0 * t) * 0.35;
      return (f1 + f2 + f3) * 0.38;
    }
    if (kind === 'heartbeat') {
      const lub = Math.sin(2 * Math.PI * 58 * t) * Math.exp(-18 * t);
      const dub = t > 0.18 ? Math.sin(2 * Math.PI * 48 * (t - 0.18)) * Math.exp(-20 * (t - 0.18)) * 0.8 : 0;
      return (lub + dub) * 0.64;
    }
    if (kind === 'fire_crackle') {
      const env = Math.sin(Math.PI * p);
      const pop = random() > 0.965 ? (random() * 2 - 1) * 0.65 : 0;
      return (noise * 0.12 + pop) * env * 0.48;
    }
    if (kind === 'rain') {
      const e = Math.min(1, t * 18) * Math.min(1, (length - t) * 7);
      return noise * (0.06 + (random() > 0.982 ? 0.32 : 0)) * e;
    }
    if (kind === 'footstep') {
      const ph = t % 0.29;
      return (Math.sin(2 * Math.PI * (110 - 55 * ph) * ph) * 0.75 + noise * 0.25) * Math.exp(-28 * ph) * 0.48;
    }
    if (kind === 'splash') {
      return (noise * 0.65 + Math.sin(2 * Math.PI * (520 - 240 * p) * t) * 0.35) * Math.exp(-8 * t) * Math.min(1, t * 90) * 0.45;
    }
    if (kind === 'whoosh') {
      const e = Math.sin(Math.PI * p) ** 1.6;
      const sweepFreq = 140 + 420 * Math.sin(Math.PI * p);
      return (noise * 0.55 + Math.sin(2 * Math.PI * sweepFreq * t) * 0.45) * e * 0.52;
    }
    if (kind === 'riser') {
      const e = Math.pow(p, 1.8) * Math.min(1, (1 - p) * 12);
      const freq = 160 + 580 * (p * p);
      return (Math.sin(2 * Math.PI * freq * t) * 0.6 + noise * 0.4 * p) * e * 0.46;
    }
    if (kind === 'impact') {
      const subPitch = 135 * Math.exp(-9 * t) + 42;
      const sub = Math.sin(2 * Math.PI * subPitch * t) * Math.exp(-7.5 * t);
      const transient = noise * Math.exp(-42 * t) * 0.35;
      return (sub * 0.82 + transient) * 0.68;
    }
    if (kind === 'zap') {
      return (Math.sin(2 * Math.PI * (1650 - 1250 * p) * t) * 0.72 + noise * 0.28) * Math.exp(-13 * t) * 0.42;
    }
    if (kind === 'click') {
      return (noise * 0.65 + Math.sin(2 * Math.PI * 1800 * t) * 0.35) * Math.exp(-75 * t) * 0.44;
    }
    // 'pop' — warm tactile bubble/plucked pop
    const popFreq = 320 + 480 * Math.exp(-22 * t);
    return Math.sin(2 * Math.PI * popFreq * t) * Math.exp(-18 * t) * Math.max(0, 1 - p) * 0.52;
  };
  const sfxCueDuration = (kind) =>
    ({
      camera_shutter: 0.22,
      keyboard: 0.34,
      coin_chime: 0.45,
      page_turn: 0.36,
      clay_pop: 0.28,
      bell_chime: 0.62,
      heartbeat: 0.48,
      fire_crackle: 0.55,
      whoosh: 0.44,
      riser: 0.38,
      rain: 0.75,
      footstep: 0.58,
      splash: 0.48,
      impact: 0.42,
      zap: 0.3,
      click: 0.14,
    }[kind] || 0.26);
  const renderSfxWav = (cues, duration, outputPath) => {
    const frames = Math.max(1, Math.ceil(duration * SFX_SAMPLE_RATE));
    const samples = new Float32Array(frames * 2);

    // Pure discrete sound effects only (zero background music or continuous pad)
    cues.forEach((cue, index) => {
      const firstFrame = Math.round(cue.time * SFX_SAMPLE_RATE);
      const length = sfxCueDuration(cue.kind);
      const count = Math.min(Math.ceil(length * SFX_SAMPLE_RATE), frames - firstFrame);
      const cueGain = Number.isFinite(cue.gain) ? cue.gain : 0.3;
      const pan = index % 2 === 0 ? -0.12 : 0.12;
      const gainL = cueGain * (1 - Math.max(0, pan));
      const gainR = cueGain * (1 + Math.min(0, pan));
      let seed = (0x9e3779b9 ^ Math.round(cue.time * 1000) ^ index) >>> 0;
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 0x100000000;
      };
      for (let i = 0; i < count; i++) {
        const value = sfxCueSample(cue.kind, i / SFX_SAMPLE_RATE, length, random);
        const frame = (firstFrame + i) * 2;
        if (frame + 1 < samples.length) {
          samples[frame] += value * gainL;
          samples[frame + 1] += value * gainR;
        }
      }
    });

    // 3. NEVER boost: only pull down if peaks exceed -7 dBFS. The old code
    // peak-normalized every track UP to 0.86 (-1.3 dBFS, up to 2.8x gain),
    // which is the main reason sparse quiet cues played back blasting loud.
    let peak = 0.001;
    for (let i = 0; i < samples.length; i++) {
      const abs = Math.abs(samples[i]);
      if (abs > peak) peak = abs;
    }
    const normGain = Math.min(1, 0.45 / peak);

    const wav = Buffer.allocUnsafe(44 + samples.length * 2);
    wav.write('RIFF', 0); wav.writeUInt32LE(36 + samples.length * 2, 4); wav.write('WAVE', 8);
    wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
    wav.writeUInt32LE(SFX_SAMPLE_RATE, 24); wav.writeUInt32LE(SFX_SAMPLE_RATE * 4, 28);
    wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(samples.length * 2, 40);
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i] * normGain));
      wav.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
    }
    fs.writeFileSync(outputPath, wav);
  };

  // Helper to run ZeroLens Earshot Python DSP renderer
  const runEarshotPython = (payload, timeoutMs = 45000) =>
    new Promise((resolve) => {
      const scriptPath = path.join(process.cwd(), 'server', 'routes', 'earshotRenderer.py');
      const proc = spawn('python', [scriptPath], { cwd: process.cwd() });
      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        try { proc.kill(); } catch (_) {}
        resolve({ success: false, error: 'Earshot timeout' });
      }, timeoutMs);

      proc.stdout.on('data', (d) => { stdout += d.toString(); });
      proc.stderr.on('data', (d) => { stderr += d.toString(); });
      proc.on('error', (err) => {
        clearTimeout(timer);
        resolve({ success: false, error: err.message });
      });
      proc.on('close', (code) => {
        clearTimeout(timer);
        try {
          const parsed = JSON.parse(stdout.trim());
          resolve(parsed);
        } catch (err) {
          resolve({ success: false, error: stderr || `Exit ${code}` });
        }
      });
      proc.stdin.write(JSON.stringify(payload || {}));
      proc.stdin.end();
    });

  router.get('/openverse/sfx/search', async (req, res) => {
    const out = await runEarshotPython({
      action: 'openverse_search',
      query: req.query.q || req.query.query || 'ocean waves',
    });
    return res.json(out);
  });

  router.get('/earshot/sfx/list', async (req, res) => {
    const out = await runEarshotPython({
      action: 'sfx_list',
      category: req.query.category || null,
      kind: req.query.kind || null,
    });
    return res.json(out);
  });

  router.post('/earshot/sfx/render', async (req, res) => {
    const out = await runEarshotPython({
      action: 'sfx_render',
      ...(req.body || {}),
    });
    return res.json(out);
  });

  router.post('/earshot/kit/render', async (req, res) => {
    const out = await runEarshotPython({
      action: 'kit_init_render',
      ...(req.body || {}),
    });
    return res.json(out);
  });

  const persistSfxToR2 = async (localPath, filename, contentType) => {
    try {
      if (!storage?.isR2Configured?.() || !fs.existsSync(localPath)) return;
      const buf = fs.readFileSync(localPath);
      await storage.uploadToGCS(buf, `sfx/${filename}`, contentType);
    } catch (err) {
      console.warn('[SFX-R2] Persist warning:', err?.message);
    }
  };

  router.get('/sfx/:filename', async (req, res) => {
    const safeName = path.basename(String(req.params.filename || '')).replace(/[^a-zA-Z0-9._-]/g, '');
    if (!safeName) return res.status(400).end();
    const sfxDir = path.join(process.cwd(), 'public', 'sfx');
    const sfxPath = path.join(sfxDir, safeName);
    const ct = safeName.endsWith('.m4a') || safeName.endsWith('.mp4') ? 'audio/mp4' : 'audio/wav';
    if (!fs.existsSync(sfxPath) && storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
      try {
        const r2Url = storage.getPublicUrl(`sfx/${safeName}`);
        const r2Res = await fetch(r2Url);
        if (r2Res.ok) {
          const buf = Buffer.from(await r2Res.arrayBuffer());
          fs.mkdirSync(sfxDir, { recursive: true });
          fs.writeFileSync(sfxPath, buf);
        }
      } catch (_) {}
    }
    if (!fs.existsSync(sfxPath)) return res.status(404).end();
    return streamFileWithRange(sfxPath, req, res, ct);
  });

  router.post('/create-sound-effects', async (req, res) => {
    const id = crypto.randomBytes(8).toString('hex');
    const wavPath = path.join(os.tmpdir(), `zeroedits-sfx-${id}.wav`);
    try {
      const duration = Number(req.body?.duration);
      const beats = req.body?.beats;
      const format = req.body?.format || 'default';
      if (!Number.isFinite(duration) || duration <= 0 || duration > 300 || !Array.isArray(beats) || beats.length > 200) {
        return res.status(400).json({ success: false, error: 'Invalid sound effects timeline.' });
      }

      const sfxDir = path.join(process.cwd(), 'public', 'sfx');
      fs.mkdirSync(sfxDir, { recursive: true });

      // 1. Primary: SFX Director (scene -> concrete cue sheet) feeding the ZeroLens
      //    Openverse + Earshot + sfx-kit renderer. Identical requests render ONCE
      //    (cache + in-flight de-dupe) so a reel never gets two different tracks.
      const sfxTopic = req.body?.topic || req.body?.prompt || '';
      const voiceEnabled = Boolean(req.body?.voiceEnabled);
      const sfxKey = sfxRequestKey({ duration, beats, format, mode: req.body?.mode, topic: sfxTopic, voiceEnabled });
      const forceSfx = req.body?.force === true;
      const earshotRes = await renderOnce(
        sfxKey,
        async () => {
          let plannedBeats = beats;
          // `plan: false` = caller already supplies hand-edited cues (Sound Design panel)
          if (req.body?.plan !== false) {
            const planned = await planSceneSoundCues({
              topic: sfxTopic,
              beats,
              format,
              callLLM: async ({ systemPrompt, userPrompt, maxTokens, timeoutMs }) => {
                const res = await callUnifiedDirectorLLM({
                  deps,
                  role: 'wonder',
                  preferGemini: true,
                  systemInstruction: systemPrompt,
                  userPrompt,
                  maxOutputTokens: maxTokens || 1024,
                  timeoutMs: timeoutMs || 15000,
                  jsonMode: true,
                  temperature: 0.3,
                  reasoningEffort: 'low',
                });
                return res?.text || '';
              },
              parseJson: parseJsonFromText,
            });
            plannedBeats = planned.beats;
          }
          return runEarshotPython({
            action: 'soundtrack',
            duration,
            beats: plannedBeats,
            format,
            mode: req.body?.mode || undefined,
            topic: sfxTopic,
            voiceEnabled,
          });
        },
        { force: forceSfx }
      );
      if (earshotRes && earshotRes.success && (earshotRes.file || earshotRes.url)) {
        let publicSfxUrl = earshotRes.url;
        const wavFilename = `earshot-${id}.wav`;
        const m4aFilename = `earshot-${id}.m4a`;
        const wavDest = path.join(sfxDir, wavFilename);
        const m4aDest = path.join(sfxDir, m4aFilename);
        try {
          if (earshotRes.file && fs.existsSync(earshotRes.file)) {
            fs.copyFileSync(earshotRes.file, wavDest);
          } else if (typeof earshotRes.url === 'string' && earshotRes.url.startsWith('data:audio/wav;base64,')) {
            const rawBuf = Buffer.from(earshotRes.url.slice('data:audio/wav;base64,'.length), 'base64');
            fs.writeFileSync(wavDest, rawBuf);
          }
          if (fs.existsSync(wavDest)) {
            const m4aOk = await new Promise((resolve) => {
              const proc = spawn('ffmpeg', ['-y', '-i', wavDest, '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-f', 'mp4', m4aDest]);
              proc.on('error', () => resolve(false));
              proc.on('close', (code) => resolve(code === 0 && fs.existsSync(m4aDest) && fs.statSync(m4aDest).size > 0));
            });
            if (m4aOk && fs.existsSync(m4aDest)) {
              publicSfxUrl = `/api/sfx/${m4aFilename}`;
              await persistSfxToR2(m4aDest, m4aFilename, 'audio/mp4');
              fs.rmSync(wavDest, { force: true });
            } else {
              publicSfxUrl = `/api/sfx/${wavFilename}`;
              await persistSfxToR2(wavDest, wavFilename, 'audio/wav');
            }
          }
        } catch (_) {}
        console.log(`[EARSHOT-SFX] Rendered ${earshotRes.cues?.length || 0} cues (${earshotRes.preset} palette, ${duration}s) via ${earshotRes.engine}`);
        return res.json({
          success: true,
          data: {
            url: publicSfxUrl,
            count: earshotRes.cues?.length || 0,
            cues: earshotRes.cues || [],
            engine: earshotRes.engine,
            preset: earshotRes.preset,
            mode: earshotRes.mode,
            credits: earshotRes.credits || [],
          },
        });
      }
      console.warn('[EARSHOT-SFX] Falling back to JS WAV synth:', earshotRes?.error);

      // 2. Fallback: Built-in Node.js WAV synth
      const cues = planSfxCues(beats, duration);
      if (!cues.length) return res.json({ success: true, data: { url: null, count: 0, cues: [] } });

      renderSfxWav(cues, duration, wavPath);
      const m4aFilename = `${id}.m4a`;
      const m4aPath = path.join(sfxDir, m4aFilename);
      const transcoded = await new Promise((resolve) => {
        const proc = spawn('ffmpeg', ['-y', '-i', wavPath, '-c:a', 'aac', '-b:a', '128k', '-f', 'mp4', m4aPath]);
        proc.on('error', () => resolve(false));
        proc.on('close', (code) => resolve(code === 0 && fs.existsSync(m4aPath) && fs.statSync(m4aPath).size > 0));
      });
      if (transcoded && fs.existsSync(m4aPath)) {
        await persistSfxToR2(m4aPath, m4aFilename, 'audio/mp4');
        return res.json({ success: true, data: { url: `/api/sfx/${m4aFilename}`, count: cues.length, cues } });
      }
      const wavFilename = `${id}.wav`;
      const wavOut = path.join(sfxDir, wavFilename);
      fs.copyFileSync(wavPath, wavOut);
      await persistSfxToR2(wavOut, wavFilename, 'audio/wav');
      return res.json({ success: true, data: { url: `/api/sfx/${wavFilename}`, count: cues.length, cues } });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    } finally {
      fs.rmSync(wavPath, { force: true });
    }
  });

  // Helper: Resolve safe local Pipeline B audio paths (clean_video.mp4 + sfx.wav) for /remux-mp4
  const resolvePipelineBAudioForRemux = (runIdParam, cleanUrlParam) => {
    let resolvedRunId = String(runIdParam || '').trim();
    if (!resolvedRunId && typeof cleanUrlParam === 'string') {
      const m = cleanUrlParam.match(/\/api\/pipeline-b\/media\/([a-zA-Z0-9_-]{3,80})\/clean/);
      if (m) resolvedRunId = m[1];
    }
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(resolvedRunId)) {
      return { cleanAudioPath: null, sfxAudioPath: null };
    }
    const baseRunsDir = path.resolve(process.cwd(), 'workspace', 'pipeline-b', 'runs');
    const runDir = path.resolve(baseRunsDir, resolvedRunId);
    if (!runDir.startsWith(baseRunsDir + path.sep)) {
      return { cleanAudioPath: null, sfxAudioPath: null };
    }
    const cleanAudioPath = path.join(runDir, 'clean_video.mp4');
    const sfxAudioPath = path.join(runDir, 'sfx.wav');
    return {
      cleanAudioPath: fs.existsSync(cleanAudioPath) ? cleanAudioPath : null,
      sfxAudioPath: fs.existsSync(sfxAudioPath) ? sfxAudioPath : null,
    };
  };

  const probeHasAudioStream = (mediaPath) => new Promise((resolve) => {
    if (!mediaPath || !fs.existsSync(mediaPath)) return resolve(false);
    const proc = spawn('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', mediaPath]);
    let out = '';
    proc.stdout.on('data', (d) => { out += d.toString(); });
    proc.on('close', (code) => resolve(code === 0 && out.trim().length > 0));
    proc.on('error', () => resolve(false));
  });

  // Helper: Transcode or remux WebM/MP4/H.264 Annex-B or JPEG frame sequence to H.264 MP4 + synced audio
  const remuxToH264Mp4 = async (inputBuffer, opts = {}) => {
    const { runId = '', cleanVideoUrl = '', fps = 30, frameFiles = [] } = opts;
    const tempId = crypto.randomBytes(8).toString('hex');
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), `zeroedits-remux-${tempId}-`));
    const outputPath = path.join(tempDir, 'out.mp4');

    try {
      const ffArgs = ['-y'];
      if (Array.isArray(frameFiles) && frameFiles.length > 0) {
        const sorted = [...frameFiles].sort((a, b) => {
          const na = Number(String(a.fieldname || '').replace(/\D+/g, '')) || 0;
          const nb = Number(String(b.fieldname || '').replace(/\D+/g, '')) || 0;
          return na - nb;
        });
        sorted.forEach((f, idx) => {
          fs.writeFileSync(path.join(tempDir, `frame_${String(idx).padStart(6, '0')}.jpg`), f.buffer);
        });
        ffArgs.push('-framerate', String(fps), '-i', path.join(tempDir, 'frame_%06d.jpg'));
      } else {
        const isAnnexB = inputBuffer.length >= 4
          && inputBuffer[0] === 0 && inputBuffer[1] === 0
          && (inputBuffer[2] === 1 || (inputBuffer[2] === 0 && inputBuffer[3] === 1));
        const isMp4 = inputBuffer.length >= 8 && inputBuffer.subarray(4, 8).toString('ascii') === 'ftyp';
        const ext = isAnnexB ? 'h264' : (isMp4 ? 'mp4' : 'webm');
        const inputPath = path.join(tempDir, `in.${ext}`);
        fs.writeFileSync(inputPath, inputBuffer);
        if (isAnnexB) {
          ffArgs.push('-f', 'h264', '-framerate', String(fps), '-i', inputPath);
        } else {
          ffArgs.push('-i', inputPath);
        }
      }

      const { cleanAudioPath, sfxAudioPath } = resolvePipelineBAudioForRemux(runId, cleanVideoUrl);
      const hasVoiceAudio = await probeHasAudioStream(cleanAudioPath);
      const hasSfx = Boolean(hasVoiceAudio && sfxAudioPath && fs.existsSync(sfxAudioPath));

      if (hasVoiceAudio) ffArgs.push('-i', cleanAudioPath);
      if (hasSfx) ffArgs.push('-i', sfxAudioPath);

      if (hasVoiceAudio && hasSfx) {
        ffArgs.push(
          '-filter_complex', '[2:a]volume=0.35[sfxa];[1:a][sfxa]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[outa]',
          '-map', '0:v',
          '-map', '[outa]',
          '-c:a', 'aac', '-b:a', '192k',
          '-shortest'
        );
      } else if (hasVoiceAudio) {
        ffArgs.push('-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-shortest');
      }

      ffArgs.push(
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '21',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        outputPath
      );

      await new Promise((resolve, reject) => {
        const proc = spawn('ffmpeg', ffArgs);
        let stderr = '';
        proc.stderr.on('data', (d) => { stderr += d.toString(); });
        proc.on('close', (code) => {
          if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
            resolve();
          } else {
            reject(new Error(`FFmpeg exited with code ${code}: ${stderr.slice(-300)}`));
          }
        });
        proc.on('error', reject);
      });

      return fs.readFileSync(outputPath);
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (_) {}
    }
  };

  // Helper: HTTP 206 Partial Content video streaming
  const streamFileWithRange = (filePath, req, res, contentType = 'video/mp4') => {
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: 'File not found' });
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;
    const isDownload = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
    const disposition = isDownload ? `attachment; filename="${path.basename(filePath)}"` : `inline; filename="${path.basename(filePath)}"`;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = end - start + 1;
      const fileStream = fs.createReadStream(filePath, { start, end });
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': contentType,
        'Content-Disposition': disposition,
      });
      fileStream.pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Content-Disposition': disposition,
      });
      fs.createReadStream(filePath).pipe(res);
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // 7. Video Export, Remuxing & Cloudflare R2 Uploads
  // ──────────────────────────────────────────────────────────────────────────
  const rawBodyParser = express.raw({
    type: (r) => !String(r.headers['content-type'] || '').toLowerCase().includes('multipart/form-data'),
    limit: '250mb',
  });

  router.post('/remux-mp4', rawBodyParser, upload.any(), async (req, res) => {
    try {
      const files = Array.isArray(req.files) ? req.files : (req.file ? [req.file] : []);
      const videoFile = files.find((f) => f.fieldname === 'video');
      const frameFiles = files.filter((f) => /^frame_\d+/i.test(f.fieldname));
      let videoBuffer = null;
      if (videoFile && videoFile.buffer) {
        videoBuffer = videoFile.buffer;
      } else if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        videoBuffer = req.body;
      }

      if ((!videoBuffer || videoBuffer.length === 0) && frameFiles.length === 0) {
        return res.status(400).json({ success: false, error: 'No video payload received' });
      }

      // Check & deduct Shorts credits BEFORE running FFmpeg remux (claims client spend if already paid)
      let verifiedUserId = req.headers['x-user-id'] || req.query.userId || null;
      if (req.headers.authorization && typeof deps.requireAuth === 'function') {
        try {
          const authUser = await deps.requireAuth(req);
          if (authUser?.id) verifiedUserId = authUser.id;
        } catch (_) {}
      }
      const creditFn = deps.claimOrCreateSpend || consumeCredits;
      if (verifiedUserId && creditFn) {
        try {
          await creditFn(verifiedUserId, 5, 'zeroedits_story_render');
        } catch (credErr) {
          const status = credErr?.status || (String(credErr?.message || '').includes('Insufficient') ? 402 : 400);
          return res.status(status).json({ success: false, error: credErr.message });
        }
      }

      console.log(`[EDITS-API] Remuxing video (${videoBuffer?.length || 0} bytes, ${frameFiles.length} frames, runId=${req.query.runId || 'none'})...`);
      let finalBuffer = videoBuffer;
      try {
        finalBuffer = await editsRenderQueue.run('remux-mp4', () => remuxToH264Mp4(videoBuffer || Buffer.alloc(0), {
          runId: req.query.runId || '',
          cleanVideoUrl: req.query.cleanVideoUrl || '',
          fps: Math.max(24, Math.min(60, Number(req.query.fps) || 30)),
          frameFiles,
        }));
        console.log(`[EDITS-API] ✅ FFmpeg remux complete (${finalBuffer.length} bytes)`);
      } catch (remuxErr) {
        if (frameFiles.length > 0 || !videoBuffer) {
          throw remuxErr;
        }
        console.warn('[EDITS-API] FFmpeg remux fallback, using raw buffer:', remuxErr.message);
      }

      // Upload to Cloudflare R2 in background and attach CDN header
      const exportUserId = reelsUserId(req);
      const exportFileName = `users/${exportUserId}/zeroedits/exports/zeroedits_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
      let exportR2Url = null;
      try {
        if (storage && typeof storage.uploadToGCS === 'function') {
          const r2Url = await storage.uploadToGCS(finalBuffer, exportFileName, 'video/mp4');
          if (r2Url) {
            exportR2Url = r2Url;
            res.setHeader('X-CDN-Url', r2Url);
            res.setHeader('X-R2-Bucket', process.env.R2_BUCKET_NAME || 'zerolensbucket-cdn');
            console.log(`[EDITS-API] ✅ Export saved to R2: ${r2Url}`);
          }
        }
      } catch (r2Err) {
        console.warn('[EDITS-API] Optional R2 upload failed (continuing stream):', r2Err.message);
      }

      // Durable generation log: the finished video's R2 URL + export credits
      await logGenerationLog(deps, {
        req,
        engine: 'spark',
        stage: 'export',
        credits: verifiedUserId ? 5 : 0,
        status: 'ready',
        videoUrl: exportR2Url,
      });

      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', finalBuffer.length);
      const isDl = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
      res.setHeader('Content-Disposition', `${isDl ? 'attachment' : 'inline'}; filename="zeroedits_reel.mp4"`);
      return res.status(200).send(finalBuffer);
    } catch (err) {
      console.error('[EDITS-API] /remux-mp4 error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // Pipeline A has no server Remotion renderer in this deployment, so the
  // browser canvas recorder produces the picture and THIS endpoint is where
  // the sound actually enters the file: voice tracks at their start offsets
  // plus the SFX bed, mixed with a limiter and muxed into the MP4.
  router.post('/mux-export-audio', upload.fields([{ name: 'video', maxCount: 1 }, { name: 'audio', maxCount: 24 }]), async (req, res) => {
    const tempId = crypto.randomBytes(8).toString('hex');
    const tempDir = os.tmpdir();
    const written = [];
    try {
      const videoFile = req.files?.video?.[0];
      if (!videoFile?.buffer?.length) {
        return res.status(400).json({ success: false, error: 'No video payload received' });
      }
      const audioFiles = req.files?.audio || [];
      if (!audioFiles.length) {
        console.warn('[EDITS-API] /mux-export-audio called without audio files; remuxing video to H.264 MP4');
        const remuxed = await remuxToH264Mp4(videoFile.buffer);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', remuxed.length);
        const isDl = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
        res.setHeader('Content-Disposition', `${isDl ? 'attachment' : 'inline'}; filename="zeroedits_reel.mp4"`);
        return res.send(remuxed);
      }
      let starts = []; let kinds = [];
      try { starts = JSON.parse(req.body?.starts || '[]'); } catch (_) {}
      try { kinds = JSON.parse(req.body?.kinds || '[]'); } catch (_) {}

      const videoExt = /mp4/i.test(videoFile.mimetype || '') || /\.mp4$/i.test(videoFile.originalname || '') ? 'mp4' : 'webm';
      const videoPath = path.join(tempDir, `zeroedits-mux-v-${tempId}.${videoExt}`);
      fs.writeFileSync(videoPath, videoFile.buffer); written.push(videoPath);
      const audioPaths = audioFiles.map((f, i) => {
        const p = path.join(tempDir, `zeroedits-mux-a-${tempId}-${i}.bin`);
        fs.writeFileSync(p, f.buffer); written.push(p);
        return p;
      });
      const outputPath = path.join(tempDir, `zeroedits-mux-out-${tempId}.mp4`); written.push(outputPath);

      // Pipeline A A7/A8 mix: voice at unity, SFX/bed side-chain ducked
      // under the voice, then loudness-normalized to -14 LUFS / -1 dBTP.
      const filters = [];
      const voiceLabels = [];
      const sfxLabels = [];
      audioPaths.forEach((_, i) => {
        const startMs = Math.max(0, Math.round((Number(starts[i]) || 0) * 1000));
        const isSfx = kinds[i] === 'sfx' || kinds[i] === 'bed' || kinds[i] === 'ambience';
        const gain = isSfx ? 0.7 : 1.0;
        filters.push(`[${i + 1}:a]adelay=${startMs}|${startMs},volume=${gain}[a${i}]`);
        (isSfx ? sfxLabels : voiceLabels).push(`[a${i}]`);
      });
      let mixLabel = null;
      if (voiceLabels.length && sfxLabels.length) {
        const voiceMix = voiceLabels.length > 1 ? `${voiceLabels.join('')}amix=inputs=${voiceLabels.length}:duration=longest:normalize=0[voice]` : null;
        if (voiceMix) { filters.push(voiceMix); }
        const voiceLabel = voiceMix ? '[voice]' : voiceLabels[0];
        const sfxMix = sfxLabels.length > 1 ? `${sfxLabels.join('')}amix=inputs=${sfxLabels.length}:duration=longest:normalize=0[sfxraw]` : null;
        if (sfxMix) { filters.push(sfxMix); }
        const sfxLabel = sfxMix ? '[sfxraw]' : sfxLabels[0];
        // Voice feeds both the mix (via asplit) and the ducker side-chain.
        filters.push(`${voiceLabel}asplit=2[voiceMix][voiceKey]`);
        filters.push(`${sfxLabel}[voiceKey]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=250[sfxduck]`);
        filters.push(`[voiceMix][sfxduck]amix=inputs=2:duration=longest:normalize=0[mixed]`);
        mixLabel = '[mixed]';
      } else {
        const only = voiceLabels.length ? voiceLabels : sfxLabels;
        if (only.length > 1) {
          filters.push(`${only.join('')}amix=inputs=${only.length}:duration=longest:normalize=0[mixed]`);
          mixLabel = '[mixed]';
        } else {
          mixLabel = only[0];
        }
      }
      filters.push(`${mixLabel}loudnorm=I=-14:TP=-1:LRA=11,alimiter=limit=0.95[aout]`);
      const audioMap = '[aout]';
      const args = ['-y', '-i', videoPath];
      audioPaths.forEach((p) => args.push('-i', p));
      args.push(
        '-filter_complex', filters.join(';'),
        '-map', '0:v', '-map', audioMap,
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
        outputPath
      );
      await new Promise((resolve, reject) => {
        const proc = spawn('ffmpeg', args);
        let stderr = '';
        proc.stderr.on('data', (d) => { stderr += d.toString(); });
        proc.on('close', (code) => {
          if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) resolve();
          else reject(new Error(`FFmpeg mux exited with code ${code}: ${stderr.slice(-300)}`));
        });
        proc.on('error', reject);
      });
      const outBuffer = fs.readFileSync(outputPath);
      // Pipeline A A10: credits are charged exactly once — here, on a
      // successful export with sound. Never before render, never on failure.
      const muxUserId = req.headers['x-user-id'] || req.body?.userId;
      if (muxUserId && consumeCredits) {
        try { await consumeCredits(muxUserId, 5, 'zeroedits_story_render'); } catch (credErr) { console.warn('[EDITS-API] Export credit deduction warning:', credErr.message); }
      }
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', outBuffer.length);
      const isDl = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
      res.setHeader('Content-Disposition', `${isDl ? 'attachment' : 'inline'}; filename="zeroedits_reel.mp4"`);
      res.send(outBuffer);
      // Fire-and-forget: archive the finished export to R2 + generation_logs
      (async () => {
        try {
          let r2Url = null;
          if (storage && typeof storage.uploadToGCS === 'function') {
            r2Url = await storage.uploadToGCS(
              outBuffer,
              `users/${reelsUserId(req)}/zeroedits/exports/zeroedits_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`,
              'video/mp4'
            );
          }
          await logGenerationLog(deps, {
            req,
            engine: 'spark',
            stage: 'export',
            status: 'ready',
            videoUrl: r2Url || null,
          });
        } catch (_) {}
      })();
      return;
    } catch (err) {
      console.error('[EDITS-API] /mux-export-audio error:', err);
      // Fallback: If audio filter failed, transcode raw video to H.264 MP4 so download succeeds
      try {
        const videoFile = req.files?.video?.[0];
        if (videoFile?.buffer?.length) {
          console.warn('[EDITS-API] Mux failed, falling back to remuxToH264Mp4 so user receives their video');
          const remuxed = await remuxToH264Mp4(videoFile.buffer);
          res.setHeader('Content-Type', 'video/mp4');
          res.setHeader('Content-Length', remuxed.length);
          const isDl = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
          res.setHeader('Content-Disposition', `${isDl ? 'attachment' : 'inline'}; filename="zeroedits_reel.mp4"`);
          return res.status(200).send(remuxed);
        }
      } catch (_) {}
      return res.status(500).json({ success: false, error: err.message });
    } finally {
      written.forEach((p) => { try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch (_) {} });
    }
  });

  router.post('/render-video', async (req, res) => {
    try {
      const {
        sparkCode,
        reelHtml,
        storyboard,
        beats = [],
        format = 'clay3d',
        world = 'studio',
        duration = 15,
        fps = 30,
        aspectRatio = '9:16',
        audioTracks = [],
        soundEffectsUrl = '',
        soundEffectsEnabled = true,
        mobileFriendly = false,
      } = req.body || {};

      if (!sparkCode && !reelHtml && !storyboard && (!Array.isArray(beats) || beats.length === 0)) {
        return res.status(400).json({ success: false, error: 'sparkCode, reelHtml, or storyboard is required' });
      }

      const durNum = Math.max(Number(duration) || 0, Number(storyboard?.duration) || 0) || 10;
      const effectiveStoryboard = storyboard
        ? { ...storyboard, duration: durNum }
        : {
            duration: durNum,
            beats: Array.isArray(beats) && beats.length > 0 ? beats : [],
            format: format || 'clay3d',
            world: world || 'studio',
          };

      const normalizedAudioTracks = Array.isArray(audioTracks)
        ? audioTracks
            .filter((t) => t && t.url)
            .map((t) => ({ url: String(t.url), start: Number(t.start) || 0 }))
        : [];

      const renderHash = crypto
        .createHash('sha256')
        .update(
          JSON.stringify({
            sparkCode: sparkCode || '',
            reelHtml: reelHtml || '',
            storyboard: effectiveStoryboard,
            format,
            world,
            duration: durNum,
            fps: Number(fps) || 30,
            aspectRatio,
            audioTracks: normalizedAudioTracks,
            soundEffectsUrl: soundEffectsEnabled ? (soundEffectsUrl || '') : '',
            soundEffectsEnabled: Boolean(soundEffectsEnabled),
            mobileFriendly: Boolean(mobileFriendly),
          })
        )
        .digest('hex')
        .slice(0, 24);
      const cacheDir = path.join(STORYBANK_DIR, 'renders');
      const cachedMp4Path = path.join(cacheDir, `${renderHash}.mp4`);

      if (fs.existsSync(cachedMp4Path) && fs.statSync(cachedMp4Path).size > 1000) {
        const cachedBuf = fs.readFileSync(cachedMp4Path);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', cachedBuf.length);
        res.setHeader('Content-Disposition', 'attachment; filename="Zeroedits_Reel.mp4"');
        return res.status(200).send(cachedBuf);
      }

      // Stream live progress events followed by --VIDEO--\n + binary MP4
      // (consumed natively by useVideoExportState.ts)
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('X-Accel-Buffering', 'no');
      if (typeof res.flushHeaders === 'function') res.flushHeaders();

      const emitProgress = (p) => {
        if (res.writableEnded || res.destroyed) return;
        try {
          res.write(`${JSON.stringify({ type: 'progress', progress: Math.min(0.99, Math.max(0, Number(p) || 0)) })}\n`);
        } catch (_) {}
      };
      emitProgress(0.02);

      const resolveAudioToTempFile = async (srcUrl, tempDir, tag) => {
        const raw = String(srcUrl || '').trim();
        if (!raw) return null;
        const outFile = path.join(tempDir, `rv-audio-${tag}.bin`);
        if (raw.startsWith('data:')) {
          const commaIdx = raw.indexOf(',');
          if (commaIdx < 0) return null;
          fs.writeFileSync(outFile, Buffer.from(raw.slice(commaIdx + 1), 'base64'));
          return outFile;
        }
        if (raw.startsWith('/')) {
          const localPublic = path.join(process.cwd(), 'public', raw.replace(/^\/+/, ''));
          if (fs.existsSync(localPublic)) return localPublic;
          const localUrl = `http://127.0.0.1:${process.env.PORT || 3002}${raw}`;
          const r = await fetch(localUrl);
          if (!r.ok) return null;
          fs.writeFileSync(outFile, Buffer.from(await r.arrayBuffer()));
          return outFile;
        }
        if (/^https?:\/\//i.test(raw)) {
          const r = await fetch(raw);
          if (!r.ok) return null;
          fs.writeFileSync(outFile, Buffer.from(await r.arrayBuffer()));
          return outFile;
        }
        if (fs.existsSync(raw)) return raw;
        return null;
      };

      const mp4Buf = await editsRenderQueue.run('render-video', async () => {
        if (fs.existsSync(cachedMp4Path) && fs.statSync(cachedMp4Path).size > 1000) {
          return fs.readFileSync(cachedMp4Path);
        }

        const mixWavPath = null;
        const isLandscape = aspectRatio === '16:9';
        const hasExternalAudio = normalizedAudioTracks.length > 0 || (soundEffectsEnabled && Boolean(soundEffectsUrl));

        const rendered = await renderClayReelToMp4({
          html: reelHtml || undefined,
          sparkCode: sparkCode || undefined,
          storyboard: effectiveStoryboard,
          mixWavPath: hasExternalAudio ? null : mixWavPath,
          width: isLandscape ? 1280 : 720,
          height: isLandscape ? 720 : 1280,
          fps: Number(fps) || 30,
          duration: durNum,
          mobileFriendly: Boolean(mobileFriendly),
          onProgress: (p) => emitProgress(hasExternalAudio ? p * 0.92 : p),
        });

        if (!rendered?.outMp4Path || !fs.existsSync(rendered.outMp4Path)) {
          throw new Error('Renderer did not produce an MP4 output file.');
        }

        let finalMp4Path = rendered.outMp4Path;
        const tempAudioFiles = [];
        let muxedOutPath = null;

        if (hasExternalAudio) {
          try {
            const tempDir = path.dirname(rendered.outMp4Path);
            const resolvedInputs = [];

            for (let i = 0; i < normalizedAudioTracks.length; i++) {
              const t = normalizedAudioTracks[i];
              const f = await resolveAudioToTempFile(t.url, tempDir, `v-${i}`).catch(() => null);
              if (f && fs.existsSync(f)) {
                if (f.startsWith(tempDir)) tempAudioFiles.push(f);
                resolvedInputs.push({ path: f, start: t.start, kind: 'voice' });
              }
            }

            if (soundEffectsEnabled && soundEffectsUrl) {
              const sf = await resolveAudioToTempFile(soundEffectsUrl, tempDir, 'sfx').catch(() => null);
              if (sf && fs.existsSync(sf)) {
                if (sf.startsWith(tempDir)) tempAudioFiles.push(sf);
                resolvedInputs.push({ path: sf, start: 0, kind: 'sfx' });
              }
            } else if (mixWavPath) {
              resolvedInputs.push({ path: mixWavPath, start: 0, kind: 'sfx' });
            }

            if (resolvedInputs.length > 0) {
              muxedOutPath = path.join(tempDir, 'out_muxed.mp4');
              const filters = [];
              const voiceLabels = [];
              const sfxLabels = [];
              resolvedInputs.forEach((item, i) => {
                const startMs = Math.max(0, Math.round((Number(item.start) || 0) * 1000));
                const isSfx = item.kind === 'sfx';
                const gain = isSfx ? (normalizedAudioTracks.length > 0 ? 0.7 : 1.0) : 1.0;
                filters.push(`[${i + 1}:a]adelay=${startMs}|${startMs},volume=${gain}[a${i}]`);
                (isSfx ? sfxLabels : voiceLabels).push(`[a${i}]`);
              });

              let mixLabel = null;
              if (voiceLabels.length && sfxLabels.length) {
                const voiceMix = voiceLabels.length > 1 ? `${voiceLabels.join('')}amix=inputs=${voiceLabels.length}:duration=longest:normalize=0[voice]` : null;
                if (voiceMix) filters.push(voiceMix);
                const voiceLabel = voiceMix ? '[voice]' : voiceLabels[0];
                const sfxMix = sfxLabels.length > 1 ? `${sfxLabels.join('')}amix=inputs=${sfxLabels.length}:duration=longest:normalize=0[sfxraw]` : null;
                if (sfxMix) filters.push(sfxMix);
                const sfxLabel = sfxMix ? '[sfxraw]' : sfxLabels[0];
                filters.push(`${voiceLabel}asplit=2[voiceMix][voiceKey]`);
                filters.push(`${sfxLabel}[voiceKey]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=250[sfxduck]`);
                filters.push(`[voiceMix][sfxduck]amix=inputs=2:duration=longest:normalize=0[mixed]`);
                mixLabel = '[mixed]';
              } else {
                const only = voiceLabels.length ? voiceLabels : sfxLabels;
                if (only.length > 1) {
                  filters.push(`${only.join('')}amix=inputs=${only.length}:duration=longest:normalize=0[mixed]`);
                  mixLabel = '[mixed]';
                } else {
                  mixLabel = only[0];
                }
              }
              filters.push(`${mixLabel}loudnorm=I=-14:TP=-1:LRA=11,alimiter=limit=0.95,apad[aout]`);

              const ffMuxArgs = ['-y', '-i', rendered.outMp4Path];
              resolvedInputs.forEach((item) => ffMuxArgs.push('-i', item.path));
              ffMuxArgs.push(
                '-filter_complex', filters.join(';'),
                '-map', '0:v', '-map', '[aout]',
                '-c:v', 'copy',
                '-c:a', 'aac', '-b:a', mobileFriendly ? '128k' : '192k',
                '-t', String(durNum),
                '-movflags', '+faststart',
                muxedOutPath
              );

              await new Promise((resolve, reject) => {
                const proc = spawn('ffmpeg', ffMuxArgs);
                let stderr = '';
                proc.stderr.on('data', (d) => { stderr += d.toString(); });
                proc.on('close', (code) => {
                  if (code === 0 && fs.existsSync(muxedOutPath) && fs.statSync(muxedOutPath).size > 1000) resolve();
                  else reject(new Error(`FFmpeg render-video mux failed (${code}): ${stderr.slice(-300)}`));
                });
                proc.on('error', reject);
              });

              finalMp4Path = muxedOutPath;
            }
          } catch (muxErr) {
            console.warn('[/api/render-video] Audio mux warning (returning video):', muxErr?.message);
          } finally {
            tempAudioFiles.forEach((f) => { try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {} });
          }
        }

        const buf = fs.readFileSync(finalMp4Path);
        try {
          if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
          fs.writeFileSync(cachedMp4Path, buf);
        } catch (_) {}
        return buf;
      });

      emitProgress(1);
      res.write('--VIDEO--\n');
      res.end(mp4Buf);
      return;
    } catch (err) {
      console.error('[/api/render-video] Render error:', err);
      if (res.headersSent) {
        try {
          res.write(`${JSON.stringify({ type: 'error', error: err.message })}\n`);
          res.end();
        } catch (_) {}
        return;
      }
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 8. Pipeline B Media & Execution (/api/pipeline-b/*)
  // Powered by Gemini 4 Argon & Concurrency-Controlled Queue for 100+ Users
  // ──────────────────────────────────────────────────────────────────────────
  router.use('/pipeline-b', createPipelineBRouter(deps));

  // ──────────────────────────────────────────────────────────────────────────
  // 9. Audio Story Media (/api/audio-story/media/:runId)
  // ──────────────────────────────────────────────────────────────────────────
  router.all('/audio-story/media/:runId', (req, res) => {
    return handleAudioStoryMedia(req, res);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 10. Scene Recreation & Visual Direction Ideas (/api/recreate-scene)
  // ──────────────────────────────────────────────────────────────────────────
  router.post('/recreate-scene', async (req, res) => {
    try {
      const {
        action,
        mode = 'pipeline-a',
        runId,
        sceneIndex = 0,
        currentBeat,
        userInstruction,
        visualStyle = 'auto',
        customStart,
        customEnd,
        audioStory,
        storyboard,
        editPlan,
        currentSparkCode,
        format,
        topic,
      } = req.body || {};
      const beatLabel = currentBeat?.label || currentBeat?.role || `Scene ${Number(sceneIndex) + 1}`;
      const scriptText =
        typeof currentBeat?.script === 'string'
          ? currentBeat.script
          : typeof currentBeat?.voiceover?.script === 'string'
          ? currentBeat.voiceover.script
          : '';

      if (action === 'suggestions') {
        let suggestions = null;
        try {
          const llmRes = await callUnifiedDirectorLLM({
            deps,
            role: 'wonder',
            engine: 'argon',
            preferGemini: true,
            jsonMode: true,
            systemInstruction: 'You are Gemini 4 Argon Creative Director. Return ONLY valid JSON: {"suggestions":["idea 1","idea 2","idea 3","idea 4"]}',
            userPrompt: `Suggest 4 punchy visual direction ideas for beat "${beatLabel}" with script "${scriptText}"${userInstruction ? ` and instruction "${userInstruction}"` : ''}.`,
            maxOutputTokens: 384,
            reasoningEffort: 'low',
            temperature: 0.5,
            timeoutMs: 12000,
          });
          const parsed = parseJsonFromText(llmRes?.text || '');
          if (Array.isArray(parsed?.suggestions) && parsed.suggestions.length > 0) {
            suggestions = parsed.suggestions.map(String);
          }
        } catch (_) {}

        if (!suggestions) {
          suggestions = [
            `Dynamic kinetic typography focusing on high-contrast punch words for ${beatLabel}`,
            `Tactile hero illustration with layered SVG parallax and glowing badges`,
            `Dramatic camera push-in with high-contrast studio lighting`,
            `Rhythmic bounce title card with custom animated props and subtitle pop`,
          ];
          if (userInstruction && userInstruction.trim().length > 0) {
            suggestions.unshift(`Custom Direction: ${userInstruction.trim()}`);
          }
        }

        return res.json({ success: true, suggestions });
      }

      // Recreate Scene execution: deduct 1 Shorts credit
      const userId = req.headers['x-user-id'] || req.body?.userId;
      if (userId && consumeCredits) {
        try {
          await consumeCredits(userId, 1, 'zeroedits_scene_regen');
        } catch (_) {}
      }

      const origStart = typeof currentBeat?.start === 'number' ? currentBeat.start : 0;
      const origEnd = typeof currentBeat?.end === 'number' ? currentBeat.end : origStart + 3;

      const numStart =
        typeof customStart === 'number' && !isNaN(customStart)
          ? customStart
          : typeof customStart === 'string' && customStart.trim() !== '' && !isNaN(Number(customStart))
          ? Number(customStart)
          : null;

      const numEnd =
        typeof customEnd === 'number' && !isNaN(customEnd)
          ? customEnd
          : typeof customEnd === 'string' && customEnd.trim() !== '' && !isNaN(Number(customEnd))
          ? Number(customEnd)
          : null;

      const beatStart = numStart !== null ? Math.max(0, +numStart.toFixed(2)) : origStart;
      const beatEnd = numEnd !== null ? Math.max(beatStart + 0.5, +numEnd.toFixed(2)) : origEnd;
      const beatDur = Math.max(0.5, +(beatEnd - beatStart).toFixed(2));

      let aiBeat = null;
      let directorModelUsed = 'gemini-4-argon';
      try {
        const llmRes = await callUnifiedDirectorLLM({
          deps,
          role: 'wonder',
          engine: 'argon',
          preferGemini: true,
          jsonMode: true,
          systemInstruction: 'You are Gemini 4 Argon Creative Director. Return ONLY valid JSON: {"headline":"2-4 words","script":"spoken script or line","visualDesc":"visual details","motion":"motion choreography","camera":"camera movement"}. Be concise and fast.',
          userPrompt: `Recreate Scene ${Number(sceneIndex) + 1} (${beatStart}s–${beatEnd}s). Current script: "${scriptText}". Instruction: "${userInstruction || 'Make it punchier with high-contrast motion'}".`,
          maxOutputTokens: 512,
          reasoningEffort: 'low',
          temperature: 0.45,
          timeoutMs: 12000,
        });
        aiBeat = parseJsonFromText(llmRes?.text || '');
        if (llmRes?.modelUsed) directorModelUsed = llmRes.modelUsed;
      } catch (_) {}

      const refreshedBeat = {
        ...(currentBeat || {}),
        id: currentBeat?.id || Number(sceneIndex) + 1,
        start: beatStart,
        end: beatEnd,
        durNum: beatDur,
        duration: `${beatDur.toFixed(1)}s`,
        headline: aiBeat?.headline || currentBeat?.headline || beatLabel.toUpperCase(),
        script: (userInstruction && userInstruction.length > 10 && !aiBeat?.script) ? currentBeat?.script || scriptText : (aiBeat?.script || currentBeat?.script || scriptText),
        motion: aiBeat?.motion || (userInstruction ? `Custom: ${userInstruction}` : 'Spring scale kinetic punch with camera zoom'),
        camera: aiBeat?.camera || currentBeat?.camera || 'Snap Zoom 1.18x',
        visualDesc:
          aiBeat?.visualDesc ||
          `${userInstruction ? `${userInstruction}. ` : ''}Recreated scene focusing on ${beatLabel}: ${scriptText.slice(0, 80)}`,
        recreated: true,
        recreatedAt: new Date().toISOString(),
      };

      if (mode === 'imageStory' && audioStory?.scenes?.[sceneIndex]) {
        const currentScene = audioStory.scenes[sceneIndex];
        const bibleLock = audioStory.characterAndWorldBible?.artStylePromptLock || '';
        const newPrompt = `${bibleLock}. ${userInstruction || refreshedBeat.visualDesc}. ${currentScene.spokenText || scriptText}`;
        const safeRunId = runId || audioStory.runId || `story-${Date.now()}`;
        const regenImg = await generateSceneImageNanoBanana({
          deps,
          prompt: newPrompt,
          runId: safeRunId,
          assetId: `scene_${Number(sceneIndex) + 1}_regen_${Date.now()}`,
          aspectRatio: audioStory.aspectRatio || '9:16',
        });
        const updatedScene = {
          ...currentScene,
          start: refreshedBeat.start,
          end: refreshedBeat.end,
          headline: refreshedBeat.headline,
          visualPrompt: newPrompt,
          imageUrl: regenImg.publicUrl,
          assetUrl: regenImg.publicUrl,
        };
        return res.json({
          success: true,
          mode: 'imageStory',
          updatedBeat: refreshedBeat,
          updatedScene,
          scene: refreshedBeat,
          currentBeat: refreshedBeat,
          modelUsed: regenImg.modelUsed,
        });
      }

      if (mode === 'pipeline-b' || editPlan?.visualSegments) {
        const currentSegment = editPlan?.visualSegments?.[sceneIndex] || {};
        const zoom = Number(currentSegment?.cameraZoom || currentSegment?.zoom || 1.12);
        const wantsFullScreen = /full\s*screen|full-screen|cutaway|b-?roll/i.test(`${userInstruction || ''} ${visualStyle || ''}`) || currentSegment?.isFullScreen || currentSegment?.placement === 'fullscreen';
        const safeBox = wantsFullScreen
          ? { x: 0, y: 0, width: 1080, height: 1920, zone: 'fullscreen' }
          : computePostZoomSafeBox(Number(sceneIndex) || 0, zoom);
        const sceneNum = Number(sceneIndex) + 1;
        const cleanVideoDiskPath = runId
          ? path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', String(runId), 'clean_video.mp4')
          : '';
        let referenceFrame = null;
        if (cleanVideoDiskPath && fs.existsSync(cleanVideoDiskPath)) {
          referenceFrame = await extractSpeakerReferenceFrame(cleanVideoDiskPath, Math.max(0.1, beatStart + beatDur * 0.35)).catch(() => null);
        }

        const scSpec = {
          scene: sceneNum,
          start: 0,
          end: beatDur,
          zoom,
          local: !wantsFullScreen,
          isFullScreen: wantsFullScreen,
          safeBox,
          headline: refreshedBeat.headline,
          spokenDialogue: refreshedBeat.script,
          words: Array.isArray(currentSegment?.words) ? currentSegment.words : [],
          accentColor: currentSegment?.accentColor || editPlan?.visualDirection?.primaryAccent || '#2563EB',
          visualStyle: currentSegment?.visualStyle || editPlan?.visualDirection?.designStyle || (visualStyle !== 'auto' ? visualStyle : 'minimal_kinetic'),
          cuttingPace: editPlan?.cuttingPace || 'normal',
          storyContext: (editPlan?.visualSegments || []).map((v) => v.spokenReference).filter(Boolean).join(' '),
          motionIntent: `${userInstruction ? `${userInstruction}. ` : ''}${refreshedBeat.motion || ''} ${refreshedBeat.visualDesc || ''}`.trim(),
        };

        let hydrogenFnCode = await invokeHydrogenSceneCoder({
          modelName: HYDROGEN_MODEL,
          sc: scSpec,
          referenceFrame,
          safeBox,
        }).catch(() => null);
        const usedHydrogen = Boolean(hydrogenFnCode);
        if (!hydrogenFnCode) {
          hydrogenFnCode = generateTier2ComponentCode(scSpec, Number(sceneIndex) || 0, safeBox);
        }
        const updatedMotionCode = buildStandaloneSceneOverlayTsx({
          sceneNumber: sceneNum,
          start: beatStart,
          end: beatEnd,
          duration: beatDur,
          box: safeBox,
          sceneCode: hydrogenFnCode,
          local: usedHydrogen ? !wantsFullScreen : true,
        });

        const updatedVisualSegment = {
          ...currentSegment,
          start: refreshedBeat.start,
          end: refreshedBeat.end,
          headlineText: refreshedBeat.headline,
          spokenReference: refreshedBeat.script,
          motionIntent: refreshedBeat.motion,
          technique: refreshedBeat.camera,
          sparkCode: updatedMotionCode,
        };
        return res.json({
          success: true,
          mode: 'pipeline-b',
          updatedBeat: refreshedBeat,
          updatedVisualSegment,
          updatedMotionCode,
          scene: refreshedBeat,
          currentBeat: refreshedBeat,
          modelUsed: usedHydrogen ? `${directorModelUsed} -> ${HYDROGEN_MODEL}` : directorModelUsed,
        });
      }

      // Default: pipeline-a editorial motion reel
      const rawBeats =
        Array.isArray(req.body?.beats) && req.body.beats.length > 0
          ? req.body.beats
          : Array.isArray(storyboard?.beats) && storyboard.beats.length > 0
          ? storyboard.beats
          : [refreshedBeat];

      const nextBeats = rawBeats.map((b, i) =>
        i === Number(sceneIndex) ? { ...b, ...refreshedBeat } : { ...b }
      );

      // If user customized the end second of this scene, contiguously slide subsequent scenes
      if (numEnd !== null && numEnd !== origEnd) {
        let runningStart = refreshedBeat.end;
        for (let i = Number(sceneIndex) + 1; i < nextBeats.length; i++) {
          const segDur = Math.max(0.5, (nextBeats[i].end || 0) - (nextBeats[i].start || 0));
          nextBeats[i].start = +runningStart.toFixed(2);
          nextBeats[i].end = +(runningStart + segDur).toFixed(2);
          nextBeats[i].durNum = segDur;
          nextBeats[i].duration = `${segDur.toFixed(1)}s`;
          runningStart = nextBeats[i].end;
        }
      }

      let updatedSparkCode = null;
      if (currentSparkCode && typeof currentSparkCode === 'string' && currentSparkCode.length > 50) {
        updatedSparkCode = spliceSparkCodeBeats(currentSparkCode, nextBeats);
      } else {
        try {
          const targetDuration = Math.max(...nextBeats.map((b) => (typeof b.end === 'number' ? b.end : 0)), 15);
          const built = buildPipelineATemplateCode({
            storyboard: {
              ...(storyboard || {}),
              beats: nextBeats,
              duration: targetDuration,
              format: format || storyboard?.format || 'paperCard',
            },
            beats: nextBeats,
            format: format || storyboard?.format || 'paperCard',
            duration: targetDuration,
            sourceText: topic || storyboard?.title || '',
          });
          if (built?.code) {
            updatedSparkCode = built.code;
          }
        } catch (_) {}
      }

      const currentSbBeat = storyboard?.beats?.[sceneIndex] || {};
      const updatedStoryboardBeat = {
        ...currentSbBeat,
        ...refreshedBeat,
      };

      return res.json({
        success: true,
        mode,
        updatedBeat: refreshedBeat,
        updatedStoryboardBeat,
        nextBeats,
        updatedSparkCode,
        scene: refreshedBeat,
        currentBeat: refreshedBeat,
        modelUsed: aiBeat ? directorModelUsed : 'template-fallback',
      });
    } catch (err) {
      console.error('[EDITS-API] /recreate-scene error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 11. Creator Context Memory (/api/context-memory) — Per-User in R2 + Disk
  // ──────────────────────────────────────────────────────────────────────────
  router.get('/context-memory', async (req, res) => {
    try {
      ensureDirs();
      const userId = reelsUserId(req);
      const snapshot = await readUserJson(userId, 'creator-context', null, CREATOR_CONTEXT_FILE);
      return res.json({ success: true, userId, snapshot: snapshot || null });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/context-memory', async (req, res) => {
    try {
      ensureDirs();
      const userId = reelsUserId(req);
      const body = req.body || {};
      const snapshot = body.snapshot || body;
      await writeUserJson(userId, 'creator-context', snapshot, CREATOR_CONTEXT_FILE);
      return res.json({ success: true, userId });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 12. Audio Transcription & Webhooks
  // ──────────────────────────────────────────────────────────────────────────
  router.post(['/script-brain/transcribe', '/transcribe-audio'], upload.single('audio'), async (req, res) => {
    return handleTranscribeAudio(req, res, deps);
  });

  router.get('/whatsapp/webhook', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (challenge) return res.send(challenge);
    return res.json({ status: 'ok', connected: true });
  });

  router.post('/whatsapp/webhook', (req, res) => {
    return res.json({ success: true, received: true });
  });

  router.get('/r2', (req, res) => {
    return res.json({
      configured: Boolean(process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY),
      bucket: process.env.R2_BUCKET_NAME || 'zerolensbucket-cdn',
    });
  });

  // Issue a short-lived direct-to-R2 upload URL for large ZeroEdits videos.
  // Returning HTTP 200 with configured:false lets the client cleanly fall
  // back to multipart upload instead of logging a misleading 404.
  router.post('/r2', async (req, res) => {
    if (typeof storage?.createPrivateR2UploadUrl !== 'function') {
      return res.json({ configured: false, uploadUrl: null, key: null });
    }

    try {
      const safeFilename = (path.basename(String(req.body?.filename || 'upload.mp4')) || 'upload.mp4')
        .replace(/[^\w.-]+/g, '_');
      const safeUser = String(req.headers['x-user-id'] || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
      const contentType = String(req.body?.contentType || 'video/mp4');
      const key = `zeroedits/uploads/${safeUser}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${safeFilename}`;
      const uploadUrl = await storage.createPrivateR2UploadUrl({ key, contentType, expiresIn: 900 });
      return res.json({ configured: true, uploadUrl, key, expiresIn: 900 });
    } catch (err) {
      console.warn('[EDITS-API] R2 presigned upload unavailable, client will use multipart fallback:', err.message);
      return res.json({ configured: false, uploadUrl: null, key: null });
    }
  });

  return router;
}

