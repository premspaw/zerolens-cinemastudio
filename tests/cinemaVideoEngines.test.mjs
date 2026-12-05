import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCinemaVideoRequest, getFilmSettings, MAGIC_VIDEO_MODEL } from '../src/config/cinemaVideoEngines.js';
import { VIVIX_AUTO_MODEL_ID } from '../src/config/vivixVideo.js';

const settings = { sceneId: 'cinema_1', duration: 10, resolution: '1080p', aspectRatio: '16:9', generateAudio: false, projectId: 'default' };

test('Film sends prompt-only jobs to the Vivix endpoint with the Auto model', () => {
  const request = buildCinemaVideoRequest(VIVIX_AUTO_MODEL_ID, 'A slow coastal pan', settings);
  assert.deepEqual(JSON.parse(JSON.stringify(request)), {
    path: '/api/cinema/vivix/jobs',
    body: { sceneId: 'cinema_1', model: VIVIX_AUTO_MODEL_ID, duration: 10, resolution: '1080p', aspectRatio: '16:9', prompt: 'A slow coastal pan' },
  });
});

test('Magic sends prompt-only jobs to the Magi 2 text-to-video mode', () => {
  const request = buildCinemaVideoRequest(MAGIC_VIDEO_MODEL, 'A slow coastal pan', settings);
  assert.deepEqual(request, {
    path: '/api/magi2/generate',
    body: { mode: 'text_to_video', prompt: 'A slow coastal pan', duration: 10, resolution: '1080p', aspect_ratio: '16:9', generate_audio: false, projectId: 'default' },
  });
});

test('Film and Magic keep their own reference fields and prompt syntax', () => {
  const images = ['https://cdn.zerolens.in/ref.webp'];
  const film = buildCinemaVideoRequest(VIVIX_AUTO_MODEL_ID, 'An orbit around @image1', { ...settings, images });
  const magic = buildCinemaVideoRequest(MAGIC_VIDEO_MODEL, 'An orbit around @image1', { ...settings, images });
  assert.deepEqual(film.body.referenceImages, images);
  assert.equal(film.body.prompt, 'An orbit around reference image 1');
  assert.deepEqual(magic.body.images, images);
  assert.equal(magic.body.mode, 'multi_reference');
  assert.equal(magic.body.prompt, 'An orbit around @image1');
});

test('an unrecognized engine cannot fall through to Magic and Film keeps its own valid settings', () => {
  assert.throws(() => buildCinemaVideoRequest('unknown', 'A shot', settings), /supported Cinema engine/);
  assert.deepEqual(getFilmSettings({ duration: 8, resolution: '4k', aspectRatio: '21:9' }), {
    duration: 5, resolution: '720p', aspectRatio: '16:9',
  });
  assert.deepEqual(getFilmSettings({ duration: '15', resolution: '1440p', aspectRatio: '3:4' }), {
    duration: 15, resolution: '1440p', aspectRatio: '3:4',
  });
});
