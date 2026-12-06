import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import express from 'express';
import createVivixMayaVoiceRouter from '../routes/vivixMayaVoiceRoutes.js';

async function createFixture(t, handlers = {}) {
  const requests = [];
  const app = express();
  app.use(express.json());
  app.use(createVivixMayaVoiceRouter({
    requireAuth: async (req) => (req.get('x-test-user') ? { id: req.get('x-test-user') } : null),
  }, {
    apiKey: 'test-maya-key',
    skipFfmpeg: handlers.skipFfmpeg ?? true,
    fetchImpl: async (url, options = {}) => {
      requests.push({ url, method: options.method || 'GET', body: options.body });
      if (handlers.customFetch) {
        const res = await handlers.customFetch(url, options, requests);
        if (res) return res;
      }
      if (url.endsWith('/v1/files/audios')) {
        assert.equal(options.headers.Authorization, 'Bearer test-maya-key');
        return Response.json({ code: 0, message: 'success', data: { file_id: 'file_aud_test123' } });
      }
      if (url.endsWith('/v1/voices') && options.method === 'POST') {
        const parsed = JSON.parse(options.body);
        return Response.json({
          code: 0,
          message: 'success',
          data: { voice_id: 'voice_maya99', name: parsed.name, language: parsed.language || '' },
        });
      }
      if (url.endsWith('/v1/voices')) {
        return Response.json({
          code: 0,
          message: 'success',
          data: [{ voice_id: 'voice_maya99', name: 'Studio Host', language: 'en' }],
        });
      }
      if (url.endsWith('/v1/videos/generations')) {
        return Response.json({ code: 0, message: 'success', data: { video_id: 'vid_maya_1', status: 'queued', error_code: 0 } });
      }
      if (url.includes('/v1/videos/generations/')) {
        return Response.json({
          code: 0,
          message: 'success',
          data: { status: 'succeeded', playback_url: 'https://cdn.vivix.ai/maya-avatar.mp4' },
        });
      }
      if (handlers.fallback) return handlers.fallback(url, options);
      return Response.json({ code: 50001, message: 'unexpected' }, { status: 500 });
    },
  }));

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  return { baseUrl, requests };
}

test('MAYA Voice Clone uploads audio to /v1/files/audios, clones via /v1/voices, and lists cloned voices', async (t) => {
  const { baseUrl, requests } = await createFixture(t);

  const form = new FormData();
  form.append('name', 'Studio Host');
  form.append('file', new Blob([Buffer.from('RIFF....WAVEfmt ')], { type: 'audio/wav' }), 'sample.wav');

  const cloneResp = await fetch(`${baseUrl}/clone`, {
    method: 'POST',
    headers: { 'x-test-user': 'u1' },
    body: form,
  });
  assert.equal(cloneResp.status, 200);
  const cloned = await cloneResp.json();
  assert.equal(cloned.ok, true);
  assert.equal(cloned.voice.voice_id, 'voice_maya99');
  assert.equal(cloned.voice.provider, 'maya');
  assert.equal(requests.length, 2);
  // Auto-detect omits `language` from /v1/voices payload
  assert.equal('language' in JSON.parse(requests[1].body), false);

  const listResp = await fetch(`${baseUrl}/voices`);
  const listJson = await listResp.json();
  assert.equal(listJson.ok, true);
  assert.equal(listJson.clonedVoices.length, 1);
  assert.equal(listJson.clonedVoices[0].voice_id, 'voice_maya99');
});

test('MAYA Voice Clone retries with auto-detect when explicit language fails ASR transcription', async (t) => {
  let voiceCalls = 0;
  const { baseUrl } = await createFixture(t, {
    customFetch: async (url, options) => {
      if (url.endsWith('/v1/voices') && options.method === 'POST') {
        voiceCalls += 1;
        const parsed = JSON.parse(options.body);
        if (parsed.language === 'en') {
          return Response.json(
            { code: 20004, message: 'invalid parameter: the reference audio has no transcribable speech' },
            { status: 400 }
          );
        }
        return Response.json({
          code: 0,
          message: 'success',
          data: { voice_id: 'voice_auto_ok', name: parsed.name, language: '' },
        });
      }
      return null;
    },
  });

  const form = new FormData();
  form.append('name', 'Multilingual Host');
  form.append('language', 'en');
  form.append('file', new Blob([Buffer.from('RIFF....WAVEfmt ')], { type: 'audio/wav' }), 'sample.wav');

  const resp = await fetch(`${baseUrl}/clone`, {
    method: 'POST',
    headers: { 'x-test-user': 'u1' },
    body: form,
  });
  assert.equal(resp.status, 200);
  assert.equal(voiceCalls, 2);
  const json = await resp.json();
  assert.equal(json.voice.voice_id, 'voice_auto_ok');
});

test('MAYA FFmpeg normalizer produces clean 44-byte RIFF WAV for speech and rejects silent mic clips', async (t) => {
  const { baseUrl, requests } = await createFixture(t, { skipFfmpeg: false });

  // 1. Real speech WAV normalizes and clones cleanly
  const speechBuf = await fs.readFile('public/audio/test_tts.wav');
  const okForm = new FormData();
  okForm.append('name', 'Real Speech');
  okForm.append('file', new Blob([speechBuf], { type: 'audio/wav' }), 'test_tts.wav');
  const okResp = await fetch(`${baseUrl}/clone`, {
    method: 'POST',
    headers: { 'x-test-user': 'u1' },
    body: okForm,
  });
  assert.equal(okResp.status, 200);
  assert.equal(requests.length, 2);

  // 2. Purely silent 3-second WAV is caught locally with HTTP 400 before calling Vivix
  const sampleRate = 24000;
  const numSamples = sampleRate * 3;
  const silentWav = Buffer.alloc(44 + numSamples * 2);
  silentWav.write('RIFF', 0);
  silentWav.writeUInt32LE(36 + numSamples * 2, 4);
  silentWav.write('WAVEfmt ', 8);
  silentWav.writeUInt32LE(16, 16);
  silentWav.writeUInt16LE(1, 20);
  silentWav.writeUInt16LE(1, 22);
  silentWav.writeUInt32LE(sampleRate, 24);
  silentWav.writeUInt32LE(sampleRate * 2, 28);
  silentWav.writeUInt16LE(2, 32);
  silentWav.writeUInt16LE(16, 34);
  silentWav.write('data', 36);
  silentWav.writeUInt32LE(numSamples * 2, 40);

  const silentForm = new FormData();
  silentForm.append('name', 'Muted Mic');
  silentForm.append('file', new Blob([silentWav], { type: 'audio/wav' }), 'silent.wav');
  const silentResp = await fetch(`${baseUrl}/clone`, {
    method: 'POST',
    headers: { 'x-test-user': 'u1' },
    body: silentForm,
  });
  assert.equal(silentResp.status, 400);
  const silentJson = await silentResp.json();
  assert.match(silentJson.error, /silent|audible speech|muted/i);
  // Still 2 Vivix requests — silent clip never hit Vivix
  assert.equal(requests.length, 2);
});

test('MAYA Avatar submits vivix-a1 generation with cloned voice_id and polls playback_url', async (t) => {
  const { baseUrl } = await createFixture(t);

  const genResp = await fetch(`${baseUrl}/avatar-video`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-test-user': 'u1' },
    body: JSON.stringify({
      firstFrameImage: 'https://cdn.zerolens.in/host.png',
      dialogue: 'Welcome to ZeroLens Studio!',
      voiceId: 'voice_maya99',
      aspectRatio: '9:16',
    }),
  });
  assert.equal(genResp.status, 202);
  const gen = await genResp.json();
  assert.equal(gen.videoId, 'vid_maya_1');
  assert.equal(gen.engine, 'MAYA');

  const pollResp = await fetch(`${baseUrl}/avatar-video/${gen.videoId}`, {
    headers: { 'x-test-user': 'u1' },
  });
  const poll = await pollResp.json();
  assert.equal(poll.status, 'completed');
  assert.equal(poll.url, 'https://cdn.vivix.ai/maya-avatar.mp4');
});
