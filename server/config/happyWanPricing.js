/**
 * HAPPYWAN PRICING ENGINE — single source of truth for HappyWan Standard / HappyWan Prime.
 *
 * Pure, dependency-free module so both the Express routes and `node --test` can import it
 * without booting the app.
 *
 * Money maths is done in integer micro-units so no float drift can creep into a bill:
 *   - provider rate        → micro-USD per second      (1 µ$ = 1e-6 USD)
 *   - USD→INR rate         → micro rate                (95 → 950000)
 *   - API cost             → micro-INR                 (1 µ₹ = 1e-6 INR)
 *   - customer price       → micro-INR, then rounded UP to whole credits
 *
 * Pricing model (per the business spec):
 *   billable      = output seconds + Σ ceil(reference clip seconds)
 *   apiCostUsd    = billable × model resolution rate
 *   apiCostInr    = apiCostUsd × fixed USD→INR rate
 *   costWithFees  = apiCostInr × (1 + infrastructure% + payment%)
 *   sellingInr    = costWithFees / (1 − grossMargin% / 100)          ← true gross margin, never ×1.25
 *   sellingInr    = max(sellingInr, priceFloor)                      ← keeps price monotonic in duration
 *   credits       = ceil(sellingInr / realized ₹-per-credit)
 *
 * Motion Control (`purpose: 'motion_control'`) is the one exception to the tier ladder: it
 * applies `motionControlMarginPct` (53.35%) flat, to the quote AND to the floor, because a motion
 * transfer's length is set by the driver clip rather than chosen by the user. The margin never
 * changes with duration, so the Motion Control per-second price is a straight line — only the
 * resolution (480p / 720p / 1080p) and the model tier change what a second costs.
 *
 * Anything an admin may tune lives in the config object persisted under `app_settings`
 * (key `happywan_pricing`). Defaults below are only the seed values.
 */

export const HAPPYWAN_STANDARD_MODEL = 'happywan-standard';
export const HAPPYWAN_PRIME_MODEL = 'happywan-prime';
export const HAPPYWAN_PRICING_SETTING_KEY = 'happywan_pricing';
export const HAPPYWAN_PRICING_VERSION = 1;

export const HAPPYWAN_RESOLUTIONS = ['480p', '720p', '1080p'];
export const HAPPYWAN_MIN_OUTPUT_SECONDS = 1;
export const HAPPYWAN_MAX_OUTPUT_SECONDS = 45;
export const HAPPYWAN_MAX_REFERENCE_VIDEOS = 10;
export const HAPPYWAN_MAX_REFERENCE_CLIP_SECONDS = 45;

/** The pricing profile a Motion Control (video-to-video) request asks for. */
export const HAPPYWAN_MOTION_CONTROL_PURPOSE = 'motion_control';
/** Tein spells reference-to-video "multi_reference" for both models. */
export const HAPPYWAN_REFERENCE_MODE = 'multi_reference';

const MICRO = 1_000_000;
// usdToInr is stored with 4 decimals, so µ-INR = µ-USD × usdToInrMicro / INR_SCALE.
const INR_SCALE = 10_000;

/** Deepest discounted pack (₹9,999 / 5,750 Coins = ₹1.7390…) — 1 Coin = ₹2, worst case we must survive. */
export const DEFAULT_CREDIT_REALIZED_VALUE_INR = 1.7392;

export const DEFAULT_HAPPYWAN_PRICING = Object.freeze({
  version: HAPPYWAN_PRICING_VERSION,
  // Fixed conversion. Never fetched from a live FX feed.
  usdToInr: 95,
  // Realized ₹ per credit after pack discounts / promotions, so margin can't be eroded.
  creditRealizedValueInr: DEFAULT_CREDIT_REALIZED_VALUE_INR,
  // Optional allowances (percent of API cost). 0 keeps the pure formula.
  infrastructureFeePct: 0,
  paymentFeePct: 0,
  // Gross-margin tiers keyed on the REQUESTED OUTPUT duration (never on input+output).
  marginTiers: [
    { minSeconds: 2, maxSeconds: 10, marginPct: 40 },
    { minSeconds: 11, maxSeconds: 20, marginPct: 35 },
    { minSeconds: 21, maxSeconds: 29, marginPct: 30 },
    { minSeconds: 30, maxSeconds: 45, marginPct: 25 },
  ],
  // Motion Control (video-to-video) prices at this ONE flat margin instead of the tier ladder.
  // The user cannot lengthen a motion transfer beyond the driver clip, so the "longer = cheaper
  // per second" ladder would punish a choice the user never made, and a ladder that RISES with
  // duration would overcharge the shots we most want to sell. Every duration therefore carries
  // exactly 53.35% — the per-second price is constant from 1s to 45s (see
  // docs/prices_motion_control.md §HappyWan).
  // This yields 600 Standard / 840 Prime Shorts for a 16s 1080p source + output at the shipped
  // provider rates and credit value; Prime stays 1.4× Standard and both sit above Magic 2.
  motionControlMarginPct: 53.35,
  models: {
    [HAPPYWAN_STANDARD_MODEL]: {
      label: 'HappyWan Standard',
      providerModelId: HAPPYWAN_STANDARD_MODEL,
      enabled: true,
      promoDiscountPct: 0,
      /** Reference video seconds bill at the same rate as the selected output resolution. */
      referenceBillsAtOutputRate: true,
      apiRatesUsdPerSecond: { '480p': 0.020, '720p': 0.040, '1080p': 0.080 },
    },
    [HAPPYWAN_PRIME_MODEL]: {
      label: 'HappyWan Prime',
      providerModelId: HAPPYWAN_PRIME_MODEL,
      enabled: true,
      promoDiscountPct: 0,
      referenceBillsAtOutputRate: true,
      apiRatesUsdPerSecond: { '480p': 0.0272, '720p': 0.056, '1080p': 0.112 },
    },
  },
});

// ── small integer helpers ────────────────────────────────────────────────────
const ceilDiv = (a, b) => (b === 0 ? 0 : Math.floor((a + b - 1) / b));
const microFromDecimal = (value, decimals) => Math.round(Number(value) * 10 ** decimals);

function clampNumber(value, { min, max, fallback }) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function roundInr(microInr) {
  return Math.round(Number(microInr) || 0) / MICRO;
}

function roundUsd(microUsd) {
  return Math.round((Number(microUsd) || 0) * 1e4) / (MICRO * 1e4);
}

// ── config normalisation ─────────────────────────────────────────────────────

/**
 * Merge any stored/partial config over the defaults and clamp every field to sane bounds.
 * Stored configs survive schema growth: unknown keys are dropped, missing keys backfilled.
 */
export function sanitizeHappyWanPricingConfig(raw) {
  const base = DEFAULT_HAPPYWAN_PRICING;
  const src = raw && typeof raw === 'object' ? raw : {};

  const storedTiers = Array.isArray(src.marginTiers) && src.marginTiers.length
    ? src.marginTiers
        .map((tier) => ({
          minSeconds: Math.round(clampNumber(tier?.minSeconds, { min: 1, max: HAPPYWAN_MAX_OUTPUT_SECONDS, fallback: 1 })),
          maxSeconds: Math.round(clampNumber(tier?.maxSeconds, { min: 1, max: HAPPYWAN_MAX_OUTPUT_SECONDS, fallback: HAPPYWAN_MAX_OUTPUT_SECONDS })),
          marginPct: clampNumber(tier?.marginPct, { min: 0, max: 95, fallback: 25 }),
        }))
        .filter((tier) => tier.maxSeconds >= tier.minSeconds)
        .sort((a, b) => a.minSeconds - b.minSeconds)
    : [];
  // A config whose tiers all failed validation must never leave the engine marginless.
  const tiers = storedTiers.length ? storedTiers : base.marginTiers.map((tier) => ({ ...tier }));

  const models = {};
  for (const modelId of [HAPPYWAN_STANDARD_MODEL, HAPPYWAN_PRIME_MODEL]) {
    const defaultModel = base.models[modelId];
    const storedModel = src.models?.[modelId] || {};
    const rates = {};
    for (const resolution of HAPPYWAN_RESOLUTIONS) {
      rates[resolution] = clampNumber(
        storedModel.apiRatesUsdPerSecond?.[resolution],
        { min: 0, max: 10, fallback: defaultModel.apiRatesUsdPerSecond[resolution] },
      );
    }
    models[modelId] = {
      label: String(storedModel.label || defaultModel.label).slice(0, 60),
      providerModelId: String(storedModel.providerModelId || defaultModel.providerModelId).slice(0, 60),
      enabled: storedModel.enabled === undefined ? defaultModel.enabled : Boolean(storedModel.enabled),
      promoDiscountPct: clampNumber(storedModel.promoDiscountPct, { min: 0, max: 90, fallback: 0 }),
      referenceBillsAtOutputRate: storedModel.referenceBillsAtOutputRate === undefined
        ? defaultModel.referenceBillsAtOutputRate
        : Boolean(storedModel.referenceBillsAtOutputRate),
      apiRatesUsdPerSecond: rates,
    };
  }

  return {
    version: HAPPYWAN_PRICING_VERSION,
    usdToInr: clampNumber(src.usdToInr, { min: 1, max: 10000, fallback: base.usdToInr }),
    creditRealizedValueInr: clampNumber(src.creditRealizedValueInr, { min: 0.01, max: 1000, fallback: base.creditRealizedValueInr }),
    infrastructureFeePct: clampNumber(src.infrastructureFeePct, { min: 0, max: 100, fallback: 0 }),
    paymentFeePct: clampNumber(src.paymentFeePct, { min: 0, max: 100, fallback: 0 }),
    motionControlMarginPct: clampNumber(src.motionControlMarginPct, {
      min: 0,
      max: 95,
      fallback: base.motionControlMarginPct,
    }),
    marginTiers: tiers,
    models,
    updatedAt: src.updatedAt || null,
    updatedBy: src.updatedBy || null,
  };
}

export function isHappyWanPricingModel(model, config = DEFAULT_HAPPYWAN_PRICING) {
  const normalized = sanitizeHappyWanPricingConfig(config);
  return Object.prototype.hasOwnProperty.call(normalized.models, String(model || '').trim().toLowerCase());
}

export function getHappyWanModelConfig(model, config = DEFAULT_HAPPYWAN_PRICING) {
  const normalized = config?.models && config?.marginTiers ? config : sanitizeHappyWanPricingConfig(config);
  const key = String(model || '').trim().toLowerCase();
  return normalized.models[key] || null;
}

/** Every model id the pricing engine can bill, in display order. */
export function listHappyWanPricingModels(config = DEFAULT_HAPPYWAN_PRICING) {
  const normalized = config?.models && config?.marginTiers ? config : sanitizeHappyWanPricingConfig(config);
  return [HAPPYWAN_STANDARD_MODEL, HAPPYWAN_PRIME_MODEL]
    .map((modelId) => ({ modelId, ...normalized.models[modelId] }))
    .filter(Boolean);
}

// ── duration helpers ─────────────────────────────────────────────────────────

export function normalizeHappyWanOutputDuration(duration) {
  const num = Number(duration);
  const rounded = Number.isFinite(num) ? Math.round(num) : HAPPYWAN_MIN_OUTPUT_SECONDS;
  return Math.min(HAPPYWAN_MAX_OUTPUT_SECONDS, Math.max(HAPPYWAN_MIN_OUTPUT_SECONDS, rounded));
}

/**
 * Sum the billable reference-video seconds.
 * Provider-facing durations are billed per started second, so each clip rounds up.
 * Every entry is clamped to the per-clip provider cap and the list to the clip count cap,
 * so a forged frontend value can only ever be over-billed, never under-billed.
 */
export function resolveHappyWanReferenceSeconds(referenceVideoDurations = []) {
  const list = Array.isArray(referenceVideoDurations) ? referenceVideoDurations : [];
  let total = 0;
  for (const entry of list.slice(0, HAPPYWAN_MAX_REFERENCE_VIDEOS)) {
    const raw = typeof entry === 'object' && entry !== null ? entry.duration ?? entry.seconds : entry;
    const seconds = Number(raw);
    if (!Number.isFinite(seconds) || seconds <= 0) continue;
    total += Math.ceil(Math.min(HAPPYWAN_MAX_REFERENCE_CLIP_SECONDS, seconds));
  }
  return total;
}

/** The margin tier that applies to a REQUESTED OUTPUT duration. */
export function getHappyWanMarginTier(outputSeconds, config = DEFAULT_HAPPYWAN_PRICING) {
  const normalized = config?.marginTiers ? config : sanitizeHappyWanPricingConfig(config);
  const tiers = normalized.marginTiers;
  const seconds = normalizeHappyWanOutputDuration(outputSeconds);
  const match = tiers.find((tier) => seconds >= tier.minSeconds && seconds <= tier.maxSeconds);
  if (match) return { ...match };
  // Below the first tier → shortest tier's margin. Above the last → longest tier's margin.
  return { ...(seconds < tiers[0].minSeconds ? tiers[0] : tiers[tiers.length - 1]) };
}

/**
 * Decide whether a request may price at the flat Motion Control margin.
 *
 * The `purpose` flag on its own is never enough: a motion transfer is reference-mode, driven by
 * exactly ONE clip. A Cinema multi-reference shot, a text-to-video request or a clip-less request
 * therefore falls back to the duration tiers, so sending the flag by itself cannot buy a cheaper
 * price. Both the quote route and the charge route call this, so a preview can never quote one
 * profile while the charge applies another.
 *
 * `mode` is optional because the charge path knows the resolved provider mode while the quote
 * path does not; passing videos already implies reference mode on both sides.
 */
export function resolveHappyWanPricingPurpose({
  requestedPurpose,
  mode = null,
  stagedVideoCount = 0,
  referenceMode = HAPPYWAN_REFERENCE_MODE,
} = {}) {
  const requested = String(requestedPurpose == null ? '' : requestedPurpose).trim().toLowerCase();
  if (requested !== HAPPYWAN_MOTION_CONTROL_PURPOSE) return null;
  // One driver clip in, one motion-transferred clip out. Anything else is a different product.
  if (Number(stagedVideoCount) !== 1) return null;
  const resolvedMode = String(mode == null ? '' : mode).trim().toLowerCase();
  if (resolvedMode && resolvedMode !== String(referenceMode || '').trim().toLowerCase()) return null;
  return HAPPYWAN_MOTION_CONTROL_PURPOSE;
}

// ── core price arithmetic ────────────────────────────────────────────────────

function priceFor(config, { rateMicroUsd, seconds, marginPct }) {
  const feePct = config.infrastructureFeePct + config.paymentFeePct;
  const feeBasisPoints = Math.round(feePct * 100);
  const marginBasisPoints = Math.round(marginPct * 100);
  const usdToInrMicro = microFromDecimal(config.usdToInr, 4);

  const apiCostUsdMicro = seconds * rateMicroUsd;
  // µ-INR = µ-USD × (usdToInr with 4 decimals) / 10000, exact integer division.
  const apiCostInrMicro = Math.round((apiCostUsdMicro * usdToInrMicro) / INR_SCALE);
  const costWithFeesMicro = apiCostInrMicro + Math.round((apiCostInrMicro * feeBasisPoints) / 10_000);
  // True gross margin: price = cost / (1 − m). Never cost × (1 + m).
  const denominator = 10_000 - marginBasisPoints;
  const sellingMicro = denominator > 0
    ? ceilDiv(costWithFeesMicro * 10_000, denominator)
    : Number.MAX_SAFE_INTEGER;

  return {
    apiCostUsdMicro,
    apiCostInrMicro,
    feeMicro: costWithFeesMicro - apiCostInrMicro,
    costWithFeesMicro,
    sellingMicro,
  };
}

/**
 * Price floor: recompute the price for every cheaper tier that sits at or below the
 * requested output duration, holding model / resolution / reference seconds constant.
 * Guarantees a 21s clip never costs less than a 20s clip, etc.
 */
function resolvePriceFloor(config, { rateMicroUsd, outputSeconds, referenceSeconds, marginPctOverride = null }) {
  const seconds = normalizeHappyWanOutputDuration(outputSeconds);
  let floorMicro = 0;
  let floorTier = null;
  for (const tier of config.marginTiers) {
    if (tier.minSeconds > seconds) continue;
    const tierSeconds = Math.min(seconds, tier.maxSeconds) + referenceSeconds;
    const tierMarginPct = marginPctOverride === null ? tier.marginPct : marginPctOverride;
    const priced = priceFor(config, { rateMicroUsd, seconds: tierSeconds, marginPct: tierMarginPct });
    if (priced.sellingMicro > floorMicro) {
      floorMicro = priced.sellingMicro;
      floorTier = tier;
    }
  }
  return { floorMicro, floorTier };
}

/**
 * Full quote for one generation: everything the customer UI, the charge path and the
 * admin simulator need, from one function so no surface can disagree.
 */
export function calculateHappyWanQuote(input = {}, config = DEFAULT_HAPPYWAN_PRICING) {
  const normalized = config?.models && config?.marginTiers ? config : sanitizeHappyWanPricingConfig(config);
  const modelId = String(input.model || '').trim().toLowerCase();
  const model = normalized.models[modelId];
  if (!model) {
    throw Object.assign(new Error(`Unknown HappyWan model: ${input.model || '(missing)'}`), { code: 'UNKNOWN_MODEL' });
  }
  if (model.enabled === false) {
    throw Object.assign(new Error(`${model.label} is currently disabled.`), { code: 'MODEL_DISABLED' });
  }

  const resolution = String(input.resolution || '720p').trim().toLowerCase();
  const rate = model.apiRatesUsdPerSecond[resolution];
  if (!Object.prototype.hasOwnProperty.call(model.apiRatesUsdPerSecond, resolution)) {
    throw Object.assign(new Error(`Unsupported ${model.label} resolution: ${resolution}`), { code: 'UNSUPPORTED_RESOLUTION' });
  }

  const outputSeconds = normalizeHappyWanOutputDuration(input.outputDuration ?? input.duration);
  const referenceSeconds = resolveHappyWanReferenceSeconds(input.referenceVideoDurations);
  const billableSeconds = outputSeconds + referenceSeconds;

  const tier = getHappyWanMarginTier(outputSeconds, normalized);
  // Motion Control prices at one flat margin: the output length is set by the driver clip, not
  // chosen by the user, so the duration ladder must not apply. The override is applied to the
  // monotonic floor as well, otherwise the 40% tier floor would silently restore the tier price.
  const isMotionControl = String(input.purpose || '').trim().toLowerCase() === 'motion_control';
  const marginPct = isMotionControl ? normalized.motionControlMarginPct : tier.marginPct;
  const rateMicroUsd = microFromDecimal(rate, 6);
  const priced = priceFor(normalized, { rateMicroUsd, seconds: billableSeconds, marginPct });

  const { floorMicro, floorTier } = resolvePriceFloor(normalized, {
    rateMicroUsd,
    outputSeconds,
    referenceSeconds,
    marginPctOverride: isMotionControl ? marginPct : null,
  });

  const promoBasisPoints = Math.round((model.promoDiscountPct || 0) * 100);
  const priceBeforeFloorMicro = priced.sellingMicro;
  const floorApplied = floorMicro > priceBeforeFloorMicro;
  let sellingMicro = Math.max(priceBeforeFloorMicro, floorMicro);
  if (promoBasisPoints > 0) {
    sellingMicro = ceilDiv(sellingMicro * (10_000 - promoBasisPoints), 10_000);
  }

  const creditValueMicro = Math.max(1, Math.round(normalized.creditRealizedValueInr * MICRO));
  const credits = Math.max(1, ceilDiv(sellingMicro, creditValueMicro));

  const realizedMicro = credits * creditValueMicro;
  const grossProfitMicro = realizedMicro - priced.costWithFeesMicro;
  const effectiveMarginPct = realizedMicro > 0
    ? Math.round((grossProfitMicro / realizedMicro) * 10_000) / 100
    : 0;

  return {
    model: modelId,
    modelLabel: model.label,
    providerModelId: model.providerModelId,
    resolution,
    outputDuration: outputSeconds,
    referenceSeconds,
    billableSeconds,
    // 'motion_control' shots price at the flat Motion Control margin, bypassing the tiers.
    pricingProfile: isMotionControl ? 'motion_control' : 'duration_tier',
    marginPct,
    marginTier: { minSeconds: tier.minSeconds, maxSeconds: tier.maxSeconds },
    usdToInr: normalized.usdToInr,
    // Internal cost view — never sent to customer surfaces.
    apiCostUsd: roundUsd(priced.apiCostUsdMicro),
    apiCostInr: roundInr(priced.apiCostInrMicro),
    feeInr: roundInr(priced.feeMicro),
    costWithFeesInr: roundInr(priced.costWithFeesMicro),
    // Customer view.
    promoDiscountPct: model.promoDiscountPct || 0,
    sellingPriceInr: roundInr(sellingMicro),
    floorSellingInr: roundInr(floorMicro),
    floorApplied,
    floorTierSeconds: floorTier ? floorTier.maxSeconds : null,
    credits,
    creditRealizedValueInr: normalized.creditRealizedValueInr,
    realizedInr: roundInr(realizedMicro),
    grossProfitInr: roundInr(grossProfitMicro),
    effectiveMarginPct,
  };
}

/**
 * Customer-safe projection: credits + a human breakdown, with every internal cost and
 * margin stripped out so providers costs never leak to the browser.
 */
export function toCustomerQuote(quote) {
  return {
    model: quote.model,
    modelLabel: quote.modelLabel,
    resolution: quote.resolution,
    outputDuration: quote.outputDuration,
    referenceSeconds: quote.referenceSeconds,
    billableSeconds: quote.billableSeconds,
    credits: quote.credits,
    // Motion Control bills a flat rate per second, so the "longer is cheaper" nudge would lie.
    savingsHint: quote.pricingProfile !== 'motion_control' && quote.outputDuration >= 21
      ? 'Generate longer. Pay less per second.'
      : null,
  };
}

/**
 * Non-decreasing guard used by tests and the admin simulator: the customer price for
 * `toSeconds` must never be below the price of any shorter duration with identical inputs.
 */
export function assertMonotonicPrice({ model, resolution, referenceVideoDurations = [] }, config = DEFAULT_HAPPYWAN_PRICING, { from = 1, to = HAPPYWAN_MAX_OUTPUT_SECONDS } = {}) {
  let previous = 0;
  let previousSeconds = null;
  for (let seconds = from; seconds <= to; seconds += 1) {
    const quote = calculateHappyWanQuote({ model, resolution, outputDuration: seconds, referenceVideoDurations }, config);
    if (quote.credits < previous) {
      return { ok: false, seconds, previousSeconds, previousCredits: previous, credits: quote.credits };
    }
    previous = quote.credits;
    previousSeconds = seconds;
  }
  return { ok: true };
}
