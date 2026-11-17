import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAcpDiscovery, handleAcpDiscoveryRequest } from '../http/acpDiscovery.js';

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
        json(payload) {
            this.body = payload;
            return this;
        }
    };
}

test('buildAcpDiscovery conforms to ACP discovery requirements', () => {
    const doc = buildAcpDiscovery('https://zerolens.in/');
    assert.equal(doc.protocol.name, 'acp');
    assert.ok(typeof doc.protocol.version === 'string' && doc.protocol.version.length > 0);
    assert.match(doc.api_base_url, /^https?:\/\//);
    assert.ok(Array.isArray(doc.transports) && doc.transports.length > 0);
    assert.ok(Array.isArray(doc.capabilities?.services) && doc.capabilities.services.length > 0);
});

test('handleAcpDiscoveryRequest serves JSON at HTTP 200', () => {
    const res = createMockRes();
    handleAcpDiscoveryRequest({}, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.getHeader('content-type'), /^application\/json/i);
    assert.equal(res.body.protocol.name, 'acp');
    assert.ok(res.body.transports.includes('mcp'));
    assert.ok(res.body.capabilities.services.length > 0);
});
