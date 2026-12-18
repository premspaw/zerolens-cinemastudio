import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { prepareStudioVideoRequest } from '../src/config/cinemaVideoEngines.js';
import { editorHappyWanCredits } from '../src/config/pipelineCVideoPricing.js';
import { calculateHappyWanQuote } from '../server/config/happyWanPricing.js';
import { calculateMagi2EditQuote } from '../server/config/magi2EditPricing.js';

test('Studio sends both HappyWan tiers through the Tein queue without switching models', async t => {
  process.env.DISABLE_REDIS_QUEUES = '1';
  process.env.TEIN_API_KEY = 'test-key';
  const { default: router } = await import('../server/routes/magi2Routes.js');
  const { magi2Queue } = await import('../server/queues/magi2Queue.js');
  const queued = [];
  const charged = [];
  const stagedEditTableReferences = [];
  const selectedReferenceUrl = 'https://cdn.example/selected-edit-table-clip.mp4';
  t.mock.method(magi2Queue, 'enqueue', async job => {
    queued.push(job);
    return { jobId: job.jobId, requestId: `test_${queued.length}`, provider: 'tein', status: 'queued', queuePosition: 0, queueMode: 'test' };
  });
  const app = express();
  app.use(express.json(), router({
    requireAuth: async () => ({ id: 'test-user' }),
    createEditTableAiReferenceVideo: async input => {
      stagedEditTableReferences.push(input);
      return { url: selectedReferenceUrl, duration: 5 };
    },
    resolveReferenceVideoDurations: async () => [5],
    claimOrCreateSpend: async (userId, amount, reason) => {
      charged.push({ userId, amount, reason });
      return { success: true };
    },
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => server.close());
  const http = globalThis.fetch;
  const post = (path, body) => http(`http://127.0.0.1:${server.address().port}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const image = 'https://assets.example/logo.png';
  for (const model of ['happywan-standard', 'happywan-prime']) {
    const { body } = await prepareStudioVideoRequest(model, 'Pan', {
      resolution: '480p', duration: 4, aspectRatio: '1:1', image_urls: ['blob:preview'],
    }, async () => [image]);
    const res = await post('/generate', body);
    const result = await res.json();
    assert.equal(res.status, 200, result.error);
    assert.equal(result.model, model);
    assert.equal(result.provider, 'tein');
    assert.deepEqual(queued.at(-1).payload, {
      model, mode: 'multi_reference', prompt: 'Pan', duration: 4, resolution: '480p',
      aspect_ratio: '1:1', images: [image],
    });
  }
  assert.equal((await post('/generate', { model: 'happywan-unknown' })).status, 400);

  const selectedVideo = 'https://assets.example/selected-clip.mp4';
  const quoteCredits = {};
  for (const model of ['happywan-standard', 'happywan-prime']) {
    for (const resolution of ['720p', '1080p']) {
      const quoteResponse = await post('/quote', {
        model, resolution, duration: 5, purpose: 'edit_table',
        videos: [{ url: selectedVideo, duration: 5 }],
      });
      const quoteResult = await quoteResponse.json();
      assert.equal(quoteResponse.status, 200, quoteResult.error);
      const cinemaQuote = calculateHappyWanQuote({ model, resolution, outputDuration: 5 });
      const expectedCredits = editorHappyWanCredits(cinemaQuote.credits);
      assert.equal(quoteResult.quote.credits, expectedCredits);
      assert.equal(quoteResult.quote.referenceSeconds, 0);
      quoteCredits[`${model}:${resolution}`] = quoteResult.quote.credits;

      const submitResponse = await post('/generate', {
        model, mode: 'multi_reference', prompt: 'Use only the selected timeline clip for this edit.',
        duration: 5, resolution, aspect_ratio: '9:16', purpose: 'edit_table',
        creditReason: 'edit_table_happy_ai', projectId: 'et-selected-clip',
        videos: [{
          url: '/api/edit-table/asset/et-run/raw_video.mp4',
          duration: 5,
          editTableSegments: [{ startSec: 2, endSec: 7, playbackRate: 1 }],
        }], inputVideoDuration: 5,
      });
      const submitResult = await submitResponse.json();
      assert.equal(submitResponse.status, 200, submitResult.error);
      assert.equal(submitResult.model, model);
      assert.equal(submitResult.creditCost, expectedCredits);
      assert.deepEqual(queued.at(-1).payload.videos, [selectedReferenceUrl]);
      assert.equal(queued.at(-1).payload.prompt, 'Use only the selected timeline clip for this edit.');
      assert.equal(charged.at(-1).amount, expectedCredits);
    }
  }
  assert.ok(quoteCredits['happywan-prime:720p'] > quoteCredits['happywan-standard:720p']);
  assert.ok(quoteCredits['happywan-standard:1080p'] > quoteCredits['happywan-standard:720p']);
  assert.ok(quoteCredits['happywan-prime:1080p'] > quoteCredits['happywan-prime:720p']);
  assert.equal(stagedEditTableReferences.length, 4);
  assert.deepEqual(stagedEditTableReferences[0], {
    runId: 'et-run',
    userId: 'test-user',
    segments: [{ startSec: 2, endSec: 7, playbackRate: 1 }],
  });

  const magi2Credits = {};
  for (const resolution of ['720p', '1080p']) {
    const quoteResponse = await post('/quote', {
      model: 'magi-2', resolution, duration: 5, purpose: 'edit_table',
      videos: [{ url: selectedVideo, duration: 5 }], inputVideoDuration: 5,
    });
    const quoteResult = await quoteResponse.json();
    const expected = calculateMagi2EditQuote({
      resolution, outputDuration: 5, referenceVideoDurations: [5],
    });
    assert.equal(quoteResponse.status, 200, quoteResult.error);
    assert.equal(quoteResult.quote.model, 'magi-2');
    assert.equal(quoteResult.quote.credits, expected.credits);
    assert.equal(quoteResult.quote.referenceSeconds, 5);
    magi2Credits[resolution] = expected.credits;

    const submitResponse = await post('/generate', {
      model: 'magi-2', mode: 'multi_reference', prompt: 'Edit the selected source clip.',
      duration: 5, resolution, aspect_ratio: '9:16', purpose: 'edit_table',
      creditReason: 'edit_table_magi2', projectId: 'et-selected-clip',
      videos: [{
        url: '/api/edit-table/asset/et-run/raw_video.mp4',
        duration: 5,
        editTableSegments: [{ startSec: 2, endSec: 7, playbackRate: 1 }],
      }], inputVideoDuration: 5,
    });
    const submitResult = await submitResponse.json();
    assert.equal(submitResponse.status, 200, submitResult.error);
    assert.equal(submitResult.model, 'magi-2');
    assert.equal(submitResult.creditCost, expected.credits);
    assert.deepEqual(queued.at(-1).payload.videos, [selectedReferenceUrl]);
    assert.equal(queued.at(-1).payload.prompt, 'Edit the selected source clip.');
    assert.equal(charged.at(-1).amount, expected.credits);
  }
  assert.ok(magi2Credits['1080p'] > magi2Credits['720p']);
  delete process.env.TEIN_API_KEY;
  process.env.TOPVIEW_API_PLATFORM_KEY = 'test-fallback';
  assert.equal((await post('/generate', { model: 'happywan-standard' })).status, 503);
  assert.equal(queued.length, 8);
});
