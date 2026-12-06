import assert from 'node:assert/strict';
import test from 'node:test';
import {
  estimateMotionTransferShorts,
  getMotionTransferOutputDuration,
  MOTION_TRANSFER_ENGINES,
} from '../config/motionTransferModels.js';
import { createMotionTransferAdapter } from '../services/motionTransferAdapter.js';
import { createVivixVideoService } from '../services/vivixVideoService.js';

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
