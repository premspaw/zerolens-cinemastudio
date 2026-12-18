// The editor, Template House and MCP use the same selection and display order.
export const ANIMATION_TEMPLATES = [
  { id: 'storyBeatReel', label: 'Image Story', category: 'Character & Story', example: 'Tell the story of a seed growing into a forest in three illustrated scenes.' },
  { id: 'toon3d', label: 'Toon 3D Story', category: 'Character & Story', example: 'Follow a little robot as it discovers rain for the first time.' },
  { id: 'stickman', label: 'Stickman DEMIC', category: 'Character & Story', example: 'Show two stick figures learning the difference between being busy and making progress.' },
  { id: 'clay3d', label: 'Clay 3D', category: 'Character & Story', example: 'Show a clay coffee bean bouncing into a cup and turning into a latte.' },
  { id: 'textMessage', label: 'Text Message Story', category: 'Character & Story', example: 'Reveal a surprise birthday plan through a playful exchange of messages.' },
  { id: 'minimal', label: 'Clean Minimal', category: 'Editorial & Minimal', example: 'Introduce a focus timer with three clean cards for work, rest and repeat.' },
  { id: 'mapStory', label: 'Editorial Map Story', category: 'Editorial & Minimal', example: 'Trace a train journey from Bengaluru to Chennai with a moving route line.' },
  { id: 'paperCard', label: 'Paper Card Editorial', category: 'Editorial & Minimal', example: 'Explain how a camera works using layered paper cards and a cutaway lens.' },
  { id: 'vox', label: 'Vox Documentary', category: 'Editorial & Minimal', example: 'Explain how a city grows around a new metro line with maps and headlines.' },
  { id: 'appleKeynote', label: 'Apple Keynote', category: 'Editorial & Minimal', example: 'Reveal a new pair of headphones with close-ups and a bold launch title.' },
  { id: 'kineticType', label: 'Kinetic Typography', category: 'High Impact', example: 'Animate “Start small. Keep going.” with each word landing on the beat.' },
];
export const CURATED_TEMPLATE_ORDER = ANIMATION_TEMPLATES.map(item => item.id);
export const ANIMATION_SECONDS = [5, 10, 15, 20, 30, 45, 60, 75];

// Only user-reviewable text and editor options travel in the URL fragment.
// A draft never runs code, opens a media URL or starts generation.
export function animationDraftPath(templateId, brief, aspect = '9:16', seconds = 15) {
  if (!CURATED_TEMPLATE_ORDER.includes(templateId)) throw new Error('Choose a template from Generate Motion.');
  if (!['9:16', '16:9'].includes(aspect)) throw new Error('Choose a vertical or landscape animation.');
  if (!ANIMATION_SECONDS.includes(seconds)) throw new Error('Choose a length supported by Generate Motion.');
  if (typeof brief !== 'string' || !brief.trim() || brief.trim().length > 1500) {
    throw new Error('Describe the animation in 1 to 1,500 characters.');
  }
  const fragment = new URLSearchParams({ motion: templateId, aspect, seconds: String(seconds), brief: brief.trim() });
  return '/edits?tab=animator#' + fragment;
}

export function readAnimationDraft(url) {
  if (url.pathname !== '/edits' || url.searchParams.get('tab') !== 'animator') return null;
  const fields = new URLSearchParams(url.hash.slice(1));
  const template = ANIMATION_TEMPLATES.find(item => item.id === fields.get('motion'));
  const aspect = fields.get('aspect');
  const seconds = Number(fields.get('seconds'));
  const brief = fields.get('brief')?.trim();
  if (!template || !brief || brief.length > 1500 || !ANIMATION_SECONDS.includes(seconds)) return null;
  if (aspect !== '9:16' && aspect !== '16:9') return null;
  return { template, aspect, seconds, brief };
}
