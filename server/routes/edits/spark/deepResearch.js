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

  const entityKeywordsRx = /\b(hanuman|ram|rama|shiva|krishna|ganesha|arjuna|vishnu|durga|kali|buddha|cleopatra|caesar|napoleon|alexander|jesus|moses|einstein|tesla|jobs|batman|superman|spiderman|iron\s*man|goku|naruto|luffy|pikachu|zelda|mario|sonic|samurai|ninja|knight|viking|pirate|astronaut|diver|cowboy|wizard|detective|cyborg|robot|alien|cat|dog|lion|tiger|dragon|dinosaur|t-?rex|car|ferrari|mustang|porsche|lamborghini|motorcycle|train|plane|spaceship|boat|ship|submarine|pharaoh|emperor|king|queen|god|goddess|deity|hero|warrior|villain|creature|monster|doctor|scientist|chef|pilot)\b/i;

  const isLikelyEntity = entityKeywordsRx.test(combinedText) || combinedText.length >= 10;
  if (!isLikelyEntity) return null;

  const systemInstruction = `You are the Principal Character Visual Researcher, Mythological & Cultural Iconography Specialist, and 3D Visual Director for ZeroLens Studio.
Analyze the user's prompt to deeply research and extract the exact visual anatomy, clothing, signature props, weapons, and location setting.
Ground your research in authentic cultural, mythological, historical, or canon visual accuracy (e.g., if Hanuman, detail his golden mukut crown, kundala earrings, sacred thread, muscular reddish-golden build, saffron/crimson dhoti, golden Gada mace, posture; if Cleopatra, detail her royal Egyptian Nemes/uraeus headdress, kohl-rimmed eyes, pleated linen robe, gold collar; if Batman, detail cowl, bat insignia, scalloped cape, utility belt; if a vehicle/car, detail exact chassis, windows, wheels, headlights, road).
Format targeted: "${format}".

Return ONLY valid JSON matching this schema:
{
  "hasSpecificCharacter": true,
  "characterName": "Full name or title of the subject/character",
  "archetype": "deity / historical figure / superhero / animal / vehicle / etc.",
  "culturalContext": "Origin / canon context",
  "anatomy": "Detailed physical features: head, face, facial expression, eyes (catchlights), hair/beard/crown, skin/fur color, build, posture, tail/wings",
  "attire": "Detailed costume: headwear, upper/lower garments, colors, fabrics, jewelry, ornaments, belt, footwear",
  "propsAndWeapons": "Detailed signature weapons, tools, carried objects, auras, materials",
  "locationName": "Location name",
  "environment": "Architecture, background depth layers, ground terrain, sky atmosphere, lighting",
  "authenticPalette": {
    "heroPrimary": "#hex",
    "heroAccent": "#hex",
    "attireColor": "#hex",
    "propColor": "#hex",
    "sky": "#hex",
    "ground": "#hex"
  },
  "formatSculptGuide": "Step-by-step instructions for drawing/sculpting in '${format}' using SVG primitives (e.g. for clay3d: soft rounded 3D plasticine volumes with specular top-left radialGradients, #3E2723 outlines, big glossy eyes with catchlights, coral cheeks, and sculpted clay props; for paperCut: 5 distinct depth planes, deckled edges, puppet joints; for anime: cel-shaded bold lines, speed lines, glowing aura)."
}`;

  const userQuery = `Prompt: "${prompt}"
${userScript ? `User Script: "${userScript}"` : ''}
Selected Visual Template: "${format}"`;

  try {
    // 1. Primary: Gemini 4 Hydrogen (PRIMARY_MODEL) with Google Search Grounding; Argon kept as legacy fallback
    const primaryModel = process.env.PRIMARY_MODEL || 'gemini-4-hydrogen';
    const legacyFallbackModel = process.env.ARGON_MODEL || 'gemini-4-argon';
    const preferredModels = [...new Set([primaryModel, legacyFallbackModel].filter(Boolean))];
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
        timeoutMs: 15000,
      });
      const parsed = extractJsonObject(groundedRes?.text);
      if (parsed && (parsed.characterName || parsed.anatomy)) {
        console.log(`[CharacterDeepCheck] Researched "${parsed.characterName || prompt}" with Google Search Grounding (${groundedRes.modelUsed || primaryModel})`);
        return parsed;
      }
    } catch (_) {}

    // 2. Secondary fallback: standard JSON call without Search Grounding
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
      timeoutMs: 12000,
    });
    const parsedFallback = extractJsonObject(fallbackRes?.text);
    if (parsedFallback) {
      console.log(`[CharacterDeepCheck] Researched "${parsedFallback.characterName || prompt}" via Gemini fallback`);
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
