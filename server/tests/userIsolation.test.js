import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { createEditsContext } from '../routes/edits/shared/editsContext.js';
import { createReelsLibraryRouter } from '../routes/edits/subrouters/reelsLibraryRouter.js';
import createPipelineBRouter from '../pipeline-b/pipelineBRouter.js';

async function withServer(app, fn) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('Pipeline A reels library blocks shared default-creator/anon buckets and isolates User A from User B', async () => {
  const app = express();
  app.use(express.json());
  const stubStorage = {
    readFromR2: async () => null,
    writeToR2: async () => {},
  };
  const stubRequireAuth = async (req) => {
    const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (tok === 'token-admin') return { id: 'test-iso-admin-1' };
    if (tok === 'token-user-b') return { id: 'test-iso-user-b-1' };
    throw new Error('Invalid session');
  };
  const router = express.Router();
  const ctx = createEditsContext(router, { storageService: stubStorage, requireAuth: stubRequireAuth });
  app.use('/api', createReelsLibraryRouter(ctx));

  const cleanupIds = ['test-iso-admin-1', 'test-iso-user-b-1'];
  try {
    await withServer(app, async (baseUrl) => {
      // 1. Shared placeholder IDs (default-creator / anon / missing) MUST get empty [] and cannot write
      const rDefault = await fetch(`${baseUrl}/api/zeroedits/reels?userId=default-creator`, {
        headers: { 'x-user-id': 'default-creator' },
      }).then((r) => r.json());
      assert.equal(rDefault.success, true);
      assert.deepEqual(rDefault.data, []);
      assert.equal(rDefault.userId, null);

      const rAnonPut = await fetch(`${baseUrl}/api/zeroedits/reels`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-user-id': 'default-creator' },
        body: JSON.stringify({ userId: 'default-creator', reels: [{ id: 'r1', topic: 'leaked' }] }),
      });
      assert.equal(rAnonPut.status, 401);

      // 2. Admin saves a reel using Bearer token
      const rAdminPut = await fetch(`${baseUrl}/api/zeroedits/reels`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-admin',
          'x-user-id': 'test-iso-admin-1',
        },
        body: JSON.stringify({
          reels: [{ id: 'admin-reel-1', topic: 'Admin Secret Video', sparkCode: 'export default function R(){}' }],
        }),
      });
      assert.equal(rAdminPut.status, 200);

      // 3. User B tries to spoof Admin's x-user-id/query while authenticated as User B -> gets ONLY User B's reels ([])
      const rUserB = await fetch(`${baseUrl}/api/zeroedits/reels?userId=test-iso-admin-1`, {
        headers: {
          Authorization: 'Bearer token-user-b',
          'x-user-id': 'test-iso-admin-1',
        },
      }).then((r) => r.json());
      assert.equal(rUserB.success, true);
      assert.equal(rUserB.userId, 'test-iso-user-b-1');
      assert.deepEqual(rUserB.data, []);

      // 4. Admin sees their own reel
      const rAdminGet = await fetch(`${baseUrl}/api/zeroedits/reels`, {
        headers: { Authorization: 'Bearer token-admin' },
      }).then((r) => r.json());
      assert.equal(rAdminGet.success, true);
      assert.equal(rAdminGet.data.length, 1);
      assert.equal(rAdminGet.data[0].id, 'admin-reel-1');
      assert.equal(rAdminGet.data[0].ownerUserId, 'test-iso-admin-1');
    });
  } finally {
    for (const id of cleanupIds) {
      const f = path.join(process.cwd(), 'data', 'storybank', 'users', `${id}__zeroedits-reels.json`);
      fs.rmSync(f, { force: true });
    }
  }
});

test('Pipeline B status and preview enforce per-user run ownership', async () => {
  const app = express();
  app.use(express.json());
  const stubRequireAuth = async (req) => {
    const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (tok === 'token-admin') return { id: 'test-iso-admin-b' };
    if (tok === 'token-user-b') return { id: 'test-iso-user-b' };
    throw new Error('Invalid session');
  };
  app.use('/api/pipeline-b', createPipelineBRouter({ requireAuth: stubRequireAuth }));

  const runId = `run-b-iso-test-${Date.now()}`;
  const runDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', runId);
  fs.mkdirSync(runDir, { recursive: true });
  fs.writeFileSync(
    path.join(runDir, 'state.json'),
    JSON.stringify({
      runId,
      ownerUserId: 'test-iso-admin-b',
      status: 'completed',
      currentStage: 'PREVIEW_READY',
      progress: 100,
      editPlan: { runId, ownerUserId: 'test-iso-admin-b', title: 'Private Admin Cut' },
    }),
    'utf8'
  );

  try {
    await withServer(app, async (baseUrl) => {
      // User B cannot inspect Admin's Pipeline B run
      const rForbidden = await fetch(`${baseUrl}/api/pipeline-b/status/${runId}`, {
        headers: { Authorization: 'Bearer token-user-b' },
      });
      assert.equal(rForbidden.status, 403);

      // Unauthenticated caller cannot inspect Admin's Pipeline B run
      const rNoAuth = await fetch(`${baseUrl}/api/pipeline-b/status/${runId}`);
      assert.equal(rNoAuth.status, 403);

      // Admin can inspect their own run
      const rOwner = await fetch(`${baseUrl}/api/pipeline-b/status/${runId}`, {
        headers: { Authorization: 'Bearer token-admin' },
      });
      assert.equal(rOwner.status, 200);
      const body = await rOwner.json();
      assert.equal(body.success, true);
    });
  } finally {
    fs.rmSync(runDir, { recursive: true, force: true });
  }
});

