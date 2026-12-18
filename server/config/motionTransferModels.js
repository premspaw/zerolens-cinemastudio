import { calculateHappyWanQuote } from './happyWanPricing.js';
export const isMotionApi = engine => engine === 'happywan_standard' || engine === 'happywan_prime';
export const usesFullMotionClip = engine => isMotionApi(engine) || engine === 'magi_2' || engine === 'muse_2';
import { VIVIX_AUTO_MODEL_ID, VIVIX_MAX_MOTION_SECONDS, VIVIX_REFERENCE_LIMITS, VIVIX_VIDEO_QUALITIES } from '../../src/config/vivixVideo.js';

/**
 * ZeroLens Motion Transfer Studio — Central Model Registry & Pipeline Limits.
 *
 * Swap any Vertex AI or Seedance model here (or via MT_MODEL_* env vars)
 * without changing adapter, worker, or UI code.
 */

export const MOTION_TRANSFER_MODES = Object.freeze([
  'motion_transfer',
  'object_swap',
  'location_swap',
]);

export const MOTION_TRANSFER_LIMITS = Object.freeze({
  MIN_DURATION_SEC: 4,
  MAX_DURATION_SEC: 45,
  MAX_VIDEO_BYTES: 200 * 1024 * 1024, // 200 MB (supports up to 30s 1080p clips)
  MAX_IMAGE_BYTES: 10 * 1024 * 1024,  // 10 MB per photo
  MIN_CHARACTER_IMAGES: 1,
  MAX_CHARACTER_IMAGES: 8,
  MAX_LOCATION_IMAGES: 3,
});

// Flat Vertex AI pipeline prep fee (Video Vision + Forensics + 2x Nano Banana 2.1 + Prompt Compiler) at 2x wholesale (1 Coin = ₹2)
export const MOTION_TRANSFER_PREP_FEE = 14;

const SEEDANCE_PRO_30_SECOND_TOTALS = {
  '480p': 190,
  '720p': 427.5,
  '1080p': 1045,
};

export const MOTION_TRANSFER_ENGINES = Object.freeze({
  muse_2: {
    id: 'muse_2',
    label: 'Muse',
    tagline: 'Best quality',
    minDurationSec: 4,
    maxDurationSec: 30,
    maxReferenceImages: 20,
    supportedResolutions: ['720p'],
    defaultResolution: '720p',
    modelSlug: () => process.env.MT_MODEL_RENDER_MUSE || 'muse-video-2.0',
  },
  magi_2: {
    id: 'magi_2',
    retired: true,
    label: 'Happy Magic',
    maxDurationSec: 30,
    maxReferenceImages: 10,
    supportedResolutions: ['1080p'],
    defaultResolution: '1080p',
    modelSlug: () => process.env.MT_MODEL_RENDER_MAGI2 || 'magi-2',
    shortsPerSecond: { '1080p': (500 - MOTION_TRANSFER_PREP_FEE) / 30 },
  },
  vivix_film: {
    id: 'vivix_film',
    label: 'MAYA',
    minDurationSec: 5,
    maxDurationSec: VIVIX_MAX_MOTION_SECONDS,
    maxReferenceImages: VIVIX_REFERENCE_LIMITS.images,
    supportedResolutions: VIVIX_VIDEO_QUALITIES.map(({ resolution }) => resolution),
    defaultResolution: '720p',
    modelSlug: () => VIVIX_AUTO_MODEL_ID,
  },
  seedance_pro: {
    id: 'seedance_pro',
    label: 'Best',
    maxDurationSec: 30,
    maxReferenceImages: 30,
    supportedResolutions: ['480p', '720p', '1080p'],
    defaultResolution: '720p',
    modelSlug: () => process.env.MT_MODEL_RENDER_PRO || 'bytedance/seedance-2.5',
    shortsPerSecond: Object.fromEntries(
      Object.entries(SEEDANCE_PRO_30_SECOND_TOTALS).map(([resolution, total]) => [
        resolution,
        (total - MOTION_TRANSFER_PREP_FEE) / 30,
      ])
    ),
  },
  happywan_standard: {
    id: 'happywan_standard',
    label: 'Happy Standard',
    maxDurationSec: 45,
    maxReferenceImages: 50,
    supportedResolutions: ['480p', '720p', '1080p'],
    defaultResolution: '720p',
    modelSlug: () => 'happywan-standard',
  },
  happywan_prime: {
    id: 'happywan_prime',
    label: 'Happy Prime',
    maxDurationSec: 45,
    maxReferenceImages: 50,
    supportedResolutions: ['480p', '720p', '1080p'],
    defaultResolution: '720p',
    modelSlug: () => 'happywan-prime',
  },
  gemini_omni: {
    id: 'gemini_omni',
    label: 'Budget',
    maxDurationSec: 15,
    maxReferenceImages: 8,
    supportedResolutions: ['720p'],
    defaultResolution: '720p',
    modelSlug: () => process.env.MT_MODEL_RENDER_OMNI || 'gemini-omni-1.2-flash',
    shortsPerSecond: { '720p': 7.5 },
  },
  seedance_lite: {
    id: 'seedance_lite',
    retired: true,
    label: 'Fast',
    maxDurationSec: 15,
    maxReferenceImages: 9,
    supportedResolutions: ['480p', '720p'],
    defaultResolution: '720p',
    modelSlug: () => process.env.MT_MODEL_RENDER_LITE || 'bytedance/seedance-2.0-fast',
    shortsPerSecond: { '480p': 4, '720p': 8 },
  },
});

export function getMotionTransferMaxDuration(engine) {
  const spec = MOTION_TRANSFER_ENGINES[engine] || MOTION_TRANSFER_ENGINES.seedance_pro;
  return spec.maxDurationSec;
}

export function getMotionTransferMinDuration(engine) {
  return MOTION_TRANSFER_ENGINES[engine]?.minDurationSec ?? MOTION_TRANSFER_LIMITS.MIN_DURATION_SEC;
}

export function getMotionTransferOutputDuration(engine, seconds) {
  return Math.max(getMotionTransferMinDuration(engine), Math.min(getMotionTransferMaxDuration(engine), Math.round(Number(seconds) || 8)));
}

/**
 * Resolves the active model map dynamically so env var updates or later
 * model mappings take effect in one place.
 */
export function getMotionTransferModelMap() {
  return {
    // Slot 1: Full 4-30s video motion, camera, lighting & beat choreography analysis (Google AI Studio LLM Brain)
    videoVision: process.env.MT_MODEL_VIDEO_VISION || 'gemini-4-carbon',

    // Slot 2: Face / subject / object photo forensics & identity lock extraction (Google AI Studio LLM Brain)
    subjectInspector: process.env.MT_MODEL_SUBJECT_INSPECTOR || 'gemini-4-neon',

    // Slot 3: 3-view character / product turnaround sheet (Vertex AI Image Gen — NEW account only)
    characterSheetGen: process.env.MT_MODEL_CHARACTER_SHEET || 'gemini-nano-banana-3',

    // Slot 4: Clean background plate / location swap plate (Vertex AI Image Edit — NEW account only)
    environmentPlateEd: process.env.MT_MODEL_ENV_PLATE_EDIT || 'gemini-nano-banana-3',

    // Slot 5: Seedance 2.5 / Omni 1.2 / Magi 2 Director-Brief prompt compiler (Google AI Studio LLM Brain)
    promptCompiler: process.env.MT_MODEL_PROMPT_COMPILER || 'gemini-4-neon',

    // Slot 6: Video renderers (Meta Muse 2 / Tein HappyWan / Vivix MAYA / Seedance / Omni)
    renderMuse: MOTION_TRANSFER_ENGINES.muse_2.modelSlug(),
    renderMagi2: MOTION_TRANSFER_ENGINES.magi_2.modelSlug(),
    renderFilm: MOTION_TRANSFER_ENGINES.vivix_film.modelSlug(),
    renderPro: MOTION_TRANSFER_ENGINES.seedance_pro.modelSlug(),
    renderOmni: MOTION_TRANSFER_ENGINES.gemini_omni.modelSlug(),
    renderLite: MOTION_TRANSFER_ENGINES.seedance_lite.modelSlug(),

    // Optional self-hosted Depth Anything V2 endpoint (Modal T4 worker)
    depthWorkerUrl: (process.env.MODAL_DEPTH_WORKER_URL || process.env.MODAL_GPU_WORKER_URL || '').trim(),
  };
}

/**
 * Calculates estimated Shorts credits for a Motion Transfer job.
 * Includes a small flat prep fee for Vertex AI Vision + Plates + Sheet.
 */
export function estimateMotionTransferShorts({ engine = 'seedance_pro', durationSec = 8, resolution = '1080p', motionSeconds = durationSec } = {}) {
  const spec = MOTION_TRANSFER_ENGINES[engine] || MOTION_TRANSFER_ENGINES.seedance_pro;
  const clampedDur = getMotionTransferOutputDuration(engine, durationSec);
  const resKey = spec.supportedResolutions.includes(resolution) ? resolution : spec.defaultResolution;
  if (engine === 'muse_2') {
    // Meta Muse Video 2 (muse-video-2.0) Video-to-Video / Remix:
    // Meta bills BOTH input video seconds + output video seconds at $0.08/s (e.g. 15s clip -> 30s billed, 20s -> 40s, 30s -> 60s).
    // Uses realized ₹1.7392/Coin and 30% true gross margin (+20% base + 10% Remix uplift) + flat Vertex prep fee.
    const sourceSeconds = Number(motionSeconds) > 0 ? Math.min(30, Math.ceil(Number(motionSeconds))) : clampedDur;
    const billableSeconds = sourceSeconds + clampedDur;
    const apiCostInr = billableSeconds * 0.08 * 96; // ₹7.68 per billable second
    const sellingInr = apiCostInr / (1 - 0.30);     // 30% true gross margin
    const realizedInrPerCoin = 1.7392;
    return Math.max(1, Math.ceil(sellingInr / realizedInrPerCoin + MOTION_TRANSFER_PREP_FEE));
  }
  if (engine === 'vivix_film') {
    // Motion Control MAYA pricing (+20% margin, 1 Coin = ₹2):
    // 720p: 5s = 20, 10s = 40, 15s = 60
    // 1080p: 5s = 40, 10s = 80, 15s = 120
    // 1440p (2K): 5s = 111, 10s = 207, 15s = 303
    if (resKey === '720p') return Math.ceil((60 / 15) * clampedDur);
    if (resKey === '1080p') return Math.ceil((120 / 15) * clampedDur);
    return Math.ceil((12.5 + 16 * clampedDur) * 1.2);
  }
  if (isMotionApi(engine)) {
    const sourceSeconds = Number(motionSeconds) > 0 ? Number(motionSeconds) : clampedDur;
    return calculateHappyWanQuote({
      model: spec.modelSlug(),
      resolution: resKey,
      outputDuration: clampedDur,
      referenceVideoDurations: [sourceSeconds],
      purpose: 'motion_control',
    }).credits;
  }
  const perSec = spec.shortsPerSecond[resKey] || Object.values(spec.shortsPerSecond)[0];
  return Math.ceil(clampedDur * perSec + MOTION_TRANSFER_PREP_FEE);
}

/**
 * Clean background reference frames, separate from the full frame scan.
 */
export function getKeyframeTimestampsForDuration(durationSec, suggestedTimestamps = []) {
  const dur = Math.max(4, Math.min(MOTION_TRANSFER_LIMITS.MAX_DURATION_SEC, Number(durationSec) || 8));
  const targetCount = dur <= 10 ? 2 : dur <= 20 ? 3 : dur <= 30 ? 4 : 5;

  const validSuggested = (Array.isArray(suggestedTimestamps) ? suggestedTimestamps : [])
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n >= 0.2 && n <= dur - 0.2)
    .sort((a, b) => a - b);

  if (validSuggested.length >= targetCount) {
    return validSuggested.slice(0, targetCount);
  }

  // Evenly spaced fallback timestamps across the clip
  const out = [];
  for (let i = 0; i < targetCount; i++) {
    const ratio = (i + 0.5) / targetCount;
    out.push(Number((dur * ratio).toFixed(2)));
  }
  return out;
}
