import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { uploadMissingPhoneParts } from '../../src/features/ZeroEdits/lib/phoneMultipart.js';
import { mountMobileTakeUpload } from '../routes/mobileTakeUpload.js';
import createPipelineBRouter from '../pipeline-b/pipelineBRouter.js';
import { globalPipelineBQueue } from '../pipeline-b/queue/jobQueue.js';

const MiB = 1024 ** 2;

async function harness(t, creatorId = 'creator') {
  const app = express();
  app.use(express.json());
  const session = { creatorId };
  const parts = new Map();
  let storedSize;
  let completions = 0;
  let base;
  const storage = {
    isReelsPrivateR2Configured: () => true,
    startPhoneMultipart: async () => { parts.clear(); return randomUUID(); },
    abortPhoneMultipart: async () => parts.clear(),
    signPhonePart: async (_, number) => base + '/storage/' + number,
    listPhoneParts: async () => {
      if (storedSize !== undefined) throw Object.assign(new Error(), { name: 'NoSuchUpload' });
      return [...parts.values()].sort((a, b) => a.PartNumber - b.PartNumber);
    },
    completePhoneMultipart: async (_, ordered) => {
      assert.deepEqual(ordered, [...parts.values()].map(({ PartNumber, ETag }) => ({ PartNumber, ETag })));
      storedSize = [...parts.values()].reduce((sum, part) => sum + part.Size, 0);
      completions++;
    },
    headPrivateR2Object: async () => ({ ContentLength: storedSize }),
    downloadPrivateR2ToFile: async () => { throw Error('The API request must not fetch the recording before enqueue'); },
  };
  const getSession = sid => sid === 'phone' ? session : undefined;
  mountMobileTakeUpload(app, {
    known: (req, res, next) => { req.recordSession = 'phone'; next(); },
    getSession, updateSession: (_, change) => Object.assign(session, change), storage,
  });
  app.put('/storage/:part', async (req, res) => {
    const digest = createHash('md5');
    let size = 0;
    for await (const buf of req) { size += buf.length; digest.update(buf); }
    const number = Number(req.params.part);
    parts.set(number, { PartNumber: number, Size: size, ETag: digest.digest('hex') });
    res.sendStatus(200);
  });
  app.use('/pipeline-b', createPipelineBRouter({ storageService: storage, mobileDirectorCtx: { getSession } }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
  t.after(() => new Promise(resolve => server.close(resolve)));
  const post = async (url, body) => {
    const response = await fetch(base + url, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });
    return { status: response.status, data: await response.json().catch(() => null) };
  };
  return { session, storage, post, completions: () => completions,
    prepare: body => post('/mobile-director/take/prepare', body),
    finish: nonce => post('/mobile-director/take/finish', { nonce }) };
}

test('oversize phone upload resumes at the missing part and passes one private reference to AI Edit', async t => {
  const h = await harness(t);
  const nonce = randomUUID();
  const payload = { size: 108 * MiB + 123, type: 'video/mp4', duration: 180, nonce };
  const plan = (await h.prepare(payload)).data;
  assert.equal(plan.partBytes, 8 * MiB);
  assert.equal(plan.missing.length, 14);
  const blob = new Blob([Buffer.alloc(payload.size, 9)], { type: payload.type });
  const first = plan.missing[0];
  await fetch(first.url, { method: 'PUT', body: blob.slice(0, plan.partBytes) });
  assert.equal((await h.finish(nonce)).status, 409);
  assert.equal(h.session.hasVideo, undefined);
  const resumed = (await h.prepare(payload)).data;
  assert.deepEqual(resumed.missing.map(part => part.number), plan.missing.slice(1).map(part => part.number));
  const progress = [];
  await uploadMissingPhoneParts(blob, resumed, value => progress.push(value));
  assert.ok(progress[0] > 0);
  assert.equal(progress.at(-1), 100);
  assert.equal((await h.finish(nonce)).data.privateTake, true);
  assert.equal((await h.finish(nonce)).data.complete, true);
  assert.equal(h.completions(), 1);
  assert.equal((await h.prepare({ ...payload, nonce: randomUUID() })).status, 409);
  assert.equal(h.session.takeSeconds, 180);
  assert.match(h.session.mediaKey, /^zeroedits\/uploads\/phone\/[\w-]+\.mp4$/);
  let job;
  t.mock.method(globalPipelineBQueue, 'enqueueJob', async input => {
    job = input;
    return { status: 'QUEUED', currentStage: 'WAITING_IN_QUEUE' };
  });
  const response = await h.post('/pipeline-b/upload', { phoneSession: 'phone', script: 'Test line' });
  assert.equal(response.data.success, true);
  assert.equal(job.privateSourceKey, h.session.mediaKey);
  assert.equal(job.cloudVideoUrl, '');
  assert.equal(job.userScript, 'Test line');
  t.after(() => fs.rm(path.dirname(job.videoPath), { recursive: true, force: true }));
  await assert.rejects(job.runnerFn(() => {}), /before enqueue/);
  await assert.rejects(fs.stat(job.videoPath + '.partial'), { code: 'ENOENT' });
  assert.equal(response.data.videoUrl.includes(h.session.mediaKey), false);
  assert.equal((await h.post('/pipeline-b/upload', { r2Key: h.session.mediaKey })).status, 403);
});

test('invalid takes are rejected, replaced takes cannot commit, and a lost completion receipt can be recovered', async t => {
  const h = await harness(t);
  const payload = { size: 3, type: 'video/webm', duration: 1, nonce: randomUUID() };
  assert.equal((await h.prepare({ ...payload, size: 513 * MiB })).status, 413);
  assert.equal((await h.prepare({ ...payload, type: 'text/plain' })).status, 400);
  await h.prepare(payload);
  assert.equal((await h.prepare({ ...payload, size: 4 })).status, 409);
  const next = { ...payload, nonce: randomUUID() };
  const plan = (await h.prepare(next)).data;
  assert.equal((await h.finish(payload.nonce)).status, 409);
  await fetch(plan.missing[0].url, { method: 'PUT', body: Buffer.from('abc') });
  const head = h.storage.headPrivateR2Object;
  h.storage.headPrivateR2Object = async () => { throw new Error('Transient storage timeout'); };
  assert.equal((await h.finish(next.nonce)).status, 502);
  assert.equal(h.session.hasVideo, undefined);
  h.storage.headPrivateR2Object = head;
  assert.equal((await h.prepare(next)).data.complete, true);
  assert.equal(h.completions(), 1);
  assert.equal(h.session.videoFileName, 'phone-take.webm');
});

test('legacy recording sessions retain their original upload limit', async t => {
  const h = await harness(t, null);
  assert.deepEqual((await h.prepare({})).data, { legacy: true, maxBytes: 100 * MiB });
  h.session.creatorId = 'creator';
  h.storage.isReelsPrivateR2Configured = () => false;
  assert.deepEqual((await h.prepare({})).data, { legacy: true, maxBytes: 100 * MiB });
});
