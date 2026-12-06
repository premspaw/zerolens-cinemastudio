import { getVivixVideoQuality, isVivixVideoModel, VIVIX_RESOLUTION } from './vivixVideo.js';

export const MAGIC_VIDEO_MODEL = 'magi-2';
export const FILM_DURATIONS = [5, 10, 15];
export const FILM_ASPECT_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4'];

export function isCinemaVideoEngine(engine) {
  return engine === MAGIC_VIDEO_MODEL || isVivixVideoModel(engine);
}

export function cinemaVideoEngineLabel(engine) {
  return isVivixVideoModel(engine) ? 'MAYA' : 'Magic';
}

export function getFilmSettings({ duration, resolution, aspectRatio } = {}) {
  return {
    duration: FILM_DURATIONS.includes(Number(duration)) ? Number(duration) : FILM_DURATIONS[0],
    resolution: getVivixVideoQuality(resolution) ? resolution : VIVIX_RESOLUTION,
    aspectRatio: FILM_ASPECT_RATIOS.includes(aspectRatio) ? aspectRatio : '16:9',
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
  return {
    path: '/api/magi2/generate',
    body: {
      mode: hasReferences ? 'multi_reference' : 'text_to_video',
      prompt, duration, resolution, aspect_ratio: aspectRatio, generate_audio: generateAudio, projectId,
      ...(hasReferences ? { images, videos, audios, inputVideoDuration } : {}),
    },
  };
}
