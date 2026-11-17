import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUcpDiscovery, handleUcpDiscoveryRequest } from '../http/ucpDiscovery.js';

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

test('buildUcpDiscovery includes protocol_version, services, capabilities, endpoints, and ucp envelope', () => {
    const doc = buildUcpDiscovery('https://zerolens.in/');
    assert.equal(doc.protocol_version, '2026-01-23');
    assert.ok(doc.services?.['dev.ucp.shopping']?.length > 0);
    assert.ok(doc.capabilities?.['dev.ucp.shopping.checkout']?.length > 0);
    assert.equal(doc.endpoints.mcp, 'https://zerolens.in/api/mcp');
    assert.equal(doc.endpoints.openapi, 'https://zerolens.in/openapi.json');
    assert.equal(doc.ucp.version, '2026-01-23');
});

test('handleUcpDiscoveryRequest serves JSON at HTTP 200', () => {
    const res = createMockRes();
    handleUcpDiscoveryRequest({}, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.getHeader('content-type'), /^application\/json/i);
    assert.ok(res.body.protocol_version);
    assert.ok(res.body.services);
    assert.ok(res.body.capabilities);
    assert.ok(res.body.endpoints);
});
