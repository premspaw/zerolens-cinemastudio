# Hydrogen editing integration

Imported from the user-provided `filesssssssssssssssssss.zip`. Its loose
`SKILL.md` is byte-identical to the one inside `video-edit-director.skill`.
The five original Markdown documents are preserved unchanged here.

`editTableDirectorSkill.js` loads all five files from this server directory.
`editTableHydrogenBrain.js` includes them before the Edit Table system prompt,
which `editTableAiRoutes.js` sends as the model's system instruction. Missing
or empty documents fail startup instead of silently disabling skill guidance.
The existing Docker server copy includes this package.

The application requires consultation before AI editing decisions. References
do not authorize extra operations or override supported tools, cost guards,
explicit user requests, or the JSON response schema. Provider claims in the
source documents are not a verified capabilities registry.

Scope: Hydrogen Edit Table AI planning, including cuts and Maya edit planning.
This does not add new video editing tools, change the separate animation
Pipeline A, or make the deterministic quota fallback interpret Markdown.
Prompt inclusion does not guarantee model compliance or visual quality.

Validation: `node --test server/tests/editTableHydrogenBrain.test.js`.
