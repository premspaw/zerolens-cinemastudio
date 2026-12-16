export function previousClipHandoff(previousClip, lastBeat) {
  return {
    type: 'continuation',
    ...previousClip?.handoff,
    endingState: previousClip?.endingState || lastBeat?.text,
    endingAudio: previousClip?.endingAudio,
  };
}

export function continuityInputs(prompt, refs, uploads) {
  const board = uploads.find(asset => asset.referenceType === 'storyboard')?.url;
  const style = uploads.find(asset => asset.referenceType === 'style')?.url;
  const images = [...new Set(refs)];
  let direction = prompt;
  for (const [url, instruction] of [
    [board, 'Use only the relevant subject and setting details from this storyboard. Ignore text and panel borders.'],
    [style, 'Use this image for palette, lighting and texture only.'],
  ]) {
    if (!url || images.includes(url) || images.length >= 4) continue;
    images.push(url);
    direction += '\nImage ' + images.length + '. ' + instruction + ' Preserve explicit subject photos first.';
  }
  return { prompt: direction, images };
}

export function usesSceneKeyframes(template, agentMode, keyframeMode = 'auto') {
  if (template === 'collageBroll') return true;
  if (keyframeMode === 'off') return false;
  if (keyframeMode === 'on') return true;
  return Boolean(template) && !agentMode;
}

export function retrySource(current, selectedTemplate) {
  const pending = current.pendingProduction || {};
  return {
    // A null plan means the last attempt stopped during planning.
    plan: Object.hasOwn(pending, 'plan') ? pending.plan : current.plan || current.manualDraft?.plan,
    // A null template explicitly selects a custom film.
    templateId: pending.templateId !== undefined ? pending.templateId
      : current.templateId !== undefined ? current.templateId : selectedTemplate,
  };
}

export function matchesRender(asset, storyId, engine, resolution, renderId) {
  return asset.storyId === storyId && asset.kind === 'Videos' && !asset.finalCut
    && !String(asset.badge || '').includes('FINAL CUT') && Boolean(asset.url)
    && asset.renderId === renderId && asset.videoEngine === engine
    && String(asset.resolution || '').toLowerCase() === resolution.toLowerCase();
}
