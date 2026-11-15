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
