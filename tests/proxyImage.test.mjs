import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import express from 'express';
import createStorageRouter from '../server/routes/storageRoutes.js';

describe('Storage proxy-image streaming and security test', () => {
    let server;
    let baseUrl;

    before(() => {
        const app = express();
        app.use('/api', createStorageRouter({}));
        return new Promise((resolve) => {
            server = app.listen(0, '127.0.0.1', () => {
                const port = server.address().port;
                baseUrl = `http://127.0.0.1:${port}`;
                resolve();
            });
        });
    });

    after(() => {
        if (server) server.close();
    });

    it('successfully streams cdn.zerolens.in mp4 asset with 200/206 status', async () => {
        const testUrl = 'https://cdn.zerolens.in/landing/assets/uploaded_1783622487836.mp4';
        const res = await fetch(`${baseUrl}/api/proxy-image?url=${encodeURIComponent(testUrl)}&cors=1`, {
            headers: {
                Range: 'bytes=0-1024',
                Origin: 'http://localhost:5173'
            }
        });

        assert.strictEqual(res.status, 206, 'Should respond with 206 Partial Content for range request');
        assert.strictEqual(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
        assert.strictEqual(res.headers.get('content-type'), 'video/mp4');
        assert.strictEqual(res.headers.get('accept-ranges'), 'bytes');
        assert.ok(res.headers.get('content-range'), 'Should include Content-Range header');

        const arrayBuf = await res.arrayBuffer();
        assert.ok(arrayBuf.byteLength > 0, 'Should stream bytes');
    });

    it('rejects disallowed SSRF private IPs with 400 or 403', async () => {
        const privateUrl = 'http://127.0.0.1/secret.mp4';
        const res = await fetch(`${baseUrl}/api/proxy-image?url=${encodeURIComponent(privateUrl)}`);
        assert.ok([400, 403].includes(res.status), `Should block SSRF private IP attempts, got ${res.status}`);
    });

    it('rejects unallowed external domains with 403', async () => {
        const externalUrl = 'https://malicious-domain.xyz/attack.mp4';
        const res = await fetch(`${baseUrl}/api/proxy-image?url=${encodeURIComponent(externalUrl)}`);
        assert.strictEqual(res.status, 403, 'Should block unauthorized domains');
    });
});
