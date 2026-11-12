// ─────────────────────────────────────────────────────────────────────────────
// AI-DECIDES ROUTER — format === "auto" multimodal template chooser.
// Inspects prompt/script + optional reference image and picks the single
// best Pipeline A template; deterministic heuristic fallback on timeout.
// ─────────────────────────────────────────────────────────────────────────────
import { callUnifiedDirectorLLM } from '../shared/llm.js';
import { extractJsonObject } from '../shared/llmParsers.js';
import { PIPELINE_A_TEMPLATES, pickSmartFormat } from './templateDefinitions.js';

export { PIPELINE_A_TEMPLATES, pickSmartFormat };

const AI_DECIDE_SYSTEM_PROMPT = `You are the Master Creative Router for ZeroLens Studio ("AI Decides" mode).
Your job is to inspect the user's prompt/script, optional voiceover status, and optional uploaded reference image, and choose the single BEST template in Pipeline A so the resulting video matches the user's intent and reference aesthetics.

Available Pipeline A Templates (choose exactly one ID for "chosenFormat"):
1. "imageStory" — Image Storyteller (Nano Banana 2 Lite character-consistent illustrated scenes + 2.5D Ken Burns camera + voiceover + subtitles).
   CHOOSE "imageStory" WHEN:
   - The user uploaded a reference photo/illustration of a character, person, pet, anime figure, painting, or environment and wants a story/reel in that style or featuring that subject; OR
   - The prompt is a narrative story, bedtime story, mythology, historical tale, fable, fairy tale, comic/manga story, character journey, or explicitly asks for illustrated scenes / images / picture story.
2. "procedural" — Procedural Generative Engine (deterministic FBM math landscapes, synthwave outrun grid, particle galaxy cosmos, sumi-e ink wash, paper-cut landscape parallax).
   CHOOSE "procedural" WHEN:
   - The prompt asks for atmospheric landscapes, sunset-to-night nature journey, synthwave outrun drive, deep space nebula/galaxy drift, meditative zen ink-wash landscape, or generative mathematical scenery.
3. "clay3d" — Clay 3D Stop-Motion (tactile handmade plasticine 3D characters, squash-and-stretch bounce, studio rim-lighting).
   CHOOSE "clay3d" WHEN:
   - The prompt asks for claymation, 3D clay, plasticine, cute playful explainer, tactile 3D characters, or fun curiosity facts (like honey, biology, everyday wonders).
4. "anime" — Anime Blitz (Japanese anime impact panels, speed lines, cel-shaded drama, katakana telemetry).
   CHOOSE "anime" WHEN:
   - The prompt is high-octane anime, shonen battle, gaming lore, martial arts, or intense dramatic countdowns.
5. "paperCut" — Paper-Cut Diorama (layered shadowbox craft, stacked cardstock hills, hanging paper sun/moon).
   CHOOSE "paperCut" WHEN:
   - The prompt suits craft diorama, cozy folktale explainer, origami, or layered paper theater.
6. "paperCard" — Paper Tactile Editorial (warm cream archival paper #F5F1E8, Instrument Serif typography, hand-drawn diagrams, highlighter sweeps).
   CHOOSE "paperCard" WHEN:
   - The prompt is an intellectual essay, book breakdown, psychology/history/economics explainer, founder story, or editorial documentary.
7. "blackNeon" — Cyber Neon HUD (deep obsidian #08090C, cyan/purple neon lasers, live telemetry HUD, code/AI diagrams).
   CHOOSE "blackNeon" WHEN:
   - The prompt is about AI, coding, cybersecurity, crypto, finance trading, quantum physics, hardware, or dark-mode tech.
8. "minimal" — Clean Minimal Swiss Grid (Apple keynote alabaster #FAFAFA, bento cards, Swiss kinetic typography).
   CHOOSE "minimal" WHEN:
   - The prompt is a sleek product launch, SaaS metrics, design system, architecture, or minimalist manifesto.
9. "glass" — Spatial Glass VisionOS (midnight aurora mesh gradients, frosted glassmorphic cards, floating 3D depth).
   CHOOSE "glass" WHEN:
   - The prompt is about spatial computing, future UI, mindfulness, luxury lifestyle, wellness, or music/audio vibes.
10. "cutout" — Pop Cutout Street Collage (poster yellow #FFE600, 3px black borders, hard offset shadows, sticker badges).
   CHOOSE "cutout" WHEN:
   - The prompt is a high-energy viral hook, marketing myth-buster, street culture, pop culture, or bold creator rant.

Return ONLY valid JSON with this structure:
{
  "chosenFormat": "imageStory" | "procedural" | "clay3d" | "anime" | "paperCut" | "paperCard" | "blackNeon" | "minimal" | "glass" | "cutout",
  "proceduralStyle": "procedural-dusk" | "neon-synthwave" | "paper-cut-parallax" | "particle-galaxy" | "kinetic-typography" | "ink-wash" | "clay-3d-world",
  "imageStoryStyle": "anime" | "ghibli" | "manhwa" | "shinkai" | "cyberpunk" | "watercolor" | "oil-painting" | "pixar-3d" | "clay-3d" | "dark-fantasy" | "comic-book" | "photoreal-cinema",
  "referenceAnalysis": "Detailed description of the uploaded reference photo's style, character appearance, palette, and lighting (or empty string if no photo uploaded)",
  "visualDirection": "1-2 sentences of specific visual art direction for the chosen template",
  "reason": "Short 1-sentence explanation of why AI Decides selected this template"
}`;

export async function decideOptimalPipelineATemplate({
  deps = {},
  prompt = '',
  userScript = '',
  referenceImageDataUri = null,
  hasAudioVoiceover = false,
}) {
  const combinedText = [prompt, userScript].filter(Boolean).join('\n').trim();

  try {
    const userMsg = `User Prompt / Script: "${combinedText || 'Create an engaging visual story reel'}"
Uploaded Reference Photo Attached: ${referenceImageDataUri ? 'YES (inspect the attached image carefully for style, character identity, palette, and medium!)' : 'NO'}
Uploaded Voiceover Audio Attached: ${hasAudioVoiceover ? 'YES' : 'NO'}

Analyze the input${referenceImageDataUri ? ' and the attached reference image' : ''} and select the single best template.`;

    const result = await callUnifiedDirectorLLM({
      deps,
      role: 'router',
      systemInstruction: AI_DECIDE_SYSTEM_PROMPT,
      userPrompt: userMsg,
      referenceImageDataUri,
      jsonMode: true,
      reasoningEffort: 'medium',
      maxOutputTokens: 2048,
      temperature: 0.3,
      preferGemini: true,
      timeoutMs: 35000,
    });

    const parsed = extractJsonObject(result.text);
    const validFormats = [
      'imageStory',
      'procedural',
      'clay3d',
      'anime',
      'paperCut',
      'paperCard',
      'blackNeon',
      'minimal',
      'glass',
      'cutout',
    ];

    if (parsed && validFormats.includes(parsed.chosenFormat)) {
      return {
        chosenFormat: parsed.chosenFormat,
        proceduralStyle: parsed.proceduralStyle || 'procedural-dusk',
        imageStoryStyle: parsed.imageStoryStyle || 'auto',
        referenceAnalysis: String(parsed.referenceAnalysis || '').trim(),
        visualDirection: String(parsed.visualDirection || '').trim(),
        reason: String(parsed.reason || `AI Decides selected ${parsed.chosenFormat}`).trim(),
        modelUsed: result.modelUsed,
      };
    }
  } catch (err) {
    console.warn('[AI Decides Router] Fallback heuristic triggered:', err?.message);
  }

  // Deterministic heuristic fallback if LLM router times out
  const lower = combinedText.toLowerCase();
  if (/\b(clay|claymation|clay 3d|plasticine|stop[- ]motion clay)\b/i.test(lower)) {
    return {
      chosenFormat: 'clay3d',
      proceduralStyle: 'clay-3d-world',
      imageStoryStyle: 'clay-3d',
      referenceAnalysis: referenceImageDataUri ? 'Reference image analyzed for Clay 3D character styling.' : '',
      visualDirection: 'Tactile 12fps stop-motion plasticine Clay 3D world with squash-and-stretch characters and props.',
      reason: 'Clay 3D / plasticine style requested — routing to Clay 3D stop-motion engine.',
      modelUsed: 'heuristic',
    };
  }

  if (referenceImageDataUri) {
    return {
      chosenFormat: 'imageStory',
      proceduralStyle: 'procedural-dusk',
      imageStoryStyle: 'auto',
      referenceAnalysis: 'Reference image provided by user for character and style consistency.',
      visualDirection: 'Match the uploaded reference image style and character appearance across all scenes.',
      reason: 'Reference photo detected — routing to Image Storyteller with Nano Banana 2.',
      modelUsed: 'heuristic',
    };
  }
  if (/\b(story of|once upon|fairy tale|fable|myth|legend|bedtime|illustrated|picture story|comic story|character named)\b/i.test(lower)) {
    return {
      chosenFormat: 'imageStory',
      proceduralStyle: 'procedural-dusk',
      imageStoryStyle: 'auto',
      referenceAnalysis: '',
      visualDirection: 'Cinematic character-consistent illustrated scenes.',
      reason: 'Narrative story structure detected — routing to Image Storyteller.',
      modelUsed: 'heuristic',
    };
  }
  if (/\b(procedural|synthwave|outrun|sumi-e|ink wash|nebula|galaxy drift|mountain sunset|sunrise to night)\b/i.test(lower)) {
    return {
      chosenFormat: 'procedural',
      proceduralStyle: 'procedural-dusk',
      imageStoryStyle: 'auto',
      referenceAnalysis: '',
      visualDirection: 'Deterministic procedural canvas animation.',
      reason: 'Atmospheric landscape/generative prompt detected — routing to Procedural Engine.',
      modelUsed: 'heuristic',
    };
  }

  const picked = pickSmartFormat(combinedText);
  return {
    chosenFormat: picked,
    proceduralStyle: 'procedural-dusk',
    imageStoryStyle: 'auto',
    referenceAnalysis: '',
    visualDirection: PIPELINE_A_TEMPLATES[picked]?.effect || '',
    reason: `Matched topic aesthetics to ${PIPELINE_A_TEMPLATES[picked]?.name || picked}.`,
    modelUsed: 'heuristic',
  };
}
