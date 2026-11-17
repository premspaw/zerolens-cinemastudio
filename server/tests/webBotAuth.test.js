import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
    buildHttpMessageSignaturesDirectory,
    handleHttpMessageSignaturesDirectoryRequest,
    resetWebBotAuthKeyCache,
    signWebBotAuthRequest,
    verifyWebBotAuthRequest
} from '../http/webBotAuth.js';

function createMockRes() {
    const headers = {};
    return {
        statusCode: 200,
        body: undefined,
        headers,
        setHeader(name, value) {
            headers[name.toLowerCase()] = value;
        },
        getHeader(name) {
            return headers[name.toLowerCase()];
        },
        status(code) {
            this.statusCode = code;
            return this;
        },
        send(payload) {
            this.body = payload;
            return this;
        }
    };
}

test('http-message-signatures-directory serves valid public Ed25519 JWKS', () => {
    const res = createMockRes();
    handleHttpMessageSignaturesDirectoryRequest({}, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.getHeader('content-type'), 'application/http-message-signatures-directory+json');
    assert.equal(res.getHeader('access-control-allow-origin'), '*');

    const jwks = JSON.parse(res.body);
    assert.ok(Array.isArray(jwks.keys) && jwks.keys.length >= 1);

    const [key] = jwks.keys;
    assert.equal(key.kty, 'OKP');
    assert.equal(key.crv, 'Ed25519');
    assert.equal(key.use, 'sig');
    assert.equal(key.alg, 'EdDSA');
    assert.ok(key.kid);
    assert.ok(key.x);
    assert.equal(key.d, undefined);
});

test('signWebBotAuthRequest attaches Signature-Agent, Signature-Input, and verifiable Signature', () => {
    const url = 'https://example.com/resource?foo=bar';
    const headers = signWebBotAuthRequest(url, {
        method: 'POST',
        agentOrigin: 'https://zerolens.in'
    });

    assert.equal(
        headers['Signature-Agent'],
        '"https://zerolens.in/.well-known/http-message-signatures-directory"'
    );
    assert.match(
        headers['Signature-Input'],
        /^sig1=\("@method" "@authority" "@path" "signature-agent"\);created=\d+;expires=\d+;keyid="[^"]+";alg="ed25519";tag="web-bot-auth"$/
    );
    assert.match(headers.Signature, /^sig1=:[A-Za-z0-9+/=]+:$/);

    const jwks = buildHttpMessageSignaturesDirectory();
    assert.equal(verifyWebBotAuthRequest(url, { method: 'POST', headers, jwk: jwks.keys[0] }), true);
    assert.equal(verifyWebBotAuthRequest(url, { method: 'GET', headers, jwk: jwks.keys[0] }), false);
});

test('supports pinned WEB_BOT_AUTH_PRIVATE_KEY env configuration', () => {
    const { privateKey } = crypto.generateKeyPairSync('ed25519');
    const pem = privateKey.export({ format: 'pem', type: 'pkcs8' });
    const prevKey = process.env.WEB_BOT_AUTH_PRIVATE_KEY;
    const prevKid = process.env.WEB_BOT_AUTH_KEY_ID;

    try {
        process.env.WEB_BOT_AUTH_PRIVATE_KEY = pem;
        process.env.WEB_BOT_AUTH_KEY_ID = 'zerolens-bot-2026';
        resetWebBotAuthKeyCache();

        const jwks = buildHttpMessageSignaturesDirectory();
        assert.equal(jwks.keys[0].kid, 'zerolens-bot-2026');
        const headers = signWebBotAuthRequest('https://example.com/check');
        assert.equal(verifyWebBotAuthRequest('https://example.com/check', { headers }), true);
    } finally {
        if (prevKey === undefined) delete process.env.WEB_BOT_AUTH_PRIVATE_KEY;
        else process.env.WEB_BOT_AUTH_PRIVATE_KEY = prevKey;
        if (prevKid === undefined) delete process.env.WEB_BOT_AUTH_KEY_ID;
        else process.env.WEB_BOT_AUTH_KEY_ID = prevKid;
        resetWebBotAuthKeyCache();
    }
});

