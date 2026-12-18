const TEIN_MAGI2_EDIT_RATES_USD_PER_SECOND = Object.freeze({
  '720p': Object.freeze({ output: 0.0456, referenceVideo: 0.0276 }),
  '1080p': Object.freeze({ output: 0.086, referenceVideo: 0.086 }),
});

const EDIT_TABLE_MARKUP_PCT = 5;

/**
 * EditTable customer price for Tein MAGI-2 using the supplied wholesale rates.
 * At 720p a reference uses Tein's reference rate and bills output + source seconds,
 * with the documented 5/3 output-seconds minimum. At 1080p only output seconds bill.
 */
export function calculateMagi2EditQuote({
  resolution = '720p',
  outputDuration = 5,
  referenceVideoDurations = [],
} = {}, pricingConfig = {}) {
  const normalizedResolution = String(resolution || '').trim().toLowerCase();
  const rates = TEIN_MAGI2_EDIT_RATES_USD_PER_SECOND[normalizedResolution];
  if (!rates) {
    throw Object.assign(new Error(`Unsupported MAGI-2 EditTable resolution: ${resolution}`), {
      code: 'UNSUPPORTED_RESOLUTION',
    });
  }

  const maxOutputDuration = normalizedResolution === '720p' ? 15 : 30;
  const requestedOutputDuration = Number(outputDuration);
  const safeOutputDuration = Number.isFinite(requestedOutputDuration) && requestedOutputDuration > 0
    ? Math.round(requestedOutputDuration)
    : 5;
  const outputSeconds = Math.max(4, Math.min(maxOutputDuration, safeOutputDuration));
  const referenceSeconds = (Array.isArray(referenceVideoDurations) ? referenceVideoDurations : [])
    .reduce((total, value) => {
      const raw = value && typeof value === 'object' ? value.duration ?? value.seconds : value;
      const seconds = Number(raw);
      return Number.isFinite(seconds) && seconds > 0 ? total + Math.ceil(seconds) : total;
    }, 0);
  const hasReferenceVideo = referenceSeconds > 0;
  const billableSeconds = normalizedResolution === '720p' && hasReferenceVideo
    ? Math.max(outputSeconds + referenceSeconds, outputSeconds * (5 / 3))
    : outputSeconds;
  const rate = hasReferenceVideo ? rates.referenceVideo : rates.output;
  const wholesaleUsd = billableSeconds * rate;
  const customerUsd = wholesaleUsd * (1 + EDIT_TABLE_MARKUP_PCT / 100);
  const usdToInr = Number(pricingConfig?.usdToInr) > 0 ? Number(pricingConfig.usdToInr) : 95;
  const creditValueInr = Number(pricingConfig?.creditRealizedValueInr) > 0
    ? Number(pricingConfig.creditRealizedValueInr)
    : 1.7392;
  const credits = Math.max(1, Math.ceil((customerUsd * usdToInr) / creditValueInr));

  return {
    model: 'magi-2',
    resolution: normalizedResolution,
    outputDuration: outputSeconds,
    referenceSeconds,
    billableSeconds,
    wholesaleRateUsdPerSecond: rate,
    wholesaleUsd,
    markupPct: EDIT_TABLE_MARKUP_PCT,
    customerUsd,
    usdToInr,
    creditRealizedValueInr: creditValueInr,
    credits,
  };
}

/** Customer-safe quote projection; never expose the Tein wholesale price. */
export function toCustomerMagi2EditQuote(quote = {}) {
  return {
    model: 'magi-2',
    modelLabel: 'Magic 2',
    resolution: quote.resolution,
    outputDuration: quote.outputDuration,
    referenceSeconds: quote.referenceSeconds,
    billableSeconds: quote.billableSeconds,
    credits: quote.credits,
  };
}
