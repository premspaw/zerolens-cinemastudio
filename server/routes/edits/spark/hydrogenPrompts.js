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

export const HYDROGEN_PIPELINE_A_SYSTEM_PROMPT = promptMatch[1].trim();
