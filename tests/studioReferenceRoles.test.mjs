import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAutoBrief, resolveReferenceRoles } from '../src/features/Styles/hooks/referenceRoles.js';

test('mixed references keep manual roles and match inferred roles by asset across reordering', () => {
  const assets = ['storyboard', 'auto', 'auto', 'product', 'auto'].map((referenceType, id) => ({ id, referenceType }));
  const inputs = assets.slice(0, 4).map(({ id }) => ({ referenceId: `r${id}`, sourceAssetIds: [String(id)] }));
  const result = resolveReferenceRoles(assets, inputs, [
    { referenceId: 'r0', kind: 'style' },
    { referenceId: 'r2', kind: 'location' },
    { referenceId: 'other', sourceAssetIds: ['1'], kind: 'character' },
    { referenceId: 'r3', kind: 'character' },
  ]);
  assert.deepEqual(result.map(a => a.referenceType), ['storyboard', 'character', 'location', 'product', 'auto']);
  assert.equal(assets[1].referenceType, 'auto');
});

test('a missing or unknown classification never locks a face or product', () => {
  const assets = [{ id: 'x', referenceType: 'auto' }];
  const input = [{ referenceId: 'rx', sourceAssetIds: ['x'] }];
  for (const outputs of [[], [{ referenceId: 'rx', kind: 'unknown' }]]) {
    assert.equal(resolveReferenceRoles(assets, input, outputs)[0].referenceType, 'style');
  }
});

test('prompt-free templates use the selected runtime and preserve panel order', () => {
  const summary = { templateId: 'microDrama', templateName: 'Micro Drama', resolvedDurationSec: 15 };
  assert.match(buildAutoBrief(summary, false), /15s Micro Drama.*selected template/);
  assert.doesNotMatch(buildAutoBrief(summary, true), /product hero|original subject|short film/);
  assert.match(buildAutoBrief({ ...summary, resolvedDurationSec: 30, contentKind: 'storyboard' }, true),
    /30s Micro Drama.*panels in order/);
  assert.match(buildAutoBrief({ resolvedDurationSec: 15 }, true), /15s short film.*attached subjects/);
});
