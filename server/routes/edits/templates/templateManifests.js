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

