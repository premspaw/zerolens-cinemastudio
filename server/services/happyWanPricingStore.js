/**
 * HAPPYWAN PRICING STORE
 *
 * Persists the admin-editable HappyWan pricing config in the existing Supabase
 * `app_settings` table (same table/pattern as `landing_assets`), so pricing changes go
 * live without a redeploy and no new table or migration is required.
 *
 * Every read is normalised through `sanitizeHappyWanPricingConfig`, so a partial or
 * hand-edited row can never leave the engine with a missing rate or margin tier.
 */

import {
  DEFAULT_HAPPYWAN_PRICING,
  HAPPYWAN_PRICING_SETTING_KEY,
  sanitizeHappyWanPricingConfig,
} from '../config/happyWanPricing.js';

const CACHE_TTL_MS = 60_000;

let cache = { config: null, fetchedAt: 0 };

export function invalidateHappyWanPricingCache() {
  cache = { config: null, fetchedAt: 0 };
}

export function getDefaultHappyWanPricing() {
  return sanitizeHappyWanPricingConfig(DEFAULT_HAPPYWAN_PRICING);
}

/**
 * Read the live pricing config. Falls back to the shipped defaults whenever the
 * database is unavailable (local dev, cold start, transient outage) — the app must
 * always be able to price a generation.
 */
export async function loadHappyWanPricing({ supabase = null, force = false } = {}) {
  const now = Date.now();
  if (!force && cache.config && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.config;
  }

  const fallback = getDefaultHappyWanPricing();
  if (!supabase || typeof supabase.from !== 'function') {
    cache = { config: fallback, fetchedAt: now };
    return fallback;
  }

  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('setting_value')
      .eq('setting_key', HAPPYWAN_PRICING_SETTING_KEY)
      .maybeSingle();

    if (error) throw error;

    const stored = data?.setting_value;
    const config = sanitizeHappyWanPricingConfig(
      stored && typeof stored === 'object' ? stored : DEFAULT_HAPPYWAN_PRICING,
    );
    cache = { config, fetchedAt: now };
    return config;
  } catch (err) {
    console.warn('[HAPPYWAN-PRICING] Falling back to default pricing:', err?.message || err);
    cache = { config: fallback, fetchedAt: now };
    return fallback;
  }
}

/** Validate + persist. Admin-only; the caller is responsible for authorisation. */
export async function saveHappyWanPricing(rawConfig, { supabase = null, updatedBy = null } = {}) {
  if (!supabase || typeof supabase.from !== 'function') {
    throw Object.assign(new Error('Database is not configured; pricing cannot be saved.'), { status: 503 });
  }

  const config = sanitizeHappyWanPricingConfig({
    ...rawConfig,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy ? String(updatedBy) : null,
  });

  const { error } = await supabase
    .from('app_settings')
    .upsert({
      setting_key: HAPPYWAN_PRICING_SETTING_KEY,
      setting_value: config,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'setting_key' });

  if (error) {
    throw Object.assign(new Error(`Failed to save HappyWan pricing: ${error.message}`), { status: 500 });
  }

  // Serve the just-saved config immediately instead of waiting for the TTL.
  cache = { config, fetchedAt: Date.now() };
  return config;
}
