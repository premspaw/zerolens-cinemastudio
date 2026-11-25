// server/pipeline-b/media/motionStyleProfiles.js — Context-Aware Visual Design Styles & Pacing Profiles
// Strict ZeroLens Law: File must remain <= 600 lines.
import { buildPipelineBMotionBankContext } from '../../routes/zAnimatorBrain.js';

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
  motion_3d: {
    id: 'motion_3d',
    label: 'Z8 Prompt-Adaptive 3D Motion',
    primaryAccent: '#FFB800',
    secondaryAccent: '#E4002B',
    paletteMood: 'prompt-extracted brand colors, 3D product/gl3d spatial panels, studio rim & sunburst glare, kinetic retail/luxury typography',
    hydrogenGuidance:
      'Use the Z8 Argon + Nitrogen 3D Motion design language: extract colors and glare mood strictly from the spoken topic (Physical 3D Product -> Three.js/3D shaded mesh + sunburst glare + particles; Medical/Luxury -> obsidian/emerald + champagne gold caustic sweep + serif; SaaS UI -> spatial gl3d glass UI panels + sheen band; Retail/Offer -> bold color inversion + rotated sticker stamps; Educational -> 3D prism/diagram nodes). In local negative-space beats keep background 100% transparent so only the 3D object, glare, and badge float beside the speaker.',
  },
  medical_luxury: {
    id: 'medical_luxury',
    label: 'Medical & Editorial Luxury',
    primaryAccent: '#0D9488',
    secondaryAccent: '#D4AF37',
    paletteMood: 'clinical emerald/teal (#0D9488), champagne gold (#D4AF37), clean pearl & deep slate',
    hydrogenGuidance:
      'Use a refined medical & clinical luxury aesthetic: crisp pearl/obsidian surfaces, clinical teal (#0D9488) and champagne gold (#D4AF37) accents, smooth anatomical/cellular vector diagrams, caustic light sweeps, and serene editorial typography.',
  },
  educational_explainer: {
    id: 'educational_explainer',
    label: 'Educational Visual Breakdown',
    primaryAccent: '#2563EB',
    secondaryAccent: '#F59E0B',
    paletteMood: 'high-clarity studio slate/cream, cobalt blue (#2563EB) & amber (#F59E0B) step diagrams',
    hydrogenGuidance:
      'Use a crystal-clear educational explainer aesthetic: progressive step-by-step animated diagrams, cause-and-effect arrows, clean visual metaphors, and labeled geometric callouts synced directly to the speaker’s explanation.',
  },
  product_promo: {
    id: 'product_promo',
    label: '3D Product & Promotional Impact',
    primaryAccent: '#E4002B',
    secondaryAccent: '#FFB800',
    paletteMood: 'bold brand floods, studio rim glare, rotated price/offer badges, kinetic bursts',
    hydrogenGuidance:
      'Use a high-converting product promo aesthetic: bold brand color energy, 3D-shaded hero product props with specular rim highlights, sunburst glare bursts, and punchy rotated promo/price sticker stamps.',
  },
  image_story: {
    id: 'image_story',
    label: 'Illustrated Image Story',
    primaryAccent: '#F59E0B',
    secondaryAccent: '#D5FF40',
    paletteMood: 'cinematic illustrated story frames, floating subject cutouts, soft 2.5D parallax depth',
    hydrogenGuidance:
      'Use Nano Banana 2 Lite illustrated story images and transparent floating cutouts synced to the speaker beats with smooth 2.5D pop-up and Ken Burns camera motion.',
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
    enterSec: 0.26,
    exitSec: 0.24,
    minAnimatedBeatSec: 1.35,
    maxHeroes: 5,
    hydrogenGuidance:
      'NORMAL EDITORIAL PACING: Natural human reel rhythm. Crisp 0.26s ease-out entrance, rhythmic multi-phase progression synced to spoken phrases, clean settle, and smooth 0.24s exit fade.',
  },
  fast: {
    id: 'fast',
    enterSec: 0.16,
    exitSec: 0.16,
    minAnimatedBeatSec: 0.95,
    maxHeroes: 6,
    hydrogenGuidance:
      'FAST ENERGETIC EDITING: High-retention snappy pacing. Punchy 0.16s overshoot spring entrance, crisp word-locked visual hits, energetic secondary accents, and clean 0.16s exit without abrupt snapping.',
  },
});

/**
 * Infers a context-appropriate visual design style from explicit templateId + spoken topic.
 */
export function inferVisualDirection({ templateId = 'storyExplainer', text = '', existing = null } = {}) {
  // Explicit user-selected templates ALWAYS override Argon's default designStyle
  if (templateId === 'motion3d') return { domain: 'adaptive_3d', designStyle: 'motion_3d', ...STYLE_PROFILES.motion_3d };
  if (templateId === 'imageStory') return { domain: 'image_story', designStyle: 'image_story', ...STYLE_PROFILES.image_story };
  if (templateId === 'paperCard') return { domain: 'editorial', designStyle: 'editorial_paper', ...STYLE_PROFILES.editorial_paper };
  if (templateId === 'clay3d') return { domain: 'creative', designStyle: 'clay_tactile', ...STYLE_PROFILES.clay_tactile };
  if (existing && existing.designStyle && STYLE_PROFILES[existing.designStyle]) {
    return {
      ...STYLE_PROFILES[existing.designStyle],
      ...existing,
    };
  }

  const lower = String(text || '').toLowerCase();
  if (/\b(clinic|derma|skin|hair|dental|medical|doctor|pharma|hospital|serum|aesthetic|medspa|luxury|watch|jewelry|perfume)\b/.test(lower)) {
    return { domain: 'medical_luxury', designStyle: 'medical_luxury', ...STYLE_PROFILES.medical_luxury };
  }
  if (/\b(kfc|burger|protein|whey|supplement|sneaker|bottle|can|promo|promotion|discount|sale|offer|product|unbox|launch|brand)\b/.test(lower)) {
    return { domain: 'product_promo', designStyle: 'product_promo', ...STYLE_PROFILES.product_promo };
  }
  if (/\b(educat|lesson|learn|study|explain|course|tutorial|science|physics|biology|chemistry|math|history|student|exam|step by step)\b/.test(lower)) {
    return { domain: 'educational', designStyle: 'educational_explainer', ...STYLE_PROFILES.educational_explainer };
  }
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
    : `4. LOCAL FLOATING OVERLAY CONTRACT (NO BOXY CARDS!): Your component renders inside a ${box.width}x${box.height}px speaker-safe zone (${box.zone}) with 100% TRANSPARENT root: <div style={{ position: "relative", width: ${box.width}, height: ${box.height}, background: "transparent", overflow: "visible" }}>. DO NOT draw a giant opaque rectangular dashboard box! Instead, craft a sleek floating vector object/metaphor, animated icon illustration, + compact accent pill/tag strictly grounded in SPOKEN WORDS (NEVER invent fake percentages or unstated metrics) within 12..${box.width - 12} x 12..${box.height - 12}.`;

  const isMotion3D = styleProfile.id === 'motion_3d' || sc.templateId === 'motion3d';
  const motion3DDirective = isMotion3D
    ? [
        `7. Z8 3D MOTION SKILL (MANDATORY FOR THIS TEMPLATE):`,
        `   - Adapt archetype strictly from SPOKEN WORDS (never generic flat 2D cards):`,
        `     * Physical product/object/food/retail -> sculpted 3D-shaded isometric/perspective SVG+CSS object with 3-point specular rim highlights, radial sunburst glare, and exploding deterministic particles.`,
        `     * SaaS/AI/tech/app/metrics -> tilted CSS 3D spatial UI panels (perspective: 1100px, rotateY/rotateX depth, translateZ layers, animated diagonal glass sheen sweep, 1px specular border).`,
        `     * Luxury/medical/editorial -> obsidian/pearl + champagne gold/emerald caustic light sweep & floating depth motes.`,
        `     * High-energy offer/hook -> kinetic poster inversion, diagonal speed stripes, and rotated 3D extruded sticker stamps.`,
        `   - ${isFullScreen ? 'In FULL-SCREEN cutaway mode: build a dramatic full-bleed 3D stage with continuous camera dolly/orbit parallax driven mathematically from t and p.' : 'In LOCAL speaker-safe mode: keep root background 100% transparent (?alpha=1 look) so ONLY the floating 3D object/panel, glare rim, and cast shadow appear cleanly beside the speaker.'}`,
      ].join('\n')
    : '';

  const motionBankBrief = buildPipelineBMotionBankContext({
    spokenText: sc.spokenDialogue || '',
    motionIntent: sc.motionIntent || '',
    isFullScreen,
    cuttingPace: sc.cuttingPace || 'normal',
  });

  const scenePrompt = [
    `Build ONE bespoke illustrated 60fps ${isMotion3D ? '3D Motion (CSS-3D + shaded SVG)' : 'SVG'} animation for this Hero Beat:`,
    `- SCENE: ${sc.scene}   DURATION: ${dur.toFixed(2)}s   MODE: ${isFullScreen ? 'FULL-SCREEN' : `LOCAL (${box.zone})`}`,
    sc.storyContext ? `- OVERALL REEL CONTEXT: "${String(sc.storyContext).slice(0, 260)}"` : '',
    `- DESIGN STYLE (${styleProfile.id}): ${styleProfile.hydrogenGuidance}`,
    `- EDITING PACE (${paceProfile.id.toUpperCase()}): ${paceProfile.hydrogenGuidance}`,
    `- SPOKEN WORDS THIS BEAT: "${sc.spokenDialogue || ''}"`,
    `- HEADLINE: ${sc.headline || ''}   ACCENT: ${sc.accentColor || styleProfile.primaryAccent}`,
    `- VISUAL METAPHOR DIRECTIVE (from Argon): ${sc.motionIntent || 'Dramatize spoken concept'}`,
    `- SAFE BOX: left:${box.x}, top:${box.y}, width:${box.width}, height:${box.height} on 1080x1920 stage`,
    wordCues ? `- WORD TIMINGS:\n${wordCues}` : '',
    motionBankBrief ? `- Z-AI MOTION MEMORY BANK CRAFT LAWS:\n${motionBankBrief}` : '',
    ``,
    `NON-NEGOTIABLE HYDROGEN CRAFT RULES:`,
    `1. Write ONE pure deterministic function: function Scene${sc.scene}({ t, p, W, H }) { ... } where t = local seconds (0..${dur.toFixed(2)}), p = 0..1 progress.`,
    `2. ALL motion computed mathematically from t and p (smooth eases, word-synced reveals, gentle float/settle, and smooth exit fade in the final ${paceProfile.exitSec.toFixed(2)}s; NO framer-motion hooks, NO useEffect/useState/useRef, NO Math.random, NO timers).`,
    `3. DO NOT output a generic dark HUD badge or canned icon unless the topic is literally technical code/HUD. Match "${styleProfile.label}" and illustrate the real visual situation in SPOKEN WORDS.`,
    canvasRule,
    `5. DWELL & SMOOTH EDITOR TRANSITION: Never hurry or cut off mid-motion. Enter smoothly over ~${paceProfile.enterSec.toFixed(2)}s, unfold organically with WORD TIMINGS across the full ${dur.toFixed(2)}s, and ease/fade out cleanly at the end.`,
    `6. Stage is 1080x1920 (9:16). Clean JS/JSX inline SVG/HTML only (no TypeScript parameter type annotations).`,
    motion3DDirective,
    `Return ONLY the function code.`,
  ].filter(Boolean).join('\n');

  return { sceneSystemPrompt, scenePrompt };
}
