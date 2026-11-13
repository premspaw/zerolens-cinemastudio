/**
 * Fast client-side monotonic fuzzy word matcher for live SpeechRecognition interim
 * & final transcripts. Mirrors server/agents/beatTracker.js so word highlighting
 * stays instant (<150ms) on mobile while server transcripts act as backup.
 */

function tokenize(s: string): string[] {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .split(/\s+/)
    .filter(Boolean);
}

function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const m = a.length;
  const n = b.length;
  if (!m || !n) return 0;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = cur;
  }
  return 1 - prev[n] / Math.max(m, n);
}

export interface ClientBeatProgress {
  beat: number;
  beatWordIndex: number;
  beatDone: boolean;
}

/**
 * Matches a rolling window of spoken words against the current beat's spokenLine
 * from `fromWordIndex` onward (monotonic: allows holding or catching up when skipping ahead).
 */
export function matchBeatProgress(
  spokenText: string,
  expectedLine: string,
  beatIndex: number,
  fromWordIndex = 0
): ClientBeatProgress | null {
  const expectedWords = tokenize(expectedLine);
  const spokenTokens = tokenize(spokenText).slice(-8);
  if (expectedWords.length === 0 || spokenTokens.length === 0) return null;

  // Single-word match allowed for very short beats or the very first word
  const tail = spokenTokens.length >= 2 ? spokenTokens.slice(-3) : spokenTokens.slice(-1);
  const lo = Math.max(0, fromWordIndex);
  const hi = Math.min(expectedWords.length, fromWordIndex + 10);

  let bestScore = 0;
  let bestIdx = -1;

  for (let i = lo; i < hi; i++) {
    let hit = 0;
    for (let k = 0; k < tail.length; k++) {
      const ew = expectedWords[i - k];
      if (ew && similarity(ew, tail[tail.length - 1 - k]) >= 0.72) {
        hit++;
      }
    }
    const score = hit / tail.length;
    if (score > bestScore || (score === bestScore && i > bestIdx)) {
      bestScore = score;
      bestIdx = i;
    }
  }

  const minThreshold = tail.length === 1 ? 0.85 : 0.65;
  const lastWordIdx = expectedWords.length - 1;
  const lastToken = spokenTokens[spokenTokens.length - 1] || "";
  const joinedLastTwo =
    spokenTokens.length >= 2
      ? `${spokenTokens[spokenTokens.length - 2]}${lastToken}`
      : lastToken;

  // Catch compound last words (e.g. "ZeroLens" -> "zero lens") or clean last-word finish
  const hitFinalWord =
    fromWordIndex >= Math.max(0, lastWordIdx - 2) &&
    (similarity(expectedWords[lastWordIdx], lastToken) >= 0.72 ||
      similarity(expectedWords[lastWordIdx], joinedLastTwo) >= 0.78);

  if (hitFinalWord) {
    return {
      beat: beatIndex,
      beatWordIndex: lastWordIdx,
      beatDone: true,
    };
  }

  if (bestScore < minThreshold || bestIdx < fromWordIndex) return null;

  const beatDone = bestIdx >= lastWordIdx;
  return {
    beat: beatIndex,
    beatWordIndex: bestIdx,
    beatDone,
  };
}

