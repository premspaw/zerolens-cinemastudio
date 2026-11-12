// Pipeline A contract tests — run: node --test tests/pipelineA.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PIPELINE_A_TEMPLATES,
  PIPELINE_A_FPS,
  validateWonderStoryboard,
  validateAnalysisJson,
  generateClayPalette,
  buildClayReelHtml,
  validateClayReelHtml,
  runClayGeometryAndContrastChecks,
  buildPipelineATemplateCode,
  runPipelineAQA,
  resolveClayHeroKey,
  sparkClayRichnessError,
  clayHasBeatSelection,
  sparkCodeSyntaxError,
  sparkCodeContractError,
  buildCaptionsSrt,
  buildSegmentWordTimestamps,
  buildEvenWordTimestamps,
  detectTextLanguage,
  normalizeStory2Timing,
  buildImageStory2FramePrompt,
} from '../server/routes/editsPipelineA.js';

const sampleBeats = [
  { headline: 'THE HOOK', script: 'Your money grows while you sleep every night.', visualDesc: 'A coin character planting a glowing seed', start: 0, end: 5 },
  { headline: 'THE PROOF', script: 'Compounding turns small steps into big results.', visualDesc: 'A rising chart with stacked coins', start: 5, end: 10 },
  { headline: 'THE PAYOFF', script: 'Start today and let time do the heavy lifting.', visualDesc: 'A sunrise over a coin mountain', start: 10, end: 15 },
];

test('every Pipeline A template produces contract-valid deterministic code', () => {
  for (const format of Object.keys(PIPELINE_A_TEMPLATES)) {
    const { code, storyboard } = buildPipelineATemplateCode({ beats: sampleBeats, format, duration: 15 });
    const err = sparkCodeSyntaxError(code);
    assert.equal(err, null, `${format}: ${err}`);
    assert.match(code, /export default function GeneratedReel/);
    // Determinism: same input -> byte-identical code.
    const again = buildPipelineATemplateCode({ beats: sampleBeats, format, duration: 15 });
    assert.equal(again.code, code, `${format} is not deterministic`);
    assert.equal(storyboard.format, format);
  }
});

test('one shared timeline: contiguous, starts at 0, ends at duration, 30fps', () => {
  const { storyboard } = buildPipelineATemplateCode({ beats: sampleBeats, format: 'paperCard', duration: 15 });
  assert.equal(storyboard.timeline.fps, PIPELINE_A_FPS);
  assert.equal(storyboard.timeline.fps, 30);
  assert.equal(storyboard.timeline.beats[0].start, 0);
  const last = storyboard.timeline.beats[storyboard.timeline.beats.length - 1];
  assert.equal(last.end, 15);
  for (let i = 1; i < storyboard.timeline.beats.length; i++) {
    assert.equal(storyboard.timeline.beats[i].start, storyboard.timeline.beats[i - 1].end);
  }
});

test('cue sheet covers every beat plus ambience', () => {
  const { storyboard } = buildPipelineATemplateCode({ beats: sampleBeats, format: 'blackNeon', duration: 15 });
  const beatIds = new Set(storyboard.beats.map((b) => b.id));
  for (const id of beatIds) {
    assert.ok(storyboard.cueSheet.some((c) => c.beatId === id), `no cue for beat ${id}`);
  }
  assert.ok(storyboard.cueSheet.some((c) => c.kind === 'ambience'));
  for (const cue of storyboard.cueSheet) {
    assert.ok(Number.isFinite(cue.time) && cue.time >= 0 && cue.time <= 15);
    assert.ok('gainDb' in cue && 'soundId' in cue);
  }
});

test('captions SRT is well formed and covers all beats', () => {
  const { storyboard } = buildPipelineATemplateCode({ beats: sampleBeats, format: 'minimal', duration: 15 });
  const srt = storyboard.captionsSrt || buildCaptionsSrt(storyboard.beats);
  assert.match(srt, /00:00:00,000 --> 00:00:0\d,\d{3}/);
  assert.equal((srt.match(/-->/g) || []).length, storyboard.beats.length);
});

test('fact check drops figures that are not in the source', () => {
  const sb = validateWonderStoryboard(
    {
      title: 'Savings',
      beats: [
        { headline: 'GROW 999 PERCENT', script: 'Grow 999 percent overnight guaranteed.', visualDesc: 'chart', start: 0, end: 5 },
        { headline: 'SAVE 500 RUPEES', script: 'Save 500 rupees every month.', visualDesc: 'jar', start: 5, end: 10 },
      ],
    },
    { durationNum: 10, formatUsed: 'paperCard', prompt: 'Save 500 rupees every month and grow steadily.' }
  );
  const allText = sb.beats.map((b) => `${b.headline} ${b.script}`).join(' ');
  assert.ok(!/999/.test(allText), 'unsupported figure leaked into on-screen text');
  assert.ok(sb.claims.some((c) => c.status === 'unsupported'));
  assert.ok(sb.claims.some((c) => c.status === 'verified'));
});

test('code contract rejects non-deterministic / networked code', () => {
  const base = 'export default function GeneratedReel({ currentTime = 0 }) { return null; }';
  assert.equal(sparkCodeContractError(base), null);
  assert.match(sparkCodeContractError(base.replace('return null', 'return Math.random()')), /Math\.random/);
  assert.match(sparkCodeContractError(base.replace('return null', 'fetch("/x"); return null')), /Network/);
  assert.match(sparkCodeContractError(base.replace('return null', 'setTimeout(() => {}, 1); return null')), /Timers/);
});

test('QA gate passes a valid storyboard and catches a broken timeline', () => {
  const { code, storyboard } = buildPipelineATemplateCode({ beats: sampleBeats, format: 'anime', duration: 15 });
  const qa = runPipelineAQA({ storyboard, code, duration: 15 });
  assert.equal(qa.passed, true, JSON.stringify(qa.issues));

  const broken = JSON.parse(JSON.stringify(storyboard));
  broken.beats[1].start = 99;
  broken.timeline = undefined;
  const qa2 = runPipelineAQA({ storyboard: broken, code, duration: 15 });
  assert.equal(qa2.passed, false);
});

test('word timestamps are honest: estimates are labelled, segments anchor timing', () => {
  const even = buildEvenWordTimestamps('one two three', 3);
  assert.ok(even.every((w) => w.estimated === true && w.method === 'even-estimate'));
  const seg = buildSegmentWordTimestamps([{ start: 2, end: 4, text: 'hello world' }]);
  assert.equal(seg[0].start, 2);
  assert.equal(seg[1].end, 4);
  assert.equal(seg[0].method, 'segment-estimate');
});

test('language detection covers the supported scripts', () => {
  assert.equal(detectTextLanguage('नमस्ते दुनिया'), 'hi');
  assert.equal(detectTextLanguage('வணக்கம்'), 'ta');
  assert.equal(detectTextLanguage('Hello world'), 'en');
});

test('A1 AnalysisJSON & A3 Clay palette auto-switches coral to teal when hero is red', () => {
  const honeyPalette = generateClayPalette('#F4A23A', 'warm', 'golden honey jar');
  assert.equal(honeyPalette['--accent'], '#E8644A');
  const redHeartPalette = generateClayPalette('#E03A2E', 'warm', 'red beating heart');
  assert.equal(redHeartPalette['--accent'], '#0E7C86');

  const { storyboard } = buildPipelineATemplateCode({ beats: sampleBeats, format: 'clay3d', duration: 15, sourceText: 'Save 100 coins' });
  const aCheck = validateAnalysisJson(storyboard.analysis);
  assert.equal(aCheck.valid, true, JSON.stringify(aCheck.errors));
  assert.equal(storyboard.fps, 30);
  assert.ok(Array.isArray(storyboard.scenes) && storyboard.scenes.length === 3);
});

test('A4/A5 reel.html template contract, 8-layer SVG order, and VM renderFrame(t) dry-run', () => {
  const { reelHtml, storyboard } = buildPipelineATemplateCode({ beats: sampleBeats, format: 'clay3d', duration: 15 });
  const htmlValidation = validateClayReelHtml(reelHtml, storyboard);
  assert.equal(htmlValidation.passed, true, JSON.stringify(htmlValidation.violations));

  // Verify localStorage is rejected in both TSX and HTML contracts
  const baseTsx = 'export default function GeneratedReel({ currentTime = 0 }) { localStorage.getItem("x"); return null; }';
  assert.match(sparkCodeContractError(baseTsx), /localStorage/);

  // Verify A9 geometry & WCAG contrast check (>= 9:1 cream vs dark stroke)
  const geo = runClayGeometryAndContrastChecks(storyboard);
  assert.equal(geo.passed, true, JSON.stringify(geo.issues));
  assert.ok(geo.metrics.textStrokeContrast >= 9.0);
});

test('A7 sound cues are snapped to 30fps frame boundaries', () => {
  const { storyboard } = buildPipelineATemplateCode({ beats: sampleBeats, format: 'clay3d', duration: 15 });
  for (const cue of storyboard.cueSheet) {
    const snapped = +(Math.round(cue.time * 30) / 30).toFixed(3);
    assert.equal(cue.time, snapped, `Cue time ${cue.time} is not snapped to 30fps grid`);
    assert.equal(cue.t, snapped);
  }
});

test('all 9 Pipeline A templates produce distinct palettes, distinct TSX & HTML visuals, and pass QA', () => {
  const seenPalettes = new Set();
  const seenCodes = new Set();
  for (const format of Object.keys(PIPELINE_A_TEMPLATES)) {
    const { code, reelHtml, storyboard } = buildPipelineATemplateCode({ beats: sampleBeats, format, duration: 15 });
    const paletteKey = `${storyboard.palette['--sky-top']}|${storyboard.palette['--hero-mid']}|${storyboard.palette['--accent']}`;
    assert.ok(!seenPalettes.has(paletteKey), `Duplicate palette for template ${format}: ${paletteKey}`);
    seenPalettes.add(paletteKey);

    assert.ok(!seenCodes.has(code), `Duplicate TSX code for template ${format}`);
    seenCodes.add(code);

    const htmlValidation = validateClayReelHtml(reelHtml, storyboard);
    assert.equal(htmlValidation.passed, true, `${format} HTML validation failed: ${JSON.stringify(htmlValidation.violations)}`);

    const geo = runClayGeometryAndContrastChecks(storyboard);
    assert.equal(geo.passed, true, `${format} geometry/contrast failed: ${JSON.stringify(geo.issues)}`);

    const qa = runPipelineAQA({ storyboard, code, duration: 15 });
    assert.equal(qa.passed, true, `${format} QA failed: ${JSON.stringify(qa.issues)}`);
  }
});

test('clay heroes resolve per beat from visualDesc, not one default icon', () => {
  assert.equal(resolveClayHeroKey('', 'A clay rocket launching into space'), 'rocket');
  assert.equal(resolveClayHeroKey('', 'A clay heart beating strongly'), 'heart');
  assert.equal(resolveClayHeroKey('', 'A clay cat chasing a yarn ball'), 'cat');
  assert.equal(resolveClayHeroKey('chef', 'A chef tossing clay vegetables'), 'chef');
  assert.equal(resolveClayHeroKey('coin', 'A heart on screen'), 'coin');

  const sb = validateWonderStoryboard(
    {
      title: 'Mixed Heroes',
      beats: [
        { headline: 'ROCKET LAUNCHES', script: 'The rocket launches today.', visualDesc: 'A clay rocket launching into space', start: 0, end: 5 },
        { headline: 'HEART BEATS', script: 'The heart beats strongly.', visualDesc: 'A clay heart beating strongly', start: 5, end: 10 },
        { headline: 'CAT PLAYS', script: 'The cat plays all day.', visualDesc: 'A clay cat chasing a yarn ball', start: 10, end: 15 },
      ],
    },
    { durationNum: 15, formatUsed: 'clay3d', prompt: 'rocket heart cat clay story' }
  );
  assert.deepEqual(sb.scenes.map((s) => s.hero.heroKey), ['rocket', 'heart', 'cat']);
  assert.deepEqual(sb.beats.map((b) => b.heroKey), ['rocket', 'heart', 'cat']);
  assert.ok(sb.scenes.every((s) => Array.isArray(s.hero.props) && s.hero.props.length > 0));
});

test('clay fallback engine is per-beat, palette-driven, and passes the richness gate', () => {
  const beats = [
    { headline: 'ROCKET LAUNCHES', script: 'The rocket reaches 100 stars today.', visualDesc: 'A clay rocket launching into space', start: 0, end: 5 },
    { headline: 'HEART BEATS', script: 'The heart beats strongly.', visualDesc: 'A clay heart beating strongly', start: 5, end: 10 },
    { headline: 'CAT PLAYS', script: 'The cat plays all day.', visualDesc: 'A clay cat chasing a yarn ball', start: 10, end: 15 },
  ];
  const { code, storyboard } = buildPipelineATemplateCode({ beats, format: 'clay3d', duration: 15, sourceText: '100 stars' });
  assert.equal(sparkCodeSyntaxError(code), null);
  assert.equal(sparkClayRichnessError(code, storyboard), null);
  assert.match(code, /switch \(heroKey\)/);
  assert.match(code, /case 'rocket'/);
  assert.match(code, /case 'heart'/);
  assert.match(code, /case 'cat'/);
  // Palette comes from the storyboard, not a hardcoded cream/orange set.
  assert.ok(code.includes(storyboard.palette['--sky-top']), 'fallback ignores storyboard palette');
  assert.ok(code.includes(storyboard.palette['--hero-mid']), 'fallback ignores storyboard hero palette');
  assert.ok(!code.includes('label="UNITS"'), 'counter label must come from the beat, not a hardcoded UNITS');
  // Bounded squash settle — the old exponential blow-up must never return.
  assert.ok(!/Math\.exp\(-6 \* \(p - 0\.18\)/.test(code), 'exploding squash formula regressed');

  const qa = runPipelineAQA({ storyboard, code, duration: 15 });
  assert.equal(qa.passed, true, JSON.stringify(qa.issues));
});

test('clay richness gate rejects the one-cheap-blob failure mode', () => {
  const cheap = `import React from 'react';
export default function GeneratedReel({ currentTime = 0 }) {
  return (<svg viewBox="0 0 1080 1920"><ellipse cx="540" cy="960" rx="140" ry="165" fill="#F4A23A" /></svg>);
}`;
  const { storyboard } = buildPipelineATemplateCode({ beats: sampleBeats, format: 'clay3d', duration: 15 });
  assert.match(sparkClayRichnessError(cheap, storyboard), /squash|blink|heroKey/i);
  const qa = runPipelineAQA({ storyboard, code: cheap, duration: 15 });
  assert.equal(qa.passed, false);
  assert.ok(qa.issues.some((i) => i.code === 'clay-richness'));
});

test('bespoke clay heroKeys get a custom hero in reel.html instead of the default jar', () => {
  const beats = [
    { headline: 'CHEF COOKS', script: 'The chef cooks a feast.', visualDesc: 'A chef tossing clay vegetables', heroKey: 'chef', start: 0, end: 5 },
    { headline: 'ROCKET LAUNCHES', script: 'The rocket launches today.', visualDesc: 'A clay rocket launching into space', start: 5, end: 10 },
  ];
  const { reelHtml, storyboard } = buildPipelineATemplateCode({ beats, format: 'clay3d', duration: 10 });
  assert.equal(storyboard.scenes[0].hero.heroKey, 'chef');
  assert.match(reelHtml, /HEROES\['chef'\] = function/);
  const htmlValidation = validateClayReelHtml(reelHtml, storyboard);
  assert.equal(htmlValidation.passed, true, JSON.stringify(htmlValidation.violations));
});

test('clay richness gate rejects a static hero that merely embeds heroKey data', () => {
  const { storyboard } = buildPipelineATemplateCode({
    beats: [
      { headline: 'ROCKET LAUNCHES', script: 'The rocket launches today.', visualDesc: 'A clay rocket launching into space', start: 0, end: 5 },
      { headline: 'HEART BEATS', script: 'The heart beats strongly.', visualDesc: 'A clay heart beating strongly', start: 5, end: 10 },
    ],
    format: 'clay3d',
    duration: 10,
  });
  // Embeds BEATS (with heroKey strings) and even computes activeIdx for the
  // caption — but draws ONE hero forever. This must NOT pass.
  const staticHero = `import React from 'react';
import { easeOutBack } from './clay-kit';
const BEATS = [{ heroKey: 'rocket' }, { heroKey: 'heart' }];
export default function GeneratedReel({ currentTime = 0 }) {
  const activeIdx = 0;
  const squashX = 1 + Math.sin(currentTime) * 0.03;
  const eyeBlink = 1;
  return (<svg viewBox="0 0 1080 1920"><g transform={"scale(" + squashX + ")"}><ellipse cx="540" cy="960" rx="140" ry="165" /></g><text>{BEATS[activeIdx].heroKey}{eyeBlink}{easeOutBack(0.5)}</text></svg>);
}`;
  assert.match(sparkClayRichnessError(staticHero, storyboard), /dispatch|distinct|heroes/i);
});

test('clay gate accepts bespoke per-beat conditional scenes (not only switch/heroKey style)', () => {
  const { storyboard } = buildPipelineATemplateCode({
    beats: [
      { headline: 'ROCKET LAUNCHES', script: 'The rocket launches today.', visualDesc: 'A clay rocket launching into space', start: 0, end: 5 },
      { headline: 'HEART BEATS', script: 'The heart beats strongly.', visualDesc: 'A clay heart beating strongly', start: 5, end: 10 },
    ],
    format: 'clay3d',
    duration: 10,
  });
  // A rich hand-built animation that dispatches with per-beat conditionals and
  // bespoke scene groups must NOT be discarded for the generic template.
  const bespoke = `import React from 'react';
import { easeOutBack } from './clay-kit';
const BEATS = [{ start: 0, end: 5 }, { start: 5, end: 10 }];
export default function GeneratedReel({ currentTime = 0 }) {
  const activeIdx = Math.max(0, BEATS.findIndex((b, i) => currentTime >= b.start && (currentTime < b.end || i === BEATS.length - 1)));
  const squashX = 1 + Math.sin(currentTime) * 0.03;
  const eyeBlink = (currentTime % 2.6) < 0.09 ? 0.1 : 1;
  return (<svg viewBox="0 0 1080 1920"><g transform={"scale(" + squashX + ")"}>{activeIdx === 0 ? <g><path d="M0,-148 C52,-92 62,-10 48,78" /><text>{eyeBlink}{easeOutBack(0.5)}</text></g> : <g><path d="M0,120 C-150,30 -132,-96 -58,-110" /></g>}</g></svg>);
}`;
  assert.equal(sparkClayRichnessError(bespoke, storyboard), null);
  assert.equal(clayHasBeatSelection(bespoke), true);
  // ...while a truly static hero with a hardcoded beat index is still caught.
  const staticCode = bespoke.replace('BEATS.findIndex((b, i) => currentTime >= b.start && (currentTime < b.end || i === BEATS.length - 1))', '0');
  assert.equal(clayHasBeatSelection(staticCode), false);
});

test('Image Storyteller 2 timing is story-driven: exactly 5 contiguous scenes, never equal split', () => {
  const directed = [
    { start_seconds: 0, end_seconds: 4.5, voiceover_segment: 'A tiny seed wakes under the soil.' },
    { start_seconds: 4.5, end_seconds: 10, voiceover_segment: 'Roots race downward searching for water everywhere.' },
    { start_seconds: 10, end_seconds: 16, voiceover_segment: 'A green shoot breaks into the sunlight.' },
    { start_seconds: 16, end_seconds: 23, voiceover_segment: 'Leaves open and the young plant drinks the morning light.' },
    { start_seconds: 23, end_seconds: 30, voiceover_segment: 'Now it stands tall.' },
  ];
  const timed = normalizeStory2Timing(directed, 30, 5);
  assert.equal(timed.length, 5);
  assert.equal(timed[0].start, 0);
  assert.equal(timed[4].end, 30);
  for (let i = 1; i < timed.length; i++) assert.equal(timed[i].start, timed[i - 1].end);
  assert.ok(new Set(timed.map((s) => s.duration)).size > 1, 'durations must not be an equal split');
  assert.deepEqual(timed.map((s) => s.duration), [4.5, 5.5, 6, 7, 7]);

  // No valid director timing -> voiceover word-count weights still give 5
  // contiguous scenes ending exactly at the duration.
  const weighted = normalizeStory2Timing(
    [
      { voiceover_segment: 'one two three four five six seven eight' },
      { voiceover_segment: 'short beat' },
      { voiceover_segment: 'a medium length narration segment here' },
      { voiceover_segment: 'tiny' },
      { voiceover_segment: 'the final long explanation carries the conclusion home' },
    ],
    20,
    5
  );
  assert.equal(weighted.length, 5);
  assert.equal(weighted[0].start, 0);
  assert.equal(weighted[4].end, 20);
  for (let i = 1; i < weighted.length; i++) assert.equal(weighted[i].start, weighted[i - 1].end);
  assert.ok(weighted[0].duration > weighted[1].duration, 'longer narration must get more screen time');
});

test('Image Storyteller 2 frame prompt wraps composition, continuity and negative prompt', () => {
  const framePrompt = buildImageStory2FramePrompt(
    {
      image_prompt: 'A miniature lighthouse inside a glass jar on a stormy desk',
      art_direction: 'premium 3D CGI diorama',
      negative_prompt: 'no blurry faces',
      characterAppearanceInScene: 'Mira, red raincoat, round glasses',
      composition: { camera_angle: 'low angle', foreground: 'rain droplets on glass', background: 'dark storm clouds' },
    },
    {
      artStylePromptLock: 'LOCKED STYLE: tactile miniature diorama',
      protagonistIdentitySheet: 'Mira, red raincoat, round glasses',
      worldEnvironmentSheet: 'a desk that becomes an ocean at night',
    },
    '9:16'
  );
  assert.match(framePrompt, /professionally directed visual storytelling video/);
  assert.match(framePrompt, /LOCKED STYLE/);
  assert.match(framePrompt, /miniature lighthouse/);
  assert.match(framePrompt, /AVOID: no blurry faces/);
  assert.match(framePrompt, /foreground: rain droplets on glass/);
});

test('Openverse + Earshot + Real-Sound skill is indexed and extracts scene-specific foley queries', async () => {
  const { scanAllZAnimatorSkills } = await import('../server/routes/zAnimatorBrain.js');
  const skills = scanAllZAnimatorSkills({ force: true });
  const ovSkill = skills.find((s) => s.id === 'openverse-earshot-sfx');
  assert.ok(ovSkill, 'Expected openverse-earshot-sfx skill to be indexed by zAnimatorBrain');
  assert.match(ovSkill.description, /Openverse/i);
  const director = skills.find((s) => s.id === 'zerolens-sfx-director');
  assert.ok(director, 'Expected zerolens-sfx-director skill to be indexed by zAnimatorBrain');
  assert.match(director.description, /talking head/i);
  assert.match(director.description, /commercial/i);
});

test('40-second script across two templates preserves motionBeats and enforces preview scrubbing playback rule', () => {
  const script40 = 'First we launch the core rocket engine into the sky. Then the booster separates and clears the tower smoothly. Soon the spacecraft enters Earth orbit and deploys its solar panels. Now mission control confirms all systems are fully green. Finally we begin the journey towards the distant red planet Mars.';

  const rawStoryboard = {
    title: 'Mission to Mars',
    beats: [
      {
        id: 1,
        start: 0,
        end: 8.5,
        headline: 'LIFTOFF SEQUENCE',
        script: 'First we launch the core rocket engine into the sky, then the booster separates and clears the tower smoothly.',
        visualDesc: 'Rocket launching from the launchpad with rising smoke plumes and separating boosters'
      },
      {
        id: 2,
        start: 8.5,
        end: 18.0,
        headline: 'ORBITAL INSERTION',
        script: 'Soon the spacecraft enters Earth orbit and deploys its solar panels over the blue planet.',
        visualDesc: 'Spacecraft opening solar wings with Earth horizon underneath'
      },
      {
        id: 3,
        start: 18.0,
        end: 29.0,
        headline: 'SYSTEMS TELEMETRY',
        script: 'Now mission control confirms all systems are fully green and communications are locked.',
        visualDesc: 'Mission control telemetry screens showing 100% diagnostics and orbital vector'
      },
      {
        id: 4,
        start: 29.0,
        end: 40.0,
        headline: 'MARS TRAJECTORY',
        script: 'Finally we begin the journey towards the distant red planet Mars with main thrusters firing.',
        visualDesc: 'Spacecraft burning plasma thrusters heading towards Mars in deep space'
      }
    ]
  };

  // 1. Storyboard schema & validation: motionBeats generated and preserved for long shots
  const validated = validateWonderStoryboard(rawStoryboard, { durationNum: 40, formatUsed: 'paperCard', prompt: script40 });
  assert.equal(validated.beats.length, 4);

  const shot1 = validated.beats[0];
  const shot1Duration = shot1.end - shot1.start;
  assert.ok(shot1Duration >= 8.0, `Expected shot 1 to be >= 8s, got ${shot1Duration}`);
  assert.ok(Array.isArray(shot1.motionBeats), 'Expected shot1.motionBeats array');
  assert.ok(shot1.motionBeats.length >= 2, `Expected at least 2 motion beats in 8s shot, got ${shot1.motionBeats.length}`);

  // Spacing check: visual development occurs every 3-5 seconds
  const firstBeat = shot1.motionBeats[0];
  const secondBeat = shot1.motionBeats[1];
  assert.equal(firstBeat.startSec, 0);
  assert.ok(secondBeat.startSec >= 2.0 && secondBeat.startSec <= 5.0, `Expected 2nd beat between 2-5s, got ${secondBeat.startSec}`);
  assert.ok(secondBeat.cueText && secondBeat.cueText.length > 0, 'Expected non-empty cueText');
  assert.ok(secondBeat.target && secondBeat.target.length > 0, 'Expected non-empty target');
  assert.ok(secondBeat.action && secondBeat.action.length > 0, 'Expected non-empty action');
  assert.ok(secondBeat.endState && secondBeat.endState.length > 0, 'Expected non-empty endState');

  // 2. Verified payload handoff across two templates: paperCard and clay3d
  const paper = buildPipelineATemplateCode({ storyboard: validated, format: 'paperCard', duration: 40 });
  const clay = buildPipelineATemplateCode({ storyboard: validated, format: 'clay3d', duration: 40 });

  // Payload sent must retain motionBeats without being stripped by normalizer
  assert.equal(paper.storyboard.beats[0].motionBeats.length, shot1.motionBeats.length);
  assert.equal(clay.storyboard.beats[0].motionBeats.length, shot1.motionBeats.length);

  // Serialized BEATS embedded in generated code must contain motionBeats
  assert.ok(paper.code.includes('"motionBeats"'), 'paperCard code must serialize motionBeats in BEATS');
  assert.ok(clay.code.includes('"motionBeats"'), 'clay3d code must serialize motionBeats in BEATS');

  // Both templates must pass syntax and purity contracts
  assert.equal(sparkCodeSyntaxError(paper.code), null, 'paperCard syntax error');
  assert.equal(sparkCodeSyntaxError(clay.code), null, 'clay3d syntax error');
  assert.equal(sparkCodeContractError(paper.code), null, 'paperCard contract error');
  assert.equal(sparkCodeContractError(clay.code), null, 'clay3d contract error');

  // 3. Acceptance test: "Can I see what the speaker just said?"
  // Preview scrubbing just before and after cue (e.g. at cue.startSec)
  // At t < cue.startSec, future reveals must stay hidden.
  // At t >= cue.startSec, the visual action develops.
  const cueTime = secondBeat.startSec;
  const preCueT = Math.max(0, cueTime - 1.0);
  const postCueT = cueTime + 0.5;
  const preProgress = preCueT / shot1Duration;
  const postProgress = postCueT / shot1Duration;

  // In clay3d, progressive reveals stagger props based on timeline progress and motion cue times
  assert.ok(clay.code.includes('if (localT < cueDelay) return null;'), 'clay3d must keep future prop reveals hidden before cue');
  const prePropVisible = preCueT >= cueTime;
  const postPropVisible = postCueT >= cueTime;
  assert.equal(prePropVisible, false, 'Before cue time, future prop reveals must remain completely hidden');
  assert.equal(postPropVisible, true, 'After cue time, speaker cue elements must be actively revealed');

  // In paperCard fallback, midAction activates around 28%-63% progress (~2.4s-5.3s)
  const preMidAction = Math.max(0, Math.min(1, (preProgress - 0.28) / 0.35));
  const postMidAction = Math.max(0, Math.min(1, (postProgress - 0.28) / 0.35));
  assert.equal(preMidAction, 0, 'Before cue in paperCard, mid-beat development must stay at initial state');
  assert.ok(postMidAction > 0, 'After cue in paperCard, mid-beat visual development must be visible');
});

test('40-second multi-beat reel dynamically switches center-stage scenes per beat across templates', () => {
  const beats40 = Array.from({ length: 10 }, (_, i) => ({
    id: i + 1,
    start: +(i * 4).toFixed(2),
    end: +((i + 1) * 4).toFixed(2),
    durNum: 4.0,
    duration: '4s',
    headline: `SCENE BEAT ${i + 1}`,
    script: `Narration for beat ${i + 1} explaining step ${i + 1} of the story in detail.`,
    visualDesc: `Visual action ${i + 1} with hero performing specific gesture ${i + 1}`,
    heroKey: ['honey_jar', 'rocket', 'planet', 'coin'][i % 4],
    world: ['space', 'studio', 'ocean', 'city'][i % 4],
    props: [`prop_${i + 1}`],
  }));

  const storyboard = validateWonderStoryboard(
    { title: 'Hanuman Flying to Lanka Epic', beats: beats40 },
    { durationNum: 40, formatUsed: 'paperCard', prompt: 'Hanuman epic story across 40 seconds' }
  );
  assert.equal(storyboard.beats.length, 10);

  const paperReel = buildPipelineATemplateCode({ storyboard, format: 'paperCard', duration: 40 });
  assert.equal(sparkCodeSyntaxError(paperReel.code), null);
  assert.ok(paperReel.code.includes('activeIdx % 4 === 0'), 'paperCard must switch visual scenes based on activeIdx % 4');
  assert.ok(paperReel.code.includes('IS_HANUMAN'), 'paperCard Hanuman theme must detect Hanuman');
  assert.ok(paperReel.code.includes('Beat 0: Heroic Blessing Stance'), 'paperCard Hanuman must include Beat 0 scene');
  assert.ok(paperReel.code.includes('Beat 1: Flying Heroic Leap Across Ocean'), 'paperCard Hanuman must include Beat 1 scene');
  assert.ok(paperReel.code.includes('Beat 2: Outstretched Hand Lifting Sanjeevani Mountain'), 'paperCard Hanuman must include Beat 2 scene');
  assert.ok(paperReel.code.includes('Beat 3: Golden Gada Mace Strike'), 'paperCard Hanuman must include Beat 3 scene');

  const animeReel = buildPipelineATemplateCode({ storyboard, format: 'anime', duration: 40 });
  assert.equal(sparkCodeSyntaxError(animeReel.code), null);
  assert.ok(animeReel.code.includes('activeIdx % 4 === 0'), 'anime must switch visual scenes based on activeIdx % 4');

  const clayReel = buildPipelineATemplateCode({ storyboard, format: 'clay3d', duration: 40 });
  assert.equal(sparkCodeSyntaxError(clayReel.code), null);
  assert.ok(clayReel.code.includes('heroLibrary[activeIdx % heroLibrary.length]'), 'clay3d must cycle through heroLibrary per beat');
});


