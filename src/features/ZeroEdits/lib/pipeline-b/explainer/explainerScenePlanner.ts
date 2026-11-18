import {
  PALETTES,
  STOP_WORDS,
  type BeatRole,
  type FaceSpaceCallout,
  type GalleryClipItem,
  type IconKey,
  type PaletteId,
  type SceneSegment,
  type SpokenContrastPlan,
  type SpokenStepBeat,
  type VisualMode,
  type VisualPalette,
  type WordItem,
  matchGalleryClipForScene,
  inferStoryVisualArchetype,
  buildYappingPopupsForScene,
} from './explainerTypesAndPalettes';

export function classifyBeatRole(spoken: string, isFirst: boolean, isLast: boolean): BeatRole {
  const text = spoken.toLowerCase();
  if (isFirst) return "HOOK";
  if (isLast || /\b(follow|subscribe|comment|link in bio|check out|share|save this)\b/i.test(text)) return "CTA";
  if (/\b(versus|vs|rather than|instead of|compared to|before and after)\b/i.test(text)) return "COMPARE";
  if (/\b(\d+%|\d+\s*(hours?|mins?|minutes?|seconds?|days?|x|times|dollars?|\$))\b/i.test(text)) return "STAT";
  if (/\b(first|second|third|step 1|step 2|step 3|next|then|finally|number one|number two)\b/i.test(text)) return "LIST";
  if (/\b(how to|process|workflow|how it works|system|pipeline|method)\b/i.test(text)) return "PROCESS";
  if (/\b(because|why|reason|means that|in other words|concept)\b/i.test(text)) return "EXPLAIN";
  if (/\b(secret|never|always|truth|biggest mistake|warning|stop doing)\b/i.test(text)) return "EMPHASIS";
  if (/\b(i was|years ago|one day|my friend|when i started|happened)\b/i.test(text)) return "STORY";
  return "CLAIM";
}

export function scoreVisualNeed(params: {
  role: BeatRole;
  spoken: string;
  isFirst: boolean;
  consecutiveFaceSec: number;
}): { score: number; mode: VisualMode } {
  const { role, spoken, isFirst, consecutiveFaceSec } = params;
  let score = 0;
  const text = spoken.toLowerCase();

  // Rule 1: Abstract concepts
  if (/\b(algorithm|architecture|database|workflow|pipeline|ai|system|strategy|concept)\b/i.test(text)) score += 1;
  // Rule 2: Numbers, processes, comparisons, lists
  if (/\b(\d+|step|versus|vs|list|compare|first|then)\b/i.test(text)) score += 1;
  // Rule 3: Pacing limit (if face was on screen > 3.5s in snappy mode)
  if (consecutiveFaceSec >= 3.5) score += 1;
  // Rule 4: Emotional story / personal
  if (role === "STORY" || /\b(i felt|i remember|honestly|in my heart)\b/i.test(text)) score -= 1;
  // Rule 5: First 1.2s hook needs face first
  if (isFirst) score -= 1;

  score = Math.max(0, Math.min(3, score));

  let mode: VisualMode;
  if (score === 0) {
    mode = "A_ROLL";
  } else if (score === 1) {
    mode = role === "CLAIM" || role === "EMPHASIS" ? "TEXT_BEHIND" : "A_ROLL_PUNCH";
  } else {
    // Score >= 2
    if (role === "PROCESS" || role === "STAT") {
      mode = "B_ROLL_FULL";
    } else if (role === "COMPARE" || role === "LIST") {
      mode = "SPLIT";
    } else {
      mode = "ANIM_BEHIND";
    }
  }

  return { score, mode };
}

export function normalizeSpokenPhrase(raw: string): string {
  return raw
    .replace(/\bsinking\s+sound/gi, "Syncing Sound")
    .replace(/\bsinking\b/gi, "Syncing")
    .replace(/\ba\s+hour\b/gi, "1 Hour")
    .replace(/\ban\s+hour\b/gi, "1 Hour")
    .replace(/\ba\s+minute\b/gi, "1 Minute")
    .replace(/\bzero\s+edits?\b/gi, "Zero Edits")
    .trim();
}

export function inferIconKey(text: string): IconKey {
  const lower = text.toLowerCase();
  if (/\b(cut|cutting|trim|trimming|silence|silences|retake|retakes|slice)\b/.test(lower)) {
    return "scissors";
  }
  if (/\b(caption|captions|subtitle|subtitles|text|words|script)\b/.test(lower)) {
    return "captions";
  }
  if (/\b(sound|audio|sfx|effects|music|voice|syncing|sinking)\b/.test(lower)) {
    return "sound";
  }
  if (/\b(animat\w+|motion|visual\w*|graphics|effects|b-roll)\b/.test(lower)) {
    return "sparkles";
  }
  if (/\b(minute|minutes|hour|hours|second|seconds|time|fast|slow|spend)\b/.test(lower)) {
    return "clock";
  }
  if (/\b(build|building|launch|create|creating|zero|future)\b/.test(lower)) {
    return "rocket";
  }
  if (/\b(change|instant|magic|auto|ai|click|clicks)\b/.test(lower)) {
    return "zap";
  }
  return "check";
}

export function buildCleanHeadline(spoken: string, fallback = "KEY INSIGHT"): string {
  const normalized = normalizeSpokenPhrase(spoken);
  const tokens = normalized
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t.toLowerCase()));
  if (tokens.length === 0) return fallback.toUpperCase();
  return tokens.slice(0, 3).join(" ").toUpperCase();
}

export function extractMetricFromClause(clause: string, fallbackLabel: string): {
  metric: string;
  label: string;
  barPct: number;
} {
  const norm = normalizeSpokenPhrase(clause);
  const lower = norm.toLowerCase();

  const numUnitMatch = norm.match(
    /\b(1|2|3|4|5|10|30|60|one|two|three|four|five|ten|thirty|a|an)\s+(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|clicks?|steps?|x)\b/i
  );
  if (numUnitMatch) {
    const wordToNum: Record<string, string> = {
      a: "1",
      an: "1",
      one: "1",
      two: "2",
      three: "3",
      four: "4",
      five: "5",
      ten: "10",
      thirty: "30",
    };
    const num = wordToNum[numUnitMatch[1].toLowerCase()] || numUnitMatch[1].toUpperCase();
    const rawUnit = numUnitMatch[2].toUpperCase();
    const unit = rawUnit
      .replace(/^MINUTES?$/, "MIN")
      .replace(/^SECONDS?$/, "SEC")
      .replace(/^HOURS?$/, "HOUR");
    const isLong = /HOUR|DAY/i.test(unit) || Number(num) >= 15;
    const actionVerb =
      norm
        .replace(numUnitMatch[0], "")
        .replace(/\b(so|but|takes?|took|it|is|in|a|an|the)\b/gi, " ")
        .trim() || fallbackLabel;
    return {
      metric: `${num} ${unit}`,
      label: buildCleanHeadline(actionVerb, fallbackLabel),
      barPct: isLong ? 92 : 18,
    };
  }

  if (/\bmore\s+time\b/i.test(lower)) {
    const focus = buildCleanHeadline(
      norm.replace(/\b(creators?|spend|more|time|in)\b/gi, " "),
      "EDITING"
    );
    return {
      metric: `85% ${focus}`,
      label: "MORE TIME SPENT",
      barPct: 86,
    };
  }

  const clean = buildCleanHeadline(norm, fallbackLabel);
  return {
    metric: clean,
    label: fallbackLabel,
    barPct: 24,
  };
}

export function buildSceneDialoguePlan(
  sceneWords: WordItem[],
  spokenRef: string,
  rawHeadline: string | undefined,
  sceneStart: number,
  sceneEnd: number
): {
  visualKind: "contrast_comparison" | "step_stack" | "concept_spotlight";
  headlineText: string;
  subLabel: string;
  contrast?: SpokenContrastPlan;
  steps: SpokenStepBeat[];
  faceCallouts: FaceSpaceCallout[];
} {
  const wordsList: WordItem[] =
    sceneWords.length > 0
      ? sceneWords
      : spokenRef
          .split(/\s+/)
          .filter(Boolean)
          .map((w, i, arr) => {
            const dur = Math.max(0.5, sceneEnd - sceneStart);
            const step = dur / Math.max(1, arr.length);
            return {
              word: w,
              start: +(sceneStart + i * step).toFixed(2),
              end: +(sceneStart + (i + 1) * step).toFixed(2),
            };
          });

  const fullText = normalizeSpokenPhrase(
    wordsList.map((w) => w.word).join(" ") || spokenRef
  );

  const pivotIdx = wordsList.findIndex((w, idx) => {
    if (idx < 2 || idx >= wordsList.length - 1) return false;
    const lw = w.word.toLowerCase().replace(/[^a-z]/g, "");
    return lw === "but" || lw === "rather" || lw === "instead" || lw === "versus" || lw === "vs" || lw === "while";
  });

  const hasContrastSignal =
    pivotIdx !== -1 ||
    (/\b(minute|minutes|second|seconds)\b/i.test(fullText) &&
      /\b(hour|hours|day|days)\b/i.test(fullText)) ||
    /\bmore\s+time\b.*\b(than|creating|filming)\b/i.test(fullText);

  if (hasContrastSignal && wordsList.length >= 4) {
    const splitAt =
      pivotIdx !== -1 ? pivotIdx : Math.max(2, Math.floor(wordsList.length / 2));
    const partAWords = wordsList.slice(0, splitAt);
    const partBWords = wordsList.slice(splitAt);

    const partAText = partAWords.map((w) => w.word).join(" ");
    const partBText = partBWords
      .map((w) => w.word)
      .join(" ")
      .replace(/^(but|rather\s+than|instead\s+of|versus|vs)\s+/i, "");

    const infoA = extractMetricFromClause(partAText, "PART 1");
    const infoB = extractMetricFromClause(partBText, "PART 2");

    const partATime = partAWords[0]?.start ?? sceneStart;
    const partBTime = partBWords[0]?.start ?? +(sceneStart + (sceneEnd - sceneStart) * 0.5).toFixed(2);

    const contrastPlan: SpokenContrastPlan = {
      headerLabel:
        rawHeadline && rawHeadline.length <= 34
          ? rawHeadline.toUpperCase()
          : `${infoA.metric} VS ${infoB.metric}`,
      partALabel: infoA.label,
      partAMetric: infoA.metric,
      partASub: normalizeSpokenPhrase(partAText),
      partATime,
      partABarPct: infoA.barPct,
      partBLabel: infoB.label,
      partBMetric: infoB.metric,
      partBSub: normalizeSpokenPhrase(partBText),
      partBTime,
      partBBarPct: infoB.barPct === infoA.barPct ? 88 : infoB.barPct,
    };

    const faceCallouts: FaceSpaceCallout[] = [
      {
        id: "callout-contrast-a",
        badge: infoA.label,
        title: infoA.metric,
        subtitle: normalizeSpokenPhrase(partAText),
        iconKey: inferIconKey(partAText),
        triggerTime: partATime,
        endTime: partBTime,
      },
      {
        id: "callout-contrast-b",
        badge: infoB.label,
        title: infoB.metric,
        subtitle: normalizeSpokenPhrase(partBText),
        iconKey: inferIconKey(partBText),
        triggerTime: partBTime,
        endTime: sceneEnd,
      },
    ];

    return {
      visualKind: "contrast_comparison",
      headlineText: contrastPlan.headerLabel,
      subLabel: `${infoA.metric} → ${infoB.metric}`,
      contrast: contrastPlan,
      steps: [],
      faceCallouts,
    };
  }

  const actionAnchorRegex =
    /\b(cutting|adding|creating|syncing|sinking|trimming|removing|building|filming|editing|writing|uploading|rendering|exporting|generating|fixing)\b/i;

  const anchorIndices: number[] = [];
  wordsList.forEach((w, idx) => {
    const cleanW = w.word.replace(/[^a-zA-Z]/g, "");
    if (actionAnchorRegex.test(cleanW)) {
      if (anchorIndices.length === 0 || idx - anchorIndices[anchorIndices.length - 1] >= 2) {
        anchorIndices.push(idx);
      }
    }
  });

  if (anchorIndices.length >= 2) {
    const steps: SpokenStepBeat[] = anchorIndices.map((startIdx, i) => {
      const nextIdx =
        i < anchorIndices.length - 1 ? anchorIndices[i + 1] : wordsList.length;
      const slice = wordsList.slice(startIdx, nextIdx);
      const rawPhrase = normalizeSpokenPhrase(slice.map((w) => w.word).join(" "));
      const cleanLabel = rawPhrase
        .replace(/[^a-zA-Z0-9\s-]/g, "")
        .split(/\s+/)
        .slice(0, 3)
        .join(" ")
        .toUpperCase();
      const triggerTime = slice[0]?.start ?? sceneStart;
      const endTime = slice[slice.length - 1]?.end ?? sceneEnd;

      return {
        id: `step-${i + 1}-${triggerTime}`,
        label: cleanLabel || `STEP ${i + 1}`,
        subText: rawPhrase,
        iconKey: inferIconKey(rawPhrase),
        triggerTime,
        endTime,
      };
    });

    const faceCallouts: FaceSpaceCallout[] = steps.map((st, idx) => ({
      id: `face-step-${idx + 1}`,
      badge: `STEP 0${idx + 1} • LIVE`,
      title: st.label,
      subtitle: st.subText,
      iconKey: st.iconKey,
      triggerTime: st.triggerTime,
      endTime: idx < steps.length - 1 ? steps[idx + 1].triggerTime : sceneEnd,
    }));

    return {
      visualKind: "step_stack",
      headlineText:
        rawHeadline && rawHeadline.length <= 32
          ? rawHeadline.toUpperCase()
          : `${steps.length} WORKFLOW STEPS`,
      subLabel: "SYNCED TO SPOKEN DIALOGUE",
      steps,
      faceCallouts,
    };
  }

  const contentWords = wordsList.filter(
    (w) => w.word.replace(/[^a-zA-Z0-9]/g, "").length >= 3 && !STOP_WORDS.has(w.word.toLowerCase())
  );

  const steps: SpokenStepBeat[] = [];
  const faceCallouts: FaceSpaceCallout[] = [];

  if (wordsList.length >= 6 && contentWords.length >= 2) {
    const punchStartIdx = Math.max(1, wordsList.length - 3);
    const setupSlice = wordsList.slice(0, punchStartIdx);
    const punchSlice = wordsList.slice(punchStartIdx);

    const setupPhrase = normalizeSpokenPhrase(setupSlice.map((w) => w.word).join(" "));
    const punchPhrase = normalizeSpokenPhrase(punchSlice.map((w) => w.word).join(" "));

    const setupTitle = buildCleanHeadline(setupPhrase, "THE CONTEXT");
    const punchTitle = buildCleanHeadline(
      punchPhrase,
      rawHeadline || "KEY TAKEAWAY"
    );

    const setupTime = setupSlice[0]?.start ?? sceneStart;
    const punchTime = punchSlice[0]?.start ?? +(sceneStart + (sceneEnd - sceneStart) * 0.55).toFixed(2);

    steps.push(
      {
        id: `beat-setup-${setupTime}`,
        label: setupTitle,
        subText: setupPhrase,
        iconKey: inferIconKey(setupPhrase),
        triggerTime: setupTime,
        endTime: punchTime,
      },
      {
        id: `beat-punch-${punchTime}`,
        label: punchTitle,
        subText: punchPhrase,
        iconKey: inferIconKey(punchPhrase),
        triggerTime: punchTime,
        endTime: sceneEnd,
      }
    );

    faceCallouts.push(
      {
        id: `face-setup-${setupTime}`,
        badge: "LIVE CONTEXT",
        title: setupTitle,
        subtitle: setupPhrase,
        iconKey: inferIconKey(setupPhrase),
        triggerTime: setupTime,
        endTime: punchTime,
      },
      {
        id: `face-punch-${punchTime}`,
        badge: "KEY POINT",
        title: punchTitle,
        subtitle: fullText,
        iconKey: inferIconKey(punchPhrase),
        triggerTime: punchTime,
        endTime: sceneEnd,
      }
    );
  } else {
    const cleanTitle =
      rawHeadline && rawHeadline.split(/\s+/).length <= 5
        ? normalizeSpokenPhrase(rawHeadline).toUpperCase()
        : buildCleanHeadline(fullText, "KEY INSIGHT");
    const firstWordTime = wordsList[0]?.start ?? sceneStart;

    steps.push({
      id: `beat-single-${firstWordTime}`,
      label: cleanTitle,
      subText: fullText,
      iconKey: inferIconKey(fullText),
      triggerTime: firstWordTime,
      endTime: sceneEnd,
    });

    faceCallouts.push({
      id: `face-single-${firstWordTime}`,
      badge: "ON CAMERA FOCUS",
      title: cleanTitle,
      subtitle: fullText,
      iconKey: inferIconKey(fullText),
      triggerTime: firstWordTime,
      endTime: sceneEnd,
    });
  }

  const finalHeadline =
    rawHeadline && rawHeadline.split(/\s+/).length <= 5
      ? normalizeSpokenPhrase(rawHeadline).toUpperCase()
      : buildCleanHeadline(fullText, "KEY INSIGHT");

  return {
    visualKind: "concept_spotlight",
    headlineText: finalHeadline,
    subLabel: fullText,
    steps,
    faceCallouts,
  };
}

export function resolveActivePalette(
  paletteChoice: PaletteId,
  topic: string,
  editPlan: any
): VisualPalette {
  if (paletteChoice !== "auto") {
    return PALETTES[paletteChoice];
  }
  const combined = `${topic || ""} ${editPlan?.title || ""} ${editPlan?.notes || ""}`.toLowerCase();
  if (/\b(gold|wealth|rich|luxury|invest|finance)\b/.test(combined)) return PALETTES.emerald_gold;
  if (/\b(minimal|apple|pro|clean|monochrome|slate)\b/.test(combined)) return PALETTES.titanium_minimal;
  if (/\b(blue|cyber|tech|saas|ocean|sky)\b/.test(combined)) return PALETTES.cyber_blue;
  if (/\b(green|emerald|money|growth|wealth|forest)\b/.test(combined)) return PALETTES.emerald_growth;
  if (/\b(purple|violet|magic|royal|indigo|neon)\b/.test(combined)) return PALETTES.royal_violet;
  if (/\b(dark|midnight|black|obsidian|night)\b/.test(combined)) return PALETTES.midnight_neon;
  return PALETTES.editorial_warm;
}

export function extractWordsFromPlan(editPlan: any, beats: any[] = []): WordItem[] {
  if (
    editPlan?.editedTranscript &&
    Array.isArray(editPlan.editedTranscript) &&
    editPlan.editedTranscript.length > 0
  ) {
    const list: WordItem[] = [];
    for (const seg of editPlan.editedTranscript) {
      for (const w of seg.words || []) {
        list.push({
          word: w.word,
          start: typeof w.editedStart === "number" ? w.editedStart : w.start ?? 0,
          end: typeof w.editedEnd === "number" ? w.editedEnd : w.end ?? 0.2,
        });
      }
    }
    if (list.length > 0) return list;
  }

  if (Array.isArray(editPlan?.editWords) && editPlan.editWords.length > 0) {
    const list: WordItem[] = editPlan.editWords
      .filter((w: any) => w && (w.word || w.text))
      .map((w: any) => ({
        word: String(w.word || w.text || "").trim(),
        start: typeof w.start === "number" ? w.start : 0,
        end: typeof w.end === "number" ? w.end : (typeof w.start === "number" ? w.start + 0.25 : 0.25),
      }))
      .filter((w: WordItem) => w.word.length > 0);
    if (list.length > 0) return list;
  }

  if (editPlan?.transcript && Array.isArray(editPlan.transcript)) {
    const list: WordItem[] = [];
    for (const seg of editPlan.transcript) {
      for (const w of seg.words || []) {
        list.push({
          word: w.word,
          start: w.start ?? 0,
          end: w.end ?? 0.2,
        });
      }
    }
    if (list.length > 0) return list;
  }

  if (Array.isArray(editPlan?.captions) && editPlan.captions.length > 0) {
    const capWords: WordItem[] = [];
    for (const cap of editPlan.captions) {
      const tokens = Array.isArray(cap.words)
        ? cap.words.map((x: any) => (typeof x === "string" ? x : String(x?.word || x?.text || ""))).filter(Boolean)
        : String(cap.text || "").split(/\s+/).filter(Boolean);
      const cStart = Number(cap.start || 0);
      const cEnd = Math.max(cStart + 0.2, Number(cap.end || cStart + Math.max(0.6, tokens.length * 0.28)));
      const step = tokens.length > 0 ? (cEnd - cStart) / tokens.length : 0.3;
      tokens.forEach((tok: string, idx: number) => {
        capWords.push({
          word: tok,
          start: +(cStart + idx * step).toFixed(2),
          end: +(cStart + (idx + 1) * step).toFixed(2),
        });
      });
    }
    if (capWords.length > 0) return capWords;
  }

  const fallbackWords: WordItem[] = [];
  let cursor = 0;
  for (const b of beats) {
    const bStart = typeof b.start === "number" ? b.start : cursor;
    const bDur = b.durNum || 2.5;
    const tokens = String(b.script || b.text || "")
      .split(/\s+/)
      .filter(Boolean);
    const wDur = tokens.length > 0 ? bDur / tokens.length : 0.3;
    tokens.forEach((tok, idx) => {
      fallbackWords.push({
        word: tok,
        start: +(bStart + idx * wDur).toFixed(2),
        end: +(bStart + (idx + 1) * wDur).toFixed(2),
      });
    });
    cursor = bStart + bDur;
  }
  return fallbackWords;
}

export function buildExplainerScenes(
  duration: number,
  editPlan: any,
  words: WordItem[],
  beats: any[] = [],
  topic = "",
  galleryClips: GalleryClipItem[] = []
): SceneSegment[] {
  const effectiveGalleryClips: GalleryClipItem[] =
    galleryClips && galleryClips.length > 0
      ? galleryClips
      : Array.isArray(editPlan?.galleryClips)
      ? editPlan.galleryClips
      : [];
  const usedGalleryClipIds = new Set<string>();
  const totalDur = Math.max(duration, editPlan?.cleanDuration || 10);
  const rawSegs: any[] = editPlan?.visualSegments || [];
  const isCutoutTemplate =
    editPlan?.templateId === "cutout" || editPlan?.templateId === "samCutoutExplainer";
  const isGalleryTemplate =
    editPlan?.templateId === "gallery" || editPlan?.templateId === "galleryBroll";
  const isClayTemplate =
    editPlan?.templateId === "clay3d" || /\b(clay|clay3d|claymation|plasticine)\b/i.test(`${editPlan?.templateId || ""} ${topic || ""}`);
  const samBox = editPlan?.samBox || {
    normX: 0.08,
    normY: 0.08,
    normW: 0.84,
    normH: 0.86,
  };
  const samCutoutUrl =
    editPlan?.samCutoutUrl ||
    (editPlan as any)?.resolvedAssets?.speaker_cutout ||
    (isCutoutTemplate && editPlan?.runId ? `/assets/${editPlan.runId}/speaker_cutout.png` : undefined);
  const samTrackUrl =
    samBox?.trackUrl ||
    (editPlan as any)?.resolvedAssets?.sam_track ||
    (isCutoutTemplate && editPlan?.runId ? `/assets/${editPlan.runId}/sam_track.json` : undefined);
  if (samBox && samTrackUrl && !samBox.trackUrl) {
    samBox.trackUrl = samTrackUrl;
  }

  if (rawSegs.length >= 1) {
    let consecutiveFaceSec = 0;
    let fullScreenCutawayCount = 0;
    const maxFullScreenCutaways = Math.max(1, Math.min(2, Math.floor(totalDur / 14)));
    let lastVisualMode: VisualMode | null = null;
    let lastShotType: SceneSegment["shotType"] | null = null;

    return rawSegs.map((s, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === rawSegs.length - 1 && rawSegs.length >= 3;

      // Ensure seamless contiguous time boundaries so there are zero frame gaps or boundary flickers
      const prevEnd = idx > 0 ? (typeof rawSegs[idx - 1].end === "number" ? rawSegs[idx - 1].end : 0) : 0;
      const sStart = idx === 0 ? 0 : Math.max(prevEnd, typeof s.start === "number" ? s.start : prevEnd);
      const nextStart = idx < rawSegs.length - 1 && typeof rawSegs[idx + 1].start === "number" ? rawSegs[idx + 1].start : totalDur;
      const sEnd = idx === rawSegs.length - 1 ? totalDur : Math.max(sStart + 0.1, typeof s.end === "number" ? Math.min(nextStart, s.end) : nextStart);
      const segDuration = sEnd - sStart;

      const sceneWords = words.filter(
        (w) => w.start >= sStart - 0.12 && w.start < sEnd + 0.05
      );
      const segWordsText = sceneWords.map((w) => w.word).join(" ");
      // Prioritize the actual spoken words in this timestamp window over any hallucinated spokenReference!
      const spokenRef = segWordsText || s.spokenReference || topic;

      // Discard hallucinated headline if it shares zero words with what's actually spoken
      let headlineCandidate = s.headlineText;
      if (headlineCandidate && segWordsText) {
        const segTokens = new Set(
          segWordsText.toLowerCase().split(/\s+/).map((w: string) => w.replace(/[^a-z0-9]/g, ""))
        );
        const headTokens = headlineCandidate
          .toLowerCase()
          .split(/\s+/)
          .map((w: string) => w.replace(/[^a-z0-9]/g, ""))
          .filter((w: string) => w.length > 2);
        const hasOverlap = headTokens.some((t: string) => segTokens.has(t));
        if (!hasOverlap && headTokens.length > 0) {
          headlineCandidate = undefined;
        }
      }

      const plan = buildSceneDialoguePlan(
        sceneWords,
        spokenRef,
        headlineCandidate,
        sStart,
        sEnd
      );

      // Apply reel-visual-director Role Classification & Visual Scoring
      const beatRole = classifyBeatRole(spokenRef, isFirst, isLast);
      const { score: visualScore, mode: initialMode } = scoreVisualNeed({
        role: beatRole,
        spoken: spokenRef,
        isFirst,
        consecutiveFaceSec,
      });

      let visualMode: VisualMode = initialMode;

      // Hard Rules from reel-visual-director:
      // 1. First beat is never B_ROLL_FULL (viewer needs face eye contact for the first ~1.2s)
      if (isFirst && visualMode === "B_ROLL_FULL") {
        visualMode = "A_ROLL_PUNCH";
      }
      // 2. Never same mode three times in a row
      if (lastVisualMode === visualMode && visualMode === "B_ROLL_FULL") {
        visualMode = "ANIM_BEHIND";
      }
      // 3. Always return to face after B_ROLL_FULL
      if (lastVisualMode === "B_ROLL_FULL" && visualMode === "B_ROLL_FULL") {
        visualMode = "A_ROLL_PUNCH";
      }

      const storyArchetype = inferStoryVisualArchetype(
        spokenRef,
        s.motionIntent,
        plan.headlineText,
        s.technique
      );

      // Map VisualMode to runtime shotType:
      let resolvedShotType: SceneSegment["shotType"] = "fullscreen_speaker";

      // ONLY match gallery clips/images when the Gallery Template is explicitly selected or s.assetUrl is present!
      const matchedGalleryClip = s.assetUrl
        ? { id: s.id, name: s.galleryClipName || "Gallery clip", url: s.assetUrl, kind: s.galleryClipKind || "video", tags: [] }
        : isGalleryTemplate
        ? matchGalleryClipForScene(
            spokenRef,
            plan.headlineText,
            effectiveGalleryClips,
            usedGalleryClipIds,
            idx,
            !isFirst
          )
        : undefined;

      const hasDirectMedia = Boolean(s.assetUrl || (isGalleryTemplate && matchedGalleryClip));

      // An explicitly recreated scene is a user-directed graphic, not a beat that
      // should be reclassified back into the generic face/phone animation template.
      const hasWonderRecipe =
        s.layoutType === "broll_takeover" &&
        s.technique === "procedural_graphic" &&
        s.visualRecipe &&
        Array.isArray(s.visualRecipe.objects) &&
        s.visualRecipe.objects.length > 0;

      if (hasWonderRecipe) {
        resolvedShotType = "fullscreen_animation";
      } else if (isCutoutTemplate) {
        // Cutout workflow:
        // When visual score >= 2 or template demands graphic, use SAM 3.1 cutout in bottom-left over animation!
        if (visualMode === "ANIM_BEHIND" || visualMode === "SPLIT" || visualMode === "TEXT_BEHIND") {
          resolvedShotType = "sam_cutout";
        } else if (visualMode === "B_ROLL_FULL") {
          resolvedShotType = isFirst ? "sam_cutout" : "fullscreen_animation";
        } else if (visualScore >= 1) {
          resolvedShotType = "sam_cutout";
        } else {
          resolvedShotType = "fullscreen_speaker";
        }
      } else {
        // Yapping Style / Story Explainer workflow (NO CUTOUTS, HIGH FACE VALUE):
        // 80–85% of the video stays on the speaker's face ("fullscreen_speaker") with dynamic
        // script-driven pop-up motions around the face. Full-screen animation cutaways ONLY happen
        // on 1–2 climax beats after at least 6s of face time, and each cutaway is capped at 3.2s max!
        const isAiCutaway =
          s.layoutType === "broll_takeover" ||
          s.technique === "ui_mockup" ||
          s.technique === "animated_diagram" ||
          s.technique === "procedural_graphic";

        if (
          !isFirst &&
          !isLast &&
          hasDirectMedia &&
          lastShotType !== "fullscreen_animation" &&
          consecutiveFaceSec >= 6.0 &&
          fullScreenCutawayCount < maxFullScreenCutaways &&
          (isAiCutaway || visualMode === "B_ROLL_FULL" || visualScore >= 2)
        ) {
          resolvedShotType = "fullscreen_animation";
        } else {
          resolvedShotType = "fullscreen_speaker";
        }
      }

      // Cap any full-screen animation cutaway in Yapping Style to a punchy 3.2s burst window!
      const cutawayDur = Math.min(segDuration, 3.2);
      const cutawayWindow =
        resolvedShotType === "fullscreen_animation" && !isCutoutTemplate && !isGalleryTemplate
          ? {
              start: sStart,
              end: +(sStart + cutawayDur).toFixed(2),
            }
          : undefined;

      // Update consecutive face duration tracker
      if (resolvedShotType === "fullscreen_speaker") {
        consecutiveFaceSec += segDuration;
      } else {
        fullScreenCutawayCount++;
        // Any remaining time after the 3.2s cutaway window returns to the speaker's face
        consecutiveFaceSec = Math.max(0, segDuration - cutawayDur);
      }

      const yappingPopups = buildYappingPopupsForScene(
        sceneWords,
        spokenRef,
        sStart,
        sEnd,
        s.motionIntent || "",
        plan.headlineText,
        idx
      );

      lastVisualMode = visualMode;
      lastShotType = resolvedShotType;

      return {
        id: s.id || `scene-${idx + 1}`,
        start: sStart,
        end: sEnd,
        shotType: resolvedShotType,
        visualKind: plan.visualKind,
        storyArchetype,
        visualRecipe:
          s.visualRecipe && Array.isArray(s.visualRecipe.objects)
            ? s.visualRecipe
            : isClayTemplate
            ? {
                style: "clay_3d" as const,
                palette: ["#2A1F18", "#F59E0B", "#FDE68A"],
                objects: [
                  { label: plan.headlineText || "CLAY HERO", shape: "circle" as const, motion: "pulse" as const, position: "center" as const },
                  { label: spokenRef.slice(0, 22) || "STORY BEAT", shape: "rect" as const, motion: "rise" as const, position: "lower-right" as const },
                ],
              }
            : undefined,
        technique: s.technique,
        // Recreated Wonder scenes stay full-screen for their whole timeline segment.
        ...(hasWonderRecipe
          ? { shotType: "fullscreen_animation" as const, cutawayWindow: undefined }
          : {}),
        motionIntent: s.motionIntent,
        ...(!hasWonderRecipe ? { cutawayWindow } : {}),
        yappingPopups,
        beatRole,
        visualMode,
        visualScore,
        spokenReference: spokenRef,
        headlineText: plan.headlineText,
        subLabel: plan.subLabel,
        contrast: plan.contrast,
        steps: plan.steps,
        faceCallouts: plan.faceCallouts,
        assetUrl: matchedGalleryClip?.url,
        galleryClipName: matchedGalleryClip?.name,
        galleryClipKind: matchedGalleryClip?.kind,
        assetStart: s.assetStart,
        assetDuration: s.assetDuration,
        cameraZoom: (() => {
          const explicit = Number(s.cameraZoom ?? s.zoomScale ?? s.zoom);
          if (Number.isFinite(explicit) && explicit >= 1.0) return Math.min(1.25, explicit);
          const YAPPING_PUNCH = [1.0, 1.15, 1.04, 1.18, 1.0, 1.13];
          return visualMode === "A_ROLL_PUNCH" ? (idx % 2 === 0 ? 1.14 : 1.18) : YAPPING_PUNCH[idx % YAPPING_PUNCH.length];
        })(),
        cameraPacing: Array.isArray(s.cameraPacing) ? s.cameraPacing : undefined,
        animationLeadInSec:
          typeof s.animationLeadInSec === "number"
            ? Math.min(0.2, s.animationLeadInSec)
            : resolvedShotType === "sam_cutout"
            ? 0.15
            : undefined,
        cutoutMode: s.cutoutMode,
        samCutoutUrl,
        samTrackUrl,
        samBox,
      };
    });
  }

  const numScenes = Math.max(3, Math.min(6, Math.ceil(totalDur / 3.5)));
  const sliceDur = totalDur / numScenes;
  const cutoutShotSequence: SceneSegment["shotType"][] = [
    "sam_cutout",
    "sam_cutout",
    "fullscreen_animation",
    "sam_cutout",
    "fullscreen_speaker",
  ];

  return Array.from({ length: numScenes }).map((_, idx) => {
    const sStart = +(idx * sliceDur).toFixed(2);
    const sEnd = +((idx + 1) * sliceDur).toFixed(2);
    const sceneWords = words.filter(
      (w) => w.start >= sStart - 0.1 && w.start < sEnd + 0.05
    );
    const spokenText =
      sceneWords.map((w) => w.word).join(" ") ||
      beats[idx]?.script ||
      topic ||
      `Scene ${idx + 1}`;

    const plan = buildSceneDialoguePlan(
      sceneWords,
      spokenText,
      beats[idx]?.headline || beats[idx]?.label,
      sStart,
      sEnd
    );
    const storyArchetype = inferStoryVisualArchetype(spokenText, "", plan.headlineText, "");

    const matchedGalleryClip = beats[idx]?.assetUrl
      ? { id: beats[idx].id || `gallery-${idx}`, name: beats[idx].galleryClipName || "Gallery clip", url: beats[idx].assetUrl, kind: beats[idx].galleryClipKind || "video", tags: [] }
      : isGalleryTemplate
      ? matchGalleryClipForScene(
          spokenText,
          plan.headlineText,
          effectiveGalleryClips,
          usedGalleryClipIds,
          idx,
          idx > 0
        )
      : undefined;

    let shotType: SceneSegment["shotType"] = isCutoutTemplate
      ? cutoutShotSequence[idx % cutoutShotSequence.length]
      : Boolean(matchedGalleryClip || beats[idx]?.assetUrl) && idx === 2
      ? "fullscreen_animation"
      : "fullscreen_speaker";

    const cutawayWindow =
      shotType === "fullscreen_animation" && !isCutoutTemplate && !isGalleryTemplate
        ? {
            start: sStart,
            end: +(sStart + Math.min(sliceDur, 3.2)).toFixed(2),
          }
        : undefined;

    const yappingPopups = buildYappingPopupsForScene(
      sceneWords,
      spokenText,
      sStart,
      sEnd,
      "",
      plan.headlineText,
      idx
    );

    return {
      id: `auto-scene-${idx + 1}`,
      start: sStart,
      end: sEnd,
      shotType,
      visualKind: plan.visualKind,
      storyArchetype,
      visualRecipe: beats[idx]?.visualRecipe,
      cutawayWindow,
      yappingPopups,
      spokenReference: spokenText,
      headlineText: plan.headlineText,
      subLabel: plan.subLabel,
      contrast: plan.contrast,
      steps: plan.steps,
      faceCallouts: plan.faceCallouts,
      assetUrl: matchedGalleryClip?.url,
      galleryClipName: matchedGalleryClip?.name,
      galleryClipKind: matchedGalleryClip?.kind,
      assetStart: beats[idx]?.assetStart,
      assetDuration: beats[idx]?.assetDuration,
      cameraZoom: [1.0, 1.15, 1.04, 1.18, 1.0, 1.13][idx % 6],
      animationLeadInSec: shotType === "sam_cutout" ? (idx === 0 ? 0.75 : 0.45) : undefined,
      samCutoutUrl,
      samTrackUrl,
      samBox,
    };
  });
}

// ============================================================================
// DETERMINISTIC 1080×1920 2D CANVAS COMPOSITOR (100% PREVIEW & MP4 PARITY)
// ============================================================================

