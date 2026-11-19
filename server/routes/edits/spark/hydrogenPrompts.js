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

// Optionally append zerolens-fable-story-animation-SKILL.md when present so the
// combined static prompt benefits from Vertex AI context caching on gemini-4-neon.
let fableSkillAppendix = '';
const fableSkillCandidates = [
  new URL('../../../../zerolens-fable-story-animation-SKILL.md', import.meta.url),
  new URL('../../../../.agents/skills/zerolens-fable-story-animation/SKILL.md', import.meta.url),
  new URL('../../../../.agent/skills/zerolens-fable-story-animation/SKILL.md', import.meta.url),
];
for (const candidateUrl of fableSkillCandidates) {
  try {
    if (fs.existsSync(candidateUrl)) {
      const raw = fs.readFileSync(candidateUrl, 'utf8').replace(/^---[\s\S]*?---\s*/, '').trim();
      if (raw) {
        fableSkillAppendix = `\n\n## 9. Fable Story Cutout Skill Specification\n${raw}`;
        break;
      }
    }
  } catch (_) {}
}

export const HYDROGEN_PIPELINE_A_SYSTEM_PROMPT = `${promptMatch[1].trim()}${fableSkillAppendix}`;
export const PIPELINE_A_CODER_SYSTEM_PROMPT = HYDROGEN_PIPELINE_A_SYSTEM_PROMPT;
