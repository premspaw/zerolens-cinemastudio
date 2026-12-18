import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import express from 'express';
import ffmpeg from 'ffmpeg-static';
import createRealEstateVivixRouter from '../routes/realEstateVivixRoutes.js';
import { filmCredits, VIVIX_AUTO_MODEL_ID, VIVIX_MODEL_ID, VIVIX_RESOLUTION } from '../../src/config/vivixVideo.js';

const sourceImage = 'https://cdn.zerolens.in/reference.png';
const opening = 'https://v.vivix.ai/images/opening.png';
const closing = 'https://v.vivix.ai/images/closing.png';
const video = 'https://accel-hk.vivix.ai/videos/finished.mp4';
const audio = 'https://static.vivi-x.ai/audios/reference.wav';
const pngBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j9SAAAAAASUVORK5CYII=', 'base64');
const input = {
  sceneId: 'estate_01',
  prompt: 'Let the walls rise steadily from the chalk footprint.',
  duration: 10,
  aspectRatio: '9:16',
  firstFrame: sourceImage,
  lastFrame: 'https://cdn.zerolens.in/closing.png',
};

async function fixture(t, { configured = true, terminalStatus = 'succeeded', outputUrl = video, motionBuffer, audioBuffer, cinema = false, pipelineC = false } = {}) {
  const jobs = new Map();
  const charges = [];
  const refunds = [];
  const requests = [];
  const uploads = [];
  const submitted = [];
  const app = express();
  app.use(express.json());
  app.use(createRealEstateVivixRouter({
    requireAuth: async (req) => req.get('x-test-owner') ? { id: req.get('x-test-owner') } : null,
    consumeCredits: async (...args) => { charges.push(args); },
    refundCredits: async (...args) => { refunds.push(args); },
    getJobStatus: async (id) => jobs.get(id),
    updateJobStatus: async (id, state, data, error) => {
      jobs.set(id, { ...jobs.get(id), ...data, state, error });
    },
  }, {
    cinema,
    pipelineC,
    apiKey: configured ? 'test-key' : '',
    loadMedia: async (url) => ({ buffer: url.endsWith('.mp4') ? motionBuffer : url.endsWith('.wav') ? audioBuffer : pngBytes }),
    fetchImpl: async (url, options) => {
      requests.push(url);
      assert.equal(options.headers.Authorization, 'Bearer test-key');
      const ok = (data) => Response.json({ code: 0, data });
      if (url.endsWith('/files/images')) {
        const file = options.body.get('file');
        assert.equal(file.type, 'image/png');
        uploads.push(file);
        return ok({ url: uploads.length === 1 ? opening : closing });
      }
      if (url.endsWith('/files/videos')) {
        assert.equal(options.body.get('file').type, 'video/mp4');
        return ok({ url: video });
      }
      if (url.endsWith('/files/audios')) {
        assert.equal(options.body.get('file').type, 'audio/wav');
        return ok({ url: audio });
      }
      if (url.endsWith('/videos/jobs')) {
        submitted.push(JSON.parse(options.body));
        return ok({ results: [{ job_id: 'job_fixture', status: 'queued' }] });
      }
      assert.ok(url.endsWith('/videos/jobs/job_fixture'));
      return ok({ status: terminalStatus, video_url: outputUrl });
    },
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  const call = (path, body, user = 'owner') => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    headers: { 'Content-Type': 'application/json', ...(user ? { 'x-test-owner': user } : {}) },
  });
  return { call, charges, refunds, requests, uploads, submitted };
}

test('MAYA prorates the 15-second base tiers and charges beyond included image and audio blocks', () => {
  assert.deepEqual(['720p', '1080p', '1440p'].map((resolution) => filmCredits(resolution, 15)), [100, 200, 300]);
  assert.deepEqual([5, 10, 15].map((duration) => filmCredits('720p', duration)), [34, 67, 100]);
  assert.equal(filmCredits('720p', 15, 4), 100);
  assert.equal(filmCredits('720p', 15, 5), 101);
  assert.equal(filmCredits('720p', 15, 8, 0, 5), 105);
  assert.equal(filmCredits('720p', 15, 8, 0, 5.01), 106);
});

test('Cinema completes a prompt-only Vivix Auto job from the North America CDN', async (t) => {
  const outputUrl = 'https://accel-na.vivix.ai/videos/finished.mp4';
  const { call, submitted, charges, requests } = await fixture(t, { cinema: true, outputUrl });
  const response = await call('/jobs', { sceneId: 'cinema_text', model: VIVIX_AUTO_MODEL_ID, prompt: 'An orbital observatory', duration: 5, aspectRatio: '4:3', resolution: '1440p', seed: 0 });
  assert.equal(response.status, 202);
  const { jobId } = await response.json();
  assert.match(jobId, /^vivix-cinema-/);
  assert.deepEqual(submitted, [{
    model: VIVIX_AUTO_MODEL_ID, seed: 0,
    jobs: [{ prompt: 'An orbital observatory', duration: 5, aspect_ratio: '4:3', resolution: '1440p', output_format: 'mp4' }],
  }]);
  assert.equal(charges[0][1], 100);
  assert.equal(charges[0][2], 'cinematic_vivix_generation');
  assert.equal((await call(`/jobs/${jobId}`, undefined, 'another-user')).status, 404);
  const completed = await (await call(`/jobs/${jobId}`)).json();
  assert.equal(completed.status, 'completed');
  assert.equal(completed.url, outputUrl);
  assert.equal(requests.length, 2);
});

test('Cinema sends mixed references in Vivix fields and charges verified audio duration', async (t) => {
  const wav = execFileSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=16000:cl=mono', '-t', '2', '-f', 'wav', 'pipe:1']);
  const motion = execFileSync(ffmpeg, [
    '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=32x32:r=10:d=2',
    '-c:v', 'libx264', '-movflags', 'empty_moov+frag_keyframe', '-f', 'mp4', 'pipe:1',
  ]);
  const { call, submitted, charges } = await fixture(t, { cinema: true, audioBuffer: wav, motionBuffer: motion });
  const response = await call('/jobs', {
    sceneId: 'cinema_mix', prompt: 'Orbital approach', duration: 5, aspectRatio: '16:9', resolution: '1080p',
    referenceImages: [sourceImage], referenceVideos: [video], referenceAudios: [audio],
  });
  assert.equal(response.status, 202);
  const [shot] = submitted[0].jobs;
  assert.deepEqual(shot.ref_images, [{ url: opening }]);
  assert.deepEqual(shot.ref_videos, [{ url: video }]);
  assert.deepEqual(shot.ref_audios, [{ url: audio }]);
  assert.equal(charges[0][1], 128);
});

test('uploads both keyframes and submits one standard W1.2 job for the same scene', async (t) => {
  const { call, charges, uploads, submitted, requests } = await fixture(t);
  const response = await call('/jobs', input);
  assert.equal(response.status, 202);
  const job = await response.json();
  assert.equal(job.engine, VIVIX_MODEL_ID);
  const duplicate = await call('/jobs', input).then((result) => result.json());
  assert.equal(duplicate.jobId, job.jobId);
  assert.equal(uploads.length, 2);
  assert.equal(charges.length, 1);
  assert.equal(charges[0][1], 20);
  assert.deepEqual(submitted, [{
    model: VIVIX_MODEL_ID,
    jobs: [{
      prompt: input.prompt,
      duration: 10,
      aspect_ratio: '9:16',
      resolution: VIVIX_RESOLUTION,
      output_format: 'mp4',
      first_frame_image: opening,
      last_frame_image: closing,
    }],
  }]);
  const denied = await call(`/jobs/${job.jobId}`, null, 'other');
  assert.equal(denied.status, 404);
  assert.equal(requests.length, 3);
  const result = await call(`/jobs/${job.jobId}`).then((value) => value.json());
  assert.equal(result.status, 'completed');
  assert.equal(result.engine, VIVIX_MODEL_ID);
  assert.equal(result.url, video);
});

test('uses Auto when selected and rejects an attempt to change the model of an existing scene', async (t) => {
  const { call, charges, submitted } = await fixture(t);
  assert.equal((await call('/jobs', { ...input, model: 'vivix-w1.2-fast' })).status, 400);
  assert.equal(charges.length, 0);
  const response = await call('/jobs', { ...input, model: VIVIX_AUTO_MODEL_ID });
  assert.equal(response.status, 202);
  assert.equal((await response.json()).engine, VIVIX_AUTO_MODEL_ID);
  assert.equal(submitted[0].model, VIVIX_AUTO_MODEL_ID);
  assert.equal((await call('/jobs', input)).status, 409);
  assert.equal(charges.length, 1);
});

test('passes the selected output resolution to Vivix and bills the matching tier', async (t) => {
  const { call, charges, submitted } = await fixture(t);
  const availability = await call('/availability').then((response) => response.json());
  assert.deepEqual(availability.resolutions, ['720p', '1080p', '1440p']);
  assert.equal((await call('/jobs', { ...input, resolution: '2160p' })).status, 400);
  assert.equal(charges.length, 0);

  for (const [index, [resolution, expectedCredits]] of [['1080p', 40], ['1440p', 60]].entries()) {
    const shot = { ...input, sceneId: `estate_quality_${index}`, resolution };
    const response = await call('/jobs', shot);
    assert.equal(response.status, 202);
    const job = await response.json();
    assert.equal(job.resolution, resolution);
    assert.equal(submitted[index].jobs[0].resolution, resolution);
    assert.equal(charges[index][1], expectedCredits);
    assert.equal((await call('/jobs', { ...shot, resolution: '720p' })).status, 409);
    const completed = await call(`/jobs/${job.jobId}`).then((result) => result.json());
    assert.equal(completed.resolution, resolution);
    assert.equal(completed.status, 'completed');
  }
  assert.equal(charges.length, 2);
});

test('validates authorization and shot length and refunds a failed provider job once', async (t) => {
  const { call, refunds, charges, submitted, requests } = await fixture(t, { terminalStatus: 'failed' });
  assert.equal((await call('/jobs', input, null)).status, 401);
  assert.equal((await call('/jobs', { ...input, duration: 16 })).status, 400);
  assert.equal(requests.length, 0);

  const { jobId } = await call('/jobs', { ...input, lastFrame: undefined }).then((result) => result.json());
  assert.equal(submitted[0].jobs[0].last_frame_image, undefined);
  for (let i = 0; i < 2; i += 1) {
    const result = await call(`/jobs/${jobId}`).then((response) => response.json());
    assert.equal(result.status, 'failed');
  }
  assert.equal(charges.length, 1);
  assert.equal(refunds.length, 1);
});

test('reports an unconfigured provider without sending assets or taking credits', async (t) => {
  const { call, charges, requests } = await fixture(t, { configured: false });
  assert.equal((await call('/availability').then((response) => response.json())).configured, false);
  assert.equal((await call('/jobs', input)).status, 503);
  assert.equal(charges.length, 0);
  assert.equal(requests.length, 0);
});

test('submits mixed image and motion references without sending keyframes', async (t) => {
  const motionBuffer = execFileSync(ffmpeg, [
    '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=32x32:r=10:d=2',
    '-c:v', 'libx264', '-movflags', 'empty_moov+frag_keyframe', '-f', 'mp4', 'pipe:1',
  ]);
  const { call, charges, submitted } = await fixture(t, { motionBuffer });
  const body = {
    ...input, firstFrame: undefined, lastFrame: undefined,
    referenceImages: [sourceImage], motionReference: 'https://cdn.zerolens.in/motion.mp4',
  };
  assert.equal((await call('/jobs', { ...body, firstFrame: sourceImage })).status, 400);
  assert.equal(charges.length, 0);
  assert.equal((await call('/jobs', body)).status, 202);
  assert.equal(charges[0][1], 65);
  const [shot] = submitted[0].jobs;
  assert.deepEqual(shot.ref_images, [{ url: opening }]);
  assert.deepEqual(shot.ref_videos, [{ url: video }]);
  assert.equal(shot.first_frame_image, undefined);
  assert.equal(shot.last_frame_image, undefined);
});

test('editor Maya uses per-second charges and unique jobs independent of Cinema', async t => {
  const { call, charges } = await fixture(t, { cinema: true, pipelineC: true });
  for (const [resolution, rate] of [['720p', 5], ['1080p', 6]]) {
    const body = { sceneId: 'editor_' + resolution, model: VIVIX_AUTO_MODEL_ID,
      prompt: 'A sunlit garden', duration: 15, aspectRatio: '9:16', resolution };
    const result = await call('/jobs', body);
    assert.equal(result.status, 202);
    assert.match((await result.json()).jobId, /^vivix-pipeline-c-/);
    await call('/jobs', body);
    assert.equal(charges.at(-1)[1], 15 * rate);
    assert.equal(charges.at(-1)[2], 'pipeline_c_maya_generation');
  }
  assert.equal(charges.length, 2);
});
