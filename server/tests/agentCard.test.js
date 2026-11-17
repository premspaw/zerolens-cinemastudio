import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAgentCard, handleAgentCardRequest } from '../http/agentCard.js';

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

test('buildAgentCard conforms to A2A discovery requirements', () => {
    const card = buildAgentCard('https://zerolens.in/');
    assert.equal(card.name, 'ZeroLens AI Studio');
    assert.ok(card.version);
    assert.ok(card.description);

    assert.ok(Array.isArray(card.supportedInterfaces) && card.supportedInterfaces.length > 0);
    for (const iface of card.supportedInterfaces) {
        assert.ok(iface.url.startsWith('https://zerolens.in/'));
        assert.ok(iface.protocolBinding);
        assert.ok(iface.protocolVersion);
    }

    assert.equal(typeof card.capabilities, 'object');
    assert.ok(Array.isArray(card.capabilities.extensions) && card.capabilities.extensions.length > 0);
    const ap2 = card.capabilities.extensions.find(
        (ext) => ext.uri === 'https://github.com/google-agentic-commerce/AP2/tree/v0.1.0'
    );
    assert.ok(ap2);
    assert.equal(ap2.required, true);
    assert.deepEqual(ap2.params, { roles: ['merchant'] });

    assert.ok(Array.isArray(card.skills) && card.skills.length > 0);
    for (const skill of card.skills) {
        assert.ok(skill.id);
        assert.ok(skill.name);
        assert.ok(skill.description);
    }
});

test('handleAgentCardRequest serves JSON at HTTP 200', () => {
    const res = createMockRes();
    handleAgentCardRequest({}, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.getHeader('content-type'), /^application\/json/i);
    assert.equal(res.body.name, 'ZeroLens AI Studio');
    assert.ok(Array.isArray(res.body.supportedInterfaces));
    assert.ok(Array.isArray(res.body.skills));
});

