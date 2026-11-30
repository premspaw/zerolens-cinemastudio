// ─── SHARED VOICE RULES ─────────────────────────────────────────────────────
// Injected into EVERY prompt that generates or regenerates dialogue.
// This ensures tone NEVER drifts back to "ad voice" on any code path.
const VOICE_RULES_BLOCK = `
VOICE AUTHENTICITY:
- Write speakable dialogue that sounds like one specific person thinking aloud to a friend. Use contractions and varied sentence lengths where they fit; never force slang, fillers, stumbles, or polished ad-copy cadence.
- Keep each sentence easy to say in one breath. Use one or two purposeful pauses across a 15-second clip, not a pause after every phrase.
- Avoid generic ad language and empty superlatives. Do not force "literally", "obsessed", "game changer", "premium", or "revolutionary".
- Do not invent personal use, a testimonial, a result, a statistic, a review, scarcity, a discount, medical claims, or product facts. Use only details present in the brief or visible in supplied product information. If no proof is supplied, frame the line as an observation or intended use, not a proven result.
- Follow the selected tone, language, niche, and creator context without copying stock example lines. Keep the creator's voice consistent across every clip.
- End with a low-pressure CTA only when the brief calls for one; match the real destination or offer supplied by the user. Never invent a promo, booking link, or "link in bio".
`;

// ─── LANGUAGE-AWARE WORD COUNT ───────────────────────────────────────────────
function getWordRange(language: string, isOmni: boolean, sceneCount: number, isMultiShot: boolean, clipDurations?: number[]): string {
  const lang = language.toLowerCase();
  const isDravidian = ['kannada', 'tamil', 'telugu', 'malayalam'].some(l => lang.includes(l));
  const isHindi = lang.includes('hindi') || lang.includes('urdu');
  if (isOmni) {
    const rate = isDravidian
      ? { minPerSec: 1.45, targetPerSec: 1.65, maxPerSec: 1.8, pace: 'about 1.6 words per second' }
      : isHindi
        ? { minPerSec: 1.6, targetPerSec: 1.8, maxPerSec: 1.95, pace: 'about 1.8 words per second' }
        : { minPerSec: 1.7, targetPerSec: 1.9, maxPerSec: 2.1, pace: 'about 1.9 words per second' };
    const durations = clipDurations && clipDurations.length === sceneCount
      ? clipDurations
      : Array.from({ length: sceneCount }, () => 15);
    const totalSec = durations.reduce((sum, sec) => sum + sec, 0);
    const totalTarget = Math.round(totalSec * rate.targetPerSec);
    const uniqueDurations = Array.from(new Set(durations));
    const perClipDesc = uniqueDurations.length === 1
      ? `For EACH ${uniqueDurations[0]}-second clip, write ${Math.round(uniqueDurations[0] * rate.minPerSec)}-${Math.round(uniqueDurations[0] * rate.maxPerSec)} spoken words, aiming near ${Math.round(uniqueDurations[0] * rate.targetPerSec)} (${rate.pace}).`
      : `Match each clip's spoken word count to its duration (${rate.pace}): ${durations.map((sec, idx) => `Scene ${idx + 1} (${sec}s): ${Math.round(sec * rate.minPerSec)}-${Math.round(sec * rate.maxPerSec)} words`).join('; ')}.`;
    return `${perClipDesc} This is a hard pacing ceiling, not a quota to fill: a shorter line is better than rushed speech. Across ${sceneCount} clip(s) (${totalSec}s total), aim for about ${totalTarget} spoken words total. Leave 1-2 seconds for natural breaths, product action, and finishing the sentence. Count only spoken dialogue, not visual cues, labels, or timestamps.`;
  }
  if (isMultiShot) {
    if (isDravidian) return `For each 8-second scene, aim for 15-18 spoken words (about 2.0 words/sec); total about ${sceneCount * 16}.`;
    if (isHindi) return `For each 8-second scene, aim for 17-20 spoken words (about 2.2 words/sec); total about ${sceneCount * 18}.`;
    return `For each 8-second scene, aim for 20-24 spoken words (about 2.5 words/sec); total about ${sceneCount * 22}.`;
  }
  if (isDravidian) return `For each 8-second scene, aim for 16-18 spoken words; total about ${sceneCount * 17}.`;
  if (isHindi) return `For each 8-second scene, aim for 19-21 spoken words; total about ${sceneCount * 20}.`;
  return `For each 8-second scene, aim for 22-24 spoken words; total about ${sceneCount * 23}.`;
}

// ─── TIMESTAMP HELPER ────────────────────────────────────────────────────────
// Generates full timestamp examples for ANY scene count using the selected
// Script Format's scene labels so every format follows its own beat structure.
function resolveFormatSceneLabel(index: number, sceneCount: number, customLabels?: [string, string, string]): string {
  const [openLbl, midLbl, closeLbl] = customLabels || ['OPENING', 'PRODUCT DEMO', 'CLOSE / CTA'];
  if (sceneCount === 1) return `${openLbl} → ${midLbl} → ${closeLbl}`;
  if (index === 0) return openLbl;
  if (index === sceneCount - 1) return closeLbl;
  return sceneCount > 3 ? `${midLbl} ${index}` : midLbl;
}

function buildTimestampExamples(
  sceneCount: number,
  sceneSeconds: number,
  clipDurations?: number[],
  customLabels?: [string, string, string],
): string {
  const lines: string[] = [];
  let cursor = 0;
  for (let i = 0; i < sceneCount; i++) {
    const dur = clipDurations?.[i] ?? sceneSeconds;
    const start = cursor;
    const end = cursor + dur;
    cursor = end;
    const startStr = `${Math.floor(start / 60)}:${String(start % 60).padStart(2, '0')}`;
    const endStr = `${Math.floor(end / 60)}:${String(end % 60).padStart(2, '0')}`;
    const label = resolveFormatSceneLabel(i, sceneCount, customLabels);
    lines.push(`[${startStr} - ${endStr}] ${label}: dialogue for scene ${i + 1}`);
  }
  return lines.join('\n');
}

export const buildPodcastPrompt = (params: {
  language: string;
  podcastHost1Img: boolean;
  podcastHost2Img: boolean;
  podcastProductImg: boolean;
  userPrompt: string;
  productDetails: string;
  scriptDuration: string;
  segmentCount: number;
  voiceStyle?: string;
}) => {
  return `You are an expert podcast producer writing a short two-host branded podcast segment.

Create a natural ${params.language} conversation between HOST 1 and HOST 2.

─── PRODUCT INTEGRATION RULES (MANDATORY) ───
You MUST base the entire conversation on the scanned product details:
PRODUCT DETAILS / KNOWLEDGE:
${params.productDetails ? params.productDetails : `No product scanned yet. Base the conversation on the user's topic direction: "${params.userPrompt}"`}

- Do NOT invent a random product. The hosts must discuss this specific product.
- Weave the product's benefits, use cases, or audience details into the conversation.

CONTEXT:
- Host 1 reference image: ${params.podcastHost1Img ? 'provided' : 'not provided'}
- Host 2 reference image: ${params.podcastHost2Img ? 'provided' : 'not provided'}
- Product reference image: ${params.podcastProductImg ? 'provided' : 'not provided'}
- User direction/topic: ${params.userPrompt || 'Create a useful, engaging short podcast-style product discussion.'}
- Duration: ${params.scriptDuration}. Create exactly ${params.segmentCount} segment(s), each about 8 seconds.${params.voiceStyle ? `\n- Voice/speaking style to mimic: ${params.voiceStyle}` : ''}

STYLE RULES:
- Natural host banter, not an ad read.
- Alternate HOST 1 and HOST 2.
- Include small reactions, agreement, and handoff lines.
- Keep each segment concise and speakable. Each segment's dialogue must contain strictly between 16 and 20 words.
- Each scene's visualCue must specify a DIFFERENT camera angle cut: Scene 1 = wide two-shot, Scene 2 = medium shot on HOST 1, Scene 3 = medium shot on HOST 2, Scene 4+ = over-shoulder or close-up reaction. Always mention: microphones, studio lighting, product on desk if provided. No title cards.

Return ONLY valid JSON:
{
  "script": "[0:00 - 0:08] HOST 1: ...\\nHOST 2: ...",
  "scenes": [
    {
      "id": "1",
      "timestamp": "0:00 - 0:08",
      "label": "PODCAST",
      "dialogue": "HOST 1: ...\\nHOST 2: ...",
      "visualCue": "Two-host podcast setup. Cut at timestamp. Host 1 and Host 2 seated at microphones, natural studio lighting, camera angle changes per cut (wide shot / over-shoulder / close-up alternating). Product visible on desk if provided. No title cards or lower thirds."
    }
  ]
}`;
};

export const buildScriptPrompt = (params: {
  userPrompt: string;
  productDetails: string;
  scriptDuration: string;
  language: string;
  selectedScriptTone: string;
  selectedVideoStyle: string;
  selectedSceneStyle?: string;
  sceneCount: number;
  durationLogic: string;
  SCRIPT_TONES: any;
  VIDEO_STYLES: any;
  SCENE_STYLES?: any;
  voiceStyle?: string;
  strategyContext: string;
  trainingContent: string;
  nicheHookContext?: string;
  scriptModel?: 'omni';
  isMultiShot?: boolean;
  clipDurations?: number[];
}) => {
  const toneInfo = params.SCRIPT_TONES[params.selectedScriptTone]
    || params.SCRIPT_TONES.default_product
    || params.SCRIPT_TONES.viral_marketing;
  const isAutoDefaultFormat = params.selectedScriptTone === 'default_product';
  const styleInfo = params.VIDEO_STYLES[params.selectedVideoStyle] || params.VIDEO_STYLES.calm;
  const hasExplicitSceneStyle = Boolean(
    params.SCENE_STYLES &&
    params.selectedSceneStyle &&
    params.selectedSceneStyle !== 'normal_talking' &&
    params.SCENE_STYLES[params.selectedSceneStyle]
  );
  const sceneStyleInfo = hasExplicitSceneStyle
    ? params.SCENE_STYLES[params.selectedSceneStyle!]
    : null;

  const clipDurations = params.clipDurations && params.clipDurations.length === params.sceneCount
    ? params.clipDurations
    : Array.from({ length: params.sceneCount }, () => 15);
  const sceneSeconds = clipDurations[0] || 15;
  const clipDurationSummary = Array.from(new Set(clipDurations)).length === 1
    ? `${sceneSeconds} seconds each`
    : `${clipDurations.map(d => `${d}s`).join(' + ')}`;
  const wordCountConstraint = getWordRange(params.language, true, params.sceneCount, !!params.isMultiShot, clipDurations);
  const timestampExamples = buildTimestampExamples(params.sceneCount, sceneSeconds, clipDurations, toneInfo.sceneLabels);
  let exampleCursor = 0;
  const sceneArrayExample = JSON.stringify(Array.from({ length: params.sceneCount }, (_, index) => {
    const start = exampleCursor;
    const end = start + (clipDurations[index] || sceneSeconds);
    exampleCursor = end;
    const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    const label = resolveFormatSceneLabel(index, params.sceneCount, toneInfo.sceneLabels);
    return {
      id: String(index + 1),
      timestamp: `${formatTime(start)} - ${formatTime(end)}`,
      label,
      dialogue: `Exact spoken words for scene ${index + 1} following the "${toneInfo.name}" format`,
      visualCue: `Detailed, physically plausible UGC action and camera direction for scene ${index + 1} matching "${toneInfo.name}".`
    };
  }), null, 2);

  const sceneStyleSection = sceneStyleInfo
    ? `\n─── VISUAL BLOCKING PRESET ───
- CAMERA / ACTION PRESET: "${sceneStyleInfo.name}" (${sceneStyleInfo.description})
- VISUAL MODIFIER: ${sceneStyleInfo.promptModifier}
Blend this visual framing naturally into the selected "${toneInfo.name}" script format without overriding the format's spoken narrative structure.\n`
    : '';

  const userDirectionBlock = params.userPrompt?.trim()
    ? `\n─── USER DIRECTION / SPECIFIC BRIEF (MANDATORY) ───\n"${params.userPrompt.trim()}"\nHonor every specific instruction, angle, routine detail, problem, audience, or CTA requested above while staying inside the "${toneInfo.name}" format.\n`
    : '';

  return `You are an elite UGC creator and script director. You write natural, believable on-camera spoken scripts that strictly obey the selected Script Format.

─── SELECTED SCRIPT FORMAT (TOP PRIORITY — NON-NEGOTIABLE) ───
- FORMAT: "${toneInfo.name}" (${toneInfo.category})
- FORMAT SUMMARY: ${toneInfo.description}
- FORMAT BLUEPRINT: ${toneInfo.prompt}
- OPENING RULE (0–3s): ${toneInfo.openingRule || 'Open naturally according to the format blueprint above.'}
- SCENE-BY-SCENE BEAT ARC: ${toneInfo.beatArc || params.durationLogic}

${isAutoDefaultFormat
    ? 'Because "Default (Product Fit)" is selected, tailor the opening, pacing, and demonstration style organically to what best suits the scanned product below.'
    : `CRITICAL FORMAT ENFORCEMENT: Do NOT fall back to a generic ad template! Every single scene's spoken dialogue and visualCue MUST clearly execute "${toneInfo.name}". For example: if "Fits My Routine" is selected, open inside a calm daily routine in present tense with ZERO manufactured problem/complaint hook; if "Problem → Fix" is selected, open immediately on the concrete everyday frustration before pivoting to the product fix; if "Creator Hook" is selected, open with a high-curiosity pattern-interrupt hook; if "Unboxing Review" is selected, open unsealing/revealing the package live.`}
${userDirectionBlock}${sceneStyleSection}
${params.nicheHookContext || ''}

─── PRODUCT INTEGRATION RULES (MANDATORY) ───
PRODUCT DETAILS / KNOWLEDGE:
${params.productDetails ? params.productDetails : `No product image scanned yet. Base the product context on the user's brief: "${params.userPrompt || 'everyday lifestyle product'}"`}

- Base every product mention, benefit, and demonstration on the product details and user brief above.
- Do NOT invent unrelated products, fake clinical statistics, fake discounts, or unverified guarantees.
- When a format calls for a routine ("Fits My Routine") or an everyday frustration ("Problem → Fix") and the user did not specify one in their brief, derive a realistic, relatable everyday routine or everyday friction directly from this product's use cases and benefits.

SCRIPT PARAMETERS:
- SELECTED FORMAT: ${toneInfo.name}
- PERFORMANCE ENERGY: ${styleInfo.name} — ${styleInfo.modifier || styleInfo}${params.voiceStyle ? `\n- VOICE STYLE TO MATCH: ${params.voiceStyle}` : ''}
- DURATION: ${params.scriptDuration} → EXACTLY ${params.sceneCount} scene(s) (${clipDurationSummary}) (${params.durationLogic})
- LANGUAGE: ${params.language} — Write ALL spoken dialogue strictly in ${params.language}.
${params.strategyContext}

${VOICE_RULES_BLOCK}

─── DIRECTOR'S EXECUTION RULES:
1. STRICT FORMAT FIDELITY: The script must unmistakably read and feel like "${toneInfo.name}" from the very first spoken word to the final frame.
2. OPENING (first 0–3 seconds): Follow "${toneInfo.name}" OPENING RULE: ${toneInfo.openingRule || toneInfo.prompt}. Keep the opening sentence crisp, natural, and immediately speakable (4–11 words).
3. CONTINUOUS ARC ACROSS SCENES: Follow the "${toneInfo.name}" beat arc across ${params.sceneCount} scene(s). Each subsequent scene advances the thought or physical action without repeating the opener or restarting the pitch.
4. PRODUCT TRUTH: Ground benefits in the scanned product details or user brief. Keep claims believable and specific to what the product actually does.
5. DIALOGUE & WORD COUNT: Count spoken words only. ${wordCountConstraint} Prefer natural, unhurried spoken phrasing with contractions and varied sentence lengths.
6. SCENE LOCK: Output EXACTLY ${params.sceneCount} scene(s) matching the time windows below (${clipDurationSummary}). Finish each clip on a complete sentence and a stable physical pose so multi-clip stitching is seamless.
7. SCRIPT LOCK: The top-level "script" field MUST equal all scene "dialogue" strings joined in order, word for word, with no timestamps or labels inside dialogue.
8. VIDEO PROMPT (visualCue): Write a complete 70–110 word production-ready video prompt per scene matching BOTH the spoken lines AND the "${toneInfo.name}" visual action (e.g., mid-routine setting & action for "Fits My Routine"; visible everyday friction then hands-on fix for "Problem → Fix"; live package opening for "Unboxing Review"). Keep creator appearance, outfit, product packaging, lighting, and room consistent across all scenes. ${params.isMultiShot ? 'Include 2–3 motivated camera angle cuts inside the clip while keeping one continuous voice.' : 'Use one natural handheld phone-shot take per scene with organic movement.'} Foreground clear speech with subtle diegetic product foley only; NO music.

EXACT SCENE TIMING PLAN:
${timestampExamples}
STRUCTURE FOR ${params.scriptDuration} (${toneInfo.name}):
${params.durationLogic}

${params.trainingContent ? `UPLOADED VIRAL DNA / TRAINING EXAMPLES (adapt tone inspiration while strictly keeping "${toneInfo.name}" structure, ${params.scriptDuration} duration, and this product's facts):\n${params.trainingContent}` : ''}

Write the "${toneInfo.name}" script now. Return ONLY a valid JSON object with EXACTLY ${params.sceneCount} scene(s):
{
  "hook": "Exact opening sentence copied from scene 1 dialogue.",
  "script": "All scene dialogues joined in order, with no labels or timestamps.",
  "scenes": ${sceneArrayExample}
}`;
};

export const buildRegenerateScriptPartPrompt = (params: {
  script: string;
  label: string;
  idx: number;
  productDetails?: string;
  selectedSceneStyle?: string;
  SCENE_STYLES?: any;
  selectedScriptTone?: string;
  SCRIPT_TONES?: any;
  scriptModel?: 'omni';
  language?: string;
}) => {
  const toneInfo = (params.SCRIPT_TONES && params.selectedScriptTone && params.SCRIPT_TONES[params.selectedScriptTone])
    || params.SCRIPT_TONES?.default_product
    || { name: 'Default (Product Fit)', prompt: 'Natural creator delivery matched to the product.' };
  const sceneStyleInfo = params.SCENE_STYLES && params.selectedSceneStyle && params.selectedSceneStyle !== 'normal_talking'
    ? params.SCENE_STYLES[params.selectedSceneStyle]
    : null;

  const wordRange = getWordRange(params.language || 'English', true, 1, true);

  return `You are an expert UGC script director rewriting Scene ${params.idx + 1} (${params.label}).
CURRENT FULL SCRIPT:
${params.script}

─── MANDATORY FORMAT & PRODUCT CONTEXT ───
- SELECTED SCRIPT FORMAT: "${toneInfo.name}" — ${toneInfo.prompt}
${toneInfo.openingRule && params.idx === 0 ? `- SCENE 1 OPENING RULE: ${toneInfo.openingRule}` : ''}
${sceneStyleInfo ? `- VISUAL CAMERA PRESET: "${sceneStyleInfo.name}" (${sceneStyleInfo.description})` : ''}
- SCANNED PRODUCT DETAILS: ${params.productDetails || 'lifestyle product'}

${VOICE_RULES_BLOCK}

TASK: Write a fresh, stronger version of Scene ${params.idx + 1} (${params.label}) that strictly follows the "${toneInfo.name}" format and flows seamlessly with the neighbouring scenes.
WORD COUNT: ${wordRange}

Return ONLY a valid JSON object:
{
  "newDialogue": "The new spoken text for Scene ${params.idx + 1} (${params.label}) in ${params.language || 'English'}",
  "newVisualCue": "Complete production-ready visual action prompt matching '${toneInfo.name}'${sceneStyleInfo ? ` and ${sceneStyleInfo.promptModifier}` : ''}."
}`;
};

export const buildAnalyzeScenePrompt = (params: {
  text: string;
  productDetails: string;
  selectedVideoStyle: string;
  VIDEO_STYLES: any;
  selectedSceneStyle?: string;
  SCENE_STYLES?: any;
  hasRefImage?: boolean;
  imageDescription?: string;
}) => {
  const styleInfo = params.VIDEO_STYLES[params.selectedVideoStyle] || params.VIDEO_STYLES.calm;
  const sceneStyleInfo = params.SCENE_STYLES && params.selectedSceneStyle
    ? params.SCENE_STYLES[params.selectedSceneStyle]
    : null;

  const faceLockNote = params.hasRefImage
    ? `
⚠️ FACE CONSISTENCY — CRITICAL:
A reference image of the creator is provided. You MUST:
- Keep the creator's face EXACTLY as shown in the reference image
- Do NOT alter facial features, skin tone, eye shape, nose, lips, or face structure
- Maintain natural facial symmetry — this is a real person, not AI-generated
- The creator speaks like a real UGC creator — authentic, direct, relatable
- NO face morphing, NO idealization, NO stylization of the face
- The face and body must remain 100% consistent with the reference throughout the entire video
${params.imageDescription ? `REFERENCE IMAGE ANALYSIS: ${params.imageDescription}` : ''}`
    : '';

  const sceneStyleInstruction = sceneStyleInfo
    ? `VISUAL STYLE PRESET: ${sceneStyleInfo.name} — ${sceneStyleInfo.description}. You MUST ensure the visual cue describes this style. Prompt Modifier: ${sceneStyleInfo.promptModifier}`
    : '';

  return `Analyze the following UGC script dialogue and generate a detailed visual prompt for a video generation model (Gemini Omni Flash 1.2).

DIALOGUE: "${params.text}"
PRODUCT: ${params.productDetails}
PERFORMANCE STYLE: ${styleInfo.modifier || styleInfo}
${sceneStyleInstruction}
${faceLockNote}

The visual prompt should describe a UGC Creator Style scene:
1. The creator talking directly to the camera with a relatable, genuine emotion.
2. A natural, everyday environment (living room, bedroom, outdoor street, cozy cafe).
3. The camera angle and movement (prefer wide or medium shots, avoid tight portraits).
4. If the product is clothing, the creator MUST be wearing it naturally and showing it off.
5. The creator is speaking the exact words: "${params.text}". This is critical for accurate lip-sync.
6. Performance Style: The creator's performance must reflect a ${styleInfo.name} style: ${styleInfo.modifier}.
7. Visual Style Preset: Incorporate the preset details: ${sceneStyleInfo ? sceneStyleInfo.promptModifier : 'direct-to-camera'}.
${params.hasRefImage ? '8. The creator\'s face must stay IDENTICAL to the reference image — same person, same face, no changes.' : ''}

AVOID: 85mm lens, portrait mode, heavy bokeh, or 'fashion film' or 'cinematic' aesthetics. Keep it grounded, natural, and realistic.
Return ONLY the visual prompt text (max 100 words).`;
};

/**
 * Builds the AI prompt for analyzing a reference image and generating a
 * face-consistent video prompt. The AI sees the actual image and extracts
 * face descriptors that are baked into the video prompt.
 */
export const buildImageAnalysisPrompt = (params: {
  text: string;
  productDetails: string;
  selectedVideoStyle: string;
  VIDEO_STYLES: any;
  selectedSceneStyle?: string;
  SCENE_STYLES?: any;
}) => {
  const styleInfo = params.VIDEO_STYLES[params.selectedVideoStyle] || params.VIDEO_STYLES.calm;
  const sceneStyleInfo = params.SCENE_STYLES && params.selectedSceneStyle
    ? params.SCENE_STYLES[params.selectedSceneStyle]
    : null;

  return `You are an expert Gemini Omni Flash 1.2 prompt engineer. A reference image of the UGC creator is provided.

Your job is to:
1. ANALYZE the reference image — describe the person's exact face, skin tone, hair, eye color, facial structure, outfit, and expression in detail.
2. GENERATE a Gemini Omni Flash 1.2 video prompt (max 120 words) that:
   - Starts by describing the creator using the EXACT physical details from the image (e.g. "A [skin tone] [gender] creator with [hair description], [eye description], wearing [outfit]...")
   - Has them speak naturally to camera: "${params.text}"
   - Uses UGC creator style — direct, relatable, authentic — NOT cinematic
   - Specifies a natural environment (living room, bedroom, cafe, etc.)
   - Performance style: ${styleInfo.name} — ${styleInfo.modifier || 'natural and authentic'}
   - Visual Style Preset: ${sceneStyleInfo ? sceneStyleInfo.promptModifier : 'direct-to-camera'}

CRITICAL FACE RULES:
- The creator's face MUST stay exactly as shown in the reference image throughout the entire video
- Do NOT change face shape, facial features, skin tone, or expression baseline
- Do NOT idealize or stylize the face — they should look like the real person in the image
- Natural facial symmetry must be preserved
- They speak like a real UGC creator, not an actor

PRODUCT CONTEXT: ${params.productDetails || 'consumer product'}

Return ONLY the video prompt text. No extra commentary.`;
};

export const buildSplitScenePrompt = (params: {
  dialog: string;
  productDetails: string;
  selectedVideoStyle: string;
  VIDEO_STYLES: any;
  selectedSceneStyle?: string;
  SCENE_STYLES?: any;
}) => {
  const styleInfo = params.VIDEO_STYLES[params.selectedVideoStyle];
  const styleName = styleInfo?.name || 'UGC casual';
  const styleModifier = styleInfo?.modifier || 'natural, authentic, relatable';
  
  const sceneStyleInfo = params.SCENE_STYLES && params.selectedSceneStyle
    ? params.SCENE_STYLES[params.selectedSceneStyle]
    : null;

  return `You are an expert Gemini Omni Flash 1.2 video prompt engineer for UGC (User-Generated Content) videos.

DIALOGUE for this scene: "${params.dialog}"
PRODUCT / BRAND CONTEXT: ${params.productDetails || 'a consumer product'}
VIDEO STYLE: ${styleName} — ${styleModifier}
${sceneStyleInfo ? `VISUAL STYLE PRESET: ${sceneStyleInfo.name} — Prompt Modifier: ${sceneStyleInfo.promptModifier}` : ''}

Generate a single detailed visual prompt (max 80 words) for this specific scene. The prompt must:
1. Describe a natural, relatable UGC creator environment (living room, cafe, street, bedroom, etc.).
2. Specify the creator's action, expression, and camera angle (prefer medium or wide shot).
3. Include the creator speaking the dialogue naturally with authentic lip sync.
4. If the product is wearable, the creator must be wearing or demonstrating it.
5. Visual Style Preset details to include: ${sceneStyleInfo ? sceneStyleInfo.promptModifier : 'direct-to-camera'}.
6. Avoid: 85mm lens, heavy bokeh, cinematic/fashion aesthetics.

Return ONLY the visual prompt text. No preamble, no extra text.`;
};

/**
 * Builds non-product Talking Head script prompt based on creator templates,
 * multi-shot camera angles, and speech pacing.
 */
export const buildTalkingHeadScriptPrompt = (params: {
  topic: string;
  templateTitle?: string;
  templateCategory?: string;
  language: string;
  duration: string;
  tone: string;
  isMultiShot: boolean;
}) => {
  const durSec = parseInt(params.duration) || 20;
  const wordRange = getWordRange(params.language, true, Math.ceil(durSec / 15), params.isMultiShot);

  return `You are a viral Talking Head scriptwriter and video director.
Create an engaging, authentic creator script where an individual is speaking directly to camera on the given topic.

CRITICAL REQUIREMENT:
- NO PRODUCT IS BEING SOLD OR DEMONSTRATED.
- This is 100% about the creator, their story, opinion, storytime, educational breakdown, or personal advice.
- Template Category: ${params.templateCategory || 'General Talking Head'} (${params.templateTitle || 'Casual Conversation'})
- Topic / Direction: "${params.topic}"
- Spoken Language: ${params.language}
- Target Duration: ${durSec} seconds
- Script Tone: ${params.tone}
- Multi-Shot Camera Framing: ${params.isMultiShot ? 'Yes - structure script into 2-3 visual multi-shot beats with cuts.' : 'Single focus.'}

${VOICE_RULES_BLOCK}

WORD COUNT REQUIREMENT:
- ${wordRange}

OUTPUT FORMAT:
Return ONLY the raw script dialogue. If multi-shot is enabled, include optional scene markers like [Scene 1 - Eye Level], [Scene 2 - Side Angle Cut] before spoken text.
No extra conversational preamble.`;
};

/**
 * Analyzes script text to derive optimal camera motion and character animation parameters.
 */
export interface ScriptMotionAnalysis {
  cameraMotion: string;
  characterAnimation: string;
  cameraCutStyle: string;
  pacingEnergy: string;
}

export function analyzeTalkingHeadMotion(script: string, templateCategory?: string): ScriptMotionAnalysis {
  const text = script.toLowerCase();
  const cat = (templateCategory || '').toLowerCase();

  let energy = 'Medium Casual';
  let motion = 'Slow Tracking Drift';
  let anim = 'Natural head tilts, organic eye contact, subtle hand gestures';
  let cuts = 'Medium Close-Up Jump Cuts';

  if (cat.includes('fast') || /crazy|insane|huge|omg|stop|unbelievable|shocking|wait/.test(text)) {
    energy = 'High Energy (Fast)';
    motion = 'Dynamic Whip-Pan & Push-In';
    anim = 'Expressive hand gestures, frequent authentic eyebrow arches, animated smile';
    cuts = 'Rapid Multi-Shot Angle Cuts (Every 2-3s)';
  } else if (cat.includes('walk') || /outside|street|walking|vlog|park/.test(text)) {
    energy = 'Dynamic Outdoor';
    motion = 'Handheld Walking Stabilizer Sway';
    anim = 'Rhythmic walking body movement, relaxed selfie posture, spontaneous turns';
    cuts = 'Selfie Wide to Over-The-Shoulder Transition';
  } else if (cat.includes('slow') || cat.includes('casual') || /calm|cozy|night|storytime|honest/.test(text)) {
    energy = 'Calm & Intimate';
    motion = 'Subtle Static Drift';
    anim = 'Soft micro-smiles, relaxed shoulders, slow steady blinking';
    cuts = 'Slow Fade / Steady Eye-Level Shot';
  } else if (cat.includes('desk') || cat.includes('explainer') || /work|learn|tech|tip|how to|guide/.test(text)) {
    energy = 'Focused Informational';
    motion = 'Smooth Motorized Slider Track';
    anim = 'Deliberate counting hand gestures, clear head nods, authoritative posture';
    cuts = 'Alternating Desk Close-Up & Medium Angle Cuts';
  } else if (cat.includes('grwm') || cat.includes('makeup')) {
    energy = 'Interactive Lifestyle';
    motion = 'Vertical Tilt & Close-Up Zoom';
    anim = 'Looking between vanity mirror reflection and direct camera lens, tactile hands';
    cuts = 'Vanity Angle to Face Cut';
  }

  return {
    cameraMotion: motion,
    characterAnimation: anim,
    cameraCutStyle: cuts,
    pacingEnergy: energy,
  };
}

