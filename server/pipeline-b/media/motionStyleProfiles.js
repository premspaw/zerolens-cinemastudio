// server/pipeline-b/media/motionStyleProfiles.js — Context-Aware Visual Design Styles & Pacing Profiles
// Strict ZeroLens Law: File must remain <= 600 lines.

export const STYLE_PROFILES = Object.freeze({
  editorial_paper: {
    id: 'editorial_paper',
    label: 'Warm Editorial Paper',
    primaryAccent: '#E4491B',
    secondaryAccent: '#1C1917',
    paletteMood: 'warm cream paper (#FAF6EE), crisp charcoal ink (#1C1917), terracotta & amber highlighter accents',
    hydrogenGuidance:
      'Use a warm editorial paper aesthetic: tactile cream/ivory paper surfaces (#FAF6EE / #F4EDE0), rich charcoal ink (#1C1917), subtle paper drop shadows, hand-drawn ink underlines, highlighter marker sweeps (#FDE047 or #FDBA74), and clean serif/editorial sans typography. Avoid dark cyber/neon HUD boxes.',
  },
  ui_ux_glass: {
    id: 'ui_ux_glass',
    label: 'Modern UI/UX Glass',
    primaryAccent: '#38BDF8',
    secondaryAccent: '#818CF8',
    paletteMood: 'crisp slate glass, luminous indigo/sky accents, clean SaaS product UI polish',
    hydrogenGuidance:
      'Use a sleek modern UI/UX product aesthetic: refined frosted cards, crisp vector icons, smooth interactive micro-states, clean sans-serif hierarchy, and subtle depth shadows. Keep it contemporary and minimal—never cluttered.',
  },
  minimal_kinetic: {
    id: 'minimal_kinetic',
    label: 'Minimal Keynote Typography',
    primaryAccent: '#0F172A',
    secondaryAccent: '#2563EB',
    paletteMood: 'high-clarity off-white/soft-tint surfaces, bold typographic contrast, crisp geometric precision',
    hydrogenGuidance:
      'Use an Apple-Keynote minimalist aesthetic: generous whitespace, bold ultra-clean typography, crisp geometric shapes or single-concept vector diagrams, and restrained high-contrast accents (#2563EB or #111827). Zero visual clutter.',
  },
  clay_tactile: {
    id: 'clay_tactile',
    label: 'Clay 3D & Tactile Stop-Motion',
    primaryAccent: '#F97316',
    secondaryAccent: '#34D399',
    paletteMood: 'warm matte clay pastels, soft rounded 3D gradients, playful squash-and-stretch physics',
    hydrogenGuidance:
      'Use a sculpted clay/tactile 3D-feel SVG aesthetic: soft rounded forms, multi-stop matte lighting gradients, gentle specular highlights, squash-and-stretch spring motion, and warm playful colors.',
  },
  blueprint_diagram: {
    id: 'blueprint_diagram',
    label: 'Architectural Blueprint & Flow',
    primaryAccent: '#0EA5E9',
    secondaryAccent: '#10B981',
    paletteMood: 'clean schematic grid, precision line art, connected flow nodes, progressive stroke drawing',
    hydrogenGuidance:
      'Use an architectural diagram / schematic aesthetic: crisp technical lines, animated stroke-dashoffset connectors, clear node relationships, and clean directional arrows explaining how parts work together.',
  },
  organic_story: {
    id: 'organic_story',
    label: 'Organic Narrative Illustration',
    primaryAccent: '#10B981',
    secondaryAccent: '#F59E0B',
    paletteMood: 'natural atmospheric gradients, expressive symbolic illustration, warm storytelling motion',
    hydrogenGuidance:
      'Use a warm, organic illustrated storytelling aesthetic: expressive multi-part SVG metaphors (people, nature, time, momentum, emotion), smooth atmospheric glows, and fluid organic motion curves.',
  },
  cinematic_dark: {
    id: 'cinematic_dark',
    label: 'Cinematic Studio Contrast',
    primaryAccent: '#F59E0B',
    secondaryAccent: '#EF4444',
    paletteMood: 'deep studio obsidian, dramatic rim highlights, bold contrast typography',
    hydrogenGuidance:
      'Use a cinematic high-contrast studio aesthetic: deep charcoal/obsidian backdrops, crisp dramatic rim lighting, purposeful spotlight gradients, and strong editorial typography.',
  },
});

export const PACE_PROFILES = Object.freeze({
  slow: {
    id: 'slow',
    enterSec: 0.42,
    exitSec: 0.35,
    minAnimatedBeatSec: 2.2,
    maxHeroes: 3,
    hydrogenGuidance:
      'SLOW CINEMATIC EDITING: Unhurried, breathable pacing. Smooth 0.40s entrance, gentle continuous drift/progression across the full duration, generous dwell time so the viewer absorbs the idea, and a soft 0.35s fade-out exit. Never rush or jerk.',
  },
  normal: {
    id: 'normal',
    enterSec: 0.28,
    exitSec: 0.26,
    minAnimatedBeatSec: 1.4,
    maxHeroes: 4,
    hydrogenGuidance:
      'NORMAL EDITORIAL PACING: Natural human reel rhythm. Crisp 0.26s ease-out entrance, rhythmic multi-phase progression synced to spoken phrases, clean settle, and smooth 0.25s exit fade.',
  },
  fast: {
    id: 'fast',
    enterSec: 0.18,
    exitSec: 0.18,
    minAnimatedBeatSec: 1.0,
    maxHeroes: 5,
    hydrogenGuidance:
      'FAST ENERGETIC EDITING: High-retention snappy pacing. Punchy 0.18s overshoot spring entrance, crisp word-locked visual hits, energetic secondary accents, and clean 0.18s exit without abrupt snapping.',
  },
});

/**
 * Infers a context-appropriate visual design style from explicit templateId + spoken topic.
 */
export function inferVisualDirection({ templateId = 'storyExplainer', text = '', existing = null } = {}) {
  if (existing && existing.designStyle && STYLE_PROFILES[existing.designStyle]) {
    return {
      ...STYLE_PROFILES[existing.designStyle],
      ...existing,
    };
  }
  if (templateId === 'paperCard') return { domain: 'editorial', designStyle: 'editorial_paper', ...STYLE_PROFILES.editorial_paper };
  if (templateId === 'clay3d') return { domain: 'creative', designStyle: 'clay_tactile', ...STYLE_PROFILES.clay_tactile };

  const lower = String(text || '').toLowerCase();
  if (/\b(ui|ux|design|figma|app|saas|website|software|code|api|ai|workflow|product|interface|dashboard|tool)\b/.test(lower)) {
    return { domain: 'tech_product', designStyle: 'ui_ux_glass', ...STYLE_PROFILES.ui_ux_glass };
  }
  if (/\b(architecture|system|physics|engineering|mechanism|engine|pipeline|algorithm|science|network)\b/.test(lower)) {
    return { domain: 'systems_science', designStyle: 'blueprint_diagram', ...STYLE_PROFILES.blueprint_diagram };
  }
  if (/\b(health|body|brain|sleep|food|habit|mindset|life|story|feel|morning|fitness|nature|human)\b/.test(lower)) {
    return { domain: 'life_health', designStyle: 'organic_story', ...STYLE_PROFILES.organic_story };
  }
  if (/\b(money|invest|business|career|write|book|learn|lesson|note|journal|mistake|secret|creator|video|record|reel)\b/.test(lower)) {
    return { domain: 'creator_editorial', designStyle: 'editorial_paper', ...STYLE_PROFILES.editorial_paper };
  }
  return { domain: 'general_explainer', designStyle: 'minimal_kinetic', ...STYLE_PROFILES.minimal_kinetic };
}

export function getStyleProfile(designStyle = 'minimal_kinetic') {
  return STYLE_PROFILES[designStyle] || STYLE_PROFILES.minimal_kinetic;
}

export function getPaceProfile(cuttingPace = 'normal') {
  return PACE_PROFILES[cuttingPace] || PACE_PROFILES.normal;
}

/**
 * Builds the system + user prompts for Gemini 4 Hydrogen so motionDirector.js stays modular.
 */
export function buildHydrogenScenePrompts({ sc, box, dur, isFullScreen, modelName }) {
  const styleProfile = getStyleProfile(sc.visualStyle || 'minimal_kinetic');
  const paceProfile = getPaceProfile(sc.cuttingPace || 'normal');
  const wordCues = (sc.words || [])
    .map((w) => `  t=${Math.max(0, w.start - sc.start).toFixed(2)}s "${w.word}"`)
    .join('\n');

  const sceneSystemPrompt = [
    `You are "Gemini 4 Hydrogen" (${modelName}), the Principal Motion Graphics and SVG Animation Engineer for ZeroLens.`,
    `Stage 1 (Gemini 4 Argon) analyzed the whole video and chose a cohesive visual design style and editorial rhythm.`,
    `Stage 2 (you, Gemini 4 Hydrogen) must write ONE bespoke, ultra-clean 60fps React/SVG animation component for this beat that matches the story context, chosen visual design language, and editing pace.`,
  ].join(' ');

  const canvasRule = isFullScreen
    ? `4. FULL-SCREEN CANVAS CONTRACT: Render ONE 1080x1920 full-stage animated visual scene in the "${styleProfile.label}" aesthetic tailored to the concept (never a generic repeated dark tech card). Root: <div style={{ position: "relative", width: 1080, height: 1920, overflow: "hidden" }}>. Develop smoothly across the full ${dur.toFixed(2)}s duration with clean entrance & graceful fade-out exit so returning to the speaker feels like a real film edit.`
    : `4. LOCAL CANVAS CONTRACT (prevents off-screen drift): Your component renders inside a ${box.width}x${box.height}px negative-space box (${box.zone}). Root: <div style={{ position: "relative", width: ${box.width}, height: ${box.height} }}>. Host places box at left:${box.x}, top:${box.y}. Match the "${styleProfile.label}" aesthetic and keep artwork strictly within local 0..${box.width} x 0..${box.height} to protect the speaker's face.`;

  const scenePrompt = [
    `Build ONE bespoke illustrated 60fps SVG animation for this Hero Beat:`,
    `- SCENE: ${sc.scene}   DURATION: ${dur.toFixed(2)}s   MODE: ${isFullScreen ? 'FULL-SCREEN' : `LOCAL (${box.zone})`}`,
    sc.storyContext ? `- OVERALL REEL CONTEXT: "${String(sc.storyContext).slice(0, 260)}"` : '',
    `- DESIGN STYLE (${styleProfile.id}): ${styleProfile.hydrogenGuidance}`,
    `- EDITING PACE (${paceProfile.id.toUpperCase()}): ${paceProfile.hydrogenGuidance}`,
    `- SPOKEN WORDS THIS BEAT: "${sc.spokenDialogue || ''}"`,
    `- HEADLINE: ${sc.headline || ''}   ACCENT: ${sc.accentColor || styleProfile.primaryAccent}`,
    `- VISUAL METAPHOR DIRECTIVE (from Argon): ${sc.motionIntent || 'Dramatize spoken concept'}`,
    `- SAFE BOX: left:${box.x}, top:${box.y}, width:${box.width}, height:${box.height} on 1080x1920 stage`,
    wordCues ? `- WORD TIMINGS:\n${wordCues}` : '',
    ``,
    `NON-NEGOTIABLE HYDROGEN CRAFT RULES:`,
    `1. Write ONE pure deterministic function: function Scene${sc.scene}({ t, p, W, H }) { ... } where t = local seconds (0..${dur.toFixed(2)}), p = 0..1 progress.`,
    `2. ALL motion computed mathematically from t and p (smooth eases, word-synced reveals, gentle float/settle, and smooth exit fade in the final ${paceProfile.exitSec.toFixed(2)}s; NO framer-motion hooks, NO useEffect/useState/useRef, NO Math.random, NO timers).`,
    `3. DO NOT output a generic dark HUD badge or canned icon unless the topic is literally technical code/HUD. Match "${styleProfile.label}" and illustrate the real visual situation in SPOKEN WORDS.`,
    canvasRule,
    `5. DWELL & SMOOTH EDITOR TRANSITION: Never hurry or cut off mid-motion. Enter smoothly over ~${paceProfile.enterSec.toFixed(2)}s, unfold organically with WORD TIMINGS across the full ${dur.toFixed(2)}s, and ease/fade out cleanly at the end.`,
    `6. Stage is 1080x1920 (9:16). Clean JS/JSX inline SVG only (no TypeScript parameter type annotations).`,
    `Return ONLY the function code.`,
  ].filter(Boolean).join('\n');

  return { sceneSystemPrompt, scenePrompt };
}
