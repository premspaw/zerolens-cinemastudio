// server/pipeline-b/media/wordTranscriber.js — Real word-level ASR + clean-timeline caption remap
// Restores the Wonder-era contract: captions come from REAL audio words (Deepgram Nova-3 primary,
// OpenAI Whisper fallback), never from the LLM's guess. Argon decides WHAT to cut using these exact
// words; captions are then remapped through the kept EDL segments so every spoken word appears, in sync.
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { callGeminiModel } from '../../routes/edits/shared/llm.js';
import { extractJsonObject } from '../../routes/edits/shared/llmParsers.js';

function runFfmpeg(args, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} reject(new Error('ffmpeg timeout')); }, timeoutMs);
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stderr);
      else reject(new Error(`ffmpeg exited ${code}: ${stderr.slice(-300)}`));
    });
  });
}

/** Extracts a compact 16kHz mono mp3 (Whisper-friendly, well under the 25MB limit). */
export async function extractSpeechAudio(videoPath, outPath) {
  await runFfmpeg(['-y', '-hide_banner', '-loglevel', 'error', '-i', videoPath, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k', outPath]);
  return outPath;
}

async function transcribeWithDeepgram(buf, apiKey, onLog, contentType = 'audio/mpeg') {
  const model = process.env.DEEPGRAM_MODEL || 'nova-3';
  const qs = new URLSearchParams({
    model,
    smart_format: 'true',
    punctuate: 'true',
    filler_words: 'true',
    utterances: 'true',
  });
  if (process.env.DEEPGRAM_LANGUAGE) {
    qs.set('language', process.env.DEEPGRAM_LANGUAGE);
  } else if (/^nova-[23]/i.test(model)) {
    qs.set('language', 'multi');
  }
  onLog('ASR_STARTED', { provider: 'deepgram', model, bytes: buf.length, contentType });
  const res = await fetch(`https://api.deepgram.com/v1/listen?${qs.toString()}`, {
    method: 'POST',
    headers: { Authorization: `Token ${apiKey}`, 'Content-Type': contentType },
    body: buf,
    signal: AbortSignal.timeout(180000),
  });
  if (!res.ok) throw new Error(`Deepgram HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const maxDur = Number(json?.metadata?.duration) || Infinity;
  const alt = json?.results?.channels?.[0]?.alternatives?.[0] || {};
  const words = (Array.isArray(alt.words) ? alt.words : [])
    .map((w) => {
      const start = Math.max(0, +Number(w.start).toFixed(3));
      const rawEnd = Math.min(maxDur, +Number(w.end).toFixed(3));
      return {
        word: String(w.punctuated_word || w.word || '').trim(),
        start,
        end: rawEnd <= start ? +(Math.min(maxDur, start + 0.08)).toFixed(3) : rawEnd,
      };
    })
    .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end));
  const rawConf = (Array.isArray(alt.words) ? alt.words : []).map((w) => Number(w?.confidence)).filter((c) => Number.isFinite(c) && c > 0);
  const avgConfidence = rawConf.length > 0 ? rawConf.reduce((a, b) => a + b, 0) / rawConf.length : (Number(alt?.confidence) || 1);
  onLog('ASR_COMPLETED', { provider: 'deepgram', model, words: words.length, avgConfidence: +avgConfidence.toFixed(2) });
  return { words, text: alt.transcript || words.map((w) => w.word).join(' '), source: 'deepgram', avgConfidence, durationSec: Number.isFinite(maxDur) ? maxDur : 0 };
}

async function transcribeWithGeminiRegional(buf, onLog, contentType = 'audio/mpeg', durationSec = 30) {
  onLog('ASR_STARTED', { provider: 'gemini-regional', model: 'gemini-3.5-transcribe', bytes: buf.length, contentType });
  const res = await callGeminiModel({
    userPrompt: `Precision Indian & multilingual word-level speech-to-text transcriber. Accurately transcribe Kannada (ಕನ್ನಡ / Kanglish), Telugu (తెలుగు / Tenglish), Tamil (தமிழ் / Tanglish), Malayalam (മലയാളം), Hindi (हिन्दी / Hinglish), Marathi, Gujarati, Bengali, Punjabi, Urdu, or English with exact word timestamps (preserving fillers/retakes). Return ONLY valid JSON: { "text": "full spoken transcript", "words": [{ "word": "exact", "start": 0.4, "end": 0.7 }] }`,
    inlineMedia: [{ mimeType: contentType, data: buf.toString('base64') }],
    jsonMode: true,
    temperature: 0.1,
    maxOutputTokens: 8192,
    preferredModels: ['gemini-3.5-transcribe', 'gemini-4-hydrogen', 'gemini-4-carbon'],
    timeoutMs: 120000,
  });
  const parsed = extractJsonObject(res?.text || '');
  const text = String(parsed?.text || parsed?.transcript || '').trim();
  const words = (Array.isArray(parsed?.words) ? parsed.words : [])
    .map((w) => ({
      word: String(w?.word || w?.text || '').trim(),
      start: Math.max(0, +Number(w?.start).toFixed(3)),
      end: +Number(w?.end).toFixed(3),
    }))
    .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end))
    .map((w) => (w.end <= w.start ? { ...w, end: +(w.start + 0.08).toFixed(3) } : w));
  onLog('ASR_COMPLETED', { provider: 'gemini-regional', model: res?.modelUsed || 'gemini-3.5-transcribe', words: words.length });
  return { words, text: text || words.map((w) => w.word).join(' '), source: 'gemini-transcribe', durationSec };
}

async function transcribeWithWhisper(buf, apiKey, onLog, contentType = 'audio/mpeg') {
  const model = process.env.PIPELINE_B_ASR_MODEL || 'whisper-1';
  const ext = contentType === 'audio/wav' ? 'wav' : 'mp3';
  const form = new FormData();
  form.append('file', new Blob([buf], { type: contentType }), `speech.${ext}`);
  form.append('model', model);
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');
  form.append('timestamp_granularities[]', 'segment');
  // A prompt with disfluencies keeps Whisper from silently "cleaning" retakes/fillers.
  form.append('prompt', 'Umm, so, uh... I mean, like, the the video. Okay, let me, let me say that again.');

  onLog('ASR_STARTED', { provider: 'whisper', model, bytes: buf.length, contentType });
  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
    signal: AbortSignal.timeout(180000),
  });
  if (!res.ok) throw new Error(`Whisper HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  let rawWordList = Array.isArray(json.words) ? json.words : [];
  if (rawWordList.length === 0 && Array.isArray(json.segments) && json.segments.length > 0) {
    for (const seg of json.segments) {
      const segTokens = String(seg.text || '').trim().split(/\s+/).filter(Boolean);
      if (!segTokens.length) continue;
      const s0 = Number(seg.start) || 0;
      const s1 = Math.max(s0 + 0.15 * segTokens.length, Number(seg.end) || s0 + 0.3 * segTokens.length);
      const step = (s1 - s0) / segTokens.length;
      segTokens.forEach((tok, idx) => {
        rawWordList.push({ word: tok, start: +(s0 + idx * step).toFixed(3), end: +(s0 + (idx + 1) * step).toFixed(3) });
      });
    }
  }
  const words = rawWordList
    .map((w) => ({ word: String(w.word || '').trim(), start: +Number(w.start).toFixed(3), end: +Number(w.end).toFixed(3) }))
    .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end))
    .map((w) => (w.end <= w.start ? { ...w, end: +(w.start + 0.08).toFixed(3) } : w));
  attachPunctuation(words, json.text || '');
  onLog('ASR_COMPLETED', { provider: 'whisper', model, words: words.length });
  return { words, text: json.text || words.map((w) => w.word).join(' '), source: 'whisper' };
}

/**
 * Transcribes the RAW video with word-level timestamps.
 * Primary: Deepgram Nova-3 (`DEEPGRAM_API_KEY`). Fallback: OpenAI Whisper (`OPENAI_API_KEY`).
 * Uses preExtractedWavPath (16 kHz mono WAV from ingest) when available to avoid double FFmpeg decoding.
 */
export async function transcribeWords({ videoPath, preExtractedWavPath = null, runDir, onLog = () => {} }) {
  const deepgramKey = process.env.DEEPGRAM_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;
  if (!deepgramKey && !openAiKey) {
    onLog('ASR_UNCONFIGURED', { reason: 'DEEPGRAM_API_KEY and OPENAI_API_KEY missing' });
    return { words: [], text: '', source: 'none' };
  }
  const usePreExtractedWav = Boolean(
    preExtractedWavPath &&
    fs.existsSync(preExtractedWavPath) &&
    fs.statSync(preExtractedWavPath).size > 256 &&
    fs.statSync(preExtractedWavPath).size <= 24 * 1024 * 1024
  );
  const tempAudioPath = usePreExtractedWav ? null : path.join(runDir || path.dirname(videoPath), `asr_${Date.now()}.mp3`);
  const audioPath = usePreExtractedWav ? preExtractedWavPath : tempAudioPath;
  const contentType = usePreExtractedWav ? 'audio/wav' : 'audio/mpeg';
  try {
    if (!usePreExtractedWav) {
      await extractSpeechAudio(videoPath, audioPath);
    }
    const buf = fs.readFileSync(audioPath);

    let dgCandidate = null;
    if (deepgramKey) {
      try {
        const dg = await transcribeWithDeepgram(buf, deepgramKey, onLog, contentType);
        const dur = dg.durationSec || 0;
        const lastEnd = dg.words[dg.words.length - 1]?.end || 0;
        const lowConf = (dg.avgConfidence ?? 1) < 0.72;
        const sparse = dur >= 8 && (dg.words.length < Math.max(5, Math.floor(dur * 0.45)) || dur - lastEnd > Math.max(8.5, dur * 0.42));
        if (!lowConf && !sparse && dg.words.length > 0) return dg;
        onLog('ASR_REGIONAL_UPGRADE', { reason: lowConf ? `low-confidence (${dg.avgConfidence?.toFixed(2)})` : 'sparse-coverage', dgWords: dg.words.length });
        dgCandidate = dg;
      } catch (dgErr) {
        onLog('ASR_PRIMARY_FAILED', { provider: 'deepgram', error: dgErr.message });
        console.warn('[WORD-ASR] Deepgram primary failed:', dgErr.message);
      }
    }
    try {
      const gm = await transcribeWithGeminiRegional(buf, onLog, contentType, dgCandidate?.durationSec || 30);
      if (gm.words.length > 0) return gm;
    } catch (gmErr) {
      onLog('ASR_GEMINI_REGIONAL_FAILED', { error: gmErr.message });
    }
    if (openAiKey) {
      try {
        const wh = await transcribeWithWhisper(buf, openAiKey, onLog, contentType);
        if (wh.words.length > 0) return wh;
      } catch (whErr) {
        if (!dgCandidate) throw whErr;
      }
    }
    if (dgCandidate) return dgCandidate;
    throw new Error('No ASR provider returned word timestamps');
  } catch (err) {
    onLog('ASR_FAILED', { error: err.message });
    console.warn('[WORD-ASR] transcription failed:', err.message);
    return { words: [], text: '', source: 'failed' };
  } finally {
    if (tempAudioPath) {
      try { fs.unlinkSync(tempAudioPath); } catch {}
    }
  }
}

function attachPunctuation(words, fullText) {
  const tokens = String(fullText).split(/\s+/).filter(Boolean);
  const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
  let ti = 0;
  for (const w of words) {
    const target = norm(w.word);
    for (let k = ti; k < Math.min(tokens.length, ti + 4); k++) {
      if (norm(tokens[k]) === target) { w.word = tokens[k]; ti = k + 1; break; }
    }
  }
}

/** Compact numbered transcript for the Argon prompt: "[12.34-12.80] word". */
export function formatWordsForPrompt(words, maxWords = 1400) {
  return words.slice(0, maxWords).map((w) => `[${w.start.toFixed(2)}-${w.end.toFixed(2)}] ${w.word}`).join('\n');
}

/**
 * Snaps Argon's EDL to real word boundaries so no word is clipped mid-syllable,
 * then rebuilds a contiguous edit timeline.
 */
export function snapEdlToWords(edlSegments, words, rawDuration) {
  if (!Array.isArray(edlSegments) || !words.length) return edlSegments;
  // 65ms breathing pad around word boundaries so plosives (p/t/k/s) and trailing syllables are NEVER clipped
  const PAD = 0.065;
  const cuttable = edlSegments
    .filter((s) => s.layout !== 'APPENDED_FULL_ANIMATION' && s.rawEnd > s.rawStart)
    .sort((x, y) => x.rawStart - y.rawStart);
  const tail = edlSegments.filter((s) => s.layout === 'APPENDED_FULL_ANIMATION');
  const snapped = cuttable.map((s, idx) => {
    let a = s.rawStart;
    let b = s.rawEnd;
    // If a word straddles a cut boundary, always expand to include the full word (never chop mid-word!)
    for (const w of words) {
      if (w.start < a && w.end > a) a = (a - w.start) <= (w.end - w.start) * 0.65 ? w.start : w.end;
      if (w.start < b && w.end > b) b = (w.end - b) <= (w.end - w.start) * 0.65 ? w.end : w.start;
    }
    const prevOrigEnd = idx > 0 ? cuttable[idx - 1].rawEnd : 0;
    const nextOrigStart = idx < cuttable.length - 1 ? cuttable[idx + 1].rawStart : rawDuration;
    const gapBefore = idx > 0 ? Math.max(0, s.rawStart - prevOrigEnd) : PAD * 4;
    const gapAfter = idx < cuttable.length - 1 ? Math.max(0, nextOrigStart - s.rawEnd) : PAD * 4;
    const padLeft = gapBefore >= 0.08 ? Math.min(PAD, gapBefore * 0.42) : PAD;
    const padRight = gapAfter >= 0.08 ? Math.min(PAD, gapAfter * 0.42) : PAD;
    a = Math.max(0, a - padLeft);
    b = Math.min(rawDuration, b + padRight);
    return {
      ...s,
      rawStart: +a.toFixed(3),
      rawEnd: +b.toFixed(3),
      _hadGapBefore: gapBefore >= 0.08,
    };
  }).filter((s) => s.rawEnd - s.rawStart > 0.15).sort((x, y) => x.rawStart - y.rawStart);

  // Merge only unintended overlaps (preserve intentional cut gaps >= 80ms)
  const merged = [];
  for (const s of snapped) {
    const last = merged[merged.length - 1];
    if (last && s.rawStart <= last.rawEnd && !s._hadGapBefore) {
      last.rawEnd = Math.max(last.rawEnd, s.rawEnd);
    } else {
      if (last && s.rawStart < last.rawEnd) {
        const mid = +((last.rawEnd + s.rawStart) / 2).toFixed(3);
        last.rawEnd = Math.max(last.rawStart + 0.15, +(mid - 0.02).toFixed(3));
        s.rawStart = Math.min(s.rawEnd - 0.15, +(mid + 0.02).toFixed(3));
      }
      const { _hadGapBefore, ...cleanSeg } = s;
      merged.push(cleanSeg);
    }
  }
  let cursor = 0;
  for (const s of merged) {
    s.editStart = +cursor.toFixed(3);
    cursor += s.rawEnd - s.rawStart;
    s.editEnd = +cursor.toFixed(3);
  }
  const fin = tail.map((t) => {
    const len = Math.max(0, (t.editEnd || 0) - (t.editStart || 0)) || 5;
    const out = { ...t, rawStart: +cursor.toFixed(3), rawEnd: +cursor.toFixed(3), editStart: +cursor.toFixed(3), editEnd: +(cursor + len).toFixed(3) };
    cursor += len;
    return out;
  });
  return [...merged, ...fin];
}

/** Maps a raw time to the clean timeline; returns null if it falls inside a cut. */
function rawToEdit(t, segs) {
  for (const s of segs) {
    if (t >= s.rawStart - 1e-3 && t <= s.rawEnd + 1e-3) return s.editStart + (Math.min(Math.max(t, s.rawStart), s.rawEnd) - s.rawStart);
  }
  return null;
}

/**
 * Real words that survive the cut, re-timed onto the clean video timeline
 * using Frame-Exact Output Frame Indexing (eliminates the 0.3s-0.8s jump-cut drift).
 */
export function remapWordsToEdit(words, edlSegments, fps = 30) {
  const segs = (edlSegments || []).filter((s) => s.layout !== 'APPENDED_FULL_ANIMATION' && s.rawEnd > s.rawStart);
  const out = [];

  // 1. Calculate frame-exact segment boundaries to mirror FFmpeg's video frame quantization
  let accumulatedFrameIndex = 0;
  const frameExactSegs = segs.map((s) => {
    const rawStartFrame = Math.round(s.rawStart * fps);
    const rawEndFrame = Math.max(rawStartFrame + 1, Math.round(s.rawEnd * fps));
    const durationFrames = rawEndFrame - rawStartFrame;
    const editStartFrame = accumulatedFrameIndex;
    const editEndFrame = accumulatedFrameIndex + durationFrames;
    accumulatedFrameIndex = editEndFrame;

    return {
      ...s,
      rawStartFrame,
      rawEndFrame,
      durationFrames,
      editStartFrame,
      editEndFrame,
      exactEditStart: +(editStartFrame / fps).toFixed(3),
      exactEditEnd: +(editEndFrame / fps).toFixed(3),
    };
  });

  // 2. Project each surviving word into the exact output frame index
  for (const w of words) {
    const mid = (w.start + w.end) / 2;
    const seg = frameExactSegs.find((s) => mid >= s.rawStart && mid <= s.rawEnd);
    if (!seg) continue;

    const wStartFrame = Math.round(Math.max(w.start, seg.rawStart) * fps);
    const wEndFrame = Math.round(Math.min(w.end, seg.rawEnd) * fps);
    const frameOffset = Math.max(0, wStartFrame - seg.rawStartFrame);
    const frameSpan = Math.max(1, wEndFrame - wStartFrame);

    const remappedStartFrame = seg.editStartFrame + frameOffset;
    const remappedEndFrame = remappedStartFrame + frameSpan;

    const st = +(remappedStartFrame / fps).toFixed(3);
    const en = +(remappedEndFrame / fps).toFixed(3);

    out.push({
      word: w.word,
      start: st,
      end: +Math.max(st + 0.05, en).toFixed(3),
      frameIndex: remappedStartFrame,
      rawStart: w.start,
      rawEnd: w.end,
    });
  }
  return out;
}

/**
 * Groups edited words into short caption phrases (<=4 words, break on punctuation,
 * gaps or scene boundaries). Output matches the frontend TranscriptSegment type.
 */
export function buildCaptionSegments(editWords, maxWords = 4) {
  const segments = [];
  let cur = [];
  const flush = () => {
    if (!cur.length) return;
    segments.push({
      id: segments.length + 1,
      start: cur[0].start,
      end: cur[cur.length - 1].end,
      text: cur.map((w) => w.word).join(' '),
      words: cur.map((w) => ({ word: w.word, start: w.start, end: w.end })),
    });
    cur = [];
  };
  for (const w of editWords) {
    const prev = cur[cur.length - 1];
    if (prev && (w.start - prev.end > 0.45 || cur.length >= maxWords)) flush();
    cur.push(w);
    if (/[.!?,;:]$/.test(w.word) && cur.length >= 2) flush();
  }
  flush();
  return segments;
}

const PURE_FILLER_RE = /^(?:um+|uh+|uhm+|ah+|er+|erm+|hmm+|mhm+)$/i;
const YAPPING_ZOOM_CYCLE = [1.0, 1.15, 1.04, 1.18, 1.0, 1.13];

function cleanLex(word) {
  return String(word?.word || '').trim().toLowerCase().replace(/[^a-z0-9']/g, '');
}

/** Filters isolated vocal fillers and immediate false-start word/bigram repeats. */
function filterFillerAndStutterWords(words = []) {
  const dropIdx = new Set();
  for (let i = 0; i < words.length; i++) {
    const cur = cleanLex(words[i]);
    if (!cur) { dropIdx.add(i); continue; }
    if (PURE_FILLER_RE.test(cur)) {
      const prevGap = i > 0 ? words[i].start - words[i - 1].end : 1;
      const nextGap = i < words.length - 1 ? words[i + 1].start - words[i].end : 1;
      if (prevGap >= 0.05 || nextGap >= 0.05) dropIdx.add(i);
    }
    // Immediate 1-word stumble repeat ("I I think", "we we", "the the")
    if (i < words.length - 1 && cur === cleanLex(words[i + 1]) && words[i + 1].start - words[i].end <= 0.65) {
      dropIdx.add(i);
    }
    // Immediate 2-word false-start repeat ("in the in the", "you can you can")
    if (
      i + 3 < words.length &&
      cur === cleanLex(words[i + 2]) &&
      cleanLex(words[i + 1]) === cleanLex(words[i + 3]) &&
      words[i + 2].start - words[i + 1].end <= 0.75
    ) {
      dropIdx.add(i);
      dropIdx.add(i + 1);
    }
  }
  return words.filter((_, idx) => !dropIdx.has(idx));
}

/**
 * Deterministic retake detector: groups words into pause/punctuation-bounded utterances
 * and flags adjacent or near-adjacent utterances with high lexical overlap (Jaccard >= 0.45
 * or identical 3-word opening prefix) so the AI director receives explicit retake candidates.
 */
export function detectRetakeCandidates(words = []) {
  if (!Array.isArray(words) || words.length < 6) return [];
  const utterances = [];
  let cur = [];
  const flush = () => {
    if (!cur.length) return;
    const tokens = cur.map((w) => cleanLex(w)).filter(Boolean);
    if (tokens.length >= 2) {
      utterances.push({
        start: cur[0].start,
        end: cur[cur.length - 1].end,
        text: cur.map((w) => w.word).join(' '),
        tokens,
      });
    }
    cur = [];
  };
  for (const w of words) {
    const prev = cur[cur.length - 1];
    if (prev && (w.start - prev.end >= 0.35 || /[.!?]$/.test(prev.word))) {
      flush();
    }
    cur.push(w);
  }
  flush();

  const candidates = [];
  for (let i = 0; i < utterances.length; i++) {
    const a = utterances[i];
    const setA = new Set(a.tokens);
    for (let j = i + 1; j <= Math.min(utterances.length - 1, i + 2); j++) {
      const b = utterances[j];
      const setB = new Set(b.tokens);
      let overlap = 0;
      for (const tok of setA) if (setB.has(tok)) overlap += 1;
      const union = setA.size + setB.size - overlap;
      const jaccard = union > 0 ? overlap / union : 0;
      const prefixMatch =
        a.tokens.length >= 3 &&
        b.tokens.length >= 3 &&
        a.tokens[0] === b.tokens[0] &&
        a.tokens[1] === b.tokens[1] &&
        a.tokens[2] === b.tokens[2];
      if (jaccard >= 0.45 || prefixMatch) {
        candidates.push({
          earlierStart: +a.start.toFixed(2),
          earlierEnd: +a.end.toFixed(2),
          earlierText: a.text.slice(0, 120),
          retakeStart: +b.start.toFixed(2),
          retakeEnd: +b.end.toFixed(2),
          retakeText: b.text.slice(0, 120),
          similarity: +jaccard.toFixed(2),
        });
        break;
      }
    }
  }
  return candidates;
}

/**
 * Validates final EDL segments: guarantees non-overlapping monotonic cuts and caps
 * accidental over-deletion so at least 35% of real spoken words survive (unless user gave a tiny script).
 */
export function validateEdlConstraints(edlSegments = [], words = [], rawDuration = 30, { hasExplicitScript = false } = {}) {
  if (!Array.isArray(edlSegments) || !edlSegments.length) return edlSegments;
  const safeDur = Math.max(0.5, Number(rawDuration) || 30);
  const cuttable = edlSegments
    .filter((s) => s.layout !== 'APPENDED_FULL_ANIMATION' && s.rawEnd > s.rawStart)
    .sort((a, b) => a.rawStart - b.rawStart);
  const tail = edlSegments.filter((s) => s.layout === 'APPENDED_FULL_ANIMATION');

  // Remove overlaps and enforce monotonic bounds
  const nonOverlapping = [];
  for (const seg of cuttable) {
    const prev = nonOverlapping[nonOverlapping.length - 1];
    const start = Math.max(0, prev ? Math.max(seg.rawStart, prev.rawEnd) : seg.rawStart);
    const end = Math.min(safeDur, seg.rawEnd);
    if (end - start < 0.14) continue;
    nonOverlapping.push({ ...seg, rawStart: +start.toFixed(3), rawEnd: +end.toFixed(3) });
  }

  // Speech-removal safety cap: if >65% of spoken words would be deleted without an explicit short script,
  // rebuild conservatively from real words so the speaker isn't gutted.
  let baseSegments = nonOverlapping;
  if (!hasExplicitScript && Array.isArray(words) && words.length >= 10) {
    const keptWords = words.filter((w) => {
      const mid = (w.start + w.end) / 2;
      return nonOverlapping.some((s) => mid >= s.rawStart && mid <= s.rawEnd);
    });
    if (keptWords.length < Math.ceil(words.length * 0.35)) {
      const safeWordEdl = buildWordDrivenCutEdl(words, safeDur, YAPPING_ZOOM_CYCLE, 'normal');
      if (safeWordEdl.length > 0) {
        baseSegments = safeWordEdl;
      }
    }
  }

  // Recompute contiguous editStart/editEnd + bind stable overlay eventIds
  let cursor = 0;
  const finalized = baseSegments.map((seg, idx) => {
    const dur = Math.max(0.14, seg.rawEnd - seg.rawStart);
    const editStart = +cursor.toFixed(3);
    const editEnd = +(cursor + dur).toFixed(3);
    cursor = editEnd;
    return {
      ...seg,
      idx,
      eventId: seg.eventId || `ov-${idx + 1}`,
      editStart,
      editEnd,
    };
  });
  // Never append zero-source silent APPENDED_FULL_ANIMATION tails (`rawStart === rawEnd`)!
  // Every full-screen animation MUST play over real spoken audio (`rawEnd > rawStart`) so the
  // creator's voice never cuts out when an animation runs!
  return finalized;
}

/**
 * Splits Argon EDL segments internally where ASR detects real pauses >= pace threshold,
 * isolated fillers, or immediate false-start repeats. Keeps ~120–180ms natural breathing
 * cadence around cuts (pad = 0.06–0.09s per side) so speech rhythm survives.
 */
export function tightenEdlInternalPausesAndFillers(edlSegments = [], words = [], rawDuration = 30, cuttingPace = 'normal') {
  if (!Array.isArray(edlSegments) || !edlSegments.length || !Array.isArray(words) || !words.length) return edlSegments;
  const safeDur = Math.max(0.5, Number(rawDuration) || 30);
  // Fast pace cuts micro-dead-air >= 0.19s cleanly; Normal >= 0.42s; Slow >= 0.70s
  const gapLimit = cuttingPace === 'fast' ? 0.19 : cuttingPace === 'slow' ? 0.70 : 0.42;
  // Preserve natural consonant & vowel release tails so words NEVER sound clipped mid-flow
  const pad = cuttingPace === 'fast' ? 0.06 : cuttingPace === 'slow' ? 0.11 : 0.085;
  const cuttable = edlSegments.filter((s) => s.layout !== 'APPENDED_FULL_ANIMATION' && s.rawEnd > s.rawStart);
  const out = [];

  for (const seg of cuttable) {
    const inside = filterFillerAndStutterWords(
      words.filter((w) => ((w.start + w.end) / 2) >= seg.rawStart && ((w.start + w.end) / 2) <= seg.rawEnd)
    );
    if (!inside.length) continue;
    const chunks = [];
    let cur = [];
    for (const w of inside) {
      const prev = cur[cur.length - 1];
      if (prev && w.start - prev.end >= gapLimit) {
        chunks.push(cur);
        cur = [];
      }
      cur.push(w);
    }
    if (cur.length) chunks.push(cur);

    chunks.forEach((grp, idx) => {
      const a = Math.max(0, +(grp[0].start - pad).toFixed(3));
      const b = Math.min(safeDur, +(grp[grp.length - 1].end + pad).toFixed(3));
      if (b - a < 0.16) return;
      out.push({
        ...seg,
        idx: out.length,
        rawStart: a,
        rawEnd: b,
        zoom: idx === 0 ? seg.zoom : (YAPPING_ZOOM_CYCLE[out.length % YAPPING_ZOOM_CYCLE.length] || seg.zoom || 1.0),
      });
    });
  }
  return out.length ? out : edlSegments;
}

/**
 * Builds crisp jump-cut & Yapping zoom EDL segments directly from real Whisper words
 * when Argon falls back or returns no cuts, removing silences & hesitant fillers.
 */
export function buildWordDrivenCutEdl(words = [], rawDuration = 30, zoomLevels = YAPPING_ZOOM_CYCLE, cuttingPace = 'normal') {
  const safeDur = Math.max(0.5, Number(rawDuration) || 30);
  const paceCfg = cuttingPace === 'fast'
    ? { gapThreshold: 0.19, pad: 0.06, sentMin: 1.15, maxSpan: 2.35 }
    : cuttingPace === 'slow'
      ? { gapThreshold: 0.72, pad: 0.11, sentMin: 2.4, maxSpan: 6.5 }
      : { gapThreshold: 0.42, pad: 0.085, sentMin: 1.8, maxSpan: 4.4 };

  const kept = filterFillerAndStutterWords(words);

  if (kept.length === 0) return [];

  const groups = [];
  let cur = [];
  for (let i = 0; i < kept.length; i++) {
    const w = kept[i];
    const prev = cur[cur.length - 1];
    const gap = prev ? w.start - prev.end : 0;
    const span = prev ? w.end - cur[0].start : 0;
    const endsSentence = prev && /[.!?]$/.test(prev.word);
    if (cur.length > 0 && (gap >= paceCfg.gapThreshold || (endsSentence && span >= paceCfg.sentMin) || (span >= paceCfg.maxSpan - 0.6 && gap >= 0.12) || span >= paceCfg.maxSpan)) {
      groups.push(cur);
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length > 0) groups.push(cur);

  let cursor = 0;
  return groups.map((grp, idx) => {
    const rawStart = Math.max(0, +(grp[0].start - paceCfg.pad).toFixed(3));
    const rawEnd = Math.min(safeDur, +(grp[grp.length - 1].end + paceCfg.pad).toFixed(3));
    const segDur = Math.max(0.2, +(rawEnd - rawStart).toFixed(3));
    const editStart = +cursor.toFixed(3);
    const editEnd = +(cursor + segDur).toFixed(3);
    cursor = editEnd;
    return {
      idx,
      rawStart,
      rawEnd,
      editStart,
      editEnd,
      layout: idx === 0 ? 'jump_cut_only' : idx % 2 === 1 ? 'negative_space_overlay' : 'jump_cut_only',
      zoom: zoomLevels[idx % zoomLevels.length] || 1.0,
    };
  });
}

