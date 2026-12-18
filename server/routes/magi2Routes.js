// server/routes/magi2Routes.js
// Express routes for Tein AI video models (POST https://api.tein.ai/v1/generate).
// - "magi-2"        → text_to_video, image_to_video, multi_reference (full reference staging)
// - "happywan-prime"→ text_to_video, image_to_video, multi_reference; 1–45s at 480p/720p/1080p
// Both share R2 URL staging, Shorts credit accounting and the request-driven job tracker.

import express from 'express';
import crypto from 'crypto';
import { magi2Queue } from '../queues/magi2Queue.js';
import { createUtilityAuth } from '../utils/utilityAuth.js';
import { resolveEditTablePublicVideoUrl } from './edits/subrouters/editTableR2Store.js';
import { createEditTableAiReferenceVideo } from './edits/subrouters/editTableAiReference.js';
import { isTopviewMagi2Configured } from '../services/topviewMagi2Fallback.js';
import {
  HAPPYWAN_PRIME_MODEL,
  HAPPYWAN_RESOLUTIONS as PRICED_HAPPYWAN_RESOLUTIONS,
  HAPPYWAN_STANDARD_MODEL,
  calculateHappyWanQuote,
  resolveHappyWanPricingPurpose,
  toCustomerQuote,
} from '../config/happyWanPricing.js';
import { editorHappyWanCredits } from '../../src/config/pipelineCVideoPricing.js';
import { applyCinemaAudioPreferences, resolveEffectiveGenerateAudio } from '../../src/config/cinemaAudioPrompt.js';
import { calculateMagi2EditQuote, toCustomerMagi2EditQuote } from '../config/magi2EditPricing.js';
import { loadHappyWanPricing } from '../services/happyWanPricingStore.js';
import { probeReferenceVideoDurations } from '../services/happyWanReferenceProbe.js';
import { NANO3_SAFETY_SETTINGS, nano3Config, nano3Endpoint } from '../services/nanoBanana3.js';

const MAGI2_MODEL = 'magi-2';
const HAPPYWAN_MODEL = HAPPYWAN_PRIME_MODEL;
const ALLOWED_MODELS = new Set([MAGI2_MODEL, HAPPYWAN_MODEL, HAPPYWAN_STANDARD_MODEL]);

/** HappyWan Standard and HappyWan Prime share one provider surface and one pricing engine. */
function isHappyWanModelId(model) {
  return model === HAPPYWAN_MODEL || model === HAPPYWAN_STANDARD_MODEL;
}
const ALLOWED_ASPECT_RATIOS = new Set(['21:9', '16:9', '4:3', '1:1', '3:4', '9:16']);
const ALLOWED_MODES = new Set(['text_to_video', 'image_to_video', 'multi_reference']);
const ALLOWED_RESOLUTIONS = new Set(['720p', '1080p']);

// HappyWan Prime (Alibaba Wan via Tein AI) — all-in-one input surface.
const HAPPYWAN_RESOLUTIONS = new Set(PRICED_HAPPYWAN_RESOLUTIONS);
const HAPPYWAN_MIN_DURATION = 1;
const HAPPYWAN_MAX_DURATION = 45;
// Tein spells reference-to-video "multi_reference" for both models; the older
// "reference_to_video" spelling is still accepted as an alias from stale clients.
const HAPPYWAN_MODES = new Set(['text_to_video', 'image_to_video', 'multi_reference', 'reference_to_video']);
const HAPPYWAN_MAX_IMAGES = 50;
const HAPPYWAN_MAX_VIDEOS = 10;
const HAPPYWAN_MAX_AUDIOS = 10;

// Tein AI Starter Tier + 40% margin @ ₹96/USD (24 fps; images/audio/SFX add 0)
const MAGI2_SHORTS_RATES = {
  '720p': 6.5,        // Wholesale ₹4.61/sec × 1.40
  '720p_video': 4,    // Wholesale ₹2.79/billed sec × 1.40; billed = max(out + refVid, out * 5/3)
  '1080p': 18,        // Wholesale ₹12.60/sec × 1.40
  '1080p_video': 36,  // Wholesale ₹25.21/sec × 1.40 (output frames only)
};

function calculateMagi2ShortsCost({ duration, resolution, hasRefVideo, refVideoDuration = 0 }) {
  if (resolution === '1080p') {
    const rate = hasRefVideo ? MAGI2_SHORTS_RATES['1080p_video'] : MAGI2_SHORTS_RATES['1080p'];
    return Math.ceil(duration * rate);
  }
  if (hasRefVideo) {
    const safeRefDur = Math.max(0, Math.min(15, Number(refVideoDuration) || 0));
    const billedSec = Math.max(duration + safeRefDur, duration * (5 / 3));
    return Math.ceil(billedSec * MAGI2_SHORTS_RATES['720p_video']);
  }
  return Math.ceil(duration * MAGI2_SHORTS_RATES['720p']);
}

/**
 * HappyWan pricing now runs through the centralized engine (`server/config/happyWanPricing.js`)
 * so API rates, the USD→INR rate, margin tiers, the monotonic price floor and the credit
 * conversion live in exactly one place — editable from the admin dashboard, no redeploy.
 *
 * Reference video seconds are billed at the selected output resolution's rate. This helper only
 * reads *declared* durations, so it is the cheap intermediate step: `resolveReferenceVideoDurations`
 * below wraps it with real FFprobe measurements and is used by BOTH the quote and the charging
 * path, so the preview and the charge always bill the same clip seconds.
 */
function collectReferenceVideoDurations({ rawVideos = [], stagedVideos = [], inputVideoDuration = 0, refVideoDuration = 0 } = {}) {
  const fromClips = (Array.isArray(rawVideos) ? rawVideos : [])
    .map((item) => {
      if (item && typeof item === 'object') {
        const value = item.duration ?? item.seconds ?? item.duration_sec;
        const num = Number(value);
        return Number.isFinite(num) && num > 0 ? num : null;
      }
      return null;
    })
    .filter((value) => value !== null);

  if (fromClips.length > 0) return fromClips;

  // Scalar hints are only a fallback: if the caller sent real clip durations we trust those.
  const hint = Number(inputVideoDuration) || Number(refVideoDuration) || 0;
  if (hint > 0) return [hint];

  // Last resort: assume a 5s clip per staged reference video (the provider's minimum unit).
  return Array.isArray(stagedVideos) && stagedVideos.length ? stagedVideos.map(() => 5) : [];
}

/** Total time the price PREVIEW may spend measuring clips before it answers with declared hints. */
const QUOTE_REFERENCE_PROBE_BUDGET_MS = 4000;
const QUOTE_REFERENCE_PROBE_CONCURRENCY = 2;

/**
 * Reference video seconds, measured rather than trusted — the ONE resolver used by both the
 * quote and the charge.
 *
 * The submit route receives staged URLs, not durations, so the declared hints are usually
 * empty and the old fallback billed a flat 5s per clip regardless of the real length. Each
 * staged clip is now FFprobed server-side (through a shared measurement cache); a clip that
 * cannot be measured falls back to the declared hint and finally to the provider's 5s minimum,
 * so a probe failure never prices a reference at zero and a forged hint can never beat a
 * successful measurement.
 *
 * Running the very same function on both paths is what makes "you pay what you were quoted"
 * hold: the preview cannot price a 12s driver clip at a flat 5s while the charge bills 12s.
 * The preview simply passes a time budget (`deadlineMs`) so a slow clip can never stall the
 * price card — the background probe still finishes and warms the cache for the charge.
 */
async function resolveReferenceVideoDurations(
  { rawVideos = [], stagedVideos = [], inputVideoDuration = 0, refVideoDuration = 0 } = {},
  { deadlineMs = 0, concurrency } = {},
) {
  const declared = collectReferenceVideoDurations({ rawVideos, stagedVideos, inputVideoDuration, refVideoDuration });
  const staged = Array.isArray(stagedVideos) ? stagedVideos : [];
  if (staged.length === 0) return declared;

  const probed = await probeReferenceVideoDurations(staged, {
    ...(Number(deadlineMs) > 0 ? { deadlineMs } : {}),
    ...(concurrency ? { concurrency } : {}),
  });
  return staged.map((_, index) => {
    const measured = Number(probed?.[index]);
    if (Number.isFinite(measured) && measured > 0) return measured;
    const hint = Number(declared?.[index]);
    if (Number.isFinite(hint) && hint > 0) return hint;
    return 5;
  });
}

/**
 * Price a HappyWan generation. Returns the full snapshot; callers take `.credits` to charge
 * and persist the whole object so later admin price changes cannot reprice an accepted job.
 */
function priceHappyWanGeneration({ model, resolution, outputDuration, referenceVideoDurations, purpose = null }, pricingConfig) {
  return calculateHappyWanQuote(
    { model, resolution, outputDuration, referenceVideoDurations, purpose },
    pricingConfig,
  );
}

function isPublicHttpsUrl(str) {
  return typeof str === 'string' && /^https:\/\/[^/\s?#]+(?:[/?#]\S*)?$/i.test(str.trim());
}

function extractEditTableVideoRef(val, { projectId, purpose } = {}) {
  const s = String(val || '').trim();
  const assetMatch = s.match(/\/api\/edit-table\/asset\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9._-]+)(?:[?#].*)?$/);
  if (assetMatch) return { runId: assetMatch[1], filename: assetMatch[2] };
  const pipeMatch = s.match(/\/api\/pipeline-b\/media\/([a-zA-Z0-9_-]+)\/(raw|clean)(?:[?#].*)?$/);
  if (pipeMatch) return { runId: pipeMatch[1], filename: pipeMatch[2] === 'clean' ? 'clean_video.mp4' : 'raw_video.mp4' };
  if (s.startsWith('blob:') && purpose === 'edit_table' && projectId && /^[a-zA-Z0-9_-]{1,96}$/.test(String(projectId))) {
    return { runId: String(projectId), filename: 'raw_video.mp4' };
  }
  return null;
}

async function stageMediaUrlList(rawList, maxItems, kind, { resolveToPublicUrl, uploadImageToSupabase, storageService, prepareEditTableReferenceVideo = createEditTableAiReferenceVideo, onEditTableReferenceStaged, userId, projectId, purpose }) {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];
  const trimmed = rawList.filter(Boolean).slice(0, maxItems);
  const out = [];

  for (const item of trimmed) {
    const val = typeof item === 'string' ? item.trim() : String(item?.url || item?.data || '').trim();
    if (!val) continue;

    // Resolve Edit Table video references (blob:, /api/edit-table/asset/..., /api/pipeline-b/media/...)
    // to direct public HTTPS R2 URLs so external providers never hit local paths or Cloud Run's 32 MiB cap.
    if (kind === 'video') {
      const etRef = extractEditTableVideoRef(val, { projectId, purpose });
      const selectedSegments = item && typeof item === 'object' ? item.editTableSegments : null;
      if (etRef && purpose === 'edit_table' && Array.isArray(selectedSegments) && selectedSegments.length > 0) {
        const selectedVideo = await prepareEditTableReferenceVideo({
          runId: etRef.runId,
          userId,
          segments: selectedSegments,
        });
        if (!isPublicHttpsUrl(selectedVideo?.url)) {
          throw new Error('Could not stage the selected Edit Table clip for Tein.');
        }
        onEditTableReferenceStaged?.(selectedVideo);
        out.push(selectedVideo.url);
        continue;
      }
      if (etRef) {
        const publicEditUrl = await resolveEditTablePublicVideoUrl({
          runId: etRef.runId,
          filename: etRef.filename,
          userId,
          storageService,
        }).catch(() => null);
        if (isPublicHttpsUrl(publicEditUrl)) {
          out.push(publicEditUrl);
          continue;
        }
      }
    }

    if (isPublicHttpsUrl(val)) {
      out.push(val);
      continue;
    }

    // Convert base64 / data URI / relative path into a public HTTPS URL for Tein AI
    let staged = null;
    if (typeof resolveToPublicUrl === 'function') {
      try {
        staged = await resolveToPublicUrl(val, userId || 'anon', `magi2_${kind}`);
      } catch (_) {}
    }

    if (!isPublicHttpsUrl(staged) && val.startsWith('data:')) {
      const match = val.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const buffer = Buffer.from(match[2], 'base64');
        if (kind === 'image' && typeof uploadImageToSupabase === 'function') {
          try {
            staged = await uploadImageToSupabase(buffer, userId || 'anon', mimeType, undefined, 'reference', '1:1', 'Magic 2 Ref');
          } catch (_) {}
        } else if (storageService && typeof storageService.uploadBuffer === 'function') {
          try {
            const ext = mimeType.includes('wav') ? 'wav' : mimeType.includes('mpeg') || mimeType.includes('mp3') ? 'mp3' : mimeType.includes('quicktime') ? 'mov' : mimeType.includes('mp4') ? 'mp4' : 'bin';
            const key = `reference/magi2/${userId || 'anon'}/${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
            staged = await storageService.uploadBuffer(buffer, key, mimeType);
          } catch (_) {}
        }
      }
    }

    if (isPublicHttpsUrl(staged)) {
      out.push(staged);
    } else {
      throw new Error(`Magic 2 requires public HTTPS URLs for ${kind} references. Failed to stage one ${kind} input.`);
    }
  }

  return out;
}

const MOTION_CONTROL_FACE_PROFILE_PROMPT =
  'Generate a photorealistic 3/4 face profile studio portrait (head-and-shoulders, 45-degree three-quarter angle) of the EXACT same person shown in the reference photo on a clean neutral mid-gray studio background with even softbox lighting. Match this exact face 100%: identical facial bone structure, eyes, eyebrows, nose bridge, lips, jawline, ears, skin tone, hairstyle, facial hair, and upper wardrobe. Do not alter, beautify, or age the face. Zero text, zero watermarks.';

/**
 * Synthesizes a 3/4 portrait face profile from a single Motion Control subject photo so
 * HappyWan has multi-angle facial geometry and locks the exact face during head turns.
 * Best-effort: returns null on any error so generation never blocks.
 */
async function generateMotionControlFaceProfile({ subjectUrl, userId, storageService, uploadImageToSupabase }) {
  try {
    if (!isPublicHttpsUrl(subjectUrl)) return null;
    if (!process.env.GOOGLE_CLOUD_API_KEY?.trim()) return null;

    const imgResp = await fetch(subjectUrl, { signal: AbortSignal.timeout(8000) });
    if (!imgResp.ok) return null;
    const srcMime = (imgResp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
    const srcBuf = Buffer.from(await imgResp.arrayBuffer());
    if (!srcBuf.length || srcBuf.length > 12 * 1024 * 1024) return null;

    const { url, headers } = nano3Endpoint(null, null);
    const apiResp = await fetch(url, {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { inlineData: { mimeType: srcMime, data: srcBuf.toString('base64') } },
              { text: MOTION_CONTROL_FACE_PROFILE_PROMPT },
            ],
          },
        ],
        generationConfig: nano3Config('1K', '3:4'),
        safetySettings: NANO3_SAFETY_SETTINGS,
      }),
    });
    if (!apiResp.ok) return null;
    const json = await apiResp.json().catch(() => null);
    const parts = json?.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find((p) => p?.inlineData?.data);
    if (!imgPart) return null;

    const outMime = imgPart.inlineData.mimeType || 'image/jpeg';
    const outBuf = Buffer.from(imgPart.inlineData.data, 'base64');
    if (!outBuf.length) return null;

    if (storageService && typeof storageService.uploadBuffer === 'function') {
      const ext = outMime.includes('png') ? 'png' : 'jpg';
      const key = `reference/magi2/${userId || 'anon'}/face_profile_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
      const uploaded = await storageService.uploadBuffer(outBuf, key, outMime);
      if (isPublicHttpsUrl(uploaded)) return uploaded;
    }
    if (typeof uploadImageToSupabase === 'function') {
      const uploaded = await uploadImageToSupabase(outBuf, userId || 'anon', outMime, undefined, 'reference', '3:4', 'Motion Control 3/4 Face Profile');
      if (isPublicHttpsUrl(uploaded)) return uploaded;
    }
    return null;
  } catch (err) {
    console.warn('[MAGI2] 3/4 face profile generation skipped:', err?.message || err);
    return null;
  }
}

export default function createMagi2Router(deps = {}) {
  const router = express.Router();
  const {
    requireAuth,
    consumeCredits,
    claimOrCreateSpend,
    refundCredits,
    resolveToPublicUrl,
    uploadImageToSupabase,
    uploadVideoToSupabase,
    storageService,
    supabase,
    supabaseAdmin,
    createEditTableAiReferenceVideo: injectedEditTableAiReferenceVideo,
  } = deps;
  const stageEditTableAiReferenceVideo = typeof injectedEditTableAiReferenceVideo === 'function'
    ? injectedEditTableAiReferenceVideo
    : createEditTableAiReferenceVideo;
  const resolveReferenceVideos = typeof deps.resolveReferenceVideoDurations === 'function'
    ? deps.resolveReferenceVideoDurations
    : resolveReferenceVideoDurations;
  // Admin-first client so pricing rows are read/written with the service role when available.
  const pricingDb = supabaseAdmin || supabase || null;
  const authGuard = typeof requireAuth === 'function' ? createUtilityAuth(requireAuth) : (_req, _res, next) => next();

  magi2Queue.attachDeps({
    refundCredits,
    uploadVideoToSupabase,
    storageService,
  });

  // Queue & credential diagnostics
  router.get('/queue-health', async (_req, res) => {
    try {
      const health = await magi2Queue.getHealth();
      res.json({ success: true, ...health });
    } catch (err) {
      res.status(500).json({ error: err?.message || 'Failed to read Magic 2 queue health' });
    }
  });

  /**
   * Price preview for the Cinema side panel. The backend is the single source of truth:
   * the browser never computes a HappyWan price, and every internal cost / margin / FX
   * field is stripped by `toCustomerQuote` before it leaves the server.
   *
   * Public so the Generate button's Shorts badge works even while auth is hydrating or
   * before sign-in; remote FFprobe downloads only run for authenticated callers.
   */
  router.post('/quote', async (req, res) => {
    try {
      const model = String(req.body?.model || '').trim().toLowerCase();
      const isEditTableRequest = String(req.body?.purpose || '').trim().toLowerCase() === 'edit_table';
      if (model === MAGI2_MODEL && isEditTableRequest) {
        const pricingConfig = await loadHappyWanPricing({ supabase: pricingDb });
        const quotedVideos = req.body?.videos || req.body?.video_urls || req.body?.reference_video_urls || [];
        const quotedClips = Array.isArray(quotedVideos) ? quotedVideos : [];
        const referenceVideoDurations = collectReferenceVideoDurations({
          rawVideos: quotedClips,
          stagedVideos: quotedClips.map((item) => (typeof item === 'string' ? item : item?.url)),
          inputVideoDuration: req.body?.inputVideoDuration,
          refVideoDuration: req.body?.refVideoDuration,
        });
        const quote = calculateMagi2EditQuote({
          resolution: req.body?.resolution,
          outputDuration: req.body?.duration ?? req.body?.outputDuration,
          referenceVideoDurations,
        }, pricingConfig);
        return res.json({ success: true, quote: toCustomerMagi2EditQuote(quote) });
      }
      if (!isHappyWanModelId(model)) {
        return res.status(400).json({ error: 'Quotes are available for HappyWan and EditTable Magic 2.' });
      }
      const pricingConfig = await loadHappyWanPricing({ supabase: pricingDb });
      const quotedVideos = req.body?.videos || req.body?.video_urls || req.body?.reference_video_urls || [];
      const quotedClips = Array.isArray(quotedVideos) ? quotedVideos : [];
      let isAuthenticated = typeof requireAuth !== 'function';
      if (!isAuthenticated && req.headers?.authorization) {
        try {
          const user = await requireAuth(req);
          isAuthenticated = Boolean(user?.id);
        } catch (_) {
          isAuthenticated = false;
        }
      }
      // EditTable follows Cinema's output-second price and adds its small uplift; the selected
      // timeline slice conditions the edit but does not add another billable video duration.
      // Other quotes still measure reference seconds for authenticated callers.
      const referenceVideoDurations = isEditTableRequest
        ? []
        : isAuthenticated
        ? await resolveReferenceVideos(
            {
              rawVideos: quotedClips,
              stagedVideos: quotedClips.map((item) => (typeof item === 'string' ? item : item?.url)),
              inputVideoDuration: req.body?.inputVideoDuration,
              refVideoDuration: req.body?.refVideoDuration,
            },
            { deadlineMs: QUOTE_REFERENCE_PROBE_BUDGET_MS, concurrency: QUOTE_REFERENCE_PROBE_CONCURRENCY },
          )
        : collectReferenceVideoDurations({
            rawVideos: quotedClips,
            stagedVideos: quotedClips.map((item) => (typeof item === 'string' ? item : item?.url)),
            inputVideoDuration: req.body?.inputVideoDuration,
            refVideoDuration: req.body?.refVideoDuration,
          });
      const quote = calculateHappyWanQuote(
        {
          model,
          resolution: req.body?.resolution,
          outputDuration: req.body?.duration ?? req.body?.outputDuration,
          // Motion Control previews at its own flat margin — resolved by the SAME guard that
          // /generate charges with, so the preview and the charge can never disagree.
          purpose: resolveHappyWanPricingPurpose({
            requestedPurpose: req.body?.purpose,
            stagedVideoCount: quotedClips.length,
          }),
          referenceVideoDurations,
        },
        pricingConfig,
      );
      const customerQuote = toCustomerQuote(quote);
      if (isEditTableRequest) customerQuote.credits = editorHappyWanCredits(customerQuote.credits);
      return res.json({ success: true, quote: customerQuote });
    } catch (err) {
      const bad = err?.code === 'UNKNOWN_MODEL' || err?.code === 'UNSUPPORTED_RESOLUTION';
      return res.status(bad ? 400 : 503).json({ error: err?.message || 'Unable to price this generation.' });
    }
  });

  // Submit Magic 2 job into BullMQ/Redis FIFO queue (backed by Tein AI POST /v1/generate)
  router.post(['/generate', '/pipeline-c/generate'], authGuard, async (req, res) => {
    let deductedCost = 0;
    const userId = req.utilityUser?.id || req.user?.id || null;
    if (!userId && typeof requireAuth === 'function') {
      return res.status(401).json({ error: 'Authentication required' });
    }

    try {
      const {
        prompt = '',
        model,
        mode,
        first_frame_image,
        last_frame_image,
        images,
        videos,
        audios,
        image_urls,
        video_urls,
        audio_urls,
        reference_image_urls,
        reference_video_urls,
        reference_audio_urls,
        duration = 5,
        resolution = '720p',
        inputVideoDuration = 0,
        refVideoDuration = 0,
        aspect_ratio,
        aspectRatio = '16:9',
        generate_audio,
        generateAudio = true,
        generate_music,
        generateMusic,
        callback_url,
        projectId = 'default',
        purpose = null,
      } = req.body || {};
      const requestedEditTablePricing = String(purpose || '').trim().toLowerCase() === 'edit_table';

      const teinApiKey =
        req.headers['x-tein-key'] ||
        process.env.TEIN_API_KEY ||
        '';

      // Older Magic clients omit the model. Never silently switch an explicit HappyWan tier.
      const requestedModel = String(model || '').trim().toLowerCase();
      if (requestedModel.startsWith('happywan') && !isHappyWanModelId(requestedModel)) {
        return res.status(400).json({ error: 'Choose HappyWan Standard or Prime.' });
      }
      const resolvedModel = ALLOWED_MODELS.has(requestedModel) ? requestedModel : MAGI2_MODEL;
      const isHappyWan = isHappyWanModelId(resolvedModel);
      if (!String(teinApiKey).trim() && (isHappyWan || !isTopviewMagi2Configured())) {
        return res.status(503).json({
          error: isHappyWan
            ? 'HappyWan requires Tein credentials. Contact the studio administrator.'
            : 'Magic 2 credentials (TEIN_API_KEY or TOPVIEW_API_PLATFORM_KEY) are not configured on the server yet.',
        });
      }
      const modelLabel = resolvedModel === HAPPYWAN_STANDARD_MODEL
        ? 'HappyWan Standard'
        : isHappyWan
          ? 'HappyWan Prime'
          : 'Magic 2';

      // Resolve resolution and clamp duration & reference limits per model
      const requestedResolution = String(resolution).toLowerCase();
      const resolvedResolution = isHappyWan
        ? (HAPPYWAN_RESOLUTIONS.has(requestedResolution) ? requestedResolution : '720p')
        : (ALLOWED_RESOLUTIONS.has(requestedResolution) ? requestedResolution : '720p');
      // Magic 2: 720p caps at 15s, 1080p reaches the 30s ceiling.
      // HappyWan Prime: any duration from 1s up to 45s at 480p / 720p / 1080p.
      const maxDuration = resolvedResolution === '720p' ? 15 : 30;
      const requestedDuration = Math.round(Number(duration) || 5);
      const parsedDuration = isHappyWan
        ? Math.max(HAPPYWAN_MIN_DURATION, Math.min(HAPPYWAN_MAX_DURATION, requestedDuration))
        : Math.max(4, Math.min(maxDuration, requestedDuration));

      const maxImages = isHappyWan ? HAPPYWAN_MAX_IMAGES : (resolvedResolution === '720p' ? 9 : 10);
      const maxVideos = isHappyWan ? HAPPYWAN_MAX_VIDEOS : (resolvedResolution === '720p' ? 3 : 5);
      const maxAudios = isHappyWan ? HAPPYWAN_MAX_AUDIOS : (resolvedResolution === '720p' ? 3 : 5);

      const requestedAspect = aspect_ratio || aspectRatio;
      const resolvedAspect = ALLOWED_ASPECT_RATIOS.has(requestedAspect) && !(isHappyWan && requestedAspect === '21:9')
        ? requestedAspect
        : '16:9';
      const resolvedAudio = typeof generate_audio === 'boolean' ? generate_audio : Boolean(generateAudio);
      const hasExplicitMusicPref = typeof generate_music === 'boolean' || typeof generateMusic === 'boolean';
      const resolvedMusic = typeof generate_music === 'boolean'
        ? generate_music
        : typeof generateMusic === 'boolean'
          ? generateMusic
          : undefined;

      let selectedEditTableSourceDuration = 0;
      const stageDeps = {
        resolveToPublicUrl,
        uploadImageToSupabase,
        storageService,
        prepareEditTableReferenceVideo: stageEditTableAiReferenceVideo,
        onEditTableReferenceStaged: (selectedVideo) => {
          selectedEditTableSourceDuration += Number(selectedVideo?.duration) || 0;
        },
        userId,
        projectId,
        purpose,
      };

      // Stage every input to public HTTPS URLs. Both Tein models accept text, image
      // (first/last frame) and reference media, so nothing is dropped here — the mode
      // below is derived from what was actually staged.
      const rawImages = images || image_urls || reference_image_urls || [];
      const rawVideos = videos || video_urls || reference_video_urls || [];
      const rawAudios = audios || audio_urls || reference_audio_urls || [];
      const isEditTableRequest = requestedEditTablePricing && Array.isArray(rawVideos) && rawVideos.some((item) => {
        if (!item || typeof item !== 'object' || !Array.isArray(item.editTableSegments) || item.editTableSegments.length === 0) {
          return false;
        }
        const videoUrl = String(item.url || item.data || '').trim();
        return Boolean(extractEditTableVideoRef(videoUrl, { projectId, purpose }));
      });

      const stagedImages = await stageMediaUrlList(rawImages, maxImages, 'image', stageDeps);
      const stagedVideos = await stageMediaUrlList(rawVideos, maxVideos, 'video', stageDeps);
      const stagedAudios = await stageMediaUrlList(rawAudios, maxAudios, 'audio', stageDeps);
      const stagedFirstFrame = first_frame_image
        ? (await stageMediaUrlList([first_frame_image], 1, 'image', stageDeps))[0]
        : null;
      const stagedLastFrame = last_frame_image
        ? (await stageMediaUrlList([last_frame_image], 1, 'image', stageDeps))[0]
        : null;

      const hasStagedRefs = stagedImages.length > 0 || stagedVideos.length > 0 || stagedAudios.length > 0;
      const hasStagedFrames = Boolean(stagedFirstFrame || stagedLastFrame);
      // Both Tein models spell the reference mode "multi_reference".
      const referenceMode = 'multi_reference';

      // Honour an explicit mode when the model supports it, otherwise auto-detect from the inputs.
      const requestedMode = String(mode || '').trim();
      const requestedModeValid = isHappyWan ? HAPPYWAN_MODES.has(requestedMode) : ALLOWED_MODES.has(requestedMode);
      let resolvedMode = requestedModeValid
        ? (requestedMode === 'reference_to_video' ? referenceMode : requestedMode)
        : null;
      if (!resolvedMode) {
        resolvedMode = hasStagedRefs ? referenceMode : hasStagedFrames ? 'image_to_video' : 'text_to_video';
      }

      // Repair a mode the staged inputs cannot satisfy instead of failing the request outright.
      if (resolvedMode === 'image_to_video' && !stagedFirstFrame) {
        resolvedMode = hasStagedRefs ? referenceMode : 'text_to_video';
      }
      // Tein exposes reference media on happywan-prime through `multi_reference` only, so a
      // frame-plus-reference request is upgraded rather than silently dropping the references.
      if (isHappyWan && hasStagedRefs && resolvedMode === 'image_to_video') {
        resolvedMode = referenceMode;
      }
      if (resolvedMode === referenceMode && !hasStagedRefs) {
        resolvedMode = stagedFirstFrame ? 'image_to_video' : 'text_to_video';
      }

      // Validate Tein AI per-mode constraints
      if (resolvedMode === referenceMode) {
        if (stagedAudios.length > 0 && stagedImages.length === 0 && stagedVideos.length === 0) {
          return res.status(400).json({
            error: `${modelLabel} reference audio must be paired with at least one reference image or video.`,
          });
        }
      }

      const trimmedPrompt = String(prompt || '').trim().slice(0, 15000);
      if (resolvedMode === 'text_to_video' && !trimmedPrompt) {
        return res.status(400).json({
          error: `${modelLabel} requires a prompt describing the scene.`,
        });
      }
      const rawEffectivePrompt =
        trimmedPrompt ||
        'Cinematic video faithfully guided by the attached reference media with natural motion and synchronized sound.';
      const effectivePrompt = hasExplicitMusicPref
        ? applyCinemaAudioPreferences(rawEffectivePrompt, {
            generateAudio: resolvedAudio,
            generateMusic: resolvedMusic,
          })
        : rawEffectivePrompt;

      // Build strict Tein AI POST /v1/generate payload for the resolved model
      const payload = {
        model: resolvedModel,
        mode: resolvedMode,
        prompt: effectivePrompt,
        duration: parsedDuration,
        resolution: resolvedResolution,
      };

      // HappyWan Prime's documented surface has no generate_audio flag — only send it for Magic 2.
      if (!isHappyWan) {
        payload.generate_audio = hasExplicitMusicPref
          ? resolveEffectiveGenerateAudio({ generateAudio: resolvedAudio, generateMusic: resolvedMusic })
          : resolvedAudio;
      }

      // Every mode except image_to_video carries an aspect ratio.
      if (resolvedMode !== 'image_to_video') {
        payload.aspect_ratio = resolvedAspect;
      }

      if (isHappyWan) {
        // HappyWan Prime is all-in-one: a first/last frame and reference media can be
        // supplied in the same request, so forward whatever was staged.
        if (stagedFirstFrame) payload.first_frame_image = stagedFirstFrame;
        if (stagedLastFrame) payload.last_frame_image = stagedLastFrame;
        if (stagedImages.length > 0) payload.images = stagedImages;
        if (stagedVideos.length > 0) payload.videos = stagedVideos;
        if (stagedAudios.length > 0) payload.audios = stagedAudios;
      } else if (resolvedMode === 'image_to_video') {
        payload.first_frame_image = stagedFirstFrame;
        if (stagedLastFrame) payload.last_frame_image = stagedLastFrame;
      } else if (resolvedMode === referenceMode) {
        if (stagedImages.length > 0) payload.images = stagedImages;
        if (stagedVideos.length > 0) payload.videos = stagedVideos;
        if (stagedAudios.length > 0) payload.audios = stagedAudios;
      }

      if (isPublicHttpsUrl(callback_url)) {
        payload.callback_url = callback_url.trim();
      }

      const hasRefVideo = resolvedMode === referenceMode && stagedVideos.length > 0;
      const effectiveRefVideoDuration = Number(inputVideoDuration) || Number(refVideoDuration) || (hasRefVideo ? stagedVideos.length * 5 : 0);

      // HappyWan is priced by the centralized engine (server/config/happyWanPricing.js):
      // provider rates + USD→INR + duration margin tiers + monotonic floor + credit
      // conversion all live there and are admin-editable without a redeploy.
      // Reference-video seconds bill at the selected output resolution's rate and the
      // margin tier keys off the OUTPUT duration only — never output + reference.
      // Cinema reference jobs charge measured source seconds. EditTable intentionally follows
      // Cinema's output-only duration and applies the separate 5% EditTable uplift below.
      const referenceVideoDurations = isHappyWan && !isEditTableRequest
        ? await resolveReferenceVideos({
            rawVideos,
            stagedVideos,
            inputVideoDuration,
            refVideoDuration,
          })
        : resolvedModel === MAGI2_MODEL && isEditTableRequest && selectedEditTableSourceDuration > 0
          ? [selectedEditTableSourceDuration]
          : [];

      // Motion Control prices at a flat thin margin instead of the duration tiers. The profile
      // is only honoured for a genuine motion-transfer request — reference mode with exactly one
      // driver clip — so a Cinema shot cannot claim the lower margin by sending the flag alone.
      const pricingPurpose = resolveHappyWanPricingPurpose({
        requestedPurpose: req.body?.purpose,
        mode: resolvedMode,
        stagedVideoCount: stagedVideos.length,
        referenceMode,
      });

      // For single-photo Motion Control, synthesize a 3/4 portrait face profile so HappyWan
      // keeps the exact face across head turns (image references add zero video-duration cost).
      if (isHappyWan && pricingPurpose === 'motion_control' && stagedImages.length === 1) {
        const faceProfileUrl = await generateMotionControlFaceProfile({
          subjectUrl: stagedImages[0],
          userId,
          storageService,
          uploadImageToSupabase,
        });
        if (faceProfileUrl) {
          stagedImages.push(faceProfileUrl);
          payload.images = stagedImages;
          payload.prompt = `${payload.prompt} Match the exact face and 3/4 portrait profile shown in @Image2 (the same person as @Image1) across all head turns and angles.`.slice(0, 15000);
        }
      }

      let happyWanQuote = null;
      if (isHappyWan) {
        try {
          happyWanQuote = priceHappyWanGeneration(
            {
              model: resolvedModel,
              resolution: resolvedResolution,
              outputDuration: parsedDuration,
              referenceVideoDurations,
              purpose: pricingPurpose,
            },
            await loadHappyWanPricing({ supabase: pricingDb }),
          );
        } catch (priceErr) {
          const status = priceErr?.code === 'UNKNOWN_MODEL' || priceErr?.code === 'UNSUPPORTED_RESOLUTION' ? 400 : 503;
          return res.status(status).json({ error: priceErr?.message || `${modelLabel} pricing is unavailable right now.` });
        }
      }

      let magi2EditQuote = null;
      if (resolvedModel === MAGI2_MODEL && isEditTableRequest) {
        try {
          magi2EditQuote = calculateMagi2EditQuote({
            resolution: resolvedResolution,
            outputDuration: parsedDuration,
            referenceVideoDurations,
          }, await loadHappyWanPricing({ supabase: pricingDb }));
        } catch (priceErr) {
          return res.status(400).json({ error: priceErr?.message || 'Magic 2 EditTable pricing is unavailable.' });
        }
      }

      if (happyWanQuote && (req.path === '/pipeline-c/generate' || isEditTableRequest)) {
        const cinemaCredits = happyWanQuote.credits;
        happyWanQuote = { ...happyWanQuote, cinemaCredits, credits: editorHappyWanCredits(cinemaCredits) };
      }
      const creditCost = happyWanQuote
        ? happyWanQuote.credits
        : magi2EditQuote
          ? magi2EditQuote.credits
        : calculateMagi2ShortsCost({
            duration: parsedDuration,
            resolution: resolvedResolution,
            hasRefVideo,
            refVideoDuration: effectiveRefVideoDuration,
          });
      const creditReasonCharged = String(req.body?.creditReason || 'studio_magi2_generation').trim() || 'studio_magi2_generation';
      const chargeFn = typeof claimOrCreateSpend === 'function' ? claimOrCreateSpend : consumeCredits;
      if (userId && typeof chargeFn === 'function') {
        const spendRes = await chargeFn(userId, creditCost, creditReasonCharged, {
          engine: resolvedModel,
          provider: 'tein',
          mode: resolvedMode,
          duration: parsedDuration,
          resolution: resolvedResolution,
          aspect_ratio: resolvedAspect,
          images: stagedImages.length,
          videos: stagedVideos.length,
          audios: stagedAudios.length,
          ...(happyWanQuote || magi2EditQuote ? { pricingSnapshot: happyWanQuote || magi2EditQuote } : {}),
        });
        if (spendRes && spendRes.success === false) {
          return res.status(402).json({
            error: spendRes.error || `Insufficient Shorts. Need ${creditCost} Shorts for ${parsedDuration}s ${modelLabel} ${resolvedResolution} video.`,
            requiredCredits: creditCost,
          });
        }
        deductedCost = creditCost;
      }

      const jobId = `magi2_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const queued = await magi2Queue.enqueue({
        jobId,
        userId,
        projectId,
        payload,
        model: resolvedModel,
        aspectRatio: resolvedAspect,
        creditCost: deductedCost,
        teinApiKey: String(teinApiKey).trim(),
        // Frozen price at acceptance time — later admin price edits cannot reprice this job.
        pricingSnapshot: happyWanQuote || null,
        referenceVideoDurations,
      });

      return res.json({
        success: true,
        jobId: queued.jobId,
        requestId: queued.jobId,
        taskId: queued.jobId,
        status: queued.status,
        videoUrl: queued.videoUrl || null,
        url: queued.videoUrl || null,
        queuePosition: queued.queuePosition,
        queueMode: queued.queueMode,
        engine: resolvedModel,
        model: resolvedModel,
        provider: queued.provider,
        mode: resolvedMode,
        resolution: resolvedResolution,
        creditCost: deductedCost,
      });
    } catch (err) {
      if (deductedCost > 0 && userId && typeof refundCredits === 'function') {
        try {
          await refundCredits(userId, deductedCost, 'magi2_submit_error');
        } catch (_) {}
      }
      console.error('[MAGIC2] Generate error:', err?.message || err);
      return res.status(err?.status || 500).json({ error: err?.message || 'Failed to queue Magic 2 generation.' });
    }
  });

  // Poll Magic 2 job status (owner-scoped)
  router.get('/status/:jobId', authGuard, async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store');
      const { jobId } = req.params;
      const teinApiKey = req.headers['x-tein-key'] || process.env.TEIN_API_KEY || '';
      const job = await magi2Queue.getJob(jobId, teinApiKey);
      if (!job || (req.utilityUser?.id && job.userId && job.userId !== req.utilityUser.id)) {
        return res.status(404).json({ error: 'Magic 2 job not found or expired.' });
      }
      return res.json({
        success: true,
        jobId: job.jobId,
        requestId: job.requestId || job.jobId,
        status: job.status,
        queuePosition: job.queuePosition || 0,
        queueMode: job.queueMode,
        videoUrl: job.videoUrl || null,
        url: job.videoUrl || null,
        savedOnServer: Boolean(job.savedOnServer),
        error: job.error || null,
        engine: job.model === HAPPYWAN_STANDARD_MODEL
          ? 'HappyWan Standard'
          : isHappyWanModelId(job.model)
            ? 'HappyWan Prime'
            : 'Magic 2',
        model: job.model || MAGI2_MODEL,
        provider: job.provider,
      });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to check Magic 2 status.' });
    }
  });

  // Cancel Magic 2 job (owner-scoped)
  router.post('/cancel/:jobId', authGuard, async (req, res) => {
    try {
      const job = await magi2Queue.getJob(req.params.jobId);
      if (!job || (req.utilityUser?.id && job.userId && job.userId !== req.utilityUser.id)) {
        return res.status(404).json({ error: 'Magic 2 job not found.' });
      }
      const result = await magi2Queue.cancelJob(req.params.jobId);
      if (!result.found) return res.status(404).json({ error: 'Magic 2 job not found.' });
      return res.json({ success: true, status: result.status });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to cancel Magic 2 job.' });
    }
  });

  return router;
}
