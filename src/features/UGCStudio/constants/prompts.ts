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
// Generates full timestamp examples for ANY scene count so the model never
// has to infer the pattern beyond scene 2.
function buildTimestampExamples(sceneCount: number, sceneSeconds: number, clipDurations?: number[]): string {
  const labels = sceneCount === 1
    ? ['HOOK / DEMO / CTA']
    : sceneCount === 2
      ? ['HOOK / PROBLEM', 'DEMO / PAYOFF / CTA']
      : sceneCount === 3
        ? ['HOOK / PROBLEM', 'PRODUCT DEMO / TURNING POINT', 'PROOF / REACTION / CTA']
        : sceneCount === 4
          ? ['HOOK / PROBLEM', 'DISCOVERY', 'PRODUCT DEMO', 'PROOF / REACTION / CTA']
          : sceneCount === 5
            ? ['HOOK / PROBLEM', 'DISCOVERY', 'PRODUCT DEMO', 'PROOF / REACTION', 'CTA']
            : ['HOOK / PROBLEM', 'DISCOVERY', 'PRODUCT DEMO', 'PROOF / REACTION', 'OBJECTION / REASSURANCE', 'CTA'];
  const lines: string[] = [];
  let cursor = 0;
  for (let i = 0; i < sceneCount; i++) {
    const dur = clipDurations?.[i] ?? sceneSeconds;
    const start = cursor;
    const end = cursor + dur;
    cursor = end;
    const startStr = `${Math.floor(start / 60)}:${String(start % 60).padStart(2, '0')}`;
    const endStr = `${Math.floor(end / 60)}:${String(end % 60).padStart(2, '0')}`;
    const label = labels[i] ?? `CONTINUING STORY ${i + 1}`;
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
  const toneInfo = params.SCRIPT_TONES[params.selectedScriptTone] || params.SCRIPT_TONES.viral_marketing;
  const styleInfo = params.VIDEO_STYLES[params.selectedVideoStyle] || params.VIDEO_STYLES.calm;
  const sceneStyleInfo = params.SCENE_STYLES && params.selectedSceneStyle
    ? params.SCENE_STYLES[params.selectedSceneStyle]
    : null;

  const isOmni = true;
  const clipDurations = params.clipDurations && params.clipDurations.length === params.sceneCount
    ? params.clipDurations
    : Array.from({ length: params.sceneCount }, () => 15);
  const sceneSeconds = clipDurations[0] || 15;
  const clipDurationSummary = Array.from(new Set(clipDurations)).length === 1
    ? `${sceneSeconds} seconds each`
    : `${clipDurations.map(d => `${d}s`).join(' + ')}`;
  const wordCountConstraint = getWordRange(params.language, true, params.sceneCount, !!params.isMultiShot, clipDurations);
  const timestampExamples = buildTimestampExamples(params.sceneCount, sceneSeconds, clipDurations);
  let exampleCursor = 0;
  const sceneArrayExample = JSON.stringify(Array.from({ length: params.sceneCount }, (_, index) => {
    const start = exampleCursor;
    const end = start + (clipDurations[index] || sceneSeconds);
    exampleCursor = end;
    const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    const label = params.sceneCount === 1
      ? 'HOOK / DEMO / CTA'
      : index === 0
        ? 'HOOK / PROBLEM'
        : index === params.sceneCount - 1
          ? 'PROOF / REACTION / CTA'
          : 'PRODUCT DEMO / TURNING POINT';
    return {
      id: String(index + 1),
      timestamp: `${formatTime(start)} - ${formatTime(end)}`,
      label,
      dialogue: `Exact spoken words for scene ${index + 1}`,
      visualCue: `Detailed, physically plausible UGC action and camera direction for scene ${index + 1}.`
    };
  }), null, 2);

  return `You are a professional UGC script writer. You write exactly how real people talk on camera.
  
${params.nicheHookContext || ''}

─── STYLE PRESET RULES (MANDATORY) ───
Your generated script (both dialogue and visual cues) MUST strictly align with the following style preset:
- STYLE PRESET NAME: ${sceneStyleInfo ? `"${sceneStyleInfo.name}"` : 'Normal/Standard Talking'}
- STYLE PRESET DESCRIPTION: ${sceneStyleInfo ? sceneStyleInfo.description : 'Creator talking directly to camera'}
- PROMPT MODIFIER (for visual cue generation): ${sceneStyleInfo ? sceneStyleInfo.promptModifier : 'direct-to-camera'}

Instructions for this specific style preset:
- If it is "📦 Unboxing", the dialogue and visual cues must focus on opening the product package, unboxing, showing packaging detail, and first-time reactions.
- If it is "👆 POV Shot", the visual cues must describe first-person perspective cuts looking down at hands demonstrating or holding the product.
- If it is "🎥 Cinematic B-Roll", the visual cues must focus on slow-motion, detailed close-up product views with dramatic professional lighting.
- If it is "😲 Reaction Shot", the visual cue and dialogue must be high-energy, showing extreme surprise, delight, or excitement reacting to the product.
- If it is "🚶 Walk & Talk", the dialogue and cues must be casual, creator walking around, holding the phone, and talk vlogging.
- Ensure the scene descriptions and dialogue feel natural to this specific style.

─── PRODUCT INTEGRATION RULES (MANDATORY) ───
You MUST base the entire script on the scanned product details provided below:
PRODUCT DETAILS / KNOWLEDGE:
${params.productDetails ? params.productDetails : `No product scanned yet. Base the script on the user's input: "${params.userPrompt || 'lifestyle product'}"`}

- Do NOT invent random unrelated products or ignore the product knowledge.
- In spoken dialogue, reference specific benefits (e.g. key selling points), target audience, and use cases of the scanned product.
- If the product details are present, the script must sell/discuss THIS specific product.

SCRIPT PARAMETERS:
- TONE: ${toneInfo.name} — ${toneInfo.prompt || toneInfo}
- PERFORMANCE STYLE: ${styleInfo.name} — ${styleInfo.modifier || styleInfo}${params.voiceStyle ? `\n- VOICE STYLE: ${params.voiceStyle}` : ''}
- DURATION: ${params.scriptDuration} → EXACTLY ${params.sceneCount} scene(s) (${clipDurationSummary}) (${params.durationLogic})
- LANGUAGE: ${params.language} — Write ALL dialogue in ${params.language} only.
${params.strategyContext}

${VOICE_RULES_BLOCK}

─── ADDITIONAL SCRIPT RULES — DIRECTOR'S PLAN:
1. Create a specific, emotionally clear UGC story that earns attention and trust. Write for a real creator speaking to one viewer, not a narrator reading ad copy.
2. HOOK (first 0-3 seconds): begin with a concrete tension, surprising observation, relatable frustration, unexpected comparison, or immediate visual demonstration. Make it product- and audience-specific. Keep the opening line to 4-9 spoken words when possible. Avoid generic questions, "wait", "introducing", "this product is", empty shock, and claims the brief cannot prove.
3. STORY ARC: follow the supplied duration plan. The hook occurs only in scene one. Each next scene adds new information or advances one physical action; do not repeat the hook, reintroduce the product, or repeat benefits. Escalate from curiosity to demonstration or credible evidence, then resolve cleanly.
4. PRODUCT TRUTH: ground every benefit in the supplied product details or user brief. Do not invent personal experience, results, ingredients, guarantees, statistics, reviews, scarcity, discounts, health claims, or booking availability. If the brief lacks evidence, keep the creator's line observational and modest.
5. DIALOGUE: count spoken words only. ${wordCountConstraint} Prefer a shorter, memorable line over rushing. Use one clear idea per sentence, varied sentence lengths, and natural contractions; never force filler, slang, or laughter.
6. SCENE LOCK: output exactly ${params.sceneCount} scenes with the exact 15-second time ranges below. Treat boundaries as clip edits within one continuous story, not new introductions or time jumps. Finish each clip on a complete sentence and a pose/action the next clip can continue. The final scene alone carries the CTA unless this is a 15-second ad.
7. SCRIPT LOCK: the top-level "script" field must equal the scene dialogue joined in order, word for word. Each scene's dialogue contains only words spoken in that 15-second segment. Do not move a sentence across a boundary, duplicate a hook, or leave a sentence unfinished. The next scene must advance the previous thought naturally without restating its setup.
8. WORD LOCK: meet the spoken-word range for every clip in rule 5. Count words per scene before returning JSON; keep the total near the stated target for ${params.sceneCount} clips. Do not include labels, timestamps, or visual directions in the count. If the line sounds rushed, simplify the wording while preserving the essential idea.
9. VIDEO PROMPT (visualCue): write this as a complete, production-ready video-generation prompt, not a short summary or a list of ideas. Make the opening frame immediately usable: the creator is already present and naturally holding or presenting the product when that fits the product and action. Describe the creator's appearance from the supplied references, the real product and how it is held, a specific expression, natural movement that follows this scene's dialogue, framing and gentle phone-camera movement, available light, and a believable setting. Keep the creator, outfit, product, room, and screen direction consistent across scenes. Keep anatomy and object handling physically plausible and stable; no extra limbs, duplicated products, or morphing. Do not invent product details, labels, claims, dialogue, captions, or overlays. ${params.isMultiShot ? 'For the selected multi-shot style, describe two or three motivated framing changes that support the dialogue while preserving one continuous voice and action.' : 'For the normal single-clip style, direct one natural UGC performance: start with the product already visible in the opening frame, let the creator speak and demonstrate it in a relaxed way, and use only natural camera movement or a simple motivated cut. Do not force a montage or multiple-angle sequence.'} Keep spoken dialogue clear in the foreground and add only subtle, realistic sound effects synchronized to visible actions underneath it; lower effects during words. NO MUSIC, score, melody, or beat. Make the visualCue detailed enough to use directly as the video prompt, about 70-110 words per 15-second scene.
10. STYLE: ${toneInfo.name} and ${styleInfo.name} are creative direction, not catchphrases. Ignore quoted example lines in old preset copy and create fresh wording for this product and viewer. Avoid stock slogans, repeated adjectives, unsupported testimonials, hard-sell language, and corporate CTAs. If the user requests a booking CTA, use only their real booking details.

EXACT 15-SECOND SCENE PLAN:
${timestampExamples}
STRUCTURE FOR ${params.scriptDuration}:
${params.durationLogic}

${params.trainingContent ? `TRAINING EXAMPLES FROM YOUR KNOWLEDGE BASE (style inspiration only; current duration, product facts, and script rules take priority):\n${params.trainingContent}` : ''}

Write the script now. Return ONLY a valid JSON object.
The "scenes" array MUST contain EXACTLY ${params.sceneCount} scene(s) matching the duration.

Example structure (the sample array matches the requested number of 15-second scenes):
{
  "hook": "Exact opening words copied from scene 1 dialogue.",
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
  scriptModel?: 'omni';
  language?: string;
}) => {
  const sceneStyleInfo = params.SCENE_STYLES && params.selectedSceneStyle
    ? params.SCENE_STYLES[params.selectedSceneStyle]
    : null;

  const isOmni = true;
  const sceneSeconds = 15;
  const wordRange = getWordRange(params.language || 'English', true, 1, true);

  return `You are an expert UGC video editor refining a viral script.
CURRENT FULL SCRIPT:
${params.script}

─── STYLE & PRODUCT CONTEXT ───
- SELECTED VIDEO STYLE PRESET: ${sceneStyleInfo ? `"${sceneStyleInfo.name}" (${sceneStyleInfo.description})` : 'Normal talking directly to camera'}
- SCANNED PRODUCT DETAILS: ${params.productDetails || 'lifestyle product'}

${VOICE_RULES_BLOCK}

TASK: Provide a COMPLETELY DIFFERENT and MORE COMPELLING version of the ${params.label} for Scene ${params.idx + 1}.
The new version MUST flow seamlessly with the rest of the script and:
1. Align perfectly with the selected style preset.
2. Integrate details from the scanned product details above.
3. Offer a fresh hook, different phrasing, or a new value proposition.
4. Match the human voice and energy of the surrounding scenes — do NOT drift into ad-speak.

WORD COUNT: ${wordRange}

Return ONLY a valid JSON object:
{
  "newDialogue": "The new spoken text for this ${params.label}",
  "newVisualCue": "A new visual action description for the video model. Incorporate visual style preset details: ${sceneStyleInfo ? sceneStyleInfo.promptModifier : 'direct-to-camera'}."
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

