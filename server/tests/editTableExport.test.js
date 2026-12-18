import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { prepareGeneratedClips, resolveClipMayaInputs } from '../routes/edits/subrouters/editTableMayaBridge.js';

test('export shares a generated source across slices without forwarding provider URLs', async t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'editor-assets-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'maya_abcdef123456.mp4');
  writeFileSync(file, 'fixture');
  const clip = { enabled: true, aiVideoUrl: '/api/edit-table/asset/run/maya_abcdef123456.mp4', aiVideoSourceUrl: 'private' };
  const clips = await prepareGeneratedClips([clip, { ...clip, aiOffsetSec: 1.25 }], path.dirname(dir), path.basename(dir));
  assert.equal(clips[0].aiVideoSourceUrl, undefined);
  assert.equal(clips[1].aiOffsetSec, 1.25);
  const inputs = resolveClipMayaInputs(clips, dir);
  assert.deepEqual(inputs.extraInputs, [file]);
  assert.deepEqual([...inputs.clipInputIdx.values()], [1, 1]);
});

test('a missing replacement must never silently become the original video', () => {
  assert.throws(() => resolveClipMayaInputs([{ aiVideoUrl: 'maya_deadbeef.mp4' }], tmpdir()), /missing/);
  assert.throws(() => resolveClipMayaInputs([{ aiVideoUrl: 'unresolved.mp4' }], tmpdir()), /not cached/);
});
