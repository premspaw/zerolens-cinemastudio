// Content-aware motion matcher: segments spoken words into natural clauses and matches
// each spoken beat to the right 3D/2D animation with clean, punchy titles derived from speech.

import type { AnimationTemplateId, EditedCaptionWord } from "./editTableTypes";

export interface MotionSuggestion {
  id: string;
  startSec: number;
  endSec: number;
  template: AnimationTemplateId;
  headline: string;
  metric: string;
  reason: string;
  quote: string;
}

const EDGE_STOP = new Set(
  "the a an and or but so to of in on at for with from by is are was were be been it its this that these those you your we our they their he she i me my as if then than there here have has had do does did not no yes can will just very really also about into out up down over what when where which who how why because like get got make made going basically actually literally uh uhh um ah".split(
    " "
  )
);

const TOPIC_STOP = new Set([
  ...EDGE_STOP,
  "more", "most", "some", "any", "all", "many", "much", "such", "other", "same",
  "into", "through", "during", "before", "after", "above", "below", "between",
  "thing", "things", "something", "anything", "everything", "process", "system",
  "first", "second", "third", "called", "known", "using", "used", "makes",
]);

const NUM_WORDS: Record<string, string> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5",
  six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  hundred: "100", thousand: "1K", million: "1M", billion: "1B",
  double: "2X", triple: "3X", half: "50%",
};

const GROWTH_RE = /^(grow|grew|growth|increase|increased|increases|rise|rose|boost|faster|double|triple|multiply|scale|expand|higher)$/i;
const COMPARE_RE = /^(versus|vs|instead|better|worse|compared|unlike|difference)$/i;
const LIST_RE = /^(first|second|third|step|steps|tips|ways|reasons|rules)$/i;
const PROCESS_RE = /^(convert|converts|turn|turns|transform|transforms|produce|produces|create|creates|generate|generates|absorb|absorbs|release|releases|cause|causes|leads|process|cycle)$/i;
const EMPH_RE = /^(secret|key|important|remember|never|always|mistake|mistakes|biggest|best|worst|truth|myth|warning|essential)$/i;

const cleanTok = (w: string) => w.replace(/[^a-zA-Z0-9%$.']/g, "").replace(/\.$/, "");

function trimEdgeStopwords(tokens: string[]): string[] {
  let s = 0;
  let e = tokens.length;
  while (s < e && EDGE_STOP.has(tokens[s].toLowerCase())) s++;
  while (e > s && EDGE_STOP.has(tokens[e - 1].toLowerCase())) e--;
  return tokens.slice(s, e);
}

function buildPunchyHeadline(words: EditedCaptionWord[], maxWords = 4): string {
  const raw = words.map((w) => cleanTok(w.word)).filter(Boolean);
  const trimmed = trimEdgeStopwords(raw);
  const pool = trimmed.length > 0 ? trimmed : raw;
  const nonStop = pool.filter((t) => !EDGE_STOP.has(t.toLowerCase()));
  const chosen = (nonStop.length >= 2 ? nonStop : pool).slice(0, maxWords);
  return chosen.join(" ").toUpperCase().slice(0, 30);
}

/**
 * Extracts a short spoken title around a target timestamp (used when user manually picks a template or asks in chat).
 */
export function buildSpokenHeadlineAt(
  words: EditedCaptionWord[],
  targetSec: number,
  fallback = "KEY HIGHLIGHT"
): { headline: string; metric: string } {
  if (!words || words.length === 0) return { headline: fallback, metric: "NOTE" };
  const near = words.filter((w) => w.editEnd >= targetSec - 0.8 && w.editStart <= targetSec + 3.2);
  const slice = near.length >= 2 ? near : words.slice(0, 6);
  const headline = buildPunchyHeadline(slice, 3) || fallback;
  const numTok = slice
    .map((w) => cleanTok(w.word))
    .find((t) => /\d/.test(t) || NUM_WORDS[t.toLowerCase()]);
  const metric = numTok
    ? (NUM_WORDS[numTok.toLowerCase()] || numTok).toUpperCase().slice(0, 8)
    : "KEY";
  return { headline, metric };
}

function splitIntoClauses(words: EditedCaptionWord[]): EditedCaptionWord[][] {
  const clauses: EditedCaptionWord[][] = [];
  let cur: EditedCaptionWord[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = cur[cur.length - 1];
    const gap = prev ? w.editStart - prev.editStart - (prev.editEnd - prev.editStart) : 0;
    const endedSentence = prev && /[.?!,]$/.test(prev.word.trim());
    if (cur.length > 0 && (gap >= 0.45 || (endedSentence && cur.length >= 4) || cur.length >= 10)) {
      clauses.push(cur);
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length > 0) clauses.push(cur);
  return clauses;
}

export function buildMotionSuggestions(words: EditedCaptionWord[], totalSec: number): MotionSuggestion[] {
  if (!words || words.length < 4) return [];

  const clauses = splitIntoClauses(words);
  const candidates: Array<MotionSuggestion & { score: number }> = [];

  // Track topic frequency across the whole clip for smart tagging
  const freq = new Map<string, number>();
  for (const w of words) {
    const k = cleanTok(w.word).toLowerCase();
    if (k.length < 4 || TOPIC_STOP.has(k) || /\d/.test(k)) continue;
    freq.set(k, (freq.get(k) || 0) + 1);
  }

  clauses.forEach((clause, idx) => {
    if (clause.length < 2) return;
    const toks = clause.map((w) => cleanTok(w.word)).filter(Boolean);
    const quote = toks.join(" ");
    const headline = buildPunchyHeadline(clause, 4);
    if (!headline || headline.length < 3) return;

    const startSec = +Math.max(0, clause[0].editStart - 0.1).toFixed(2);
    const rawEnd = clause[clause.length - 1].editEnd;
    const endSec = +Math.min(Math.max(totalSec, startSec + 1.2), Math.max(startSec + 2.8, rawEnd + 0.5)).toFixed(2);

    const numIdx = toks.findIndex((t) => /\d/.test(t) || (NUM_WORDS[t.toLowerCase()] && t.toLowerCase() !== "one"));
    const hasGrowth = toks.some((t) => GROWTH_RE.test(t));
    const hasCompare = toks.some((t) => COMPARE_RE.test(t));
    const hasList = toks.some((t) => LIST_RE.test(t));
    const hasProcess = toks.some((t) => PROCESS_RE.test(t));
    const hasEmph = toks.some((t) => EMPH_RE.test(t));

    let template: AnimationTemplateId = "callout_pill";
    let metric = "POINT";
    let reason = `Highlights "${quote.slice(0, 42)}"`;
    let score = 1;

    if (numIdx >= 0) {
      const numRaw = toks[numIdx];
      const nextTok = (toks[numIdx + 1] || "").toLowerCase();
      metric = (NUM_WORDS[numRaw.toLowerCase()] || numRaw).toUpperCase();
      if (nextTok === "percent" && !metric.includes("%")) metric += "%";
      metric = metric.slice(0, 8);
      template = hasGrowth || /x$/i.test(numRaw) ? "three_3d_bars" : "three_titanium_card";
      reason = `Matches the number "${metric}" you say here`;
      score = 5;
    } else if (hasList) {
      template = "checklist";
      metric = "STEPS";
      reason = `Matches step breakdown: "${quote.slice(0, 38)}"`;
      score = 4.5;
    } else if (hasCompare) {
      template = "comparison_split";
      metric = "VS";
      reason = `Shows a contrast for "${quote.slice(0, 38)}"`;
      score = 4.3;
    } else if (hasProcess) {
      template = "three_orbit_rings";
      metric = "FLOW";
      reason = `Illustrates the process: "${quote.slice(0, 38)}"`;
      score = 4.0;
    } else if (idx === 0) {
      // Opening hook / definition beat
      const topWord = toks.find((t) => (freq.get(t.toLowerCase()) || 0) >= 2) || toks.find((t) => !TOPIC_STOP.has(t.toLowerCase()) && t.length >= 4);
      template = "three_gold_badge";
      metric = "INTRO";
      reason = `Opening title for "${(topWord || headline).toLowerCase()}"`;
      score = 3.8;
    } else if (hasEmph) {
      template = "callout_pill";
      metric = "KEY";
      reason = `Emphasizes key point: "${quote.slice(0, 38)}"`;
      score = 3.6;
    } else {
      // Meaningful topic phrase in clause
      const topicHits = toks.filter((t) => (freq.get(t.toLowerCase()) || 0) >= 2).length;
      const contentWords = toks.filter((t) => !TOPIC_STOP.has(t.toLowerCase()) && t.length >= 4);
      if (contentWords.length === 0) return;
      template = topicHits > 0 ? "three_titanium_card" : "callout_pill";
      metric = contentWords[0].toUpperCase().slice(0, 8);
      reason = `Visualizes "${quote.slice(0, 42)}"`;
      score = 2 + Math.min(1.5, topicHits * 0.7 + contentWords.length * 0.25);
    }

    candidates.push({
      id: `sug-${idx + 1}`,
      startSec,
      endSec,
      template,
      headline,
      metric,
      reason,
      quote,
      score,
    });
  });

  // Pick top spaced suggestions (at least 3.0s apart) sorted chronologically
  const picked: typeof candidates = [];
  for (const c of [...candidates].sort((a, b) => b.score - a.score || a.startSec - b.startSec)) {
    if (picked.every((p) => Math.abs(p.startSec - c.startSec) >= 3.0)) {
      picked.push(c);
    }
    if (picked.length >= 5) break;
  }

  return picked
    .sort((a, b) => a.startSec - b.startSec)
    .map(({ score: _s, ...rest }, i) => ({ ...rest, id: `sug-${i + 1}` }));
}
