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


