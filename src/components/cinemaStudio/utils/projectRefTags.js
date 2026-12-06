/**
 * Project Box Named Reference Tagging & Prompt Enrichment for Cinema Studio.
 *
 * When a user picks a saved asset from Project Box (e.g. Character "Ram",
 * Location "Royal Palace", Prop "Golden Sword"), Cinema Studio tags it with
 * `@Ram` / `@Royal_Palace` instead of a generic `@image1`.
 *
 * When submitting to any Cinema Studio video/image engine, the prompt is
 * transparently compiled so the model receives both the semantic identity
 * (role + name) and the engine's exact reference slot (`@image1` or
 * `reference image 1`), while keeping the user's visible prompt clean.
 */

const GENERIC_ASSET_NAME_RE = /^(reference\s*image|generated|untitled|image\s*\d*|photo\s*\d*|video\s*\d*|audio\s*\d*|img[_-]?\d+|dsc[_-]?\d+|screenshot.*|frame\s*\d*|upload\s*\d*|asset\s*\d*)$/i;

const CATEGORY_ROLE_LABELS = {
  character: 'character',
  character_sheet: 'character',
  location: 'location',
  prop: 'prop',
  wardrobe: 'wardrobe',
};

export function getCategoryRoleLabel(category) {
  const key = String(category || '').trim().toLowerCase();
  return CATEGORY_ROLE_LABELS[key] || 'reference';
}

export function cleanProjectAssetName(rawName) {
  const stripped = String(rawName || '')
    .trim()
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped || GENERIC_ASSET_NAME_RE.test(stripped)) return '';
  return stripped.slice(0, 48);
}

export function sanitizeRefTagName(rawName) {
  const clean = cleanProjectAssetName(rawName);
  if (!clean) return null;
  const slug = clean
    .replace(/[\s\-/]+/g, '_')
    .replace(/[^\p{L}\p{N}_]/gu, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  if (!slug || /^(image|video|audio)\d*$/i.test(slug)) return null;
  return `@${slug}`;
}

export function buildProjectRefMeta(detail) {
  if (!detail?.url) return null;
  const cleanName = cleanProjectAssetName(detail.name);
  const baseTag = sanitizeRefTagName(detail.name);
  const category = String(detail.category || '').trim().toLowerCase();
  const roleLabel = getCategoryRoleLabel(category);
  if (!baseTag || !cleanName) return null;
  return {
    url: detail.url,
    name: cleanName,
    baseTag,
    category,
    roleLabel,
    projectTitle: String(detail.projectTitle || '').trim(),
  };
}

/**
 * Resolves the display/prompt tag for a reference slot.
 * Falls back to `@image1`, `@video1`, etc. when no Project Box name exists.
 */
export function resolveRefSlotTag(url, oneBasedIndex, refMetaByUrl = {}, kind = 'image', usedTags = null) {
  const fallback = `@${kind}${oneBasedIndex}`;
  if (!url) return fallback;
  const meta = refMetaByUrl[url];
  if (!meta?.baseTag) return fallback;

  if (!usedTags) return meta.baseTag;

  let candidate = meta.baseTag;
  let suffix = 2;
  while (usedTags.has(candidate.toLowerCase())) {
    candidate = `${meta.baseTag}_${suffix}`;
    suffix += 1;
  }
  usedTags.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Builds ordered reference entries matching the exact 1-based slot order sent
 * to the video/image generation model.
 *
 * For sparse slot arrays (e.g. `seedanceImages` / `omniMultiImages`), pass
 * `preserveSlotIndex: false` (default) when the model receives a compacted
 * `urls.filter(Boolean)` array, or `true` when slot positions are preserved.
 */
export function buildNamedRefEntries(urls = [], refMetaByUrl = {}, { kind = 'image', preserveSlotIndex = false } = {}) {
  const usedTags = new Set();
  const entries = [];
  let compactIdx = 0;

  urls.forEach((rawItem, rawSlotIdx) => {
    const url = typeof rawItem === 'string' ? rawItem : rawItem?.url;
    if (!url) return;
    compactIdx += 1;
    const modelIndex = preserveSlotIndex ? rawSlotIdx + 1 : compactIdx;
    const fallbackTag = `@${kind}${modelIndex}`;
    const meta = refMetaByUrl[url] || null;
    const tag = resolveRefSlotTag(url, modelIndex, refMetaByUrl, kind, usedTags);
    entries.push({
      index: modelIndex,
      rawSlotIdx,
      url,
      tag,
      fallbackTag,
      name: meta?.name || '',
      category: meta?.category || '',
      roleLabel: meta?.roleLabel || 'reference',
      isNamed: Boolean(meta?.baseTag && meta?.name),
    });
  });

  return entries;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Compiles a user prompt containing named Project Box tags (`@Ram`, `@Palace`)
 * into a model-ready prompt that preserves both the semantic character/location
 * name and the exact slot reference (`@image1` or `reference image 1`).
 *
 * Returns the original prompt unchanged when no named Project Box assets are
 * attached.
 */
export function compileNamedRefPrompt(prompt, refEntries = [], { mode = 'at_image' } = {}) {
  const basePrompt = String(prompt || '').trim();
  const namedEntries = (refEntries || []).filter((entry) => entry?.isNamed && entry?.tag && entry?.name);
  if (!namedEntries.length) return basePrompt;

  // Sort longest tags first so `@Ram_2` is replaced before `@Ram`
  const sorted = [...namedEntries].sort((a, b) => b.tag.length - a.tag.length);
  let resolved = basePrompt;

  for (const entry of sorted) {
    const slotRef = mode === 'vivix'
      ? `reference ${entry.fallbackTag.replace(/^@([a-z]+)(\d+)$/i, '$1 $2')}`
      : mode === 'subject'
        ? 'the subject reference'
        : entry.fallbackTag;
    const replacement = `${entry.name} (${slotRef})`;
    const tagRe = new RegExp(`(^|[\\s([{"',;:])${escapeRegExp(entry.tag)}(?=$|[\\s)\\]}"',.;:!?])`, 'gi');
    resolved = resolved.replace(tagRe, `$1${replacement}`);
  }

  const headerItems = namedEntries.map((entry) => {
    const slotRef = mode === 'vivix'
      ? `reference ${entry.fallbackTag.replace(/^@([a-z]+)(\d+)$/i, '$1 $2')}`
      : mode === 'subject'
        ? 'subject'
        : entry.fallbackTag;
    return `${slotRef} = ${entry.roleLabel} "${entry.name}"`;
  });

  const header = `[References: ${headerItems.join('; ')}]`;
  return resolved ? `${header} ${resolved}` : header;
}

/**
 * Compiles a transition/keyframe prompt when Start or End Frame came from
 * Project Box with a name (e.g. Character "Ram" -> Location "Royal Palace").
 */
export function compileKeyframeNamedPrompt(prompt, startUrl, endUrl, refMetaByUrl = {}) {
  const basePrompt = String(prompt || '').trim();
  const startMeta = startUrl ? refMetaByUrl[startUrl] : null;
  const endMeta = endUrl ? refMetaByUrl[endUrl] : null;
  if (!startMeta?.name && !endMeta?.name) return basePrompt;

  let resolved = basePrompt;
  const parts = [];

  if (startMeta?.name && startMeta?.baseTag) {
    parts.push(`opening frame = ${startMeta.roleLabel} "${startMeta.name}"`);
    const re = new RegExp(`(^|[\\s([{"',;:])${escapeRegExp(startMeta.baseTag)}(?=$|[\\s)\\]}"',.;:!?])`, 'gi');
    resolved = resolved.replace(re, `$1${startMeta.name} (the opening frame)`);
  }
  if (endMeta?.name && endMeta?.baseTag) {
    parts.push(`closing frame = ${endMeta.roleLabel} "${endMeta.name}"`);
    const re = new RegExp(`(^|[\\s([{"',;:])${escapeRegExp(endMeta.baseTag)}(?=$|[\\s)\\]}"',.;:!?])`, 'gi');
    resolved = resolved.replace(re, `$1${endMeta.name} (the closing frame)`);
  }

  const header = `[Keyframes: ${parts.join('; ')}]`;
  return resolved ? `${header} ${resolved}` : header;
}

/**
 * Summarizes attached named Project Box references for the AI Prompt Writer so
 * Gemini expands the scene using the exact `@Name` tags and roles.
 */
export function buildAiWriterRefContext(refEntries = []) {
  const named = (refEntries || []).filter((entry) => entry?.isNamed);
  if (!named.length) return '';
  const summary = named
    .map((entry) => `${entry.tag} (${entry.roleLabel}: ${entry.name})`)
    .join(', ');
  return `Attached Project Box references: ${summary}. Use these exact @tags in the prompt.`;
}
