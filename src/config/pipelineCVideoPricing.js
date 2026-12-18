import { filmCredits } from './vivixVideo.js';
import { calculateEngineCredits } from './shortsConfig.js';

export function editorMayaCredits(resolution, seconds, images = 0) {
  if (resolution === '720p') return Math.ceil(2.5 * seconds);
  if (resolution === '1080p') return 3 * seconds;
  return filmCredits(resolution, seconds, images, 0, 0);
}

export function editorHappyWanCredits(cinemaCredits) {
  if (!Number.isSafeInteger(cinemaCredits) || cinemaCredits <= 0) throw new Error('Invalid HappyWan quote');
  return Math.ceil(cinemaCredits * 105 / 100);
}

// Local estimates use Cinema defaults. Billing always uses the server pricing store.
export function estimateHappyWanClip(model, resolution, duration) {
  return editorHappyWanCredits(calculateEngineCredits(model, { resolution, duration }));
}
