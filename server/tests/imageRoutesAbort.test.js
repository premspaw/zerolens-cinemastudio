import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import createImageRouter from '../routes/imageRoutes.js';
import { createImageGenerationService } from '../services/imageGenerationService.js';
import { ImageGenerationQueue } from '../lib/imageGenerationQueue.js';

function startTestServer(router) {
    const app = express();
    app.use(express.json());
    app.use('/api', router);
    return new Promise((resolve) => {
        const server = http.createServer(app);
        server.listen(0, '127.0.0.1', () => {
            const addr = server.address();
            resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
        });
    });
}

test('POST /api/generate-image attaches _generationSignal, aborts upstream cleanly on client cancel, and refunds credits', async () => {
    const refunds = [];
    const charges = [];
    let observedAbort = false;
    let upstreamStartedResolve;
    const upstreamStarted = new Promise((r) => { upstreamStartedResolve = r; });

    const router = createImageRouter({
        requireAuth: async () => ({ id: 'user-cancel-test', email: 'test@example.com' }),
        claimOrCreateSpend: async (uid, amount, reason) => {
            charges.push({ uid, amount, reason });
        },
        refundCredits: async (uid, amount, reason) => {
            refunds.push({ uid, amount, reason });
        },
        handleGoogle: async (req) => {
            assert.ok(req._generationSignal instanceof AbortSignal, 'Expected _generationSignal on req');
            upstreamStartedResolve();
            await new Promise((resolve) => {
                if (req._generationSignal.aborted) {
                    observedAbort = true;
                    return resolve();
                }
                req._generationSignal.addEventListener('abort', () => {
                    observedAbort = true;
                    resolve();
                }, { once: true });
            });
        },
        handleOpenAI: async () => {},
        openaiChat: async () => '{}',
        geminiService: null,
        resolveGoogleApiKey: () => 'test',
        getVertexToken: async () => null,
        VERTEX_PROJECT_ID: 'test-proj',
        VERTEX_LOCATION: 'global',
        supabaseAdmin: {
            from: () => ({
                select: () => ({
                    eq: () => ({
                        maybeSingle: async () => ({ data: { tier: 'PRO', role: 'user', shorts_balance: 100 } })
                    })
                })
            })
        },
    });

    const { server, baseUrl } = await startTestServer(router);
    try {
        const clientController = new AbortController();
        const reqPromise = fetch(`${baseUrl}/api/generate-image`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: clientController.signal,
            body: JSON.stringify({
                model: 'nano-banana-2',
                prompt: 'Test cancel propagation',
                creditReason: 'image_template_remix',
            }),
        }).catch((err) => err);

        await upstreamStarted;
        clientController.abort();
        const result = await reqPromise;
        assert.equal(result.name, 'AbortError');

        // Give server close listener a tick to fire abort & refund
        await new Promise((r) => setTimeout(r, 80));

        assert.equal(observedAbort, true, 'Upstream handleGoogle signal must abort when client cancels');
        assert.equal(charges.length, 1);
        assert.equal(refunds.length, 1);
        assert.equal(refunds[0].amount, 1);
        assert.equal(refunds[0].reason, 'image_template_remix_refund');
    } finally {
        await new Promise((r) => server.close(r));
    }
});

test('POST /api/generate-image auto-refunds credits when Google handler returns HTTP 503 error', async () => {
    const refunds = [];
    const router = createImageRouter({
        requireAuth: async () => ({ id: 'user-err-test', email: 'test@example.com' }),
        claimOrCreateSpend: async () => {},
        refundCredits: async (uid, amount, reason) => {
            refunds.push({ uid, amount, reason });
        },
        handleGoogle: async (_req, res) => {
            return res.status(503).json({ error: 'Upstream unavailable' });
        },
        handleOpenAI: async () => {},
        openaiChat: async () => '{}',
        geminiService: null,
        resolveGoogleApiKey: () => 'test',
        getVertexToken: async () => null,
        VERTEX_PROJECT_ID: 'test-proj',
        VERTEX_LOCATION: 'global',
        supabaseAdmin: {
            from: () => ({
                select: () => ({
                    eq: () => ({
                        maybeSingle: async () => ({ data: { tier: 'PRO', role: 'user', shorts_balance: 100 } })
                    })
                })
            })
        },
    });

    const { server, baseUrl } = await startTestServer(router);
    try {
        const resp = await fetch(`${baseUrl}/api/generate-image`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: 'nano-banana-2',
                prompt: 'Test failure refund',
                creditReason: 'image_template_remix',
            }),
        });
        assert.equal(resp.status, 503);
        assert.equal(refunds.length, 1);
        assert.equal(refunds[0].amount, 1);
        assert.equal(refunds[0].reason, 'image_template_remix_refund');
    } finally {
        await new Promise((r) => server.close(r));
    }
});

test('imageGenerationService strips Vertex-only fields for AI Studio and exits early on aborted signal', async () => {
    const svc = createImageGenerationService({
        GoogleGenAI: class {},
        Jimp: {},
        fetchAllowedProxyResource: async () => { throw new Error('unused'); },
        getOpenAIClient: () => ({}),
        resolveGoogleApiKey: async () => 'test-studio-key',
        getVertexToken: async () => null,
        VERTEX_KEY: null,
        VERTEX_PROJECT_ID: 'proj',
        VERTEX_LOCATION: 'global',
        resolveImageForGemini: async () => null,
        resolveFrameUri: async () => null,
        handleKling: async () => {},
        handleKieVeo: async () => {},
        uploadImageToSupabase: async () => 'https://cdn.zerolens.in/test.png',
    });

    const sanitized = svc.sanitizeAIStudioPayload({
        contents: [],
        generationConfig: {
            imageConfig: { aspectRatio: '9:16', imageSize: '2K', outputMimeType: 'image/jpeg', personGeneration: 'ALLOW_ALL' },
            thinkingConfig: { thinkingLevel: 'MEDIUM' },
        },
    }, 'gemini-2.5-flash-image');

    assert.equal(sanitized.generationConfig.imageConfig.outputMimeType, undefined);
    assert.equal(sanitized.generationConfig.imageConfig.personGeneration, undefined);
    assert.equal(sanitized.generationConfig.thinkingConfig, undefined);
    assert.equal(sanitized.generationConfig.imageConfig.aspectRatio, '9:16');

    const ac = new AbortController();
    ac.abort(new Error('Client cancelled image generation'));
    let capturedStatus = null;
    let capturedBody = null;
    const mockRes = {
        headersSent: false,
        writableEnded: false,
        status(code) { capturedStatus = code; return this; },
        json(body) { capturedBody = body; return body; },
    };
    await svc.handleGoogle({ _generationSignal: ac.signal, body: { model: 'nano-banana-2', prompt: 'hi' } }, mockRes);
    assert.equal(capturedStatus, 499);
    assert.equal(capturedBody?.code, 'generation_cancelled');
});

test('ImageGenerationQueue enforces per-user concurrency, fair scheduling, cancel-in-queue eviction, and 429 backpressure', async () => {
    const queue = new ImageGenerationQueue({
        maxConcurrent: 2,
        maxPerUser: 1,
        maxWaiting: 1,
        waitTimeoutMs: 5000,
    });

    let releaseU1First;
    const u1FirstGate = new Promise((r) => { releaseU1First = r; });
    const started = [];

    const p1 = queue.run(async () => {
        started.push('u1-1');
        await u1FirstGate;
        return 'ok-1';
    }, { userId: 'u1' });

    // u1 second request must wait (maxPerUser = 1) even though maxConcurrent = 2
    const cancelAc = new AbortController();
    const p2 = queue.run(async () => {
        started.push('u1-2');
        return 'ok-2';
    }, { userId: 'u1', signal: cancelAc.signal });

    // u2 first request runs immediately in the 2nd global slot (fairness!)
    const p3 = queue.run(async () => {
        started.push('u2-1');
        return 'ok-3';
    }, { userId: 'u2' });

    await p3;
    assert.deepEqual(started, ['u1-1', 'u2-1']);
    assert.equal(queue.getStats().waiting, 1);

    // Queue is at maxWaiting=1 -> another u1 request gets 429 queue_full
    await assert.rejects(
        () => queue.run(async () => 'should-not-run', { userId: 'u1' }),
        (err) => err.status === 429 && err.code === 'queue_full'
    );

    // Cancelling p2 while queued immediately evicts it without running
    cancelAc.abort();
    await assert.rejects(() => p2, (err) => err.status === 499 && err.code === 'generation_cancelled');
    assert.equal(queue.getStats().waiting, 0);
    assert.equal(queue.getStats().cancelledInQueue, 1);

    releaseU1First();
    assert.equal(await p1, 'ok-1');
    assert.equal(queue.getStats().active, 0);
    assert.equal(queue.getStats().completed, 2);
});
