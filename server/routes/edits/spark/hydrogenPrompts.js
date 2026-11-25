import fs from 'fs';

// Keep the operator-editable prompt in the project root as a copyable Markdown
// artifact; extract only the model instructions for the server request.
const promptDocument = fs.readFileSync(
  new URL('../../../../HYDROGEN_PIPELINE_A_SYSTEM_PROMPT.md', import.meta.url),
  'utf8'
);
const promptMatch = promptDocument.match(/```text\s*([\s\S]*?)\s*```/i);

if (!promptMatch?.[1]) {
  throw new Error('Hydrogen Pipeline A system prompt is missing its text block.');
}

// Do NOT append fable-cutout skill unconditionally here — zAnimatorBrain.js already
// injects the matching template skill per-format so fable_cutout_story rules never
// contaminate stickman, toon3d, clay3d, kurzgesagt, vox, or custom styles.
export const HYDROGEN_PIPELINE_A_SYSTEM_PROMPT = promptMatch[1].trim();
export const PIPELINE_A_CODER_SYSTEM_PROMPT = HYDROGEN_PIPELINE_A_SYSTEM_PROMPT;
