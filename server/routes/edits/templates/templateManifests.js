// ─────────────────────────────────────────────────────────────────────────────
// PLUG-IN TEMPLATE MANIFEST REGISTRY
//
// Add future Pipeline A templates in ONE place by adding a manifest entry here
// (or calling registerTemplateManifest). All downstream modules:
//   - PIPELINE_A_TEMPLATES & FORMAT_DIRECTIONS (templateDefinitions.js)
//   - EDITS_PIPELINES (pipelineRegistry.js)
//   - TEMPLATE_HOUSE_CATALOG (templateHouseRouter.js)
// automatically merge any registered manifest without touching 15 files!
// ─────────────────────────────────────────────────────────────────────────────

import { buildToon3dFallbackCode } from './toon3d/toon3dFallback.js';
import { buildMotion3dFallbackCode } from './motion3d/motion3dGenerator.js';
import { buildNewsroomFallbackCode } from './newsroom/newsroomFallback.js';
import { buildVoxFallbackCode } from './vox/voxFallback.js';
import { buildAppleKeynoteFallbackCode } from './appleKeynote/appleKeynoteFallback.js';
import { buildKurzgesagtFallbackCode } from './kurzgesagt/kurzgesagtFallback.js';
import { buildChalkboardFallbackCode } from './chalkboard/chalkboardFallback.js';
import { buildLogo3dFallbackCode } from './logo3d/logo3dFallback.js';
import { buildGourmetDishFallbackCode } from './gourmetDish/gourmetDishFallback.js';
import { buildMascot3dFallbackCode } from './mascot3d/mascot3dFallback.js';
import { buildDeviceMockup3dFallbackCode } from './deviceMockup3d/deviceMockup3dFallback.js';
import { buildUniversalExplainerFallbackCode } from './universalExplainer/universalExplainerFallback.js';
import { buildStoryReel2dFallbackCode } from './storyReel2d/storyReel2dFallback.js';
import {
  buildTextMessageFallbackCode,
  buildDataChartFallbackCode,
  buildMapStoryFallbackCode,
  buildKineticTypeFallbackCode,
} from './motionBank/motionBankFallbacks.js';
import { registerExplainerVideoManifests } from './explainerVideoManifests.js';

const CUSTOM_MANIFESTS = new Map();

/**
 * Registers a plug-in template manifest so Pipeline A, Template House, and
 * the Pipeline Registry pick it up automatically.
 */
export function registerTemplateManifest(manifest) {
  if (!manifest || !manifest.id) {
    throw new Error('Template manifest requires a non-empty `id`');
  }
  const id = String(manifest.id).trim();
  CUSTOM_MANIFESTS.set(id, {
    id,
    label: manifest.label || id,
    shortLabel: manifest.shortLabel || manifest.label || id,
    category: manifest.category || 'Character & Story',
    tagline: manifest.tagline || manifest.theme?.effect || '',
    swatch: manifest.swatch || manifest.theme?.bg || '#14161D',
    accent: manifest.accent || manifest.theme?.accent || '#D5FF40',
    skill: manifest.skill || '',
    files: Array.isArray(manifest.files) ? manifest.files : [],
    keywordsRegex: manifest.keywordsRegex || null,
    theme: manifest.theme || null,
    direction: manifest.direction || '',
    demoDurationSec: Number(manifest.demoDurationSec) || 6,
    samplePrompt: manifest.samplePrompt || `${manifest.label || id} showcase reel`,
    sampleBeats: Array.isArray(manifest.sampleBeats) ? manifest.sampleBeats : [],
    fallbackBuilder: typeof manifest.fallbackBuilder === 'function' ? manifest.fallbackBuilder : null,
  });
  return CUSTOM_MANIFESTS.get(id);
}

export function getRegisteredTemplateManifests() {
  return Array.from(CUSTOM_MANIFESTS.values());
}

export function getTemplateManifest(id) {
  return CUSTOM_MANIFESTS.get(String(id || '').trim()) || null;
}

// Register built-in plug-in templates
registerTemplateManifest({
  id: 'toon3d',
  label: 'Toon 3D Story',
  shortLabel: 'Toon 3D',
  category: 'Character & Story',
  tagline: 'Three.js cel-shaded 3D worlds with parallax ridges, orbiting cameras, biped/animal rigs & ink outlines.',
  swatch: 'linear-gradient(135deg, #FFF6E3 0%, #E8644A 52%, #1B1330 100%)',
  accent: '#E8644A',
  skill: '.agents/skills/toon3d-story-director/SKILL.md',
  files: [
    'server/routes/edits/templates/toon3d/toon3dFallback.js',
    '.agents/skills/toon3d-story-director/SKILL.md',
    '.agents/skills/toon3d-story-director/scripts/toonkit.js',
  ],
  keywordsRegex: /\b(toon\s*3d|toon3d|three\.?js|cel[\s-]*shaded\s*3d|3d\s*toon|3d\s*story|clay[\s-]*toon)\b/i,
  theme: {
    name: 'Toon 3D Story (Three.js Cel-Shaded 3D)',
    bg: '#1B1330',
    paper: '#FFF6E3',
    ink: '#1B1330',
    accent: '#E8644A',
    secondary: '#FFCF6B',
    muted: '#B8B2C8',
    border: '#1B1330',
    fontDisplay: "'Nunito', 'Plus Jakarta Sans', sans-serif",
    fontSans: "'Nunito', 'Plus Jakarta Sans', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'Three.js procedural 3D cartoon-style (toon / cel-shaded) story world with 3-step gradient ramps, inverted-hull ink outlines, biped/animal rigs, multi-layer parallax ridges, and cinematic dolly/orbit/track camera moves',
  },
  direction: `### VISUAL SYSTEM: TOON 3D STORY DIRECTOR (CEL-SHADED 3D WORLD — 1080x1920 FULL-BLEED TSX)
- **Full-Bleed 9:16 Stage**: Render ONE root \`<svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>\` filling 100% of the viewport edge-to-edge (never a small inner box or 25% scaled frame).
- **Bespoke Story for Any User Prompt**: Construct the exact hero characters, creatures, vehicles, props, and environments requested by the user's prompt across distinct per-beat scenes (\`switch (activeIdx)\`). Never repeat a generic kite/dog template when the user asks for a different story.
- **5 Pillars of Toon 3D Look**:
  1. **3-Step Cel-Shading Ramps**: Every character, vehicle, tree, and prop uses 3-stop cel-shaded gradients (\`lit -> mid -> shadow\`) plus a top-left specular highlight.
  2. **Unified Ink Outline (\`#1B1330\`)**: Crisp dark violet-ink outlines (\`10-14px\` on heroes, \`7-9px\` on midground props, \`4-6px\` on distant ridges) with \`strokeLinecap="round"\` and \`strokeLinejoin="round"\`.
  3. **True Multi-Layer 3D Parallax**: Build 4+ depth planes per scene — Sky + sun/moon + clouds (\`0.2x\` parallax), 3 distant mountain/horizon ridges at \`y ≈ 980, 1120, 1260\` (\`0.3x, 0.5x, 0.72x\` parallax), midground world with flanking props on the left/right edges (\`x < 240\` or \`x > 840\` so nothing blocks the hero!), and foreground atmospheric particles (\`dust\`, \`fireflies\`, \`rain\`, \`snow\`, \`leaves\`, \`embers\`, \`stars\`).
  4. **Varied 3D Camera Move Every Beat**: Never repeat the same camera motion! Cycle distinct 3D camera moves per beat (\`parallax_truck\` horizontal depth sweep, \`dolly\` push-in/pull-out, \`crane\` vertical lift, \`orbit\` 3D turnaround arc, \`track\` action follow with subtle handheld shake).
  5. **Clean Unobstructed Viewport (Zero Unnecessary Captions)**: Do NOT place trees, rocks, or props in front of the hero, and do NOT render large blocking caption pills or text boxes over the 3D scene unless explicitly requested.`,
  demoDurationSec: 15,
  samplePrompt: 'The Kite and the Monsoon — a kid and dog chase a red kite from golden hour through monsoon rain to dawn',
  sampleBeats: [
    { id: 1, start: 0, end: 3.5, headline: 'ONE EVENING KITE', script: 'Every evening, one kite.' },
    { id: 2, start: 3.5, end: 7, headline: 'EARLY MONSOON', script: 'Then the monsoon came early.' },
    { id: 3, start: 7, end: 11, headline: 'LET IT FLY', script: 'Some things you let fly.' },
    { id: 4, start: 11, end: 15, headline: 'RETURN AT DAWN', script: 'The wind always brings it back.' },
  ],
  fallbackBuilder: buildToon3dFallbackCode,
});

registerTemplateManifest({
  id: 'motion3d',
  label: '3D Motion',
  shortLabel: '3D Motion',
  category: '3D & Adaptive',
  tagline: 'Prompt-adaptive Three.js 3D product, kinetic retail poster, medical/luxury & SaaS spatial UI engine.',
  swatch: 'linear-gradient(135deg, #E4002B 0%, #FFB800 48%, #0C0A09 100%)',
  accent: '#FFB800',
  skill: '.agents/skills/z8-motion-design/SKILL.md',
  files: [
    'server/routes/edits/templates/motion3d/motion3dGenerator.js',
    'src/services/argonTechnician.ts',
    'src/services/nitrogenCoder.ts',
    '.agents/skills/z8-motion-design/SKILL.md',
  ],
  keywordsRegex: /\b(3d\s*motion|motion\s*3d|product\s*ad|product\s*promo|kfc|whey|protein\s*tub|kinetic\s*poster|flash\s*sale|skin\s*clinic|medical\s*promo|saas\s*ui|gl3d)\b/i,
  theme: {
    name: '3D Motion (Argon + Nitrogen Adaptive)',
    bg: '#08090C',
    paper: '#12151E',
    ink: '#FFFFFF',
    accent: '#FFB800',
    secondary: '#E4002B',
    muted: '#94A3B8',
    border: 'rgba(255, 184, 0, 0.25)',
    fontDisplay: "'Anton', 'Playfair Display', 'Inter', sans-serif",
    fontSans: "'Inter', 'Plus Jakarta Sans', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'Prompt-adaptive 3D product, kinetic poster, medical/luxury caustic & SaaS spatial UI motion engine with dynamic brand colors, glare physics, and 3D particle bursts',
  },
  direction: `### VISUAL SYSTEM: Z8 3D MOTION (ARGON TECHNICIAN + NITROGEN CODER)
- **NEVER FORCE A GENERIC SAAS UI CARD**: Classify the user's prompt into one of 4 archetypes:
  1. \`PHYSICAL_3D_PRODUCT\` (food, gym/protein, retail products, educational 3D concepts): Three.js 3D hero geometry + 2D kinetic poster color floods, rotating sunburst glare rays, 140 burst particles, and Anton stomp typography.
  2. \`KINETIC_RETAIL_POSTER\` (sales, offers, sports hype, high-energy promo): Beat color inversions, diagonal speed stripes, rotated sticker badges, radial impact glare.
  3. \`EDITORIAL_LUXURY\` (medical/hair & skin clinics, luxury watches/jewelry/perfumes, real estate): Obsidian/pearl stage, metallic & caustic gold glare sweep, Playfair Display serif typography.
  4. \`SAAS_SPATIAL_UI\` (SaaS, dashboards, AI tools, software education): \`gl3d.js\` WebGL2 3D panels with 2x supersampled canvas textures, glass sheen band, and word-by-word rise typography.
- **Full-Bleed & Transparent Overlay Ready**: Supports 9:16 full-bleed stage and \`?alpha=1\` transparent overlays.`,
  demoDurationSec: 6,
  samplePrompt: '5 sec video for KFC Bucket Fest promotion ₹399',
  sampleBeats: [
    { id: 1, start: 0, end: 1.5, headline: 'CRAVING THE CRUNCH?', script: 'Craving the hot and crispy crunch?' },
    { id: 2, start: 1.5, end: 4.1, headline: 'HOT & CRISPY · 10 PC', script: 'Ten pieces packed in the iconic striped bucket.' },
    { id: 3, start: 4.1, end: 6.0, headline: 'ORDER NOW · ₹399', script: 'Order on the app today for ₹399.' },
  ],
  fallbackBuilder: buildMotion3dFallbackCode,
});

registerTemplateManifest({
  id: 'newsroom',
  label: 'Newsroom Print',
  shortLabel: 'Newsroom',
  category: 'Editorial & Minimal',
  tagline: 'Clean off-white newspaper broadsheet, deep red masthead & highlighter pans, serif title cards, linked key facts & source card.',
  swatch: 'linear-gradient(135deg, #F7F4EB 0%, #FFFDF9 52%, #B91C1C 100%)',
  accent: '#B91C1C',
  skill: '',
  files: [
    'server/routes/edits/templates/newsroom/newsroomFallback.js',
  ],
  keywordsRegex: /\b(newsroom|newspaper|broadsheet|print\s+edition|masthead|people'?s\s*daily|人民日报|new\s*york\s*times|financial\s*times|economist\s+style|press\s+clipping|article\s+explainer)\b/i,
  theme: {
    name: 'Newsroom Print (Broadsheet Editorial)',
    bg: '#F7F4EB',
    paper: '#FFFDF9',
    ink: '#171614',
    accent: '#B91C1C',
    secondary: '#4A4640',
    muted: '#5C5852',
    border: 'rgba(23, 22, 20, 0.16)',
    fontDisplay: "'Playfair Display', 'Instrument Serif', 'Noto Serif SC', Georgia, serif",
    fontSans: "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'clean newsroom broadsheet look: off-white newsprint (#F7F4EB), deep red editorial rules & highlight sweeps (#B91C1C), authoritative serif headlines paired with crisp sans-serif body, slow camera pans across printed columns, minimal line icons, connecting sequence arrows, and zero decorative effects',
  },
  direction: `### VISUAL SYSTEM: NEWSROOM PRINT (CLEAN BROADSHEET & PRESS ARTICLE EXPLAINER)
- **Strict Clean Newsroom Aesthetic (ZERO Decorative Effects)**:
  • Off-white archival newsprint backdrop (\`#F7F4EB\`) + crisp ivory cards (\`#FFFDF9\`), carbon press ink (\`#171614\`), muted editorial slate (\`#5C5852\`), and deep crimson press accent (\`#B91C1C\`).
  • Authoritative serif display font (\`'Playfair Display', 'Instrument Serif', Georgia, serif\`) for mastheads and headlines + clean sans-serif (\`'Inter', 'Plus Jakarta Sans', sans-serif\`) for body copy, numbers, and source lines.
  • **NO DECORATIVE CLUTTER**: NEVER draw floating particles, stars, clouds, mountains, cartoon characters, neon glows, or bouncy stickers! Use crisp 1–2px editorial column rules, newspaper typography grids, clean minimal stroke icons, and connecting SVG arrows.
- **Canonical Broadsheet Explainer Sequence**:
  1. **Print Broadsheet Frame**: Full-bleed printed newspaper page with authentic masthead (e.g. \`人民日报\` / publication name), print date, horizontal crimson double rules, and multi-column typographic layout.
  2. **Slow Camera Pan & Headline Highlight**: Smooth deterministic camera pan/zoom onto the featured article headline on the printed page, sweeping a translucent deep-red highlight bar (\`rgba(185,28,28,0.16)\`) across the headline.
  3. **Translated / Hero Title Card & Central Thesis**: Crisp off-white title card presenting the translated English headline in large serif type, followed cleanly beneath by the article's central point in one concise sans-serif sentence.
  4. **Sequential Key Facts + Icons + Linking Arrows**: Crisp structured fact cards citing ONLY exact numbers, dates, or names from the source text, paired with clean 2px minimal geometric icons and an animated crimson arrow graphic (\`#B91C1C\`) linking Fact 1 → Fact 2 → Fact 3 in exact article order.
  5. **Source Attribution Closing Card**: Calm editorial fade to a clean closing card showing the exact source and publication date (e.g. \`"Source: People's Daily, 19 November 2026"\`).`,
  demoDurationSec: 15,
  samplePrompt: "30-second clean newsroom explainer of People's Daily (19 November 2026) APEC CEO Summit Shenzhen Initiative",
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: '人民日报 · 19 NOV 2026', script: 'Print edition page 07 opens with masthead and date.' },
    { id: 2, start: 2.0, end: 4.0, headline: '二〇二六年亚太经合组织工商领导人峰会深圳倡议', script: 'Slow pan across newsprint columns highlights the headline.' },
    { id: 3, start: 4.0, end: 6.0, headline: '2026 APEC CEO SUMMIT SHENZHEN INITIATIVE', script: 'Translated headline presented as a clean serif title card.' },
    { id: 4, start: 6.0, end: 8.0, headline: 'CENTRAL POINT', script: 'Asia-Pacific business leaders call to turn the Asia-Pacific community vision into concrete action.' },
    { id: 5, start: 8.0, end: 10.0, headline: '17–18 NOVEMBER · SHENZHEN', script: 'Business leaders gathered in Shenzhen under the theme Shared Prosperity, Win-Win Future.' },
    { id: 6, start: 10.0, end: 12.0, headline: 'FOUR PRIORITY PILLARS', script: 'Openness, innovation-driven AI growth, 2015–2025 connectivity upgrade, and win-win cooperation.' },
    { id: 7, start: 12.0, end: 13.6, headline: 'BAY AREA SUPER CONNECTOR', script: 'Shenzhen links regional rules, trade, digital payments, and green supply chains.' },
    { id: 8, start: 13.6, end: 15.0, headline: "Source: People's Daily", script: "Source: People's Daily, 19 November 2026" },
  ],
  fallbackBuilder: buildNewsroomFallbackCode,
});

registerTemplateManifest({
  id: 'vox',
  label: 'Vox Documentary',
  shortLabel: 'Vox',
  category: 'Editorial & Minimal',
  tagline: 'Archival newsprint, animated Vox yellow highlighter sweeps, annotated city maps, elbow callouts & live data charts.',
  swatch: 'linear-gradient(135deg, #F4EFE4 0%, #FFE600 52%, #181816 100%)',
  accent: '#FFE600',
  skill: '.agents/skills/vox-editorial-motion/SKILL.md',
  files: [
    'server/routes/edits/templates/vox/voxFallback.js',
    '.agents/skills/vox-editorial-motion/SKILL.md',
  ],
  keywordsRegex: /\b(vox|vox\s+style|johnny\s+harris|data\s+journalism|documentary\s+explainer|annotated\s+map|bengaluru|bangalore\s+tech)\b/i,
  theme: {
    name: 'Vox Documentary (Broadcast Editorial)',
    bg: '#F4EFE4',
    paper: '#FFFDF8',
    ink: '#181816',
    accent: '#FFE600',
    secondary: '#D93829',
    muted: '#5A574F',
    border: 'rgba(24, 24, 22, 0.22)',
    fontDisplay: "'Playfair Display', 'Instrument Serif', Georgia, serif",
    fontSans: "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'Vox documentary editorial look: archival newsprint (#F4EFE4), animated yellow highlighter sweeps (#FFE600), annotated topographic maps with pulsing pins & elbow callout leader lines, live animated data-journalism bar charts, and angled press clippings with kraft masking tape',
  },
  direction: `### VISUAL SYSTEM: VOX DOCUMENTARY EDITORIAL (BROADCAST DATA JOURNALISM)
- **Archival Newsprint Stage**: Warm newsprint (#F4EFE4 -> #EAE3D2) + subtle 44px editorial grid + halftone accents.
- **Signature Vox Yellow (#FFE600)**: Animated marker highlighter sweep behind serif display headlines and map callout labels.
- **Broadcast Craft Primitives**: Annotated topographic/city map with animated dashed corridor routes & pulsing pins, elbow callout leader lines (dot -> diagonal -> shelf -> mono label), live rising data-journalism bar charts with tabular counters, and angled archival press clippings with kraft masking tape.
- **Zero Generic Slop**: Never render cartoon blobs, neon glows, or debug text.`,
  demoDurationSec: 6,
  samplePrompt: "6-second Vox-style documentary explainer on how Bengaluru became India's Silicon Valley",
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: 'BENGALURU TECH CORRIDOR', script: 'How three neighborhoods — Koramangala, Whitefield & Electronic City — built a tech capital.' },
    { id: 2, start: 2.0, end: 4.2, headline: '14,000+ ACTIVE STARTUPS', script: 'Software exports surged from $1B in 1995 to $85B+ — over 40% of India IT exports.' },
    { id: 3, start: 4.2, end: 6.0, headline: 'GARDEN CITY TO GLOBAL ENGINE', script: 'Engineering talent and bold founders turned Bengaluru into India Silicon Valley.' },
  ],
  fallbackBuilder: buildVoxFallbackCode,
});

registerTemplateManifest({
  id: 'appleKeynote',
  label: 'Apple Keynote',
  shortLabel: 'Apple',
  category: 'Editorial & Minimal',
  tagline: 'Cupertino OLED obsidian stage, glowing titanium silicon chip die, specular glass sheen & staggered bento spec grid.',
  swatch: 'linear-gradient(135deg, #000000 0%, #2997FF 52%, #A855F7 100%)',
  accent: '#2997FF',
  skill: '.agents/skills/apple-keynote-motion/SKILL.md',
  files: [
    'server/routes/edits/templates/appleKeynote/appleKeynoteFallback.js',
    '.agents/skills/apple-keynote-motion/SKILL.md',
    '.agents/skills/threejs-motion-craft/SKILL.md',
  ],
  keywordsRegex: /\b(apple\s+style|apple\s+keynote|cupertino|iphone\s+launch|silicon\s+chip|bento\s+spec|keynote\s+reveal|m4\s+chip)\b/i,
  theme: {
    name: 'Apple Keynote (Cupertino Product Launch)',
    bg: '#000000',
    paper: '#12141B',
    ink: '#F5F5F7',
    accent: '#2997FF',
    secondary: '#A855F7',
    muted: '#86868B',
    border: 'rgba(255, 255, 255, 0.14)',
    fontDisplay: "'Inter', 'SF Pro Display', 'Plus Jakarta Sans', system-ui, sans-serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'Apple Cupertino Keynote aesthetic: pure OLED black (#000000), brushed titanium surfaces, glowing silicon circuit traces, diagonal glass sheen sweeps, staggered bento spec tiles, and silky cubic eases',
  },
  direction: `### VISUAL SYSTEM: APPLE KEYNOTE (CUPERTINO PRODUCT & SILICON LAUNCH)
- **Pure OLED Black & Brushed Titanium**: #000000 stage with subtle radial spotlight, #12141B bento cards with 1px rgba(255,255,255,0.14) borders and 32px radius.
- **Spectrum Accent**: #2997FF -> #A855F7 -> #FF375F used cleanly on hero numbers, silicon circuit traces, and active focal rings.
- **Silky Cupertino Motion**: Smooth easeOutCubic transitions, diagonal specular glass sheen sweep, staggered bento spec reveals, zero cartoonish bounces.`,
  demoDurationSec: 6,
  samplePrompt: '6-second Apple Keynote style launch for a next-gen AI Neural Chip with 3.2x speed and 18h battery',
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: 'BUILT FOR INTELLIGENCE', script: '2nm titanium silicon engineered from the ground up.' },
    { id: 2, start: 2.0, end: 4.2, headline: '3.2X FASTER NEURAL CORE', script: 'All-day 18-hour battery with a 120Hz Pro Display.' },
    { id: 3, start: 4.2, end: 6.0, headline: 'THE FUTURE IS HERE.', script: 'Precision hardware meets effortless intelligence.' },
  ],
  fallbackBuilder: buildAppleKeynoteFallbackCode,
});

registerTemplateManifest({
  id: 'kurzgesagt',
  label: 'Kurzgesagt Science',
  shortLabel: 'Science',
  category: 'Character & Story',
  tagline: 'Vibrant flat-vector cosmic skies, orbiting planetary systems, crescent-shaded spheres & playful science explainers.',
  swatch: 'linear-gradient(135deg, #0B1026 0%, #00E5FF 50%, #FFD166 100%)',
  accent: '#FFD166',
  skill: '.agents/skills/kurzgesagt-science-motion/SKILL.md',
  files: [
    'server/routes/edits/templates/kurzgesagt/kurzgesagtFallback.js',
    '.agents/skills/kurzgesagt-science-motion/SKILL.md',
  ],
  keywordsRegex: /\b(kurzgesagt|in\s+a\s+nutshell|cosmic\s+explainer|flat\s+vector\s+science|black\s+hole\s+explainer|space\s+explainer)\b/i,
  theme: {
    name: 'Kurzgesagt Science (Flat-Vector Cosmic)',
    bg: '#0B1026',
    paper: '#161E45',
    ink: '#FFFFFF',
    accent: '#FFD166',
    secondary: '#00E5FF',
    muted: '#B4C6FC',
    border: 'rgba(0, 229, 255, 0.45)',
    fontDisplay: "'Plus Jakarta Sans', 'Montserrat', system-ui, sans-serif",
    fontSans: "'Plus Jakarta Sans', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      'Kurzgesagt vibrant flat-vector science world: deep indigo cosmic skies (#0B1026), deterministic twinkling stars, orbiting crescent-shaded planets, friendly geometric science mascot, and expanding cosmic energy rings',
  },
  direction: `### VISUAL SYSTEM: KURZGESAGT FLAT-VECTOR SCIENCE EXPLAINER
- **Cosmic Indigo Canvas**: #0B1026 -> #211C4A with twinkling starfield and warm radial nebula glow.
- **Vibrant Color-Blocked Flat Vectors**: #FFD166 gold, #00E5FF cyan, #FF5E7E coral, #2EE59D mint with crescent-shaded depth and zero heavy black outlines.
- **Orbital & Scale Motion**: Trigonometric orbiting planets/atoms, expanding concentric wave rings, and friendly geometric vector mascots.`,
  demoDurationSec: 6,
  samplePrompt: '6-second Kurzgesagt-style cosmic science explainer on how stars forge the atoms inside us',
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: 'THE COSMIC ENGINE', script: 'Deep in space, giant stars fuse hydrogen into heavy elements.' },
    { id: 2, start: 2.0, end: 4.2, headline: 'YOU ARE STARDUST', script: 'Every atom of carbon and oxygen in your body was forged in a star.' },
    { id: 3, start: 4.2, end: 6.0, headline: 'SUPERNOVA REBIRTH', script: 'When stars explode, they seed the universe with new worlds.' },
  ],
  fallbackBuilder: buildKurzgesagtFallbackCode,
});

registerTemplateManifest({
  id: 'chalkboard',
  label: 'Chalkboard Math',
  shortLabel: 'Chalkboard',
  category: 'Editorial & Minimal',
  tagline: '3Blue1Brown slate blackboard, animated chalk axes & curves, live moving tangent vectors & boxed theorems.',
  swatch: 'linear-gradient(135deg, #10151C 0%, #58C4DD 55%, #F7D046 100%)',
  accent: '#58C4DD',
  skill: '.agents/skills/chalkboard-explainer-motion/SKILL.md',
  files: [
    'server/routes/edits/templates/chalkboard/chalkboardFallback.js',
    '.agents/skills/chalkboard-explainer-motion/SKILL.md',
  ],
  keywordsRegex: /\b(chalkboard|blackboard|3blue1brown|3b1b|math\s+explainer|calculus|gradient\s+descent|physics\s+diagram|formula\s+explainer)\b/i,
  theme: {
    name: 'Chalkboard Math (3Blue1Brown Visual Proof)',
    bg: '#10151C',
    paper: '#19222D',
    ink: '#F3F4F6',
    accent: '#58C4DD',
    secondary: '#F7D046',
    muted: '#9CA3AF',
    border: 'rgba(88, 196, 221, 0.35)',
    fontDisplay: "'Playfair Display', Georgia, serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect:
      '3Blue1Brown chalkboard visual proof aesthetic: matte slate blackboard (#10151C), faint coordinate grid, strokeDashoffset drawn curves & vectors (#58C4DD cyan, #F7D046 gold, #FC6255 coral), and clean mathematical serif + mono typography',
  },
  direction: `### VISUAL SYSTEM: CHALKBOARD MATH / 3BLUE1BROWN VISUAL PROOF
- **Slate Blackboard Stage**: #10151C -> #19222D with faint 54px coordinate grid.
- **Chalk Draw-On Diagrams**: Animated X/Y axes, smooth strokeDashoffset curves (#58C4DD), live tangent/vector arrows (#FC6255 / #F7D046), dashed axis projections, and boxed chalk theorem callouts.`,
  demoDurationSec: 6,
  samplePrompt: '6-second 3Blue1Brown chalkboard explainer on how gradient descent finds the minimum of a curve',
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: 'THE LOSS CURVE', script: 'Every machine learning model starts high on an error landscape.' },
    { id: 2, start: 2.0, end: 4.2, headline: 'FOLLOW THE SLOPE', script: 'Compute the tangent derivative and step downhill toward zero.' },
    { id: 3, start: 4.2, end: 6.0, headline: 'EXACT CONVERGENCE', script: 'Small repeated gradient steps lock straight onto the global minimum.' },
  ],
  fallbackBuilder: buildChalkboardFallbackCode,
});

registerTemplateManifest({
  id: 'logo3d',
  label: '3D Logo Reveal',
  shortLabel: 'Logo 3D',
  category: '3D Motion',
  tagline: 'Beveled brushed-gold & obsidian 3D brand medallion with studio HDRI reflections, orbiting halo rings & gold dust.',
  swatch: 'linear-gradient(135deg, #09080A 0%, #D4AF37 55%, #FEF08A 100%)',
  accent: '#D4AF37',
  skill: '.agents/skills/logo-3d-reveal-motion/SKILL.md',
  files: [
    'server/routes/edits/templates/logo3d/logo3dFallback.js',
    '.agents/skills/logo-3d-reveal-motion/SKILL.md',
    '.agents/skills/threejs-motion-craft/SKILL.md',
  ],
  keywordsRegex: /\b(3d\s+logo|logo\s+reveal|logo\s+intro|brand\s+emblem|monogram|gold\s+logo|channel\s+intro)\b/i,
  theme: {
    name: '3D Logo Reveal (Metallic Gold & Obsidian)',
    bg: '#05060A',
    paper: '#12100E',
    ink: '#FEFCE8',
    accent: '#D4AF37',
    secondary: '#F59E0B',
    muted: '#CBD5E1',
    border: 'rgba(212, 175, 55, 0.35)',
    fontDisplay: "'Playfair Display', Georgia, serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect: 'Three.js beveled brushed-gold & obsidian 3D logo medallion with PMREMGenerator reflections, orbiting halo rings, and gold dust particles',
  },
  direction: `### VISUAL SYSTEM: 3D LOGO REVEAL (METALLIC GOLD & OBSIDIAN MEDALLION)
- **Real Three.js 3D Emblem**: ExtrudeGeometry beveled metallic gold crest with CanvasTexture monogram, PMREMGenerator studio softbox reflections, dual orbiting halo rings, and InstancedMesh gold dust.
- **Cinema Pacing**: Shadow silhouette rim sweep -> 360 metallic turnaround -> dead-center luxury brand lockup.`,
  demoDurationSec: 6,
  samplePrompt: '6-second 3D gold metallic brand logo reveal for ZeroLens Studio',
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: 'ZEROLENS STUDIO', script: 'Forged in brushed gold and obsidian light.' },
    { id: 2, start: 2.0, end: 4.2, headline: 'CINEMA IDENTITY', script: '360-degree studio reflections on every bevel.' },
    { id: 3, start: 4.2, end: 6.0, headline: 'CREATE WITHOUT LIMITS', script: 'Signature 3D brand reveal ready in seconds.' },
  ],
  fallbackBuilder: buildLogo3dFallbackCode,
});

registerTemplateManifest({
  id: 'gourmetDish',
  label: '3D Dish & Cafe',
  shortLabel: '3D Dish',
  category: '3D Motion',
  tagline: 'Spinning 3D ceramic bowl on walnut turntable with gourmet plated dish, rising steam, spice embers & price stamp.',
  swatch: 'linear-gradient(135deg, #120906 0%, #EA580C 52%, #F59E0B 100%)',
  accent: '#F59E0B',
  skill: '.agents/skills/gourmet-dish-3d-motion/SKILL.md',
  files: [
    'server/routes/edits/templates/gourmetDish/gourmetDishFallback.js',
    '.agents/skills/gourmet-dish-3d-motion/SKILL.md',
    '.agents/skills/threejs-motion-craft/SKILL.md',
  ],
  keywordsRegex: /\b(3d\s+dish|food\s+promo|restaurant\s+reel|biryani|cafe\s+promo|menu\s+video|gourmet\s+dish|swiggy|zomato)\b/i,
  theme: {
    name: '3D Dish & Cafe (Culinary Turntable)',
    bg: '#0E0705',
    paper: '#1C110C',
    ink: '#FFFBEB',
    accent: '#F59E0B',
    secondary: '#EA580C',
    muted: '#E7E5E4',
    border: 'rgba(251, 191, 36, 0.35)',
    fontDisplay: "'Playfair Display', Georgia, serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect: 'Three.js rotating stoneware ceramic bowl on walnut turntable with rising volumetric steam, warm amber spice embers, and bold culinary price stamp',
  },
  direction: `### VISUAL SYSTEM: 3D GOURMET DISH & RESTAURANT TURNTABLE
- **Real Three.js Culinary Stage**: LatheGeometry ceramic bowl with gold rim on a rotating walnut board, plated gourmet CanvasTexture + sculpted 3D garnishes, rising steam wisps, and warm amber rim lighting.
- **High-Converting Menu Card**: Editorial serif dish headline + bold amber price badge + appetizing one-line descriptor.`,
  demoDurationSec: 6,
  samplePrompt: '6-second 3D restaurant promo for Royal Saffron Biryani ₹349 served piping hot',
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: 'ROYAL SAFFRON BIRYANI', script: 'Slow-cooked aromatic spices served piping hot.' },
    { id: 2, start: 2.0, end: 4.2, headline: 'CHEF SIGNATURE BOWL', script: 'Layered saffron grain, roasted garnish & fresh mint.' },
    { id: 3, start: 4.2, end: 6.0, headline: 'ORDER FRESH · ₹349', script: 'Delivered hot to your doorstep in minutes.' },
  ],
  fallbackBuilder: buildGourmetDishFallbackCode,
});

registerTemplateManifest({
  id: 'mascot3d',
  label: '3D Character Mascot',
  shortLabel: 'Mascot 3D',
  category: 'Character & Story',
  tagline: 'Articulated 3D vinyl/clay chibi character on studio podium with blinking eyes, waving arms & orbiting 3D props.',
  swatch: 'linear-gradient(135deg, #1E1B4B 0%, #38BDF8 52%, #F43F5E 100%)',
  accent: '#38BDF8',
  skill: '.agents/skills/mascot-3d-character-motion/SKILL.md',
  files: [
    'server/routes/edits/templates/mascot3d/mascot3dFallback.js',
    '.agents/skills/mascot-3d-character-motion/SKILL.md',
    '.agents/skills/threejs-motion-craft/SKILL.md',
  ],
  keywordsRegex: /\b(3d\s+mascot|3d\s+character|vinyl\s+toy|chibi\s+3d|duolingo\s+style|3d\s+avatar|cute\s+3d\s+character)\b/i,
  theme: {
    name: '3D Character Mascot (Vinyl Studio Toy)',
    bg: '#0F172A',
    paper: '#1E293B',
    ink: '#FFFFFF',
    accent: '#38BDF8',
    secondary: '#F43F5E',
    muted: '#CBD5E1',
    border: 'rgba(56, 189, 248, 0.35)',
    fontDisplay: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
    fontSans: "'Plus Jakarta Sans', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect: 'Three.js articulated vinyl-toy 3D mascot with glossy visor, blinking eyes, waving arms, squash-and-stretch bounce, and orbiting 3D props',
  },
  direction: `### VISUAL SYSTEM: 3D CHARACTER MASCOT (VINYL STUDIO TOY)
- **Articulated 3D Rig**: Smooth SphereGeometry & CapsuleGeometry chibi mascot with glossy dark visor, blinking glowing eyes, headphones, waving arms, squash-and-stretch bounce, and orbiting gold coin & crystal props.`,
  demoDurationSec: 6,
  samplePrompt: '6-second cute 3D character mascot welcoming creators and celebrating milestones',
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: 'SAY HELLO IN 3D!', script: 'Meet your friendly 3D mascot ready to host every reel.' },
    { id: 2, start: 2.0, end: 4.2, headline: 'REACT TO EVERY BEAT', script: 'Blinking eyes, waving arms & orbiting 3D props.' },
    { id: 3, start: 4.2, end: 6.0, headline: 'LEVEL UP YOUR BRAND', script: 'Turn any script into a playful 3D character story.' },
  ],
  fallbackBuilder: buildMascot3dFallbackCode,
});

registerTemplateManifest({
  id: 'deviceMockup3d',
  label: '3D App Mockup',
  shortLabel: 'App 3D',
  category: '3D Motion',
  tagline: 'Beveled brushed-titanium 3D smartphone with Dynamic Island, live animated UI screen & studio rim reflections.',
  swatch: 'linear-gradient(135deg, #060913 0%, #38BDF8 52%, #818CF8 100%)',
  accent: '#38BDF8',
  skill: '.agents/skills/device-mockup-3d-motion/SKILL.md',
  files: [
    'server/routes/edits/templates/deviceMockup3d/deviceMockup3dFallback.js',
    '.agents/skills/device-mockup-3d-motion/SKILL.md',
    '.agents/skills/threejs-motion-craft/SKILL.md',
  ],
  keywordsRegex: /\b(3d\s+phone|phone\s+mockup|app\s+launch|device\s+mockup|iphone\s+3d|mobile\s+app\s+promo|app\s+showcase)\b/i,
  theme: {
    name: '3D App Mockup (Titanium Smartphone Launch)',
    bg: '#05070E',
    paper: '#0F172A',
    ink: '#F8FAFC',
    accent: '#38BDF8',
    secondary: '#818CF8',
    muted: '#CBD5E1',
    border: 'rgba(56, 189, 248, 0.35)',
    fontDisplay: "'Inter', system-ui, sans-serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect: 'Three.js beveled brushed-titanium smartphone with Dynamic Island, live animated CanvasTexture app dashboard, and sweeping studio glass sheen',
  },
  direction: `### VISUAL SYSTEM: 3D APP MOCKUP (TITANIUM SMARTPHONE SHOWCASE)
- **Real Three.js Phone Hardware**: ExtrudeGeometry beveled titanium chassis with side buttons, PMREMGenerator studio reflections, live animated CanvasTexture mobile UI screen, and orbiting glow ring.`,
  demoDurationSec: 6,
  samplePrompt: '6-second 3D titanium smartphone app launch showcasing a live AI creator dashboard',
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: 'SHIP YOUR APP IN 3D', script: 'Beveled titanium hardware framing live interactive screens.' },
    { id: 2, start: 2.0, end: 4.2, headline: 'REAL-TIME ANALYTICS', script: 'Animated charts and metrics glide across glossy glass.' },
    { id: 3, start: 4.2, end: 6.0, headline: 'DOWNLOAD TODAY', script: 'Launch your mobile product with studio-grade 3D polish.' },
  ],
  fallbackBuilder: buildDeviceMockup3dFallbackCode,
});

registerTemplateManifest({
  id: 'universalExplainer',
  label: 'Universal Explainer',
  shortLabel: 'Explainer',
  category: 'Editorial & Minimal',
  tagline: 'Prompt-adaptive 15s–90s explainer cards: 3-step overview grid, live typewriter search, tilted 3D grid map, rolling counters & stamp slams.',
  swatch: 'linear-gradient(135deg, #241E1A 0%, #E8501A 52%, #F8F6F2 100%)',
  accent: '#E8501A',
  skill: '.agents/skills/universal-explainer-motion/SKILL.md',
  files: [
    'server/routes/edits/templates/universalExplainer/universalExplainerFallback.js',
    '.agents/skills/universal-explainer-motion/SKILL.md',
  ],
  keywordsRegex: /\b(universal\s+explainer|checklist\s+reel|step[\s-]*by[\s-]*step\s+guide|framework\s+explainer|d2c\s+ad\s+breakdown|legal\s+checklist|stamp\s+slam)\b/i,
  theme: {
    name: 'Universal Explainer (Espresso & Cream Cards)',
    bg: '#14110F',
    paper: '#F8F6F2',
    ink: '#14110F',
    accent: '#E8501A',
    secondary: '#1E8E4E',
    muted: '#78716C',
    border: 'rgba(248, 246, 242, 0.18)',
    fontDisplay: "'Montserrat', 'Inter', system-ui, sans-serif",
    fontSans: "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect: 'Prompt-adaptive universal explainer engine with espresso radial stage, archival cream cards, live typewriter verification bar, 3D tilted grid map, rolling number counters, StampSlam seals, and adaptive progress HUD',
  },
  direction: `### VISUAL SYSTEM: UNIVERSAL EXPLAINER ENGINE (PROMPT-ADAPTIVE 12-PRIMITIVE SYSTEM)
- **Adaptive Pacing & HUD**: Scales beat count, word budget, and top progress bar/dots from 15s micro-hooks up to 90s deep checklists.
- **Tactile Espresso & Cream Cards**: Radial dark espresso backdrop (#241E1A -> #09090B), rounded cream cards (#F8F6F2), vermilion accent (#E8501A), emerald verified badges (#1E8E4E), and angled StampSlam seals.`,
  demoDurationSec: 6,
  samplePrompt: '6-second Universal Explainer breakdown: 3 steps to make high-retention D2C & checklist reels',
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: 'THE 3-STEP SYSTEM', script: 'Clear visual frameworks turn complex ideas into instant action.' },
    { id: 2, start: 2.0, end: 4.2, headline: 'VERIFY EVERY CHECK', script: 'Live typewriter checks, tilted grid maps & stamp slam reveals.' },
    { id: 3, start: 4.2, end: 6.0, headline: '+84% RETENTION LIFT', script: 'Rolling proof counters built for 15s hooks to 90s deep guides.' },
  ],
  fallbackBuilder: buildUniversalExplainerFallbackCode,
});

registerTemplateManifest({
  id: 'storyReel2d',
  label: 'Suspense Series 2D',
  shortLabel: 'Suspense 2D',
  category: 'Character & Story',
  tagline: 'Flat night-noir 2D suspense series: calm slow push-ins, top-down bed & evidence-table inserts, date/countdown HUD & boxless karaoke captions.',
  swatch: 'linear-gradient(135deg, #070B1E 0%, #6F8FE0 50%, #D7263D 100%)',
  accent: '#D7263D',
  skill: '.agents/skills/suspense-series-reel/SKILL.md',
  files: [
    'server/routes/edits/templates/storyReel2d/storyReel2dFallback.js',
    '.agents/skills/suspense-series-reel/SKILL.md',
    '.agents/skills/suspense-series-reel/references/visual-language.md',
    '.agents/skills/suspense-series-reel/references/motion-recipes.md',
    '.agents/skills/suspense-series-reel/references/caption-hud.md',
    '.agents/skills/suspense-series-reel/references/story-engine.md',
    '.agents/skills/suspense-series-reel/references/sound-plan.md',
  ],
  keywordsRegex: /\b(suspense\s+series|night[\s-]*noir\s+2d|baayin\s+taraf|2d\s+story\s+reel|storyreel2d|hindi\s+horror|hinglish\s+suspense|part\s+[1-6]\s+cliffhanger|countdown\s+story)\b/i,
  theme: {
    name: 'Suspense Series 2D (Flat Night-Noir 2D)',
    bg: '#070B1E',
    paper: '#101730',
    ink: '#FFFFFF',
    accent: '#D7263D',
    secondary: '#FFC72C',
    muted: '#6F8FE0',
    border: 'rgba(255, 255, 255, 0.22)',
    fontDisplay: "'Noto Sans Devanagari', 'Montserrat', sans-serif",
    fontSans: "'Noto Sans Devanagari', 'Inter', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect: 'Flat night-noir 2D suspense storytelling authored at 720x1280 with location-locked palettes (cold bedroom #070B1E, warm evidence wood #5A3A22, washed shrine #E9E4DA), 3px dark outlines, calm 6-9% push-ins + drift, date & ticking countdown HUD, and boxless #FFC72C karaoke captions',
  },
  direction: `### VISUAL SYSTEM: SUSPENSE SERIES REEL (FLAT NIGHT-NOIR 2D — 720x1280 LOGICAL STAGE)
- **Flat Night-Noir 2D Look**: Flat vector fills + 2-3 tone shading, ~3px dark outlines at 720px wide (no gradients on outlines), soft radial vignette (55-70% black at corners), 4-8px background blur for depth, and simple expressive faces where fear is conveyed via eyebrow + eyelid + pupil darts.
- **Location-Locked Palettes (Switch on Hard Cut, Never Mix Warm & Cold)**:
  • Bedroom night: base #070B1E, moon/phone light #6F8FE0, skin shadow #5B4A66.
  • Evidence / police table: wood #5A3A22, amber lamp #E8A857, tag blue #3B4FA0, tape red #C8283C.
  • Shrine / daytime: wall #E9E4DA, window white #FFFFFF, marigold #F29A1F, frame brown #4A3426.
  • Outdoor / lake: #0C1A1A, fog #9FB8B0.
- **Calm Camera & Pure Motion**: Always-on slow push-in (1.00 -> 1.08 over shot length) + subtle seeded drift; never shake except at most ONE deliberate 4-frame 3% scare hit. Smooth 0.3-0.9s eased reveals (never pop).
- **Safe Zones, HUD & Boxless Karaoke Captions**: Top HUD chips (y 24-110: black year chip + cast tag on left, red #D7263D ticking countdown pill on right), faces above y 640, and single-line <= 4-word boxless karaoke captions at y 830 (white fill, 6px dark stroke, active word #FFC72C).`,
  demoDurationSec: 8,
  samplePrompt: '8-second Suspense Series 2D episode preview: cold top-down midnight bedroom call, hard cut to warm police evidence table sealed bag, return to close face scare hit',
  sampleBeats: [
    { id: 1, start: 0, end: 2.88, headline: 'CALL CUT HO GAYA', script: 'Call cut ho gaya.' },
    { id: 2, start: 2.88, end: 5.52, headline: 'SEALED EVIDENCE', script: 'Phone thaili mein tha.' },
    { id: 3, start: 5.52, end: 8.0, headline: 'BAGAL MEIN KAUN', script: 'Meri bagal mein kaun?' },
  ],
  fallbackBuilder: buildStoryReel2dFallbackCode,
});

registerTemplateManifest({
  id: 'textMessage',
  label: 'Text Message Story',
  shortLabel: 'Chat Story',
  category: 'Character & Story',
  tagline: 'Viral iMessage/WhatsApp chat story reels with animated bubbles, typing indicators, read receipts & dramatic twists.',
  swatch: 'linear-gradient(135deg, #07090F 0%, #2563EB 55%, #DC2626 100%)',
  accent: '#2563EB',
  skill: '.agents/skills/motion-bank/text-message-animation/SKILL.md',
  files: [
    'server/routes/edits/templates/motionBank/motionBankFallbacks.js',
    '.agents/skills/motion-bank/text-message-animation/SKILL.md',
  ],
  keywordsRegex: /\b(text\s+message|chat\s+story|imessage|whatsapp\s+story|dm\s+story|sms\s+story)\b/i,
  theme: {
    name: 'Text Message Story (Chat Drama Reel)',
    bg: '#07090F',
    paper: '#1E293B',
    ink: '#FFFFFF',
    accent: '#2563EB',
    secondary: '#DC2626',
    muted: '#94A3B8',
    border: 'rgba(255,255,255,0.12)',
    fontDisplay: "'Inter', 'Plus Jakarta Sans', sans-serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect: 'Realistic dark-mode chat story UI with spring-popping message bubbles, live 3-dot typing indicators, timestamps, read receipts, and suspense reveals',
  },
  direction: `### VISUAL SYSTEM: TEXT MESSAGE STORY (CHAT DRAMA REEL)
- Render a clean full-bleed mobile messaging UI (contact header, active dot, timestamp divider, left/right rounded chat bubbles popping in with spring overshoot, animated 3-dot typing indicator between beats, and high-contrast red alert twist bubble).`,
  demoDurationSec: 6,
  samplePrompt: '6-second suspense Text Message Story: late-night chat warning not to open the front door',
  sampleBeats: [
    { id: 1, start: 0, end: 2.2, headline: 'LATE NIGHT TEXT', script: 'Are you still awake? Yeah, why?' },
    { id: 2, start: 2.2, end: 4.2, headline: 'DONT OPEN IT', script: 'Dont open the front door. Wait, who is outside?' },
    { id: 3, start: 4.2, end: 6.0, headline: 'CHECK CAMERA', script: 'Check your camera. NOW.' },
  ],
  fallbackBuilder: buildTextMessageFallbackCode,
});

registerTemplateManifest({
  id: 'dataChart',
  label: 'Data & Chart Reel',
  shortLabel: 'Data Chart',
  category: 'Editorial & Minimal',
  tagline: 'Animated bar/line charts, rolling KPI counters & high-contrast infographic storytelling for finance, SaaS & stats.',
  swatch: 'linear-gradient(135deg, #090D16 0%, #38BDF8 55%, #22C55E 100%)',
  accent: '#38BDF8',
  skill: '.agents/skills/motion-bank/chart-animation/SKILL.md',
  files: [
    'server/routes/edits/templates/motionBank/motionBankFallbacks.js',
    '.agents/skills/motion-bank/chart-animation/SKILL.md',
    '.agents/skills/motion-bank/animated-infographic/SKILL.md',
  ],
  keywordsRegex: /\b(data\s+chart|chart\s+reel|bar\s+chart|infographic\s+reel|revenue\s+chart|stats\s+video|kpi\s+animation)\b/i,
  theme: {
    name: 'Data & Chart Reel (Animated Infographics)',
    bg: '#090D16',
    paper: '#111827',
    ink: '#FFFFFF',
    accent: '#38BDF8',
    secondary: '#22C55E',
    muted: '#94A3B8',
    border: 'rgba(56,189,248,0.28)',
    fontDisplay: "'Montserrat', 'Inter', sans-serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect: 'Clean dark-slate data journalism stage with rolling tabular KPI counters, staggered growing bar charts, animated trend curves, and crisp data callouts',
  },
  direction: `### VISUAL SYSTEM: DATA & CHART REEL (ANIMATED INFOGRAPHICS)
- Build crisp, legible animated charts (bars, trend lines, donuts, comparisons) with rolling tabular numbers, clean gridlines, and high-contrast accent highlights grounded strictly in the user's real numbers.`,
  demoDurationSec: 6,
  samplePrompt: '6-second Data & Chart Reel showcasing +312% quarterly revenue growth across Q1 to Q4',
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: '+312% GROWTH', script: 'Annual revenue velocity accelerates quarter over quarter.' },
    { id: 2, start: 2.0, end: 4.2, headline: 'Q1 TO Q4 SURGE', script: 'From 28M in Q1 to 96M in Q4.' },
    { id: 3, start: 4.2, end: 6.0, headline: 'DATA THAT MOVES', script: 'Studio-grade animated charts at 60 FPS.' },
  ],
  fallbackBuilder: buildDataChartFallbackCode,
});

registerTemplateManifest({
  id: 'mapStory',
  label: 'Editorial Map Story',
  shortLabel: 'Map Story',
  category: 'Editorial & Minimal',
  tagline: 'Vox-style animated maps with dashed flight/trade routes, pulsing city pins, camera zoom-pans & distance counters.',
  swatch: 'linear-gradient(135deg, #DDE6E8 0%, #1F6E6C 55%, #D93829 100%)',
  accent: '#D93829',
  skill: '.agents/skills/motion-bank/map-animation/SKILL.md',
  files: [
    'server/routes/edits/templates/motionBank/motionBankFallbacks.js',
    '.agents/skills/motion-bank/map-animation/SKILL.md',
  ],
  keywordsRegex: /\b(map\s+story|map\s+animation|route\s+map|geopolit|flight\s+route|travel\s+map|vox\s+map)\b/i,
  theme: {
    name: 'Editorial Map Story (Animated Route Maps)',
    bg: '#DDE6E8',
    paper: '#EFE9DB',
    ink: '#181816',
    accent: '#D93829',
    secondary: '#1F6E6C',
    muted: '#64748B',
    border: 'rgba(15,23,42,0.12)',
    fontDisplay: "'Montserrat', 'Inter', sans-serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect: 'Archival cartographic map stage with animated route paths, pulsing location pins, smooth camera zoom-pans, and live distance/stat banners',
  },
  direction: `### VISUAL SYSTEM: EDITORIAL MAP STORY (ANIMATED ROUTE MAPS)
- Render crisp cartographic landmasses, subtle lat/long gridlines, animated strokeDashoffset route paths, pulsing origin/destination pins, smooth camera zoom-pan tracking the route, and clean editorial header callouts.`,
  demoDurationSec: 6,
  samplePrompt: '6-second Editorial Map Story tracing an animated route from Mumbai to London across 7,195 km',
  sampleBeats: [
    { id: 1, start: 0, end: 2.2, headline: 'DEPART MUMBAI', script: 'Origin pin locks in as the route begins.' },
    { id: 2, start: 2.2, end: 4.4, headline: '7,195 KM ROUTE', script: 'Smooth camera tracking follows the animated corridor.' },
    { id: 3, start: 4.4, end: 6.0, headline: 'ARRIVE LONDON', script: 'Destination callout locks with editorial precision.' },
  ],
  fallbackBuilder: buildMapStoryFallbackCode,
});

registerTemplateManifest({
  id: 'kineticType',
  label: 'Kinetic Typography',
  shortLabel: 'Kinetic Type',
  category: 'High Impact',
  tagline: 'Editorial kinetic typography: baseline mask-up rises, per-character staggers, curved textPath ribbons & stroke draw-on reveals.',
  swatch: 'linear-gradient(135deg, #0A0B0F 0%, #FF5A36 52%, #F4F0E8 100%)',
  accent: '#FF5A36',
  skill: '.agents/skills/motion-bank/kinetic-typography/SKILL.md',
  files: [
    'server/routes/edits/templates/motionBank/motionBankFallbacks.js',
    '.agents/skills/motion-bank/kinetic-typography/SKILL.md',
  ],
  keywordsRegex: /\b(kinetic\s+type|kinetic\s+typography|bold\s+text\s+reel|text\s+animation\s+reel|word\s+slam)\b/i,
  theme: {
    name: 'Kinetic Typography (High-Impact Type Motion)',
    bg: '#0A0B0E',
    paper: '#14161D',
    ink: '#FFFFFF',
    accent: '#D5FF40',
    secondary: '#DC2626',
    muted: '#94A3B8',
    border: 'rgba(213,255,64,0.35)',
    fontDisplay: "'Anton', 'Montserrat', sans-serif",
    fontSans: "'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    effect: 'High-impact kinetic typography with spring overshoot word slams, beat-synced background color inversions, geometric accent bars, and rhythmic pacing',
  },
  direction: `### VISUAL SYSTEM: KINETIC TYPOGRAPHY (HIGH-IMPACT TYPE MOTION)
- Let oversized, high-contrast typography own the stage: snappy spring entrances, beat-locked background color inversions (#0A0B0E <-> #D5FF40), sweeping geometric accent rules, and strict safe-zone wrapping.`,
  demoDurationSec: 6,
  samplePrompt: '6-second Kinetic Typography reel: STOP SCROLLING. WORDS THAT MOVE. BUILT AT 60 FPS.',
  sampleBeats: [
    { id: 1, start: 0, end: 2.0, headline: 'STOP SCROLLING', script: 'Stop scrolling.' },
    { id: 2, start: 2.0, end: 4.0, headline: 'WORDS THAT MOVE', script: 'Words that move.' },
    { id: 3, start: 4.0, end: 6.0, headline: 'BUILT AT 60 FPS', script: 'Built at 60 FPS.' },
  ],
  fallbackBuilder: buildKineticTypeFallbackCode,
});

// Register all 12 flagship doorlessai/explainer-video styles
registerExplainerVideoManifests(registerTemplateManifest);


