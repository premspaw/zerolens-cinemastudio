import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCinemaVideoRequest,
  getCinemaEngineCapabilities,
  getCinemaReferenceClipLimits,
  getFilmSettings,
  getHappyWanSettings,
  getMagicSettings,
  HAPPYWAN_MAX_REFERENCE_VIDEO_SECONDS,
  HAPPYWAN_VIDEO_MODEL,
  HAPPYWAN_STANDARD_VIDEO_MODEL,
  MAGIC_VIDEO_MODEL,
} from '../src/config/cinemaVideoEngines.js';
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
    body: {
      model: MAGIC_VIDEO_MODEL,
      mode: 'text_to_video',
      prompt: 'A slow coastal pan',
      duration: 10,
      resolution: '1080p',
      aspect_ratio: '16:9',
      generate_audio: false,
      projectId: 'default',
    },
  });
});

test('Magic caps 720p at 15s while 1080p reaches 30s', () => {
  assert.equal(getMagicSettings({ duration: 30, resolution: '720p' }).duration, 15);
  assert.equal(getMagicSettings({ duration: 30, resolution: '1080p' }).duration, 30);
  assert.equal(getMagicSettings({ duration: 45, resolution: '1080p' }).duration, 30);
  assert.equal(getMagicSettings({ duration: 2, resolution: '1080p' }).duration, 4);
});

test('HappyWan runs 1-45s at 480p/720p/1080p and never accepts 21:9', () => {
  assert.equal(getHappyWanSettings({ duration: 45, resolution: '480p' }).duration, 45);
  assert.equal(getHappyWanSettings({ duration: 90, resolution: '1080p' }).duration, 45);
  assert.equal(getHappyWanSettings({ duration: 20, resolution: '480p' }).resolution, '480p');
  assert.equal(getHappyWanSettings({ duration: 20, resolution: '1080p' }).resolution, '1080p');
  assert.equal(getHappyWanSettings({ duration: 20, aspectRatio: '21:9' }).aspectRatio, '16:9');
});

test('HappyWan derives its mode from the inputs that were attached', () => {
  const text = buildCinemaVideoRequest(HAPPYWAN_VIDEO_MODEL, 'A slow coastal pan', { ...settings });
  assert.equal(text.body.model, HAPPYWAN_VIDEO_MODEL);
  assert.equal(text.body.mode, 'text_to_video');
  assert.equal(text.body.resolution, '1080p');
  assert.equal(text.body.duration, 10);

  const framed = buildCinemaVideoRequest(HAPPYWAN_VIDEO_MODEL, 'A slow coastal pan', {
    ...settings, firstFrame: 'https://cdn.zerolens.in/first.webp',
  });
  assert.equal(framed.body.mode, 'image_to_video');
  assert.equal(framed.body.first_frame_image, 'https://cdn.zerolens.in/first.webp');

  const images = ['https://cdn.zerolens.in/ref.webp'];
  const referenced = buildCinemaVideoRequest(HAPPYWAN_VIDEO_MODEL, 'An orbit around @image1', { ...settings, images });
  assert.equal(referenced.body.mode, 'multi_reference');
  assert.deepEqual(referenced.body.images, images);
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

test('each engine declares the reference clip window the deck prints and the uploader enforces', () => {
  const maya = getCinemaReferenceClipLimits(VIVIX_AUTO_MODEL_ID);
  assert.deepEqual(maya, { minSeconds: 0, maxSeconds: 15, maxTotalSeconds: 20, label: 'Up to 15s' });

  const magic = getCinemaReferenceClipLimits(MAGIC_VIDEO_MODEL);
  assert.deepEqual(magic, { minSeconds: 2, maxSeconds: 30, maxTotalSeconds: 30.5, label: '2–30s' });

  // HappyWan follows its own 45s output ceiling instead of inheriting Magic's 30s window.
  const happy = getCinemaReferenceClipLimits(HAPPYWAN_VIDEO_MODEL);
  assert.deepEqual(happy, {
    minSeconds: 2,
    maxSeconds: HAPPYWAN_MAX_REFERENCE_VIDEO_SECONDS,
    maxTotalSeconds: HAPPYWAN_MAX_REFERENCE_VIDEO_SECONDS,
    label: '2–45s',
  });

  // An unknown engine must not blow up — it falls back to the Magic window.
  assert.deepEqual(getCinemaReferenceClipLimits('unknown-engine'), magic);
});

test('capabilities expose the very same clip window as the standalone helper', () => {
  const labels = {
    [VIVIX_AUTO_MODEL_ID]: 'MAYA',
    [MAGIC_VIDEO_MODEL]: 'Magic',
    [HAPPYWAN_STANDARD_VIDEO_MODEL]: 'HappyWan Standard',
    [HAPPYWAN_VIDEO_MODEL]: 'HappyWan Prime',
  };
  for (const engine of Object.keys(labels)) {
    const caps = getCinemaEngineCapabilities(engine);
    assert.deepEqual(caps.referenceClipLimits, getCinemaReferenceClipLimits(engine));
    assert.equal(caps.label, labels[engine]);
  }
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
