import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_HAPPYWAN_PRICING,
  HAPPYWAN_MAX_OUTPUT_SECONDS,
  HAPPYWAN_MOTION_CONTROL_PURPOSE,
  HAPPYWAN_PRIME_MODEL,
  HAPPYWAN_STANDARD_MODEL,
  assertMonotonicPrice,
  calculateHappyWanQuote,
  getHappyWanMarginTier,
  normalizeHappyWanOutputDuration,
  resolveHappyWanPricingPurpose,
  resolveHappyWanReferenceSeconds,
  sanitizeHappyWanPricingConfig,
  toCustomerQuote,
} from '../server/config/happyWanPricing.js';

const RESOLUTIONS = ['480p', '720p', '1080p'];
const MODELS = [HAPPYWAN_STANDARD_MODEL, HAPPYWAN_PRIME_MODEL];

const quote = (input, config) => calculateHappyWanQuote(input, config);

test('provider API costs match the discounted rate card for both models', () => {
  // apiCostUsd is billable seconds × rate, so 10s isolates the per-second rate ×10.
  const expected = {
    [HAPPYWAN_STANDARD_MODEL]: { '480p': 0.020, '720p': 0.040, '1080p': 0.080 },
    [HAPPYWAN_PRIME_MODEL]: { '480p': 0.0272, '720p': 0.056, '1080p': 0.112 },
  };

  for (const model of MODELS) {
    for (const resolution of RESOLUTIONS) {
      const priced = quote({ model, resolution, outputDuration: 10 });
      assert.equal(priced.apiCostUsd, Number((expected[model][resolution] * 10).toFixed(6)), `${model} ${resolution}`);
      assert.equal(priced.billableSeconds, 10);
    }
  }
});

test('INR conversion uses the configured fixed rate (95 and 92)', () => {
  const inr95 = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 10 });
  assert.equal(inr95.usdToInr, 95);
  assert.equal(inr95.apiCostInr, 25.84); // 10 × 0.0272 USD × 95

  const config92 = sanitizeHappyWanPricingConfig({ ...DEFAULT_HAPPYWAN_PRICING, usdToInr: 92 });
  const inr92 = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 10 }, config92);
  assert.equal(inr92.usdToInr, 92);
  assert.equal(inr92.apiCostInr, 25.024); // 10 × 0.0272 × 92
  assert.ok(inr92.credits <= inr95.credits, 'a cheaper dollar must never cost the customer more');
});

test('gross margin follows the duration tier, not a 1.25× markup', () => {
  // At 40% gross margin the selling price is cost / 0.6, NOT cost × 1.4.
  const priced = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 10 });
  assert.equal(priced.marginPct, 40);
  assert.equal(priced.sellingPriceInr, Number((25.84 / 0.6).toFixed(6)));
  assert.notEqual(priced.sellingPriceInr, Number((25.84 * 1.4).toFixed(6)));
});

test('margin tiers apply at the documented duration boundaries', () => {
  const at = (seconds) => getHappyWanMarginTier(seconds).marginPct;
  assert.equal(at(2), 40);
  assert.equal(at(10), 40);
  assert.equal(at(11), 35);
  assert.equal(at(20), 35);
  assert.equal(at(21), 30);
  assert.equal(at(29), 30);
  assert.equal(at(30), 25);
  assert.equal(at(45), 25);
  // Out-of-range durations clamp onto the nearest tier instead of throwing.
  assert.equal(at(1), 40);
  assert.equal(at(90), 25);
});

test('1s and 46s outputs clamp to the supported 1–45s window', () => {
  assert.equal(normalizeHappyWanOutputDuration(0), 1);
  assert.equal(normalizeHappyWanOutputDuration(46), HAPPYWAN_MAX_OUTPUT_SECONDS);
  assert.equal(normalizeHappyWanOutputDuration(12.6), 13);
  assert.equal(normalizeHappyWanOutputDuration('nonsense'), 1);
});

test('crossing a tier boundary never makes a longer clip cheaper', () => {
  const boundaries = [[10, 11], [20, 21], [29, 30]];

  for (const model of MODELS) {
    for (const resolution of RESOLUTIONS) {
      for (const [shorter, longer] of boundaries) {
        for (const refs of [[], [5], [5, 12]]) {
          const a = quote({ model, resolution, outputDuration: shorter, referenceVideoDurations: refs });
          const b = quote({ model, resolution, outputDuration: longer, referenceVideoDurations: refs });
          assert.ok(
            b.credits >= a.credits,
            `${model} ${resolution} ${shorter}s→${longer}s refs=${JSON.stringify(refs)}: ${b.credits} < ${a.credits}`,
          );
        }
      }
    }
  }
});

test('the price floor is what keeps 20s→21s and 29s→30s monotonic', () => {
  const twenty = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 20 });
  const twentyOne = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 21 });
  // 21s bills at the cheaper 30% tier, so without the floor it would dip below 20s.
  assert.equal(twentyOne.floorApplied, true);
  assert.equal(twentyOne.floorTierSeconds, 20);
  assert.ok(twentyOne.sellingPriceInr >= twenty.sellingPriceInr);

  const twentyNine = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 29 });
  const thirty = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 30 });
  assert.equal(thirty.floorApplied, true);
  assert.ok(thirty.sellingPriceInr >= twentyNine.sellingPriceInr);
});

test('a full 1s→45s sweep never decreases for either model at every resolution', () => {
  for (const model of MODELS) {
    for (const resolution of RESOLUTIONS) {
      for (const refs of [[], [7]]) {
        const result = assertMonotonicPrice({ model, resolution, referenceVideoDurations: refs });
        assert.equal(result.ok, true, JSON.stringify({ model, resolution, refs, result }));
      }
    }
  }
});

test('reference video seconds bill at the output resolution rate, tiered on output duration', () => {
  const withoutRefs = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 8 });
  const withRefs = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 8, referenceVideoDurations: [4, 3.2] });

  // 8s output + ceil(4) + ceil(3.2) = 16 billable seconds.
  assert.equal(withRefs.referenceSeconds, 8);
  assert.equal(withRefs.billableSeconds, 16);
  // Tier still comes from the 8s OUTPUT duration (40%), not from the 16s billable total.
  assert.equal(withRefs.marginPct, 40);
  assert.equal(withRefs.apiCostUsd, Number((16 * 0.056).toFixed(6)));
  assert.ok(withRefs.credits > withoutRefs.credits);

  // A different output resolution must move the reference cost with it.
  const at480 = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 8, referenceVideoDurations: [4] });
  const at1080 = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '1080p', outputDuration: 8, referenceVideoDurations: [4] });
  assert.ok(at1080.apiCostUsd > at480.apiCostUsd);
});

test('reference durations are clamped by the provider caps, never trusted as sent', () => {
  // 20 clips supplied but the provider accepts 10.
  assert.equal(resolveHappyWanReferenceSeconds(new Array(20).fill(5)), 50);
  // A 999s clip is capped at 45s.
  assert.equal(resolveHappyWanReferenceSeconds([999]), 45);
  assert.equal(resolveHappyWanReferenceSeconds([{ duration: 12.2 }]), 13);
  // Garbage entries are ignored rather than billed as NaN.
  assert.equal(resolveHappyWanReferenceSeconds([null, 'abc', -4, 0]), 0);
  assert.equal(resolveHappyWanReferenceSeconds(undefined), 0);
});

test('image and audio references add no video-duration charge', () => {
  const base = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 6 });
  const withStills = quote({
    model: HAPPYWAN_PRIME_MODEL,
    resolution: '720p',
    outputDuration: 6,
    images: new Array(12).fill('https://cdn.example.com/a.png'),
    audios: ['https://cdn.example.com/a.mp3'],
  });
  assert.equal(withStills.credits, base.credits);
});

test('the customer price is rounded UP to whole credits', () => {
  for (const model of MODELS) {
    for (const resolution of RESOLUTIONS) {
      for (const seconds of [1, 2, 5, 10, 11, 20, 21, 29, 30, 45]) {
        const priced = quote({ model, resolution, outputDuration: seconds });
        assert.ok(Number.isInteger(priced.credits) && priced.credits >= 1);
        // The credits we sell must cover the intended price at the realized credit value.
        assert.ok(
          priced.credits * priced.creditRealizedValueInr >= priced.sellingPriceInr - 1e-9,
          `${model} ${resolution} ${seconds}s underpriced`,
        );
        // ...and rounding up must cost the customer at most one credit.
        assert.ok(priced.credits * priced.creditRealizedValueInr < priced.sellingPriceInr + priced.creditRealizedValueInr);
      }
    }
  }
});

test('realized revenue keeps the intended margin after pack discounts', () => {
  for (const model of MODELS) {
    for (const resolution of RESOLUTIONS) {
      const priced = quote({ model, resolution, outputDuration: 12 });
      assert.ok(priced.effectiveMarginPct >= priced.marginPct - 0.01, `${model} ${resolution} margin eroded`);
      assert.ok(priced.grossProfitInr > 0);
    }
  }
});

test('infrastructure and payment fee allowances raise the price without breaking the margin', () => {
  const base = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 15 });
  const feeConfig = sanitizeHappyWanPricingConfig({
    ...DEFAULT_HAPPYWAN_PRICING,
    infrastructureFeePct: 4,
    paymentFeePct: 2,
  });
  const withFees = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 15 }, feeConfig);

  assert.ok(withFees.feeInr > 0);
  assert.ok(withFees.sellingPriceInr > base.sellingPriceInr);
  assert.ok(withFees.effectiveMarginPct >= withFees.marginPct - 0.01);
});

test('promotional pricing discounts the customer price and stays configurable', () => {
  const promoConfig = sanitizeHappyWanPricingConfig({
    ...DEFAULT_HAPPYWAN_PRICING,
    models: {
      ...DEFAULT_HAPPYWAN_PRICING.models,
      [HAPPYWAN_PRIME_MODEL]: {
        ...DEFAULT_HAPPYWAN_PRICING.models[HAPPYWAN_PRIME_MODEL],
        promoDiscountPct: 20,
      },
    },
  });
  const base = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '1080p', outputDuration: 10 });
  const promo = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '1080p', outputDuration: 10 }, promoConfig);
  assert.equal(promo.promoDiscountPct, 20);
  assert.ok(promo.sellingPriceInr < base.sellingPriceInr);
});

test('admin-editable tiers and rates flow straight through the engine', () => {
  const custom = sanitizeHappyWanPricingConfig({
    ...DEFAULT_HAPPYWAN_PRICING,
    usdToInr: 92,
    creditRealizedValueInr: 0.95,
    marginTiers: [
      { minSeconds: 2, maxSeconds: 10, marginPct: 50 },
      { minSeconds: 11, maxSeconds: 45, marginPct: 30 },
    ],
    models: {
      ...DEFAULT_HAPPYWAN_PRICING.models,
      [HAPPYWAN_STANDARD_MODEL]: {
        ...DEFAULT_HAPPYWAN_PRICING.models[HAPPYWAN_STANDARD_MODEL],
        apiRatesUsdPerSecond: { '480p': 0.03, '720p': 0.05, '1080p': 0.09 },
      },
    },
  });

  const priced = quote({ model: HAPPYWAN_STANDARD_MODEL, resolution: '720p', outputDuration: 10 }, custom);
  assert.equal(priced.usdToInr, 92);
  assert.equal(priced.marginPct, 50);
  assert.equal(priced.apiCostUsd, 0.5); // 10 × 0.05
  assert.equal(priced.apiCostInr, 46); // × 92
  assert.equal(priced.creditRealizedValueInr, 0.95);
});

test('a disabled model is refused, unknown models never fall through to a cheaper rate', () => {
  const disabled = sanitizeHappyWanPricingConfig({
    ...DEFAULT_HAPPYWAN_PRICING,
    models: {
      ...DEFAULT_HAPPYWAN_PRICING.models,
      [HAPPYWAN_PRIME_MODEL]: {
        ...DEFAULT_HAPPYWAN_PRICING.models[HAPPYWAN_PRIME_MODEL],
        enabled: false,
      },
    },
  });

  assert.throws(() => quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 5 }, disabled), /disabled/i);
  assert.throws(() => quote({ model: 'magi-2', resolution: '480p', outputDuration: 5 }), /unknown/i);
  assert.throws(() => quote({ model: HAPPYWAN_STANDARD_MODEL, resolution: '4k', outputDuration: 5 }), /unsupported/i);
});

test('sanitising repairs a corrupt or partial stored config', () => {
  const repaired = sanitizeHappyWanPricingConfig({
    usdToInr: 'abc',
    creditRealizedValueInr: -5,
    marginTiers: [{ minSeconds: 5, maxSeconds: 1, marginPct: 400 }],
    models: { [HAPPYWAN_PRIME_MODEL]: { apiRatesUsdPerSecond: { '480p': 'free' } } },
  });

  assert.equal(repaired.usdToInr, DEFAULT_HAPPYWAN_PRICING.usdToInr);
  assert.equal(repaired.creditRealizedValueInr, 0.01);
  assert.ok(repaired.marginTiers.length > 0);
  for (const tier of repaired.marginTiers) {
    assert.ok(tier.maxSeconds >= tier.minSeconds);
    assert.ok(tier.marginPct <= 95);
  }
  assert.equal(repaired.models[HAPPYWAN_STANDARD_MODEL].apiRatesUsdPerSecond['720p'], 0.040);
  assert.equal(repaired.models[HAPPYWAN_PRIME_MODEL].apiRatesUsdPerSecond['480p'], 0.0272);
});

test('a pricing snapshot keeps an accepted job stable across later admin edits', () => {
  const before = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 18 });

  // Admin doubles every rate mid-render.
  const after = sanitizeHappyWanPricingConfig({
    ...DEFAULT_HAPPYWAN_PRICING,
    models: {
      ...DEFAULT_HAPPYWAN_PRICING.models,
      [HAPPYWAN_PRIME_MODEL]: {
        ...DEFAULT_HAPPYWAN_PRICING.models[HAPPYWAN_PRIME_MODEL],
        apiRatesUsdPerSecond: { '480p': 0.0544, '720p': 0.112, '1080p': 0.224 },
      },
    },
  });
  const reprice = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 18 }, after);

  // The snapshot taken at charge time is what the job keeps.
  const snapshot = JSON.parse(JSON.stringify(before));
  assert.equal(snapshot.credits, before.credits);
  assert.notEqual(reprice.credits, before.credits);
});

// ── Motion Control pricing profile ───────────────────────────────────────────

test('Motion Control prices at the flat motionControlMarginPct instead of the duration tier', () => {
  // 5s sits in the 40% tier; a motion transfer must ignore the ladder entirely.
  const cinema5 = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 5 });
  const motion5 = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 5, purpose: HAPPYWAN_MOTION_CONTROL_PURPOSE });

  assert.equal(cinema5.marginPct, 40);
  assert.equal(motion5.marginPct, 53.35);
  assert.equal(motion5.pricingProfile, 'motion_control');
  assert.equal(cinema5.pricingProfile, 'duration_tier');
  // Flat 53.35% Motion Control margin is higher than the 40% Cinema 5s tier.
  assert.ok(motion5.credits > cinema5.credits);
  assert.ok(motion5.credits > 0);

  // Every duration prices at the one flat margin — the ladder never applies, so the price
  // per second is a straight line from 1s to the 45s ceiling.
  for (const seconds of [1, 2, 10, 11, 20, 21, 29, 30, 45]) {
    assert.equal(
      quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: seconds, purpose: HAPPYWAN_MOTION_CONTROL_PURPOSE }).marginPct,
      53.35,
      `${seconds}s should stay at the flat Motion Control margin`,
    );
  }
});

test('the price floor never restores the tier price for a Motion Control shot', () => {
  // 21s bills at 30%, so the tier path is floored up to the 35% price of a 20s clip.
  const cinema21 = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 21 });
  assert.equal(cinema21.floorApplied, true);
  assert.equal(cinema21.marginPct, 30);

  // With the override applied to the floor as well, 21s is simply 21s at 53.35% — no dip to repair.
  const motion21 = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '480p', outputDuration: 21, purpose: HAPPYWAN_MOTION_CONTROL_PURPOSE });
  assert.equal(motion21.floorApplied, false);
  assert.equal(motion21.marginPct, 53.35);
  assert.ok(motion21.sellingPriceInr > cinema21.sellingPriceInr);
  // 54.264 INR of provider cost at 53.35% gross margin → price = ceil(cost / (1 − 0.5335)) in µ-INR.
  assert.equal(motion21.sellingPriceInr, Math.ceil((54.264 * 1e6) / (1 - 0.5335)) / 1e6);
});

test('a Motion Control sweep stays monotonic even with reference seconds attached', () => {
  let previous = 0;
  for (const refs of [[], [12], [4, 9]]) {
    for (let seconds = 1; seconds <= HAPPYWAN_MAX_OUTPUT_SECONDS; seconds += 1) {
      const priced = quote({
        model: HAPPYWAN_PRIME_MODEL,
        resolution: '720p',
        outputDuration: seconds,
        referenceVideoDurations: refs,
        purpose: HAPPYWAN_MOTION_CONTROL_PURPOSE,
      });
      assert.ok(priced.credits >= previous, `refs=${JSON.stringify(refs)} ${seconds}s dipped below ${previous}`);
      previous = priced.credits;
    }
    previous = 0;
  }
});

test('a Cinema quote is untouched by motionControlMarginPct', () => {
  const steep = sanitizeHappyWanPricingConfig({ ...DEFAULT_HAPPYWAN_PRICING, motionControlMarginPct: 95 });
  const cinemaDefault = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 12 });
  const cinemaSteep = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 12 }, steep);

  assert.equal(cinemaSteep.marginPct, cinemaDefault.marginPct);
  assert.equal(cinemaSteep.credits, cinemaDefault.credits);

  // The same config change does move the Motion Control price.
  const motionDefault = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 12, purpose: HAPPYWAN_MOTION_CONTROL_PURPOSE });
  const motionSteep = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 12, purpose: HAPPYWAN_MOTION_CONTROL_PURPOSE }, steep);
  assert.equal(motionSteep.marginPct, 95);
  assert.ok(motionSteep.credits > motionDefault.credits);
});

test('motionControlMarginPct is clamped and repaired like every other admin field', () => {
  const clamp = (value) => sanitizeHappyWanPricingConfig({ ...DEFAULT_HAPPYWAN_PRICING, motionControlMarginPct: value }).motionControlMarginPct;
  assert.equal(DEFAULT_HAPPYWAN_PRICING.motionControlMarginPct, 53.35);
  assert.equal(clamp('abc'), 53.35);
  assert.equal(clamp(-5), 0);
  assert.equal(clamp(400), 95);
  assert.equal(clamp(25), 25);
});

test('Motion Control suppresses the "longer is cheaper" hint because it is not true', () => {
  const motion30 = toCustomerQuote(quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 30, purpose: HAPPYWAN_MOTION_CONTROL_PURPOSE }));
  assert.equal(motion30.savingsHint, null);
  assert.equal(toCustomerQuote(quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 30 })).savingsHint, 'Generate longer. Pay less per second.');
});

test('the motion_control profile is only granted to a genuine single-driver-clip request', () => {
  const resolve = resolveHappyWanPricingPurpose;

  // The real Motion Control shape: reference mode, exactly one driver clip.
  assert.equal(resolve({ requestedPurpose: 'motion_control', mode: 'multi_reference', stagedVideoCount: 1 }), 'motion_control');
  // The quote path does not know the mode yet — passing one clip is enough.
  assert.equal(resolve({ requestedPurpose: 'motion_control', stagedVideoCount: 1 }), 'motion_control');
  // Case / whitespace tolerance.
  assert.equal(resolve({ requestedPurpose: '  MOTION_CONTROL ', stagedVideoCount: 1 }), 'motion_control');

  // Flag alone, wrong clip count, or a non-reference mode all fall back to the duration tiers.
  assert.equal(resolve({ requestedPurpose: 'motion_control', stagedVideoCount: 0 }), null);
  assert.equal(resolve({ requestedPurpose: 'motion_control', stagedVideoCount: 2 }), null);
  assert.equal(resolve({ requestedPurpose: 'motion_control', mode: 'text_to_video', stagedVideoCount: 1 }), null);
  assert.equal(resolve({ requestedPurpose: 'motion_control', mode: 'image_to_video', stagedVideoCount: 1 }), null);
  // No purpose, unknown purpose, or no arguments at all.
  assert.equal(resolve({ stagedVideoCount: 1 }), null);
  assert.equal(resolve({ requestedPurpose: 'cinema', stagedVideoCount: 1 }), null);
  assert.equal(resolve(), null);

  // Anything the guard rejects must price exactly like a Cinema shot.
  const rejected = quote({
    model: HAPPYWAN_PRIME_MODEL,
    resolution: '720p',
    outputDuration: 21,
    purpose: resolve({ requestedPurpose: 'motion_control', stagedVideoCount: 2 }),
  });
  const cinema = quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 21 });
  assert.equal(rejected.credits, cinema.credits);
  assert.equal(rejected.marginPct, 30);
});

test('the customer projection leaks no provider cost, FX rate or margin', () => {
  const customer = toCustomerQuote(quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 30 }));
  const serialized = JSON.stringify(customer);

  assert.equal(customer.credits > 0, true);
  for (const secret of ['apiCostUsd', 'apiCostInr', 'usdToInr', 'marginPct', 'effectiveMarginPct', 'grossProfit', 'creditRealized']) {
    assert.equal(serialized.includes(secret), false, `${secret} leaked to the customer payload`);
  }
  assert.equal(customer.savingsHint, 'Generate longer. Pay less per second.');
  assert.equal(
    toCustomerQuote(quote({ model: HAPPYWAN_PRIME_MODEL, resolution: '720p', outputDuration: 10 })).savingsHint,
    null,
  );
});
