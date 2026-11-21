// ZeroLens Pipeline C — Input Classifier, Pause-Aware Audio Segmenter,
// Code Validator (with Verbatim Script Diff & 4-Ref Budget), and Deterministic Clip Prompt Compiler.

export const MAX_CLIP_DURATION_SEC = 15;
export const MAX_REFS_PER_CLIP = 4;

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
export function classifyPipelineCInput({
  input = '',
  inputType = 'topic_or_brief',
  contentSource: explicitContentSource,
  styleSource: explicitStyleSource,
  styleText = '',
  templateId = 'zack3d',
  userOverrides = {},
  references = [],
  audio = null,
  voiceReferenceUrl = null,
} = {}) {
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

  let contentSource = String(explicitContentSource || '').trim().toLowerCase();
  if (!['brief', 'script', 'audio'].includes(contentSource)) {
    if (normalizedAudio.role === 'voice' && (normalizedAudio.url || normalizedAudio.segments.length > 0)) {
      contentSource = 'audio';
    } else if (String(inputType || '').toLowerCase() === 'verbatim_script') {
      contentSource = 'script';
    } else {
      contentSource = 'brief';
    }
  }

  const hasStyleRefImages = Array.isArray(references) && references.some((ref) => {
    const kind = String(ref?.kind || ref?.referenceType || '').toLowerCase();
    return kind === 'style' || kind === 'mood' || kind === 'look';
  });
  const explicitStyleNotes = String(
    styleText ||
    userOverrides?.style ||
    userOverrides?.visualStyle ||
    userOverrides?.styleNotes ||
    ''
  ).trim();

  let styleSource = String(explicitStyleSource || '').trim().toLowerCase();
  if (!['none', 'preset', 'text', 'reference_images'].includes(styleSource)) {
    if (hasStyleRefImages) {
      styleSource = 'reference_images';
    } else if (explicitStyleNotes) {
      styleSource = 'text';
    } else if (templateId && ['zack3d', 'microDrama', 'productAd'].includes(templateId)) {
      styleSource = 'preset';
    } else {
      styleSource = 'none';
    }
  }

  return {
    contentSource,
    styleSource,
    styleText: explicitStyleNotes,
    audio: normalizedAudio,
  };
}

/**
 * Splits Deepgram Nova-3 word timestamps into <= 15s clips in code, cutting at natural
 * inter-word pauses while leaving 0.5-1.0s of tail before each clip boundary.
 */
export function splitAudioTranscriptIntoClips(
  words = [],
  totalDurationSec = 15,
  { maxClipSec = MAX_CLIP_DURATION_SEC, minClipSec = 3, boundaryTailSec = 0.75 } = {}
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

    const segWords = [];
    while (wordIdx < cleanWords.length && wordIdx <= cutIdx) {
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
 * Enforces the hard max-4 referenceIds budget per clip in strict priority order:
 *   1. continuation / last-frame anchor
 *   2. product / hero prop reference
 *   3. character sheet(s)
 *   4. location sheet / style frame
 */
export function enforceClipReferenceBudget(clip, plan, maxRefs = MAX_REFS_PER_CLIP) {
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

  const priorityFor = (refId) => {
    const id = String(refId || '').toLowerCase();
    const kind = refIndex.get(String(refId)) || '';
    if (kind === 'continuation' || kind === 'last_frame' || /continuation|last[-_]?frame|handoff/.test(id)) return 1;
    if (kind === 'prop' || kind === 'product' || /product|prop/.test(id)) return 2;
    if (kind === 'character' || /character|cast/.test(id)) return 3;
    if (kind === 'location' || kind === 'style' || /location|style/.test(id)) return 4;
    return 5;
  };

  const uniqueDeclared = [...new Set((clip?.referenceIds || []).map(String).filter((id) => refIndex.has(id)))];
  uniqueDeclared.sort((a, b) => priorityFor(a) - priorityFor(b));
  return uniqueDeclared.slice(0, maxRefs);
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

  // 3. Schedule, duration sums, <= 15s clips, <= 4 refs per clip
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
    if (!Number.isFinite(dur) || dur <= 0 || dur > MAX_CLIP_DURATION_SEC + 0.05) {
      errors.push(`Clip ${clip?.clipIndex ?? idx + 1} durationSec (${dur}) must be between 1 and ${MAX_CLIP_DURATION_SEC}s.`);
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
  } else if (contentSource === 'brief' && voiceEnabled !== false && allSpokenLines.length === 0) {
    errors.push('Speech is enabled for a brief, but all beats have empty spokenLines.');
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
    `Forbidden Looks: ${String(styleBible.forbiddenLooks || '').trim()}`,
  ];
  return lines.join('\n');
}

export function formatAudioBibleVerbatim(audioBible = null, clip = null) {
  if (!audioBible || typeof audioBible !== 'object') return '';
  const v = audioBible.voice && typeof audioBible.voice === 'object' ? audioBible.voice : {};
  const lines = [
    '[AUDIO BIBLE — IDENTICAL ACROSS ALL CLIPS]',
    `Voice: age=${v.age || 'consistent'}, accent=${v.accent || 'consistent'}, pitch=${v.pitch || 'consistent'}, wpm=${v.wpm || 140}, warmth=${v.warmth || 'natural'}`,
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
  const styleBlock = formatStyleBibleVerbatim(plan.styleBible);
  const audioBlock = formatAudioBibleVerbatim(plan.audioBible, clip);
  const castBlock = (plan.characters || [])
    .map((c) => `${c.name} (${c.characterId}): ${c.appearance}${c.wardrobe ? `; Wardrobe: ${c.wardrobe}` : ''}`)
    .join(' | ');
  const beatLines = clipBeats.map((beat) => {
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
    return `[${start}-${end}s] ${beat.label || `Beat ${beat.beatId}`}: ${beat.visual} | Camera: ${beat.camera}${speech ? ` | Speech: ${speech}` : ''}${beat.ambience ? ` | Ambience: ${beat.ambience}` : ''}${sfx ? ` | ${sfx}` : ''}`;
  });

  return [
    styleBlock,
    audioBlock,
    castBlock ? `[CAST LOCK]\n${castBlock}` : '',
    `[CLIP ${clip?.clipIndex || 1} OF ${totalClips} · ${clip?.durationSec || 15}s · ${aspectRatio === '16:9' ? '16:9 widescreen' : '9:16 vertical'}]`,
    clip?.openingState ? `Opening State: ${clip.openingState}` : '',
    clip?.endingState ? `Ending State: ${clip.endingState}` : '',
    '[TIMED BEATS]',
    ...beatLines,
  ].filter(Boolean).join('\n\n');
}
