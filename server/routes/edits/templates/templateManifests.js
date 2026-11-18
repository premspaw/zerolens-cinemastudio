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
  direction: `### VISUAL SYSTEM: TOON 3D STORY DIRECTOR (THREE.JS CEL-SHADED 3D WORLD)
- **Engine**: Procedural 3D toon world powered by Three.js (\`@toon3d/toonkit\`) with 3-step cel-shading ramps, inverted-hull ink outlines (\`#1B1330\`), multi-layer parallax mountain ridges (\`z: -45, -85, -140\`), and real 3D camera moves (\`parallax_truck\`, \`track\`, \`orbit\`, \`dolly\`, \`crane\`).
- **Cast & World**: Biped (\`kid\`, \`adult\`, \`elder\`, \`chibi\`), quad (\`dog\`, \`cat\`, \`deer\`, \`bull\`), and \`blob\` characters acting out the story across atmospheric moods (\`golden_hour\`, \`noon\`, \`dawn\`, \`dusk\`, \`night\`, \`storm\`, \`mist\`, \`pastel\`).`,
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


