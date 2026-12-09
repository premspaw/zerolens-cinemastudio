import {
  getVivixVideoQuality,
  isVivixVideoModel,
  VIVIX_MAX_MOTION_SECONDS,
  VIVIX_MAX_REFERENCE_SECONDS,
  VIVIX_RESOLUTION,
} from './vivixVideo.js';

export const MAGIC_VIDEO_MODEL = 'magi-2';
export const HAPPYWAN_VIDEO_MODEL = 'happywan-prime';
export const HAPPYWAN_STANDARD_VIDEO_MODEL = 'happywan-standard';

/* ────────────────────────────────────────────────────────────────────────────
 * MAYA (Vivix W1.2) — 5s / 10s / 15s clips at 720p, 1080p or 1440p.
 * ──────────────────────────────────────────────────────────────────────────── */
export const FILM_DURATIONS = [5, 10, 15];
export const FILM_ASPECT_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4'];

/* ────────────────────────────────────────────────────────────────────────────
 * MAGIC (Sand MAGI-2 via Tein AI) — 720p up to 15s, 1080p up to 30s.
 * Supports text-to-video, image-to-video (first/last frame) and multi-reference.
 * Reference limits are per resolution tier.
 * ──────────────────────────────────────────────────────────────────────────── */
export const MAGIC_MIN_DURATION = 4;
export const MAGIC_MAX_DURATION = 30;
export const MAGIC_DURATIONS = [4, 5, 6, 8, 10, 12, 15, 20, 25, 30];
export const MAGIC_DURATIONS_720P = [4, 5, 6, 8, 10, 12, 15];
export const MAGIC_RESOLUTIONS = ['720p', '1080p'];
export const MAGIC_ASPECT_RATIOS = ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'];
export const MAGIC_REFERENCE_LIMITS = {
  '720p': { images: 9, videos: 3, audios: 3 },
  '1080p': { images: 10, videos: 5, audios: 5 },
};

/* ────────────────────────────────────────────────────────────────────────────
 * HAPPYWAN PRIME (Alibaba Wan via Tein AI) — up to 45s at 480p / 720p / 1080p.
 * All-in-one: text-to-video, image-to-video (first/last frame) and
 * reference-to-video (up to 50 images, 10 videos and 10 audios).
 * ──────────────────────────────────────────────────────────────────────────── */
export const HAPPYWAN_MIN_DURATION = 1;
export const HAPPYWAN_MAX_DURATION = 45;
export const HAPPYWAN_DURATIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45];
export const HAPPYWAN_RESOLUTIONS = ['480p', '720p', '1080p'];
export const HAPPYWAN_ASPECT_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4'];
export const HAPPYWAN_REFERENCE_LIMITS = { images: 50, videos: 10, audios: 10 };

/* ────────────────────────────────────────────────────────────────────────────
 * REFERENCE CLIP LIMITS — how long a single reference video/audio clip may be,
 * and how much total reference footage an engine accepts.
 *
 * These are the numbers the reference deck prints AND the numbers the upload
 * handler enforces, so the label can never drift from the validation. Clip
 * ceilings follow the engine's own output ceiling: a reference clip longer than
 * the longest shot the model can render is never usable.
 * ──────────────────────────────────────────────────────────────────────────── */
export const HAPPYWAN_MAX_REFERENCE_VIDEO_SECONDS = HAPPYWAN_MAX_DURATION;

const CINEMA_REFERENCE_CLIP_LIMITS = {
  maya: {
    minSeconds: 0,
    maxSeconds: VIVIX_MAX_MOTION_SECONDS,
    maxTotalSeconds: VIVIX_MAX_REFERENCE_SECONDS,
  },
  magic: {
    minSeconds: 2,
    maxSeconds: MAGIC_MAX_DURATION,
    maxTotalSeconds: 30.5,
  },
  happywan: {
    minSeconds: 2,
    maxSeconds: HAPPYWAN_MAX_REFERENCE_VIDEO_SECONDS,
    maxTotalSeconds: HAPPYWAN_MAX_REFERENCE_VIDEO_SECONDS,
  },
};

function formatReferenceClipRange({ minSeconds, maxSeconds }) {
  return minSeconds > 0 ? `${minSeconds}–${maxSeconds}s` : `Up to ${maxSeconds}s`;
}

/** Per-engine reference clip window, with the label rendered exactly as shown in the deck. */
export function getCinemaReferenceClipLimits(engine) {
  const limits = isVivixVideoModel(engine)
    ? CINEMA_REFERENCE_CLIP_LIMITS.maya
    : isHappyWanVideoModel(engine)
      ? CINEMA_REFERENCE_CLIP_LIMITS.happywan
      : CINEMA_REFERENCE_CLIP_LIMITS.magic;
  return { ...limits, label: formatReferenceClipRange(limits) };
}

/** Both Tein HappyWan tiers share one provider surface and one pricing engine. */
export function isHappyWanVideoModel(engine) {
  return engine === HAPPYWAN_VIDEO_MODEL || engine === HAPPYWAN_STANDARD_VIDEO_MODEL;
}

export function isHappyWanStandardModel(engine) {
  return engine === HAPPYWAN_STANDARD_VIDEO_MODEL;
}

export function isMagicVideoModel(engine) {
  return engine === MAGIC_VIDEO_MODEL;
}

export function isCinemaVideoEngine(engine) {
  return engine === MAGIC_VIDEO_MODEL || isHappyWanVideoModel(engine) || isVivixVideoModel(engine);
}

export function cinemaVideoEngineLabel(engine) {
  if (isVivixVideoModel(engine)) return 'MAYA';
  if (isHappyWanStandardModel(engine)) return 'HappyWan Std';
  if (isHappyWanVideoModel(engine)) return 'HappyWan';
  return 'Magic';
}

export function getFilmSettings({ duration, resolution, aspectRatio } = {}) {
  return {
    duration: FILM_DURATIONS.includes(Number(duration)) ? Number(duration) : FILM_DURATIONS[0],
    resolution: getVivixVideoQuality(resolution) ? resolution : VIVIX_RESOLUTION,
    aspectRatio: FILM_ASPECT_RATIOS.includes(aspectRatio) ? aspectRatio : '16:9',
  };
}

/** MAGIC (MAGI-2): 720p caps at 15s; 1080p reaches the 30s ceiling. */
export function getMagicSettings({ duration, resolution, aspectRatio } = {}) {
  const res = MAGIC_RESOLUTIONS.includes(String(resolution).toLowerCase())
    ? String(resolution).toLowerCase()
    : '1080p';
  const maxDuration = res === '720p' ? 15 : MAGIC_MAX_DURATION;
  const numericDuration = Math.round(Number(duration) || 5);
  return {
    duration: Math.max(MAGIC_MIN_DURATION, Math.min(maxDuration, numericDuration)),
    resolution: res,
    aspectRatio: MAGIC_ASPECT_RATIOS.includes(aspectRatio) ? aspectRatio : '16:9',
  };
}

/** HAPPYWAN PRIME: any duration from 1s up to 45s at 480p / 720p / 1080p. */
export function getHappyWanSettings({ duration, resolution, aspectRatio } = {}) {
  const numericDuration = Math.round(Number(duration) || 5);
  return {
    duration: Math.max(HAPPYWAN_MIN_DURATION, Math.min(HAPPYWAN_MAX_DURATION, numericDuration)),
    resolution: HAPPYWAN_RESOLUTIONS.includes(String(resolution).toLowerCase())
      ? String(resolution).toLowerCase()
      : '720p',
    aspectRatio: HAPPYWAN_ASPECT_RATIOS.includes(aspectRatio) ? aspectRatio : '16:9',
  };
}

/**
 * Per-engine capability descriptor. The UI (mode tabs, parameter toggles,
 * reference deck) reads this so each toggle only offers what the model accepts.
 */
export function getCinemaEngineCapabilities(engine) {
  if (isVivixVideoModel(engine)) {
    return {
      label: 'MAYA',
      durations: FILM_DURATIONS,
      resolutions: ['720p', '1080p', '1440p'],
      aspectRatios: FILM_ASPECT_RATIOS,
      maxDuration: 15,
      supportsText: true,
      supportsImageFrames: true,
      supportsReferences: true,
      supportsAudio: true,
      referenceLimits: { images: 8, videos: 4, audios: 4 },
      referenceClipLimits: getCinemaReferenceClipLimits(engine),
    };
  }
  if (isHappyWanVideoModel(engine)) {
    return {
      label: cinemaVideoEngineLabel(engine),
      durations: HAPPYWAN_DURATIONS,
      resolutions: HAPPYWAN_RESOLUTIONS,
      aspectRatios: HAPPYWAN_ASPECT_RATIOS,
      maxDuration: HAPPYWAN_MAX_DURATION,
      supportsText: true,
      supportsImageFrames: true,
      supportsReferences: true,
      supportsAudio: true,
      referenceLimits: HAPPYWAN_REFERENCE_LIMITS,
      referenceClipLimits: getCinemaReferenceClipLimits(engine),
    };
  }
  return {
    label: 'Magic',
    durations: MAGIC_DURATIONS,
    resolutions: MAGIC_RESOLUTIONS,
    aspectRatios: MAGIC_ASPECT_RATIOS,
    maxDuration: MAGIC_MAX_DURATION,
    supportsText: true,
    supportsImageFrames: true,
    supportsReferences: true,
    supportsAudio: true,
    referenceLimits: MAGIC_REFERENCE_LIMITS['1080p'],
    referenceClipLimits: getCinemaReferenceClipLimits(engine),
  };
}

export function buildCinemaVideoRequest(engine, prompt, {
  sceneId, duration, resolution, aspectRatio, generateAudio, seed, projectId,
  firstFrame, lastFrame,
  images = [], videos = [], audios = [], inputVideoDuration,
}) {
  if (!isCinemaVideoEngine(engine)) throw new Error('Select a supported Cinema engine.');
  const hasReferences = images.length > 0 || videos.length > 0 || audios.length > 0;
  if (isVivixVideoModel(engine)) {
    if (firstFrame) {
      return {
        path: '/api/cinema/vivix/jobs',
        body: {
          sceneId, model: engine, duration, resolution, aspectRatio, seed,
          prompt: prompt.replace(/<START_FRAME>|@Image1\b/gi, 'the opening frame').replace(/<END_FRAME>|@Image2\b/gi, 'the closing frame'),
          firstFrame,
          ...(lastFrame ? { lastFrame } : {}),
        },
      };
    }
    return {
      path: '/api/cinema/vivix/jobs',
      body: {
        sceneId, model: engine, duration, resolution, aspectRatio, seed,
        prompt: hasReferences ? prompt.replace(/@(image|video|audio)(\d+)\b/gi, (_, type, index) => `reference ${type.toLowerCase()} ${index}`) : prompt,
        ...(images.length ? { referenceImages: images } : {}),
        ...(videos.length ? { referenceVideos: videos } : {}),
        ...(audios.length ? { referenceAudios: audios } : {}),
      },
    };
  }
  if (isHappyWanVideoModel(engine)) {
    // HappyWan Prime is an all-in-one model: text, first/last frame and reference
    // media are all valid inputs, so the mode is derived from what was attached.
    // Tein spells the reference mode "multi_reference" for happywan-prime too.
    const happy = getHappyWanSettings({ duration, resolution, aspectRatio });
    const hasFrames = Boolean(firstFrame || lastFrame);
    const mode = hasFrames && !hasReferences
      ? 'image_to_video'
      : hasReferences
        ? 'multi_reference'
        : 'text_to_video';
    return {
      path: '/api/magi2/generate',
      body: {
        // Preserve the selected tier (prime vs standard) — the server prices each separately.
        model: engine,
        mode,
        prompt,
        duration: happy.duration,
        resolution: happy.resolution,
        aspect_ratio: happy.aspectRatio,
        generate_audio: generateAudio,
        projectId,
        ...(firstFrame ? { first_frame_image: firstFrame } : {}),
        ...(lastFrame ? { last_frame_image: lastFrame } : {}),
        ...(images.length ? { images } : {}),
        ...(videos.length ? { videos } : {}),
        ...(audios.length ? { audios } : {}),
        ...(inputVideoDuration ? { inputVideoDuration } : {}),
      },
    };
  }
  // MAGIC (MAGI-2)
  const hasFrames = Boolean(firstFrame || lastFrame);
  const mode = hasFrames && !hasReferences
    ? 'image_to_video'
    : hasReferences
      ? 'multi_reference'
      : 'text_to_video';
  return {
    path: '/api/magi2/generate',
    body: {
      model: MAGIC_VIDEO_MODEL,
      mode,
      prompt, duration, resolution, aspect_ratio: aspectRatio, generate_audio: generateAudio, projectId,
      ...(firstFrame ? { first_frame_image: firstFrame } : {}),
      ...(lastFrame ? { last_frame_image: lastFrame } : {}),
      ...(hasReferences ? { images, videos, audios, inputVideoDuration } : {}),
    },
  };
}
