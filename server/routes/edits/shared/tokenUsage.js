// ─────────────────────────────────────────────────────────────────────────────
// SHARED TOKEN USAGE — chars/4 estimate when a provider returns no `usage`,
// accumulated across every attempt of a generation.
// ─────────────────────────────────────────────────────────────────────────────

export function estimateTokensFromText(text) {
  const len = String(text || '').length;
  return len ? Math.max(1, Math.ceil(len / 4)) : 0;
}

export function buildTokenUsage({ systemInstruction = '', userPrompt = '', outputText = '', usage = null } = {}) {
  const realPrompt =
    Number(
      usage?.promptTokenCount ??
      usage?.prompt_tokens ??
      usage?.input_tokens ??
      usage?.inputTokens ??
      0
    ) || 0;
  const candidatesOut =
    Number(
      usage?.candidatesTokenCount ??
      usage?.completion_tokens ??
      usage?.output_tokens ??
      usage?.outputTokens ??
      0
    ) || 0;
  const thoughtsOut = Number(usage?.thoughtsTokenCount ?? 0) || 0;
  const realCompletion = candidatesOut + thoughtsOut;
  const cachedTokens =
    Number(
      usage?.cachedContentTokenCount ??
      usage?.cached_tokens ??
      usage?.prompt_tokens_details?.cached_tokens ??
      usage?.cachedTokens ??
      0
    ) || 0;

  if (realPrompt || realCompletion) {
    return {
      promptTokens: realPrompt,
      completionTokens: realCompletion,
      cachedTokens,
      thoughtsTokens: thoughtsOut,
      totalTokens: Math.max(
        realPrompt + realCompletion,
        Number(usage?.totalTokenCount ?? usage?.total_tokens ?? 0) || 0
      ),
      estimated: false,
    };
  }
  const promptTokens = estimateTokensFromText(systemInstruction) + estimateTokensFromText(userPrompt);
  const completionTokens = estimateTokensFromText(outputText);
  return {
    promptTokens,
    completionTokens,
    cachedTokens: 0,
    thoughtsTokens: 0,
    totalTokens: promptTokens + completionTokens,
    estimated: true,
  };
}

export function addTokenUsage(a, b) {
  if (!a) return b || { promptTokens: 0, completionTokens: 0, cachedTokens: 0, thoughtsTokens: 0, totalTokens: 0, estimated: false };
  if (!b) return a;
  return {
    promptTokens: (a.promptTokens || 0) + (b.promptTokens || 0),
    completionTokens: (a.completionTokens || 0) + (b.completionTokens || 0),
    cachedTokens: (a.cachedTokens || 0) + (b.cachedTokens || 0),
    thoughtsTokens: (a.thoughtsTokens || 0) + (b.thoughtsTokens || 0),
    totalTokens: (a.totalTokens || 0) + (b.totalTokens || 0),
    estimated: Boolean(a.estimated || b.estimated),
  };
}
