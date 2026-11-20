export interface TeleprompterPhraseInput {
  text?: string;
  words?: string;
  cue?: string;
  pitch?: string;
  pauseMs?: number;
  emphasisWords?: string[];
}

export interface TeleprompterWord {
  word: string;
  wordIdx: number;
  emphasized: boolean;
}

export interface TeleprompterPhrase {
  words: TeleprompterWord[];
  bracketCue: string | null;
  pitchNote?: string | null;
  pauseMs?: number;
}

export interface FormatTeleprompterInput {
  spokenLine: string;
  beatIndex?: number;
  deliveryCue?: string;
  activeInstruction?: string;
  activeDelivery?: string;
  activeFraming?: string;
  teleprompterPhrases?: TeleprompterPhraseInput[];
}

const TERMINAL_PUNCT = /[.!?…]["')\]}]*$/;
const CLAUSE_BREAK_PUNCT = /[;—–:]["')\]}]*$/;
const COMMA_PUNCT = /,["')\]}]*$/;
const TRAILING_DANGLING = new Set(["the", "a", "an", "to", "on", "in", "at", "of", "and", "for", "with", "or"]);
const CLAUSE_PIVOTS = new Set([
  "but",
  "so",
  "because",
  "instead",
  "when",
  "while",
  "then",
  "which",
  "without",
  "until",
  "unless",
  "though",
]);
const CONJUNCTION_PIVOTS = new Set(["and", "or", "that", "to", "for", "with"]);
const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "to", "of", "in", "on", "at", "by", "for", "with", "from", "as",
  "it", "its", "this", "that", "these", "those", "i", "you", "we", "they",
  "he", "she", "do", "does", "did", "have", "has", "had", "can", "will",
  "just", "so", "and", "or", "but", "not", "no", "if", "when", "how",
]);

function normalizeToken(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function summarizeDirective(raw?: string, maxWords = 6): string {
  if (!raw) return "";
  const firstClause = raw
    .replace(/[\[\]]/g, "")
    .split(/[,;—–.]/)[0]
    .replace(/\s+/g, " ")
    .trim();
  if (!firstClause) return "";
  const allWords = firstClause.split(/\s+/);
  if (allWords.length > maxWords) return "";
  while (allWords.length > 2 && TRAILING_DANGLING.has(normalizeToken(allWords[allWords.length - 1]))) {
    allWords.pop();
  }
  return allWords.join(" ");
}

function mergeShortTokenChunks(chunks: string[][], minWords = 4): string[][] {
  if (chunks.length <= 1) return chunks;
  const out = chunks.map((c) => [...c]);

  while (out.length > 1) {
    // Always absorb short trailing fragments into the preceding line first
    if (out[out.length - 1].length < minWords) {
      const tail = out.pop()!;
      out[out.length - 1].push(...tail);
      continue;
    }
    const shortIdx = out.findIndex((c) => c.length < minWords);
    if (shortIdx === -1) break;
    if (shortIdx === 0) {
      const head = out.shift()!;
      out[0] = [...head, ...out[0]];
    } else if (shortIdx === out.length - 1 || out[shortIdx - 1].length <= out[shortIdx + 1].length) {
      const [removed] = out.splice(shortIdx, 1);
      out[shortIdx - 1].push(...removed);
    } else {
      const [removed] = out.splice(shortIdx, 1);
      out[shortIdx] = [...removed, ...out[shortIdx]];
    }
  }

  return out;
}

function splitDeterministicChunks(rawWords: string[]): string[][] {
  if (!rawWords.length) return [];

  const chunks: string[][] = [];
  let current: string[] = [];

  for (let i = 0; i < rawWords.length; i++) {
    const word = rawWords[i];
    const remaining = rawWords.length - i - 1;
    const isLast = i === rawWords.length - 1;
    current.push(word);

    if (isLast) continue;

    const nextClean = normalizeToken(rawWords[i + 1] || "");
    const endsSentence = TERMINAL_PUNCT.test(word) && current.length >= 4 && remaining >= 4;
    const endsClauseMark =
      (CLAUSE_BREAK_PUNCT.test(word) || COMMA_PUNCT.test(word)) &&
      current.length >= 7 &&
      remaining >= 5;
    const hitsPivotBoundary =
      current.length >= 9 &&
      remaining >= 5 &&
      !TRAILING_DANGLING.has(normalizeToken(word)) &&
      (CLAUSE_PIVOTS.has(nextClean) || CONJUNCTION_PIVOTS.has(nextClean));
    const hitsMaxCap =
      current.length >= 13 &&
      remaining >= 5 &&
      !TRAILING_DANGLING.has(normalizeToken(word));

    if (endsSentence || endsClauseMark || hitsPivotBoundary || hitsMaxCap) {
      chunks.push(current);
      current = [];
    }
  }

  if (current.length) {
    chunks.push(current);
  }

  return mergeShortTokenChunks(chunks, 4);
}

function pickEmphasisIndices(chunk: string[], customEmphasis?: string[]): Set<number> {
  const result = new Set<number>();
  if (customEmphasis?.length) {
    const targets = new Set(customEmphasis.map(normalizeToken).filter(Boolean));
    chunk.forEach((w, idx) => {
      if (targets.has(normalizeToken(w))) result.add(idx);
    });
    if (result.size > 0) return result;
  }

  // Deterministic high-signal word selection (max 1-2 per phrase)
  let bestIdx = -1;
  let bestScore = -1;
  chunk.forEach((w, idx) => {
    const clean = normalizeToken(w);
    if (!clean || STOPWORDS.has(clean)) return;
    let score = clean.length;
    if (/\d/.test(w)) score += 6;
    if (TERMINAL_PUNCT.test(w)) score += 3;
    if (idx === chunk.length - 1) score += 2;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });
  if (bestIdx >= 0 && bestScore >= 5) {
    result.add(bestIdx);
  }
  return result;
}

function inferBracketCue(
  chunk: string[],
  phraseIndex: number,
  totalPhrases: number,
  input: FormatTeleprompterInput,
): { bracketCue: string | null; pauseMs?: number } {
  const joined = chunk.join(" ");
  const lastWord = chunk[chunk.length - 1] || "";
  const hasQuestion = /\?$/.test(lastWord);
  const hasExclaim = /!$/.test(lastWord);
  const hasStop = TERMINAL_PUNCT.test(lastWord);
  const hasCommaOrDash = /[,;—–-]$/.test(lastWord) || chunk.some((w) => /[—–]$/.test(w));
  const hasNumber = /\d|%|\$/.test(joined);

  const rawDir = input.activeDelivery || input.deliveryCue || input.activeInstruction || "";
  const conciseDir = summarizeDirective(rawDir, 6);

  if (phraseIndex === 0) {
    if (hasQuestion) return { bracketCue: "pitch up · curious hook", pauseMs: 300 };
    if (hasExclaim || input.beatIndex === 0) {
      return {
        bracketCue: conciseDir ? `${conciseDir}` : "eye lock · punchy start",
        pauseMs: hasStop ? 350 : undefined,
      };
    }
    if (conciseDir) return { bracketCue: conciseDir, pauseMs: hasStop ? 350 : undefined };
  }

  if (hasQuestion) {
    return { bracketCue: "pitch up at end · 0.4s pause", pauseMs: 400 };
  }
  if (hasNumber) {
    return { bracketCue: "slower · crisp numbers", pauseMs: hasStop ? 350 : undefined };
  }
  if (hasCommaOrDash && phraseIndex < totalPhrases - 1) {
    return { bracketCue: "slight breath · lean in", pauseMs: 250 };
  }
  if (phraseIndex === totalPhrases - 1) {
    if (hasExclaim) return { bracketCue: "firm landing · 0.4s pause", pauseMs: 400 };
    const framingHint = summarizeDirective(input.activeFraming, 4);
    if (framingHint && totalPhrases > 1) {
      return { bracketCue: `${framingHint} · land`, pauseMs: 350 };
    }
    if (hasStop) return { bracketCue: "drop pitch · 0.4s breath", pauseMs: 400 };
    return { bracketCue: "steady pace · hold lens" };
  }
  if (hasStop) {
    return { bracketCue: "0.3s pause · shift tone", pauseMs: 300 };
  }
  return { bracketCue: phraseIndex % 2 === 1 ? "steady · lean in slightly" : "natural flow · stay crisp" };
}

function tryAlignAiPhrases(
  rawWords: string[],
  aiPhrases?: TeleprompterPhraseInput[],
): TeleprompterPhrase[] | null {
  if (!Array.isArray(aiPhrases) || aiPhrases.length === 0) return null;

  const expectedCount = rawWords.length;
  const built: TeleprompterPhrase[] = [];
  let cursor = 0;

  for (const item of aiPhrases) {
    const phraseRaw = String(item.words ?? item.text ?? "").trim();
    if (!phraseRaw) continue;
    const phraseTokens = phraseRaw.split(/\s+/).filter(Boolean);
    if (!phraseTokens.length) continue;

    // Verify exact normalized token alignment so activeWordIndex never drifts!
    const wordsOut: TeleprompterWord[] = [];
    const emphasisTargets = new Set((item.emphasisWords || []).map(normalizeToken).filter(Boolean));

    for (const pt of phraseTokens) {
      if (cursor >= expectedCount) return null;
      if (normalizeToken(pt) !== normalizeToken(rawWords[cursor])) {
        return null;
      }
      const exactWord = rawWords[cursor];
      wordsOut.push({
        word: exactWord,
        wordIdx: cursor,
        emphasized: emphasisTargets.has(normalizeToken(exactWord)),
      });
      cursor++;
    }

    const parts = [
      summarizeDirective(item.pitch, 3),
      summarizeDirective(item.cue, 4),
      item.pauseMs && item.pauseMs >= 200 ? `${(item.pauseMs / 1000).toFixed(1)}s pause` : "",
    ].filter(Boolean);

    built.push({
      words: wordsOut,
      bracketCue: parts.length ? parts.join(" · ") : null,
      pitchNote: item.pitch || null,
      pauseMs: item.pauseMs,
    });
  }

  if (cursor !== expectedCount) return null;

  // Never allow 1-3 word trailing/orphan phrases in AI-supplied chunks
  while (built.length > 1) {
    if (built[built.length - 1].words.length < 4) {
      const tail = built.pop()!;
      const prev = built[built.length - 1];
      built[built.length - 1] = {
        words: [...prev.words, ...tail.words],
        bracketCue: prev.bracketCue || tail.bracketCue,
        pitchNote: prev.pitchNote || tail.pitchNote || null,
        pauseMs: tail.pauseMs ?? prev.pauseMs,
      };
      continue;
    }
    const shortIdx = built.findIndex((p) => p.words.length < 4);
    if (shortIdx === -1) break;
    if (shortIdx === 0) {
      const head = built.shift()!;
      const next = built[0];
      built[0] = {
        words: [...head.words, ...next.words],
        bracketCue: head.bracketCue || next.bracketCue,
        pitchNote: head.pitchNote || next.pitchNote || null,
        pauseMs: next.pauseMs ?? head.pauseMs,
      };
    } else if (
      shortIdx === built.length - 1 ||
      built[shortIdx - 1].words.length <= built[shortIdx + 1].words.length
    ) {
      const [removed] = built.splice(shortIdx, 1);
      const prev = built[shortIdx - 1];
      built[shortIdx - 1] = {
        words: [...prev.words, ...removed.words],
        bracketCue: prev.bracketCue || removed.bracketCue,
        pitchNote: prev.pitchNote || removed.pitchNote || null,
        pauseMs: removed.pauseMs ?? prev.pauseMs,
      };
    } else {
      const [removed] = built.splice(shortIdx, 1);
      const next = built[shortIdx];
      built[shortIdx] = {
        words: [...removed.words, ...next.words],
        bracketCue: removed.bracketCue || next.bracketCue,
        pitchNote: removed.pitchNote || next.pitchNote || null,
        pauseMs: next.pauseMs ?? removed.pauseMs,
      };
    }
  }

  return built;
}

/**
 * Formats a beat's spokenLine into breathable 3-6 word teleprompter lines with
 * small contextual [bracket] delivery/pitch cues directly below each phrase.
 * Guarantees 1:1 sequential wordIdx parity (0 .. rawWords.length - 1) so live
 * transcript tracking never shifts or breaks.
 */
export function formatBeatForTeleprompter(input: FormatTeleprompterInput): TeleprompterPhrase[] {
  const rawWords = String(input.spokenLine || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!rawWords.length) return [];

  const aligned = tryAlignAiPhrases(rawWords, input.teleprompterPhrases);
  if (aligned) return aligned;

  const chunks = splitDeterministicChunks(rawWords);
  let cursor = 0;
  let lastCue: string | null = null;

  return chunks.map((chunk, phraseIdx) => {
    const emphasisSet = pickEmphasisIndices(chunk);
    const words: TeleprompterWord[] = chunk.map((word, localIdx) => ({
      word,
      wordIdx: cursor++,
      emphasized: emphasisSet.has(localIdx),
    }));
    let { bracketCue, pauseMs } = inferBracketCue(chunk, phraseIdx, chunks.length, input);
    if (bracketCue && bracketCue === lastCue) {
      bracketCue = phraseIdx % 2 === 1 ? "keep eye lock · crisp pace" : "steady cadence · stay relaxed";
    }
    lastCue = bracketCue;
    return {
      words,
      bracketCue,
      pauseMs,
    };
  });
}
