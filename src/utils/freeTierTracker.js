import { resolveUserTierRank } from '../config/planTiers';

// Centralized Tracker for Free Tier (Nano Banana 3 & Nano Banana Lite only)
const MAX_FREE_IMAGES = 3;
const FREE_IMAGE_KEY_PREFIX = 'zerolens_free_images_used_';
const FREE_VIDEO_KEY_PREFIX = 'zerolens_free_video_used_';

export const FREE_IMAGE_MODELS = new Set([
  'gemini-nano-banana-3',
  'nano-banana-3',
  'nb3',
  'banana3',
  'gemini-3.1-flash-image',
  'nano-banana-2-lite',
  'nb2-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.1-flash-lite-image',
  'nb2',
  'nb2-open',
  'nano-banana-2-open',
]);

/**
 * Returns true if the user is on ANY paid plan (Starter, Creator, Studio, Director, Agency) or Admin.
 * Free-tier users (rank 0) return false.
 */
export const isPaidPlanUser = (userProfile, isAdmin = false) => {
  return resolveUserTierRank(userProfile, isAdmin) >= 1;
};

const getStorageKey = (prefix, userId) => {
  const cleanId = (userId && userId !== 'anon') ? userId : 'local_guest';
  return `${prefix}${cleanId}`;
};

export const getFreeImagesUsed = (userId) => {
  try {
    const raw = localStorage.getItem(getStorageKey(FREE_IMAGE_KEY_PREFIX, userId));
    const val = parseInt(raw || '0', 10);
    return isNaN(val) ? 0 : Math.max(0, val);
  } catch {
    return 0;
  }
};

export const getFreeImagesRemaining = (userId) => {
  const used = getFreeImagesUsed(userId);
  return Math.max(0, MAX_FREE_IMAGES - used);
};

export const consumeFreeImage = (userId) => {
  try {
    const used = getFreeImagesUsed(userId);
    const next = Math.min(MAX_FREE_IMAGES, used + 1);
    localStorage.setItem(getStorageKey(FREE_IMAGE_KEY_PREFIX, userId), String(next));
    window.dispatchEvent(new CustomEvent('zerolens_freetier_updated', { detail: { type: 'image', used: next } }));
    return Math.max(0, MAX_FREE_IMAGES - next);
  } catch {
    return 0;
  }
};

export const hasFreeVideoAvailable = (userId, userProfile = null) => {
  try {
    if (userProfile && typeof userProfile === 'object') {
      const tier = String(userProfile.tier || 'FREE').toUpperCase();
      if (tier !== 'FREE') return false;
      const serverFreeVideoCredits = userProfile.brand_voice?.free_video_credits;
      if (typeof serverFreeVideoCredits === 'number') {
        return serverFreeVideoCredits >= 50;
      }
    }
    // Guests on the landing page haven't signed in yet — they are eligible upon sign-in
    if (!userId || userId === 'anon' || userId === 'local_guest' || userId === 'local_user') {
      return true;
    }
    const raw = localStorage.getItem(getStorageKey(FREE_VIDEO_KEY_PREFIX, userId));
    return raw !== 'true' && raw !== '1';
  } catch {
    return true;
  }
};

export const consumeFreeVideo = (userId) => {
  try {
    if (userId && userId !== 'anon' && userId !== 'local_guest' && userId !== 'local_user') {
      localStorage.setItem(getStorageKey(FREE_VIDEO_KEY_PREFIX, userId), 'true');
    }
    window.dispatchEvent(new CustomEvent('zerolens_freetier_updated', { detail: { type: 'video', used: true } }));
    return false;
  } catch {
    return false;
  }
};

export const resetFreeVideo = (userId) => {
  try {
    if (userId && userId !== 'anon' && userId !== 'local_guest' && userId !== 'local_user') {
      localStorage.removeItem(getStorageKey(FREE_VIDEO_KEY_PREFIX, userId));
    }
    window.dispatchEvent(new CustomEvent('zerolens_freetier_updated', { detail: { type: 'video', used: false } }));
    return true;
  } catch {
    return false;
  }
};

export const isGptImageModel = (model) => {
  if (!model) return false;
  const m = String(model).toLowerCase();
  return m.includes('gpt') || m.includes('chatgpt') || m.includes('sunburst') || m.includes('flare') || m.includes('openai');
};

export const isGpt26ImageModel = (model) => {
  if (!model) return false;
  const m = String(model).trim().toLowerCase();
  return (
    m.includes('2.6-sunburst') ||
    m.includes('2.6-flare') ||
    m.includes('2.5-sunburst') ||
    m.includes('2.5-flare') ||
    m === 'sunburst' ||
    m === 'flare'
  );
};

export const MAX_FREE_GPT26_TRIALS = 1;
export const MAX_FREE_MARKETING_PHOTOS = 2;

export const getFreeGpt26Used = (userProfile) => {
  const serverUsed = Number(userProfile?.brand_voice?.free_gpt_images_used || 0);
  return Number.isFinite(serverUsed) ? Math.max(0, serverUsed) : 0;
};

export const hasFreeGpt26TrialAvailable = (userProfile, isAdmin = false) => {
  if (isPaidPlanUser(userProfile, isAdmin)) return true;
  return getFreeGpt26Used(userProfile) < MAX_FREE_GPT26_TRIALS;
};

export const canUseImageModelForPlan = (model, userProfile, isAdmin = false) => {
  if (isPaidPlanUser(userProfile, isAdmin)) return true;
  if (isFreeImageModelAllowed(model)) return true;
  if (isGpt26ImageModel(model) && getFreeGpt26Used(userProfile) < MAX_FREE_GPT26_TRIALS) {
    return true;
  }
  return false;
};

export const isFreeVideoModelAllowed = (model) => {
  if (!model) return false;
  const m = String(model).trim().toLowerCase();
  if (
    m.includes('muse') ||
    m.includes('happywan') ||
    m.includes('magi') ||
    m.includes('magic') ||
    m.includes('vivix') ||
    m.includes('maya') ||
    m.includes('kling') ||
    m.includes('seedance')
  ) {
    return false;
  }
  return m.includes('omni');
};

export const canUseVideoModelForPlan = (model, userProfile, isAdmin = false) => {
  if (isPaidPlanUser(userProfile, isAdmin)) return true;
  return isFreeVideoModelAllowed(model);
};

export const isFreeImageModelAllowed = (model) => {
  if (!model) return false;
  const m = String(model).trim().toLowerCase();
  if (
    m.includes('gpt') ||
    m.includes('sunburst') ||
    m.includes('flare') ||
    m.includes('openai') ||
    m.includes('dall') ||
    m.includes('seedream') ||
    m.includes('higgsfield') ||
    m.includes('ads-studio') ||
    m === 'banana' ||
    m.includes('banana-pro') ||
    m.includes('3-pro-image')
  ) {
    return false;
  }
  return (
    FREE_IMAGE_MODELS.has(m) ||
    m.includes('nano-banana-3') ||
    m.includes('nano-banana-2-lite') ||
    m.includes('flash-lite')
  );
};
