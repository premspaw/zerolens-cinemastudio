import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildX402Routes,
    createX402PaymentMiddleware,
    getX402Config,
    handleX402DiscoveryRequest
} from '../http/x402Payments.js';

function createMockExpressRes() {
    const headers = {};
    return {
        statusCode: 200,
        body: undefined,
        headers,
        header(name, value) {
            headers[name.toLowerCase()] = value;
            return this;
        },
        setHeader(name, value) {
            headers[name.toLowerCase()] = value;
        },
        getHeader(name) {
            return headers[name.toLowerCase()];
        },
        getHeaders() {
            return headers;
        },
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(payload) {
            this.body = payload;
            return this;
        },
        send(payload) {
            this.body = payload;
            return this;
        }
    };
}

test('getX402Config validates EVM payTo address and fails closed when unset', () => {
    assert.equal(getX402Config({}).configured, false);
    assert.equal(getX402Config({ X402_PAY_TO: 'not-an-address' }).configured, false);

    const valid = getX402Config({
        X402_PAY_TO: '0x1111111111111111111111111111111111111111',
        X402_NETWORK: 'eip155:8453',
        X402_FACILITATOR_URL: 'https://x402.org/facilitator'
    });
    assert.equal(valid.configured, true);
    assert.equal(valid.network, 'eip155:8453');
});

test('unconfigured x402 middleware passes non-x402 routes and returns 503 for /api/x402/*', () => {
    const middleware = createX402PaymentMiddleware({ env: {} });

    let nextCalled = false;
    middleware({ path: '/api/health', method: 'GET' }, createMockExpressRes(), () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, true);

    const x402Res = createMockExpressRes();
    middleware({ path: '/api/x402/studio', method: 'GET' }, x402Res, () => {});
    assert.equal(x402Res.statusCode, 503);
    assert.equal(x402Res.body.error, 'x402_not_configured');
});

test('configured @x402/express middleware returns HTTP 402 with payment requirements', async () => {
    const payTo = '0x1111111111111111111111111111111111111111';
    const routes = buildX402Routes({ payTo, network: 'eip155:84532', price: '$0.01' });
    assert.ok(routes['GET /api/x402/studio']);
    assert.ok(routes['POST /api/x402/quote']);

    const mockFacilitator = {
        async getSupported() {
            return {
                kinds: [{ x402Version: 2, scheme: 'exact', network: 'eip155:84532' }],
                extensions: [],
                signers: {}
            };
        },
        async verify() {
            return { isValid: false, invalidReason: 'missing_payment' };
        },
        async settle() {
            return { success: false };
        }
    };

    const middleware = createX402PaymentMiddleware({
        env: {
            X402_PAY_TO: payTo,
            X402_NETWORK: 'eip155:84532',
            X402_FACILITATOR_URL: 'https://x402.org/facilitator'
        },
        facilitatorClient: mockFacilitator,
        syncFacilitatorOnStart: true
    });

    const res = createMockExpressRes();
    const req = {
        method: 'GET',
        path: '/api/x402/studio',
        originalUrl: '/api/x402/studio',
        protocol: 'https',
        headers: { host: 'zerolens.in', accept: 'application/json' },
        query: {},
        header(name) {
            return this.headers[name.toLowerCase()];
        }
    };

    await middleware(req, res, () => {});

    assert.equal(res.statusCode, 402);
    const paymentRequiredHeader = res.getHeader('payment-required');
    assert.ok(paymentRequiredHeader, 'Expected PAYMENT-REQUIRED header on 402 response');
    const decoded = JSON.parse(Buffer.from(paymentRequiredHeader, 'base64').toString('utf8'));
    assert.equal(decoded.x402Version, 2);
    assert.ok(Array.isArray(decoded.accepts) && decoded.accepts.length > 0);
    assert.equal(decoded.accepts[0].payTo, payTo);
    assert.equal(decoded.accepts[0].network, 'eip155:84532');
});

test('handleX402DiscoveryRequest reflects env configuration', () => {
    const prevPayTo = process.env.X402_PAY_TO;
    try {
        delete process.env.X402_PAY_TO;
        const unconfRes = createMockExpressRes();
        handleX402DiscoveryRequest({}, unconfRes);
        assert.equal(unconfRes.statusCode, 503);

        process.env.X402_PAY_TO = '0x1111111111111111111111111111111111111111';
        const okRes = createMockExpressRes();
        handleX402DiscoveryRequest({}, okRes);
        assert.equal(okRes.statusCode, 200);
        assert.equal(okRes.body.x402Version, 2);
        assert.equal(okRes.body.payTo, '0x1111111111111111111111111111111111111111');
        assert.equal(okRes.body.services.length, 2);
    } finally {
        if (prevPayTo === undefined) delete process.env.X402_PAY_TO;
        else process.env.X402_PAY_TO = prevPayTo;
    }
});
