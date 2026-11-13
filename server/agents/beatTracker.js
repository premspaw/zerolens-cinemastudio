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
    push(text) {
      if (!words.length) return null;
      tail = tail.concat(tokens(text)).slice(-8);
      const spoken = tail.slice(-5);
      if (spoken.length < 2) return null;

      let best = { score: 0, i: -1 };
      const lo = Math.max(0, cursor - 2);
      const hi = Math.min(words.length, cursor + 14);
      for (let i = lo; i < hi; i++) {
        let hit = 0;
        for (let k = 0; k < spoken.length; k++) {
          const sw = words[i - k];
          if (sw && sim(sw.w, spoken[spoken.length - 1 - k]) >= 0.75) hit++;
        }
        const score = hit / spoken.length;
        if (score > best.score) best = { score, i };
      }

      if (best.score < 0.6 || best.i + 1 <= cursor) return null;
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

