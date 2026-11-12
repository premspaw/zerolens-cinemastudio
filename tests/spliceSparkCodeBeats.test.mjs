import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPipelineATemplateCode, sparkCodeSyntaxError } from '../server/routes/editsPipelineA.js';
import { spliceSparkCodeBeats } from '../server/routes/edits/spark/spliceBeats.js';

test('spliceSparkCodeBeats updates only the target scene while preserving the hook and other scenes', () => {
  const sampleBeats = [
    { id: 1, headline: 'HOOK', script: 'Hook script: save more money', visualDesc: 'Coin planting', start: 0, end: 5 },
    { id: 2, headline: 'PROOF', script: 'Proof script: compounding works', visualDesc: 'Graph rising', start: 5, end: 10 },
    { id: 3, headline: 'CTA', script: 'CTA script: start today', visualDesc: 'Sunrise', start: 10, end: 15 },
  ];

  const { code } = buildPipelineATemplateCode({ beats: sampleBeats, format: 'paperCard', duration: 15 });
  assert.equal(sparkCodeSyntaxError(code), null);
  assert.ok(code.includes('Hook script: save more money'));
  assert.ok(code.includes('Proof script: compounding works'));

  // Now simulate recreating Scene 2 (index 1) with custom seconds (5s to 12s) and new headline
  const recreatedBeat = {
    id: 2,
    headline: 'EXPLOSIVE PROOF',
    script: 'Proof script recreated: compound interest multiplies fast!',
    visualDesc: 'Rocket launching with money trail',
    start: 5,
    end: 12,
    durNum: 7,
    duration: '7.0s',
  };

  const nextBeats = [
    sampleBeats[0],
    recreatedBeat,
    { ...sampleBeats[2], start: 12, end: 17, durNum: 5, duration: '5.0s' },
  ];

  const spliced = spliceSparkCodeBeats(code, nextBeats);
  assert.equal(sparkCodeSyntaxError(spliced), null);

  // Hook must be completely untouched
  assert.ok(spliced.includes('Hook script: save more money'));
  assert.ok(spliced.includes('Coin planting'));

  // Scene 2 must have updated script, headline, and seconds
  assert.ok(spliced.includes('EXPLOSIVE PROOF'));
  assert.ok(spliced.includes('compound interest multiplies fast!'));
  assert.ok(spliced.includes('Rocket launching with money trail'));

  // Old scene 2 script should NOT be in BEATS
  assert.ok(!spliced.includes('compounding works'));
});

test('Recreating Scene 3 (Beat 3) leaves Beat 1 Hook and Beat 2 100% untouched', () => {
  const threeBeatReel = [
    { id: 1, headline: 'HOOK 1', script: 'Stop doing this mistake right now', visualDesc: 'Stop sign shaking', start: 0, end: 3.5, durNum: 3.5 },
    { id: 2, headline: 'STEP 2', script: 'Here is what works instead', visualDesc: 'Arrow pointing up', start: 3.5, end: 7.0, durNum: 3.5 },
    { id: 3, headline: 'FINAL 3', script: 'Subscribe for daily tactics', visualDesc: 'Bell ringing', start: 7.0, end: 10.0, durNum: 3.0 },
  ];

  const { code } = buildPipelineATemplateCode({ beats: threeBeatReel, format: 'clay3d', duration: 10 });
  assert.equal(sparkCodeSyntaxError(code), null);

  // Recreate Scene 3 (index 2)
  const refreshedBeat3 = {
    id: 3,
    headline: 'EXPLOSIVE ACTION',
    script: 'Click the link in bio right now to join!',
    visualDesc: 'Rocket explosion with confetti',
    start: 7.0,
    end: 10.0,
    durNum: 3.0,
    duration: '3.0s',
  };

  const nextBeats = threeBeatReel.map((b, i) => (i === 2 ? { ...b, ...refreshedBeat3 } : { ...b }));

  assert.equal(nextBeats.length, 3);
  assert.equal(nextBeats[0].headline, 'HOOK 1');
  assert.equal(nextBeats[1].headline, 'STEP 2');
  assert.equal(nextBeats[2].headline, 'EXPLOSIVE ACTION');

  const spliced = spliceSparkCodeBeats(code, nextBeats);
  assert.equal(sparkCodeSyntaxError(spliced), null);

  // Hook 1 and Step 2 preserved
  assert.ok(spliced.includes('Stop doing this mistake right now'));
  assert.ok(spliced.includes('Here is what works instead'));
  // Scene 3 updated
  assert.ok(spliced.includes('Click the link in bio right now to join!'));
  assert.ok(spliced.includes('EXPLOSIVE ACTION'));
});

