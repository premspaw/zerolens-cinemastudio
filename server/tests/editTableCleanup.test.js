import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanupTargets, pendingCuts } from '../../src/features/ZeroEdits/views/edit-table/cleanupTargets.ts';
import { detectEditorialWordCuts } from '../routes/edits/subrouters/editTableVideoUseSkills.js';

test('cleanup targets only the requested speech problems', () => {
  assert.deepEqual(cleanupTargets('Remove uhs and ums'), ['filler']);
  assert.deepEqual(cleanupTargets('Cut out remaining pauses and filler words'), ['silence', 'filler']);
  assert.deepEqual(cleanupTargets('Remove silent pauses and filler words cleanly'), ['silence', 'filler']);
  for (const prompt of ['Do not cut pauses', 'Remove fillers from 1:20', 'Clean captions', 'Remove pauses and add titles']) {
    assert.equal(cleanupTargets(prompt), null);
  }
});

test('cleanup skips previously removed fillers and restores them on undo', () => {
  const cuts = detectEditorialWordCuts([
    {word:'Hello', start:0, end:0.4},
    {word:'uh', start:0.45, end:0.59},
    {word:'there', start:0.65, end:1},
  ], [], 1);
  assert.equal(cuts.length, 1);
  const [cut] = cuts;
  assert.equal(cut.type, 'filler');
  assert.ok(cut.start >= 0.4 && cut.start <= 0.45 && cut.end >= 0.59 && cut.end <= 0.65);
  const original = [{rawStart:0, rawEnd:1, enabled:true}];
  const edited = [
    {rawStart:0, rawEnd:cut.start, enabled:true},
    {rawStart:cut.start, rawEnd:cut.end, enabled:false},
    {rawStart:cut.end, rawEnd:1, enabled:true},
  ];
  assert.deepEqual(pendingCuts(cuts, edited), []);
  assert.deepEqual(pendingCuts(cuts, original), cuts);
  assert.deepEqual(pendingCuts(cuts, edited), []);
});
