// server/lib/vertexTokenPricing.js
// Shared Vertex AI / Gemini token counting and Shorts deduction calculator
// with a +50% margin on top of Vertex AI wholesale cost.

export const USD_TO_INR = 96;
export const INR_PER_COIN = 2; // 1 Coin = ₹2 (half the coin count, 2x value per coin)
export const VERTEX_MARGIN_MULTIPLIER = 1.2; // +20% margin for LLM works
export const Z_STUDIO_MARGIN_MULTIPLIER = 1.2; // +20% margin for Z Animator & Z Editor

export function getModelRatesUsdPerMillion(model = '') {
  const m = String(model || '').toLowerCase();
  // Official Google AI Studio Pricing (https://aistudio.google.com/docs/pricing — verified Dec 2026)
  if (m.includes('carbon') || m.includes('argon')) {
    return { input: 4.0, cachedInput: 0.4, output: 20.0 };
  }
  if (m.includes('neon')) {
    return { input: 3.0, cachedInput: 0.3, output: 15.0 };
  }
  if (m.includes('hydrogen')) {
    return { input: 1.5, cachedInput: 0.15, output: 7.5 };
  }
  if (m.includes('decision')) {
    return { input: 0.1, cachedInput: 0.01, output: 0.1 };
  }
  if (m.includes('3.8-flash-tts') || m.includes('tts')) {
    return { input: 0.5, cachedInput: 0.05, output: 9.0 };
  }
  if (m.includes('transcribe-live') || m.includes('live-translate')) {
    return { input: 3.5, cachedInput: 0.35, output: 21.0 };
  }
  if (m.includes('3.5-transcribe')) {
    return { input: 2.0, cachedInput: 0.2, output: 12.0 };
  }
  if (m.includes('4-live')) {
    return { input: 0.75, cachedInput: 0.075, output: 4.5 };
  }
  if (m.includes('nano-banana-3') || m.includes('nano-banana-2.1') || m.includes('omni-1.2') || m.includes('genie-4')) {
    return { input: 1.5, cachedInput: 0.15, output: m.includes('nano-banana') ? 7.5 : 9.0 };
  }
  if (m.includes('3-pro-image') || m.includes('3.1-pro') || m.includes('pro-latest')) {
    return { input: 2.0, cachedInput: 0.2, output: 12.0 };
  }
  if (m.includes('3.8-flash') || m.includes('flash-latest')) {
    return { input: 0.75, cachedInput: 0.075, output: 3.75 };
  }
  if (m.includes('3-flash-preview')) {
    return { input: 0.5, cachedInput: 0.05, output: 3.0 };
  }
  if (m.includes('3.5-flash-lite') || m.includes('flash-lite-latest')) {
    return { input: 0.3, cachedInput: 0.03, output: 2.5 };
  }
  if (m.includes('3.1-flash-lite')) {
    return { input: 0.25, cachedInput: 0.025, output: 1.5 };
  }
  if (m.includes('claude') || m.includes('sonnet')) {
    return { input: 3.0, cachedInput: 0.3, output: 15.0 };
  }
  if (m.includes('gpt-6.3') || m.includes('astra')) {
    return { input: 2.5, cachedInput: 0.25, output: 10.0 };
  }
  if (m.includes('gpt-5.4') && !m.includes('mini')) {
    return { input: 2.5, cachedInput: 0.25, output: 10.0 };
  }
  return { input: 1.5, cachedInput: 0.15, output: 7.5 };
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
 * and Coins deduction with configured margin.
 * 1 Coin = Rs 2 (USD_TO_INR = 96 -> 48 Coins/USD).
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
  minShorts = 0.5,
} = {}) {
  const rates = getModelRatesUsdPerMillion(model);
  const safeCached = Math.max(0, Math.min(inputTokens, Number(cachedTokens) || 0));
  const uncachedInput = Math.max(0, inputTokens - safeCached);
  const cachedRate = typeof rates.cachedInput === 'number' ? rates.cachedInput : rates.input * 0.1;
  const llmUsd = (uncachedInput * rates.input + safeCached * cachedRate + outputTokens * rates.output) / 1_000_000;
  const ttsUsd = ttsSeconds > 0 ? (ttsSeconds * 25 * 9.0) / 1_000_000 : 0;
  // Whisper: $0.006/min ($0.0001/s); Deepgram Nova-3: $0.0043/min (~$0.0000717/s)
  const asrRatePerSec = asrProvider === 'whisper' ? 0.006 / 60 : 0.0043 / 60;
  const asrUsd = asrSeconds > 0 ? asrSeconds * asrRatePerSec : 0;
  // R2 storage/ops + FFmpeg/server compute amortized per video ($0.005 base + $0.0002/s)
  const infraUsd = infraSeconds > 0 ? 0.005 + infraSeconds * 0.0002 : 0;

  const wholesaleUsd = +(llmUsd + ttsUsd + asrUsd + infraUsd).toFixed(6);
  const totalWithMarginUsd = +(wholesaleUsd * marginMultiplier).toFixed(6);
  const totalInr = +(totalWithMarginUsd * USD_TO_INR).toFixed(2);
  const shortsDeducted = Math.max(minShorts, Math.ceil((totalInr / INR_PER_COIN) * 2) / 2);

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

/**
 * Multi-stage exact token Shorts calculator for Dual-Brain runs (e.g. Z-Animator & Z-Editor
 * where Brain 1 runs Hydrogen/Carbon and Brain 2 runs Neon/Carbon). Prices each stage's
 * input/cached/output tokens at its own exact model rate!
 */
export function calculateMultiStageVertexShortsCost({
  stages = [],
  ttsSeconds = 0,
  asrSeconds = 0,
  asrProvider = 'deepgram',
  infraSeconds = 0,
  marginMultiplier = Z_STUDIO_MARGIN_MULTIPLIER,
  minShorts = 1,
} = {}) {
  let totalInput = 0;
  let totalCached = 0;
  let totalOutput = 0;
  let llmUsd = 0;
  const modelsUsed = [];

  for (const st of stages) {
    if (!st) continue;
    const modelName = String(st.model || 'gemini-4-neon').trim();
    const inp = Math.max(0, Number(st.inputTokens ?? st.promptTokens) || 0);
    const cached = Math.max(0, Math.min(inp, Number(st.cachedTokens) || 0));
    const uncached = Math.max(0, inp - cached);
    const out = Math.max(0, Number(st.outputTokens ?? st.completionTokens) || 0);
    if (inp === 0 && out === 0) continue;

    const rates = getModelRatesUsdPerMillion(modelName);
    const cachedRate = typeof rates.cachedInput === 'number' ? rates.cachedInput : rates.input * 0.1;
    llmUsd += (uncached * rates.input + cached * cachedRate + out * rates.output) / 1_000_000;
    totalInput += inp;
    totalCached += cached;
    totalOutput += out;
    if (modelName && !modelsUsed.includes(modelName)) modelsUsed.push(modelName);
  }

  const ttsUsd = ttsSeconds > 0 ? (ttsSeconds * 25 * 9.0) / 1_000_000 : 0;
  const asrRatePerSec = asrProvider === 'whisper' ? 0.006 / 60 : 0.0043 / 60;
  const asrUsd = asrSeconds > 0 ? asrSeconds * asrRatePerSec : 0;
  const infraUsd = infraSeconds > 0 ? 0.005 + infraSeconds * 0.0002 : 0;

  const wholesaleUsd = +(llmUsd + ttsUsd + asrUsd + infraUsd).toFixed(6);
  const totalWithMarginUsd = +(wholesaleUsd * marginMultiplier).toFixed(6);
  const totalInr = +(totalWithMarginUsd * USD_TO_INR).toFixed(2);
  const shortsDeducted = Math.max(minShorts, Math.ceil((totalInr / INR_PER_COIN) * 2) / 2);

  return {
    model: modelsUsed.join(' + ') || 'gemini-4-hydrogen + gemini-4-neon',
    modelsUsed,
    inputTokens: totalInput,
    cachedTokens: totalCached,
    outputTokens: totalOutput,
    totalTokens: totalInput + totalOutput,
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

