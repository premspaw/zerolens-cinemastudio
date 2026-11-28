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
  MAX_DURATION_SEC: 30,
  MAX_VIDEO_BYTES: 100 * 1024 * 1024, // 100 MB (supports up to 30s 1080p clips)
  MAX_IMAGE_BYTES: 10 * 1024 * 1024,  // 10 MB per photo
  MIN_CHARACTER_IMAGES: 1,
  MAX_CHARACTER_IMAGES: 8,
  MAX_LOCATION_IMAGES: 3,
});

export const MOTION_TRANSFER_ENGINES = Object.freeze({
  seedance_pro: {
    id: 'seedance_pro',
    label: 'ZeroLens Pro (Seedance 2.5 Omni)',
    maxDurationSec: 30,
    maxReferenceImages: 30,
    supportedResolutions: ['720p', '1080p'],
    defaultResolution: '1080p',
    modelSlug: () => process.env.MT_MODEL_RENDER_PRO || 'bytedance/seedance-2.5',
    shortsPerSecond: { '720p': 20, '1080p': 30 },
  },
  gemini_omni: {
    id: 'gemini_omni',
    label: 'Vertex Omni 1.2 (Gemini Omni Flash)',
    maxDurationSec: 30,
    maxReferenceImages: 8,
    supportedResolutions: ['720p', '1080p'],
    defaultResolution: '720p',
    modelSlug: () => process.env.MT_MODEL_RENDER_OMNI || 'gemini-omni-1.2-flash',
    shortsPerSecond: { '720p': 12, '1080p': 18 },
  },
  seedance_lite: {
    id: 'seedance_lite',
    label: 'ZeroLens Lite (Seedance 2.0 Fast)',
    maxDurationSec: 15,
    maxReferenceImages: 9,
    supportedResolutions: ['480p', '720p'],
    defaultResolution: '720p',
    modelSlug: () => process.env.MT_MODEL_RENDER_LITE || 'bytedance/seedance-2-fast',
    shortsPerSecond: { '480p': 8, '720p': 14 },
  },
});

/**
 * Resolves the active model map dynamically so env var updates or later
 * model mappings take effect in one place.
 */
export function getMotionTransferModelMap() {
  return {
    // Slot 1: Full 4-30s video motion, camera, lighting & beat choreography analysis
    videoVision: process.env.MT_MODEL_VIDEO_VISION || 'gemini-4-hydrogen',

    // Slot 2: Face / subject / object photo forensics & identity lock extraction
    subjectInspector: process.env.MT_MODEL_SUBJECT_INSPECTOR || 'gemini-4-neon',

    // Slot 3: 3-view character / product turnaround sheet (Vertex AI Image Gen — NEW account only)
    characterSheetGen: process.env.MT_MODEL_CHARACTER_SHEET || 'gemini-nano-banana-2.1',

    // Slot 4: Clean background plate / location swap plate (Vertex AI Image Edit — NEW account only)
    environmentPlateEd: process.env.MT_MODEL_ENV_PLATE_EDIT || 'gemini-nano-banana-2.1',

    // Slot 5: Seedance 2.5 / Omni 1.2 Director-Brief prompt compiler
    promptCompiler: process.env.MT_MODEL_PROMPT_COMPILER || 'gemini-4-neon',

    // Slot 6: Video renderers (Topview Seedance 2.5 / Vertex Gemini Omni 1.2 / Seedance Fast)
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
export function estimateMotionTransferShorts({ engine = 'seedance_pro', durationSec = 8, resolution = '1080p' } = {}) {
  const spec = MOTION_TRANSFER_ENGINES[engine] || MOTION_TRANSFER_ENGINES.seedance_pro;
  const clampedDur = Math.max(
    MOTION_TRANSFER_LIMITS.MIN_DURATION_SEC,
    Math.min(spec.maxDurationSec, Math.round(Number(durationSec) || 8))
  );
  const resKey = spec.supportedResolutions.includes(resolution) ? resolution : spec.defaultResolution;
  const perSec = spec.shortsPerSecond[resKey] || Object.values(spec.shortsPerSecond)[0];
  const prepFee = 6; // Vertex AI Vision + Character Sheet + Clean Plates + Compiler
  return Math.ceil(clampedDur * perSec + prepFee);
}

/**
 * Dynamic keyframe count based on clip length (4-30s).
 */
export function getKeyframeTimestampsForDuration(durationSec, suggestedTimestamps = []) {
  const dur = Math.max(4, Math.min(30, Number(durationSec) || 8));
  const targetCount = dur <= 10 ? 2 : dur <= 20 ? 3 : 4;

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
