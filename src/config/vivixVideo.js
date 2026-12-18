export const VIVIX_MODEL_ID = 'vivix-w1.2';
export const VIVIX_AUTO_MODEL_ID = 'vivix-w1.2-auto';
export const VIVIX_RESOLUTION = '720p';
export const VIVIX_MAX_MOTION_BYTES = 20 * 1024 * 1024;
export const VIVIX_MAX_MOTION_SECONDS = 15;
export const VIVIX_REFERENCE_LIMITS = { images: 8, videos: 4, audios: 4 };
export const VIVIX_MAX_REFERENCE_SECONDS = 20;
export const VIVIX_MAX_SEED = 2147483647;
export const FILM_INCLUDED_IMAGES = 4;
// Edit Table MAYA is priced from the shared ZeroLens Coins wallet (1 Coin = ₹2), per output second.
// Keep this all-in rate shared by the editor quote and the server-side debit.
export const EDIT_TABLE_MAYA_SHORTS_PER_SECOND = Object.freeze({ '720p': 2.5, '1080p': 4 });
export const VIVIX_VIDEO_QUALITIES = [
  { resolution: '720p', label: 'HD', creditsPerSecond: 1, filmCreditsPer15Seconds: 50 },
  { resolution: '1080p', label: 'Full HD', creditsPerSecond: 2, filmCreditsPer15Seconds: 100 },
  { resolution: '1440p', label: '2K', creditsPerSecond: 3, filmCreditsPer15Seconds: 150 },
];

export function getVivixVideoQuality(resolution) {
  return VIVIX_VIDEO_QUALITIES.find((quality) => quality.resolution === resolution);
}

export function editTableMayaCredits(resolution, duration) {
  const rate = EDIT_TABLE_MAYA_SHORTS_PER_SECOND[resolution];
  const seconds = Math.max(0, Number(duration) || 0);
  return rate ? Math.ceil(rate * seconds) : 0;
}

export function isVivixVideoModel(model) {
  return model === VIVIX_MODEL_ID || model === VIVIX_AUTO_MODEL_ID;
}

export function vivixReferenceCredits(resolution, imageCount, motionSeconds = 0, audioSeconds = 0) {
  const motionRate = { '720p': 10, '1080p': 15, '1440p': 20 }[resolution];
  return (imageCount > 0 ? 2.5 * Math.max(1, imageCount - 4) : 0)
    + Math.ceil(motionSeconds * motionRate) + Math.ceil(audioSeconds / 10);
}

export function filmCredits(resolution, duration, imageCount = 0, motionSeconds = 0, audioSeconds = 0) {
  const { filmCreditsPer15Seconds } = getVivixVideoQuality(resolution);
  const baseCredits = Math.ceil(filmCreditsPer15Seconds * duration / 15);
  const extraImages = Math.max(0, imageCount - FILM_INCLUDED_IMAGES) * 0.5;
  return baseCredits + extraImages + vivixReferenceCredits(resolution, 0, motionSeconds, audioSeconds);
}
