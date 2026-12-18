const quoteCache = new Map();

const cacheKey = (model, resolution, duration, clipsKey = '', purpose = '') =>
  `${String(model || '').toLowerCase()}|${String(resolution || '').toLowerCase()}|${Math.round(Number(duration) || 0)}|${purpose}|${clipsKey}`;

export function getCachedHappyWanCredits(model, resolution, duration) {
  const credits = quoteCache.get(cacheKey(model, resolution, duration));
  return Number.isFinite(credits) && credits > 0 ? credits : 0;
}

export function setCachedHappyWanCredits(model, resolution, duration, credits, clipsKey = '', purpose = '') {
  const value = Number(credits);
  if (!Number.isFinite(value) || value <= 0) return;
  if (quoteCache.size > 64) quoteCache.clear();
  quoteCache.set(cacheKey(model, resolution, duration, clipsKey, purpose), value);
}
