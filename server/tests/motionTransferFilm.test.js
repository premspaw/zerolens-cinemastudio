import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import {
  estimateMotionTransferShorts,
  getMotionTransferOutputDuration,
  MOTION_TRANSFER_ENGINES,
} from '../config/motionTransferModels.js';
import createMotionTransferRouter from '../routes/motionTransferRoutes.js';
import { createMotionTransferAdapter } from '../services/motionTransferAdapter.js';
import { createVivixVideoService, vivixCdnUrl } from '../services/vivixVideoService.js';

test('Film and the existing renderers have independent resolution, timing and billing', () => {
  const film = MOTION_TRANSFER_ENGINES.vivix_film;
  assert.equal(film.modelSlug(), 'vivix-w1.2-auto');
  assert.deepEqual(film.supportedResolutions, ['720p', '1080p', '1440p']);
  assert.equal(getMotionTransferOutputDuration('vivix_film', 4), 5);
  assert.equal(getMotionTransferOutputDuration('vivix_film', 30), 15);
  assert.deepEqual(film.supportedResolutions.map(resolution => estimateMotionTransferShorts({
    engine: film.id, durationSec: 15, resolution,
  })), [120, 240, 606]);
  assert.deepEqual([5, 10, 15].map(durationSec => estimateMotionTransferShorts({
    engine: film.id, durationSec, resolution: '1440p',
  })), [222, 414, 606]);
  assert.equal(estimateMotionTransferShorts({
    engine: 'seedance_pro', durationSec: 30, resolution: '1080p',
  }), 2090);
});

test('Film passes the uploaded reference in a 15-second Vivix job and resumes its existing task', async () => {
  const referenceUrl = 'https://static.vivi-x.ai/videos/motion.mp4';
  const outputUrl = 'https://v.vivix.ai/videos/film.mp4';
  const requests = [];
  const service = createVivixVideoService({
    apiKey: 'test-token',
    fetchImpl: async (url, options) => {
      requests.push([new URL(url).pathname, options.body && JSON.parse(options.body)]);
      const data = options.method === 'POST'
        ? { results: [{ job_id: 'film-task' }] }
        : { status: 'succeeded', video_url: outputUrl };
      return Response.json({ code: 0, data });
    },
  });
  service.uploadMotionReference = async (source) => {
    assert.equal(source, 'https://cdn.zerolens.in/motion.mp4');
    return { url: referenceUrl, duration: 15 };
  };
  const adapter = createMotionTransferAdapter({ vivixService: service });
  const task = await adapter.renderWithVivix({
    prompt: 'Match @Video1.',
    durationSec: 15,
    resolution: '1440p',
    aspectRatio: '4:5',
    referenceVideoUrl: 'https://cdn.zerolens.in/motion.mp4',
    referenceImageUrls: [],
    onTaskId: async id => assert.equal(id, 'film-task'),
  });
  assert.deepEqual(task, { taskId: 'film-task', videoUrl: outputUrl });
  assert.deepEqual(requests, [
    ['/v1/videos/jobs', {
      model: 'vivix-w1.2-auto',
      jobs: [{
        prompt: 'Use reference video 1 for the motion, camera movement, and timing.\nMatch video 1.',
        duration: 15,
        aspect_ratio: '3:4',
        resolution: '1440p',
        output_format: 'mp4',
        ref_videos: [{ url: referenceUrl }],
      }],
    }],
    ['/v1/videos/jobs/film-task', undefined],
  ]);
  await adapter.renderWithVivix({ existingTaskId: 'film-task' });
  assert.equal(requests.length, 3);
  assert.deepEqual(requests[2], ['/v1/videos/jobs/film-task', undefined]);
});

test('vivixCdnUrl accepts any public Vivix/CDN HTTPS URL and rejects unsafe URLs', () => {
  for (const validUrl of [
    'https://v.vivix.ai/videos/film.mp4',
    'https://cdn.vivix.ai/maya-avatar.mp4',
    'https://accel-sg.vivix.ai/videos/film.mp4',
    'https://accel-eu.vivix.ai/images/ref.png',
    'https://static.vivi-x.ai/videos/motion.mp4',
    'https://d1234abcd.cloudfront.net/outputs/clip.mp4',
  ]) {
    assert.equal(vivixCdnUrl(validUrl), validUrl);
  }
  for (const invalidUrl of [
    undefined,
    '',
    'http://v.vivix.ai/videos/film.mp4',
    'https://user:pass@v.vivix.ai/videos/film.mp4',
    'https://v.vivix.ai:8443/videos/film.mp4',
    'https://127.0.0.1/videos/film.mp4',
    'https://169.254.169.254/latest/meta-data/',
    'https://[::1]/videos/film.mp4',
    'https://localhost/videos/film.mp4',
    'https://internal.local/videos/film.mp4',
    'javascript:alert(1)',
  ]) {
    assert.throws(() => vivixCdnUrl(invalidUrl), { message: 'Vivix returned an invalid media URL.' });
  }
});

test('Film supports regional Vivix CDN origins and playback_url fallback', async () => {
  const referenceUrl = 'https://accel-sg.vivix.ai/videos/motion.mp4';
  const outputUrl = 'https://cdn.vivix.ai/videos/film-out.mp4';
  const service = createVivixVideoService({
    apiKey: 'test-token',
    fetchImpl: async (_url, options) => {
      const data = options.method === 'POST'
        ? { results: [{ job_id: 'film-task-sg' }] }
        : { status: 'succeeded', playback_url: outputUrl };
      return Response.json({ code: 0, data });
    },
  });
  service.uploadMotionReference = async () => ({ url: referenceUrl, duration: 10 });
  const adapter = createMotionTransferAdapter({ vivixService: service });
  const task = await adapter.renderWithVivix({
    prompt: 'Match @Video1.',
    durationSec: 10,
    resolution: '1080p',
    aspectRatio: '9:16',
    referenceVideoUrl: 'https://cdn.zerolens.in/motion.mp4',
    referenceImageUrls: [],
  });
  assert.deepEqual(task, { taskId: 'film-task-sg', videoUrl: outputUrl });
});

test('POST /jobs/:jobId/recover resumes a failed vivix_film job from saved render_task_id', async (t) => {
  const prevVivixKey = process.env.VIVIX_API_KEY;
  process.env.VIVIX_API_KEY = 'test-vivix-key';
  t.after(() => {
    if (prevVivixKey === undefined) delete process.env.VIVIX_API_KEY;
    else process.env.VIVIX_API_KEY = prevVivixKey;
  });

  const charges = [];
  const recovered = [];
  const jobs = new Map([
    ['mt_failed_vivix', {
      id: 'mt_failed_vivix',
      user_id: 'owner-1',
      engine: 'vivix_film',
      status: 'failed',
      stage: 'rendering',
      duration_sec: 10,
      resolution: '1080p',
      render_task_id: 'job_69b55d9d29cc0ef4fecd42cf8d512396',
      credits_refunded: true,
      source_meta: { duration: 9.97 },
      error: 'Vivix returned an invalid media URL.',
    }],
    ['mt_no_task', {
      id: 'mt_no_task',
      user_id: 'owner-1',
      engine: 'vivix_film',
      status: 'failed',
      render_task_id: '',
      credits_refunded: true,
    }],
  ]);

  const app = express();
  app.use(express.json());
  app.use(createMotionTransferRouter({
    requireAuth: async (req) => (req.get('x-user') ? { id: req.get('x-user'), email: 'user@example.com' } : null),
    consumeCredits: async (...args) => { charges.push(args); },
    worker: {
      getJob: async (id) => jobs.get(id) || null,
      enqueueRecover: async ({ job, additionalShorts }) => {
        recovered.push({ id: job.id, taskId: job.render_task_id, additionalShorts });
        job.status = 'queued';
        job.error = '';
      },
    },
  }));

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const call = (path, user = 'owner-1', body = {}) => fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(user ? { 'x-user': user } : {}) },
    body: JSON.stringify(body),
  });

  assert.equal((await call('/jobs/mt_failed_vivix/recover', 'other-user')).status, 403);
  assert.equal((await call('/jobs/mt_no_task/recover')).status, 400);
  const okRes = await call('/jobs/mt_failed_vivix/recover');
  assert.equal(okRes.status, 200);
  const okJson = await okRes.json();
  assert.equal(okJson.ok, true);
  assert.equal(okJson.job.status, 'queued');
  assert.equal(okJson.job.render_task_id, 'job_69b55d9d29cc0ef4fecd42cf8d512396');
  assert.equal(recovered.length, 1);
  assert.equal(charges.length, 1);
});

test('POST /vivix/import-job imports a succeeded Vivix job directly into user gallery', async (t) => {
  const saved = [];
  const app = express();
  app.use(express.json());
  app.use(createMotionTransferRouter({
    requireAuth: async (req) => (req.get('x-user') ? { id: req.get('x-user'), email: 'user@example.com' } : null),
    vivixService: {
      checkShot: async (id) => ({
        job_id: id,
        status: 'succeeded',
        video_url: 'https://cdn.vivix.ai/videos/imported.mp4',
        duration: 10,
        aspect_ratio: '9:16',
      }),
    },
    worker: {
      saveImportedJob: async (job) => {
        saved.push(job);
        return job;
      },
    },
  }));

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const res = await fetch(`${baseUrl}/vivix/import-job`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user': 'owner-1' },
    body: JSON.stringify({ vivixJobId: 'job_69b55d9d29cc0ef4fecd42cf8d512396' }),
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.ok, true);
  assert.equal(json.job.status, 'completed');
  assert.equal(json.job.render_task_id, 'job_69b55d9d29cc0ef4fecd42cf8d512396');
  assert.equal(json.job.final_export_url, 'https://cdn.vivix.ai/videos/imported.mp4');
  assert.equal(saved.length, 1);
});
