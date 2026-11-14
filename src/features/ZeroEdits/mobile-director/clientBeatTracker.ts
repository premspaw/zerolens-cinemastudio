/**
 * Fast client-side monotonic fuzzy word matcher for live SpeechRecognition interim
 * & final transcripts. Mirrors server/agents/beatTracker.js so word highlighting
 * stays instant (<150ms) on mobile while server transcripts act as backup.
 */

export function tokenizeBeatText(s: string): string[] {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

const tokenize = tokenizeBeatText;

function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const m = a.length;
  const n = b.length;
  if (!m || !n) return 0;
  if (m >= 4 && n >= 4 && (a.startsWith(b) || b.startsWith(a))) {
    return Math.min(m, n) / Math.max(m, n) >= 0.65 ? 0.82 : 0.7;
  }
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
  const spokenTokens = tokenize(spokenText).slice(-12);
  if (expectedWords.length === 0 || spokenTokens.length === 0) return null;

  const lastWordIdx = expectedWords.length - 1;
  const lo = Math.max(0, fromWordIndex);
  const hi = expectedWords.length;

  // 1. Check if the end of the beat was spoken in the recent tail
  const recentTail = spokenTokens.slice(-5);
  const lastExpected = expectedWords[lastWordIdx];
  const prevExpected = lastWordIdx >= 1 ? expectedWords[lastWordIdx - 1] : null;

  // Check if the last two expected words were spoken in order in recentTail
  if (prevExpected && recentTail.length >= 2) {
    for (let t = 0; t < recentTail.length - 1; t++) {
      if (
        similarity(prevExpected, recentTail[t]) >= 0.72 &&
        (similarity(lastExpected, recentTail[t + 1]) >= 0.72 ||
          similarity(lastExpected, `${recentTail[t]}${recentTail[t + 1]}`) >= 0.78)
      ) {
        return {
          beat: beatIndex,
          beatWordIndex: lastWordIdx,
          beatDone: true,
        };
      }
    }
  }

  // Check single/compound final word match when we are at least 40% into the beat (or beat is short)
  const nearEndEligible =
    expectedWords.length <= 4 ||
    fromWordIndex >= Math.max(1, Math.floor(lastWordIdx * 0.4)) ||
    spokenTokens.length >= Math.max(2, Math.floor(expectedWords.length * 0.55));

  if (nearEndEligible) {
    const tailCheck = spokenTokens.slice(-3);
    for (let t = 0; t < tailCheck.length; t++) {
      const tok = tailCheck[t];
      const joined = t > 0 ? `${tailCheck[t - 1]}${tok}` : tok;
      if (
        similarity(lastExpected, tok) >= 0.76 ||
        similarity(lastExpected, joined) >= 0.8
      ) {
        return {
          beat: beatIndex,
          beatWordIndex: lastWordIdx,
          beatDone: true,
        };
      }
    }
  }

  // 2. Evaluate n-gram alignment (window sizes 3, 2, and 1) across remaining words [lo..hi)
  let bestScore = 0;
  let bestIdx = -1;

  const maxWin = Math.min(3, spokenTokens.length);
  for (let win = maxWin; win >= 1; win--) {
    const tail = spokenTokens.slice(-win);
    const minScore = win === 1 ? 0.82 : win === 2 ? 0.7 : 0.64;

    for (let i = lo; i < hi; i++) {
      // For single-word matches, don't jump more than 4 words ahead at once to avoid false leaps on common words
      if (win === 1 && i > lo + 4) break;

      let hit = 0;
      for (let k = 0; k < tail.length; k++) {
        const ew = expectedWords[i - k];
        const sw = tail[tail.length - 1 - k];
        if (ew && sw && similarity(ew, sw) >= 0.72) {
          hit++;
        }
      }
      const score = hit / tail.length;
      if (score >= minScore && (score > bestScore || (score === bestScore && i > bestIdx))) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (bestIdx >= lo) break;
  }

  // 3. Also scan all recent spoken tokens sequentially to advance word-by-word when speech arrives in a batch
  let seqCursor = lo;
  for (const tok of spokenTokens) {
    for (let j = seqCursor; j < Math.min(hi, seqCursor + 3); j++) {
      if (similarity(expectedWords[j], tok) >= 0.76) {
        seqCursor = j;
        break;
      }
    }
  }
  if (seqCursor > bestIdx && seqCursor >= lo && similarity(expectedWords[seqCursor], spokenTokens[spokenTokens.length - 1] || "") >= 0.74) {
    bestIdx = seqCursor;
    bestScore = Math.max(bestScore, 0.8);
  }

  if (bestIdx < fromWordIndex || bestIdx < 0) return null;

  const beatDone = bestIdx >= lastWordIdx;
  return {
    beat: beatIndex,
    beatWordIndex: bestIdx,
    beatDone,
  };
}

