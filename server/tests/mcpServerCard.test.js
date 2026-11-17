import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMcpServerCard, handleMcpServerCardRequest } from '../http/mcpServerCard.js';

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

test('buildMcpServerCard conforms to SEP-1649 MCP Server Card requirements', () => {
    const card = buildMcpServerCard('https://zerolens.in/');
    assert.deepEqual(card.serverInfo, { name: 'zerolens-app', version: '2.0.0' });
    assert.equal(card.url, 'https://zerolens.in/api/mcp');
    assert.deepEqual(card.transport, {
        type: 'streamable-http',
        endpoint: '/api/mcp'
    });
    assert.deepEqual(card.capabilities, {
        tools: true,
        resources: true,
        prompts: true
    });
});

test('handleMcpServerCardRequest serves JSON at HTTP 200', () => {
    const res = createMockRes();
    handleMcpServerCardRequest({}, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.getHeader('content-type'), /^application\/json/i);
    assert.equal(res.body.serverInfo.name, 'zerolens-app');
    assert.equal(res.body.transport.endpoint, '/api/mcp');
    assert.equal(res.body.capabilities.tools, true);
});

