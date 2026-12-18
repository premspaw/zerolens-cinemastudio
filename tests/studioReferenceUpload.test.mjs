import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareStudioVideoRequest } from '../src/config/cinemaVideoEngines.js';

const options = { duration: 4, resolution: '480p', aspectRatio: '9:16', generateAudio: false,
  projectId: 'default', image_urls: ['blob:https://zerolens.in/local'] };
const upload = async (items, kind) => items.map((_, i) => `https://assets.example/${kind}/${i}`);

test('Studio stages local references and retains HappyWan Standard settings', async () => {
  const { path, body } = await prepareStudioVideoRequest('happywan-standard', 'Pan slowly', options, upload);
  assert.equal(path, '/api/magi2/generate');
  assert.deepEqual(body, { model: 'happywan-standard', mode: 'multi_reference', prompt: 'Pan slowly',
    images: ['https://assets.example/image/0'], duration: 4, resolution: '480p', aspect_ratio: '9:16',
    generate_audio: false, projectId: 'default' });
});

test('Studio rejects missing uploads and browser-only URLs before generation', async () => {
  for (const result of [[], options.image_urls]) {
    await assert.rejects(prepareStudioVideoRequest('magi-2', '', options, async () => result), /reattach/);
  }
});

test('Prime keeps clip timing and a subsequent text shot has no prior references', async () => {
  const { body } = await prepareStudioVideoRequest('happywan-prime', '', {
    ...options, video_urls: [{ url: 'blob:clip', duration: 3.5 }],
  }, upload);
  assert.deepEqual(body.videos, [{ url: 'https://assets.example/video/0', duration: 3.5 }]);
  const next = await prepareStudioVideoRequest('happywan-prime', 'City', { ...options, image_urls: [] }, upload);
  assert.equal(next.body.mode, 'text_to_video');
  assert.equal(next.body.images, undefined);
});

test('Studio stages opening and closing frames for Magic', async () => {
  const { body } = await prepareStudioVideoRequest('magi-2', 'Pan', {
    firstFrame: 'blob:a', lastFrame: 'blob:b',
  }, async ([url]) => ['https://assets.example/' + url.slice(5)]);
  assert.equal(body.mode, 'image_to_video');
  assert.equal(body.first_frame_image, 'https://assets.example/a');
  assert.equal(body.last_frame_image, 'https://assets.example/b');
});
