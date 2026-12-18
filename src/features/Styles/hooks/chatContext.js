// Only send text from this project's recent conversation. Exclude binary media and signed links.
const compact = (value, limit) => String(value || '')
  .replace(/(?:https?:\/\/|data:|blob:)\S+/gi, '[attachment]')
  .replace(/\s+/g, ' ').trim().slice(0, limit);

export function progressQuestion(text) {
  return /^(?:status|progress|what(?:'s| is) (?:the )?(?:status|progress|happening)|what are you doing|how(?:'s| is) it going|is (?:it|my video) (?:done|ready)|where are we|any updates?)[?.! ]*$/i.test(text.trim());
}

export function chatContext(workspace, storyId, input) {
  if (!storyId || workspace.activeStoryId !== storyId) return null;
  const plan = workspace.plan || workspace.manualDraft?.plan;
  const messages = (workspace.messages || []).filter(m =>
    m?.text && ['user', 'assistant'].includes(m.role) && !progressQuestion(String(m.text)));
  if (messages.at(-1)?.role === 'user' && messages.at(-1).text.trim() === input.trim()) messages.pop();
  if (!messages.length && !plan) return null;
  const beats = workspace.beats?.length ? workspace.beats : plan?.beats || [];
  return {
    title: compact(plan?.title || workspace.topic, 140),
    arc: compact(plan?.storyArc, 450),
    cast: (plan?.characters || []).slice(0, 6).map(c => compact(c.name, 60)),
    shots: beats.slice(0, 20).map((b, i) => ({
      number: i + 1, visual: compact(b.visual || b.text, 130), dialogue: compact(b.dialogue || b.narration, 90),
    })),
    turns: messages.slice(-8).map(m => ({ role: m.role, text: compact(m.text, 420) })),
  };
}
