import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { createTemplateDispatch } from '../server/services/templateDispatch.js';

test('waiting job survives producer restart and completes on a separate worker', {
    skip: !process.env.TEST_TEMPLATE_REDIS_URL, timeout: 25000,
}, async t => {
    Object.assign(process.env, {
        REDIS_URL: process.env.TEST_TEMPLATE_REDIS_URL,
        HYBRID_TEMPLATE_QUEUE: 'bullmq',
        HYBRID_TEMPLATE_QUEUE_NAME: 'test-' + randomUUID(),
        HYBRID_TEMPLATE_SHARED_DIR: tmpdir(),
        HYBRID_TEMPLATE_ROLE: 'api',
        DISABLE_REDIS_QUEUES: '0',
    });
    const local = { getStats: () => ({ concurrency: 1, maxPerUser: 1, maxQueueSize: 3 }) };
    const producer = createTemplateDispatch(local, () => assert.fail('producer executed job'));
    let worker;
    t.after(async () => { await worker?.close(); await producer.close(); });
    for (let i = 0; i < 50 && !(await producer.getStats()).ready; i++) await sleep(100);
    const meta = { userKey: 'fixture', presetId: 'infinite_photo_zoom' };
    const data = { tmpDir: join(tmpdir(), 'zerolens-hybrid-123-abcdef01'), localFiles: [] };
    const job = await producer.enqueue(meta, data);
    await assert.rejects(producer.enqueue(meta, data), { status: 429 });
    await producer.close();
    process.env.HYBRID_TEMPLATE_ROLE = 'worker';
    worker = createTemplateDispatch(local, async ({ presetId }) => ({ presetId }));
    for (let i = 0; i < 100; i++) {
        const record = await worker.getJob(job.jobId);
        if (record?.status === 'completed') {
            assert.equal(record.result.presetId, meta.presetId);
            return;
        }
        await sleep(100);
    }
    assert.fail('worker failed to recover queued render');
});
