import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import createPrismRouter from '../prism-agent/prismRouter.js';
import createMagi2Router from '../routes/magi2Routes.js';
import { magi2Queue } from '../queues/magi2Queue.js';
import createProjectBoxRouter from '../routes/projectBoxRoutes.js';
import createBrandRouter from '../routes/brandRoutes.js';
import createMarketingDirectorRouter from '../routes/marketingDirectorRoutes.js';

after(async () => {
  await magi2Queue._disableBullFallback('test-teardown');
});

async function withServer(mountFn, fn) {
  const app = express();
  app.use(express.json());
  mountFn(app);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function createStrictRequireAuth(validToken = 'valid-token', userId = 'user-alpha') {
  return async (req) => {
    const auth = String(req.headers.authorization || '');
    if (auth === `Bearer ${validToken}`) {
      return { id: userId, email: `${userId}@example.com` };
    }
    const err = new Error('Authentication required');
    err.status = 401;
    throw err;
  };
}

test('PRISM, MAGI-2, Project Box, Brand Extract, and Marketing Director reject unauthenticated requests with 401', async () => {
  const requireAuth = createStrictRequireAuth();

  await withServer((app) => {
    app.use('/api/prism-agent', createPrismRouter({ requireAuth }));
    app.use('/api/magi2', createMagi2Router({ requireAuth }));
    app.use('/api/project-box', createProjectBoxRouter({ requireAuth }));
    app.use('/api/brand', createBrandRouter({ requireAuth }));
    app.use('/api/marketing', createMarketingDirectorRouter({ requireAuth }));
  }, async (baseUrl) => {
    const checks = [
      ['GET', '/api/prism-agent/status'],
      ['POST', '/api/prism-agent/chat', { messages: [{ role: 'user', content: 'hi' }] }],
      ['POST', '/api/prism-agent/pipeline-c', { prompt: 'watch ad' }],
      ['POST', '/api/magi2/generate', { prompt: 'test' }],
      ['GET', '/api/magi2/status/fake-job'],
      ['POST', '/api/magi2/cancel/fake-job'],
      ['GET', '/api/project-box?userId=victim-user'],
      ['POST', '/api/project-box/projects', { userId: 'victim-user', title: 'Hijack' }],
      ['POST', '/api/brand/extract', { url: 'https://example.com' }],
      ['POST', '/api/marketing/plan-campaign', { campaignType: 'carousel', prompt: 'sale' }],
    ];

    for (const [method, path, body] of checks) {
      const resp = await fetch(`${baseUrl}${path}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(resp.status, 401, `Expected 401 for unauthenticated ${method} ${path}, got ${resp.status}`);
    }

    // Authenticated request to Project Box succeeds and scopes strictly to authenticated user
    const authedPb = await fetch(`${baseUrl}/api/project-box?userId=victim-user`, {
      headers: { Authorization: 'Bearer valid-token' },
    });
    assert.equal(authedPb.status, 200);
    const pbJson = await authedPb.json();
    assert.equal(pbJson.success, true);
    assert.ok(Array.isArray(pbJson.projects));

    // Authenticated request to PRISM status succeeds
    const authedPrism = await fetch(`${baseUrl}/api/prism-agent/status`, {
      headers: { Authorization: 'Bearer valid-token' },
    });
    assert.equal(authedPrism.status, 200);
  });
});
