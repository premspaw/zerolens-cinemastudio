import test from 'node:test';
import assert from 'node:assert/strict';
import { Jimp } from 'jimp';
import { NANO3_SHORTS } from '../../src/config/nano3Pricing.js';
import { createImageGenerationService } from '../services/imageGenerationService.js';
import { NANO_3, nano3Endpoint, nano3Config, nano3MaskParts, nano3Resolution } from '../services/nanoBanana3.js';

function setup(t, ok = true, output = 'ZmluYWw=') {
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (url, init) => {
        requests.push({ url, ...JSON.parse(init.body) });
        return Response.json({ candidates: [{ content: { parts: [
            { thought: true, inlineData: { data: 'c2tldGNo' } },
            { inlineData: { data: output } },
        ] } }] }, { status: ok ? 200 : 503 });
    });
    const service = createImageGenerationService({
        VERTEX_PROJECT_ID: 'test',
        resolveGoogleApiKey: async () => 'VERTEX_AI_CLIENT',
        getVertexToken: async () => 'mock',
        resolveImageForGemini: async data => ({ type: 'inline', data, mimeType: 'image/png' }),
        uploadImageToSupabase: async bytes => bytes,
    });
    const res = {
        status(code) { this.code = code; return this; },
        json(data) { this.body = data; },
    };
    const run = body => service.handleGoogle({ body: { model: NANO_3, prompt: 'test', ...body } }, res);
    return { requests, run, res };
}

test('Nano 3 uses global Vertex with the selected ratio, resolution and no sampling controls', async t => {
    const { requests, run, res } = setup(t);
    await run({ aspectRatio: '4:5', imageSize: '4K' });
    assert.equal(res.body.url.toString(), 'final');
    assert.equal(requests.length, 1);
    assert.match(requests[0].url, /locations\/global\/publishers\/google\/models\/gemini-nano-banana-3:generateContent$/);
    assert.deepEqual(requests[0].generationConfig, {
        maxOutputTokens: 65535,
        thinkingConfig: { thinkingLevel: 'MEDIUM' },
        responseModalities: ['TEXT', 'IMAGE'],
        imageConfig: { imageSize: '4K', aspectRatio: '4:5', imageOutputOptions: { mimeType: 'image/jpeg' } },
    });
    assert.equal(nano3Resolution({}), '1K');
});

test('NB3 prices use the requested export tier, including 3K from 4K', () => {
    for (const [quality, size, cost] of [
        ['low', '1K', 0.75], ['medium', '2K', 1], ['3k', '3K', 1.5], ['high', '4K', 1.25],
    ]) {
        assert.equal(nano3Resolution({ quality }), size);
        assert.equal(NANO3_SHORTS[nano3Resolution({ imageSize: size })], cost);
    }
});

test('3K requests one 4K render and saves a proportional 3072 px JPEG', async t => {
    const source = new Jimp({ width: 2304, height: 4096, color: 0x4287f5ff });
    const jpeg = await source.getBuffer('image/jpeg');
    const { requests, run, res } = setup(t, true, jpeg.toString('base64'));
    await run({ imageSize: '3K', aspectRatio: '9:16' });
    assert.equal(requests.length, 1);
    assert.equal(requests[0].generationConfig.imageConfig.imageSize, '4K');
    assert.equal(res.code, undefined, res.body.error);
    const saved = await Jimp.read(res.body.url);
    assert.equal(saved.mime, 'image/jpeg');
    assert.deepEqual([saved.width, saved.height], [1728, 3072]);
});

test('Nano 3 edits send the original image and leave the aspect ratio unset', async t => {
    const { requests, run } = setup(t);
    await run({ referenceImages: ['YQ=='], quality: 'medium' });
    const { generationConfig, contents } = requests[0];
    assert.equal(contents[0].parts[0].inlineData.data, 'YQ==');
    assert.equal(generationConfig.imageConfig.aspectRatio, undefined);
    assert.equal(generationConfig.imageConfig.imageSize, '2K');
});

test('Nano 3 failures do not substitute another model or region', async t => {
    const { requests, run, res } = setup(t, false);
    await run({});
    assert.equal(requests.length, 1);
    assert.equal(res.code, 503);
});

test('brush edits label the opaque base and matching binary mask', async () => {
    const png = async (width, color) => new Jimp({ width, height: 4, color }).getBuffer('image/png');
    const parts = await nano3MaskParts(await png(8, 0), await png(4, 0xffffffff));
    assert.deepEqual(parts.map(p => p.imageMetadata.referenceType), ['BASE_IMAGE', 'MASK']);
    for (const part of parts) {
        const img = await Jimp.read(Buffer.from(part.inlineData.data, 'base64'));
        assert.equal(img.width, 8);
        assert.equal(img.getPixelColor(0, 0), 0xffffffff);
    }
    assert.deepEqual(nano3Config().imageConfig, { imageOutputOptions: { mimeType: 'image/png' } });
});

test('Nano 3 keeps OAuth and express credentials separate', () => {
    const oauth = nano3Endpoint('demo', 'mock-token', 'mock-key');
    assert.match(oauth.url, /projects\/demo\/locations\/global/);
    assert.equal(oauth.headers.Authorization, 'Bearer mock-token');
    assert.equal(oauth.headers['x-goog-api-key'], undefined);
    const express = nano3Endpoint('demo', null, 'mock-key');
    assert.equal(express.url, 'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-nano-banana-3:generateContent');
    assert.equal(express.headers['x-goog-api-key'], 'mock-key');
    assert.equal(express.headers.Authorization, undefined);
    assert.throws(() => nano3Endpoint('demo', null, ''), /credentials/);
});
