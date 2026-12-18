import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import createUgcRouter from '../routes/ugcRoutes.js';

const owner = { id: '11111111-1111-4111-8111-111111111111', email: 'fixture@example.invalid' };

async function withUgcServer(storageService, run) {
  const app = express();
  app.use(express.json());
  app.use('/api/ugc', createUgcRouter({
    requireAuth: async () => owner,
    upload: { single: () => (_req, _res, next) => next() },
    storageService,
    broadcastProgress: () => {},
    broadcastComplete: () => {},
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(origin);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

test('Pipeline C restore returns null project on NoSuchKey or malformed JSON instead of 500', async () => {
  await withUgcServer({
    isR2Configured: () => true,
    readFromR2: async () => {
      throw Object.assign(new Error('NoSuchKey'), { name: 'NoSuchKey', $metadata: { httpStatusCode: 404 } });
    },
  }, async (origin) => {
    const res = await fetch(`${origin}/api/ugc/pipeline-c/project/latest`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { project: null });
  });

  await withUgcServer({
    isR2Configured: () => true,
    readFromR2: async () => '{corrupt json',
  }, async (origin) => {
    const res = await fetch(`${origin}/api/ugc/pipeline-c/project/latest`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { project: null });
  });
});

test('Pipeline C R2 routes map AggregateError, network codes, and R2 5xx to 503 instead of 500', async () => {
  const aggregateFailure = new AggregateError([
    Object.assign(new Error('connect EACCES'), { code: 'EACCES' }),
    Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }),
  ], '');
  const upstream502 = Object.assign(new Error('Bad Gateway'), { $metadata: { httpStatusCode: 502 } });

  for (const r2Error of [aggregateFailure, upstream502]) {
    await withUgcServer({
      isR2Configured: () => true,
      readFromR2: async () => { throw r2Error; },
      writeToR2: async () => { throw r2Error; },
      listAssetsGCS: async () => { throw r2Error; },
    }, async (origin) => {
      const latestRes = await fetch(`${origin}/api/ugc/pipeline-c/project/latest`);
      assert.equal(latestRes.status, 503);

      const listRes = await fetch(`${origin}/api/ugc/pipeline-c/projects`);
      assert.equal(listRes.status, 503);

      const byIdRes = await fetch(`${origin}/api/ugc/pipeline-c/project/story-123`);
      assert.equal(byIdRes.status, 503);

      const saveRes = await fetch(`${origin}/api/ugc/pipeline-c/project`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: { activeStoryId: 'story-123', topic: 'test' } }),
      });
      assert.equal(saveRes.status, 503);
    });
  }
});

test('Pipeline C restore returns saved project when R2 returns valid owned checkpoint', async () => {
  const saved = {
    schemaVersion: 1,
    pipeline: 'pipeline-c',
    ownerUserId: owner.id,
    storyId: 'story-abc',
    activeStoryId: 'story-abc',
    topic: 'Ocean biome',
  };
  await withUgcServer({
    isR2Configured: () => true,
    readFromR2: async () => JSON.stringify(saved),
  }, async (origin) => {
    const latestRes = await fetch(`${origin}/api/ugc/pipeline-c/project/latest`);
    assert.equal(latestRes.status, 200);
    assert.deepEqual(await latestRes.json(), { project: saved });

    const byIdRes = await fetch(`${origin}/api/ugc/pipeline-c/project/story-abc`);
    assert.equal(byIdRes.status, 200);
    assert.deepEqual(await byIdRes.json(), { project: saved });
  });
});

test('Pipeline C story restore returns 404 (not 500) on corrupt JSON', async () => {
  await withUgcServer({
    isR2Configured: () => true,
    readFromR2: async () => '{not-json',
  }, async (origin) => {
    const res = await fetch(`${origin}/api/ugc/pipeline-c/project/story-abc`);
    assert.equal(res.status, 404);
  });
});

test('Chat-first Studio checkpoint roundtrips messages, beatVersions, videoVersions, queuedEdits, classify & blocks Magi 2 TTS', async () => {
  const r2Store = new Map();
  await withUgcServer({
    isR2Configured: () => true,
    writeToR2: async (key, body) => { r2Store.set(key, body); },
    readFromR2: async (key) => {
      if (!r2Store.has(key)) throw Object.assign(new Error('NoSuchKey'), { name: 'NoSuchKey', $metadata: { httpStatusCode: 404 } });
      return r2Store.get(key);
    },
  }, async (origin) => {
    // 1. Save full chat-first project object
    const saveRes = await fetch(`${origin}/api/ugc/pipeline-c/project`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project: {
          activeStoryId: 'chat-coffee-1',
          topic: 'Coffee Ad',
          templateId: 'productAd',
          studioMode: 'manual',
          videoEngine: 'magi-2',
          resolution: '1080p',
          aspectRatio: '9:16',
          messages: [
            { id: 'm1', role: 'user', text: 'make a 20s coffee ad', attachments: [], cards: [] },
            { id: 'm2', role: 'assistant', text: '', attachments: [], cards: [{ id: 'c1', type: 'video_ready', version: 2 }] },
          ],
          beatVersions: {
            '3': [
              { id: 'bv-3-1', version: 1, videoUrl: 'https://cdn.zerolens.in/b3v1.mp4', active: false },
              { id: 'bv-3-2', version: 2, videoUrl: 'https://cdn.zerolens.in/b3v2.mp4', active: true },
            ],
          },
          videoVersions: [
            { id: 'vv-1', version: 1, url: 'https://cdn.zerolens.in/v1.mp4', durationSec: 20 },
            { id: 'vv-2', version: 2, url: 'https://cdn.zerolens.in/v2.mp4', durationSec: 20 },
          ],
          activeVideoVersion: 2,
          queuedEdits: [{ id: 'q1', beatId: 4, instruction: 'make beat 4 warmer' }],
          assets: [
            { id: 'a1', storyId: 'chat-coffee-1', kind: 'Videos', url: 'https://cdn.zerolens.in/v2.mp4', finalCut: true, versionNumber: 2, creditsCharged: 120, videoEngine: 'magi-2', resolution: '1080p', renderId: 'coffee-2' },
          ],
        },
      }),
    });
    assert.equal(saveRes.status, 200);

    const restoreRes = await fetch(`${origin}/api/ugc/pipeline-c/project/chat-coffee-1`);
    assert.equal(restoreRes.status, 200);
    const { project } = await restoreRes.json();
    assert.equal(project.studioMode, 'manual');
    assert.equal(project.videoEngine, 'magi-2');
    assert.equal(project.resolution, '1080p');
    assert.equal(project.messages.length, 2);
    assert.equal(project.beatVersions['3'].length, 2);
    assert.equal(project.videoVersions.length, 2);
    assert.equal(project.activeVideoVersion, 2);
    assert.equal(project.queuedEdits.length, 1);
    assert.equal(project.assets[0].videoEngine, 'magi-2');
    assert.equal(project.assets[0].resolution, '1080p');
    assert.equal(project.assets[0].renderId, 'coffee-2');

    // 2. Understood-as /classify endpoint
    const classifyVoiceRes = await fetch(`${origin}/api/ugc/pipeline-c/classify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: 'Make a 20s ad',
        templateId: 'productAd',
        audio: { role: 'voice', durationSec: 20 },
      }),
    });
    assert.equal(classifyVoiceRes.status, 200);
    const classifyVoiceData = await classifyVoiceRes.json();
    assert.equal(classifyVoiceData.ok, true);
    assert.equal(classifyVoiceData.classified.contentSource, 'audio');
    assert.equal(classifyVoiceData.classified.audio.role, 'voice');

    // 3. Google TTS endpoint blocks Magi 2 with HTTP 400
    const magiTtsRes = await fetch(`${origin}/api/ugc/pipeline-c/synthesize-script-audio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        script: 'Cold brew coffee ready in seconds.',
        voiceId: 'EN-IN',
        engine: 'magi-2',
      }),
    });
    assert.equal(magiTtsRes.status, 400);
    const magiTtsBody = await magiTtsRes.json();
    assert.match(String(magiTtsBody.error || ''), /Magi 2|Google Omni Flash/i);
  });
});
