import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ffmpeg from 'ffmpeg-static';
import { scanMotionFrames, restoreSourceAudioLossless, probeVideoFile } from '../services/motionTransferWorker.js';
import { getKeyframeTimestampsForDuration } from '../config/motionTransferModels.js';

test('Frame scan, analysis proxy and final audio preserve the video timeline', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'motion-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = name => join(dir, name);
  const run = (...args) => execFileSync(ffmpeg, ['-v', 'error', ...args]);
  const clip = file('source.mov');
  const proxy = file('proxy.mp4');
  run('-f','lavfi','-i','testsrc2=size=160x240:rate=30:duration=4',
    '-f','lavfi','-i','sine=frequency=440:duration=2','-c:v','libx264','-c:a','pcm_s16le',clip);
  const scan = await scanMotionFrames(clip, proxy, true);
  assert.equal(scan.frameCount, 120);
  assert.equal(scan.peaks.length, 4);
  assert.ok(Number.isFinite(scan.peakDb));
  assert.equal((await probeVideoFile(proxy)).hasAudio, true);
  assert.equal((await scanMotionFrames(proxy, null, true)).frameCount, 120);
  const result = file('result.mp4');
  await restoreSourceAudioLossless(proxy, clip, result, true, 4);
  const meta = await probeVideoFile(result);
  assert.equal(meta.duration, 4);
  assert.equal(meta.hasAudio, true);
  const silent = file('silent.mp4');
  await restoreSourceAudioLossless(proxy, null, silent, false, 4);
  assert.equal((await probeVideoFile(silent)).hasAudio, false);
  assert.equal((await scanMotionFrames(silent, null, false)).frameCount, 120);
  assert.ok(getKeyframeTimestampsForDuration(45).at(-1) > 30);
  const longClip = file('long.mp4');
  run('-f','lavfi','-i','testsrc2=size=160x90:rate=30:duration=45',
    '-f','lavfi','-i','sine=frequency=880:duration=45','-c:v','libx264','-c:a','aac',longClip);
  const longScan = await scanMotionFrames(longClip, file('long-proxy.mp4'), true);
  assert.equal(longScan.frameCount, 1350);
  assert.equal(longScan.peaks.length, 45);
  const restored = file('restored.mp4');
  await restoreSourceAudioLossless(longClip, longClip, restored, true, 45);
  const audio = path => run('-i', path, '-map', '0:a:0', '-c:a', 'copy', '-f', 'adts', '-');
  assert.deepEqual(audio(restored), audio(longClip));
});
