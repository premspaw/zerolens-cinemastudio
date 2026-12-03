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
Your job is to inspect the user's prompt/script, optional voiceover status, and optional uploaded reference image, and choose the single BEST template in Pipeline A so the resulting video matches the user's intent, explicit style instructions, and reference aesthetics.

CRITICAL ROUTING RULES:
- **CONTEXT FIRST (UNDERSTAND SPOKEN AUDIO TRANSCRIPT + USER PROMPT TOGETHER)**:
  • When \`Uploaded Voiceover Audio Attached: YES\`, read the \`Spoken Audio Transcript\` to understand the real story, subject, tone, and narrative beats, AND read the \`User Prompt / Style Note\` for any style or character preferences!
  • Even if the user ONLY gave an audio file + a 2-word style preference (e.g., "3D cartoon", "stickman", "watercolor storybook", "anime style") or ZERO text prompt at all, NEVER route to a static single-frame visual — route to a multi-beat animated template (or \`isCustomStyle: true\` multi-beat code animation) so scenes change dynamically on every spoken beat!
- **USER CUSTOM / NEW STYLE IN PROMPT WINS 100%**: If the user did NOT pick a template and describes a completely new or specific visual style in their prompt that is not one of the preset templates (e.g., "1980s VHS pixel art", "watercolor storybook", "charcoal ink", "isometric 3D diorama", "stained glass", "blueprint schematic", "retro 90s anime VHS", "oil painting", "low-poly 3D", or custom hex colors/moods/mediums), set "isCustomStyle": true and design a complete bespoke "customStyle" spec (name, renderEngine: "threejs" | "canvas2d" | "svg" | "hybrid", palette, artDirection, typography, motionPhysics)! Pick "motion3d" as chosenFormat when the custom style benefits from Three.js 3D, or the closest structural engine otherwise — the downstream generator will honor "customStyle" 100% across ALL story/audio beats without forcing preset template colors/rules.
- **PRESET TEMPLATE MATCH**: If the user explicitly names one of the preset templates ("clay 3D", "claymation", "3D cartoon", "toon 3D", "anime", "paper cut", "paper card", "black neon", "minimal", "glass", "cutout", "procedural", "stickman", "3D motion", "fable cutout", "vox", "kurzgesagt", "chalkboard", "apple keynote", "3D mascot"), choose that matching template and set "isCustomStyle": false.
- **DEFAULT TO CODE-DRIVEN MOTION TEMPLATES**: For general reels, explainers, stories, dialogues, uploaded voiceovers, or custom-style prompts, choose a multi-beat code-driven animation engine — NOT imageStory.
- **NEVER DEFAULT TO "imageStory" FOR NORMAL STORIES OR DIALOGUE PROMPTS**: ONLY choose "storyBeatReel" / "imageStory" when the user EXPLICITLY asks for an "image story", "illustrated photo story", "picture book", or "photorealistic images", or attached a reference photo they want illustrated frame-by-frame. Even if audio is attached with a short style prompt, keep it in multi-beat code-driven animation unless image frames were explicitly requested!

Available Pipeline A Templates (choose exactly one ID for "chosenFormat"):
1. "clay3d" — Clay 3D Stop-Motion (tactile handmade plasticine 3D characters, squash-and-stretch bounce, studio rim-lighting).
   CHOOSE "clay3d" WHEN: The prompt asks for claymation, 3D clay, plasticine, cute playful explainer, tactile 3D characters/vehicles, animals, or fun curiosity facts.
2. "anime" — Anime Blitz (Japanese anime impact panels, speed lines, cel-shaded drama, katakana telemetry).
   CHOOSE "anime" WHEN: The prompt is high-octane anime, shonen battle, gaming lore, martial arts, action hero, or intense dramatic countdowns.
3. "paperCut" — Paper-Cut Diorama (layered shadowbox craft, stacked cardstock hills, hanging paper sun/moon).
   CHOOSE "paperCut" WHEN: The prompt suits craft diorama, cozy folktale, mythology/fable, origami, nature/scenic journey, or layered paper theater.
4. "paperCard" — Paper Tactile Editorial (warm cream archival paper #F5F1E8, Instrument Serif typography, hand-drawn diagrams, highlighter sweeps).
   CHOOSE "paperCard" WHEN: The prompt is an intellectual essay, book breakdown, psychology/history/economics explainer, founder story, or editorial documentary.
5. "blackNeon" — Cyber Neon HUD (deep obsidian #08090C, cyan/purple neon lasers, live telemetry HUD, code/AI diagrams).
   CHOOSE "blackNeon" WHEN: The prompt is about AI, coding, cybersecurity, crypto, finance trading, quantum physics, hardware, or dark-mode tech.
6. "procedural" — Procedural Generative Engine (deterministic FBM math landscapes, synthwave outrun grid, particle galaxy cosmos, sumi-e ink wash, paper-cut landscape parallax).
   CHOOSE "procedural" WHEN: The prompt asks for atmospheric landscapes, sunset-to-night nature journey, ocean/beach drive, synthwave outrun drive, deep space nebula/galaxy drift, meditative zen ink-wash landscape, or generative mathematical scenery.
7. "minimal" — Clean Minimal Swiss Grid (Apple keynote alabaster #FAFAFA, bento cards, Swiss kinetic typography).
   CHOOSE "minimal" WHEN: The prompt is a sleek product launch, SaaS metrics, design system, architecture, or minimalist manifesto.
8. "glass" — Spatial Glass VisionOS (midnight aurora mesh gradients, frosted glassmorphic cards, floating 3D depth).
   CHOOSE "glass" WHEN: The prompt is about spatial computing, future UI, mindfulness, luxury lifestyle, wellness, or music/audio vibes.
9. "cutout" — Pop Cutout Street Collage (poster yellow #FFE600, 3px black borders, hard offset shadows, sticker badges).
   CHOOSE "cutout" WHEN: The prompt is a high-energy viral hook, marketing myth-buster, street culture, pop culture, or bold creator rant.
10. "stickman" — Stickman DEMIC (warm parchment #E4DFD3 backdrop, articulated #161614 ink stick-figure rigs, crimson #D93829 contrast highlights, hatched props, split-screen comparisons or << REWIND story arcs).
   CHOOSE "stickman" WHEN: The prompt asks for stickman, stick figure, DEMIC style, comparison vs reel ("Perfectionist vs Action Taker"), habit/mindset contrast, before/after rewind story, or minimalist black-and-red line animation.
11. "motion3d" — 3D Motion (Z8 Argon + Nitrogen prompt-adaptive Three.js 3D product promos, kinetic retail posters, medical/luxury caustic ads, educational 3D explainers & gl3d SaaS spatial UI).
   CHOOSE "motion3d" WHEN: The prompt asks for 3D motion, 3D product promo/commercial (food, beverage, gym supplement, sneaker, bottle, gadget), flash sale kinetic poster, medical/skin/hair clinic luxury promo, or 3D spatial SaaS UI demo.
12. "fable_cutout_story" — Fable Cutout Story (5-layer storybook cutout diorama with per-beat atmospheric palettePreset shifts like morning_pastoral/night_tragedy/stormy_maritime/feudal_noir/dusk_betrayal/dawn_redemption, ghosted far backdrop, 3-6 varied cast cutouts with crisp #DCDAD2-#EAE8E0 hairline outlines, micro-detailed props, foreground framing, and centered single-word captions).
   CHOOSE "fable_cutout_story" WHEN: The prompt is a story, fable, parable, moral tale, folktale, legend, allegory, bedtime story, Aesop/Panchatantra story, or character-driven dramatic narrative arc.
13. "newsroom" — Newsroom Print Broadsheet (clean off-white newsprint #F7F4EB, deep crimson red accent #B91C1C, serif headline + sans-serif body, print newspaper masthead & slow camera pans to highlighted headlines, crisp translated title card, sequential numbered/iconic fact cards linked by arrows, and source attribution card with zero decorative effects).
   CHOOSE "newsroom" WHEN: The prompt is a newspaper/press article explainer (e.g. People's Daily, NYT, FT, Economist, print edition), journalism breakdown, policy/summit briefing, archival press clipping, or asks for a clean newsroom / broadsheet look.
14. "vox" — Vox Documentary Editorial (archival newsprint #F4EFE4 + grid, animated Vox yellow #FFE600 marker highlighter sweeps, annotated topographic/city maps with pulsing pins & elbow callout leader lines, live animated data-journalism bar/line charts, and angled archival press clippings with kraft masking tape).
   CHOOSE "vox" WHEN: The prompt asks for Vox style, Johnny Harris style, data journalism, annotated map explainer, geopolitical/city history breakdown, or documentary infographic reel.
15. "appleKeynote" — Apple Keynote Launch (pure OLED black #000000, brushed titanium bento spec cards, glowing silicon chip die with circuit traces, diagonal glass sheen sweep, and silky cubic eases).
   CHOOSE "appleKeynote" WHEN: The prompt asks for Apple style, Cupertino keynote, hardware/chip/phone/SaaS launch, or sleek dark titanium bento spec reveal.
16. "kurzgesagt" — Kurzgesagt Flat-Vector Science (deep cosmic indigo #0B1026, twinkling stars, orbiting crescent-shaded planets/atoms, friendly geometric science mascot, vibrant cyan/gold/coral flat vectors).
   CHOOSE "kurzgesagt" WHEN: The prompt asks for Kurzgesagt style, space/cosmic/astronomy/biology science explainer, or colorful flat-vector educational animation.
17. "chalkboard" — Chalkboard Math / 3Blue1Brown (matte slate blackboard #10151C, animated chalk coordinate axes, drawn curves, moving tangent vectors, and boxed theorem proofs).
   CHOOSE "chalkboard" WHEN: The prompt asks for chalkboard, blackboard, 3Blue1Brown, math, calculus, physics, algorithm, or equation visual proof.
18. "logo3d" — 3D Logo Reveal (Three.js beveled brushed-gold & obsidian 3D medallion, PMREMGenerator studio reflections, orbiting halo rings & gold dust).
   CHOOSE "logo3d" WHEN: The prompt asks for a 3D logo intro, brand emblem reveal, luxury gold/chrome monogram, or channel opener.
19. "gourmetDish" — 3D Dish & Cafe Showcase (Three.js rotating ceramic bowl on walnut turntable, plated gourmet dish, rising volumetric steam, warm spice embers & culinary price stamp).
   CHOOSE "gourmetDish" WHEN: The prompt asks for a food/dish promo, restaurant menu reel, biryani/cafe/bistro showcase, or Swiggy/Zomato food ad.
20. "mascot3d" — 3D Character Mascot (Three.js articulated vinyl-toy chibi character on studio podium with blinking eyes, waving arms, squash-and-stretch bounce & orbiting 3D props).
   CHOOSE "mascot3d" WHEN: The prompt asks for a 3D character mascot, cute 3D toy character, Duolingo-style mascot host, or 3D avatar explainer.
21. "deviceMockup3d" — 3D App Mockup (Three.js beveled brushed-titanium smartphone with Dynamic Island, live animated app UI dashboard & sweeping glass sheen).
   CHOOSE "deviceMockup3d" WHEN: The prompt asks for a 3D phone mockup, mobile app launch reel, iPhone 3D showcase, or SaaS mobile app promo.
22. "universalExplainer" — Universal Explainer Engine (prompt-adaptive espresso & cream editorial cards, 3-step overview grid, live typewriter verification bar, 3D tilted grid map, rolling number counters, angled StampSlam seals & adaptive progress HUD).
   CHOOSE "universalExplainer" WHEN: The prompt asks for a checklist, step-by-step guide, 3-step/5-step framework, D2C/SaaS breakdown, real-estate/legal checklist, or structured explainer reel (15s–90s).
23. "storyBeatReel" — Image Story (fast beat-synced Nano Banana Lite 1:1 illustrated scenes + letterbox + voiceover & karaoke).
   CHOOSE "storyBeatReel" ONLY WHEN:
   - Uploaded Reference Photo Attached is YES and the user wants scenes matching that photo; OR
   - The prompt EXPLICITLY asks for illustrated/image/picture/photo scenes ("image story", "illustrated", "picture book", "photo reel", "comic story").

24. "toon3d" — Toon 3D Story (cel-shaded 3D cartoon world with 3-step gradient ramps, #1B1330 ink outlines, multi-layer 3D parallax ridges, articulated 3D cartoon characters & varied 3D camera moves).
   CHOOSE "toon3d" WHEN: The prompt asks for 3D cartoon, toon 3D, cel-shaded 3D story, animated 3D story world, or playful 3D adventure.
25. "storyReel2d" — 2D Night-Noir Suspense Series (flat 2D dark thriller/horror story reel with top-down/corridor shots, countdown HUD & dramatic tension).
   CHOOSE "storyReel2d" WHEN: The prompt asks for a Hindi/Hinglish/English horror, mystery, crime, paranormal, or multi-part cliffhanger suspense story.
26. "dataChart" / "mapStory" / "textMessage" / "kineticType":
   CHOOSE "dataChart" for pure financial/statistical chart races, "mapStory" for geographic border/flight/empire map explainers, "textMessage" for iMessage/WhatsApp chat threads, or "kineticType" for high-impact word-by-word kinetic typography reels.

Return ONLY valid JSON with this structure:
{
  "chosenFormat": "clay3d" | "toon3d" | "anime" | "paperCut" | "paperCard" | "newsroom" | "vox" | "appleKeynote" | "kurzgesagt" | "chalkboard" | "logo3d" | "gourmetDish" | "mascot3d" | "deviceMockup3d" | "universalExplainer" | "storyReel2d" | "dataChart" | "mapStory" | "textMessage" | "kineticType" | "blackNeon" | "procedural" | "minimal" | "glass" | "cutout" | "stickman" | "motion3d" | "fable_cutout_story" | "storyBeatReel",
  "isCustomStyle": true | false,
  "customStyle": {
    "name": "Short name of the user's bespoke visual style (e.g. '1980s VHS Pixel Noir' or 'Chalkboard Physics')",
    "renderEngine": "threejs" | "canvas2d" | "svg" | "hybrid",
    "palette": {
      "bg": "#hex",
      "paper": "#hex",
      "ink": "#hex",
      "accent": "#hex",
      "secondary": "#hex"
    },
    "artDirection": "2-3 sentences detailing exact textures, shading, lighting, camera feel, and character/world look from the user's prompt",
    "typography": "Font mood, caption treatment, and dialogue presentation style",
    "motionPhysics": "Exact motion rhythm, transitions, and atmospheric effects"
  },
  "proceduralStyle": "procedural-dusk" | "neon-synthwave" | "paper-cut-parallax" | "particle-galaxy" | "kinetic-typography" | "ink-wash" | "clay-3d-world",
  "imageStoryStyle": "anime" | "ghibli" | "manhwa" | "shinkai" | "cyberpunk" | "watercolor" | "oil-painting" | "pixar-3d" | "clay-3d" | "dark-fantasy" | "comic-book" | "photoreal-cinema",
  "referenceAnalysis": "Detailed description of the uploaded reference photo's style, character appearance, palette, and lighting (or empty string if no photo uploaded)",
  "visualDirection": "1-2 sentences of specific visual art direction honoring any style/colors/mood the user wrote in their prompt",
  "reason": "Short 1-sentence explanation of why AI Decides selected this approach"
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
    const userMsg = `User Prompt / Style Note: "${prompt || '(none — infer from spoken audio or create an original story)'}"
${userScript ? `Spoken Audio / Narration Transcript: "${userScript}"\n` : ''}Uploaded Reference Photo Attached: ${referenceImageDataUri ? 'YES (inspect the attached image carefully for style, character identity, palette, and medium!)' : 'NO'}
Uploaded Voiceover Audio Attached: ${hasAudioVoiceover ? 'YES (multi-beat audio story — visuals MUST evolve beat-by-beat with the spoken transcript!)' : 'NO'}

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
      'storyBeatReel',
      'imageStory',
      'procedural',
      'clay3d',
      'toon3d',
      'anime',
      'paperCut',
      'paperCard',
      'blackNeon',
      'minimal',
      'glass',
      'cutout',
      'stickman',
      'motion3d',
      'fable_cutout_story',
      'newsroom',
      'vox',
      'appleKeynote',
      'kurzgesagt',
      'chalkboard',
      'logo3d',
      'gourmetDish',
      'mascot3d',
      'deviceMockup3d',
      'universalExplainer',
      'storyReel2d',
      'textMessage',
      'dataChart',
      'mapStory',
      'kineticType',
    ];

    if (parsed && validFormats.includes(parsed.chosenFormat)) {
      const customStyle =
        parsed.isCustomStyle && parsed.customStyle && typeof parsed.customStyle === 'object'
          ? {
              name: String(parsed.customStyle.name || 'Custom Prompt Style').trim(),
              renderEngine: ['threejs', 'canvas2d', 'svg', 'hybrid'].includes(String(parsed.customStyle.renderEngine || '').toLowerCase())
                ? String(parsed.customStyle.renderEngine).toLowerCase()
                : 'hybrid',
              palette: parsed.customStyle.palette && typeof parsed.customStyle.palette === 'object' ? parsed.customStyle.palette : null,
              artDirection: String(parsed.customStyle.artDirection || parsed.visualDirection || '').trim(),
              typography: String(parsed.customStyle.typography || '').trim(),
              motionPhysics: String(parsed.customStyle.motionPhysics || '').trim(),
            }
          : null;
      return {
        chosenFormat: parsed.chosenFormat,
        isCustomStyle: Boolean(customStyle),
        customStyle,
        proceduralStyle: parsed.proceduralStyle || 'procedural-dusk',
        imageStoryStyle: parsed.imageStoryStyle || 'auto',
        referenceAnalysis: String(parsed.referenceAnalysis || '').trim(),
        visualDirection: String(parsed.visualDirection || '').trim(),
        reason: String(parsed.reason || `AI Decides selected ${customStyle ? customStyle.name : parsed.chosenFormat}`).trim(),
        modelUsed: result.modelUsed,
      };
    }
  } catch (err) {
    console.warn('[AI Decides Router] Fallback heuristic triggered:', err?.message);
  }

  // Deterministic heuristic fallback if LLM router times out
  const lower = combinedText.toLowerCase();
  if (/\b(newsroom|newspaper|broadsheet|print\s+edition|masthead|people'?s\s*daily|人民日报|press\s+clipping|article\s+explainer)\b/i.test(combinedText)) {
    return {
      chosenFormat: 'newsroom',
      proceduralStyle: 'kinetic-typography',
      imageStoryStyle: 'auto',
      referenceAnalysis: referenceImageDataUri ? 'Reference image analyzed for editorial layout.' : '',
      visualDirection: 'Clean newsroom broadsheet (#F7F4EB paper, #B91C1C deep red accent), serif headlines with sans-serif body, slow pans across printed columns, linked fact cards, and zero decorative effects.',
      reason: 'Newspaper / newsroom print article explainer detected — routing to Newsroom Print template.',
      modelUsed: 'heuristic',
    };
  }
  if (/\b(fable|parable|moral\s+(?:story|tale|lesson)|folktale|folk\s+tale|aesop|panchatantra|allegory|once\s+upon\s+a\s+time|bedtime\s+story|fable_cutout_story)\b/i.test(lower)) {
    return {
      chosenFormat: 'fable_cutout_story',
      proceduralStyle: 'paper-cut-parallax',
      imageStoryStyle: 'auto',
      referenceAnalysis: referenceImageDataUri ? 'Reference image analyzed for fable cutout character styling.' : '',
      visualDirection: '5-layer storybook cutout diorama with per-beat atmospheric palettePreset shifts, crisp #DCDAD2-#EAE8E0 hairline cast outlines, micro-detailed props, and centered single-word captions.',
      reason: 'Story/parable/moral/fable prompt detected — routing to Fable Cutout Story engine.',
      modelUsed: 'heuristic',
    };
  }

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
      chosenFormat: 'storyBeatReel',
      proceduralStyle: 'procedural-dusk',
      imageStoryStyle: 'auto',
      referenceAnalysis: 'Reference image provided by user for character and style consistency.',
      visualDirection: 'Match the uploaded reference image style and character appearance across all scenes.',
      reason: 'Reference photo detected — routing to Image Story with Nano Banana Lite.',
      modelUsed: 'heuristic',
    };
  }
  if (/\b(illustrated|picture story|photo story|image story|picture book|photoreal|realistic photo|comic story)\b/i.test(lower)) {
    return {
      chosenFormat: 'storyBeatReel',
      proceduralStyle: 'procedural-dusk',
      imageStoryStyle: 'auto',
      referenceAnalysis: '',
      visualDirection: 'Fast beat-synced illustrated scenes with consistent character art.',
      reason: 'Explicit image/illustrated story style requested — routing to Image Story.',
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
