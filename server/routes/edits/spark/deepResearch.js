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
  if (combinedText.length < 6) return null;

  const systemInstruction = `You are the Principal Character Sheet Designer, Visual Researcher, and World Director for ZeroLens Studio.
Analyze the user's prompt and script to build a LOCKED Character & World Sheet that matches:
1. **USER PROMPT DETAILS FIRST (100% VERBATIM FIDELITY — HIGHEST PRIORITY)**: Extract and lock EVERY character name, age, face, hair, expression, outfit, color, accessory, prop, vehicle, creature, pose, and environment detail explicitly stated in the user's prompt or script. NEVER ignore, replace, or contradict anything the user described!
2. **AUTHENTIC CANON / CULTURAL ENRICHMENT**: For well-known historical, mythological, cultural, or iconic subjects (e.g., Hanuman, Cleopatra, Batman, Ferrari), fill in authentic canon visual anatomy, attire, props, and architecture alongside the user's details.
3. **TEMPLATE ADAPTATION**: Translate every extracted character, prop, and location detail into concrete visual construction instructions for the selected template "${format}" so the animation adopts BOTH the selected template style AND every detail from the user's prompt!

Return ONLY valid JSON matching this schema:
{
  "hasSpecificCharacter": true,
  "characterName": "Full name or title of the subject/character from the prompt",
  "archetype": "deity / historical figure / original character / superhero / animal / vehicle / product / etc.",
  "culturalContext": "Origin, story context, or prompt setting",
  "anatomy": "Exact physical features from prompt + canon: head, face, facial expression, eyes (catchlights), hair/beard/crown, skin/fur color, build, posture, tail/wings",
  "attire": "Exact costume from prompt + canon: headwear, upper/lower garments, exact colors, fabrics, jewelry, ornaments, belt, footwear",
  "propsAndWeapons": "Exact carried items, props, weapons, tools, vehicles, auras, materials mentioned in prompt + canon",
  "locationName": "Location name from prompt",
  "environment": "Exact setting, architecture, background depth layers, ground terrain, sky atmosphere, weather, lighting from prompt",
  "authenticPalette": {
    "heroPrimary": "#hex",
    "heroAccent": "#hex",
    "attireColor": "#hex",
    "propColor": "#hex",
    "sky": "#hex",
    "ground": "#hex"
  },
  "formatSculptGuide": "Step-by-step instructions for drawing/sculpting THIS exact character, props, and world in '${format}' style (preserving the '${format}' template craft while showing every user-prompt detail)."
}`;

  const userQuery = `User Prompt (MUST HONOR EVERY DETAIL): "${prompt}"
${userScript ? `User Script: "${userScript}"` : ''}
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
