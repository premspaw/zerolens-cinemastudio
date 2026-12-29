import { createClient } from '@supabase/supabase-js';
import { getTierRank, resolveUpgradedTier } from '../lib/planTiers.js';

const ADMIN_EMAIL = 'premspaw@gmail.com';
const userLocks = new Map();

export async function withUserCreditLock(userId, fn) {
  const key = String(userId || 'anon');
  const prev = userLocks.get(key) || Promise.resolve();
  const run = prev.catch(() => {}).then(fn);
  userLocks.set(key, run);
  try {
    return await run;
  } finally {
    if (userLocks.get(key) === run) {
      userLocks.delete(key);
    }
  }
}

function getFallbackClients() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !serviceKey || !url.startsWith('https://')) {
    return { supabase: null, supabaseAdmin: null };
  }
  const client = createClient(url, serviceKey);
  return { supabase: client, supabaseAdmin: client };
}

function resolveClients(opts = {}) {
  const supabaseAdmin = opts.supabaseAdmin || null;
  const supabase = opts.supabase || null;
  if (supabaseAdmin || supabase) {
    return { client: supabaseAdmin || supabase, supabaseAdmin, supabase };
  }
  const fallback = getFallbackClients();
  return {
    client: fallback.supabaseAdmin || fallback.supabase,
    supabaseAdmin: fallback.supabaseAdmin,
    supabase: fallback.supabase
  };
}

function computeBalanceParts(totalBalance) {
  const safeTotal = Math.max(0, Number(Number(totalBalance || 0).toFixed(4)));
  const intPart = Math.floor(safeTotal);
  const fractPart = Number((safeTotal - intPart).toFixed(4));
  return { safeTotal, intPart, fractPart };
}

function isProfileAdmin(profile, userEmail = null) {
  return Boolean(
    profile?.role === 'admin' ||
    profile?.email === ADMIN_EMAIL ||
    userEmail === ADMIN_EMAIL
  );
}

export function createCreditService(deps = {}) {
  const getDb = () => resolveClients(deps).client;

  async function ensureProfile(client, userId, userMeta = {}) {
    let { data: profile, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) throw error;
    if (profile) return profile;

    const email = userMeta.email || null;
    const isAdminUser = email === ADMIN_EMAIL;
    const initialBal = isAdminUser ? 7500 : 30;
    const defaultBv = {
      free_tier: !isAdminUser,
      free_video_credits: 25,
      free_image_credits: 5,
      free_gpt_images_used: 0,
      max_free_gpt_images: 2
    };

    const insertPayload = {
      id: userId,
      email,
      full_name: userMeta.full_name || '',
      role: isAdminUser ? 'admin' : 'user',
      tier: isAdminUser ? 'ADMIN_ENTERPRISE' : 'FREE',
      shorts_balance: initialBal,
      brand_voice: defaultBv,
      updated_at: new Date().toISOString()
    };

    await client.from('profiles').upsert(insertPayload, { onConflict: 'id' });
    const { data: created } = await client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    return created || insertPayload;
  }

  async function getUserCreditSummary(userId, userMeta = {}) {
    const client = getDb();
    if (!client) {
      if (process.env.NODE_ENV !== 'production') {
        return {
          balance: 15000,
          shortsBalance: 15000,
          fractionalShorts: 0,
          tier: 'ADMIN_ENTERPRISE',
          role: 'admin',
          isAdmin: true,
          isExpired: false,
          creditsExpiresAt: null,
          unlimitedLiteUntil: null,
          freeImageCredits: null,
          freeVideoCredits: null
        };
      }
      const err = new Error('Credit system is unavailable');
      err.status = 503;
      throw err;
    }

    const profile = await ensureProfile(client, userId, userMeta);
    const brandVoice = profile?.brand_voice || {};
    const fractionalShorts = Number(brandVoice.fractional_shorts || 0);
    const rawBalance = Number(((profile?.shorts_balance ?? 0) + fractionalShorts).toFixed(4));
    const isAdminUser = isProfileAdmin(profile, userMeta.email);
    const isExpired = Boolean(
      !isAdminUser &&
      profile?.credits_expires_at &&
      new Date(profile.credits_expires_at) < new Date()
    );

    let effectiveTier = profile?.tier || 'FREE';
    if (!isAdminUser && getTierRank(effectiveTier) < 2) {
      try {
        const { data: payments } = await client
          .from('billing_history')
          .select('amount, status')
          .eq('user_id', userId)
          .limit(20);
        if (Array.isArray(payments)) {
          for (const p of payments) {
            const st = String(p?.status || '').toUpperCase();
            if (st && st !== 'SUCCESS' && st !== 'PAID' && st !== 'CAPTURED') continue;
            const amt = Number(p?.amount || 0);
            if (amt >= 9999) effectiveTier = resolveUpgradedTier(effectiveTier, 'ENTERPRISE');
            else if (amt >= 4999 || amt === 3999) effectiveTier = resolveUpgradedTier(effectiveTier, 'DIRECTOR');
            else if (amt >= 2499 || amt === 1999) effectiveTier = resolveUpgradedTier(effectiveTier, 'INFLUENCER');
            else if (amt >= 999) effectiveTier = resolveUpgradedTier(effectiveTier, 'CREATOR');
            else if (amt >= 299) effectiveTier = resolveUpgradedTier(effectiveTier, 'STARTER');
          }
        }
      } catch (_) {}
    }

    return {
      balance: isExpired ? 0 : rawBalance,
      rawBalance,
      shortsBalance: isExpired ? 0 : (profile?.shorts_balance ?? 0),
      fractionalShorts: isExpired ? 0 : fractionalShorts,
      tier: effectiveTier,
      role: profile?.role || 'user',
      isAdmin: isAdminUser,
      isExpired,
      creditsExpiresAt: profile?.credits_expires_at || null,
      unlimitedLiteUntil: profile?.unlimited_lite_until || null,
      freeImageCredits: typeof brandVoice.free_image_credits === 'number' ? brandVoice.free_image_credits : null,
      freeVideoCredits: typeof brandVoice.free_video_credits === 'number' ? brandVoice.free_video_credits : null
    };
  }

  async function refundCredits(userId, amount, reason = 'generation_refund', meta = {}) {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return { refunded: false, reason: 'invalid_amount' };
    }

    const client = getDb();
    if (!client) {
      if (process.env.NODE_ENV !== 'production') {
        return { refunded: true, newBalance: 15000 };
      }
      const err = new Error('Credit system is unavailable');
      err.status = 503;
      throw err;
    }
    if (!userId) {
      return { refunded: false, reason: 'missing_user' };
    }

    return withUserCreditLock(userId, async () => {
      const { data: profile, error: fetchErr } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (fetchErr || !profile) {
        console.warn(`[creditService.refundCredits] Profile lookup failed for ${userId}:`, fetchErr?.message || 'not found');
        return { refunded: false, reason: 'profile_not_found' };
      }

      const brandVoice = profile?.brand_voice || {};
      const fractionalShorts = Number(brandVoice.fractional_shorts || 0);
      const currentBalance = (profile?.shorts_balance ?? 0) + fractionalShorts;

      // Idempotency guard keyed by jobId / idempotencyKey so a refund can never fire twice
      const refundKey = String(meta?.idempotencyKey || meta?.jobId || '').trim();
      const prevCreditOps = brandVoice.credit_ops && typeof brandVoice.credit_ops === 'object' ? brandVoice.credit_ops : {};
      const prevRefunds = Array.isArray(prevCreditOps.refunds) ? prevCreditOps.refunds : [];
      if (refundKey && prevRefunds.includes(refundKey)) {
        console.log(`[creditService.refundCredits] Deduplicated repeat refund for key=${refundKey}`);
        return { refunded: false, deduplicated: true, newBalance: currentBalance };
      }

      const { safeTotal, intPart, fractPart } = computeBalanceParts(currentBalance + numericAmount);

      const updatedBrandVoice = {
        ...brandVoice,
        fractional_shorts: fractPart,
        ...(refundKey
          ? {
              credit_ops: {
                ...prevCreditOps,
                refunds: [...prevRefunds.slice(-59), refundKey],
              },
            }
          : {}),
      };

      const isFreeTier = (!profile?.tier || profile.tier === 'FREE' || profile.tier === 'free') && !isProfileAdmin(profile);
      const reasonLower = String(reason || '').toLowerCase();
      if (isFreeTier) {
        if (reasonLower.includes('image') && typeof brandVoice.free_image_credits === 'number') {
          updatedBrandVoice.free_image_credits = Math.min(5, Number((brandVoice.free_image_credits + numericAmount).toFixed(2)));
        } else if ((reasonLower.includes('video') || reasonLower.includes('veo') || reasonLower.includes('omni') || reasonLower.includes('seedance') || reasonLower.includes('kling') || reasonLower.includes('remix') || reasonLower.includes('swap')) && typeof brandVoice.free_video_credits === 'number') {
          updatedBrandVoice.free_video_credits = Math.min(25, Number((brandVoice.free_video_credits + numericAmount).toFixed(2)));
        }
      }

      const { error: updateErr } = await client
        .from('profiles')
        .update({
          shorts_balance: intPart,
          brand_voice: updatedBrandVoice,
          updated_at: new Date().toISOString()
        })
        .eq('id', userId);

      if (updateErr) {
        throw updateErr;
      }

      try {
        await client.from('shorts_transactions').insert({
          user_id: userId,
          amount: Math.max(1, Math.round(numericAmount)),
          action_type: reason || 'generation_refund',
          reason: meta.detail || `Auto-refund: ${reason}`,
          created_at: new Date().toISOString()
        });
      } catch (logErr) {
        console.warn('[creditService.refundCredits] Audit log warning:', logErr.message);
      }

      console.log(`[creditService] 🔄 Refunded ${numericAmount}⚡ to user ${userId} (${reason}). New balance: ${safeTotal}`);
      return { refunded: true, newBalance: safeTotal };
    });
  }

  async function consumeCredits(userId, cost, reason = 'generation', userMeta = {}) {
    const numericCost = Number(cost);
    if (!Number.isFinite(numericCost)) {
      const err = new Error('Invalid credit amount');
      err.status = 400;
      throw err;
    }

    // Legacy callers sometimes pass negative cost to refund (e.g. seedanceRoutes)
    if (numericCost < 0) {
      return refundCredits(userId, Math.abs(numericCost), reason || 'generation_refund');
    }
    if (numericCost === 0) {
      return true;
    }

    const client = getDb();
    if (!client) {
      if (process.env.NODE_ENV !== 'production') {
        return { success: true, newBalance: Math.max(0, 15000 - numericCost) };
      }
      const err = new Error('Credit system is unavailable');
      err.status = 503;
      throw err;
    }

    if (!userId) {
      if (process.env.NODE_ENV !== 'production') {
        return true;
      }
      const err = new Error('Sign in required');
      err.status = 401;
      throw err;
    }

    return withUserCreditLock(userId, async () => {
      const profile = await ensureProfile(client, userId, userMeta);
      const isAdminUser = isProfileAdmin(profile, userMeta.email);

      if (!isAdminUser && profile?.credits_expires_at && new Date(profile.credits_expires_at) < new Date()) {
        const err = new Error('Your Coins have expired. Please purchase a Coin pack to continue.');
        err.status = 402;
        throw err;
      }

      const brandVoice = profile?.brand_voice || {};
      const fractionalShorts = Number(brandVoice.fractional_shorts || 0);
      let currentBalance = (profile?.shorts_balance ?? 0) + fractionalShorts;

      // Idempotency guard keyed by idempotencyKey / jobId so double-taps or retries can never charge twice
      const spendKey = String(userMeta?.idempotencyKey || userMeta?.jobId || '').trim();
      const prevCreditOps = brandVoice.credit_ops && typeof brandVoice.credit_ops === 'object' ? brandVoice.credit_ops : {};
      const prevSpends = Array.isArray(prevCreditOps.spends) ? prevCreditOps.spends : [];
      if (spendKey && prevSpends.includes(spendKey)) {
        console.log(`[consumeCredits] Deduplicated repeat spend for key=${spendKey} (user ${userId})`);
        return { success: true, deduplicated: true, newBalance: currentBalance };
      }

      if (currentBalance < numericCost) {
        if (isAdminUser) {
          currentBalance = Math.max(15000, numericCost);
        } else {
          const err = new Error('Insufficient credits');
          err.status = 402;
          err.balance = currentBalance;
          throw err;
        }
      }

      const isFreeTier = (!profile?.tier || profile.tier === 'FREE' || profile.tier === 'free') && !isAdminUser;
      const reasonLower = String(reason || '').toLowerCase();
      const isImageSpend = reason === 'cinematic_image_generation' || reasonLower.includes('image');
      const isVideoSpend = reason === 'cinematic_video_generation' || reasonLower.includes('video');

      const updatedBrandVoice = { ...brandVoice };

      if (isFreeTier) {
        if (isImageSpend) {
          const currentImgCredits = typeof brandVoice.free_image_credits === 'number'
            ? brandVoice.free_image_credits
            : Math.min(5, Math.max(0, currentBalance - 25));
          if (currentImgCredits < numericCost) {
            const err = new Error('Free image Coins exhausted (5 Coins limit reached). Your remaining 25 Coins are reserved for 1 full Video generation! Please top up Coins to unlock unlimited images.');
            err.status = 402;
            err.balance = currentBalance;
            err.freeImageCredits = currentImgCredits;
            throw err;
          }
          updatedBrandVoice.free_image_credits = Math.max(0, Number((currentImgCredits - numericCost).toFixed(2)));
        } else if (isVideoSpend) {
          // Free-tier video credits are strictly limited to Omni Flash 1.2 — never Muse 2.0, HappyWan, Magic 2, MAYA, Kling, or Seedance.
          const isPaidOnlyVideoModel =
            /\b(muse|happywan|magi2|magi|magic|vivix|maya|kling|seedance|sora|hailuo|minimax|runway|luma)\b/i.test(reasonLower) ||
            reasonLower.includes('muse_video') ||
            reasonLower.includes('happywan');
          if (isPaidOnlyVideoModel) {
            const err = new Error('Free video credits are only available for Omni Flash 1.2. Please top up Coins to use Meta Muse 2.0 or other pro video models.');
            err.status = 402;
            err.balance = currentBalance;
            throw err;
          }
          const currentVidCredits = typeof brandVoice.free_video_credits === 'number'
            ? brandVoice.free_video_credits
            : Math.min(25, currentBalance);
          if (currentVidCredits < numericCost) {
            const err = new Error('Free video Coins exhausted (25 Coins limit reached). Please top up Coins to continue generating videos.');
            err.status = 402;
            err.balance = currentBalance;
            err.freeVideoCredits = currentVidCredits;
            throw err;
          }
          updatedBrandVoice.free_video_credits = Math.max(0, Number((currentVidCredits - numericCost).toFixed(2)));
        }
      }

      const { safeTotal, intPart, fractPart } = computeBalanceParts(currentBalance - numericCost);
      updatedBrandVoice.fractional_shorts = fractPart;
      if (spendKey) {
        updatedBrandVoice.credit_ops = {
          ...prevCreditOps,
          spends: [...prevSpends.slice(-59), spendKey],
        };
      }

      const { error: updateErr } = await client
        .from('profiles')
        .update({
          shorts_balance: intPart,
          brand_voice: updatedBrandVoice,
          updated_at: new Date().toISOString()
        })
        .eq('id', userId);

      if (updateErr) {
        const err = new Error('Unable to deduct credits');
        err.status = 500;
        throw err;
      }

      let txId = null;
      try {
        const { data: txRow } = await client
          .from('shorts_transactions')
          .insert({
            user_id: userId,
            amount: -Math.max(1, Math.round(numericCost)),
            action_type: reason,
            ...(userMeta.claimable ? {} : { reason: userMeta.detail || 'server_charge' }),
            created_at: new Date().toISOString()
          })
          .select('id')
          .maybeSingle();
        txId = txRow?.id || null;
        console.log(`[consumeCredits] ✅ Logged transaction in database for user ${userId}: spent ${numericCost} credits (reason: ${reason}). New balance: ${safeTotal}`);
      } catch (logErr) {
        console.warn('[consumeCredits] Failed to write audit log:', logErr.message);
      }

      return { success: true, newBalance: safeTotal, transactionId: txId };
    });
  }

  async function claimOrCreateSpend(userId, cost, reason = 'generation', userMeta = {}) {
    const client = getDb();
    if (!client) {
      if (process.env.NODE_ENV === 'production') {
        const err = new Error('Credit system is unavailable');
        err.status = 503;
        throw err;
      }
      return true;
    }

    if (!userId) {
      if (process.env.NODE_ENV !== 'production') {
        return true;
      }
      const err = new Error('Sign in required');
      err.status = 401;
      throw err;
    }

    const numericCost = Number(cost);
    const roundedNegative = -Math.max(1, Math.round(numericCost));

    const claimed = await withUserCreditLock(userId, async () => {
      const sixtySecondsAgo = new Date(Date.now() - 60 * 1000).toISOString();
      try {
        let { data: txs, error: fetchErr } = await client
          .from('shorts_transactions')
          .select('id, amount')
          .eq('user_id', userId)
          .eq('amount', roundedNegative)
          .eq('action_type', reason)
          .is('reason', null)
          .gte('created_at', sixtySecondsAgo)
          .order('created_at', { ascending: false })
          .limit(1);

        if ((!txs || txs.length === 0) && !fetchErr) {
          // Only allow claiming a recent transaction whose deducted amount is AT LEAST the required cost
          // (amount is negative, so amount <= roundedNegative prevents a 1-credit spend from claiming a 120-credit job).
          const fallbackCheck = await client
            .from('shorts_transactions')
            .select('id, amount')
            .eq('user_id', userId)
            .eq('action_type', reason)
            .lte('amount', roundedNegative)
            .is('reason', null)
            .gte('created_at', sixtySecondsAgo)
            .order('created_at', { ascending: false })
            .limit(1);
          if (fallbackCheck.data && fallbackCheck.data.length > 0) {
            txs = fallbackCheck.data;
          }
        }

        if (txs && txs.length > 0) {
          const txId = txs[0].id;
          const { data: claimedRows, error: claimErr } = await client
            .from('shorts_transactions')
            .update({ reason: 'claimed' })
            .eq('id', txId)
            .is('reason', null)
            .select('id');

          if (!claimErr && claimedRows?.length === 1) {
            console.log(`[Credits] ✅ Claimed recent client-side transaction ${txId} (${Math.abs(txs[0].amount)} credits) for user ${userId} (${reason}). No extra charge.`);
            return true;
          }
        }
      } catch (err) {
        console.warn('[claimOrCreateSpend] Failed to check/claim existing transaction:', err.message);
      }
      return false;
    });

    if (claimed) {
      return true;
    }

    console.log(`[Credits] No recent transaction found for user ${userId} (${reason}). Charging ${numericCost}⚡ now...`);
    return consumeCredits(userId, numericCost, reason, userMeta);
  }

  return {
    getUserCreditSummary,
    consumeCredits,
    claimOrCreateSpend,
    refundCredits
  };
}

let defaultService = null;

export function setDefaultCreditService(service) {
  defaultService = service;
}

function getDefaultService() {
  if (!defaultService) {
    defaultService = createCreditService({});
  }
  return defaultService;
}

export async function consumeCredits(userId, cost, reason = 'generation', userMeta = {}) {
  return getDefaultService().consumeCredits(userId, cost, reason, userMeta);
}

export async function claimOrCreateSpend(userId, cost, reason = 'generation', userMeta = {}) {
  return getDefaultService().claimOrCreateSpend(userId, cost, reason, userMeta);
}

export async function refundCredits(userId, amount, reason = 'generation_refund', meta = {}) {
  return getDefaultService().refundCredits(userId, amount, reason, meta);
}

export async function getUserCreditSummary(userId, userMeta = {}) {
  return getDefaultService().getUserCreditSummary(userId, userMeta);
}
