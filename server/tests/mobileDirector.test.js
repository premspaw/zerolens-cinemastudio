import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { directReference } from '../agents/cameraDirector.js';
import { mountLive } from '../agents/cameraDirectorLive.js';
import { mountMobileDirector } from '../routes/mobileDirector.js';
import createEditsRouter from '../routes/editsRoutes.js';

function makeHarness({ analyze, project = 'test-proj', location = 'us-central1', liveConnect } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zerolens-mobile-dir-'));
  const sessions = new Map();
  const app = express();
  app.use(express.json());
  const router = express.Router();
  const getSession = (id) => sessions.get(id);
  const updateSession = (id, changes) => {
    const next = { ...sessions.get(id), ...changes, updatedAt: new Date().toISOString() };
    sessions.set(id, next);
  };
  const sendTake = mountMobileDirector(router, {
    root,
    getSession,
    updateSession,
    analyze: analyze || (async () => ({ text: '{"cues":[]}', modelUsed: 'gemini-4-argon' })),
    project,
    location,
  });
  router.get('/script-session', (req, res) => {
    const id = req.query.session || req.query.sessionId;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,160}$/.test(id)) return res.status(400).json({ error: 'Session required' });
    const session = getSession(id);
    if (!session) return res.status(404).json({ error: 'Recording session not found' });
    if (session.expiresAt && Date.now() > session.expiresAt && !session.hasVideo) {
      return res.status(410).json({ error: 'This phone link expired. Open a fresh phone link from Script Room.' });
    }
    if (req.query.media === '1') return sendTake(session, res);
    const { mediaKey, creatorId, ...visible } = session;
    return res.json({ success: true, session: visible });
  });
  app.use('/api', router);
  return { root, sessions, app, liveConnect };
}

async function withServer(app, fn) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  try {
    return await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('directReference uses Aragon model, preserves beat order/timing, and validates cues', async () => {
  const seenModels = [];
  const beats = [
    { id: 1, spokenLine: 'नमस्ते दोस्तों', deliveryCue: 'Warm smile', durationSec: 3 },
    { id: 2, spokenLine: 'Watch this move', deliveryCue: 'Point left', durationSec: 5 },
  ];
  const cues = await directReference({
    beats,
    video: { mimetype: 'video/mp4', buffer: Buffer.from('fake-video') },
    analyze: async ({ preferredModels }) => {
      seenModels.push(...preferredModels);
      return {
        modelUsed: preferredModels[0],
        text: JSON.stringify({
          cues: [
            { instruction: 'कदम पीछे लें', pose: 'center', referenceMoment: '0-3s eye level', framing: 'chest up', delivery: 'steady' },
            { instruction: 'Raise your left hand', pose: 'raise-left', referenceMoment: '3-8s hand gesture', framing: 'waist up', delivery: 'punchy' },
          ],
        }),
      };
    },
  });
  assert.equal(seenModels[0], process.env.ARGON_MODEL || process.env.PRIMARY_MODEL || 'gemini-4-argon');
  assert.equal(cues.length, 2);
  assert.deepEqual(cues.map((c) => [c.start, c.end]), [[0, 3], [3, 8]]);
  assert.equal(cues[0].pose, 'center');
  assert.equal(cues[1].pose, 'raise-left');

  await assert.rejects(
    () => directReference({
      beats,
      video: { mimetype: 'video/mp4', buffer: Buffer.from('fake') },
      analyze: async () => ({ text: JSON.stringify({ cues: [{ instruction: 'Only one', pose: 'center', referenceMoment: '0-1s', framing: 'close', delivery: 'fast' }] }) }),
    }),
    /Invalid performance plan/
  );
});

test('Mobile director session lifecycle: status, take upload, media download, and expired link', async () => {
  const { root, sessions, app } = makeHarness();
  try {
    const sid = 'script-0123456789abcdef0123456789abcdef';
    sessions.set(sid, {
      sessionId: sid,
      creatorId: 'user-1',
      title: 'Test Script',
      beats: [{ id: 1, spokenLine: 'Line 1', deliveryCue: 'Smile', durationSec: 4 }],
      status: 'waiting_for_mobile',
      expiresAt: Date.now() + 60_000,
      cloudExpiresAt: Date.now() + 60_000,
    });

    await withServer(app, async (base) => {
      const missing = await fetch(`${base}/script-session?session=unknown-session-id`);
      assert.equal(missing.status, 404);

      const getRes = await fetch(`${base}/script-session?session=${sid}`);
      assert.equal(getRes.status, 200);
      const getJson = await getRes.json();
      assert.equal(getJson.session.title, 'Test Script');
      assert.equal('mediaKey' in getJson.session, false);
      assert.equal('creatorId' in getJson.session, false);

      const statusRes = await fetch(`${base}/mobile-director/status?session=${sid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'mobile_connected' }),
      });
      assert.equal(statusRes.status, 200);
      assert.equal(sessions.get(sid).status, 'mobile_connected');

      // Unsupported video format rejected cleanly
      const badForm = new FormData();
      badForm.append('video', new Blob(['oops'], { type: 'text/plain' }), 'bad.txt');
      const badRes = await fetch(`${base}/mobile-director/take?session=${sid}`, { method: 'POST', body: badForm });
      assert.equal(badRes.status, 415);

      // Valid 15s WebM take upload + media retrieval
      const goodForm = new FormData();
      goodForm.append('duration', '15');
      goodForm.append('video', new Blob([Buffer.from('webm-binary-payload')], { type: 'video/webm' }), 'take.webm');
      const takeRes = await fetch(`${base}/mobile-director/take?session=${sid}`, { method: 'POST', body: goodForm });
      assert.equal(takeRes.status, 200);

      const metaRes = await fetch(`${base}/script-session?sessionId=${sid}`);
      const meta = await metaRes.json();
      assert.equal(meta.session.status, 'completed');
      assert.equal(meta.session.hasVideo, true);
      assert.equal(meta.session.takeSeconds, 15);
      assert.equal(meta.session.videoFileName, 'phone-take.webm');
      assert.equal(meta.session.videoType, 'video/webm');

      const mediaRes = await fetch(`${base}/script-session?sessionId=${sid}&media=1`);
      assert.equal(mediaRes.status, 200);
      assert.match(mediaRes.headers.get('content-type') || '', /video\/webm/);
      assert.equal(await mediaRes.text(), 'webm-binary-payload');

      // Expired phone link returns 410
      const expiredSid = 'script-expired0000000000000000000000';
      sessions.set(expiredSid, {
        sessionId: expiredSid,
        creatorId: 'user-1',
        title: 'Expired Script',
        beats: [{ id: 1, spokenLine: 'Old line', durationSec: 4 }],
        expiresAt: Date.now() - 1000,
        cloudExpiresAt: Date.now() - 1000,
      });
      const expGet = await fetch(`${base}/script-session?session=${expiredSid}`);
      assert.equal(expGet.status, 410);
      const expTake = await fetch(`${base}/mobile-director/take?session=${expiredSid}`, { method: 'POST', body: goodForm });
      assert.equal(expTake.status, 410);
    });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('Recording still succeeds when Gemini Live is unavailable', async () => {
  const prevModel = process.env.MOBILE_DIRECTOR_LIVE_MODEL;
  delete process.env.MOBILE_DIRECTOR_LIVE_MODEL;
  const { root, sessions, app } = makeHarness({ project: '' });
  try {
    const sid = 'script-nolive000000000000000000000000';
    sessions.set(sid, {
      sessionId: sid,
      creatorId: 'user-2',
      title: 'No Live Script',
      beats: [{ id: 1, spokenLine: 'Keep rolling', durationSec: 4 }],
      expiresAt: Date.now() + 60_000,
      cloudExpiresAt: Date.now() + 60_000,
    });
    await withServer(app, async (base) => {
      const liveRes = await fetch(`${base}/mobile-director/live/start?session=${sid}`, { method: 'POST' });
      assert.equal(liveRes.status, 503);

      const form = new FormData();
      form.append('duration', '15');
      form.append('video', new Blob([Buffer.from('mp4-bytes')], { type: 'video/mp4' }), 'take.mp4');
      const takeRes = await fetch(`${base}/mobile-director/take?session=${sid}`, { method: 'POST', body: form });
      assert.equal(takeRes.status, 200);
      assert.equal(sessions.get(sid).videoFileName, 'phone-take.mp4');
    });
  } finally {
    if (prevModel !== undefined) process.env.MOBILE_DIRECTOR_LIVE_MODEL = prevModel;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('Reference coaching enforces signed-in cloud auth and validates cues on route', async () => {
  const { root, sessions, app } = makeHarness({
    analyze: async () => ({
      text: JSON.stringify({
        cues: [{ instruction: 'Hold still', pose: 'center', referenceMoment: '0-3s', framing: 'chest up', delivery: 'calm' }],
      }),
    }),
  });
  try {
    const anonSid = 'script-anon0000000000000000000000000';
    sessions.set(anonSid, {
      sessionId: anonSid,
      creatorId: null,
      title: 'Anon',
      beats: [{ id: 1, spokenLine: 'Hello', durationSec: 3 }],
      expiresAt: Date.now() + 60_000,
      cloudExpiresAt: Date.now() + 60_000,
    });
    const signedSid = 'script-signed00000000000000000000000';
    sessions.set(signedSid, {
      sessionId: signedSid,
      creatorId: 'creator-1',
      title: 'Signed',
      beats: [{ id: 1, spokenLine: 'Hello', durationSec: 3 }],
      expiresAt: Date.now() + 60_000,
      cloudExpiresAt: Date.now() + 60_000,
    });
    await withServer(app, async (base) => {
      const form = new FormData();
      form.append('video', new Blob([Buffer.from('mp4')], { type: 'video/mp4' }), 'ref.mp4');
      const anonRes = await fetch(`${base}/mobile-director/reference?session=${anonSid}`, { method: 'POST', body: form });
      assert.equal(anonRes.status, 403);

      const okRes = await fetch(`${base}/mobile-director/reference?session=${signedSid}`, { method: 'POST', body: form });
      assert.equal(okRes.status, 200);
      const okJson = await okRes.json();
      assert.equal(okJson.cues.length, 1);
      assert.equal(okJson.cues[0].instruction, 'Hold still');
      assert.equal(sessions.get(signedSid).performanceCues.length, 1);
    });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('Gemini Live rehearsal sends frame cue and closes cleanly before recording', async () => {
  const prevModel = process.env.MOBILE_DIRECTOR_LIVE_MODEL;
  process.env.MOBILE_DIRECTOR_LIVE_MODEL = 'gemini-live-2.5-flash-native-audio';
  let closed = false;
  let sentFrames = 0;
  const app = express();
  app.use(express.json());
  const router = express.Router();
  const sessions = new Map();
  const sid = 'script-live0000000000000000000000000';
  sessions.set(sid, {
    sessionId: sid,
    creatorId: 'creator-live',
    beats: [{ id: 1, spokenLine: 'Look at the lens', deliveryCue: 'Smile', durationSec: 4 }],
    expiresAt: Date.now() + 60_000,
    cloudExpiresAt: Date.now() + 60_000,
  });
  const known = (req, res, next) => { req.recordSession = req.query.session; next(); };
  const cloud = (req, res, next) => next();
  mountLive(router, {
    known,
    cloud,
    getSession: (id) => sessions.get(id),
    project: 'new-zerolens-api',
    location: 'us-central1',
    connect: async (options) => ({
      sendRealtimeInput: () => { sentFrames += 1; },
      sendClientContent: () => {
        options.callbacks.onmessage({ serverContent: { outputTranscription: { text: 'Step closer to center frame.' } } });
        options.callbacks.onmessage({ serverContent: { turnComplete: true } });
      },
      close: () => { closed = true; },
    }),
  });
  app.use('/api', router);
  try {
    await withServer(app, async (base) => {
      const startRes = await fetch(`${base}/mobile-director/live/start?session=${sid}`, { method: 'POST' });
      assert.equal(startRes.status, 200);

      const frameRes = await fetch(`${base}/mobile-director/live/frame?session=${sid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jpeg: '/9j/fakeframe', beatIndex: 0 }),
      });
      assert.equal(frameRes.status, 200);
      const frameJson = await frameRes.json();
      assert.equal(sentFrames, 1);
      assert.equal(frameJson.hint, 'Step closer to center frame.');

      const stopRes = await fetch(`${base}/mobile-director/live/stop?session=${sid}`, { method: 'POST' });
      assert.equal(stopRes.status, 200);
      assert.equal(closed, true);

      const afterStop = await fetch(`${base}/mobile-director/live/frame?session=${sid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jpeg: '/9j/fakeframe', beatIndex: 0 }),
      });
      assert.equal(afterStop.status, 410);
    });
  } finally {
    if (prevModel === undefined) delete process.env.MOBILE_DIRECTOR_LIVE_MODEL;
    else process.env.MOBILE_DIRECTOR_LIVE_MODEL = prevModel;
  }
});

test('createEditsRouter mounts /script-session and /mobile-director end-to-end', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', createEditsRouter({
    VERTEX_PROJECT_ID: 'new-zerolens-api',
    VERTEX_LOCATION: 'global',
    requireAuth: async () => ({ id: 'auth-user-1' }),
  }));
  const sid = `script-e2e-${Date.now().toString(16)}`;
  const sessionsFile = path.join(process.cwd(), 'data', 'storybank', 'whatsapp-sessions.json');
  try {
    await withServer(app, async (base) => {
      const postRes = await fetch(`${base}/script-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-token' },
        body: JSON.stringify({
          sessionId: sid,
          title: 'E2E Reel',
          beats: [{ id: 1, spokenLine: 'First line', deliveryCue: 'Smile', durationSec: 5 }],
          status: 'waiting_for_mobile',
        }),
      });
      assert.equal(postRes.status, 200);
      const postJson = await postRes.json();
      assert.equal(postJson.success, true);
      assert.equal('creatorId' in postJson.session, false);

      const takeForm = new FormData();
      takeForm.append('duration', '15');
      takeForm.append('video', new Blob([Buffer.from('mp4-e2e')], { type: 'video/mp4' }), 'take.mp4');
      const uploadRes = await fetch(`${base}/mobile-director/take?session=${sid}`, { method: 'POST', body: takeForm });
      assert.equal(uploadRes.status, 200);

      const mediaRes = await fetch(`${base}/script-session?sessionId=${sid}&media=1`);
      assert.equal(mediaRes.status, 200);
      assert.equal(await mediaRes.text(), 'mp4-e2e');
    });
  } finally {
    if (fs.existsSync(sessionsFile)) {
      try {
        const data = JSON.parse(fs.readFileSync(sessionsFile, 'utf8'));
        const takeKey = data[sid]?.mediaKey;
        if (takeKey) fs.rmSync(path.join(process.cwd(), 'data', 'storybank', 'mobile-takes', takeKey), { force: true });
        delete data[sid];
        fs.writeFileSync(sessionsFile, JSON.stringify(data, null, 2), 'utf8');
      } catch {}
    }
  }
});
