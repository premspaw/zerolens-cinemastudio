// server/lib/vertexTokenPricing.js
// Shared Vertex AI / Gemini token counting and Shorts deduction calculator
// with a +50% margin on top of Vertex AI wholesale cost.

export const USD_TO_INR = 96;
export const VERTEX_MARGIN_MULTIPLIER = 1.5; // +50% base margin
export const Z_STUDIO_MARGIN_MULTIPLIER = 1.7; // +70% margin (+50% base + 20% extra for Z Animator & Z Editor)

export function getModelRatesUsdPerMillion(model = '') {
  const m = String(model || '').toLowerCase();
  if (m.includes('argon')) {
    const newPrice = Date.now() >= Date.parse('2026-12-01T00:00:00Z');
    return {
      input: newPrice ? 4.0 : 2.0,
      cachedInput: newPrice ? 0.2 : 0.1,
      output: newPrice ? 20.0 : 10.0,
    };
  }
  if (m.includes('hydrogen')) {
    return { input: 2.0, cachedInput: 0.2, output: 10.0 };
  }
  if (m.includes('carbon')) {
    return { input: 1.5, cachedInput: 0.15, output: 7.5 };
  }
  if (m.includes('neon')) {
    return { input: 1.25, cachedInput: 0.125, output: 6.0 };
  }
  if (m.includes('claude') || m.includes('sonnet')) {
    return { input: 3.0, cachedInput: 0.3, output: 15.0 };
  }
  if (m.includes('gpt-5.4') && !m.includes('mini')) {
    return { input: 2.5, cachedInput: 0.25, output: 10.0 };
  }
  if (m.includes('pro')) {
    return { input: 1.25, cachedInput: 0.125, output: 5.0 };
  }
  if (m.includes('flash') || m.includes('mini') || m.includes('transcribe')) {
    return { input: 0.15, cachedInput: 0.0375, output: 0.6 };
  }
  return { input: 0.15, cachedInput: 0.0375, output: 0.6 };
}

/**
 * Extracts exact input/output/total token counts from a Gemini/Vertex response's usageMetadata,
 * falling back to ~4 chars/token estimate only when metadata is absent.
 */
export function extractGeminiUsage(response, fallbackInputChars = 0, fallbackOutputChars = 0) {
  const meta = response?.usageMetadata || response?.usage || null;
  if (meta && (typeof meta.promptTokenCount === 'number' || typeof meta.candidatesTokenCount === 'number')) {
    const inputTokens = Math.max(0, Number(meta.promptTokenCount) || 0);
    const cachedTokens = Math.max(0, Math.min(inputTokens, Number(meta.cachedContentTokenCount) || 0));
    const candidates = Math.max(0, Number(meta.candidatesTokenCount) || 0);
    const thoughts = Math.max(0, Number(meta.thoughtsTokenCount) || 0);
    const outputTokens = candidates + thoughts;
    const totalTokens = Math.max(inputTokens + outputTokens, Number(meta.totalTokenCount) || 0);
    return {
      inputTokens,
      cachedTokens,
      outputTokens,
      totalTokens,
      estimated: false,
    };
  }

  const inputTokens = Math.max(0, Math.ceil(Number(fallbackInputChars || 0) / 4));
  const outputTokens = Math.max(0, Math.ceil(Number(fallbackOutputChars || 0) / 4));
  return {
    inputTokens,
    cachedTokens: 0,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    estimated: true,
  };
}

/**
 * Sums multiple token usage objects into a single run total.
 */
export function mergeTokenUsages(usages = []) {
  let inputTokens = 0;
  let cachedTokens = 0;
  let outputTokens = 0;
  let totalTokens = 0;
  let estimated = false;

  for (const u of usages) {
    if (!u) continue;
    inputTokens += Math.max(0, Number(u.inputTokens ?? u.promptTokens) || 0);
    cachedTokens += Math.max(0, Number(u.cachedTokens) || 0);
    outputTokens += Math.max(0, Number(u.outputTokens ?? u.completionTokens) || 0);
    totalTokens += Math.max(0, Number(u.totalTokens) || 0);
    if (u.estimated) estimated = true;
  }

  if (totalTokens < inputTokens + outputTokens) {
    totalTokens = inputTokens + outputTokens;
  }

  return { inputTokens, cachedTokens: Math.min(inputTokens, cachedTokens), outputTokens, totalTokens, estimated };
}

/**
 * Calculates Vertex AI wholesale USD cost (LLM input/cached/output + ASR + R2/server infra)
 * and Shorts deduction with configured margin.
 * 1 Short ~= Rs 1 (USD_TO_INR = 96).
 */
export function calculateVertexShortsCost({
  model = 'gemini-4-hydrogen',
  inputTokens = 0,
  cachedTokens = 0,
  outputTokens = 0,
  ttsSeconds = 0,
  asrSeconds = 0,
  asrProvider = 'deepgram',
  infraSeconds = 0,
  marginMultiplier = VERTEX_MARGIN_MULTIPLIER,
  minShorts = 1,
} = {}) {
  const rates = getModelRatesUsdPerMillion(model);
  const safeCached = Math.max(0, Math.min(inputTokens, Number(cachedTokens) || 0));
  const uncachedInput = Math.max(0, inputTokens - safeCached);
  const cachedRate = typeof rates.cachedInput === 'number' ? rates.cachedInput : rates.input * 0.1;
  const llmUsd = (uncachedInput * rates.input + safeCached * cachedRate + outputTokens * rates.output) / 1_000_000;
  const ttsUsd = ttsSeconds > 0 ? (ttsSeconds * 25 * 10) / 1_000_000 : 0;
  // Whisper: $0.006/min ($0.0001/s); Deepgram Nova-3: $0.0043/min (~$0.0000717/s)
  const asrRatePerSec = asrProvider === 'whisper' ? 0.006 / 60 : 0.0043 / 60;
  const asrUsd = asrSeconds > 0 ? asrSeconds * asrRatePerSec : 0;
  // R2 storage/ops + FFmpeg/server compute amortized per video ($0.005 base + $0.0002/s)
  const infraUsd = infraSeconds > 0 ? 0.005 + infraSeconds * 0.0002 : 0;

  const wholesaleUsd = +(llmUsd + ttsUsd + asrUsd + infraUsd).toFixed(6);
  const totalWithMarginUsd = +(wholesaleUsd * marginMultiplier).toFixed(6);
  const totalInr = +(totalWithMarginUsd * USD_TO_INR).toFixed(2);
  const shortsDeducted = Math.max(minShorts, Math.ceil(totalInr));

  return {
    model,
    inputTokens,
    cachedTokens: safeCached,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    llmUsd: +llmUsd.toFixed(6),
    asrUsd: +asrUsd.toFixed(6),
    infraUsd: +infraUsd.toFixed(6),
    wholesaleUsd,
    marginPct: Math.round((marginMultiplier - 1) * 100),
    totalWithMarginUsd,
    totalInr,
    shortsDeducted,
  };
}

