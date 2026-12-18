// ZeroLens Pipeline C — Input Classifier, Pause-Aware Audio Segmenter,
// Code Validator (with Verbatim Script Diff & 4-Ref Budget), and Deterministic Clip Prompt Compiler.

import crypto from 'node:crypto';
import { OMNI_12_REALITY_PHYSICS_LOCK_LINE } from './cineDirectorSkill.js';

export const MAX_CLIP_DURATION_SEC = 15;
export const MAX_REFS_PER_CLIP = 4;
export const KNOWN_PIPELINE_C_TEMPLATES = Object.freeze(['zack3d', 'collageBroll', 'microDrama', 'productAd']);
export const DEFAULT_VERBATIM_WER_THRESHOLD = 0.10;
export const MAX_VERBATIM_CLIP_RETRIES = 2;

export const COLLAGE_SEMANTIC_COLOR_FIELDS = Object.freeze([
  { id: 'urgency', colorName: 'Burnt Orange', hex: '#D9532F', accents: ['#F5EBD6', '#1E7A7A'], match: /time|burn|manual|labor|urgent|urgency|rush|friction|overwhelm|bottleneck|stress|delay|slow|waste|grind|chaos|panic/i },
  { id: 'friction_red', colorName: 'Editorial Red', hex: '#C83E2B', accents: ['#F5EBD6', '#E0A82E'], match: /danger|stop|broken|error|fail|crash|bleed|loss|costly|risk|alarm|trap/i },
  { id: 'tools', colorName: 'Mustard Yellow', hex: '#E0A82E', accents: ['#F5EBD6', '#C83E2B'], match: /tool|warning|leak|repeat|repetition|mechanical|busywork|copy|paste|loop|gear|clutter|noise/i },
  { id: 'clarity', colorName: 'Deep Forest Green', hex: '#1F4E3D', accents: ['#F5EBD6', '#E0A82E'], match: /cognition|taste|reset|clarity|clear|calm|insight|think|focus|mind|fresh|solve|grow|peace/i },
  { id: 'standards', colorName: 'Deep Purple', hex: '#3B265E', accents: ['#F5EBD6', '#E0A82E'], match: /standard|rule|memory|architecture|distill|structure|principle|law|system|craft|foundation|blueprint/i },
  { id: 'execution', colorName: 'Teal Blue-Green', hex: '#1E7A7A', accents: ['#F5EBD6', '#D9532F'], match: /judgment|collaborat|automat|execut|flow|ship|build|agent|orchestrat|align|sync|together|launch/i },
]);

export function resolveCollageSemanticColorField(text = '', fallbackIndex = 0) {
  const source = String(text || '');
  const explicitHex = source.match(/#(D9532F|C83E2B|E0A82E|1F4E3D|3B265E|1E7A7A)\b/i)?.[0]?.toUpperCase();
  if (explicitHex) {
    const byHex = COLLAGE_SEMANTIC_COLOR_FIELDS.find((item) => item.hex === explicitHex);
    if (byHex) return byHex;
  }
  const matched = COLLAGE_SEMANTIC_COLOR_FIELDS.find((item) => item.match.test(source));
  if (matched) return matched;
  return COLLAGE_SEMANTIC_COLOR_FIELDS[Math.abs(Number(fallbackIndex) || 0) % COLLAGE_SEMANTIC_COLOR_FIELDS.length];
}

/**
 * Normalizes a Pipeline C templateId.
 * Returns null when no preset template is selected (null, undefined, '', 'none', 'null', 'custom').
 * Logs a warning if an unknown non-empty templateId is passed so frontend/backend enum drift is visible.
 */
export function normalizePipelineCTemplateId(templateId, { warnOnUnknown = true } = {}) {
  if (templateId === null || templateId === undefined) return null;
  const raw = String(templateId).trim();
  if (!raw || /^(none|null|custom|no[-_ ]?template)$/i.test(raw)) return null;
  if (!KNOWN_PIPELINE_C_TEMPLATES.includes(raw)) {
    if (warnOnUnknown) {
      console.warn(`[PIPELINE-C] Unknown templateId "${raw}" detected (possible frontend/backend enum drift). Known templates: ${KNOWN_PIPELINE_C_TEMPLATES.join(', ')}`);
    }
    return raw;
  }
  return raw;
}

/**
 * Deterministic per-clip idempotency key for R2 checkpointing and per-clip resume.
 */
export function buildClipIdempotencyKey(projectId = 'story', clipIndex = 1, compiledPrompt = '') {
  const safeProj = String(projectId || 'story').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const hash = crypto.createHash('sha256').update(String(compiledPrompt || '')).digest('hex').slice(0, 12);
  return `${safeProj}:clip${Number(clipIndex) || 1}:${hash}`;
}

/**
 * Word Error Rate (Levenshtein edit distance over normalized word tokens)
 * used for post-generation verbatim speech verification via Deepgram Nova-3.
 */
export function computeWordErrorRate(expectedText = '', actualText = '', { threshold = DEFAULT_VERBATIM_WER_THRESHOLD } = {}) {
  const expected = normalizeWordTokens(extractSpokenScriptText(expectedText) || expectedText);
  const actual = normalizeWordTokens(actualText);
  if (expected.length === 0) {
    return { wer: 0, edits: 0, expectedCount: 0, actualCount: actual.length, threshold, passed: true };
  }
  const m = expected.length;
  const n = actual.length;
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = expected[i - 1] === actual[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  const edits = prev[n];
  const wer = +(edits / m).toFixed(4);
  return {
    wer,
    edits,
    expectedCount: m,
    actualCount: n,
    threshold,
    passed: wer <= threshold,
  };
}

const SAFETY_REWRITE_RULES = [
  [/\b(?:blood|bloody|bleeding|gore|gory)\b/gi, 'intense dramatic shadow and crimson mood lighting'],
  [/\b(?:stab|stabbing|stabbed|slash|slashing|murder|murdered|kill|killing|killed|suicide|self[- ]harm)\b/gi, 'tense dramatic confrontation'],
  [/\b(?:gun|guns|pistol|rifle|shotgun|shoot|shooting|bullet|bullets|weapon|weapons|knife|knives|blade)\b/gi, 'threatening silhouette prop'],
  [/\b(?:naked|nude|nudity|explicit|erotic|sexual)\b/gi, 'tasteful cinematic silhouette'],
  [/\b(?:dead body|corpse|choking|strangle|torture|abuse|assault)\b/gi, 'overwhelming emotional crisis'],
  [/\b(?:terrorist|bomb|explosion|explode|exploding)\b/gi, 'sudden blinding flash of light and shockwave'],
];

/**
 * Pre-flight safety lint: rewrites common provider safety trigger words toward
 * emotion-only cinematic phrasing before sending prompts to Omni Flash 1.2.
 */
export function lintPromptForSafety(rawPrompt = '') {
  let prompt = String(rawPrompt || '');
  const rewrites = [];
  for (const [pattern, replacement] of SAFETY_REWRITE_RULES) {
    const matches = prompt.match(pattern);
    if (matches && matches.length) {
      rewrites.push({ matched: [...new Set(matches.map((m) => m.toLowerCase()))], replacement });
      prompt = prompt.replace(pattern, replacement);
    }
  }
  return { prompt, rewrites, modified: rewrites.length > 0 };
}

/**
 * Splits a total duration into balanced provider-sized clips (e.g. 31s -> 16/15 at a 30s cap)
 * and shifts clip boundaries onto userTimestampCues boundaries whenever a cue would otherwise
 * span across a clip boundary.
 */
export function buildBalancedClipSchedule(durationSec = 15, { userTimestampCues = [], beatDurations = [], maxClipSec = MAX_CLIP_DURATION_SEC, minClipSec = 3 } = {}) {
  const total = Math.max(minClipSec, Math.min(60, Math.round(Number(durationSec) || 15)));
  const clipCount = Math.max(1, Math.ceil(total / maxClipSec));

  // Start with evenly balanced clip lengths (e.g., 31s -> [11, 10, 10])
  const baseLen = Math.floor(total / clipCount);
  const rem = total % clipCount;
  const clipLengths = Array.from({ length: clipCount }, (_, i) => baseLen + (i < rem ? 1 : 0));

  // Convert to cumulative boundaries [b1, b2, ...]
  const boundaries = [];
  let acc = 0;
  for (let i = 0; i < clipLengths.length - 1; i += 1) {
    acc += clipLengths[i];
    boundaries.push(acc);
  }

  // If userTimestampCues are present, avoid splitting inside a cue; snap boundary to cue start or end if legal
  const cues = Array.isArray(userTimestampCues) ? userTimestampCues : [];
  if (cues.length > 0 && boundaries.length > 0) {
    for (let i = 0; i < boundaries.length; i += 1) {
      const b = boundaries[i];
      const prevBound = i === 0 ? 0 : boundaries[i - 1];
      const nextBound = i === boundaries.length - 1 ? total : boundaries[i + 1];
      const spanningCue = cues.find((c) => c.startSec < b - 0.05 && c.endSec > b + 0.05);
      if (spanningCue) {
        const candidates = [Math.round(spanningCue.startSec), Math.round(spanningCue.endSec)]
          .filter((cand) => cand - prevBound >= minClipSec && cand - prevBound <= maxClipSec && nextBound - cand >= minClipSec && nextBound - cand <= maxClipSec);
        if (candidates.length) {
          candidates.sort((a, bCand) => Math.abs(a - b) - Math.abs(bCand - b));
          boundaries[i] = candidates[0];
        }
      }
    }
  }

  const clips = [];
  let prev = 0;
  for (let i = 0; i <= boundaries.length; i += 1) {
    const end = i < boundaries.length ? boundaries[i] : total;
    clips.push({ clipIndex: i + 1, startSec: prev, durationSec: +(end - prev).toFixed(3) });
    prev = end;
  }

  // Map baseline beats cleanly inside clip boundaries (never crossing a clip boundary)
  const beats = [];
  let runningBeatId = 1;
  const useProvidedBeats = Array.isArray(beatDurations) && beatDurations.length > 0
    && Math.abs(beatDurations.reduce((s, d) => s + Number(d || 0), 0) - total) <= 0.1;

  if (useProvidedBeats && cues.length === 0) {
    let globalStart = 0;
    for (let idx = 0; idx < beatDurations.length; idx += 1) {
      const dur = Number(beatDurations[idx]);
      const globalEnd = globalStart + dur;
      let cursor = globalStart;
      while (cursor < globalEnd - 0.001) {
        const clip = clips.find((c) => cursor >= c.startSec - 0.001 && cursor < c.startSec + c.durationSec - 0.001) || clips[clips.length - 1];
        const end = Math.min(globalEnd, clip.startSec + clip.durationSec);
        beats.push({
          beatId: runningBeatId++,
          clipIndex: clip.clipIndex,
          globalStartSec: +cursor.toFixed(3),
          globalEndSec: +end.toFixed(3),
          startSec: +(cursor - clip.startSec).toFixed(3),
          endSec: +(end - clip.startSec).toFixed(3),
        });
        cursor = end;
      }
      globalStart = globalEnd;
    }
  } else {
    for (const clip of clips) {
      const count = Math.max(1, Math.ceil(clip.durationSec / 4));
      const bBase = Math.floor(clip.durationSec / count);
      const bRem = Math.round(clip.durationSec) - bBase * count;
      let localStart = 0;
      for (let j = 0; j < count; j += 1) {
        const dur = j === count - 1 ? +(clip.durationSec - localStart).toFixed(3) : bBase + (j < bRem ? 1 : 0);
        beats.push({
          beatId: runningBeatId++,
          clipIndex: clip.clipIndex,
          globalStartSec: +(clip.startSec + localStart).toFixed(3),
          globalEndSec: +(clip.startSec + localStart + dur).toFixed(3),
          startSec: +localStart.toFixed(3),
          endSec: +(localStart + dur).toFixed(3),
        });
        localStart += dur;
      }
    }
  }

  return { clips, beats, totalDuration: total };
}

/**
 * Parses explicit user-supplied timestamp cues from a prompt or script, e.g.:
 *   "0-3s: Wide shot of neon rain"
 *   "[0:03 - 0:08] Close up on character"
 *   "8s-15s Hero reveal"
 * If no explicit timestamps are present, returns { hasExplicitTimestamps: false, cues: [], maxEndSec: 0 }.
 */
export function parseUserTimestampsFromText(rawText = '', maxDurationSec = 60) {
  const text = String(rawText || '');
  if (!text.trim()) return { hasExplicitTimestamps: false, cues: [], maxEndSec: 0 };

  const toSeconds = (minStr, secStr) => {
    const mins = minStr ? Number(minStr) : 0;
    const secs = Number(secStr);
    if (!Number.isFinite(mins) || !Number.isFinite(secs)) return NaN;
    return +(mins * 60 + secs).toFixed(2);
  };

  // Match patterns like "0-3s", "0:00-0:04", "[3s - 7s]", "0.0s to 3.5s", "00:05–00:10"
  const rangeRegex = /(?:\[\s*)?(?:(\d{1,2}):)?(\d{1,2}(?:\.\d+)?)\s*(?:s|sec|secs|seconds?)?\s*(?:-|–|—|to)\s*(?:(\d{1,2}):)?(\d{1,2}(?:\.\d+)?)\s*(?:s|sec|secs|seconds?)?(?:\s*\])?/gi;
  const cues = [];
  const lines = text.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    rangeRegex.lastIndex = 0;
    let match;
    while ((match = rangeRegex.exec(trimmed)) !== null) {
      const hasTimeUnitOrColon = Boolean(match[1] || match[3] || /(?:s|sec|secs|seconds?)/i.test(match[0]) || trimmed.startsWith('['));
      if (!hasTimeUnitOrColon) continue;
      const startSec = toSeconds(match[1], match[2]);
      const endSec = toSeconds(match[3], match[4]);
      if (!Number.isFinite(startSec) || !Number.isFinite(endSec) || endSec <= startSec || startSec < 0 || endSec > maxDurationSec + 0.5) {
        continue;
      }
      const after = trimmed.slice(match.index + match[0].length).replace(/^[\s:–—-]+/, '').trim();
      const before = trimmed.slice(0, match.index).replace(/[\s:–—-]+$/, '').trim();
      cues.push({
        startSec,
        endSec,
        durationSec: +(endSec - startSec).toFixed(2),
        rawLabel: match[0].trim(),
        description: (after || before || '').slice(0, 400),
      });
    }
  }

  cues.sort((a, b) => a.startSec - b.startSec || a.endSec - b.endSec);
  const maxEndSec = cues.length ? Math.max(...cues.map((c) => c.endSec)) : 0;
  return {
    hasExplicitTimestamps: cues.length > 0,
    cues,
    maxEndSec,
  };
}

export const STYLE_BIBLE_FIELDS = Object.freeze([
  'look',
  'lensRange',
  'cameraLanguage',
  'lighting',
  'colorGrade',
  'paletteHex',
  'textureGrain',
  'productionDesignRules',
  'forbiddenLooks',
]);

// Language-aware natural speaking rates (words/sec or chars/sec for CJK)
const LANGUAGE_PACE_TABLE = [
  { match: /^(zh|ja|ko|chinese|mandarin|cantonese|japanese|korean)/i, unit: 'chars', ratePerSec: 4.2, wpm: 252, label: 'CJK (~4.2 chars/sec)' },
  { match: /^(es|fr|it|pt|spanish|french|italian|portuguese)/i, unit: 'words', ratePerSec: 2.65, wpm: 159, label: 'Romance (~2.65 words/sec)' },
  { match: /^(hi|te|ta|kn|ml|mr|bn|gu|pa|hinglish|hindi|telugu|tamil|kannada|malayalam|marathi|bengali|gujarati|punjabi)/i, unit: 'words', ratePerSec: 2.1, wpm: 126, label: 'Indic (~2.1 words/sec)' },
  { match: /^(de|nl|ru|ar|tr|german|dutch|russian|arabic|turkish)/i, unit: 'words', ratePerSec: 2.15, wpm: 129, label: 'Inflected (~2.15 words/sec)' },
  { match: /^(en|english)/i, unit: 'words', ratePerSec: 2.4, wpm: 144, label: 'English (~2.4 words/sec)' },
];

export function getLanguageSpeakingPace(language = 'en') {
  const raw = String(language || 'en').trim();
  const entry = LANGUAGE_PACE_TABLE.find((item) => item.match.test(raw)) || LANGUAGE_PACE_TABLE[LANGUAGE_PACE_TABLE.length - 1];
  return {
    language: raw || 'en',
    unit: entry.unit,
    ratePerSec: entry.ratePerSec,
    wpm: entry.wpm,
    label: entry.label,
  };
}

/**
 * Extracts only spoken words from a raw script/screenplay (stripping scene headings,
 * bracketed stage directions, standalone character cue headers, and speaker prefixes).
 */
export function extractSpokenScriptText(rawScript = '') {
  const lines = String(rawScript || '').split(/\r?\n/);
  const spokenLines = [];
  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) continue;
    if (/^(?:INT\.|EXT\.|INT\/EXT\.|EST\.|CUT TO:|FADE IN:|FADE OUT\.|TITLE:|SCENE\s+\d+|BEAT\s+\d+|CLIP\s+\d+)/i.test(line)) continue;
    if (/^\[.*\]$/.test(line) || /^\(.*\)$/.test(line)) continue;
    if (/^[A-Z][A-Z0-9 ._'()-]{0,32}$/.test(line) && line.split(/\s+/).length <= 3) continue;
    line = line
      .replace(/^[^:\n]{1,40}:\s+/, '')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\[[^\]]*\]/g, ' ')
      .trim();
    if (line) spokenLines.push(line);
  }
  return spokenLines.join(' ').replace(/\s+/g, ' ').trim();
}

export function normalizeWordTokens(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function estimateLanguageSpeakingDuration(rawText = '', language = 'en') {
  const pace = getLanguageSpeakingPace(language);
  const spoken = extractSpokenScriptText(rawText) || String(rawText || '').trim();
  const tokens = normalizeWordTokens(spoken);
  const wordCount = tokens.length;
  const charCount = spoken.replace(/\s+/g, '').length;
  const sentences = (spoken.match(/[.!?।؟]+/g) || []).length;
  const baseSpeechSec = pace.unit === 'chars'
    ? charCount / pace.ratePerSec
    : wordCount / pace.ratePerSec;
  const pauseOverheadSec = Math.min(6, sentences * 0.28);
  const tailHoldSec = wordCount > 0 ? 1.2 : 0;
  const estimatedSec = +(baseSpeechSec + pauseOverheadSec + tailHoldSec).toFixed(2);
  return {
    wordCount,
    charCount,
    estimatedSec,
    pace,
  };
}

/**
 * Classifies Pipeline C inputs into the 3 orthogonal axes:
 *   - contentSource: 'brief' | 'script' | 'audio'
 *   - styleSource:   'none' | 'preset' | 'text' | 'reference_images'
 *   - audio:         { role: 'voice' | 'music' | 'none', url, durationSec, segments, transcript }
 */
/**
 * Evaluates the legal-combination matrix over the 3 orthogonal axes:
 *   contentSource ('brief' | 'script' | 'audio') ×
 *   styleSource   ('none' | 'preset' | 'text' | 'reference_images') ×
 *   audio.role    ('none' | 'voice' | 'music')
 *
 * Returns { valid, resolution: 'valid' | 'coerced' | 'rejected', coercions[], reason, ...classified }.
 */
export function resolvePipelineCInputMatrix({
  input = '',
  inputType = 'topic_or_brief',
  contentSource: explicitContentSource,
  styleSource: explicitStyleSource,
  styleText = '',
  templateId = null,
  voiceMode: explicitVoiceMode,
  userOverrides = {},
  references = [],
  audio = null,
  voiceReferenceUrl = null,
} = {}) {
  const normalizedTemplateId = normalizePipelineCTemplateId(templateId);
  const safeAudio = audio && typeof audio === 'object' ? audio : {};
  const rawRole = String(safeAudio.role || (voiceReferenceUrl ? 'voice' : 'none')).trim().toLowerCase();
  const audioRole = ['voice', 'music', 'none'].includes(rawRole) ? rawRole : 'none';
  const audioUrl = String(safeAudio.url || (audioRole === 'voice' ? voiceReferenceUrl || '' : '')).trim() || null;
  const normalizedAudio = {
    role: audioRole,
    url: audioUrl,
    durationSec: Number.isFinite(Number(safeAudio.durationSec)) && Number(safeAudio.durationSec) > 0 ? Number(safeAudio.durationSec) : null,
    segments: Array.isArray(safeAudio.segments) ? safeAudio.segments : [],
    transcript: String(safeAudio.transcript || '').trim(),
  };

  const coercions = [];
  let contentSource = String(explicitContentSource || '').trim().toLowerCase();
  if (!['brief', 'script', 'storyboard', 'audio'].includes(contentSource)) {
    if (normalizedAudio.role === 'voice' && (normalizedAudio.url || normalizedAudio.segments.length > 0)) {
      contentSource = 'audio';
    } else if (String(inputType || '').toLowerCase() === 'storyboard_import') {
      contentSource = 'storyboard';
    } else if (String(inputType || '').toLowerCase() === 'verbatim_script') {
      contentSource = 'script';
    } else {
      contentSource = 'brief';
    }
  }

  // Reject impossible audio contentSource when no voice audio is actually supplied
  if (contentSource === 'audio' && normalizedAudio.role !== 'voice') {
    return {
      valid: false,
      resolution: 'rejected',
      reason: `contentSource "audio" requires audio.role "voice" (got "${normalizedAudio.role}").`,
      coercions,
      templateId: normalizedTemplateId,
      contentSource,
      styleSource: explicitStyleSource || 'none',
      styleText: String(styleText || '').trim(),
      audio: normalizedAudio,
      voiceMode: 'native',
    };
  }

  // Precedence rule: when voice audio is present alongside script or brief, voice audio is authoritative
  // and its Deepgram transcript becomes the verbatim script source of truth.
  if (normalizedAudio.role === 'voice' && contentSource !== 'audio') {
    coercions.push(`contentSource "${contentSource}" coerced to "audio": supplied voice audio takes precedence and its Deepgram transcript becomes the authoritative verbatim script.`);
    contentSource = 'audio';
  }

  const hasStyleRefImages = Array.isArray(references) && references.some((ref) => {
    const kind = String(ref?.kind || ref?.referenceType || '').toLowerCase();
    return kind === 'style' || kind === 'mood' || kind === 'look' || kind === 'storyboard';
  });
  const explicitStyleNotes = String(
    styleText ||
    userOverrides?.style ||
    userOverrides?.visualStyle ||
    userOverrides?.styleNotes ||
    userOverrides?.directionPrompt ||
    ''
  ).trim();

  let styleSource = String(explicitStyleSource || '').trim().toLowerCase();
  if (!['none', 'preset', 'text', 'reference_images'].includes(styleSource)) {
    if (hasStyleRefImages) {
      styleSource = 'reference_images';
    } else if (explicitStyleNotes) {
      styleSource = 'text';
    } else if (normalizedTemplateId && KNOWN_PIPELINE_C_TEMPLATES.includes(normalizedTemplateId)) {
      styleSource = 'preset';
    } else {
      styleSource = 'none';
    }
  } else if (styleSource === 'preset' && (!normalizedTemplateId || !KNOWN_PIPELINE_C_TEMPLATES.includes(normalizedTemplateId))) {
    const nextStyle = explicitStyleNotes ? 'text' : 'none';
    coercions.push(`styleSource "preset" coerced to "${nextStyle}" because no preset template is selected.`);
    styleSource = nextStyle;
  }

  const rawVoiceMode = String(explicitVoiceMode || '').trim().toLowerCase();
  const voiceMode = ['native', 'tts'].includes(rawVoiceMode)
    ? rawVoiceMode
    : ((normalizedTemplateId === 'productAd' || normalizedTemplateId === 'collageBroll') && contentSource === 'script' ? 'tts' : 'native');

  return {
    valid: true,
    resolution: coercions.length > 0 ? 'coerced' : 'valid',
    reason: '',
    coercions,
    templateId: normalizedTemplateId,
    contentSource,
    styleSource,
    styleText: explicitStyleNotes,
    audio: normalizedAudio,
    voiceMode,
  };
}

export function classifyPipelineCInput(params = {}) {
  return resolvePipelineCInputMatrix(params);
}

/**
 * Splits Deepgram Nova-3 word timestamps into provider-sized clips in code, cutting at natural
 * inter-word pauses while leaving 0.5-1.0s of tail before each clip boundary.
 */
export function splitAudioTranscriptIntoClips(
  words = [],
  totalDurationSec = 15,
  { maxClipSec = MAX_CLIP_DURATION_SEC, minClipSec = 3, boundaryTailSec = 0.75, providerTiming = false } = {}
) {
  const cleanWords = (Array.isArray(words) ? words : [])
    .map((w) => ({
      word: String(w?.word ?? w?.text ?? '').trim(),
      start: Number(w?.start),
      end: Number(w?.end),
    }))
    .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end) && w.end >= w.start)
    .sort((a, b) => a.start - b.start);

  const lastWordEnd = cleanWords.length ? cleanWords[cleanWords.length - 1].end : 0;
  const effectiveTotal = Math.min(60, Math.max(minClipSec, Number(totalDurationSec) || Math.ceil(lastWordEnd + 1) || 10));

  if (!cleanWords.length) {
    const clips = [];
    const audioSegments = [];
    let cursor = 0;
    let clipIndex = 1;
    while (cursor < effectiveTotal - 0.01) {
      const remaining = +(effectiveTotal - cursor).toFixed(3);
      const dur = remaining <= maxClipSec ? remaining : maxClipSec;
      clips.push({ clipIndex, startSec: +cursor.toFixed(3), durationSec: +dur.toFixed(3) });
      audioSegments.push({
        clipIndex,
        startSec: +cursor.toFixed(3),
        endSec: +(cursor + dur).toFixed(3),
        durationSec: +dur.toFixed(3),
        transcript: '',
        words: [],
      });
      cursor += dur;
      clipIndex += 1;
    }
    return { clips, audioSegments, totalDurationSec: +effectiveTotal.toFixed(3) };
  }

  const clips = [];
  const audioSegments = [];
  let clipStart = 0;
  let wordIdx = 0;
  let clipIndex = 1;

  while (clipStart < effectiveTotal - 0.05) {
    const remaining = effectiveTotal - clipStart;
    if (remaining <= maxClipSec + 0.05) {
      const clipEnd = effectiveTotal;
      const segWords = [];
      while (wordIdx < cleanWords.length) {
        segWords.push(cleanWords[wordIdx]);
        wordIdx += 1;
      }
      const durationSec = +Math.max(1, clipEnd - clipStart).toFixed(3);
      clips.push({ clipIndex, startSec: +clipStart.toFixed(3), durationSec });
      audioSegments.push({
        clipIndex,
        startSec: +clipStart.toFixed(3),
        endSec: +clipEnd.toFixed(3),
        durationSec,
        transcript: segWords.map((w) => w.word).join(' '),
        words: segWords.map((w) => ({
          word: w.word,
          globalStart: +w.start.toFixed(3),
          globalEnd: +w.end.toFixed(3),
          start: +Math.max(0, w.start - clipStart).toFixed(3),
          end: +Math.min(durationSec, Math.max(0, w.end - clipStart)).toFixed(3),
        })),
      });
      break;
    }

    // Speech must finish at least boundaryTailSec (0.5-1.0s) before maxClipSec
    const safeSpeechEndLimit = clipStart + maxClipSec - boundaryTailSec;
    const minSearchTime = clipStart + Math.max(minClipSec, maxClipSec * 0.45);

    let bestCutWordIdx = -1;
    let bestScore = -Infinity;
    let lastFittingIdx = wordIdx - 1;

    for (let i = wordIdx; i < cleanWords.length; i += 1) {
      const w = cleanWords[i];
      if (w.end <= safeSpeechEndLimit) {
        lastFittingIdx = i;
        const nextWord = cleanWords[i + 1];
        const gap = nextWord ? Math.max(0, nextWord.start - w.end) : 1.0;
        const isSentenceEnd = /[.!?।؟]$/.test(w.word);
        if (w.end >= minSearchTime) {
          // Prefer largest natural pause, with bonus for sentence-ending punctuation
          const score = gap + (isSentenceEnd ? 0.35 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestCutWordIdx = i;
          }
        }
      } else {
        break;
      }
    }

    const cutIdx = bestCutWordIdx >= wordIdx ? bestCutWordIdx : lastFittingIdx;
    let clipEnd;
    if (cutIdx >= wordIdx) {
      const cutWord = cleanWords[cutIdx];
      const nextWord = cleanWords[cutIdx + 1];
      const midpoint = nextWord ? (cutWord.end + nextWord.start) / 2 : cutWord.end + boundaryTailSec;
      const desiredEnd = Math.max(cutWord.end + 0.5, Math.min(midpoint, cutWord.end + 1.0));
      clipEnd = Math.min(clipStart + maxClipSec, Math.min(effectiveTotal, desiredEnd));
    } else {
      clipEnd = Math.min(effectiveTotal, clipStart + maxClipSec);
    }
    if (clipEnd - clipStart < minClipSec && effectiveTotal - clipStart >= minClipSec) {
      clipEnd = Math.min(effectiveTotal, clipStart + maxClipSec);
    }

    if (providerTiming) {
      // Constrain pauses to whole-second boundaries that leave enough capacity
      // for the remaining narration without creating an extra provider call.
      const callsLeft = Math.ceil(remaining / maxClipSec) - 1;
      const earliest = Math.max(clipStart + minClipSec, effectiveTotal - callsLeft * maxClipSec);
      const latest = Math.min(clipStart + maxClipSec, effectiveTotal - callsLeft * minClipSec);
      clipEnd = Math.min(latest, Math.max(earliest, Math.round(clipEnd)));
    }
    const segWords = [];
    while (wordIdx < cleanWords.length && (providerTiming ? cleanWords[wordIdx].start < clipEnd : wordIdx <= cutIdx)) {
      segWords.push(cleanWords[wordIdx]);
      wordIdx += 1;
    }

    const durationSec = +Math.max(1, clipEnd - clipStart).toFixed(3);
    clips.push({ clipIndex, startSec: +clipStart.toFixed(3), durationSec });
    audioSegments.push({
      clipIndex,
      startSec: +clipStart.toFixed(3),
      endSec: +clipEnd.toFixed(3),
      durationSec,
      transcript: segWords.map((w) => w.word).join(' '),
      words: segWords.map((w) => ({
        word: w.word,
        globalStart: +w.start.toFixed(3),
        globalEnd: +w.end.toFixed(3),
        start: +Math.max(0, w.start - clipStart).toFixed(3),
        end: +Math.min(durationSec, Math.max(0, w.end - clipStart)).toFixed(3),
      })),
    });

    clipStart = clipEnd;
    clipIndex += 1;
  }

  return { clips, audioSegments, totalDurationSec: +effectiveTotal.toFixed(3) };
}

/**
 * Small-LLM helper to extract a structured styleBible from attached style reference images
 * when styleSource === 'reference_images'.
 */
export async function extractStyleBibleFromReferences({
  client,
  styleRefParts = [],
  styleText = '',
  model = process.env.PIPELINE_C_PLANNER_MODEL || process.env.CODER_MODEL || 'gemini-4-neon',
} = {}) {
  if (!client?.models?.generateContent || (!styleRefParts.length && !styleText)) return null;
  const prompt = [
    'Analyze the supplied style reference image(s) and style notes.',
    styleText ? `User style notes: ${styleText}` : '',
    'Return ONLY a JSON object with these exact keys:',
    '{ "look": "...", "lensRange": "...", "cameraLanguage": "...", "lighting": "...", "colorGrade": "...", "paletteHex": ["#111111", "#EEEEEE"], "textureGrain": "...", "productionDesignRules": "...", "forbiddenLooks": "..." }',
    'Derive every field strictly from the supplied visual references/notes. Never invent unrelated templates or generic buzzwords.',
  ].filter(Boolean).join('\n');

  try {
    const resp = await client.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [...styleRefParts, { text: prompt }] }],
      config: {
        responseMimeType: 'application/json',
        maxOutputTokens: 1200,
      },
    });
    const cleaned = String(resp?.text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && parsed.look) return parsed;
  } catch (err) {
    console.warn('[PIPELINE-C] Reference style extraction skipped:', err?.message || err);
  }
  return null;
}

/**
 * Enforces the hard max-4 referenceIds budget per clip in strict template-aware priority order:
 *   - productAd:                               1. product/hero prop -> 2. continuation/ending frame -> 3. character sheet(s) -> 4. location/style
 *   - microDrama / Storyboard / Reference-V2V: 1. character sheet(s) (guaranteed slot since keyframes are skipped) -> 2. continuation/ending frame -> 3. product/prop -> 4. location/style
 *   - default / keyframe-preset:               1. continuation/ending frame -> 2. product/hero prop -> 3. character sheet(s) -> 4. location/style
 */
export function enforceClipReferenceBudget(clip, plan, maxRefs = MAX_REFS_PER_CLIP, { templateId = null, agentMode = false, skipKeyframes = false } = {}) {
  const refIndex = new Map();
  (plan?.references || []).forEach((r) => {
    if (r?.referenceId) refIndex.set(String(r.referenceId), String(r.kind || '').toLowerCase());
  });
  (plan?.props || []).forEach((p) => {
    if (p?.propId && !refIndex.has(String(p.propId))) refIndex.set(String(p.propId), 'prop');
  });
  (plan?.characters || []).forEach((c) => {
    if (c?.characterId && !refIndex.has(String(c.characterId))) refIndex.set(String(c.characterId), 'character');
  });
  (plan?.locations || []).forEach((l) => {
    if (l?.locationId && !refIndex.has(String(l.locationId))) refIndex.set(String(l.locationId), 'location');
  });

  const isProductAd = templateId === 'productAd' && !skipKeyframes;
  // microDrama, Storyboard/Custom Reference-to-Video (skipKeyframes), and Agent mode skip per-beat keyframes and prioritize cast identity first.
  const skipsKeyframes = Boolean(skipKeyframes) || Boolean(agentMode) || templateId === 'microDrama';

  const priorityFor = (refId) => {
    const id = String(refId || '').toLowerCase();
    const kind = refIndex.get(String(refId)) || '';
    const isCont = kind === 'continuation' || kind === 'last_frame' || /continuation|last[-_]?frame|handoff/.test(id);
    const isProd = kind === 'prop' || kind === 'product' || /product|prop/.test(id);
    const isChar = kind === 'character' || /character|cast/.test(id);
    const isLocOrStyle = kind === 'location' || kind === 'style' || /location|style/.test(id);

    if (isProductAd) {
      if (isProd) return 1;
      if (isCont) return 2;
      if (isChar) return 3;
      if (isLocOrStyle) return 4;
      return 5;
    }
    if (skipsKeyframes) {
      if (isChar) return 1;
      if (isCont) return 2;
      if (isProd) return 3;
      if (isLocOrStyle) return 4;
      return 5;
    }
    if (isCont) return 1;
    if (isProd) return 2;
    if (isChar) return 3;
    if (isLocOrStyle) return 4;
    return 5;
  };

  const uniqueDeclared = [...new Set((clip?.referenceIds || []).map(String).filter((id) => refIndex.has(id)))];
  uniqueDeclared.sort((a, b) => priorityFor(a) - priorityFor(b));
  return uniqueDeclared.slice(0, maxRefs);
}

/**
 * Deterministic last-resort repair before failing a plan:
 *   1. Trims each clip's referenceIds to <= 4 in strict template-aware priority order.
 *   2. Rescales beat durations inside each clip to sum strictly to clip.durationSec.
 *   3. Enforces voice-audio / speech-off spokenLines=[] and musicPolicy lock.
 *   4. Locks clip[i].openingAudio === clip[i-1].endingAudio.
 */
export function deterministicRepairPipelineCPlan(plan, {
  schedule = null,
  maxClipSec = MAX_CLIP_DURATION_SEC,
  templateId = null,
  agentMode = false,
  skipKeyframes = false,
  audio = { role: 'none' },
  voiceEnabled = true,
} = {}) {
  if (!plan || typeof plan !== 'object') return plan;
  const repaired = {
    ...plan,
    clips: Array.isArray(plan.clips) ? plan.clips.map((c) => ({ ...c })) : [],
    beats: Array.isArray(plan.beats) ? plan.beats.map((b) => ({ ...b })) : [],
  };

  if (repaired.audioBible && audio?.role === 'music' && !/no.*music|post|none|disable/i.test(String(repaired.audioBible.musicPolicy || ''))) {
    repaired.audioBible = {
      ...repaired.audioBible,
      musicPolicy: 'No generated music; user music track mixed once in post over the stitched video.',
    };
  }

  // 1. Trim referenceIds & cap clip durationSec to the selected provider's limit
  const usesRefToVideo = Boolean(skipKeyframes) || Boolean(agentMode) || (templateId !== 'zack3d' && templateId !== 'productAd');
  repaired.clips.forEach((clip, idx) => {
    if (schedule?.clips?.[idx]?.durationSec) {
      clip.durationSec = Math.min(maxClipSec, Number(schedule.clips[idx].durationSec));
      clip.startSec = Number(schedule.clips[idx].startSec) || 0;
    } else if (Number(clip.durationSec) > maxClipSec) {
      clip.durationSec = maxClipSec;
    }
    clip.referenceIds = enforceClipReferenceBudget(clip, repaired, MAX_REFS_PER_CLIP, { templateId, agentMode, skipKeyframes: usesRefToVideo });
    if (idx > 0 && repaired.clips[idx - 1]?.endingAudio) {
      clip.openingAudio = repaired.clips[idx - 1].endingAudio;
    }
  });

  // 2. Rescale beat durations inside each clip to sum strictly to clip.durationSec
  for (const clip of repaired.clips) {
    const clipBeats = repaired.beats.filter((b) => Number(b.clipIndex) === Number(clip.clipIndex));
    if (!clipBeats.length) continue;
    const targetDur = Math.max(1, Number(clip.durationSec) || 10);
    const rawSpans = clipBeats.map((b) => Math.max(0.5, (Number(b.endSec) - Number(b.startSec)) || 2));
    const rawSum = rawSpans.reduce((s, d) => s + d, 0);
    let cursor = 0;
    clipBeats.forEach((beat, j) => {
      const span = j === clipBeats.length - 1
        ? +(targetDur - cursor).toFixed(3)
        : +Math.max(0.5, (rawSpans[j] / rawSum) * targetDur).toFixed(3);
      beat.startSec = +cursor.toFixed(3);
      beat.endSec = +Math.min(targetDur, cursor + span).toFixed(3);
      beat.globalStartSec = +(Number(clip.startSec || 0) + beat.startSec).toFixed(3);
      beat.globalEndSec = +(Number(clip.startSec || 0) + beat.endSec).toFixed(3);
      cursor = beat.endSec;
    });
  }

  // 3. Enforce external voice or voice-off lock
  if (audio?.role === 'voice' || voiceEnabled === false) {
    repaired.beats.forEach((b) => { b.spokenLines = []; });
  }

  return repaired;
}

/**
 * Normalized word-by-word diff between an input verbatim script and planned spokenLines.
 */
export function diffVerbatimScriptWords(expectedRawScript = '', plannedSpokenText = '') {
  const expectedSpoken = extractSpokenScriptText(expectedRawScript) || String(expectedRawScript || '');
  const expected = normalizeWordTokens(expectedSpoken);
  const actual = normalizeWordTokens(plannedSpokenText);

  if (expected.length === actual.length && expected.every((w, i) => w === actual[i])) {
    return { exactMatch: true, expectedCount: expected.length, actualCount: actual.length, firstMismatch: null };
  }

  let mismatchIdx = 0;
  while (mismatchIdx < expected.length && mismatchIdx < actual.length && expected[mismatchIdx] === actual[mismatchIdx]) {
    mismatchIdx += 1;
  }

  return {
    exactMatch: false,
    expectedCount: expected.length,
    actualCount: actual.length,
    firstMismatch: {
      wordIndex: mismatchIdx,
      expectedWindow: expected.slice(Math.max(0, mismatchIdx - 3), mismatchIdx + 8).join(' '),
      actualWindow: actual.slice(Math.max(0, mismatchIdx - 3), mismatchIdx + 8).join(' '),
    },
  };
}

/**
 * Hard code validator run after planning (replaces prompt-only trust).
 * Checks: verbatim script diff, voice-audio lock, music lock, styleBible/audioBible,
 * duration sums, <= 4 refs per clip, and ID referential integrity.
 */
export function validatePipelineCPlan(plan, {
  contentSource = 'brief',
  styleSource = 'preset',
  audio = { role: 'none', segments: [] },
  input = '',
  schedule = null,
  maxClipSec = MAX_CLIP_DURATION_SEC,
  voiceEnabled = true,
} = {}) {
  const errors = [];
  const warnings = [];
  let scriptDiff = null;

  if (!plan || typeof plan !== 'object') {
    return { ok: false, errors: ['Plan is missing or not an object.'], warnings, scriptDiff };
  }
  if (plan.status === 'needs_input') {
    return { ok: true, errors: [], warnings: ['Plan returned needs_input.'], scriptDiff };
  }

  // 1. Style Bible completeness
  const sb = plan.styleBible;
  if (!sb || typeof sb !== 'object') {
    errors.push('Missing top-level styleBible object.');
  } else {
    for (const field of STYLE_BIBLE_FIELDS) {
      const val = sb[field];
      const okVal = field === 'paletteHex'
        ? (Array.isArray(val) && val.length > 0) || (typeof val === 'string' && val.trim().length > 0)
        : typeof val === 'string' && val.trim().length > 0;
      if (!okVal) errors.push(`styleBible.${field} is missing or empty.`);
    }
  }

  // 2. Audio Bible completeness + clip audio continuity
  const ab = plan.audioBible;
  if (!ab || typeof ab !== 'object') {
    errors.push('Missing top-level audioBible object.');
  } else {
    if (!ab.roomTone || !String(ab.roomTone).trim()) errors.push('audioBible.roomTone is missing.');
    if (!ab.musicPolicy || !String(ab.musicPolicy).trim()) errors.push('audioBible.musicPolicy is missing.');
    if (audio?.role === 'music' && !/no.*music|post|none|disable/i.test(String(ab.musicPolicy || ''))) {
      errors.push('audio.role is "music" so audioBible.musicPolicy must explicitly state no generated music (mixed in post).');
    }
  }

  // 3. Schedule, duration sums, provider-sized clips, <= 4 refs per clip
  const clips = Array.isArray(plan.clips) ? plan.clips : [];
  const beats = Array.isArray(plan.beats) ? plan.beats : [];
  const declaredRefIds = new Set([
    ...(plan.references || []).map((r) => String(r?.referenceId || '')),
    ...(plan.characters || []).map((c) => String(c?.characterId || '')),
    ...(plan.locations || []).map((l) => String(l?.locationId || '')),
    ...(plan.props || []).map((p) => String(p?.propId || '')),
  ].filter(Boolean));
  const declaredCharIds = new Set((plan.characters || []).map((c) => String(c?.characterId || '')).filter(Boolean));
  const declaredLocIds = new Set((plan.locations || []).map((l) => String(l?.locationId || '')).filter(Boolean));

  if (!clips.length) errors.push('Plan must contain at least one clip.');
  clips.forEach((clip, idx) => {
    const dur = Number(clip?.durationSec);
    if (!Number.isFinite(dur) || dur <= 0 || dur > maxClipSec + 0.05) {
      errors.push(`Clip ${clip?.clipIndex ?? idx + 1} durationSec (${dur}) must be between 1 and ${maxClipSec}s for the selected video model.`);
    }
    const refs = Array.isArray(clip?.referenceIds) ? clip.referenceIds : [];
    if (refs.length > MAX_REFS_PER_CLIP) {
      errors.push(`Clip ${clip?.clipIndex ?? idx + 1} has ${refs.length} referenceIds (max allowed is ${MAX_REFS_PER_CLIP}).`);
    }
    const unknownRefs = refs.filter((id) => !declaredRefIds.has(String(id)));
    if (unknownRefs.length) {
      warnings.push(`Clip ${clip?.clipIndex ?? idx + 1} references undeclared IDs: ${unknownRefs.join(', ')}.`);
    }
    if (idx > 0 && clips[idx - 1]?.endingAudio && clip?.openingAudio) {
      if (String(clip.openingAudio).trim().toLowerCase() !== String(clips[idx - 1].endingAudio).trim().toLowerCase()) {
        warnings.push(`Clip ${clip.clipIndex} openingAudio differs from Clip ${clips[idx - 1].clipIndex} endingAudio.`);
      }
    }
    const clipBeats = beats.filter((b) => Number(b.clipIndex) === Number(clip.clipIndex));
    const beatSum = clipBeats.reduce((sum, b) => sum + Math.max(0, Number(b.endSec) - Number(b.startSec)), 0);
    if (Math.abs(beatSum - dur) > 0.25) {
      errors.push(`Clip ${clip.clipIndex} beat durations sum to ${beatSum.toFixed(2)}s, expected ${dur.toFixed(2)}s.`);
    }
  });

  if (schedule?.totalDuration) {
    const totalClipDur = clips.reduce((sum, c) => sum + (Number(c.durationSec) || 0), 0);
    if (Math.abs(totalClipDur - schedule.totalDuration) > 0.3) {
      errors.push(`Total clip duration ${totalClipDur.toFixed(2)}s does not match target ${schedule.totalDuration}s.`);
    }
  }

  // 4. ID consistency on beats
  beats.forEach((beat, idx) => {
    const bId = beat?.beatId ?? idx + 1;
    for (const cid of beat?.characterIds || []) {
      if (!declaredCharIds.has(String(cid))) warnings.push(`Beat ${bId} references undeclared characterId "${cid}".`);
    }
    for (const lid of beat?.locationIds || []) {
      if (!declaredLocIds.has(String(lid))) warnings.push(`Beat ${bId} references undeclared locationId "${lid}".`);
    }
    for (const line of beat?.spokenLines || []) {
      const spk = String(line?.speakerId || '').trim();
      if (spk && spk.toLowerCase() !== 'narrator' && !declaredCharIds.has(spk)) {
        warnings.push(`Beat ${bId} spokenLine references undeclared speakerId "${spk}".`);
      }
    }
  });

  // 5. ContentSource rules: script verbatim diff OR audio voice lock
  const allSpokenLines = beats.flatMap((b) => (Array.isArray(b.spokenLines) ? b.spokenLines : []));
  const joinedSpoken = allSpokenLines.map((l) => String(l?.text || '').trim()).filter(Boolean).join(' ');

  if (contentSource === 'audio' && audio?.role === 'voice') {
    if (allSpokenLines.length > 0) {
      errors.push(`contentSource is "audio" with role "voice": spokenLines MUST be empty on every beat, but found ${allSpokenLines.length} generated line(s).`);
    }
  } else if (contentSource === 'script' && voiceEnabled !== false) {
    scriptDiff = diffVerbatimScriptWords(input, joinedSpoken);
    if (!scriptDiff.exactMatch) {
      const mm = scriptDiff.firstMismatch;
      errors.push(
        `Verbatim script mismatch (expected ${scriptDiff.expectedCount} words, got ${scriptDiff.actualCount} words). ` +
        `First mismatch at word #${mm.wordIndex}: expected "${mm.expectedWindow}" vs got "${mm.actualWindow}". ` +
        `Preserve EVERY spoken word verbatim in exact order.`
      );
    }
  } else if ((contentSource === 'brief' || contentSource === 'storyboard') && voiceEnabled !== false && allSpokenLines.length === 0) {
    errors.push('Speech is enabled, but all beats have empty spokenLines.');
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    scriptDiff,
  };
}

/**
 * Formats styleBible in a deterministic, fixed canonical field order so every clip
 * receives the EXACT verbatim style block.
 */
export function formatStyleBibleVerbatim(styleBible = null) {
  if (!styleBible || typeof styleBible !== 'object') return '';
  const palette = Array.isArray(styleBible.paletteHex)
    ? styleBible.paletteHex.join(', ')
    : String(styleBible.paletteHex || '').trim();
  const lines = [
    '[STYLE BIBLE — VERBATIM ACROSS ALL CLIPS]',
    `Look: ${String(styleBible.look || '').trim()}`,
    `Lens Range: ${String(styleBible.lensRange || '').trim()}`,
    `Camera Language: ${String(styleBible.cameraLanguage || '').trim()}`,
    `Lighting: ${String(styleBible.lighting || '').trim()}`,
    `Color Grade: ${String(styleBible.colorGrade || '').trim()}`,
    `Palette Hex: ${palette}`,
    `Texture & Grain: ${String(styleBible.textureGrain || '').trim()}`,
    `Production Design Rules: ${String(styleBible.productionDesignRules || '').trim()}`,
  ];
  return lines.join('\n');
}

export function formatAudioBibleVerbatim(audioBible = null, clip = null) {
  if (!audioBible || typeof audioBible !== 'object') return '';
  const v = audioBible.voice && typeof audioBible.voice === 'object' ? audioBible.voice : {};
  const prebuiltTag = v.prebuiltVoice ? `prebuiltVoice="${v.prebuiltVoice}", ` : '';
  const seedTag = v.seed ? `, seed=${v.seed}` : '';
  const notesTag = v.directorNotes ? ` | Delivery Lock: ${String(v.directorNotes).trim()}` : '';
  const isSilentVoice = /^(n\/a|none|silent)/i.test(String(v.age || '').trim());
  const lines = [
    '[AUDIO BIBLE — IDENTICAL ACROSS ALL CLIPS]',
    ...(!isSilentVoice
      ? [`Voice: ${prebuiltTag}age=${v.age || 'consistent'}, accent=${v.accent || 'consistent'}, pitch=${v.pitch || 'consistent'}, wpm=${v.wpm || 144}, warmth=${v.warmth || 'natural'}${seedTag}${notesTag}`]
      : []),
    `Room Tone: ${String(audioBible.roomTone || '').trim()}`,
    `Ambience Bed: ${String(audioBible.ambienceBed || '').trim()}`,
    `Music Policy: ${String(audioBible.musicPolicy || '').trim()}`,
    ...(clip?.openingAudio ? [`Clip Opening Audio: ${String(clip.openingAudio).trim()}`] : []),
    ...(clip?.endingAudio ? [`Clip Ending Audio: ${String(clip.endingAudio).trim()}`] : []),
  ];
  return lines.join('\n');
}

/**
 * Deterministic clip prompt compiler: combines verbatim styleBible + audioBible + clip beats.
 */
export function compileClipPromptFromPlan({
  clip,
  clipBeats = [],
  plan = {},
  audioRole = 'none',
  soundEffectsEnabled = true,
  aspectRatio = '9:16',
  totalClips = 1,
} = {}) {
  const isCollageBroll = plan?.templateId === 'collageBroll';
  const styleBlock = formatStyleBibleVerbatim(plan.styleBible);
  const audioBlock = formatAudioBibleVerbatim(plan.audioBible, clip);
  const clipCharacterIds = new Set(
    clipBeats.flatMap((beat) => (Array.isArray(beat?.characterIds) ? beat.characterIds : [])).filter(Boolean).map(String),
  );
  const activeCharacters = clipCharacterIds.size > 0
    ? (plan.characters || []).filter((c) => clipCharacterIds.has(String(c.characterId)))
    : (plan.characters || []);
  const castBlock = isCollageBroll
    ? ''
    : (activeCharacters.length ? activeCharacters : (plan.characters || []))
        .map((c) => `${c.name} (${c.characterId}): ${c.appearance}${c.wardrobe ? `; Wardrobe: ${c.wardrobe}` : ''}`)
        .join(' | ');
  const beatLines = clipBeats.map((beat, idx) => {
    const start = Number(beat.startSec ?? 0);
    const end = Number(beat.endSec ?? start + 3);
    const speech = audioRole === 'voice'
      ? 'Visual performance synced to supplied external voice track (generate NO synthetic speech).'
      : (beat.spokenLines || [])
          .map((line) => `${line.speakerId} [${line.startSec}-${line.endSec}s] says "${line.text}" (${line.delivery || 'natural delivery'})`)
          .join('; ');
    const sfx = soundEffectsEnabled && Array.isArray(beat.sfxCues) && beat.sfxCues.length
      ? `SFX: ${beat.sfxCues.map((s) => `[${s.startSec}-${s.endSec}s] ${s.description} (trigger: ${s.visibleTrigger})`).join('; ')}`
      : '';
    const colorCue = isCollageBroll && beat.backgroundHex
      ? ` | Color Field: ${beat.colorFieldName || 'Flat Paper'} (${beat.backgroundHex}) + cardstock accents ${(beat.accentColors || ['#F5EBD6']).join(', ')}`
      : '';
    const assemblyCue = isCollageBroll && beat.assemblyOrder
      ? ` | Stop-Motion Assembly: ${beat.assemblyOrder}`
      : '';
    return `[${start}-${end}s] ${beat.label || `Beat ${beat.beatId ?? idx + 1}`}: ${beat.visual}${colorCue}${assemblyCue} | Camera: ${beat.camera}${speech ? ` | Speech: ${speech}` : ''}${beat.ambience ? ` | Ambience: ${beat.ambience}` : ''}${sfx ? ` | ${sfx}` : ''}`;
  });

  const physicsOrCraftLock = isCollageBroll
    ? `[TACTILE PAPER-COLLAGE STOP-MOTION LOCK]\nLocked-off 90-degree overhead tabletop poster camera with zero zoom, zero pan, zero 3D orbit, and zero scene cuts inside a beat. Assemble rigid B&W halftone photographic cutouts and flat colored cardstock pieces sequentially onto the flat uncoated paper color field with crisp Warm-Cream (#F5EBD6) scissor-cut keylines and soft physical drop shadows, then hold the completed composition cleanly. Strictly NO typography, NO readable letters, NO numerals, NO logos, NO watermarks, NO UI cards, NO real hands, and NO glossy 3D.`
    : `[REAL-WORLD PHYSICS & ANATOMY LOCK]\n${OMNI_12_REALITY_PHYSICS_LOCK_LINE}`;

  const rawCompiled = [
    styleBlock,
    audioBlock,
    castBlock ? `[CAST LOCK — VERBATIM ACROSS ALL CLIPS]\n${castBlock}` : '',
    `[CLIP ${clip?.clipIndex || 1} OF ${totalClips} · ${clip?.durationSec || 15}s · ${aspectRatio === '16:9' ? '16:9 widescreen' : '9:16 vertical'}]`,
    clip?.openingState ? `Opening State: ${clip.openingState}` : '',
    clip?.endingState ? `Ending State: ${clip.endingState}` : '',
    isCollageBroll ? '[TIMED COLLAGE ASSEMBLY BEATS — EMPTY PAPER FIELD -> SEQUENTIAL CUTOUT SNAP-IN -> HOLD]' : '[TIMED BEATS — CAUSE -> PHYSICAL CONTACT -> SOUND -> REACTION]',
    ...beatLines,
    physicsOrCraftLock,
  ].filter(Boolean).join('\n\n');

  // Pre-flight safety lint rewrites trigger words toward safe emotion-only phrasing
  return lintPromptForSafety(rawCompiled).prompt;
}
