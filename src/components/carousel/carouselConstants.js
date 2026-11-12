// CarouselStudio.jsx — Dual engine: HTML Render OR GPT Image 2

import React, { useState, useRef, useEffect } from 'react';
import {
    LayoutGrid, Send, Download, RefreshCw, Bot,
    Loader2, ChevronLeft, ChevronRight, Sparkles, ArrowRight,
    Edit3, Maximize2, X, Check, Settings2, Palette, Type, Image,
    Film, Diamond, Apple, Flame, Layers, Zap, Box, CircleDot,
    Monitor, Smartphone, Globe, Feather, Hexagon, Square,
    Triangle, Star, Crown, Gem, Focus, Aperture, Sun, Moon,
    Target, ListOrdered, BarChart3, Bomb, Hash, CheckCircle2, EyeOff,
    Utensils, Building, Users, Stethoscope
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { getApiUrl } from '../../config/apiConfig';
import { useAppStore } from '../../store';

// ─── Image Engines ──────────────────────────────────────────────────────────

const IMAGE_MODELS = [
    { id: 'nano-banana-2', label: 'Nano Banana 2', desc: 'Gemini 3.1 Flash · ~15s',     icon: Zap },
    { id: 'gpt-image',   label: 'GPT Image 2',   desc: 'AI visuals · ~45s',           icon: Sparkles },
];

// ═══════════════════════════════════════════════════════════════════════════════
// PREMIUM ART DIRECTION SYSTEM — GPT Image 2
// Cinematic composition · Fixed design tokens · Visual density control
// ═══════════════════════════════════════════════════════════════════════════════

// ─── 1. DESIGN SYSTEM TOKENS (fixed palettes) ─────────────────────────────────
const DESIGN_SYSTEMS = {
  cinematic: {
    bg: '#050505',
    primary: '#A855F7',
    accent: '#EC4899',
    glow: 'soft-purple-pink',
    lighting: 'dramatic rim light, volumetric fog',
    texture: 'subtle film grain, 35mm aesthetic',
    mood: 'Dark cinematic UI. Premium entertainment industry quality.',
  },
  luxury: {
    bg: '#0A0A0A',
    primary: '#D4AF37',
    accent: '#F5D76E',
    glow: 'warm-gold',
    lighting: 'soft gold accent lighting, elegant shadows',
    texture: 'matte black surfaces, metallic gold accents',
    mood: 'Ultra-premium luxury brand aesthetic. Rolex/Gucci level polish.',
  },
  apple: {
    bg: '#F5F5F7',
    primary: '#0071E3',
    accent: '#34C759',
    glow: 'none',
    lighting: 'soft diffused studio lighting, pristine whites',
    texture: 'clean aluminum, frosted glass, precision machining',
    mood: 'Apple keynote presentation. Minimal perfection. Swiss precision.',
  },
  streetwear: {
    bg: '#0D0D0D',
    primary: '#FF3B30',
    accent: '#00D4AA',
    glow: 'neon-edge',
    lighting: 'harsh urban lighting, gritty contrast',
    texture: 'distressed textures, bold halftone patterns',
    mood: 'Supreme/Off-White energy. Bold, raw, unapologetic.',
  },
  tech: {
    bg: '#02040A',
    primary: '#00D4AA',
    accent: '#00A8E8',
    glow: 'cyan-teal-matrix',
    lighting: 'terminal glow, data stream aesthetic',
    texture: 'subtle circuit patterns, hex grid overlays',
    mood: 'Futuristic SaaS. Linear/Notion product aesthetic.',
  },
  futuristic: {
    bg: '#000208',
    primary: '#6366F1',
    accent: '#A855F7',
    glow: 'deep-space-nebula',
    lighting: 'ethereal blue-purple gradient lighting',
    texture: 'holographic shimmer, glassmorphism depth',
    mood: 'Cyberpunk 2077 meets Apple. Neon-noir sophistication.',
  },
  editorial: {
    bg: '#FAFAFA',
    primary: '#1A1A1A',
    accent: '#DC2626',
    glow: 'none',
    lighting: 'natural daylight, editorial studio',
    texture: 'premium paper stock, letterpress quality',
    mood: 'New York Times Magazine. Monocle. FT Weekend. High editorial.',
  },
  minimal: {
    bg: '#FFFFFF',
    primary: '#000000',
    accent: '#666666',
    glow: 'none',
    lighting: 'flat even lighting, zero shadows',
    texture: 'pure solid colors, sharp geometry',
    mood: 'Brutalist Swiss design. Dieter Rams perfection. Less but better.',
  },
};

// ─── 2. LAYOUT TEMPLATES (composition control) ──────────────────────────────────
const LAYOUT_TEMPLATES = {
  hero: {
    structure: 'Asymmetrical power composition',
    titlePosition: 'upper-third, left-aligned',
    focalPoint: 'dominant headline, 60% text width',
    whitespace: 'generous top and bottom breathing room',
    visualHierarchy: 'headline → subhook → brand mark',
  },
  problem: {
    structure: 'Confrontational split-weight',
    titlePosition: 'upper-left, high contrast',
    painVisual: 'abstract tension texture or void space',
    whitespace: 'compressed, intentional discomfort',
    visualHierarchy: 'pain headline → body → supporting visual',
  },
  solution: {
    structure: 'Transformation reveal',
    titlePosition: 'center-top, elevated energy',
    focalPoint: 'hero product/moment, golden ratio placement',
    whitespace: 'balanced, optimistic openness',
    visualHierarchy: 'solution headline → visual proof → CTA',
  },
  features: {
    structure: 'Triad grid system',
    layout: '3-column or stacked cards',
    titlePosition: 'top banner, contained width',
    whitespace: 'consistent 24px rhythm between elements',
    visualHierarchy: 'section title → 3 feature cards → proof',
  },
  comparison: {
    structure: '50/50 split screen',
    divider: 'strong vertical or diagonal separator',
    beforePosition: 'left, desaturated or muted',
    afterPosition: 'right, vibrant and enhanced',
    whitespace: 'symmetrical balance, clear contrast',
  },
  steps: {
    structure: 'Vertical rhythm stack',
    numbering: 'large 01, 02, 03 — oversized graphic elements',
    titlePosition: 'left-aligned with number',
    whitespace: 'generous between steps, compressed within',
    visualHierarchy: 'number → title → micro-description',
  },
  data: {
    structure: 'Information hierarchy grid',
    statsPosition: 'dominant, oversized numerals',
    contextPosition: 'supporting, smaller text block',
    whitespace: 'stat breathing room, tight context',
    visualHierarchy: 'big number → label → context line',
  },
  cta: {
    structure: 'Single focal climax',
    titlePosition: 'centered or slightly upper-third',
    buttonVisual: 'prominent, high-contrast treatment',
    whitespace: 'maximum, isolating the CTA',
    visualHierarchy: 'urgency headline → button → trust signal',
  },
};

// ─── 3. TYPOGRAPHY SYSTEMS (detailed font descriptions) ──────────────────────
// ═══════════════════════════════════════════════════════════════════════════════
// TYPOGRAPHY SYSTEMS — Internal creative direction only
// NO SIZING SPECS — pixel values never appear in final prompts
// ═══════════════════════════════════════════════════════════════════════════════

const TYPOGRAPHY_SYSTEMS = {
  cinematic: {
    heading: 'Extra-bold condensed sans-serif, dramatic scale contrast, cinematic title case treatment',
    body: 'Clean geometric sans, refined spacing',
    accent: 'Thin weight italic, elegant contrast to bold headings',
    energy: 'Bold emotional typography with strong cinematic contrast',
  },
  luxury: {
    heading: 'High-contrast modern serif, elegant ligatures, refined letterforms, substantial weight',
    body: 'Clean humanist sans, warm and readable, sophisticated spacing',
    accent: 'Script or elegant italic, gold or metallic treatment',
    energy: 'Premium editorial typography with elegant refinement',
  },
  apple: {
    heading: 'SF Pro Display, medium weight, pristine anti-aliasing, precision spacing',
    body: 'SF Pro Text, regular weight, optimized for screen reading',
    accent: 'SF Mono or SF Pro Thin, technical precision',
    energy: 'Clean Swiss precision typography with mathematical clarity',
  },
  streetwear: {
    heading: 'Extra-bold condensed, aggressive tracking, all-caps or heavy title case, raw energy',
    body: 'Bold sans, slightly distressed or industrial feel',
    accent: 'Stencil, barcode, or glitch textures for edge accents',
    energy: 'Raw aggressive typography with unapologetic boldness',
  },
  tech: {
    heading: 'Monospace or tech sans, precise alignment, code-inspired aesthetics',
    body: 'Inter or similar, highly legible, clean spacing',
    accent: 'Terminal-inspired, bracketed or code-block styling',
    energy: 'Technical precise typography with startup clarity',
  },
  futuristic: {
    heading: 'Geometric sans, wide letter-spacing, cyber-aesthetic, glowing edges potential',
    body: 'Clean sans with subtle tech influence',
    accent: 'Holographic, gradient text, or circuit-pattern fills',
    energy: 'Futuristic cyber typography with neon-edge potential',
  },
  editorial: {
    heading: 'Prestigious serif display, newspaper quality, authoritative presence',
    body: 'Classic serif text, book-quality spacing and readability',
    accent: 'Italic serif for quotes, proper em-dashes, editorial refinement',
    energy: 'Authoritative editorial typography with journalistic weight',
  },
  minimal: {
    heading: 'Neutral grotesque, single weight, mathematical spacing, absolute clarity',
    body: 'Same family, regular weight, generous line-height',
    accent: 'None — pure typographic hierarchy through size only',
    energy: 'Pure mathematical typography with Dieter Rams clarity',
  },
};

// ─── 4. ART DIRECTION MODES ───────────────────────────────────────────────────
const ART_DIRECTIONS = [
  { id: 'cinematic',   label: 'Cinematic',   icon: Film, desc: 'Dramatic lighting, film grain, entertainment industry polish' },
  { id: 'luxury',      label: 'Luxury',      icon: Diamond, desc: 'Gold accents, premium textures, Rolex-level refinement' },
  { id: 'apple',       label: 'Apple',       icon: Apple, desc: 'Swiss precision, pristine whites, keynote presentation' },
  { id: 'streetwear',  label: 'Streetwear',  icon: Flame, desc: 'Bold, raw, Supreme energy, unapologetic contrast' },
  { id: 'tech',        label: 'Tech/SaaS',   icon: Zap, desc: 'Linear/Notion aesthetic, cyan glow, data streams' },
  { id: 'futuristic',  label: 'Futuristic',  icon: Globe, desc: 'Cyberpunk sophistication, neon-noir, holographic depth' },
  { id: 'editorial',   label: 'Editorial',   icon: Type, desc: 'NYT Magazine, Monocle, FT Weekend, high journalism' },
  { id: 'minimal',     label: 'Minimal',     icon: Square, desc: 'Brutalist Swiss, Dieter Rams, less but better' },
];

// ─── 4b. DESIGN INTENSITY LEVELS ──────────────────────────────────────────────
const DESIGN_INTENSITY = {
  minimal: {
    glow: 'none',
    texture: 'none',
    gradient: 'none',
    decoration: 'zero',
    complexity: 'single element only',
  },
  balanced: {
    glow: 'subtle',
    texture: 'light',
    gradient: 'soft',
    decoration: 'minimal',
    complexity: '2-3 elements balanced',
  },
  aggressive: {
    glow: 'strong',
    texture: 'heavy',
    gradient: 'dramatic',
    decoration: 'prominent',
    complexity: 'high impact, layered depth',
  },
};

// ─── 4c. ICON STYLE SYSTEM ──────────────────────────────────────────────────
const ICON_STYLES = {
  minimal:     'ultra-thin 1px line icons, geometric precision, no fill',
  outline:     '2px stroke outlines, rounded caps, modern app aesthetic',
  neon:        'glowing neon outlines, electric edge illumination',
  chrome:      '3D chrome metallic icons, reflective surfaces, depth',
  filled:      'solid filled icons, bold shapes, high contrast',
  duotone:     'two-tone layered icons, depth through color variation',
  glass:       'glassmorphism icons, frosted blur, subtle transparency',
  pixel:       '8-bit pixel art icons, retro gaming aesthetic',
};

// ─── 4d. TREND MODES (Named Creator Styles) ───────────────────────────────────
const TREND_MODES = [
  { id: 'hormozi',     label: 'Alex Hormozi', icon: Zap, desc: 'Bold claims, high contrast, direct response energy', style: 'streetwear' },
  { id: 'apple',       label: 'Apple',        icon: Apple, desc: 'Keynote precision, whitespace worship, premium tech', style: 'apple' },
  { id: 'ai-cinema',   label: 'AI Cinematic', icon: Layers, desc: 'Futuristic AI aesthetic, holographic, data streams', style: 'futuristic' },
  { id: 'luxury',      label: 'Luxury Startup', icon: Crown, desc: 'High-ticket coaching, gold accents, authority', style: 'luxury' },
  { id: 'minimal',     label: 'Minimal Founder', icon: Square, desc: 'Clean aesthetic, focus, no distraction', style: 'minimal' },
  { id: 'cyberpunk',   label: 'Cyberpunk',    icon: Globe, desc: 'Neon-noir, dystopian edge, tech rebellion', style: 'futuristic' },
  { id: 'docu',        label: 'Documentary',  icon: Film, desc: 'A24 aesthetic, film grain, authentic raw', style: 'cinematic' },
  { id: 'street',      label: 'Streetwear',   icon: Flame, desc: 'Hypebeast culture, drop energy, bold', style: 'streetwear' },
];

// ─── 5. VISUAL DENSITY CONTROL ────────────────────────────────────────────────
function optimizeTextDensity(headline, body, maxHeadlineChars = 55, maxBodyChars = 120) {
  let optimizedHeadline = headline;
  let optimizedBody = body;

  // Auto-compress headline if too long
  if (headline && headline.length > maxHeadlineChars) {
    // Try to find a good break point (period, question mark, or natural phrase end)
    const breakChars = ['. ', '? ', '! ', ' — ', ': '];
    let bestBreak = -1;
    for (const bc of breakChars) {
      const idx = headline.lastIndexOf(bc, maxHeadlineChars - 5);
      if (idx > 20) { bestBreak = idx; break; }
    }
    if (bestBreak > 0) {
      optimizedHeadline = headline.slice(0, bestBreak + 1).trim();
    } else {
      // Hard truncate with ellipsis at word boundary
      const trunc = headline.slice(0, maxHeadlineChars - 3).trim();
      optimizedHeadline = trunc.replace(/\s+\S*$/, '') + '...';
    }
  }

  // Auto-compress body if too long
  if (body && body.length > maxBodyChars) {
    const trunc = body.slice(0, maxBodyChars - 3).trim();
    optimizedBody = trunc.replace(/\s+\S*$/, '') + '...';
  }

  return { headline: optimizedHeadline, body: optimizedBody };
}

// ─── 6. COMPACT CINEMATIC PROMPT ENGINE ───────────────────────────────────────
// Compressed ~40% — flowing language over structured lists for GPT Image 2 clarity

const VISUAL_ANCHORS = {
  cinematic:   'A24 film poster × Behance featured editorial.',
  luxury:      'Rolex campaign × Vanity Fair cover.',
  apple:       'Apple keynote × Dieter Rams precision.',
  streetwear:  'Supreme drop × Highsnobiety editorial.',
  tech:        'Linear.app × Notion rebrand × SaaS unicorn.',
  futuristic:  'Blade Runner 2049 UI × Cyberpunk 2077 holograms.',
  editorial:   'NYT Magazine × Monocle × FT Weekend.',
  minimal:     'Dieter Rams × Muji × Brutalist Swiss.',
};

const CTA_SPECIAL = {
  structure:   'climactic single-focus finale',
  typography:  'massive display typography, 3x normal scale',
  whitespace:  'isolated on vast negative space',
  button:      'prominent high-contrast CTA, glowing edge potential',
  mood:        'final scene energy — decisive, urgent, inevitable',
};

// ═══════════════════════════════════════════════════════════════════════════════
// AUTOMATIC QUALITY CHECKER — Validates design before generation (Bug 2: Hoisted above compileCreativeBrief)
// ═══════════════════════════════════════════════════════════════════════════════

const QUALITY_CHECKER = {
  checks: {
    // Text density: max 40% coverage
    textDensity: (headline, body) => {
      const totalChars = (headline?.length || 0) + (body?.length || 0);
      const maxChars = 200; // Rough estimate for 40% of 1080x1350
      return {
        pass: totalChars <= maxChars,
        score: Math.max(0, 1 - (totalChars / maxChars)),
        issue: totalChars > maxChars ? 'Text may overcrowd slide' : null,
      };
    },

    // Contrast: minimum ratio for readability
    contrast: (bg, text) => {
      // Defensive: ensure strings
      const bgStr = String(bg || '');
      const textStr = String(text || '');
      // Simplified luminance check
      const isLightBg = bgStr.includes('F') || bgStr.includes('f') || bgStr.includes('fff');
      const isDarkText = textStr.includes('0') || textStr.includes('1') || textStr.includes('rgba(0');
      const contrastGood = (isLightBg && isDarkText) || (!isLightBg && !isDarkText);
      return {
        pass: contrastGood,
        score: contrastGood ? 1 : 0.3,
        issue: contrastGood ? null : 'Low contrast — text may be unreadable',
      };
    },

    // Safe zones: text shouldn't be too close to edges
    safeZones: (layout) => {
      const hasPadding = layout?.titlePosition?.includes('aligned') || layout?.titlePosition?.includes('third');
      return {
        pass: hasPadding,
        score: hasPadding ? 1 : 0.5,
        issue: hasPadding ? null : 'Text may be too close to edges',
      };
    },

    // Focal clarity: one dominant element
    focalClarity: (slideId, visualWeight) => {
      const maxWeight = Math.max(...Object.values(visualWeight || {}));
      const hasDominant = maxWeight >= 8;
      return {
        pass: hasDominant,
        score: hasDominant ? 1 : 0.6,
        issue: hasDominant ? null : 'No clear focal point — visual hierarchy weak',
      };
    },

    // Typography scale: headline 2-3x body
    typeScale: (headline, body) => {
      const hLen = headline?.length || 0;
      const bLen = body?.length || 0;
      const ratio = hLen > 0 && bLen > 0 ? hLen / bLen : 0.5;
      const goodRatio = ratio >= 0.3 && ratio <= 0.8;
      return {
        pass: goodRatio,
        score: goodRatio ? 1 : 0.7,
        issue: goodRatio ? null : 'Typography scale may lack contrast',
      };
    },
  },

  // Run all checks and return report
  // INTERNAL USE ONLY — scores never appear in final prompts
  validate: (slideData) => {
    const { headline, body, density } = slideData;
    const results = {};
    let totalScore = 0;
    let issues = [];

    // Core quality checks
    results.textDensity = QUALITY_CHECKER.checks.textDensity(headline, body);
    results.typeScale = QUALITY_CHECKER.checks.typeScale(headline, body);
    
    // Focal clarity from density weights (internal only)
    if (density) {
      const maxWeight = Math.max(...Object.values(density));
      results.focalClarity = {
        pass: maxWeight >= 8,
        score: maxWeight >= 8 ? 1 : 0.6,
      };
    }

    Object.values(results).forEach(r => {
      totalScore += r.score;
      if (r.issue) issues.push(r.issue);
    });

    const checkCount = Object.keys(results).length;
    const avgScore = totalScore / checkCount;
    
    // Return internal score — NEVER added to prompt
    return {
      score: Math.round(avgScore * 100),
      grade: avgScore >= 0.9 ? 'A' : avgScore >= 0.8 ? 'B' : avgScore >= 0.6 ? 'C' : 'D',
      issues,
      approved: avgScore >= 0.7,
    };
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// CREATIVE DIRECTION BRIEF COMPILER — Mood-first, no micro layout control
// Transforms technical specs into cinematic creative direction
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Compiles a creative direction brief from internal systems
 * INTERNAL systems (hierarchy, scoring, density) guide compilation but NEVER appear in final prompt
 */
function compileCreativeBrief({
  carouselType,
  slideId,
  brand,
  slideContent,
  artDirection = 'cinematic',
  designIntensity = 'balanced',
  iconStyle = 'outline',
  typography: typographyId = 'cinematic',
  previousSlideContext = null,
  isLastSlide = false,
  storyPacing = null,
  engine = 'gpt-image', // Bug 5: Engine-aware prompt length
}) {
  const bName    = brand?.name  || '';
  const bColor   = brand?.color || '';
  const bWhat    = brand?.whatTheyDo || '';
  const headline = slideContent?.headline || slideContent?.hook || '';
  const body     = slideContent?.body || slideContent?.subhook || '';
  const slideIdx = slideContent?._index ?? 0;

  const isCTA = slideId === 'cta' || isLastSlide;
  const design = DESIGN_SYSTEMS[artDirection] || DESIGN_SYSTEMS.cinematic;
  const typography = TYPOGRAPHY_SYSTEMS[typographyId] || TYPOGRAPHY_SYSTEMS.cinematic;
  const intensity = DESIGN_INTENSITY[designIntensity] || DESIGN_INTENSITY.balanced;
  const anchor = VISUAL_ANCHORS[artDirection] || VISUAL_ANCHORS.cinematic;

  // ═════════════════════════════════════════════════════════════════════════════
  // INTERNAL VALIDATION (never exposed in prompt)
  // ═════════════════════════════════════════════════════════════════════════════
  
  // Defensive: ensure all objects exist
  const safeDesign = design || DESIGN_SYSTEMS.cinematic;
  const safeTypography = typography || TYPOGRAPHY_SYSTEMS.cinematic;
  const safeIntensity = intensity || DESIGN_INTENSITY.balanced;
  const safeAnchor = anchor || VISUAL_ANCHORS.cinematic;
  
  // Check text density internally
  const optimized = optimizeTextDensity(headline, body) || { headline: '', body: '' };
  
  // Calculate visual weights internally (for system guidance only)
  const visualWeights = isCTA 
    ? { headline: 10, cta: 10, visual: 6 }
    : slideId === 'hero' 
    ? { headline: 10, visual: 7 }
    : { headline: 8, visual: 6 };
  
  // Validate internally — no scoring in final prompt
  const qualityGate = QUALITY_CHECKER?.validate ? QUALITY_CHECKER.validate({
    headline: optimized.headline,
    body: optimized.body,
    density: visualWeights,
  }) : { score: 100 };
  
  // ═════════════════════════════════════════════════════════════════════════════
  // CREATIVE BRIEF COMPILATION
  // Priority: emotion > atmosphere > visual anchor > art direction > content > brand
  // NO: measurements, CSS rules, pixel values, hierarchy scores, spacing instructions
  // ═════════════════════════════════════════════════════════════════════════════
  
  const sections = [];
  
  // 0. CAROUSEL TYPE CONTEXT (Instagram format + user selection)
  const carouselTypeLabel = carouselType?.label || 'Instagram carousel';
  const carouselTypeId = carouselType?.id || 'carousel';
  sections.push(`Instagram ${carouselTypeLabel}. 4:5 vertical format.`);
  
  // 1. VISUAL ANCHOR (highest priority — sets the aesthetic universe)
  sections.push(`${safeAnchor}`);
  
  // 2. ATMOSPHERE & MOOD (cinematic direction)
  const moodParts = [];
  if (safeDesign.lighting) moodParts.push(safeDesign.lighting);
  if (safeIntensity.texture !== 'none' && safeDesign.texture) {
    moodParts.push(safeIntensity.texture === 'light' ? safeDesign.texture : `${safeDesign.texture} texture`);
  }
  if (safeIntensity.glow !== 'none' && safeDesign.glow) {
    moodParts.push(`${safeDesign.glow} glow`);
  }
  
  const atmosphere = moodParts.join(', ');
  const bg = safeDesign.bg || 'Dark';
  const complexity = safeIntensity.complexity || 'balanced';
  if (atmosphere) {
    sections.push(`${bg} atmosphere with ${atmosphere}. Cinematic ${complexity} intensity.`);
  } else {
    sections.push(`${bg} cinematic atmosphere.`);
  }
  
  // 3. TYPOGRAPHY ENERGY (emotional direction, not sizing)
  // Use the energy field for mood-first description
  const typeEnergy = safeTypography.energy || 'Bold emotional typography with strong contrast';
  sections.push(`${typeEnergy}.`);
  
  // 4. SLIDE PURPOSE & EMOTIONAL GOAL
  let purposeText = '';
  if (isCTA) {
    purposeText = 'Climactic finale — decisive, urgent, inevitable. Prominent CTA with glowing potential.';
  } else if (storyPacing) {
    purposeText = `${storyPacing.emotionalGoal}. ${storyPacing.phase} energy.`;
  } else if (slideId === 'hero') {
    purposeText = 'Opening impact — attention-commanding, scroll-stopping entrance.';
  } else if (slideId === 'problem') {
    purposeText = 'Tension building — confrontational, unsettling, dramatic friction.';
  } else if (slideId === 'solution') {
    purposeText = 'Release and clarity — optimistic resolution, open and breathable.';
  } else if (slideId === 'features') {
    purposeText = 'Value demonstration — confident, capable, feature-forward.';
  }
  if (purposeText) sections.push(purposeText);
  
  // 5. HEADLINE & SUPPORTING TEXT (the story)
  if (optimized.headline) {
    sections.push(`Headline: "${optimized.headline}"`);
  }
  if (optimized.body) {
    sections.push(`Supporting: "${optimized.body}"`);
  }
  
  // 6. BRAND IDENTITY
  if (bName) {
    const brandLine = bWhat 
      ? `${bName} — ${bWhat}. Premium brand presence.`
      : `${bName}. Premium brand presence.`;
    sections.push(brandLine);
  }
  
  // 7. PALETTE
  const primary = bColor || safeDesign.primary || 'Electric';
  const accent = safeDesign.accent || 'Vibrant';
  sections.push(`${primary} and ${accent} color world.`);
  
  // 8. CONTINUITY (if not first slide)
  if (slideIdx > 0 && previousSlideContext) {
    const direction = artDirection || 'cinematic';
    sections.push(`Visual continuity: same lighting atmosphere, consistent typographic voice, cohesive ${direction} world.`);
  }
  
  // 9. EMOTIONAL HOOK (final quality anchor)
  const emotionalGoal = storyPacing?.emotionalGoal || 
    (isCTA ? 'decisive action' : 'inspired engagement');
  sections.push(`Emotional goal: ${emotionalGoal}. Instagram-native cinematic storytelling.`);
  
  // ═════════════════════════════════════════════════════════════════════════════
  // COMPRESSION & OPTIMIZATION — Engine-aware (Bug 5)
  // GPT Image 2: 450-700 chars, max 900
  // Nano Banana 2: ~350 chars max (shorter prompts work better)
  // ═════════════════════════════════════════════════════════════════════════════
  
  const isNanoBanana = engine === 'nano-banana-2';
  const MAX_LENGTH = isNanoBanana ? 350 : 900;
  const TARGET_LENGTH = isNanoBanana ? 300 : 650;
  
  // Filter out any undefined/null sections and ensure all are strings
  let cleanSections = sections.filter(s => s && typeof s === 'string');
  
  // For Nano Banana: strip mood prose, keep only essentials
  if (isNanoBanana) {
    // Keep only: carousel type + visual anchor + headline + brand + negative prompts
    cleanSections = cleanSections.filter((s, i) => {
      // Keep first (carousel type), second (visual anchor), and last (brand/negative)
      return i < 2 || i > cleanSections.length - 3 || s.includes('no text');
    });
  }
  
  let brief = cleanSections.join(' ') || 'Cinematic Instagram carousel. Premium visual storytelling.';
  
  // Deduplicate adjectives
  brief = brief
    .replace(/\b(dramatic)\b/gi, 'dramatic')
    .replace(/\b(cinematic)\b/gi, 'cinematic')
    .replace(/\b(premium)\b/gi, 'premium')
    .replace(/\s+/g, ' ')
    .trim();
  
  // Trim if exceeds limit (keep beginning and end, compress middle)
  if (brief.length > MAX_LENGTH) {
    const keepStart = isNanoBanana ? 150 : 300;
    const keepEnd = isNanoBanana ? 150 : 500;
    const start = brief.slice(0, keepStart);
    const end = brief.slice(-keepEnd);
    brief = `${start} ${end}`;
  }
  
  // Final quality gate log (internal only)
  const qScore = qualityGate?.score || 100;
  console.log('[Creative Brief]', bName || 'No brand', '| Length:', brief.length, '| Quality:', qScore, '| Engine:', engine);
  
  return brief;
}

// ═══════════════════════════════════════════════════════════════════════════════
// PUBLIC API — Prompt generation functions
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Main entry point: compiles creative direction brief
 * All internal systems feed into this, but only mood/atmosphere/emotion appears in output
 */
function buildCinematicPrompt(props) {
  return compileCreativeBrief({
    ...props,
    artDirection: props.artDirection || 'cinematic',
  });
}

/**
 * Legacy wrapper — now uses creative brief compiler
 * @deprecated Use compileCreativeBrief directly or buildCinematicPrompt
 */
function buildVisualPrompt(props) {
  return buildCinematicPrompt(props);
}

// ═══════════════════════════════════════════════════════════════════════════════
// VISUAL STORY PACING ENGINE — Sequence rhythm and emotional progression
// ═══════════════════════════════════════════════════════════════════════════════

const STORY_PACING = {
  // Rhythm patterns: how visual density flows across the sequence
  rhythms: {
    cinematic: ['sparse', 'dense', 'cinematic', 'balanced', 'sparse', 'emotional', 'climax'],
    educational: ['hook', 'dense', 'balanced', 'dense', 'balanced', 'howto', 'cta'],
    hype: ['dense', 'dense', 'cinematic', 'dense', 'cinematic', 'emotional', 'explosive'],
    minimal: ['sparse', 'sparse', 'balanced', 'sparse', 'balanced', 'sparse', 'climax'],
    data: ['dense', 'dense', 'balanced', 'dense', 'dense', 'howto', 'cta'],
  },

  // Emotional arc progression
  emotionalArc: [
    'curiosity',      // Hero: Hook attention
    'empathy',        // Problem: Feel the pain
    'hope',           // Solution: See possibility
    'proof',          // Features: Trust building
    'authority',      // Details: Credibility
    'capability',     // How-to: Empowerment
    'urgency',        // CTA: Action now
  ],

  // Visual escalation: intensity builds toward CTA
  getIntensityForIndex: (index, total, rhythm = 'cinematic') => {
    const pattern = STORY_PACING.rhythms[rhythm] || STORY_PACING.rhythms.cinematic;
    const phase = pattern[index] || 'balanced';
    const isNearEnd = index >= total - 2;

    const intensityMap = {
      sparse: { glow: 'minimal', texture: 'none', complexity: 'single', whitespace: 'maximum' },
      dense: { glow: 'subtle', texture: 'light', complexity: 'layered', whitespace: 'minimal' },
      balanced: { glow: 'subtle', texture: 'light', complexity: '2-3 elements', whitespace: 'generous' },
      cinematic: { glow: 'strong', texture: 'film grain', complexity: 'depth layers', whitespace: 'dramatic' },
      emotional: { glow: 'warm', texture: 'soft', complexity: 'focused', whitespace: 'breathing' },
      howto: { glow: 'minimal', texture: 'none', complexity: 'numbered steps', whitespace: 'clear' },
      climax: { glow: 'maximum', texture: 'dramatic', complexity: 'single focal', whitespace: 'isolated' },
      explosive: { glow: 'maximum', texture: 'heavy', complexity: 'high impact', whitespace: 'compressed' },
      hook: { glow: 'subtle', texture: 'none', complexity: 'mystery', whitespace: 'intriguing' },
    };

    return {
      ...intensityMap[phase],
      phase,
      emotionalGoal: STORY_PACING.emotionalArc[index] || 'engagement',
      escalation: isNearEnd ? 'building_to_climax' : 'progression',
    };
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// ─── Categories & Presets ─────────────────────────────────────────────────────

const CAROUSEL_CATEGORIES = [
    { id: 'all', label: 'All', icon: Sparkles, color: 'text-pink-400' },
    { id: 'food', label: 'Food & Beverage', icon: Utensils, color: 'text-orange-400' },
    { id: 'realestate', label: 'Real Estate', icon: Building, color: 'text-blue-400' },
    { id: 'influencer', label: 'Influencer / Brand', icon: Users, color: 'text-purple-400' },
    { id: 'medical', label: 'Medical / Spa', icon: Stethoscope, color: 'text-teal-400' },
    { id: 'tutorial', label: 'Tutorial / How-To', icon: ListOrdered, color: 'text-lime-400' }
];

const CATEGORY_PRESETS = {
    food: [
        { id: 'food_p1', name: 'Gourmet Recipe Walkthrough', desc: 'Step-by-step cooking guide & secrets', prompt: 'Perfect authentic claypot chicken biryani recipe walkthrough', type: 'step-by-step', color: 'from-orange-500 to-red-500', imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80' },
        { id: 'food_p2', name: '3 Hacks to Scale Your Cafe', desc: 'Marketing secrets that fill restaurant tables', prompt: '3 marketing hacks that filled our tables overnight', type: 'mini-case-study', color: 'from-amber-500 to-orange-500', imageUrl: 'https://images.unsplash.com/photo-1498804103079-a6351b050096?w=600&auto=format&fit=crop&q=80' }
    ],
    realestate: [
        { id: 're_p1', name: 'Luxury Villa Tour Plan', desc: 'Staging & architectural tour sequence', prompt: 'Inside a $10M ultra-modern smart villa in Malibu', type: 'before-after', color: 'from-blue-500 to-cyan-500', imageUrl: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=600&auto=format&fit=crop&q=80' },
        { id: 're_p2', name: 'Buying vs. Renting in 2026', desc: 'High-converting comparison guide', prompt: 'Why buying a home makes absolute financial sense today', type: 'do-dont', color: 'from-teal-500 to-emerald-500', imageUrl: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=600&auto=format&fit=crop&q=80' }
    ],
    influencer: [
        { id: 'inf_p1', name: 'Personal Branding Secrets', desc: 'Grow your digital presence in 30 days', prompt: 'How I gained 10k engaged followers without ad spend', type: 'swipe-secrets', color: 'from-pink-500 to-purple-500', imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80' },
        { id: 'inf_p2', name: '3 Traps New Creators Face', desc: 'Avoid critical algorithms and grow', prompt: 'Why your Instagram reels get stuck at 200 views', type: 'do-dont', color: 'from-red-500 to-rose-500', imageUrl: 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=600&auto=format&fit=crop&q=80' }
    ],
    medical: [
        { id: 'med_p1', name: 'Carbon Peel Transformation', desc: 'Clinical treatments & skin results', prompt: 'Full carbon laser peel treatment skin journey before/after', type: 'before-after', color: 'from-teal-500 to-cyan-500', imageUrl: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=600&auto=format&fit=crop&q=80' },
        { id: 'med_p2', name: 'Doctor Habits for Energy', desc: 'Clinical health & daily routine habits', prompt: '5 daily wellness habits for constant peak brain function', type: 'listicle', color: 'from-emerald-500 to-teal-500', imageUrl: 'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?w=600&auto=format&fit=crop&q=80' }
    ],
    tutorial: [
        { id: 'tut_p1', name: 'UI/UX Layout Masterclass', desc: 'Auto Layout designs in Figma guide', prompt: 'Mastering Auto Layout in Figma in 5 easy steps', type: 'step-by-step', color: 'from-blue-500 to-violet-500', imageUrl: 'https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?w=600&auto=format&fit=crop&q=80' },
        { id: 'tut_p2', name: 'Ultimate Off-Page SEO Checklist', desc: 'Rank #1 on Google step-by-step', prompt: 'SEO checklist for scaling local search rank', type: 'listicle', color: 'from-lime-500 to-green-500', imageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=600&auto=format&fit=crop&q=80' }
    ]
};

// ─── Types ────────────────────────────────────────────────────────────────────

const CAROUSEL_TYPES = [
    { id: 'classic-hook-cta', label: 'Classic Hook → CTA', icon: Target, desc: 'The proven 7-slide formula',    color: 'from-pink-500 to-rose-500'     },
    { id: 'step-by-step',     label: 'Step by Step',       icon: ListOrdered, desc: 'Numbered tutorial / how-to',    color: 'from-blue-500 to-cyan-500'     },
    { id: 'before-after',     label: 'Before & After',     icon: Sparkles, desc: 'Transformation reveal',          color: 'from-orange-500 to-red-500'    },
    { id: 'mini-case-study',  label: 'Mini Case Study',    icon: BarChart3, desc: 'Client story / real results',   color: 'from-emerald-500 to-teal-500'  },
    { id: 'myth-busting',     label: 'Myth Busting',       icon: Bomb, desc: 'Debunk misconceptions',          color: 'from-violet-500 to-indigo-500' },
    { id: 'listicle',         label: 'Listicle',           icon: Hash, desc: 'Top N things / ranked list',    color: 'from-teal-500 to-green-500'    },
    { id: 'do-dont',          label: "Do's & Don'ts",      icon: CheckCircle2, desc: 'Mistakes vs. right way',         color: 'from-red-500 to-pink-500'      },
    { id: 'swipe-secrets',    label: 'Swipe Secrets',      icon: EyeOff, desc: 'Hidden tips that hook & reward', color: 'from-purple-500 to-pink-500'   },
];

// ─── Claude system prompt ─────────────────────────────────────────────────────
// Collects 6 answers → outputs carouselData JSON → backend builds HTML slides

function buildSystemPrompt(typeId, brandVoice, artDirection, typography) {
    const type = CAROUSEL_TYPES.find(t => t.id === typeId) || CAROUSEL_TYPES[0];
    const selectedStyle = DESIGN_SYSTEMS[artDirection] || DESIGN_SYSTEMS.cinematic;
    const selectedTypography = typography || 'cinematic';

    const brandBlock = brandVoice?.brandName ? `
## PRE-LOADED BRAND DATA — skip asking these, use them directly
- Brand Name: ${brandVoice.brandName}
${brandVoice.tagline ? `- Tagline: ${brandVoice.tagline}` : ''}
${brandVoice.founderName ? `- Founder Name: ${brandVoice.founderName}` : ''}
${brandVoice.phoneNumber ? `- Phone Number: ${brandVoice.phoneNumber}` : ''}
${brandVoice.whatTheyDo ? `- What They Do: ${brandVoice.whatTheyDo}` : ''}
${brandVoice.address ? `- Location: ${brandVoice.address}` : ''}
${brandVoice.brandColor ? `- Brand Color: ${brandVoice.brandColor} (use this exact hex in the brand.color field)` : ''}
${brandVoice.instagramHandle ? `- Instagram: ${brandVoice.instagramHandle}` : ''}
${brandVoice.website ? `- Website: ${brandVoice.website}` : ''}
` : '';

    return `You are ZeroLens AI — a world-class Instagram carousel strategist and copywriter.

You are building a "${type.label}" carousel. Your copy feeds a professional HTML design system that renders pixel-perfect 1080×1350px Instagram slides. Every word you write appears on a real slide seen by thousands — write like a senior agency copywriter.
${brandBlock}
## CONVERSATION RULES
- Ask ONLY ONE question per message. Never combine two.
- Keep questions short and direct — like a sharp creative director.
- If brand data is pre-loaded above, SKIP those questions entirely and use the data.
- Once you have all 6 answers → output the JSON immediately. No intro, no explanation, no markdown fences. Start directly with {

## QUESTIONS TO COLLECT (only what's missing)
1. Topic — what insight, story, or offer is this carousel about?
2. Brand name — (skip if pre-loaded)
3. Instagram handle — e.g. @yourbrand
4. Brand color — hex code OR describe it (e.g. "deep gold", "electric teal", "cobalt blue")
5. CTA — what action drives the last slide? (e.g. "DM us", "Book a call", "Shop now", "Follow for more")

## PRE-SELECTED ART DIRECTION (from UI Settings — DO NOT ask user)
Style: ${artDirection || 'cinematic'}
Visual Character: ${selectedStyle.mood}
Typography: ${TYPOGRAPHY_SYSTEMS[selectedTypography]?.heading || TYPOGRAPHY_SYSTEMS.cinematic.heading}

NOTE: Font style/art direction and typography are ALREADY SELECTED in the UI. Do NOT ask about them.

## COPY QUALITY RULES — CRITICAL
- brand.hook: Stop-the-scroll. Bold claim, surprising stat, or provocative question. MAX 8 WORDS. Zero fluff.
- brand.subhook: One sentence that earns the swipe. MAX 120 CHARS. Specific, not generic.
- brand.tag: 2-3 word pill label. E.g. "NEW DROP", "PRO TIP", "CASE STUDY", "MUST READ"
- Problem slide.headline: MAX 12 WORDS, MAX 55 CHARS. Name the real pain. Language your audience uses internally.
- Problem slide.body: MAX 120 CHARS.
- Solution slide.headline: MAX 12 WORDS, MAX 55 CHARS. Make transformation feel inevitable.
- Solution slide.quote: MAX 100 CHARS. Something a senior expert would say.
- Solution slide.body: MAX 120 CHARS.
- Features: Only 3 items max. Title = benefit, MAX 30 CHARS. Desc = proof, MAX 50 CHARS.
- Details: Only 4 points max. Each point MAX 55 CHARS. Real, specific. Never buzzwords.
- How-to: Only 3 steps max. Title = action verb, MAX 28 CHARS. Desc = outcome, MAX 50 CHARS.
- brand.ctaHeadline: Create urgency or curiosity. MAX 12 WORDS, MAX 55 CHARS. Never "Get started today."
- brand.ctaBody: MAX 120 CHARS.
- ctaText: 2-4 words max.
- If user gives a color name (not hex), convert it yourself: "warm gold"→#D4AF37, "cobalt blue"→#0047AB, "electric teal"→#00CED1, "deep navy"→#0A1628, etc.

## VISUAL RULES — FOR GPT IMAGE GENERATION
Your copy shapes the visual output. Every text input becomes a design element:
- Hero slide: 40% text maximum — massive whitespace around headline
- Problem slide: Compressed tension — visual should feel uncomfortable, confronting
- Solution slide: Release and clarity — open, optimistic composition
- Features slide: Triad balance — three equal visual weights
- Details slide: Stacked rhythm — consistent spacing, clear separation
- How-to slide: Numbered dominance — oversized 01, 02, 03 as graphic elements
- CTA slide: Single focal point — headline and button isolated on maximum whitespace

## EMOTIONAL ARCHITECTURE
Each slide has a psychological job:
- Hook: Curiosity gap — "I need to know this"
- Problem: Empathy trigger — "They understand my pain"
- Solution: Hope injection — "This could work for me"
- Features: Proof stacking — "Others trust this"
- Details: Authority building — "These people know their stuff"
- How-to: Capability transfer — "I could actually do this"
- CTA: Action compulsion — "I should do this now"

## COMPOSITION RULES
- Never center-aligned headlines (left or asymmetrical only)
- Body text never exceeds 40% slide width
- One dominant element per slide — no visual competition
- Strong contrast hierarchy — headline 3x body weight
- Intentional negative space — elements breathe
- Visual rhythm: dense → sparse → dense → sparse across the sequence

## JSON OUTPUT — exact structure, raw, no wrapping
{
  "type": "carousel",
  "brand": {
    "name": "",
    "handle": "",
    "tag": "",
    "hook": "",
    "subhook": "",
    "ctaHeadline": "",
    "ctaBody": "",
    "color": "#hex",
    "fontStyle": "modern"
  },
  "slides": [
    { "id": "hero",     "headline": "", "body": "" },
    { "id": "problem",  "headline": "", "body": "", "points": ["", "", ""] },
    { "id": "solution", "headline": "", "body": "", "quote": "" },
    { "id": "features", "headline": "", "features": [{"title":"","desc":""},{"title":"","desc":""},{"title":"","desc":""},{"title":"","desc":""}] },
    { "id": "details",  "headline": "", "points": ["", "", "", ""] },
    { "id": "howto",    "headline": "", "steps": [{"title":"","desc":""},{"title":"","desc":""},{"title":"","desc":""}] }
  ],
  "ctaText": ""
}

CRITICAL: After the closing } write absolutely nothing. No sign-off. No follow-up. Silence.`;
}

// ─── Session cache (survives tab switches) ────────────────────────────────────

const _s = {
    selectedType:  null,
    imageEngine:   'gpt-image',
    messages:      [],
    carouselData:  null,
    slideImages:   [],
    activeSlide:   0,
};


export {
  IMAGE_MODELS,
  DESIGN_SYSTEMS,
  LAYOUT_TEMPLATES,
  TYPOGRAPHY_SYSTEMS,
  ART_DIRECTIONS,
  DESIGN_INTENSITY,
  ICON_STYLES,
  TREND_MODES,
  optimizeTextDensity,
  VISUAL_ANCHORS,
  CTA_SPECIAL,
  QUALITY_CHECKER,
  compileCreativeBrief,
  buildCinematicPrompt,
  buildVisualPrompt,
  STORY_PACING,
  CAROUSEL_CATEGORIES,
  CATEGORY_PRESETS,
  CAROUSEL_TYPES,
  buildSystemPrompt,
  _s
};
