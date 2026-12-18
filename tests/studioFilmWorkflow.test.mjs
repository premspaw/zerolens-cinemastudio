import test from 'node:test';
import assert from 'node:assert/strict';
import { continuityInputs, matchesRender, retrySource, usesSceneKeyframes } from '../src/features/Styles/filmWorkflow.js';

test('board and style guide the sheet while explicit identities retain priority', () => {
  const uploads = [{ referenceType: 'style', url: 'style' }, { referenceType: 'storyboard', url: 'board' }];
  const result = continuityInputs('cast', ['face'], uploads);
  assert.deepEqual(result.images, ['face', 'board', 'style']);
  assert.match(result.prompt, /Image 2.*storyboard/);
  assert.match(result.prompt, /Image 3.*palette/);
  const cast = ['a', 'b', 'c', 'd'];
  assert.deepEqual(continuityInputs('cast', cast, uploads), { prompt: 'cast', images: cast });
});

test('custom films skip scene stills with or without explicit agent mode', () => {
  for (const agent of [false, true]) {
    assert.equal(usesSceneKeyframes(null, agent), false);
    assert.equal(usesSceneKeyframes('collageBroll', agent), true);
    assert.equal(usesSceneKeyframes('productAd', agent), !agent);
  }
});

test('interrupted custom replan keeps explicit nulls across retries', () => {
  const current = { plan: { title: 'old' }, templateId: 'productAd', pendingProduction: { plan: null, templateId: null } };
  assert.deepEqual(retrySource(current, 'zack3d'), { plan: null, templateId: null });
  delete current.pendingProduction;
  assert.deepEqual(retrySource(current, null), { plan: current.plan, templateId: 'productAd' });
});

test('restored clips belong to one chat, model, resolution and render', () => {
  const clip = { storyId: 'a', url: 'saved', kind: 'Videos', videoEngine: 'magi-2', resolution: '720p', renderId: 'v2' };
  const eligible = patch => matchesRender({ ...clip, ...patch }, 'a', 'magi-2', '720p', 'v2');
  assert.ok(eligible({}));
  for (const patch of [{ finalCut: true }, { storyId: 'b' }, { videoEngine: 'omni' }, { resolution: '1080p' }, { renderId: 'v1' }, { url: '' }]) {
    assert.equal(eligible(patch), false);
  }
});
