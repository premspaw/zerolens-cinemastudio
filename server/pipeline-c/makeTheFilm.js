import { readFileSync } from 'node:fs';

// JamesDimachkie/make-the-film, Apache-2.0, 04f6df4952349a4f6a3abfb4e542f7e1d3817f78.
// The upstream files are unmodified. Only the story-development sections apply before rendering.
const read = name => readFileSync(new URL('../skills/make-the-film/' + name, import.meta.url), 'utf8')
  .replace(/^---[\s\S]*?---\s*/, '').trim();
const skill = read('upstream/SKILL.md');
const story = skill.slice(0, skill.indexOf('Do this in your first minutes')).trim();
const studio = read('SKILL.md');

export function filmDirection(duration) {
  const seconds = Math.min(60, Math.max(3, Math.round(Number(duration) || 15)));
  const pacing = seconds <= 7 ? 'Use one immediately readable action and its consequence.'
    : seconds <= 15 ? 'Open on action. Plant one expectation, turn it once and leave time to see the result.'
      : seconds <= 30 ? 'Establish a goal, complicate the first attempt, then make a choice change the outcome. Let the reveal land.'
        : seconds <= 45 ? 'Plant a clue, escalate through an attempt and a reversal, then use the clue in a decisive action. Show the aftermath.'
          : 'Earn a second turn through the consequences of the first. Resolve the central action and give the final image time to register.';
  return [
    story, studio,
    `Direct exactly ${seconds}s. Infer the format from this request. Use these pacing suggestions only where compatible with the supplied material. ${pacing}`,
    'State what changes in storyArc. Give each beat a visible cause, action and consequence. Place turns where the action earns them. Check the hardest transition for space, time, sound and prop continuity.',
    'For an ad or commercial, build the change around a credible use or benefit. Preserve supplied claims, brand details and requested call to action. For other briefs avoid sales copy and brand lockups.',
    'Respect the original script, storyboard and voice track over suggestions for twists. Preserve requested dialogue, speakers and language. Time speech to reactions. With supplied voiceover, follow its words and pauses and add no competing speech.',
    'These are planning instructions. Only return the format requested for this phase. Never claim to have rendered or reviewed footage.',
  ].join('\n\n');
}
