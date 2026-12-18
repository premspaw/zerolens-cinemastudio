import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import { HYBRID_EDIT_PRESETS_CLIENT as client } from '../src/components/templates/templatesConstants.js';
import { HYBRID_EDIT_PRESETS } from '../server/services/hybridTemplateRenderer.js';

process.env.HYBRID_TEMPLATE_QUEUE = 'local';
process.env.HYBRID_TEMPLATE_CONCURRENCY = '1';
process.env.HYBRID_TEMPLATE_MAX_PER_USER = '2';
delete process.env.REDIS_URL;
delete process.env.REDISHOST;
delete process.env.UPSTASH_REDIS_URL;
const { default: createRouter } = await import('../server/routes/hybridTemplateRoutes.js');
const { hybridTemplateQueue: queue } = await import('../server/services/hybridTemplateQueue.js');

test('all client and server slot limits match', async () => {
    for (const [id, preset] of Object.entries(HYBRID_EDIT_PRESETS)) {
        assert.equal(client[id].min_slots, preset.min_slots, id);
        assert.equal(client[id].max_slots, preset.max_slots, id);
        assert.equal(client[id].accept, preset.accept, id);
        assert.equal(client[id].slots.length, preset.max_slots, id);
    }
});

test('invalid photos and counts fail before charging or enqueueing', async t => {
    let charges = 0;
    const app = express();
    app.use(createRouter({ requireAuth: async () => ({ id: 'test' }), consumeCredits: async () => charges++ }));
    const server = app.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port;
    for (const [preset, count, type = 'image/jpeg'] of [
        ['infinite_photo_zoom', 1], ['infinite_photo_zoom', 7],
        ['memory_zoom_collage', 9], ['infinite_memory_zoom', 11],
        ['memory_grid_year_recap', 5], ['unknown', 2], ['constructor', 2],
        ['infinite_photo_zoom', 2, 'video/mp4'], ['infinite_photo_zoom', 2, 'image/png'],
    ]) {
        const form = new FormData();
        form.set('presetId', preset);
        form.set('creditCost', '2');
        for (let i = 0; i < count; i++) form.append('files', new Blob(['invalid'], { type }), 'test.jpg');
        const response = await fetch(url + '/render', { method: 'POST', body: form });
        assert.equal(response.status, 400, await response.text());
    }
    assert.equal(charges, 0);
    assert.equal(queue.getStats().trackedJobs, 0);
});

test('concurrency, per-user limit, failure recovery and result lookup', async () => {
    let release;
    const blocked = new Promise(resolve => { release = resolve; });
    const meta = { userKey: 'one' };
    const a = queue.enqueue(meta, async () => { await blocked; throw Error('expected'); });
    const b = queue.enqueue(meta, async () => 'done');
    assert.equal(b.status, 'queued');
    assert.throws(() => queue.enqueue(meta, async () => {}), { status: 429 });
    release();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal((await queue.getJob(a.jobId)).status, 'failed');
    assert.equal((await queue.getJob(b.jobId)).result, 'done');
    assert.equal(queue.getStats().activeCount, 0);
});
