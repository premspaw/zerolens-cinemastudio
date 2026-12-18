// server/routes/edits/subrouters/editTableVideoUseSkills.js
// Native Node.js + FFmpeg port of browser-use/video-use production editing skills:
// 1. Phrase-level Packed Transcript (`pack_transcripts.py` -> 10x LLM token reduction)
// 2. Word-Boundary Snapping + 50ms Lead / 80ms Tail Cut Padding (Hard Rules 6 & 7)
// 3. Data-Driven Auto Color Grade via FFmpeg `signalstats` (±8% bounded eq) + Presets (`grade.py`)
// 4. HDR HLG/PQ Transfer Probe (`is_hdr_source`)
// 5. Non-Flashing 2-3 Word Safe-Zone SRT Builder (`chunk_words` + MarginV=90, Hard Rules 1 & 5)
// 6. On-Demand Cut-Boundary Filmstrip Extractor (`timeline_view.py`)
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { isProtectedAudioEvent } from './editTablePowerFeatures.js';

export const VIDEO_USE_GRADE_PRESETS = Object.freeze({
  none: '',
  subtle: 'eq=contrast=1.03:saturation=0.98',
  neutral_punch:
    "eq=contrast=1.06:brightness=0.0:saturation=1.0,curves=master='0/0 0.25/0.23 0.75/0.77 1/1'",
  warm_cinematic:
    "eq=contrast=1.12:brightness=-0.02:saturation=0.88," +
    'colorbalance=rs=0.02:gs=0.0:bs=-0.03:rm=0.04:gm=0.01:bm=-0.02:rh=0.08:gh=0.02:bh=-0.05,' +
    "curves=master='0/0 0.25/0.22 0.75/0.78 1/1'",
});

// TikTok / IG Reels / YouTube Shorts safe-zone baseline (~30% up from bottom edge on PlayResY=288)
export const VIDEO_USE_SUB_FORCE_STYLE =
  'FontName=Arial,FontSize=18,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,' +
  'BackColour=&H00000000,BorderStyle=1,Outline=2,Shadow=0,Alignment=2,MarginV=90';

const HDR_TRANSFERS = new Set(['smpte2084', 'arib-std-b67']);
const PUNCT_BREAK = new Set(['.', ',', '!', '?', ';', ':']);

/**
 * 1. Packs word-level timestamps into `takes_packed.md` phrase lines (`[002.52-005.36] Phrase...`),
 * breaking on silences >= 0.5s (`pack_transcripts.py`). Gives Gemini 4 Hydrogen word-exact reading
 * at ~1/10th the token cost of raw JSON across 5 minutes of footage.
 */
export function buildPackedTranscriptMarkdown(words = [], silenceThresholdSec = 0.5) {
  if (!Array.isArray(words) || words.length === 0) return '';
  const phrases = [];
  let current = [];
  let phraseStart = null;
  let prevEnd = null;

  const flush = () => {
    if (!current.length || phraseStart === null) return;
    const text = current
      .map((w) => String(w.word || w.text || '').trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s+([.,!?;:])/g, '$1');
    if (text) {
      const end = Number(current[current.length - 1].end ?? phraseStart);
      phrases.push({ start: phraseStart, end, text });
    }
    current = [];
    phraseStart = null;
  };

  for (const w of words) {
    const ws = Number(w?.start);
    const we = Number(w?.end ?? ws);
    if (!Number.isFinite(ws)) continue;
    if (prevEnd !== null && ws - prevEnd >= silenceThresholdSec) {
      flush();
    }
    if (phraseStart === null) phraseStart = ws;
    current.push({ ...w, start: ws, end: we });
    prevEnd = we;
  }
  flush();

  return phrases
    .map(
      (p) =>
        `[${p.start.toFixed(2).padStart(6, '0')}-${p.end.toFixed(2).padStart(6, '0')}] ${p.text}`
    )
    .join('\n');
}

/**
 * 2. Hard Rules 6 & 7 (`video-use`):
 * Never cut inside a word, and pad kept word edges (50ms lead-in before kept speech,
 * 80ms tail after kept speech) so ASR timestamp drift (50-100ms) never clips consonants.
 */
export function snapCutRangeToWordBoundaries(
  cutStart,
  cutEnd,
  words = [],
  { leadPadSec = 0.05, tailPadSec = 0.08, maxDuration = 300 } = {}
) {
  let s = Math.max(0, Number(cutStart) || 0);
  let e = Math.min(maxDuration, Math.max(s + 0.1, Number(cutEnd) || s + 1));
  if (!Array.isArray(words) || words.length === 0) {
    return { startSec: +s.toFixed(3), endSec: +e.toFixed(3) };
  }

  // Find last kept word ending at/before cutStart, and first kept word starting at/after cutEnd
  for (const w of words) {
    const ws = Number(w.start);
    const we = Number(w.end);
    if (!Number.isFinite(ws) || !Number.isFinite(we)) continue;
    // If cutStart lands inside a spoken word, push cutStart after that word (+ tailPad) or before it
    if (s > ws && s < we) {
      const closerToStart = s - ws < we - s;
      s = closerToStart ? Math.max(0, ws - leadPadSec) : Math.min(e - 0.08, we + tailPadSec);
    }
    // If cutEnd lands inside a spoken word, pull cutEnd before that word (- leadPad) or after it
    if (e > ws && e < we) {
      const closerToEnd = we - e < e - ws;
      e = closerToEnd ? Math.min(maxDuration, we + tailPadSec) : Math.max(s + 0.08, ws - leadPadSec);
    }
  }

  return {
    startSec: +Math.max(0, s).toFixed(3),
    endSec: +Math.max(s + 0.08, Math.min(maxDuration, e)).toFixed(3),
  };
}

const FILLER_WORD_RE = /^(u+h+m*|u+h+u+h+|u+m+|a+h+|e+r+m*|h+m+|m+h+m+|e+h+)$/i;

function normWord(raw) {
  return String(raw || '').toLowerCase().replace(/[^a-z0-9']/g, '');
}

function stemWord(raw) {
  const n = normWord(raw);
  if (n.length >= 5 && n.endsWith('ing')) return n.slice(0, -3);
  if (n.length >= 4 && n.endsWith('s') && !n.endsWith('ss')) return n.slice(0, -1);
  return n;
}

/**
 * 2b. ZeroLens Content-Aware + video-use Speech Editorial Cutter:
 * Detects filler words ("uh", "uhh", "um", "er", "hmm"), double/stuttered words ("sugar sugar",
 * "the the"), false-start retakes ("Thinks of plan..." -> "Think of a plant"), and dead-air
 * word gaps >= 0.45s while preserving 50ms lead / 80ms tail speech padding (Hard Rules 6 & 7).
 */
export function detectEditorialWordCuts(words = [], silences = [], totalDuration = 0) {
  const rawCuts = [];
  const cleanWords = (Array.isArray(words) ? words : [])
    .map((w) => ({
      word: String(w?.word || w?.text || '').trim(),
      start: Number(w?.start),
      end: Number(w?.end),
    }))
    .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end) && w.end >= w.start);

  const LEAD_PAD = 0.05; // 50ms lead-in before next kept word
  const TAIL_PAD = 0.08; // 80ms tail after previous kept word

  if (cleanWords.length > 0) {
    if (cleanWords[0].start >= 0.42) {
      rawCuts.push({ start: 0, end: Math.max(0.08, +(cleanWords[0].start - LEAD_PAD).toFixed(3)), type: 'silence', reason: 'Leading Pause' });
    }

    const consumed = new Set();

    for (let i = 0; i < cleanWords.length; i++) {
      if (consumed.has(i)) continue;
      const cur = cleanWords[i];
      const curNorm = normWord(cur.word);
      const next = cleanWords[i + 1];

      // Protect laughter / applause / sigh reactions (video-use Cut Craft rule)
      if (isProtectedAudioEvent(cur.word)) continue;

      // 2. Filler words ("uh", "uhh", "um", "umm", "ah", "er", "erm", "hmm")
      // Trim the full filler span cleanly right up to adjacent word boundaries so zero "uh" audio leaks.
      if (FILLER_WORD_RE.test(curNorm)) {
        const prevEnd = i > 0 ? cleanWords[i - 1].end : 0;
        const cutStart = i > 0 ? Math.max(prevEnd, cur.start - 0.02) : Math.max(0, cur.start - 0.02);
        const cutEnd = next ? Math.min(next.start, Math.max(cur.end, cur.start + 0.06) + 0.02) : cur.end + 0.03;
        if (cutEnd - cutStart >= 0.04) {
          rawCuts.push({ start: +cutStart.toFixed(3), end: +cutEnd.toFixed(3), type: 'filler', reason: `Filler "${cur.word}"` });
          consumed.add(i);
          continue;
        }
      }

      // 3. Double words / stutters ("two two", "house house", or "house uh house")
      const nextNorm = next ? normWord(next.word) : '';
      const afterNext = cleanWords[i + 2];
      const bridgedRepeat =
        next && afterNext && FILLER_WORD_RE.test(nextNorm) && curNorm && curNorm === normWord(afterNext.word) && afterNext.start - cur.end <= 2.8;
      if (bridgedRepeat || (next && curNorm && curNorm === nextNorm && next.start - cur.end <= 2.4)) {
        const targetNext = bridgedRepeat ? afterNext : next;
        const cutStart = Math.max(0, cur.start - 0.02);
        const cutEnd = Math.max(cur.end, targetNext.start - LEAD_PAD);
        if (cutEnd - cutStart >= 0.05) {
          rawCuts.push({ start: +cutStart.toFixed(3), end: +cutEnd.toFixed(3), type: 'double_word', reason: `Double Word "${cur.word.replace(/[.,!?]+$/, '')}"` });
          consumed.add(i);
          if (bridgedRepeat) consumed.add(i + 1);
          continue;
        }
      }

      // 4. False-start / phrase retake (2-word stem repeat within 2..6 words, or truncated "word..." restart)
      let matchedRetakeEndIdx = -1;
      const curStem = stemWord(cur.word);
      const nextStem = next ? stemWord(next.word) : '';

      if ((curStem.length >= 1 && nextStem.length >= 2) || (curStem.length >= 2 && nextStem.length >= 1)) {
        for (let j = i + 2; j <= Math.min(cleanWords.length - 2, i + 6); j++) {
          const midWord = cleanWords[j - 1]?.word || '';
          if (/[.?!]$/.test(midWord) || /^(and|but|so|because)$/i.test(normWord(midWord))) break;
          if (stemWord(cleanWords[j].word) === curStem && stemWord(cleanWords[j + 1].word) === nextStem) {
            matchedRetakeEndIdx = j;
            break;
          }
        }
      }
      // Also catch truncated word ending with "..." (e.g. "Thinks of plan..." -> "Think of a plant")
      if (matchedRetakeEndIdx === -1 && /\.\.\.$|-$/.test(cur.word) && next) {
        let clauseStartIdx = i;
        for (let b = i - 1; b >= Math.max(0, i - 3); b--) {
          if (/[.?!]$/.test(cleanWords[b].word)) break;
          if (cleanWords[b + 1].start - cleanWords[b].end >= 0.35) break;
          clauseStartIdx = b;
        }
        const phrase = cleanWords.slice(clauseStartIdx, i + 1).map((w) => w.word).join(' ');
        const cutStart = Math.max(0, cleanWords[clauseStartIdx].start - 0.02);
        const cutEnd = Math.max(cur.end, next.start - LEAD_PAD);
        if (cutEnd - cutStart >= 0.15) {
          rawCuts.push({
            start: +cutStart.toFixed(3),
            end: +cutEnd.toFixed(3),
            type: 'retake',
            reason: `Retake "${phrase.slice(0, 24)}"`,
          });
          for (let k = clauseStartIdx; k <= i; k++) consumed.add(k);
          continue;
        }
      }

      if (matchedRetakeEndIdx > i) {
        const phrase = cleanWords.slice(i, matchedRetakeEndIdx).map((w) => w.word).join(' ');
        const restartWord = cleanWords[matchedRetakeEndIdx];
        const cutStart = Math.max(0, cur.start - 0.02);
        const cutEnd = Math.max(cleanWords[matchedRetakeEndIdx - 1].end, restartWord.start - LEAD_PAD);
        if (cutEnd - cutStart >= 0.15) {
          rawCuts.push({
            start: +cutStart.toFixed(3),
            end: +cutEnd.toFixed(3),
            type: 'retake',
            reason: `Retake "${phrase.slice(0, 24)}"`,
          });
          for (let k = i; k < matchedRetakeEndIdx; k++) consumed.add(k);
          continue;
        }
      }

      // 5. Inter-word silence gaps >= 0.45s (padded by 80ms tail + 50ms lead)
      if (next) {
        const gap = next.start - cur.end;
        if (gap >= 0.45) {
          const cutStart = +(cur.end + TAIL_PAD).toFixed(3);
          const cutEnd = +(next.start - LEAD_PAD).toFixed(3);
          if (cutEnd - cutStart >= 0.22) {
            rawCuts.push({ start: cutStart, end: cutEnd, type: 'silence', reason: 'Dead Pause' });
          }
        }
      }
    }

    const lastW = cleanWords[cleanWords.length - 1];
    if (totalDuration > 0 && totalDuration - lastW.end >= 0.5) {
      rawCuts.push({ start: +(lastW.end + TAIL_PAD).toFixed(3), end: +totalDuration.toFixed(3), type: 'silence', reason: 'Trailing Pause' });
    }
    // 7. Cross-reference FFmpeg audio silences (catches dead pauses ASR stretched word ends across)
    for (const s of silences || []) {
      if (Number(s?.duration) >= 0.48) {
        const cs = +(Number(s.start) + 0.06).toFixed(3);
        const ce = +(Number(s.end) - 0.05).toFixed(3);
        if (ce - cs < 0.24) continue;
        const hitsSpeech = cleanWords.some((w) => w.end - 0.06 > cs && w.start + 0.06 < ce);
        if (!hitsSpeech) rawCuts.push({ start: cs, end: ce, type: 'silence', reason: 'Dead Pause' });
      }
    }
  } else {
    // Fallback to FFmpeg audio silences if no speech transcript was returned
    for (const s of silences || []) {
      if (s.duration >= 0.5) {
        rawCuts.push({
          start: +(s.start + 0.06).toFixed(3),
          end: +(s.end - 0.05).toFixed(3),
          type: 'silence',
          reason: 'Dead Pause',
        });
      }
    }
  }

  // Merge overlapping or adjacent (< 80ms apart) cuts cleanly (preserve fast >= 40ms filler/double-word cuts)
  const sorted = rawCuts
    .filter((c) => Number.isFinite(c.start) && Number.isFinite(c.end) && c.end - c.start >= (c.type === 'filler' || c.type === 'double_word' ? 0.04 : 0.08))
    .sort((a, b) => a.start - b.start);

  const merged = [];
  for (const cut of sorted) {
    const prev = merged[merged.length - 1];
    if (prev && cut.start <= prev.end + 0.08) {
      prev.end = Math.max(prev.end, cut.end);
      if (prev.type === 'silence' && cut.type !== 'silence') {
        prev.type = cut.type;
        prev.reason = cut.reason;
      }
    } else {
      merged.push({ ...cut });
    }
  }

  return merged;
}

/**
 * 3. Data-driven per-clip Auto Color Grade (`helpers/grade.py`):
 * Samples frames via FFmpeg `signalstats`, reads YAVG/YMIN/YMAX/SATAVG/YBITDEPTH,
 * and computes a subtle ±8% bounded `eq=contrast=...:gamma=...:saturation=...` correction.
 */
export async function analyzeAutoGradeFilter(videoPath, startSec = 0, durationSec = 12) {
  if (!videoPath || !fs.existsSync(videoPath)) {
    return { filter: VIDEO_USE_GRADE_PRESETS.subtle, stats: { yMean: 0.5, yRange: 0.72, satMean: 0.25 } };
  }
  const safeDur = Math.max(0.5, Math.min(30, Number(durationSec) || 10));
  const sampleFps = Math.max(0.5, Math.min(8 / safeDur, 4.0));
  const metaFile = path.join(
    os.tmpdir(),
    `vu-grade-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.txt`
  );
  const escapedMeta = metaFile.replace(/\\/g, '/').replace(/:/g, '\\:');

  return new Promise((resolve) => {
    const args = [
      '-hide_banner',
      '-nostats',
      '-y',
      '-ss', Math.max(0, Number(startSec) || 0).toFixed(3),
      '-i', videoPath,
      '-t', safeDur.toFixed(3),
      '-vf', `fps=${sampleFps.toFixed(2)},signalstats,metadata=print:file='${escapedMeta}'`,
      '-f', 'null',
      '-',
    ];
    const child = spawn('ffmpeg', args, { stdio: 'ignore' });
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      try { fs.unlinkSync(metaFile); } catch {}
      resolve({ filter: VIDEO_USE_GRADE_PRESETS.subtle, stats: { yMean: 0.5, yRange: 0.72, satMean: 0.25 } });
    }, 12000);

    child.on('error', () => {
      clearTimeout(timer);
      try { fs.unlinkSync(metaFile); } catch {}
      resolve({ filter: VIDEO_USE_GRADE_PRESETS.subtle, stats: { yMean: 0.5, yRange: 0.72, satMean: 0.25 } });
    });

    child.on('close', () => {
      clearTimeout(timer);
      try {
        if (!fs.existsSync(metaFile)) {
          return resolve({ filter: VIDEO_USE_GRADE_PRESETS.subtle, stats: { yMean: 0.5, yRange: 0.72, satMean: 0.25 } });
        }
        const raw = fs.readFileSync(metaFile, 'utf8');
        let bitDepth = 8;
        const yAvgs = [];
        const yMins = [];
        const yMaxs = [];
        const satAvgs = [];

        for (const line of raw.split(/\r?\n/)) {
          const idx = line.lastIndexOf('=');
          if (idx === -1) continue;
          const val = Number(line.slice(idx + 1).trim());
          if (!Number.isFinite(val)) continue;
          if (line.includes('YBITDEPTH')) bitDepth = Math.max(8, Math.round(val));
          else if (line.includes('YAVG')) yAvgs.push(val);
          else if (line.includes('YMIN')) yMins.push(val);
          else if (line.includes('YMAX')) yMaxs.push(val);
          else if (line.includes('SATAVG')) satAvgs.push(val);
        }

        if (!yAvgs.length) {
          return resolve({ filter: VIDEO_USE_GRADE_PRESETS.subtle, stats: { yMean: 0.5, yRange: 0.72, satMean: 0.25 } });
        }
        const maxVal = (1 << bitDepth) - 1;
        const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
        const yMean = avg(yAvgs) / maxVal;
        const yRange = yMaxs.length && yMins.length ? (avg(yMaxs) - avg(yMins)) / maxVal : 0.7;
        const satMean = satAvgs.length ? avg(satAvgs) / maxVal : 0.25;

        let contrast = 1.03;
        if (yRange < 0.65) {
          const t = Math.max(0, Math.min(1, (yRange - 0.5) / 0.15));
          contrast = 1.08 - 0.05 * t;
        }
        let gamma = 1.0;
        if (yMean < 0.42) {
          const t = Math.max(0, Math.min(1, (yMean - 0.3) / 0.12));
          gamma = 1.1 - 0.08 * t;
        } else if (yMean > 0.6) {
          gamma = 0.97;
        }
        let sat = 0.98;
        if (satMean < 0.18) sat = 1.04;
        else if (satMean > 0.38) sat = 0.96;

        contrast = Math.max(0.94, Math.min(1.08, contrast));
        gamma = Math.max(0.94, Math.min(1.1, gamma));
        sat = Math.max(0.94, Math.min(1.06, sat));

        const parts = [];
        if (Math.abs(contrast - 1.0) > 0.005) parts.push(`contrast=${contrast.toFixed(3)}`);
        if (Math.abs(gamma - 1.0) > 0.005) parts.push(`gamma=${gamma.toFixed(3)}`);
        if (Math.abs(sat - 1.0) > 0.005) parts.push(`saturation=${sat.toFixed(3)}`);

        resolve({
          filter: parts.length ? `eq=${parts.join(':')}` : '',
          stats: { yMean: +yMean.toFixed(3), yRange: +yRange.toFixed(3), satMean: +satMean.toFixed(3) },
        });
      } catch {
        resolve({ filter: VIDEO_USE_GRADE_PRESETS.subtle, stats: { yMean: 0.5, yRange: 0.72, satMean: 0.25 } });
      } finally {
        try { fs.unlinkSync(metaFile); } catch {}
      }
    });
  });
}

export async function resolveVideoUseGradeFilter(gradeKey, videoPath, durationSec = 12) {
  const key = String(gradeKey || 'none').trim();
  if (!key || key === 'none') return '';
  if (key === 'auto') {
    const res = await analyzeAutoGradeFilter(videoPath, 0, durationSec);
    return res.filter;
  }
  if (Object.prototype.hasOwnProperty.call(VIDEO_USE_GRADE_PRESETS, key)) {
    return VIDEO_USE_GRADE_PRESETS[key];
  }
  return '';
}

/**
 * 4. Detects iPhone HLG (`arib-std-b67`) or HDR10 PQ (`smpte2084`) transfer metadata.
 */
export function probeIsHdrSource(videoPath) {
  return new Promise((resolve) => {
    const child = spawn(
      'ffprobe',
      [
        '-v', 'error',
        '-select_streams', 'v:0',
        '-show_entries', 'stream=color_transfer',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        videoPath,
      ],
      { stdio: ['ignore', 'pipe', 'ignore'] }
    );
    let out = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve(false);
    }, 5000);
    child.stdout.on('data', (d) => { out += d.toString(); });
    child.on('error', () => { clearTimeout(timer); resolve(false); });
    child.on('close', () => {
      clearTimeout(timer);
      resolve(HDR_TRANSFERS.has(out.trim().toLowerCase()));
    });
  });
}

function formatSrtTimestamp(seconds) {
  const totalMs = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(totalMs / 3600000);
  const rem1 = totalMs % 3600000;
  const m = Math.floor(rem1 / 60000);
  const rem2 = rem1 % 60000;
  const s = Math.floor(rem2 / 1000);
  const ms = rem2 % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

/**
 * 5. `chunk_words` + `build_master_srt` from `video-use/helpers/render.py` (Hard Rule 5):
 * Groups edited-timeline words (`{ word, editStart, editEnd }`) into non-flashing 2-3 word cues
 * (>= 0.35s minimum duration, breaking on punctuation or >= 0.3s pause) in clean UPPERCASE.
 */
export function buildMasterSrtFromEditedWords(editedWords = []) {
  const clean = (editedWords || []).filter((w) => String(w?.word || '').trim());
  if (!clean.length) return '';

  const chunks = [];
  let current = [];
  for (let i = 0; i < clean.length; i++) {
    const w = clean[i];
    current.push(w);
    const txt = String(w.word).trim();
    const nxt = i + 1 < clean.length ? clean[i + 1] : null;
    const gap = nxt ? Number(nxt.editStart) - Number(w.editEnd) : 0;
    const dur = Number(w.editEnd) - Number(current[0].editStart);

    if (
      !nxt ||
      PUNCT_BREAK.has(txt[txt.length - 1]) ||
      gap >= 0.3 ||
      current.length >= 3 ||
      (current.length >= 2 && dur >= 0.35)
    ) {
      chunks.push(current);
      current = [];
    }
  }
  if (current.length) chunks.push(current);

  const lines = [];
  chunks.forEach((chunk, idx) => {
    const start = Math.max(0, Number(chunk[0].editStart) || 0);
    let end = Math.max(start + 0.35, Number(chunk[chunk.length - 1].editEnd) || start + 0.4);
    const text = chunk
      .map((w) => String(w.word).trim())
      .join(' ')
      .replace(/[,;:]+$/, '')
      .toUpperCase();
    lines.push(String(idx + 1));
    lines.push(`${formatSrtTimestamp(start)} --> ${formatSrtTimestamp(end)}`);
    lines.push(text);
    lines.push('');
  });
  return lines.join('\n');
}

/**
 * 6. On-Demand Cut-Boundary Filmstrip Drill-Down (`timeline_view.py`):
 * Extracts N evenly spaced JPEG frames as compact data URIs across `[startSec, endSec]`
 * so the user or Hydrogen self-eval can visually inspect any cut boundary or retake!
 */
export async function extractFilmstripDrilldown(videoPath, startSec = 0, endSec = 3, frameCount = 6) {
  if (!videoPath || !fs.existsSync(videoPath)) return [];
  const n = Math.max(2, Math.min(8, Number(frameCount) || 6));
  const s = Math.max(0, Number(startSec) || 0);
  const e = Math.max(s + 0.4, Number(endSec) || s + 3);
  const step = (e - s) / (n - 1);

  const extractOne = (t) =>
    new Promise((resolve) => {
      const child = spawn(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel', 'error',
          '-ss', t.toFixed(3),
          '-i', videoPath,
          '-frames:v', '1',
          '-vf', 'scale=220:-2',
          '-q:v', '5',
          '-f', 'image2pipe',
          '-vcodec', 'mjpeg',
          'pipe:1',
        ],
        { stdio: ['ignore', 'pipe', 'ignore'] }
      );
      const chunks = [];
      const timer = setTimeout(() => {
        try { child.kill('SIGKILL'); } catch {}
        resolve(null);
      }, 4500);
      child.stdout.on('data', (c) => chunks.push(c));
      child.on('error', () => { clearTimeout(timer); resolve(null); });
      child.on('close', (code) => {
        clearTimeout(timer);
        if (code !== 0 || !chunks.length) return resolve(null);
        resolve({
          timeSec: +t.toFixed(2),
          dataUri: `data:image/jpeg;base64,${Buffer.concat(chunks).toString('base64')}`,
        });
      });
    });

  const times = Array.from({ length: n }, (_, i) => s + i * step);
  const frames = await Promise.all(times.map(extractOne));
  return frames.filter(Boolean);
}
