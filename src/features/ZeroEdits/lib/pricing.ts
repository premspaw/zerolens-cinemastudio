// ZeroEdits pricing helpers. Source of truth is PRICING.md in the parent folder.
// Keep USD_TO_INR and the rate table in sync with that doc and server/config/pricing.json.

export const USD_TO_INR = 96;
export const INR_PER_COIN = 2; // 1 Coin = ₹2

/** Fallback Coins for a reel with no recorded charge (legacy reels). */
export const SHORTS_PER_REEL = 1.5;
export const SHORTS_PER_SCENE_RECREATE = 0.6; // zeroedits_scene_regen (+20% extra margin)

/** Official Google AI Studio USD per 1M tokens (verified Dec 2026: https://aistudio.google.com/docs/pricing). */
const MODEL_RATES: Array<{ match: RegExp; input: number; cachedInput: number; output: number }> = [
  { match: /carbon|argon/i, input: 4.0, cachedInput: 0.4, output: 20.0 },
  { match: /neon/i, input: 3.0, cachedInput: 0.3, output: 15.0 },
  { match: /hydrogen/i, input: 1.5, cachedInput: 0.15, output: 7.5 },
  { match: /decision-1/i, input: 0.1, cachedInput: 0.01, output: 0.1 },
  { match: /3\.8-flash-tts/i, input: 0.5, cachedInput: 0.05, output: 9.0 },
  { match: /3\.8-flash|flash-latest/i, input: 0.75, cachedInput: 0.075, output: 3.75 },
  { match: /3\.1-pro|pro-latest|3-pro-image/i, input: 2.0, cachedInput: 0.2, output: 12.0 },
  { match: /3\.5-flash-lite|flash-lite-latest/i, input: 0.3, cachedInput: 0.03, output: 2.5 },
  { match: /3\.1-flash-lite/i, input: 0.25, cachedInput: 0.025, output: 1.5 },
  { match: /3-flash-preview/i, input: 0.5, cachedInput: 0.05, output: 3.0 },
  { match: /claude|sonnet/i, input: 3.0, cachedInput: 0.3, output: 15.0 },
  { match: /gpt-5\.4(?!-mini)/i, input: 2.5, cachedInput: 0.25, output: 10.0 },
  { match: /spark|muse|template/i, input: 0, cachedInput: 0, output: 0 },
];
const DEFAULT_RATE = { input: 2.45, cachedInput: 0.245, output: 12.25 };

export function getRateForModel(modelOrEngine = "") {
  const clean = String(modelOrEngine || "").trim();
  return MODEL_RATES.find((r) => r.match.test(clean)) || DEFAULT_RATE;
}

/**
 * Official Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`): Text input $0.50 / 1M, Audio output $9.00 / 1M (~25 audio tokens/s).
 * Edge TTS is free.
 */
const TTS_AUDIO_TOKENS_PER_SEC = 25;
const TTS_AUDIO_USD_PER_MTOK = 9.0;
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

// Coins pricing (1 Coin = Rs 2, same convention as shortsConfig.js)
/** Margin over wholesale AI cost (+20% margin for LLM works). */
export const SHORTS_MARGIN = 1.2;
export const MIN_REEL_SHORTS = 1;

/**
 * Official Google AI Studio USD / 1M tokens by dual-brain adapter id:
 * - Hydrogen: $1.50 in / $7.50 out
 * - Neon:     $3.00 in / $15.00 out
 * - Carbon:   $4.00 in / $20.00 out
 * Stage 1 (~35% of tokens) + Stage 2 (~65% of tokens, heavy TSX code) blended upfront rate:
 */
const ENGINE_RATES: Record<string, { input: number; output: number }> = {
  spark: { input: 0, output: 0 },
  gemini: { input: 2.48, output: 12.38 }, // Hydrogen ($1.50/$7.50) -> Neon ($3.00/$15.00)
  carbon_neon: { input: 3.35, output: 16.75 }, // Carbon ($4.00/$20.00) -> Neon ($3.00/$15.00)
  hydrogen_carbon: { input: 3.13, output: 15.63 }, // Hydrogen ($1.50/$7.50) -> Carbon ($4.00/$20.00)
  carbon: { input: 4.0, output: 20.0 }, // Carbon ($4.00/$20.00) -> Carbon ($4.00/$20.00)
  neon: { input: 3.0, output: 15.0 }, // Neon ($3.00/$15.00) -> Neon ($3.00/$15.00)
  hydrogen: { input: 2.48, output: 12.38 }, // Legacy alias -> Hydrogen + Neon
  codex: { input: 2.5, output: 10.0 },
  claude: { input: 3.0, output: 15.0 },
};

/** Expected tokens for a Z-Editor (Pipeline B talking-head auto-edit) run of `seconds`. */
export function estimateAutoEditTokens(seconds: number) {
  const safeSec = Math.max(5, Math.min(180, Number(seconds) || 30));
  const heroOverlays = Math.max(2, Math.min(6, Math.ceil(safeSec / 12)));
  return {
    input: 6500 + heroOverlays * 2200,
    output: 2600 + heroOverlays * 1400,
  };
}

/** Up-front Shorts estimate for Z-Editor (Pipeline B) scaled by selected Gemini 4 adapter & video length; settled against real tokens on completion. */
export function calcAutoEditUpfrontShorts(engine: string, videoSeconds: number): number {
  const safeSeconds = Math.max(5, Math.min(180, Number(videoSeconds) || 30));
  const rate = ENGINE_RATES[engine] || ENGINE_RATES.gemini;
  const t = estimateAutoEditTokens(safeSeconds);
  let usd = (t.input * rate.input + t.output * rate.output) / 1_000_000;
  // Deepgram Nova-3 ASR ($0.0043/min) + FFmpeg/GPU compositing + R2 infra ($0.005 + $0.0002/s)
  usd += safeSeconds * (0.0043 / 60) + 0.005 + safeSeconds * 0.0002;
  const durationMinShorts = Math.max(MIN_REEL_SHORTS, Math.ceil(safeSeconds / 20));
  return Math.max(durationMinShorts, Math.ceil(((usd * USD_TO_INR * SHORTS_MARGIN) / INR_PER_COIN) * 2) / 2);
}

/** Expected tokens for a reel of `seconds` (about 1 scene per 3.0 s on top of a fixed prompt). */
export function estimateReelTokens(seconds: number) {
  const scenes = Math.max(2, Math.ceil(seconds / 3.0));
  return { input: 4500 + 200 * scenes, output: 2000 + 350 * scenes };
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
  const durationMinShorts = Math.max(MIN_REEL_SHORTS, Math.ceil(safeSeconds / 15));
  const styleCloneAddon =
    styleReferenceKind === "video" ? 1 : styleReferenceKind === "image" ? 0.5 : 0;
  return Math.max(durationMinShorts, Math.ceil(((usd * USD_TO_INR * SHORTS_MARGIN) / INR_PER_COIN) * 2) / 2) + styleCloneAddon;
}

/**
 * Exact post-generation Coins settlement from real Stage 1 (Director) + Stage 2 (Coder) token usage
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
    // Match exact per-stage model (e.g. gemini-4-hydrogen vs gemini-4-neon vs gemini-4-carbon) FIRST
    // before falling back to adapter key so dual-brain pairs bill each stage at its own exact token rate!
    const r = modelHint && MODEL_RATES.some((m) => m.match.test(modelHint))
      ? getRateForModel(modelHint)
      : ENGINE_RATES[engine]
        ? { input: ENGINE_RATES[engine].input, cachedInput: ENGINE_RATES[engine].input * 0.1, output: ENGINE_RATES[engine].output }
        : getRateForModel(engine);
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

  const durationMinShorts = Math.max(MIN_REEL_SHORTS, Math.ceil(safeSeconds / 15));
  const styleCloneAddon =
    styleReferenceKind === "video" ? 1 : styleReferenceKind === "image" ? 0.5 : 0;
  return Math.max(durationMinShorts, Math.ceil(((usd * USD_TO_INR * SHORTS_MARGIN) / INR_PER_COIN) * 2) / 2) + styleCloneAddon;
}
