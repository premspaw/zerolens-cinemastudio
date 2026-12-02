// ZeroEdits pricing helpers. Source of truth is PRICING.md in the parent folder.
// Keep USD_TO_INR and the rate table in sync with that doc and server/config/pricing.json.

export const USD_TO_INR = 96;

/** Fallback Shorts for a reel with no recorded charge (legacy reels). */
export const SHORTS_PER_REEL = 3;
export const SHORTS_PER_SCENE_RECREATE = 1.2; // zeroedits_scene_regen (+20% extra margin)

// Gemini 4 Argon, global endpoint, through 2026-11-30 (from Google). From 2026-12-01: $4.00 / $20.00.
const ARGON_NEW_PRICE = Date.now() >= Date.parse("2026-12-01T00:00:00Z");
const ARGON_INPUT_USD = ARGON_NEW_PRICE ? 4.0 : 2.0;
const ARGON_OUTPUT_USD = ARGON_NEW_PRICE ? 20.0 : 10.0;

/** USD per 1M tokens, matched against the model name. Mirrors server/config/pricing.json & vertexTokenPricing.js. */
const MODEL_RATES: Array<{ match: RegExp; input: number; cachedInput: number; output: number }> = [
  { match: /argon/i, input: ARGON_INPUT_USD, cachedInput: ARGON_INPUT_USD * 0.05, output: ARGON_OUTPUT_USD },
  { match: /hydrogen/i, input: 2.0, cachedInput: 0.2, output: 10.0 },
  { match: /carbon/i, input: 1.5, cachedInput: 0.15, output: 7.5 },
  { match: /neon/i, input: 1.25, cachedInput: 0.125, output: 6.0 },
  { match: /claude|sonnet/i, input: 3.0, cachedInput: 0.3, output: 15.0 },
  { match: /gpt-5\.4(?!-mini)/i, input: 2.5, cachedInput: 0.25, output: 10.0 },
  { match: /spark|muse|template/i, input: 0, cachedInput: 0, output: 0 },
  { match: /flash|mini/i, input: 0.15, cachedInput: 0.0375, output: 0.6 },
];
const DEFAULT_RATE = { input: 1.25, cachedInput: 0.125, output: 6.0 };

export function getRateForModel(modelOrEngine = "") {
  return MODEL_RATES.find((r) => r.match.test(modelOrEngine)) || DEFAULT_RATE;
}

/**
 * Gemini TTS estimate (unverified): ~25 audio tokens per second of speech at $10 / 1M audio tokens,
 * plus text input at $0.50 / 1M. Edge TTS is free.
 */
const TTS_AUDIO_TOKENS_PER_SEC = 25;
const TTS_AUDIO_USD_PER_MTOK = 10;
const TTS_TEXT_USD_PER_MTOK = 0.5;

export interface ReelCostBreakdown {
  totalTokens: number;
  llmUsd: number;
  voiceUsd: number;
  totalUsd: number;
  totalInr: number;
  voiceInr: number;
  shorts: number;
  estimated: boolean;
}

export function estimateReelCost(message: {
  tokenUsage?: { promptTokens: number; completionTokens: number; cachedTokens?: number; totalTokens: number; estimated?: boolean };
  modelUsed?: string;
  engine?: string;
  shortsCharged?: number;
  voiceEnabled?: boolean;
  voiceTracks?: Array<{ duration?: number; hasAudio?: boolean; provider?: string }>;
  beats?: Array<{ recreated?: boolean; script?: string }>;
  editPlan?: {
    costBreakdown?: {
      llmUsd?: number;
      asrUsd?: number;
      infraUsd?: number;
      wholesaleUsd?: number;
      totalWithMarginUsd?: number;
      totalInr?: number;
      shortsDeducted?: number;
    };
  };
}): ReelCostBreakdown {
  const u = message.tokenUsage;
  const recreations = (message.beats || []).filter((b) => b.recreated).length;
  const cb = message.editPlan?.costBreakdown;
  if (cb && typeof cb.totalWithMarginUsd === "number" && typeof cb.totalInr === "number") {
    return {
      totalTokens: u?.totalTokens || 0,
      llmUsd: cb.llmUsd ?? cb.wholesaleUsd ?? 0,
      voiceUsd: 0,
      totalUsd: cb.totalWithMarginUsd,
      totalInr: cb.totalInr,
      voiceInr: 0,
      shorts:
        (message.shortsCharged ?? cb.shortsDeducted ?? SHORTS_PER_REEL) +
        recreations * SHORTS_PER_SCENE_RECREATE,
      estimated: Boolean(u?.estimated),
    };
  }

  const rate = getRateForModel(`${message.modelUsed || ""} ${message.engine || ""}`);
  const cachedPrompt = u ? Math.max(0, Math.min(u.promptTokens, u.cachedTokens || 0)) : 0;
  const uncachedPrompt = u ? Math.max(0, u.promptTokens - cachedPrompt) : 0;
  const llmUsd = u
    ? (uncachedPrompt * rate.input + cachedPrompt * rate.cachedInput + u.completionTokens * rate.output) / 1_000_000
    : 0;

  let voiceUsd = 0;
  if (message.voiceEnabled && message.voiceTracks?.length) {
    const seconds = message.voiceTracks.reduce(
      (s, t) => s + (t.hasAudio && t.provider !== "edge" ? Number(t.duration) || 0 : 0),
      0
    );
    const chars = (message.beats || []).reduce((s, b) => s + (b.script?.length || 0), 0);
    voiceUsd =
      (seconds * TTS_AUDIO_TOKENS_PER_SEC * TTS_AUDIO_USD_PER_MTOK) / 1_000_000 +
      (Math.ceil(chars / 4) * TTS_TEXT_USD_PER_MTOK) / 1_000_000;
  }

  const wholesaleUsd = llmUsd + voiceUsd;
  const totalUsd = wholesaleUsd * SHORTS_MARGIN;
  return {
    totalTokens: u?.totalTokens || 0,
    llmUsd,
    voiceUsd,
    totalUsd,
    totalInr: totalUsd * USD_TO_INR,
    voiceInr: voiceUsd * SHORTS_MARGIN * USD_TO_INR,
    shorts: (message.shortsCharged ?? SHORTS_PER_REEL) + recreations * SHORTS_PER_SCENE_RECREATE,
    estimated: Boolean(u?.estimated),
  };
}

// Shorts pricing (1 Short is about Rs 1, same convention as shortsConfig.js)
/** Margin over wholesale AI cost (+70% margin = +50% base + 20% extra for Z Animator & Z Editor). */
export const SHORTS_MARGIN = 1.7;
export const MIN_REEL_SHORTS = 3;

/** USD / 1M tokens by engine id (spark = free Meta engine; gemini = Very Smart hybrid Hydrogen + Neon + Carbon). */
const ENGINE_RATES: Record<string, { input: number; output: number }> = {
  spark: { input: 0, output: 0 },
  gemini: { input: 1.5, output: 7.5 }, // Very Smart: Hydrogen director + Neon/Carbon synthesis
  hydrogen: { input: 2.0, output: 10.0 },
  carbon: { input: 1.5, output: 7.5 },
  neon: { input: 1.25, output: 6.0 },
  codex: { input: 2.5, output: 10.0 }, // GPT-5.4
  claude: { input: 3.0, output: 15.0 }, // Claude Sonnet 5
};

/** Expected tokens for a reel of `seconds` (about 1 scene per 3.0 s on top of a fixed prompt). */
export function estimateReelTokens(seconds: number) {
  const scenes = Math.max(2, Math.ceil(seconds / 3.0));
  return { input: 5500 + 250 * scenes, output: 2800 + 450 * scenes };
}

/** Shorts to charge up-front for generating a reel with this engine / length / voice / style reference. */
export function calcReelShorts(
  engine: string,
  seconds: number,
  voiceEnabled: boolean,
  hasUploadedAudio = false,
  styleReferenceKind: "image" | "video" | false = false
): number {
  const safeSeconds = Math.max(5, Math.min(180, Number(seconds) || 15));
  const rate = ENGINE_RATES[engine] || ENGINE_RATES.gemini;
  const t = estimateReelTokens(safeSeconds);
  let usd = (t.input * rate.input + t.output * rate.output) / 1_000_000;
  if (voiceEnabled && !hasUploadedAudio) {
    usd +=
      (safeSeconds * TTS_AUDIO_TOKENS_PER_SEC * TTS_AUDIO_USD_PER_MTOK) / 1_000_000 +
      (Math.ceil((safeSeconds * 15) / 4) * TTS_TEXT_USD_PER_MTOK) / 1_000_000;
  }
  if (hasUploadedAudio) {
    // Deepgram/Whisper ASR transcription (~$0.0043/min)
    usd += safeSeconds * (0.0043 / 60);
  }
  // GPU render + R2 storage compute ($0.005 base + $0.0003/sec of output video)
  usd += 0.005 + safeSeconds * 0.0003;
  // Scale floor by duration tier so 31-60s GPU reels always cover compute even on free LLM engines
  const durationMinShorts = Math.max(MIN_REEL_SHORTS, Math.ceil(safeSeconds / 15) * 2);
  const styleCloneAddon =
    styleReferenceKind === "video" ? 2 : styleReferenceKind === "image" ? 1 : 0;
  return Math.max(durationMinShorts, Math.ceil(usd * USD_TO_INR * SHORTS_MARGIN)) + styleCloneAddon;
}

/**
 * Exact post-generation Shorts settlement from real Stage 1 (Director) + Stage 2 (Coder) token usage
 * so Carbon, Neon (including context-cache discounts), Hydrogen, and Very Smart cut exact Shorts per token!
 */
export function calcActualReelShortsFromTokens({
  stage1Usage,
  stage1Model = "",
  stage2Usage,
  stage2Model = "",
  engine = "gemini",
  seconds = 15,
  voiceEnabled = false,
  hasUploadedAudio = false,
  voiceTracks = [],
  styleReferenceKind = false,
}: {
  stage1Usage?: { promptTokens?: number; completionTokens?: number; cachedTokens?: number } | null;
  stage1Model?: string;
  stage2Usage?: { promptTokens?: number; completionTokens?: number; cachedTokens?: number } | null;
  stage2Model?: string;
  engine?: string;
  seconds?: number;
  voiceEnabled?: boolean;
  hasUploadedAudio?: boolean;
  voiceTracks?: Array<{ duration?: number; hasAudio?: boolean; provider?: string }>;
  styleReferenceKind?: "image" | "video" | false;
}): number {
  const safeSeconds = Math.max(5, Math.min(180, Number(seconds) || 15));
  const stageCostUsd = (
    u: { promptTokens?: number; completionTokens?: number; cachedTokens?: number } | null | undefined,
    modelHint: string
  ) => {
    if (!u) return 0;
    const r = getRateForModel(`${modelHint} ${engine}`);
    const prompt = Math.max(0, Number(u.promptTokens) || 0);
    const cached = Math.max(0, Math.min(prompt, Number(u.cachedTokens) || 0));
    const uncached = Math.max(0, prompt - cached);
    const out = Math.max(0, Number(u.completionTokens) || 0);
    return (uncached * r.input + cached * r.cachedInput + out * r.output) / 1_000_000;
  };

  let usd = stageCostUsd(stage1Usage, stage1Model) + stageCostUsd(stage2Usage, stage2Model);

  if (voiceEnabled && !hasUploadedAudio) {
    const realVoSec = (voiceTracks || []).reduce(
      (s, t) => s + (t?.hasAudio && t?.provider !== "edge" ? Number(t.duration) || 0 : 0),
      0
    );
    const voSec = realVoSec > 0 ? realVoSec : safeSeconds;
    usd +=
      (voSec * TTS_AUDIO_TOKENS_PER_SEC * TTS_AUDIO_USD_PER_MTOK) / 1_000_000 +
      (Math.ceil((voSec * 15) / 4) * TTS_TEXT_USD_PER_MTOK) / 1_000_000;
  }
  if (hasUploadedAudio) {
    usd += safeSeconds * (0.0043 / 60);
  }
  usd += 0.005 + safeSeconds * 0.0003;

  const durationMinShorts = Math.max(MIN_REEL_SHORTS, Math.ceil(safeSeconds / 15) * 2);
  const styleCloneAddon =
    styleReferenceKind === "video" ? 2 : styleReferenceKind === "image" ? 1 : 0;
  return Math.max(durationMinShorts, Math.ceil(usd * USD_TO_INR * SHORTS_MARGIN)) + styleCloneAddon;
}
