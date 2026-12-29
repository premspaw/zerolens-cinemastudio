import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import { R2VTemplateJobQueue } from '../queues/r2vTemplateQueue.js';
import { runFfmpegMusicMux } from '../services/r2vAudioMuxService.js';

const execFileAsync = promisify(execFile);

test('R2VTemplateJobQueue enforces concurrency and prioritizes paid 720p over free 360p', async () => {
  const queue = new R2VTemplateJobQueue({
    concurrency: 1,
    maxQueueDepth: 10,
    disableRedis: true,
  });

  const order = [];
  let releaseFirst;
  const firstGate = new Promise((r) => { releaseFirst = r; });

  await queue.enqueue('job_1', async () => {
    order.push('job_1');
    await firstGate;
  }, { priority: 5 });

  await queue.enqueue('job_free', async () => {
    order.push('job_free');
  }, { priority: 5 });

  const paidInfo = await queue.enqueue('job_paid', async () => {
    order.push('job_paid');
  }, { priority: 1 });

  assert.equal(paidInfo.mode, 'memory');
  releaseFirst();

  // Wait for local drain to complete
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(order, ['job_1', 'job_paid', 'job_free']);
  await queue.close();
});

test('R2VTemplateJobQueue enforces per-user and daily 360p free trial caps with release on failure', async () => {
  const queue = new R2VTemplateJobQueue({
    concurrency: 2,
    maxQueueDepth: 10,
    freePerUserLimit: 1,
    freeDailyCap: 2,
    disableRedis: true,
  });

  // User A claims their 1 free trial
  const claim1 = await queue.claimFree360pTrial('user_a');
  assert.equal(claim1.claimed, true);

  // Second attempt by User A is blocked
  const claim2 = await queue.claimFree360pTrial('user_a');
  assert.equal(claim2.claimed, false);
  assert.equal(claim2.reason, 'user_limit_reached');

  // If User A's job fails, releasing restores their free trial
  await queue.releaseFree360pTrial('user_a');
  const claim3 = await queue.claimFree360pTrial('user_a');
  assert.equal(claim3.claimed, true);

  // User B claims the 2nd daily slot (global cap = 2)
  const claimB = await queue.claimFree360pTrial('user_b');
  assert.equal(claimB.claimed, true);

  // User C hits global daily cap
  const claimC = await queue.claimFree360pTrial('user_c');
  assert.equal(claimC.claimed, false);
  assert.equal(claimC.reason, 'daily_cap_reached');

  // Admin bypasses caps for testing
  const adminClaim = await queue.claimFree360pTrial('admin_1', { isAdmin: true });
  assert.equal(adminClaim.claimed, true);

  await queue.close();
});

test('R2VTemplateJobQueue rejects with 429 when queue depth is exceeded', async () => {
  const queue = new R2VTemplateJobQueue({
    concurrency: 1,
    maxQueueDepth: 10,
    disableRedis: true,
  });

  let release;
  const gate = new Promise((r) => { release = r; });

  for (let i = 0; i < 10; i++) {
    await queue.enqueue(`job_${i}`, async () => {
      await gate;
    });
  }

  await assert.rejects(
    () => queue.enqueue('job_overflow', async () => {}),
    (err) => err?.status === 429
  );

  release();
  await new Promise((r) => setTimeout(r, 30));
  await queue.close();
});

test('runFfmpegMusicMux joins template music onto generated video without re-encoding video', async () => {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'r2v-mux-test-'));
  const silentVideo = path.join(tmpDir, 'silent.mp4');
  const musicAudio = path.join(tmpDir, 'music.mp3');
  const muxedOut = path.join(tmpDir, 'muxed.mp4');

  try {
    // Create a 1s silent video and a 1s audio track
    await execFileAsync(ffmpegStatic, [
      '-y', '-f', 'lavfi', '-i', 'color=c=black:s=320x568:d=1',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', silentVideo,
    ]);
    await execFileAsync(ffmpegStatic, [
      '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1',
      '-c:a', 'libmp3lame', musicAudio,
    ]);

    const res = await runFfmpegMusicMux({
      videoPath: silentVideo,
      musicPath: musicAudio,
      outputPath: muxedOut,
    });

    assert.equal(res.muxed, true);
    assert.equal(res.mode, 'attach_music');
    assert.equal(fs.existsSync(muxedOut), true);
    assert.ok(fs.statSync(muxedOut).size > 1000);
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
});

test('R2VTemplateJobQueue grants, checks, and consumes ₹60 (720p) and ₹90 (best) paid passes', async () => {
  const queue = new R2VTemplateJobQueue({ disableRedis: true });

  assert.equal(await queue.hasPaidPass('u1', '720p'), false);
  await queue.grantPaidPass('u1', '720p', 'pay_60_1');
  assert.equal(await queue.hasPaidPass('u1', '720p'), true);
  assert.equal(await queue.hasPaidPass('u1', 'best'), false);

  const consumed = await queue.consumePaidPass('u1', '720p');
  assert.equal(consumed?.txId, 'pay_60_1');
  assert.equal(await queue.hasPaidPass('u1', '720p'), false);

  // A 'best' (₹90) pass covers both 'best' and '720p'
  await queue.grantPaidPass('u1', 'best', 'pay_90_1');
  assert.equal(await queue.hasPaidPass('u1', 'best'), true);
  assert.equal(await queue.hasPaidPass('u1', '720p'), true);
  const consumedBest = await queue.consumePaidPass('u1', 'best');
  assert.equal(consumedBest?.txId, 'pay_90_1');

  await queue.close();
});
