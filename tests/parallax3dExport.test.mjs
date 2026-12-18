// Run with node --experimental-test-module-mocks --test tests/parallax3dExport.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import express from 'express';
import ffmpeg from 'ffmpeg-static';

test('Parallax exports animated depth planes and refunds missing layers', {
    skip: typeof mock.module !== 'function' && 'Enable --experimental-test-module-mocks',
}, async t => {
    const root = mkdtempSync(join(tmpdir(), 'parallax-fixture-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    process.env.REELS_FFMPEG_PATH = ffmpeg;
    process.env.HYBRID_TEMPLATE_QUEUE = 'local';
    delete process.env.REDIS_URL;
    delete process.env.REDISHOST;
    delete process.env.UPSTASH_REDIS_URL;
    t.mock.module('../server/lib/vertexClient.js', {
        namedExports: { getVertexAccessToken: async () => 'fixture' },
    });
    const { renderParallax3dFrozen } = await import('../server/services/parallax3dFrozenRenderer.js');
    const { default: router } = await import('../server/routes/hybridTemplateRoutes.js');
    const makeLayer = source => execFileSync(ffmpeg, [
        '-v', 'error', '-f', 'lavfi', '-i', source, '-frames:v', '1', '-c:v', 'mjpeg', '-f', 'image2pipe', '-',
    ]);
    const bg = makeLayer('color=blue:s=720x1280');
    const fg = makeLayer('color=0x00ff00:s=720x1280,drawbox=270:380:180:520:red:fill');
    const input = join(root, 'input.jpg');
    writeFileSync(input, bg);
    const request = global.fetch;
    let rejectLayer = false;
    t.mock.method(global, 'fetch', async (_url, options) => {
        const parts = JSON.parse(options.body).contents[0].parts;
        assert.equal(parts[0].inlineData.mimeType, 'image/jpeg');
        const data = (parts[1].text.includes('green') ? fg : bg).toString('base64');
        return Response.json(rejectLayer ? {} : { candidates: [{ content: { parts: [{ inlineData: { data } }] } }] });
    });
    const output = await renderParallax3dFrozen({
        files: [{ path: input, mimeType: 'image/jpeg' }], outputDir: root,
    });
    const pixels = execFileSync(ffmpeg, [
        '-v', 'error', '-xerror', '-i', output.outputPath, '-vf', 'scale=108:192',
        '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-',
    ], { maxBuffer: 16e6 });
    assert.equal(pixels.length, 150 * 108 * 192 * 3);
    function left(frame) {
        for (let x = 0; x < 108; x++) {
            if (pixels[((frame * 192 + 96) * 108 + x) * 3] > 170) return x;
        }
        assert.fail('missing foreground');
    }
    assert.ok(left(112) - left(37) >= 4);
    assert.ok(Math.abs(left(149) - left(0)) <= 1);

    rejectLayer = true;
    const charges = [];
    const app = express();
    app.use(router({
        requireAuth: async () => ({ id: 'fixture' }),
        consumeCredits: async (_, amount) => charges.push(amount),
        refundCredits: async (_, amount) => charges.push(-amount),
    }));
    const server = app.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port;
    const form = new FormData();
    form.set('files', new Blob([bg], { type: 'image/jpeg' }), 'test.jpg');
    form.set('presetId', 'parallax_3d_frozen');
    form.set('creditCost', '4');
    const response = await request(base + '/render', { method: 'POST', body: form });
    assert.equal(response.status, 202);
    const { jobId } = await response.json();
    const job = await (await request(base + '/jobs/' + jobId + '?wait=1')).json();
    assert.equal(job.status, 'failed');
    assert.deepEqual(charges, [4, -4]);
});
