// server/pipeline-b/media/wordTranscriber.js — Real word-level ASR + clean-timeline caption remap
// Restores the Wonder-era contract: captions come from REAL audio words (Whisper), never
// from the LLM's guess. Argon decides WHAT to cut using these exact words; captions are then
// remapped through the kept EDL segments so every spoken word appears, in sync.
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';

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

/**
 * Transcribes the RAW video with OpenAI Whisper word timestamps.
 * Returns { words: [{word,start,end}], text, source }.
 */
export async function transcribeWords({ videoPath, runDir, onLog = () => {} }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    onLog('ASR_UNCONFIGURED', { reason: 'OPENAI_API_KEY missing' });
    return { words: [], text: '', source: 'none' };
  }
  const audioPath = path.join(runDir || path.dirname(videoPath), `asr_${Date.now()}.mp3`);
  try {
    await extractSpeechAudio(videoPath, audioPath);
    const buf = fs.readFileSync(audioPath);
    const form = new FormData();
    form.append('file', new Blob([buf], { type: 'audio/mpeg' }), 'speech.mp3');
    form.append('model', process.env.PIPELINE_B_ASR_MODEL || 'whisper-1');
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'word');
    form.append('timestamp_granularities[]', 'segment');
    // A prompt with disfluencies keeps Whisper from silently "cleaning" retakes/fillers,
    // so Argon can actually see (and cut) them.
    form.append('prompt', 'Umm, so, uh... I mean, like, the the video. Okay, let me, let me say that again.');

    onLog('ASR_STARTED', { model: 'whisper-1', bytes: buf.length });
    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(180000),
    });
    if (!res.ok) throw new Error(`Whisper HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const json = await res.json();
    const words = (json.words || [])
      .map((w) => ({ word: String(w.word || '').trim(), start: +Number(w.start).toFixed(3), end: +Number(w.end).toFixed(3) }))
      .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end))
      .map((w) => (w.end <= w.start ? { ...w, end: +(w.start + 0.08).toFixed(3) } : w));
    // Restore punctuation from the segment text onto words (Whisper words are bare).
    attachPunctuation(words, json.text || '');
    onLog('ASR_COMPLETED', { words: words.length });
    return { words, text: json.text || words.map((w) => w.word).join(' '), source: 'whisper' };
  } catch (err) {
    onLog('ASR_FAILED', { error: err.message });
    console.warn('[WORD-ASR] transcription failed:', err.message);
    return { words: [], text: '', source: 'failed' };
  } finally {
    try { fs.unlinkSync(audioPath); } catch {}
  }
}

function attachPunctuation(words, fullText) {
  const tokens = String(fullText).split(/\s+/).filter(Boolean);
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9']/g, '');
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
  const PAD = 0.06;
  const cuttable = edlSegments.filter((s) => s.layout !== 'APPENDED_FULL_ANIMATION' && s.rawEnd > s.rawStart);
  const tail = edlSegments.filter((s) => s.layout === 'APPENDED_FULL_ANIMATION');
  const snapped = cuttable.map((s) => {
    let a = s.rawStart;
    let b = s.rawEnd;
    // If a word straddles the boundary, include it whole when mostly inside, else exclude it.
    for (const w of words) {
      if (w.start < a && w.end > a) a = (a - w.start) < (w.end - a) * 1.5 ? w.start : w.end;
      if (w.start < b && w.end > b) b = (w.end - b) < (b - w.start) * 1.5 ? w.end : w.start;
    }
    a = Math.max(0, a - PAD);
    b = Math.min(rawDuration, b + PAD);
    return { ...s, rawStart: +a.toFixed(3), rawEnd: +b.toFixed(3) };
  }).filter((s) => s.rawEnd - s.rawStart > 0.15).sort((x, y) => x.rawStart - y.rawStart);

  // Merge overlaps created by padding.
  const merged = [];
  for (const s of snapped) {
    const last = merged[merged.length - 1];
    if (last && s.rawStart <= last.rawEnd + 0.02) last.rawEnd = Math.max(last.rawEnd, s.rawEnd);
    else merged.push({ ...s });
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

