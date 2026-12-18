const roles = ['character', 'product', 'style', 'location', 'storyboard'];

export function resolveReferenceRoles(assets, inputs, outputs = []) {
  return assets.map(asset => {
    if (asset.referenceType !== 'auto') return asset;
    const id = String(asset.id);
    const input = inputs.find(ref => ref.sourceAssetIds?.includes(id));
    if (!input || !Array.isArray(outputs)) return asset;
    const result = outputs.find(ref => ref?.sourceAssetIds?.includes(id))
      || outputs.find(ref => ref?.referenceId === input.referenceId);
    return { ...asset, referenceType: roles.includes(result?.kind) ? result.kind : 'style' };
  });
}

export function buildAutoBrief(summary, hasImages) {
  if (summary.templateId) {
    const source = summary.contentKind === 'storyboard' ? ' Follow the supplied panels in order.' : '';
    return `Create a ${summary.resolvedDurationSec}s ${summary.templateName} video using the selected template.${source}`;
  }
  const direction = summary.contentKind === 'storyboard'
    ? 'Follow the supplied panels in order.'
    : hasImages
      ? 'Build the story around the attached subjects. For a product hero, show its use and payoff.'
      : 'Choose an original subject and premise.';
  return `Create a complete ${summary.resolvedDurationSec}s short film. ${direction}`;
}
