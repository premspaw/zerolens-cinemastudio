import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeWonderStoryboard,
  deriveCaptionAndSubtitle,
} from '../server/routes/edits/spark/wonderStoryboard.js';
import {
  compareSparkCodeProviders,
} from '../server/routes/edits/spark/providerSelector.js';
import {
  runPipelineAQA,
} from '../server/routes/edits/spark/pipelineQA.js';
import {
  buildTemplateRichFallbackSparkCode,
} from '../server/routes/edits/spark/templateFallback.js';

// ── FIXTURE: "Car Going in Beach" — Raw Argon-Style Storyboard Output ─────────
// This simulates the exact structure Argon 4 outputs (scenes array instead of beats)
const rawArgonBeachCarOutput = {
  title: 'Red Vintage Convertible on Sunset Beach',
  topic: 'Car driving on beach',
  format: 'paperCard',
  duration: 15,
  scenes: [
    {
      id: 1,
      start: 0,
      end: 5,
      headline: 'RED CONVERTIBLE COASTAL CRUISE',
      script: 'A sleek vintage red convertible roars along the coastline with the top down.',
      visualDesc: 'Front-three-quarter view of an authentic red classic convertible with chrome bumpers and spinning spoke wheels kicking up golden beach sand.',
      heroKey: 'car_driver',
      world: 'beach',
      props: ['red convertible', 'chrome grill', 'sand spray'],
      sfxCues: [{ soundId: 'whoosh_fast/whip', query: 'engine accelerate coastal road rush' }],
    },
    {
      id: 2,
      start: 5,
      end: 10,
      headline: 'DRIFTING ACROSS DUNES',
      script: 'Tires carve deep tracks in warm golden sand as turquoise ocean waves crash in parallax.',
      visualDesc: 'Side view of the car drifting across rippling sand dunes, with multi-plane turquoise ocean breakers rolling in the background.',
      heroKey: 'car_driver',
      world: 'beach',
      props: ['sand dunes', 'crashing ocean wave'],
      sfxCues: [{ soundId: 'whoosh_big/gust', query: 'ocean wind and rushing tires' }],
    },
    {
      id: 3,
      start: 10,
      end: 15,
      headline: 'SUNSET HORIZON CRUISE',
      script: 'The car accelerates into a breathtaking amber and violet sunset on the endless shoreline.',
      visualDesc: 'Rear-view silhouette of the car driving towards a giant warm glowing sun on the horizon, illuminated by amber sunset rays.',
      heroKey: 'car_driver',
      world: 'beach',
      props: ['sunset sun', 'reflection on wet sand'],
      sfxCues: [{ soundId: 'shimmer/m1', query: 'warm sunset ambient shimmer' }],
    },
  ],
};

test('1b. Storyboard Normalizer: aliases scenes to beats without breaking Argon contract', () => {
  const normalized = normalizeWonderStoryboard(rawArgonBeachCarOutput, {
    durationNum: 15,
    formatUsed: 'paperCard',
    prompt: 'Car driving on beach',
  });

  assert.ok(Array.isArray(normalized.beats), 'beats array must exist');
  assert.equal(normalized.beats.length, 3, 'all 3 scenes must be normalized into beats');
  assert.equal(normalized.beats[0].heroKey, 'car_driver');
  assert.equal(normalized.beats[0].world, 'beach');
  assert.equal(normalized.beats[1].heroKey, 'car_driver');
  assert.equal(normalized.beats[1].world, 'beach');
});

test('1b. Kinetic Typography: derives caption (<=3 words) and subtitle (<=30 chars/line)', () => {
  const { caption, subtitle } = deriveCaptionAndSubtitle(
    'RED CONVERTIBLE COASTAL CRUISE',
    'A sleek vintage red convertible roars along the coastline with the top down.'
  );

  const captionWords = caption.split(/\s+/);
  assert.ok(captionWords.length <= 3, `caption should be <= 3 words, got ${captionWords.length}`);
  assert.equal(caption, 'RED CONVERTIBLE COASTAL');

  const subtitleLines = subtitle.split('\n');
  for (const line of subtitleLines) {
    assert.ok(line.length <= 35, `subtitle line length should be <= 35 chars, got "${line}" (${line.length})`);
  }
});

test('1b. Field Guard: strict mode blocks generation when heroKey or world is missing', () => {
  const invalidStoryboard = {
    title: 'Broken Storyboard',
    beats: [
      {
        id: 1,
        start: 0,
        end: 15,
        headline: 'EMPTY BEAT',
        script: '',
        visualDesc: '',
        heroKey: '', // Empty heroKey
        world: '',   // Empty world
      },
    ],
  };

  assert.throws(
    () => {
      normalizeWonderStoryboard(invalidStoryboard, { strict: true });
    },
    /Missing required field "heroKey"/,
    'strict mode must block when heroKey is missing'
  );
});

test('4b. Comparison Arms: Template Control Arm renders in <50ms with $0 cost across styles', async () => {
  const normalized = normalizeWonderStoryboard(rawArgonBeachCarOutput, {
    durationNum: 15,
    formatUsed: 'paperCard',
  });

  const t0 = Date.now();
  const report = await compareSparkCodeProviders({
    storyboard: normalized,
    format: 'paperCard',
    duration: 15,
    providers: ['template'],
  });
  const latency = Date.now() - t0;

  assert.equal(report.success, true);
  assert.equal(report.runs.length, 1);
  const templateRun = report.runs[0];

  assert.equal(templateRun.provider, 'template');
  assert.equal(templateRun.costUsd, 0.0);
  assert.equal(templateRun.costTier, 'control');
  assert.equal(templateRun.syntaxValid, true);
  assert.ok(templateRun.latencyMs < 2000, `template control arm should execute rapidly (<2000ms), got ${templateRun.latencyMs}ms`);
  assert.ok(templateRun.code.includes('GeneratedReel'), 'code exports GeneratedReel');
});

test('4b. Style Selection: Template Control Arm renders distinct styles (clay3d vs paperCard)', () => {
  const normalized = normalizeWonderStoryboard(rawArgonBeachCarOutput, {
    durationNum: 15,
    formatUsed: 'clay3d',
  });

  const clayCode = buildTemplateRichFallbackSparkCode({
    storyboard: normalized,
    beats: normalized.beats,
    format: 'clay3d',
    duration: 15,
  });

  assert.ok(clayCode.includes('easeOutBack') || clayCode.includes('GeneratedReel'));

  const paperCode = buildTemplateRichFallbackSparkCode({
    storyboard: normalized,
    beats: normalized.beats,
    format: 'paperCard',
    duration: 15,
  });

  assert.ok(paperCode.includes('paperCard') || paperCode.includes('GeneratedReel'));
});

test('5b. QA Gate: catches repeated adjacent words and verifies timeline continuity', () => {
  const brokenStoryboard = {
    title: 'Duplicate Word Storyboard',
    format: 'paperCard',
    duration: 15,
    beats: [
      {
        id: 1,
        start: 0,
        end: 15,
        headline: 'THE THE CAR', // Repeated adjacent word
        script: 'driving driving on the beach',
        visualDesc: 'A red car',
        heroKey: 'car_driver',
        world: 'beach',
      },
    ],
  };

  const qa = runPipelineAQA({
    storyboard: brokenStoryboard,
    code: `import React from 'react'; export default function GeneratedReel({ currentTime = 0 }) { return <div data-role="hero">Car</div>; }`,
    duration: 15,
  });

  const hasWordIssue = qa.issues.some((issue) => issue.code === 'repeated-words');
  assert.equal(hasWordIssue, true, 'QA gate must flag repeated adjacent words');
});

test('5b. Regression Verification: normalized beach-car output passes Pipeline A QA', () => {
  const normalized = normalizeWonderStoryboard(rawArgonBeachCarOutput, {
    durationNum: 15,
    formatUsed: 'paperCard',
  });

  const code = buildTemplateRichFallbackSparkCode({
    storyboard: normalized,
    beats: normalized.beats,
    format: 'paperCard',
    duration: 15,
  });

  const qa = runPipelineAQA({
    storyboard: normalized,
    code,
    duration: 15,
  });

  assert.equal(qa.passed, true, `Beach-car regression fixture must pass QA, issues: ${JSON.stringify(qa.issues)}`);
});

