export function collectWorkflowMedia(workflow) {
  if (!workflow) return [];
  const frames = workflow.keyframes || {};
  const poster = frames.raised?.url || workflow.masterReference?.url;
  const items = [];
  if (workflow.filmUrl) {
    items.push({ id: `${workflow.id}-film`, kind: 'films', name: 'Property Film', url: workflow.filmUrl, poster, duration: workflow.duration });
  }
  for (const [index, shot] of (workflow.segments || []).entries()) {
    if (shot.url && !shot.still) {
      items.push({
        id: `${workflow.id}-clip-${index}`, kind: 'clips', name: shot.label || `Scene ${index + 1}`,
        url: shot.url, poster: frames[shot.first]?.url, duration: shot.duration,
      });
    }
  }
  for (const image of [workflow.masterReference, ...Object.values(frames)]) {
    if (image?.url && (image.role === 'generated' || image.model || image === workflow.masterReference)) {
      items.push({ id: `${workflow.id}-image-${image.id || image.url}`, kind: 'images', name: image.name || 'Generated Image', url: image.url });
    }
  }
  return items;
}

export function listEstateGallery(workflow, history) {
  const past = history.flatMap((entry) => {
    if (entry.assets?.length) return entry.assets;
    return entry.url
      ? [{ id: `${entry.id}-film`, kind: 'films', name: 'Property Film', url: entry.url, duration: entry.duration }]
      : [];
  });
  const seen = new Set();
  return [...collectWorkflowMedia(workflow), ...past].filter((asset) => {
    const key = `${asset.kind}:${asset.url}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
