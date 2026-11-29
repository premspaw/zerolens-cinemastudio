/**
 * Server-side ZeroLens Plan Tier Ranks & Feature Entitlement Enforcement
 * Kept in 100% parity with `src/config/planTiers.js`.
 */

const ADMIN_EMAIL = 'premspaw@gmail.com';

export const SERVER_TIER_RANKS = {
  FREE: 0,
  STARTER: 1,
  CREATOR: 2,
  STUDIO: 3,
  INFLUENCER: 3, // Studio Master (₹2,499)
  PRO: 3,
  DIRECTOR: 4,   // Director (₹4,999)
  ENTERPRISE: 5, // Agency Max (₹9,999)
  AGENCY: 5,
  ADMIN_ENTERPRISE: 99,
};

export const SERVER_FEATURE_GATES = {
  motion_control: {
    minRank: 2,
    planName: 'Creator Pro (₹999 / $11)',
    featureLabel: 'Motion Control & Camera Choreography',
  },
  motion_transfer: {
    minRank: 3,
    planName: 'Studio Master (₹2,499 / $27)',
    featureLabel: 'Motion Transfer Studio',
  },
  object_swap: {
    minRank: 3,
    planName: 'Studio Master (₹2,499 / $27)',
    featureLabel: 'AI Object Swap & Video Remix',
  },
  ai_influencer: {
    minRank: 3,
    planName: 'Studio Master (₹2,499 / $27)',
    featureLabel: 'AI Influencer Studio',
  },
  elevenlabs_tts_sfx: {
    minRank: 3,
    planName: 'Studio Master (₹2,499 / $27)',
    featureLabel: 'Pro Expressive Voices & AI Sound Effects',
  },
  voice_clone: {
    minRank: 4,
    planName: 'Director (₹4,999 / $55)',
    featureLabel: 'Instant Voice Cloning',
  },
  voice_dubbing: {
    minRank: 4,
    planName: 'Director (₹4,999 / $55)',
    featureLabel: 'AI Voice Dubbing & Speech-to-Speech',
  },
  audio_isolation: {
    minRank: 4,
    planName: 'Director (₹4,999 / $55)',
    featureLabel: 'Studio Vocal Isolator',
  },
  mcp_automation: {
    minRank: 4,
    planName: 'Director (₹4,999 / $55)',
    featureLabel: 'ChatGPT & AI Agent MCP Automation',
  },
};

export function getTierRank(rawTier, { role, email } = {}) {
  if (role === 'admin' || String(email || '').toLowerCase() === ADMIN_EMAIL) {
    return 99;
  }
  const norm = String(rawTier || 'FREE').trim().toUpperCase();
  if (Object.prototype.hasOwnProperty.call(SERVER_TIER_RANKS, norm)) {
    return SERVER_TIER_RANKS[norm];
  }
  if (norm.includes('ENTERPRISE') || norm.includes('AGENCY')) return 5;
  if (norm.includes('DIRECTOR')) return 4;
  if (norm.includes('STUDIO') || norm.includes('INFLUENCER') || norm.includes('MASTER')) return 3;
  if (norm.includes('CREATOR')) return 2;
  if (norm.includes('STARTER')) return 1;
  return 0;
}

/**
 * Computes the monotonic (never-downgrading) tier string when a user buys a pack.
 */
export function resolveUpgradedTier(currentTier, purchasedTier) {
  if (!purchasedTier) return currentTier || 'FREE';
  const currentRank = getTierRank(currentTier);
  const nextRank = getTierRank(purchasedTier);
  return nextRank >= currentRank ? purchasedTier : currentTier;
}

/**
 * Checks whether a user has the required plan tier to run a gated studio feature.
 * Also inspects `billing_history` as a fallback so legacy buyers whose `profiles.tier`
 * was left null (e.g. older Creator Pro purchases) are automatically recognized.
 */
export async function assertFeatureTierAccess({
  supabaseClient,
  userId,
  userEmail,
  featureKey,
}) {
  const gate = SERVER_FEATURE_GATES[featureKey];
  if (!gate) return { allowed: true, rank: 99 };

  if (String(userEmail || '').toLowerCase() === ADMIN_EMAIL) {
    return { allowed: true, rank: 99 };
  }

  if (!supabaseClient || !userId || userId === 'local_user' || userId === 'local_admin') {
    if (process.env.NODE_ENV !== 'production') {
      return { allowed: true, rank: 99 };
    }
    return {
      allowed: false,
      status: 401,
      error: `Please sign in and upgrade to ${gate.planName} or higher to unlock ${gate.featureLabel}.`,
    };
  }

  const { data: profile } = await supabaseClient
    .from('profiles')
    .select('tier, role, email')
    .eq('id', userId)
    .maybeSingle();

  let rank = getTierRank(profile?.tier, {
    role: profile?.role,
    email: profile?.email || userEmail,
  });

  // Fallback check against billing_history for legacy purchases where profiles.tier wasn't updated
  if (rank < gate.minRank) {
    try {
      const { data: payments } = await supabaseClient
        .from('billing_history')
        .select('amount, plan_name, status')
        .eq('user_id', userId)
        .limit(25);
      if (Array.isArray(payments)) {
        for (const p of payments) {
          const st = String(p?.status || '').toUpperCase();
          if (st && st !== 'SUCCESS' && st !== 'PAID' && st !== 'CAPTURED') continue;
          const amt = Number(p?.amount || 0);
          if (amt >= 9999) rank = Math.max(rank, 5);
          else if (amt >= 4999 || amt === 3999) rank = Math.max(rank, 4);
          else if (amt >= 2499 || amt === 1999) rank = Math.max(rank, 3);
          else if (amt >= 999) rank = Math.max(rank, 2);
          else if (amt >= 299) rank = Math.max(rank, 1);
        }
      }
    } catch (_) {
      // ignore billing_history lookup failure
    }
  }

  if (rank < gate.minRank) {
    return {
      allowed: false,
      status: 403,
      requiredPlan: gate.planName,
      error: `${gate.featureLabel} is unlocked on ${gate.planName} and above. Visit Pricing to upgrade with a one-time pack.`,
    };
  }

  return { allowed: true, rank };
}

