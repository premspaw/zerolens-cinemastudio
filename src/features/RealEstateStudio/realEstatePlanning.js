export function segmentDurations(engine, total) {
  const clipLimit = engine === 'omni' ? 15 : 30;
  const segments = [];
  let remaining = Math.max(0, Math.floor(Number(total) || 0));
  while (remaining > 0) {
    const duration = Math.min(clipLimit, remaining);
    segments.push(duration);
    remaining -= duration;
  }
  return segments;
}
