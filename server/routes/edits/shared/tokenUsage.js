// ─────────────────────────────────────────────────────────────────────────────
// SHARED TOKEN USAGE — chars/4 estimate when a provider returns no `usage`,
// accumulated across every attempt of a generation.
// ─────────────────────────────────────────────────────────────────────────────

export function estimateTokensFromText(text) {
  const len = String(text || '').length;
  return len ? Math.max(1, Math.ceil(len / 4)) : 0;
}

export function buildTokenUsage({ systemInstruction = '', userPrompt = '', outputText = '', usage = null } = {}) {
  const realPrompt = Number(usage?.prompt_tokens ?? usage?.input_tokens ?? 0) || 0;
  const realCompletion = Number(usage?.completion_tokens ?? usage?.output_tokens ?? 0) || 0;
  if (realPrompt || realCompletion) {
    return {
      promptTokens: realPrompt,
      completionTokens: realCompletion,
      totalTokens: Number(usage?.total_tokens) || realPrompt + realCompletion,
      estimated: false,
    };
  }
  const promptTokens = estimateTokensFromText(systemInstruction) + estimateTokensFromText(userPrompt);
  const completionTokens = estimateTokensFromText(outputText);
  return { promptTokens, completionTokens, totalTokens: promptTokens + completionTokens, estimated: true };
}

export function addTokenUsage(a, b) {
  if (!a) return b || { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimated: false };
  if (!b) return a;
  return {
    promptTokens: (a.promptTokens || 0) + (b.promptTokens || 0),
    completionTokens: (a.completionTokens || 0) + (b.completionTokens || 0),
    totalTokens: (a.totalTokens || 0) + (b.totalTokens || 0),
    estimated: Boolean(a.estimated || b.estimated),
  };
}
