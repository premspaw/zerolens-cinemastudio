import { ANIMATION_TEMPLATES } from './animationTemplates.js';

// Customer-facing phrases shared by the prompt builder and the MCP Apps panel.
// Media links come only from the local user's selection, never from the menu tool.
export const EDIT_SHORTCUTS = [
  { id: 'edit', label: 'Edit Video', prompt: 'Turn the first 15 seconds of my video into a vertical reel with a gentle zoom. Keep the original sound.', media: 'video' },
  { id: 'split', label: 'Split Footage', prompt: 'Split my footage in half. Give me two separate clips with the original sound.', media: 'video' },
  { id: 'trim', label: 'Trim Video', prompt: 'Cut the first 3 seconds from my video and keep the rest.', media: 'video' },
  { id: 'vertical', label: 'Make Vertical', prompt: 'Crop my video to a vertical 9:16 frame for Reels.', media: 'video' },
  { id: 'zoom', label: 'Zoom In', prompt: 'Zoom in slowly over the whole clip.', media: 'video' },
  { id: 'speed', label: 'Change Speed', prompt: 'Speed my video up to 1.5× and keep the sound in sync.', media: 'video' },
  { id: 'mute', label: 'Mute Video', prompt: 'Remove all sound from my video.', media: 'video' },
  { id: 'mix', label: 'Mix Audio', prompt: 'Play my music quietly under the original sound of my video.', media: 'both' },
  { id: 'transcribe', label: 'Transcribe Speech', prompt: 'Write out what is said with timestamps and suggest three short captions.', media: 'speech', readOnly: true },
  { id: 'templates', label: 'Animation Templates', prompt: 'Show me the animation templates from ZeroLens Generate Motion so I can pick a style.', readOnly: true },
  { id: 'animate', label: 'Create Animation', prompt: 'Make an 8-second vertical animation of “Small steps, big changes” with bold lime lettering on black.' },
  { id: 'draft', label: 'Open in ZeroLens', prompt: 'Prepare a vertical Clay 3D animation about a coffee bean turning into a latte. Give me a link to review the draft in ZeroLens Generate Motion. Do not generate it yet.', readOnly: true },
  { id: 'voiceover', label: 'Animate Voiceover', prompt: 'Make a vertical animation that highlights key phrases as I say them. Use my original voiceover.', media: 'audio' },
  { id: 'status', label: 'Check Progress', prompt: 'Is my last video ready? Share the download link when it is done. Do not start another edit.', readOnly: true },
];

export const templateChoices = ANIMATION_TEMPLATES.map(({ id, label, example }) => ({
  id, label, example,
  text: editRequest({ prompt: 'Create a 10-second vertical animation in the ZeroLens ' + label + ' style. ' + example }),
  draft: 'Open a 10-second vertical animation draft in ZeroLens Generate Motion using the ' + label + ' template. ' + example + ' Send me the draft link without generating a video.',
}));

export function editRequest(command) {
  return command.readOnly ? command.prompt : command.prompt + ' Show me the total credit cost and wait for my approval first.';
}

// Each client chooses whether to expose MCP prompts as shortcuts.
export function filterShortcuts(commands, input) {
  const query = input.trimStart().slice(1).trim().toLowerCase();
  return commands.filter(item => item.id.toLowerCase().startsWith(query) || item.label.toLowerCase().includes(query));
}
