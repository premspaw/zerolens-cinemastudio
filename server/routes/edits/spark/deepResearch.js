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
    // 1. Try Vertex AI with Google Search Grounding
    if (typeof deps.getVertexToken === 'function') {
      try {
        const token = await deps.getVertexToken();
        const projectId = deps.VERTEX_PROJECT_ID || process.env.GOOGLE_PROJECT_ID || 'new-zerolens-api';
        const searchModels = ['gemini-2.5-flash', 'gemini-4-argon', 'gemini-3.8-flash'];
        for (const modelId of searchModels) {
          try {
            const url = `https://aiplatform.googleapis.com/v1beta1/projects/${projectId}/locations/global/publishers/google/models/${modelId}:generateContent`;
            const payload = {
              contents: [{ role: 'user', parts: [{ text: `${systemInstruction}\n\n${userQuery}\n\nReturn ONLY the JSON object:` }] }],
              tools: [{ googleSearch: {} }],
              generationConfig: {
                temperature: 0.2,
                maxOutputTokens: 2048,
              },
            };
            const res = await fetch(url, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(20000),
            });
            if (res.ok) {
              const data = await res.json();
              const text = (data?.candidates?.[0]?.content?.parts || [])
                .map((p) => p?.text || '')
                .join('')
                .trim();
              const parsed = extractJsonObject(text);
              if (parsed && (parsed.characterName || parsed.anatomy)) {
                console.log(`[CharacterDeepCheck] Researched "${parsed.characterName || prompt}" with Google Search Grounding (${modelId})`);
                return parsed;
              }
            }
          } catch (mErr) {
            // try next model
          }
        }
      } catch (tokErr) {
        // proceed to fallback
      }
    }

    // 2. Secondary fallback: standard Gemini model call
    const fallbackRes = await callGeminiModel({
      deps,
      systemInstruction,
      userPrompt: `${userQuery}\n\nReturn ONLY the JSON object:`,
      jsonMode: true,
      temperature: 0.2,
      maxOutputTokens: 2048,
      timeoutMs: 20000,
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
