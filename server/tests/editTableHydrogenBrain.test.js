// server/tests/editTableHydrogenBrain.test.js
// Automated QA suite verifying Hydrogen Edit Assistant system prompt rules,
// cost guards (no accidental ElevenLabs SFX or Maya AI), clamping bounds,
// technical jargon scrubbing, and word-boundary cut precision.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT,
  buildInitialEdlClips,
  parseFallbackHydrogenOps,
  validateAndSanitizeHydrogenResponse,
} from '../routes/edits/subrouters/editTableHydrogenBrain.js';
import { snapCutRangeToWordBoundaries } from '../routes/edits/subrouters/editTableVideoUseSkills.js';
import { resolveFrameSafePlacement } from '../routes/edits/subrouters/editTableHtmlOverlays.js';
import { readFileSync } from 'node:fs';
import { EDIT_DIRECTOR_SKILL_FILES } from '../routes/edits/subrouters/editTableDirectorSkill.js';

test('Every packaged director reference reaches the Hydrogen decision prompt before tool rules', () => {
  assert.equal(EDIT_DIRECTOR_SKILL_FILES.length, 7);
  const toolRules = HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT.indexOf('SUPPORTED JSON TOOLS');
  for (const file of EDIT_DIRECTOR_SKILL_FILES) {
    const content = readFileSync(new URL(`../skills/video-edit-director/${file}`, import.meta.url), 'utf8').trim();
    const position = HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT.indexOf(content);
    assert.ok(position >= 0 && position < toolRules, `${file} must be loaded before decisions`);
  }
  assert.match(HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT, /REQUIRED PRE-DECISION SKILL REVIEW/);
  assert.match(HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT, /not a new user request/);
  assert.match(HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT, /never permission for extra paid runs/);
});

const SAMPLE_CTX = {
  editDuration: 42,
  playheadSec: 6.5,
  selectedRange: null,
  words: [
    { word: 'Here', start: 0.4, end: 0.7 },
    { word: 'is', start: 0.72, end: 0.9 },
    { word: 'the', start: 0.92, end: 1.08 },
    { word: 'secret', start: 1.1, end: 1.55 },
    { word: 'growth', start: 5.0, end: 5.45 },
    { word: 'formula', start: 5.48, end: 6.02 },
  ],
};

test('Fallback advice never executes a cut, paid generation, or caption edit', () => {
  for (const prompt of ['Suggest camera cuts for this video', 'Recommend Maya background ideas', 'What should I do with captions?']) {
    const result = parseFallbackHydrogenOps(prompt, SAMPLE_CTX);
    assert.deepEqual(result.operations, []);
    assert.match(result.reply, /cannot assess suggestions/);
  }
});

test('System prompt includes free-camera, on-demand SFX, and Q&A guardrails', () => {
  assert.match(HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT, /FREE.*set_camera_preset/i);
  assert.match(HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT, /MAYA CAMERA DIRECTION/i);
  assert.match(HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT, /NEVER emit.*plan_elevenlabs_sfx/i);
  assert.match(HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT, /4 to 15/i);
  assert.match(HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT, /operations": \[\]/i);
});

test('Cost guard strips unrequested ElevenLabs SFX and converts unrequested Maya camera moves to free FFmpeg camera preset', () => {
  const dirtyLlmOutput = {
    reply: 'Applied Vivix W1.2 — rendered HTML/SVG orbit and SFX',
    operations: [
      { tool: 'plan_elevenlabs_sfx', prompt: 'whoosh' },
      { tool: 'maya_video_edit', startSec: 0, endSec: 5, mode: 'camera', prompt: 'smooth push in' },
      { tool: 'set_speed', startSec: -4, endSec: 99, rate: 25 },
      { tool: 'update_captions', sizeScale: 0.1, yPercent: 99 },
    ],
  };

  const cleaned = validateAndSanitizeHydrogenResponse(
    dirtyLlmOutput,
    'Add smooth zoom in and speed up to 2x',
    SAMPLE_CTX
  );

  // ElevenLabs SFX blocked because user did not ask for SFX
  assert.equal(cleaned.operations.some((o) => o.tool === 'plan_elevenlabs_sfx'), false);
  // Maya blocked and converted cleanly to free FFmpeg camera preset
  assert.equal(cleaned.operations.some((o) => o.tool === 'maya_video_edit'), false);
  assert.equal(cleaned.operations[0].tool, 'set_camera_preset');
  // Out-of-range values clamped cleanly
  const speedOp = cleaned.operations.find((o) => o.tool === 'set_speed');
  assert.equal(speedOp.startSec, 0);
  assert.equal(speedOp.endSec, 42);
  assert.equal(speedOp.rate, 8);
  const capOp = cleaned.operations.find((o) => o.tool === 'update_captions');
  assert.equal(capOp.sizeScale, 0.35);
  assert.equal(capOp.yPercent, 86);
  // Internal model/tech jargon scrubbed
  assert.doesNotMatch(cleaned.reply, /vivix|html\/svg|—/i);
});

test('Explicit requests allow ElevenLabs SFX and clamp Maya duration to 4..15s', () => {
  const sfxRes = parseFallbackHydrogenOps('Please add sparse ElevenLabs sound effects', SAMPLE_CTX);
  assert.equal(sfxRes.operations[0].tool, 'plan_elevenlabs_sfx');

  const mayaRes = parseFallbackHydrogenOps('Maya: change background to a sunlit loft for 7s', SAMPLE_CTX);
  assert.equal(mayaRes.operations[0].tool, 'maya_video_edit');
  assert.equal(mayaRes.operations[0].mode, 'background');
  assert.equal(mayaRes.operations[0].durationSec, 7);
});

test('Reference camera edit prompt keeps Maya camera mode and targets the selected range', () => {
  const cameraTemplate = [
    'Maya AI: Edit the selected timeline range using its source video as the visual reference.',
    "Match the source clip's camera height, starting framing, lens perspective, subject placement, lighting, and pacing.",
    "Camera move: begin from the source framing, then make a smooth, deliberate dolly push-in toward the subject.",
    'Apply only this requested move. Keep the subject clearly framed and preserve natural motion.',
  ].join(' ');
  const result = parseFallbackHydrogenOps(cameraTemplate, {
    ...SAMPLE_CTX,
    playheadSec: 2,
    selectedRange: { start: 8, end: 14 },
  });

  assert.equal(result.operations[0].tool, 'maya_video_edit');
  assert.equal(result.operations[0].mode, 'camera');
  assert.equal(result.operations[0].startSec, 8);
  assert.equal(result.operations[0].endSec, 14);
});

test('Conversational Q&A returns answer with zero unwanted timeline operations', () => {
  const qa = parseFallbackHydrogenOps('How long is my video right now?', SAMPLE_CTX);
  assert.equal(qa.operations.length, 0);
  assert.match(qa.reply, /42\.0s/);
});

test('Fallback handles Beast fast cuts, Paper Card, Manim, smaller captions, and word-boundary cuts', () => {
  const beast = parseFallbackHydrogenOps('Make this like a Beast fast edit with punch-in zooms', SAMPLE_CTX);
  assert.equal(beast.operations[0].tool, 'set_camera_preset');
  assert.equal(beast.operations[0].cameraPreset, 'beast_fast');

  const manim = parseFallbackHydrogenOps('Add Manim chalkboard diagram matched to speech', SAMPLE_CTX);
  assert.equal(manim.operations[0].tool, 'generate_motion_overlays');
  assert.equal(manim.operations[0].overlayTemplate, 'chalkboard_edu');

  const cap = parseFallbackHydrogenOps('Make captions smaller 55% in clean style', SAMPLE_CTX);
  assert.equal(cap.operations[0].tool, 'update_captions');
  assert.equal(cap.operations[0].style, 'clean');
  assert.equal(cap.operations[0].sizeScale, 0.55);

  const cut = parseFallbackHydrogenOps('Cut 5.1s to 5.9s', SAMPLE_CTX);
  assert.equal(cut.operations[0].tool, 'pinpoint_cut');
  const snapped = snapCutRangeToWordBoundaries(
    cut.operations[0].startSec,
    cut.operations[0].endSec,
    SAMPLE_CTX.words,
    { leadPadSec: 0.05, tailPadSec: 0.08, maxDuration: 42 }
  );
  assert.ok(snapped.startSec <= 5.0);
  assert.ok(snapped.endSec >= 6.0);
});

test('Initial EDL builder preserves reversible disabled cuts', () => {
  const clips = buildInitialEdlClips(
    [{ id: 'src-1', name: 'clip.mp4', rawStart: 0, rawEnd: 10 }],
    [{ start: 3.0, end: 5.0, reason: 'Filler' }],
    true
  );
  assert.equal(clips.length, 3);
  assert.equal(clips[1].enabled, false);
  assert.equal(clips[1].cutReason, 'Filler');
});

test('Frame-aware placement avoids covering the face on tight close-ups and uses open headroom or chin space', () => {
  assert.match(HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT, /FRAME-AWARE PLACEMENT/i);

  const generousTop = {
    faceDetectedRatio: 1,
    avgHeadroomPct: 26,
    avgBelowChinPct: 30,
    samples: [{ editSec: 2, faceDetected: true, headroomPct: 26, belowChinPct: 30 }],
  };
  assert.equal(
    resolveFrameSafePlacement('above_head', { captionsEnabled: true, framingAnalysis: generousTop, startSec: 2 }),
    'above_head'
  );

  // Eye-to-eye close-up with no headroom and captions OFF -> shifts safely below chin
  const tightTopOpenChin = {
    faceDetectedRatio: 1,
    avgHeadroomPct: 8,
    avgBelowChinPct: 34,
    samples: [{ editSec: 3, faceDetected: true, headroomPct: 8, belowChinPct: 34 }],
  };
  assert.equal(
    resolveFrameSafePlacement('above_head', { captionsEnabled: false, framingAnalysis: tightTopOpenChin, startSec: 3 }),
    'below_chin'
  );

  // Eye-to-eye close-up with captions ON and tight bottom -> shifts to fullscreen cutaway rather than covering face
  assert.equal(
    resolveFrameSafePlacement('above_head', { captionsEnabled: true, framingAnalysis: tightTopOpenChin, startSec: 3 }),
    'fullscreen'
  );

  // Behind-speaker cutout always keeps behind_hero
  assert.equal(
    resolveFrameSafePlacement('above_head', { behindSpeaker: true, captionsEnabled: true, framingAnalysis: tightTopOpenChin, startSec: 3 }),
    'behind_hero'
  );
});
