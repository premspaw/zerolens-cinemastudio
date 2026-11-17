import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAuthMdDocument, handleAuthMdRequest } from '../http/authMd.js';
import { MCP_ISSUER, MCP_RESOURCE, getOAuthMetadata } from '../mcp/auth/oauthHandler.js';

function createMockRes() {
    const headers = {};
    return {
        statusCode: 200,
        body: undefined,
        ended: false,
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
            this.ended = true;
            return this;
        },
        end() {
            this.ended = true;
            return this;
        }
    };
}

test('buildAuthMdDocument starts with H1 containing auth.md and documents discovery & registration', () => {
    const md = buildAuthMdDocument('https://zerolens.in/');
    const firstLine = md.split('\n')[0];
    assert.match(firstLine, /^# .*auth\.md/i);
    assert.match(md, /https:\/\/zerolens\.in\/\.well-known\/oauth-protected-resource/);
    assert.match(md, /https:\/\/zerolens\.in\/\.well-known\/oauth-authorization-server/);
    assert.match(md, /https:\/\/zerolens\.in\/api\/mcp\/auth\/register/);
    assert.match(md, /Authorization: Bearer/);
});

test('handleAuthMdRequest serves /auth.md as Markdown with x-markdown-tokens', () => {
    const getRes = createMockRes();
    handleAuthMdRequest({ method: 'GET' }, getRes);
    assert.equal(getRes.statusCode, 200);
    assert.equal(getRes.getHeader('content-type'), 'text/markdown; charset=utf-8');
    assert.ok(Number(getRes.getHeader('x-markdown-tokens')) > 0);
    assert.match(getRes.body, /^# ZeroLens auth\.md/);

    const headRes = createMockRes();
    handleAuthMdRequest({ method: 'HEAD' }, headRes);
    assert.equal(headRes.statusCode, 200);
    assert.equal(headRes.ended, true);
    assert.equal(headRes.body, undefined);
});

test('getOAuthMetadata includes matching issuer and complete agent_auth block', () => {
    const metadata = getOAuthMetadata();
    assert.equal(metadata.issuer, MCP_ISSUER);
    assert.equal(MCP_RESOURCE, `${MCP_ISSUER}/api/mcp`);

    assert.ok(metadata.agent_auth);
    assert.equal(metadata.agent_auth.skill, `${MCP_ISSUER}/auth.md`);
    assert.equal(metadata.agent_auth.register_uri, `${MCP_ISSUER}/api/mcp/auth/register`);
    assert.deepEqual(metadata.agent_auth.identity_types_supported, ['identity_assertion']);
    assert.deepEqual(metadata.agent_auth.identity_assertion, {
        assertion_types_supported: ['urn:ietf:params:oauth:token-type:id-jag'],
        credential_types_supported: ['bearer']
    });
});

