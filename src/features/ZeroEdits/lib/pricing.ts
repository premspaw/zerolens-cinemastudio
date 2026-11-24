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

/** USD per 1M tokens, matched against the model name. Mirrors server/config/pricing.json. */
const MODEL_RATES: Array<{ match: RegExp; input: number; output: number }> = [
  { match: /argon/i, input: ARGON_INPUT_USD, output: ARGON_OUTPUT_USD },
  { match: /claude|sonnet/i, input: 3.0, output: 15.0 },
  { match: /gpt-5\.4(?!-mini)/i, input: 2.5, output: 10.0 },
  { match: /spark|muse|template/i, input: 0, output: 0 },
  { match: /flash|mini/i, input: 0.15, output: 0.6 },
];
const DEFAULT_RATE = { input: 0.15, output: 0.6 };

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
  tokenUsage?: { promptTokens: number; completionTokens: number; totalTokens: number; estimated?: boolean };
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

  const rate =
    MODEL_RATES.find((r) => r.match.test(`${message.modelUsed || ""} ${message.engine || ""}`)) ||
    DEFAULT_RATE;
  const llmUsd = u ? (u.promptTokens * rate.input + u.completionTokens * rate.output) / 1_000_000 : 0;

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

/** USD / 1M tokens by engine id (spark = free Meta engine). */
const ENGINE_RATES: Record<string, { input: number; output: number }> = {
  spark: { input: 0, output: 0 },
  gemini: { input: ARGON_INPUT_USD, output: ARGON_OUTPUT_USD },
  codex: { input: 2.5, output: 10.0 }, // GPT-5.4
  claude: { input: 3.0, output: 15.0 }, // Claude Sonnet 5
};

/** Expected tokens for a reel of `seconds` (about 1 scene per 3.5 s on top of a fixed prompt). */
export function estimateReelTokens(seconds: number) {
  const scenes = Math.max(2, Math.ceil(seconds / 3.5));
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
