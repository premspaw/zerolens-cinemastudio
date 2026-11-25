// ─────────────────────────────────────────────────────────────────────────────
// DEEP RESEARCH — character / property / location visual grounding.
// Vertex Google Search Grounding first, plain Gemini fallback; feeds Wonder
// with authentic anatomy, attire, props and palette for known entities.
// ─────────────────────────────────────────────────────────────────────────────
import { callGeminiModel } from '../shared/llm.js';
import { extractJsonObject } from '../shared/llmParsers.js';

export { extractJsonObject };

/**
 * Deep Research Character, Property & Location Visual Grounding Engine
 * Uses Gemini 2.5 Flash / Gemini 4 Argon with Vertex Google Search Grounding to extract
 * authentic, high-fidelity cultural, mythological, historical, and visual DNA:
 * - Exact character anatomy (face, hair, crown, beard, eyes, muscularity, posture)
 * - Signature attire & drapery (dhoti, armor, robes, sashes, footwear)
 * - Signature props & divine weapons (mace, mountain, shield, staff, vehicle)
 * - Location architecture, setting, terrain, sky, and atmosphere
 * - Template-specific translation (e.g. Clay 3D plasticine primitives, Paper-Cut planes)
 */
export async function deepResearchCharacterAndWorld({
  deps = {},
  prompt = '',
  userScript = '',
  format = 'clay3d',
  referenceImageDataUri = null,
}) {
  const combinedText = `${prompt}\n${userScript || ''}`.trim();
  if (!combinedText) return null;

  const canonicalEntityRx = /\b(hanuman|ram|rama|shiva|krishna|ganesha|arjuna|vishnu|durga|kali|buddha|cleopatra|caesar|napoleon|alexander|jesus|moses|einstein|tesla|jobs|batman|superman|spiderman|iron\s*man|goku|naruto|luffy|pikachu|zelda|mario|sonic|ferrari|mustang|porsche|lamborghini)\b/i;

  const needsWebCanonLookup = canonicalEntityRx.test(combinedText);
  if (combinedText.length < 2 && !referenceImageDataUri) return null;

  const systemInstruction = `You are the Principal Context Understander, Character Sheet Designer, and Template-Adaptation Architect for ZeroLens Studio.
Your job is to understand the FULL story & subject context FIRST, and then build a LOCKED Character & World Blueprint adapted natively into the selected visual template "${format}":

1. **CONTEXT UNDERSTANDING FIRST (FROM PROMPT + SPOKEN AUDIO + REFERENCE)**:
   - Read BOTH the User Prompt AND the Spoken Audio / Script together.
   - If the user gave detailed character/outfit/color/prop specs, lock 100% of them verbatim (NEVER drop or contradict user-specified colors, features, accessories, or locations!).
   - If the user ONLY gave an audio transcript + a brief style note (or no character details at all), infer the protagonist/cast, props, emotional arc, and world directly from the spoken story!
   - If both prompt and script are brief/minimal, invent a vivid, memorable character/subject, signature props, and cohesive setting that brings the core idea to life!
2. **AUTHENTIC CANON / CULTURAL ENRICHMENT**:
   - For well-known mythological, historical, cultural, or iconic subjects (e.g., Krishna, Hanuman, Cleopatra, Batman, Ferrari), enrich with authentic canon traits (e.g., iconic skin tone, crown/peacock feather, flute/weapon, garments, aura, and setting) seamlessly merged with any user-specified details.
3. **UNIVERSAL TEMPLATE-NATIVE ADAPTATION ("${format}" VISUAL SOVEREIGNTY)**:
   - The selected template "${format}" dictates the **visual medium, rigging style, shading, and stage craft**, while the character's identity/colors/props adapt **INTO** that template!
   - Examples of general adaptation law:
     • If "${format}" is "stickman": design an expressive stick-figure version of the character (stickman head + articulated 2-segment stick limbs on the warm parchment stage, wearing/carrying the character's exact requested colors, skin tint, headwear/crown, props, and expressions!).
     • If "${format}" is "toon3d": design a cel-shaded 3D cartoon version with 3-step gradient ramps and #1B1330 ink outlines.
     • If "${format}" is "clay3d": design a tactile sculpted plasticine stop-motion version with rounded clay parts and glossy catchlight eyes.
     • If "${format}" is "anime", "paperCut", "kurzgesagt", "mascot3d", "fable_cutout_story", "paperCard", or "custom": translate every character trait, color, garment, and prop natively into THAT exact style's visual geometry!

Return ONLY valid JSON matching this schema:
{
  "hasSpecificCharacter": true,
  "characterName": "Full name or title of the main character/subject (from prompt, audio story, or invented for context)",
  "archetype": "deity / historical figure / protagonist / mascot / superhero / animal / vehicle / product / conceptual hero",
  "culturalContext": "Core story context, narrative premise, and emotional arc understood from prompt + audio",
  "anatomy": "Physical features adapted to '${format}': head, face, expression, eyes, hair/crown/headwear, exact skin/body color (honoring user prompt & canon!), proportions, and limb rig",
  "attire": "Costume & accessories adapted to '${format}': garments, exact colors, sashes/drapery, jewelry, footwear",
  "propsAndWeapons": "Signature carried items, instruments, weapons, tools, vehicles, or auras visible and animated across beats",
  "locationName": "Primary world / setting name",
  "environment": "Layered background setting, midground props, terrain, sky, and lighting built in '${format}' style",
  "authenticPalette": {
    "heroPrimary": "#hex",
    "heroAccent": "#hex",
    "attireColor": "#hex",
    "propColor": "#hex",
    "sky": "#hex",
    "ground": "#hex"
  },
  "formatSculptGuide": "Concrete step-by-step recipe for constructing and animating THIS exact character (with their exact colors, attire, and props) natively inside the '${format}' template style so it looks 100% like an authentic '${format}' version of that character."
}`;

  const userQuery = `User Prompt / Creative Direction: "${prompt || '(infer character & world from audio/script below)'}"
${userScript ? `Spoken Audio / Story Script: "${userScript}"` : ''}
Selected Visual Template: "${format}"`;

  try {
    // 1. Primary: Gemini 4 Hydrogen (PRIMARY_MODEL); use Google Search Grounding ONLY for well-known canonical/historical entities
    const primaryModel = process.env.PRIMARY_MODEL || 'gemini-4-hydrogen';
    const legacyFallbackModel = process.env.ARGON_MODEL || 'gemini-4-argon';
    const preferredModels = [...new Set([primaryModel, legacyFallbackModel].filter(Boolean))];
    if (needsWebCanonLookup) {
      try {
        const groundedRes = await callGeminiModel({
          deps,
          systemInstruction,
          userPrompt: `${userQuery}\n\nReturn ONLY the JSON object:`,
          inlineMedia: referenceImageDataUri ? [referenceImageDataUri] : [],
          jsonMode: false,
          temperature: 0.2,
          maxOutputTokens: 2048,
          thinkingLevel: 'none',
          preferredModels,
          enableGoogleSearch: true,
          timeoutMs: 18000,
        });
        const parsed = extractJsonObject(groundedRes?.text);
        if (parsed && (parsed.characterName || parsed.anatomy)) {
          console.log(`[CharacterDeepCheck] Researched "${parsed.characterName || prompt}" with Google Search Grounding (${groundedRes.modelUsed || primaryModel})`);
          return parsed;
        }
      } catch (_) {}
    }

    // 2. Fast structured JSON Character Sheet extraction directly from user prompt (+ reference image)
    const fallbackRes = await callGeminiModel({
      deps,
      systemInstruction,
      userPrompt: `${userQuery}\n\nReturn ONLY the JSON object:`,
      inlineMedia: referenceImageDataUri ? [referenceImageDataUri] : [],
      jsonMode: true,
      temperature: 0.2,
      maxOutputTokens: 2048,
      thinkingLevel: 'none',
      preferredModels,
      timeoutMs: 20000,
    });
    const parsedFallback = extractJsonObject(fallbackRes?.text);
    if (parsedFallback) {
      console.log(`[CharacterDeepCheck] Built character sheet "${parsedFallback.characterName || prompt.slice(0, 40)}" for template "${format}"`);
      return parsedFallback;
    }
  } catch (err) {
    console.warn('[CharacterDeepCheck] Research check failed:', err?.message);
  }

  return null;
}

/**
 * Live Google Search Grounding for ANY template when the user enables the
 * Globe (Internet Search) toggle in the chat bar. Fetches recent events,
 * verified facts, dates, and story-arc angles to feed into the director LLM.
 */
export async function researchTopicWithGoogleSearch({
  deps = {},
  prompt = '',
  userScript = '',
}) {
  const queryText = `${prompt}\n${userScript || ''}`.trim();
  if (!queryText) return '';

  try {
    const res = await callGeminiModel({
      deps,
      systemInstruction: `You are a real-time Google Search researcher for an Instagram Reel storytelling studio.
Use Google Search to look up the latest, accurate facts, recent news/events, key dates, locations, and what actually happened for the user's topic.
Summarize the verified findings concisely in plain text with:
1. HOOK / WHAT HAPPENED (the core recent/factual story in 2 sentences)
2. TIMELINE & KEY FACTS (3-5 bullet points with real names, places, dates, or numbers)
3. VISUAL STORY BEATS (how to tell this creatively as a gripping Instagram story from hook to payoff).`,
      userPrompt: `Search Google and summarize current, verified information for this reel topic:\n"${queryText}"`,
      jsonMode: false,
      temperature: 0.2,
      maxOutputTokens: 1200,
      thinkingLevel: 'none',
      preferredModels: [...new Set([process.env.PRIMARY_MODEL || 'gemini-4-hydrogen', process.env.ARGON_MODEL || 'gemini-4-argon'].filter(Boolean))],
      enableGoogleSearch: true,
      timeoutMs: 18000,
    });
    const text = String(res?.text || '').trim();
    if (text) {
      console.log(`[InternetSearch] Grounded "${prompt.slice(0, 50)}" via Google Search (${res.modelUsed})`);
      return text;
    }
  } catch (err) {
    console.warn('[InternetSearch] Google Search grounding failed:', err?.message || err);
  }

  return '';
}
