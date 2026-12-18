/**
 * ZeroLens Unified Plan Tiers, Global Pricing (INR + USD), and Studio Feature Gates
 *
 * Tier Rank Hierarchy (monotonic — higher packs include every lower-tier capability):
 *   5: AGENCY     (₹9,999 / $109 · 11,500 Coins [+1,500 Bonus] · 1 Year) -> Dedicated VIP Agency Queue & 8 Concurrent Jobs
 *   1: STARTER    (₹299 / $4  · 150 Coins · 3 Months)
 *   2: CREATOR    (₹999 / $11 · 650 Coins [500 + 150 Bonus] · 6 Months) -> Unlocks Motion Control, Seedance 2.5 Pro, UGC & Commercial Ads
 *   3: STUDIO     (₹2,499 / $27 · 1,300 Coins [+50 Bonus] · 1 Year) -> Unlocks Motion Transfer Studio, Object Swap, AI Influencer, 3D Animator, Pro TTS & SFX
 *   4: DIRECTOR   (₹4,999 / $55 · 2,750 Coins [+250 Bonus] · 1 Year) -> Unlocks Voice Cloning, AI Voice Dubbing (STS), Vocal Isolator, 4K Cinema, Magi-2 & ChatGPT MCP
 *   5: AGENCY     (₹9,999 / $109 · 5,750 Coins [+750 Bonus] · 1 Year) -> Dedicated VIP Agency Queue & 8 Concurrent Jobs
 */

export const TIER_RANKS = {
  FREE: 0,
  STARTER: 1,
  CREATOR: 2,
  STUDIO: 3,
  INFLUENCER: 3, // DB alias for Studio Master (₹2,499)
  PRO: 3,        // Legacy DB alias
  DIRECTOR: 4,   // Director / ₹4,999+
  ENTERPRISE: 5, // Agency Max / ₹9,999+
  AGENCY: 5,
  ADMIN_ENTERPRISE: 99,
};

export const FEATURE_MIN_TIER = {
  // Creator Pro (₹999 / $11+)
  motion_control: {
    minRank: 2,
    planName: 'Creator Pro',
    priceInr: '₹999',
    priceUsd: '$11',
    label: 'Motion Control & Camera Choreography',
  },
  seedance_pro: {
    minRank: 2,
    planName: 'Creator Pro',
    priceInr: '₹999',
    priceUsd: '$11',
    label: 'Seedance 2.5 Pro & Keyframe Video',
  },
  ugc_ads: {
    minRank: 2,
    planName: 'Creator Pro',
    priceInr: '₹999',
    priceUsd: '$11',
    label: 'UGC Video Ads & 30s Multi-Angle Stitch',
  },

  // Studio Master (₹2,499 / $27+) — Motion Transfer exclusively starts here
  motion_transfer: {
    minRank: 3,
    planName: 'Studio Master',
    priceInr: '₹2,499',
    priceUsd: '$27',
    label: 'Remix (Character, Scene & Prop Transfer)',
  },
  object_swap: {
    minRank: 3,
    planName: 'Studio Master',
    priceInr: '₹2,499',
    priceUsd: '$27',
    label: 'AI Object Swap & Video Remix Studio',
  },
  ai_influencer: {
    minRank: 3,
    planName: 'Studio Master',
    priceInr: '₹2,499',
    priceUsd: '$27',
    label: 'AI Influencer & Consistent Characters',
  },
  elevenlabs_tts_sfx: {
    minRank: 3,
    planName: 'Studio Master',
    priceInr: '₹2,499',
    priceUsd: '$27',
    label: 'Pro Expressive Voices & AI Sound Effects',
  },

  // Director (₹4,999 / $55+) — ₹5,000-tier unlocks: Voice Clone, Voice Dubbing, Vocal Isolator, 4K & MCP
  voice_clone: {
    minRank: 4,
    planName: 'Director',
    priceInr: '₹4,999',
    priceUsd: '$55',
    label: 'Instant Voice Cloning & Custom Brand Voices',
  },
  voice_dubbing: {
    minRank: 4,
    planName: 'Director',
    priceInr: '₹4,999',
    priceUsd: '$55',
    label: 'AI Voice Dubbing & Multilingual Speech-to-Speech',
  },
  audio_isolation: {
    minRank: 4,
    planName: 'Director',
    priceInr: '₹4,999',
    priceUsd: '$55',
    label: 'Studio Vocal Isolator & Noise Stripper',
  },
  mcp_automation: {
    minRank: 0,
    planName: 'Free',
    priceInr: '₹0',
    priceUsd: '$0',
    label: 'Claude, ChatGPT & Antigravity MCP Connector',
  },
};

export function resolveUserTierRank(userProfile, isAdmin = false) {
  if (
    isAdmin ||
    userProfile?.role === 'admin' ||
    userProfile?.email === 'premspaw@gmail.com'
  ) {
    return 99;
  }
  const rawTier = String(userProfile?.tier || 'FREE').trim().toUpperCase();
  if (Object.prototype.hasOwnProperty.call(TIER_RANKS, rawTier)) {
    return TIER_RANKS[rawTier];
  }
  if (rawTier.includes('ENTERPRISE') || rawTier.includes('AGENCY')) return 5;
  if (rawTier.includes('DIRECTOR')) return 4;
  if (rawTier.includes('STUDIO') || rawTier.includes('INFLUENCER') || rawTier.includes('MASTER')) return 3;
  if (rawTier.includes('CREATOR')) return 2;
  if (rawTier.includes('STARTER')) return 1;
  return 0;
}

export function resolveTierDisplayName(userProfile, isAdmin = false) {
  const rank = resolveUserTierRank(userProfile, isAdmin);
  if (rank >= 99) return 'Admin';
  if (rank >= 5) return 'Agency Max';
  if (rank === 4) return 'Director';
  if (rank === 3) return 'Studio Master';
  if (rank === 2) return 'Creator Pro';
  if (rank === 1) return 'Starter';
  return 'Free';
}

export function canAccessStudioFeature(featureKey, userProfile, isAdmin = false) {
  const rule = FEATURE_MIN_TIER[featureKey];
  if (!rule) return true;
  return resolveUserTierRank(userProfile, isAdmin) >= rule.minRank;
}

export function getMaxConcurrentJobsForProfile(userProfile, isAdmin = false) {
  const rank = resolveUserTierRank(userProfile, isAdmin);
  if (rank >= 99) return 16;
  if (rank >= 5) return 8; // Agency Max
  if (rank === 4) return 4; // Director
  if (rank === 3) return 3; // Studio Master
  if (rank === 2) return 2; // Creator Pro
  return 1; // Free / Starter
}

