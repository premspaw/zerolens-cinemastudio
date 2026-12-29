import {
  getVivixVideoQuality,
  isVivixVideoModel,
  VIVIX_MAX_MOTION_SECONDS,
  VIVIX_MAX_REFERENCE_SECONDS,
  VIVIX_RESOLUTION,
} from './vivixVideo.js';
import {
  applyCinemaAudioPreferences,
  resolveEffectiveGenerateAudio,
} from './cinemaAudioPrompt.js';

export const MAGIC_VIDEO_MODEL = 'magi-2';
export const HAPPYWAN_VIDEO_MODEL = 'happywan-prime';
export const HAPPYWAN_STANDARD_VIDEO_MODEL = 'happywan-standard';
export const MUSE_VIDEO_MODEL = 'muse-video-2';
export const KLING_45_PREVIEW_MODEL = 'kling-4.5-preview';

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
 * META MUSE VIDEO 2 (muse-video-2.0 via api.meta.ai/v1/videos)
 * 4–30s at 720p across 16:9, 9:16, 1:1, 4:3, 3:4, 21:9.
 * Supports up to 20 reference images (@Image1..), 5 reference videos (@Video1..,
 * 4–30s each, 30s total), 5 reference audios (@Audio1..), and previous_video.
 * ──────────────────────────────────────────────────────────────────────────── */
export const MUSE_MIN_DURATION = 4;
export const MUSE_MAX_DURATION = 30;
export const MUSE_DURATIONS = [4, 5, 6, 8, 10, 12, 15, 20, 25, 30];
export const MUSE_RESOLUTIONS = ['720p'];
export const MUSE_ASPECT_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];
export const MUSE_REFERENCE_LIMITS = { images: 20, videos: 5, audios: 5 };

/* ────────────────────────────────────────────────────────────────────────────
 * KLING 4.5 PREVIEW (kling-v4-5 via Tein AI) — Anime Studio default.
 * 3–45s at 480p (default, $0.049/s + 10% margin) or 1080p ($0.197/s + 10% margin).
 * Audio/SFX is always generated natively (no off switch); Music pill controls
 * whether background music is allowed. Supports Text-to-Video (adaptive + 6
 * fixed ratios) & Image-to-Video (first_frame_image + optional last_frame_image).
 * ──────────────────────────────────────────────────────────────────────────── */
export const KLING_45_MIN_DURATION = 3;
export const KLING_45_MAX_DURATION = 45;
export const KLING_45_DURATIONS = [3, 5, 8, 10, 15, 20, 25, 30, 35, 40, 45];
export const KLING_45_RESOLUTIONS = ['480p', '1080p'];
export const KLING_45_ASPECT_RATIOS = ['16:9', '9:16', '1:1', '21:9', '4:3', '3:4', 'adaptive'];
export const KLING_45_REFERENCE_LIMITS = { images: 10, videos: 0, audios: 0 };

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
  muse: {
    minSeconds: 4,
    maxSeconds: MUSE_MAX_DURATION,
    maxTotalSeconds: MUSE_MAX_DURATION,
  },
};

function formatReferenceClipRange({ minSeconds, maxSeconds }) {
  return minSeconds > 0 ? `${minSeconds}–${maxSeconds}s` : `Up to ${maxSeconds}s`;
}

/** Per-engine reference clip window, with the label rendered exactly as shown in the deck. */
export function getCinemaReferenceClipLimits(engine) {
  const limits = isVivixVideoModel(engine)
    ? CINEMA_REFERENCE_CLIP_LIMITS.maya
    : isMuseVideoModel(engine)
      ? CINEMA_REFERENCE_CLIP_LIMITS.muse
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

export function isMuseVideoModel(engine) {
  return engine === MUSE_VIDEO_MODEL || engine === 'muse-video-2.0';
}

export function isKling45PreviewModel(engine) {
  const val = String(engine || '').trim().toLowerCase();
  return (
    val === KLING_45_PREVIEW_MODEL ||
    val === 'kling-v4-5' ||
    val === 'kling-4.5-preview/text-to-video' ||
    val === 'kling-4.5-preview/image-to-video'
  );
}

export function isCinemaVideoEngine(engine) {
  return (
    engine === MAGIC_VIDEO_MODEL ||
    isHappyWanVideoModel(engine) ||
    isVivixVideoModel(engine) ||
    isMuseVideoModel(engine) ||
    isKling45PreviewModel(engine)
  );
}

/** Maximum seconds returned by one provider generation call for this engine. */
export function getCinemaVideoGenerationMaxDuration(engine, resolution = '720p') {
  const model = String(engine || '').trim().toLowerCase();
  const res = String(resolution || '720p').trim().toLowerCase();
  if (isKling45PreviewModel(model)) return KLING_45_MAX_DURATION;
  if (isMuseVideoModel(model) || model.includes('muse-video')) return MUSE_MAX_DURATION;
  if (isHappyWanVideoModel(model) || model.includes('happywan')) return HAPPYWAN_MAX_DURATION;
  if (isVivixVideoModel(model) || model === 'maya' || model.includes('vivix')) return 15;
  if (isMagicVideoModel(model) || /^(magic|magic-2|magi2)$/.test(model)) {
    return res === '720p' ? 15 : MAGIC_MAX_DURATION;
  }
  // Omni Flash and any future unclassified engine use the conservative 15s limit.
  return 15;
}

export function cinemaVideoEngineLabel(engine) {
  if (isKling45PreviewModel(engine)) return 'Kling 4.5 Preview';
  if (isMuseVideoModel(engine)) return 'Muse';
  if (isVivixVideoModel(engine)) return 'MAYA';
  if (isHappyWanStandardModel(engine)) return 'HappyWan Standard';
  if (isHappyWanVideoModel(engine)) return 'HappyWan Prime';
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

/** META MUSE VIDEO 2: 4–30s at 720p across 16:9, 9:16, 1:1, 4:3, 3:4, 21:9. */
export function getMuseSettings({ duration, aspectRatio } = {}) {
  const numericDuration = Math.round(Number(duration) || 10);
  return {
    duration: Math.max(MUSE_MIN_DURATION, Math.min(MUSE_MAX_DURATION, numericDuration)),
    resolution: '720p',
    aspectRatio: MUSE_ASPECT_RATIOS.includes(aspectRatio) ? aspectRatio : '16:9',
  };
}

/** KLING 4.5 PREVIEW: 3–45s at 480p (default) or 1080p. */
export function getKling45Settings({ duration, resolution, aspectRatio } = {}) {
  const numericDuration = Math.round(Number(duration) || 5);
  const res = KLING_45_RESOLUTIONS.includes(String(resolution || '').toLowerCase())
    ? String(resolution).toLowerCase()
    : '480p';
  return {
    duration: Math.max(KLING_45_MIN_DURATION, Math.min(KLING_45_MAX_DURATION, numericDuration)),
    resolution: res,
    aspectRatio: KLING_45_ASPECT_RATIOS.includes(aspectRatio) ? aspectRatio : '16:9',
  };
}

/**
 * Per-engine capability descriptor. The UI (mode tabs, parameter toggles,
 * reference deck) reads this so each toggle only offers what the model accepts.
 */
export function getCinemaEngineCapabilities(engine) {
  if (isKling45PreviewModel(engine)) {
    return {
      label: 'Kling 4.5 Preview',
      durations: KLING_45_DURATIONS,
      resolutions: KLING_45_RESOLUTIONS,
      aspectRatios: KLING_45_ASPECT_RATIOS,
      maxDuration: KLING_45_MAX_DURATION,
      supportsText: true,
      supportsImageFrames: true,
      supportsReferences: true,
      supportsAudio: true,
      sfxAlwaysOn: true,
      referenceLimits: KLING_45_REFERENCE_LIMITS,
      referenceClipLimits: { minSeconds: 0, maxSeconds: 0, maxTotalSeconds: 0, label: '' },
    };
  }
  if (isMuseVideoModel(engine)) {
    return {
      label: 'Muse',
      durations: MUSE_DURATIONS,
      resolutions: MUSE_RESOLUTIONS,
      aspectRatios: MUSE_ASPECT_RATIOS,
      maxDuration: MUSE_MAX_DURATION,
      supportsText: true,
      supportsImageFrames: true,
      supportsReferences: true,
      supportsAudio: true,
      referenceLimits: MUSE_REFERENCE_LIMITS,
      referenceClipLimits: getCinemaReferenceClipLimits(engine),
    };
  }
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

export async function prepareStudioVideoRequest(engine, prompt, options, upload) {
  const label = cinemaVideoEngineLabel(engine);
  const stage = async (items = [], kind) => {
    if (!items.length) return [];
    const urls = await upload(items, kind, label);
    if (urls.length !== items.length || urls.some(url => !/^https:\/\//i.test(url))) {
      throw new Error(`Please reattach the ${kind} reference. Upload failed.`);
    }
    return urls;
  };
  const images = await stage(options.image_urls, 'image');
  const clips = options.video_urls || [];
  const videos = (await stage(clips, 'video')).map((url, index) => {
    const duration = Number(clips[index]?.duration);
    return isHappyWanVideoModel(engine) && duration > 0 ? { url, duration } : url;
  });
  const audios = await stage(options.audio_urls, 'audio');
  const frame = async source => source ? (await stage([source], 'image'))[0] : undefined;
  return buildCinemaVideoRequest(engine, prompt, {
    ...options,
    ...(engine === MAGIC_VIDEO_MODEL ? getMagicSettings(options) : {}),
    images, videos, audios,
    firstFrame: await frame(options.firstFrame),
    lastFrame: await frame(options.lastFrame),
  });
}

export function buildCinemaVideoRequest(engine, prompt, {
  sceneId, duration, resolution, aspectRatio, generateAudio, generateMusic = false, seed, projectId,
  firstFrame, lastFrame,
  images = [], videos = [], audios = [], inputVideoDuration,
  previousVideo, userId, creditCost, mode: requestedMode, editVideoUrl,
}) {
  if (!isCinemaVideoEngine(engine)) throw new Error('Select a supported Cinema engine.');
  const hasReferences = images.length > 0 || videos.length > 0 || audios.length > 0;
  const effectiveAudio = resolveEffectiveGenerateAudio({
    generateAudio: generateAudio !== false,
    generateMusic,
  });
  const applyAudioPrompt = (text) => applyCinemaAudioPreferences(text, {
    generateAudio: generateAudio !== false,
    generateMusic,
  });
  if (isKling45PreviewModel(engine)) {
    const kling = getKling45Settings({
      duration,
      resolution,
      aspectRatio: aspectRatio === 'auto' ? 'adaptive' : aspectRatio,
    });
    // Tein AI Kling Video 4.5 (kling-v4-5) always generates native audio/SFX (no off switch).
    // SFX is always ON in the prompt; only Music is toggleable via the Music pill.
    const klingPrompt = applyCinemaAudioPreferences(prompt, {
      generateAudio: true,
      generateMusic: Boolean(generateMusic),
    });
    const allImages = [firstFrame, ...images].filter(Boolean).slice(0, KLING_45_REFERENCE_LIMITS.images);
    const hasImg = allImages.length > 0;
    const mode = hasImg ? 'image_to_video' : 'text_to_video';
    return {
      path: '/api/magi2/generate',
      body: {
        model: 'kling-v4-5',
        mode,
        prompt: klingPrompt,
        duration: kling.duration,
        resolution: kling.resolution,
        ...(mode === 'text_to_video' ? { aspect_ratio: kling.aspectRatio } : {}),
        generate_music: Boolean(generateMusic),
        projectId: projectId || 'default',
        ...(hasImg ? { first_frame_image: allImages[0], images: allImages } : {}),
      },
    };
  }
  if (isMuseVideoModel(engine)) {
    const muse = getMuseSettings({ duration, aspectRatio });
    const frameImages = [firstFrame, lastFrame].filter(Boolean);
    const frameOffset = frameImages.length;
    const referenceImages = [...frameImages, ...images].slice(0, MUSE_REFERENCE_LIMITS.images);
    // Meta Muse Video 2 requires case-sensitive @Image1, @Video1, @Audio1 tags.
    let normalizedPrompt = String(prompt || '')
      .replace(/@image(\d+)\b/gi, (_, index) => `@Image${Number(index) + frameOffset}`)
      .replace(/@video(\d+)\b/gi, (_, index) => `@Video${Number(index)}`)
      .replace(/@audio(\d+)\b/gi, (_, index) => `@Audio${Number(index)}`);
    if (firstFrame) {
      normalizedPrompt = normalizedPrompt.replace(/<START_FRAME>/gi, '@Image1');
    }
    if (lastFrame) {
      normalizedPrompt = normalizedPrompt.replace(/<END_FRAME>/gi, frameImages.length > 1 ? '@Image2' : '@Image1');
    }
    const isEditMode = requestedMode === 'edit' && Boolean(editVideoUrl || videos[0]);
    return {
      path: isEditMode ? '/api/muse-video/edit' : '/api/muse-video/generate',
      body: {
        model: 'muse-video-2.0',
        ...(isEditMode ? { mode: 'edit', videoUrl: editVideoUrl || videos[0] } : {}),
        prompt: applyAudioPrompt(normalizedPrompt),
        duration: muse.duration,
        ratio: muse.aspectRatio,
        aspectRatio: muse.aspectRatio,
        resolution: '720p',
        folder: 'cinema',
        projectId: projectId || 'default',
        engineLabel: isEditMode ? 'Muse Edit' : 'Muse',
        ...(userId ? { userId } : {}),
        ...(Number.isFinite(Number(creditCost)) && Number(creditCost) > 0 ? { creditCost: Math.round(Number(creditCost)) } : {}),
        ...(referenceImages.length ? { referenceImages } : {}),
        ...(!isEditMode && videos.length ? { referenceVideos: videos.slice(0, MUSE_REFERENCE_LIMITS.videos) } : {}),
        ...(!isEditMode && audios.length ? { referenceAudios: audios.slice(0, MUSE_REFERENCE_LIMITS.audios) } : {}),
        ...(!isEditMode && previousVideo ? { previousVideo } : {}),
      },
    };
  }
  if (isVivixVideoModel(engine)) {
    if (firstFrame) {
      const normalizedPrompt = prompt
        .replace(/<START_FRAME>|@Image1\b/gi, 'the opening frame')
        .replace(/<END_FRAME>|@Image2\b/gi, 'the closing frame');
      return {
        path: '/api/cinema/vivix/jobs',
        body: {
          sceneId, model: engine, duration, resolution, aspectRatio, seed,
          prompt: applyAudioPrompt(normalizedPrompt),
          firstFrame,
          ...(lastFrame ? { lastFrame } : {}),
        },
      };
    }
    const normalizedPrompt = hasReferences
      ? prompt.replace(/@(image|video|audio)(\d+)\b/gi, (_, type, index) => `reference ${type.toLowerCase()} ${index}`)
      : prompt;
    return {
      path: '/api/cinema/vivix/jobs',
      body: {
        sceneId, model: engine, duration, resolution, aspectRatio, seed,
        prompt: applyAudioPrompt(normalizedPrompt),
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
        prompt: applyAudioPrompt(prompt),
        duration: happy.duration,
        resolution: happy.resolution,
        aspect_ratio: happy.aspectRatio,
        generate_audio: effectiveAudio,
        generate_music: Boolean(generateMusic),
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
      prompt: applyAudioPrompt(prompt),
      duration, resolution, aspect_ratio: aspectRatio,
      generate_audio: effectiveAudio,
      generate_music: Boolean(generateMusic),
      projectId,
      ...(firstFrame ? { first_frame_image: firstFrame } : {}),
      ...(lastFrame ? { last_frame_image: lastFrame } : {}),
      ...(hasReferences ? { images, videos, audios, inputVideoDuration } : {}),
    },
  };
}
