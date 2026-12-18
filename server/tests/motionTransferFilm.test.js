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

test('Happy Magic keeps its original 1080p pricing and uses one continuous prompt', async () => {
  const engine = 'magi_2';
  assert.deepEqual(MOTION_TRANSFER_ENGINES[engine].supportedResolutions, ['1080p']);
  assert.equal(getMotionTransferOutputDuration(engine, 45), 30);
  assert.equal(estimateMotionTransferShorts({ engine, durationSec: 15 }), 257);
  assert.equal(estimateMotionTransferShorts({ engine, durationSec: 30 }), 500);
  const prompt = await createMotionTransferAdapter().compileSeedancePrompt({
    engine, durationSec: 30, creativeBrief: 'Keep the jacket.',
    motionAnalysis: { beats: [{ start_sec: 0, end_sec: 10 }, { start_sec: 10, end_sec: 30 }] },
  });
  assert.match(prompt, /Keep the jacket/);
  assert.doesNotMatch(prompt, /beat|10s|10\.0s/);
});

test('Film and the existing renderers have independent resolution, timing and billing', () => {
  const film = MOTION_TRANSFER_ENGINES.vivix_film;
  assert.equal(film.modelSlug(), 'vivix-w1.2-auto');
  assert.deepEqual(film.supportedResolutions, ['720p', '1080p', '1440p']);
  assert.equal(getMotionTransferOutputDuration('vivix_film', 4), 5);
  assert.equal(getMotionTransferOutputDuration('vivix_film', 30), 15);
  assert.deepEqual(film.supportedResolutions.map(resolution => estimateMotionTransferShorts({
    engine: film.id, durationSec: 15, resolution,
  })), [60, 120, 303]);
  assert.deepEqual([5, 10, 15].map(durationSec => estimateMotionTransferShorts({
    engine: film.id, durationSec, resolution: '1440p',
  })), [111, 207, 303]);
  assert.equal(estimateMotionTransferShorts({
    engine: 'seedance_pro', durationSec: 30, resolution: '1080p',
  }), 1045);
  assert.deepEqual(['480p', '720p', '1080p'].map(resolution => estimateMotionTransferShorts({
    engine: 'happywan_standard', durationSec: 5, resolution,
  })), [24, 47, 94]);
});

test('Happy sends the motion driver and character references to Tein Standard and returns its MP4', async (t) => {
  const previousKey = process.env.TEIN_API_KEY;
  process.env.TEIN_API_KEY = 'test-tein-key';
  t.after(() => {
    if (previousKey === undefined) delete process.env.TEIN_API_KEY;
    else process.env.TEIN_API_KEY = previousKey;
  });

  const request = { url: '', options: null };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    if (String(url) === 'https://api.tein.ai/v1/generate') {
      request.url = String(url);
      request.options = options;
      return Response.json({ id: 'happy-job-1' }, { status: 202 });
    }
    if (String(url) === 'https://api.tein.ai/v1/jobs/happy-job-1') {
      return Response.json({ status: 'succeeded', data: [{ url: 'https://media.tein.ai/g/happy-job-1.mp4' }] });
    }
    if (String(url) === 'https://media.tein.ai/g/happy-job-1.mp4') {
      return new Response(Buffer.from('fake-mp4-output'), { status: 200 });
    }
    throw new Error(`Unexpected fetch URL: ${url}`);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const adapter = createMotionTransferAdapter();
  const result = await adapter.renderWithHappyWanStandard({
    prompt: 'Transfer the exact motion from video 1 onto image 1.',
    referenceImageUrls: ['https://cdn.zerolens.in/character.jpg'],
    referenceVideoUrl: 'https://cdn.zerolens.in/motion.mp4',
    durationSec: 12,
    resolution: '1080p',
    aspectRatio: '9:16',
  });

  assert.equal(request.url, 'https://api.tein.ai/v1/generate');
  assert.equal(request.options.headers.Authorization, 'Bearer test-tein-key');
  assert.deepEqual(JSON.parse(request.options.body), {
    model: 'happywan-standard',
    mode: 'multi_reference',
    prompt: 'Transfer the exact motion from video 1 onto image 1.',
    images: ['https://cdn.zerolens.in/character.jpg'],
    videos: ['https://cdn.zerolens.in/motion.mp4'],
    duration: 12,
    resolution: '1080p',
    aspect_ratio: '9:16',
    purpose: 'motion_control',
  });
  assert.equal(result.taskId, 'happy-job-1');
  assert.equal(result.rawRenderUrl, 'https://media.tein.ai/g/happy-job-1.mp4');
  assert.equal(result.videoBuffer.toString(), 'fake-mp4-output');
});

test('Happy falls back to Topview HappyWan with the documented reference payload', async (t) => {
  const previousTeinKey = process.env.TEIN_API_KEY;
  const previousTopviewKey = process.env.TOPVIEW_API_PLATFORM_KEY;
  delete process.env.TEIN_API_KEY;
  process.env.TOPVIEW_API_PLATFORM_KEY = 'test-topview-key';
  t.after(() => {
    if (previousTeinKey === undefined) delete process.env.TEIN_API_KEY;
    else process.env.TEIN_API_KEY = previousTeinKey;
    if (previousTopviewKey === undefined) delete process.env.TOPVIEW_API_PLATFORM_KEY;
    else process.env.TOPVIEW_API_PLATFORM_KEY = previousTopviewKey;
  });

  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url) === 'https://platform-backend.topview.ai/api/v1/models/alibaba/happywan/reference-to-video/predictions') {
      return Response.json({ code: 200, data: { id: 'topview-happy-1', outputs: ['https://media.topview.ai/happy.mp4'], status: 'completed' } });
    }
    if (String(url) === 'https://media.topview.ai/happy.mp4') return new Response(Buffer.from('topview-mp4'), { status: 200 });
    throw new Error(`Unexpected fetch URL: ${url}`);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const adapter = createMotionTransferAdapter();
  const result = await adapter.renderWithHappyWanStandard({
    prompt: 'Apply the motion from video 1 to image 1.',
    referenceImageUrls: ['https://cdn.zerolens.in/person.png'],
    referenceVideoUrl: 'https://cdn.zerolens.in/driver.mp4',
    durationSec: 8,
    resolution: '480p',
    aspectRatio: '9:16',
  });
  const topviewCall = calls[0];
  assert.equal(topviewCall.url, 'https://platform-backend.topview.ai/api/v1/models/alibaba/happywan/reference-to-video/predictions');
  assert.equal(topviewCall.options.headers.Authorization, 'Bearer test-topview-key');
  assert.deepEqual(JSON.parse(topviewCall.options.body), {
    prompt: 'Apply the motion from video 1 to image 1.',
    resolution: '480P',
    duration: 8,
    reference_task_type: 'reference',
    reference_images: ['https://cdn.zerolens.in/person.png'],
    reference_videos: ['https://cdn.zerolens.in/driver.mp4'],
    aspect_ratio: '9:16',
    generate_audio: false,
  });
  assert.equal(result.provider, 'topview');
  assert.equal(result.taskId, 'topview-happy-1');
  assert.equal(result.rawRenderUrl, 'https://media.topview.ai/happy.mp4');
  assert.equal(result.videoBuffer.toString(), 'topview-mp4');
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

test('Motion API tiers submit one continuous prompt at the full reference duration', async t => {
  const originalFetch = globalThis.fetch;
  const key = process.env.TEIN_API_KEY;
  process.env.TEIN_API_KEY = 'mock';
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (key === undefined) delete process.env.TEIN_API_KEY;
    else process.env.TEIN_API_KEY = key;
  });
  const requests = [];
  globalThis.fetch = async (url, options) => {
    if (url === 'https://api.tein.ai/v1/generate') {
      requests.push(JSON.parse(options.body));
      return Response.json({ url: 'https://media.tein.ai/output.mp4' });
    }
    assert.equal(url, 'https://media.tein.ai/output.mp4');
    return new Response('video');
  };
  const adapter = createMotionTransferAdapter();
  for (const engine of ['happywan_standard', 'happywan_prime']) {
    for (const seconds of [15, 45]) {
      const durationSec = getMotionTransferOutputDuration(engine, seconds);
      const prompt = await adapter.compileSeedancePrompt({
        engine, durationSec, creativeBrief: 'Keep the hat.',
        motionAnalysis: { beats: [{ start_sec: 0, end_sec: 10 }, { start_sec: 10, end_sec: seconds }] },
      });
      assert.match(prompt, /Keep the hat/);
      assert.doesNotMatch(prompt, /beat|10s|10\.0s/);
      const before = requests.length;
      await adapter.renderWithHappyWanStandard({
        job: { engine }, durationSec, prompt,
        referenceImageUrls: ['https://cdn.example.com/photo.jpg'],
        referenceVideoUrl: 'https://cdn.example.com/motion.mp4',
      });
      assert.equal(requests.length, before + 1);
      assert.equal(requests.at(-1).duration, seconds);
      assert.equal(requests.at(-1).model, engine.replace('_', '-'));
      assert.equal(requests.at(-1).prompt, prompt);
    }
  }
});

test('Happy Standard binds separate Character 1 and Character 2 face refs and forensic traits', async () => {
  const { buildSwappedFirstFramePrompt } = await import('../services/motionTransferPrompts.js');
  const adapter = createMotionTransferAdapter();

  const assetManifest = {
    '@Video1': 'Source reference video (motion, camera trajectory, and base footage)',
    '@Image1': 'Swapped First-Frame Keyframe Lock (exact starting pose, camera framing, lighting, and subject scale for Frame 1)',
    '@Image2': 'Character 1 (first/left performer) — User uploaded original close-up face & subject reference photo (primary facial likeness lock)',
    '@Image3': 'Character 1 (first/left performer) — 3-view turnaround character/object reference sheet (body & wardrobe lock)',
    '@Image4': 'Character 2 (second/right performer) — User uploaded original close-up face & subject reference photo (primary facial likeness lock)',
    '@Image5': 'Character 2 (second/right performer) — 3-view turnaround character reference sheet (body & wardrobe lock)',
  };

  const prompt = await adapter.compileSeedancePrompt({
    mode: 'motion_transfer',
    engine: 'happywan_standard',
    durationSec: 10,
    assetManifest,
    subjectForensics: { identity_lock: { facial_structure_and_features: 'oval face, dark almond eyes, sharp jawline' } },
    subjectForensics2: { identity_lock: { facial_structure_and_features: 'square jaw, thick eyebrows, warm tan skin' } },
    creativeBrief: 'Synchronized duet dance',
  });

  assert.match(prompt, /@Image2 and @Image3/);
  assert.match(prompt, /@Image4 and @Image5/);
  assert.match(prompt, /oval face, dark almond eyes, sharp jawline/);
  assert.match(prompt, /square jaw, thick eyebrows, warm tan skin/);
  assert.match(prompt, /FACIAL LIKENESS IS TOP PRIORITY/);
  assert.match(prompt, /Use @Image1 as the opening frame/);

  const firstFramePrompt = buildSwappedFirstFramePrompt({
    mode: 'motion_transfer',
    identityLock: { facial_structure_and_features: 'oval face, dark almond eyes' },
    identityLock2: { facial_structure_and_features: 'square jaw, thick eyebrows' },
    char1Count: 2,
    char2Count: 2,
    lighting: { direction: 'front-left key', color_temp: 'warm' },
  });
  assert.match(firstFramePrompt, /Images 2-3/);
  assert.match(firstFramePrompt, /Images 4-5/);
  assert.match(firstFramePrompt, /FACIAL LIKENESS IS TOP PRIORITY/);
});
