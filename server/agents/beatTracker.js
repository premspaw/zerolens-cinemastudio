const tokens = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean);

function sim(a, b) {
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

/**
 * Monotonic fuzzy token matcher for live teleprompter beat tracking.
 * Handles chunked transcripts and Hinglish/Marathi spelling variance.
 */
export function createBeatTracker(beats = []) {
  const words = [];
  beats.forEach((b, bi) => {
    const line = b?.spokenLine || b?.text || '';
    tokens(line).forEach((w) => words.push({ w, bi }));
  });
  const beatStart = beats.map((_, bi) => words.findIndex((x) => x.bi === bi));
  const beatEnd = beats.map((_, bi) => words.map((x) => x.bi).lastIndexOf(bi));
  let cursor = 0;
  let tail = [];

  return {
    reset() {
      cursor = 0;
      tail = [];
    },
    setBeat(beatIdx) {
      if (Number.isInteger(beatIdx) && beatIdx >= 0 && beatIdx < beatStart.length) {
        const start = beatStart[beatIdx];
        if (start >= 0) {
          cursor = start;
          tail = [];
        }
      }
    },
    push(text) {
      if (!words.length) return null;
      const incoming = tokens(text);
      if (!incoming.length) return null;
      tail = tail.concat(incoming).slice(-10);

      let best = { score: 0, i: -1 };
      const lo = Math.max(0, cursor - 1);
      const hi = Math.min(words.length, cursor + 16);

      // Check 3-gram, 2-gram, and 1-gram matches
      const maxWin = Math.min(4, tail.length);
      for (let win = maxWin; win >= 1; win--) {
        const spoken = tail.slice(-win);
        const minScore = win === 1 ? 0.85 : 0.6;
        for (let i = lo; i < hi; i++) {
          if (win === 1 && i > cursor + 3) break;
          let hit = 0;
          for (let k = 0; k < spoken.length; k++) {
            const sw = words[i - k];
            if (sw && sim(sw.w, spoken[spoken.length - 1 - k]) >= 0.74) hit++;
          }
          const score = hit / spoken.length;
          if (score >= minScore && (score > best.score || (score === best.score && i > best.i))) {
            best = { score, i };
          }
        }
        if (best.i >= cursor) break;
      }

      if (best.i < cursor || best.i < 0) return null;
      cursor = best.i + 1;
      const beat = words[best.i].bi;
      return {
        wordIndex: cursor,
        beatWordIndex: Math.max(0, best.i - Math.max(0, beatStart[beat])),
        beat,
        beatDone: best.i >= beatEnd[beat],
        progress: cursor / words.length,
      };
    },
  };
}

