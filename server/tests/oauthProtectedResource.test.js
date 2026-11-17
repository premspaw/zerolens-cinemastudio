import test from 'node:test';
import assert from 'node:assert/strict';
import { MCP_ISSUER, MCP_RESOURCE, getOAuthMetadata, getProtectedResourceMetadata, handleJwksGet } from '../mcp/auth/oauthHandler.js';
import { protectedResourceChallengeMiddleware } from '../mcp/auth/mcpAuthMiddleware.js';

test('getProtectedResourceMetadata conforms to RFC 9728 for root and /api/mcp resources', () => {
    const rootPrm = getProtectedResourceMetadata(MCP_ISSUER);
    const mcpPrm = getProtectedResourceMetadata();
    const asMeta = getOAuthMetadata();

    assert.equal(rootPrm.resource, MCP_ISSUER);
    assert.deepEqual(rootPrm.authorization_servers, [MCP_ISSUER]);
    assert.equal(mcpPrm.resource, MCP_RESOURCE);
    assert.deepEqual(mcpPrm.authorization_servers, [MCP_ISSUER]);
    assert.equal(mcpPrm.authorization_servers[0], asMeta.issuer);
    assert.ok(Array.isArray(mcpPrm.scopes_supported) && mcpPrm.scopes_supported.length > 0);
    assert.deepEqual(mcpPrm.bearer_methods_supported, ['header']);

    assert.equal(asMeta.authorization_endpoint, `${MCP_ISSUER}/api/mcp/auth/authorize`);
    assert.equal(asMeta.token_endpoint, `${MCP_ISSUER}/api/mcp/auth/token`);
    assert.equal(asMeta.jwks_uri, `${MCP_ISSUER}/api/mcp/auth/jwks.json`);
    assert.deepEqual(asMeta.grant_types_supported, ['authorization_code', 'refresh_token']);
    assert.deepEqual(asMeta.response_types_supported, ['code']);

    let jwksBody;
    const jwksRes = {
        setHeader() {},
        json(payload) {
            jwksBody = payload;
            return this;
        }
    };
    handleJwksGet({}, jwksRes);
    assert.deepEqual(jwksBody, { keys: [] });
});

test('protectedResourceChallengeMiddleware adds WWW-Authenticate resource_metadata on 401', () => {
    const headers = {};
    let writtenStatus;
    const res = {
        setHeader(name, value) {
            headers[name.toLowerCase()] = value;
        },
        getHeader(name) {
            return headers[name.toLowerCase()];
        },
        writeHead(statusCode) {
            writtenStatus = statusCode;
        }
    };

    let nextCalled = false;
    protectedResourceChallengeMiddleware({}, res, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, true);

    res.writeHead(401);
    assert.equal(writtenStatus, 401);
    assert.equal(
        res.getHeader('www-authenticate'),
        `Bearer resource_metadata="${MCP_ISSUER}/.well-known/oauth-protected-resource"`
    );
});

test('protectedResourceChallengeMiddleware preserves existing WWW-Authenticate header and ignores 200', () => {
    const headers = { 'www-authenticate': 'Bearer error="invalid_token"' };
    const res = {
        setHeader(name, value) {
            headers[name.toLowerCase()] = value;
        },
        getHeader(name) {
            return headers[name.toLowerCase()];
        },
        writeHead() {}
    };

    protectedResourceChallengeMiddleware({}, res, () => {});
    res.writeHead(401);
    assert.equal(res.getHeader('www-authenticate'), 'Bearer error="invalid_token"');

    const okHeaders = {};
    const okRes = {
        setHeader(name, value) {
            okHeaders[name.toLowerCase()] = value;
        },
        getHeader(name) {
            return okHeaders[name.toLowerCase()];
        },
        writeHead() {}
    };
    protectedResourceChallengeMiddleware({}, okRes, () => {});
    okRes.writeHead(200);
    assert.equal(okRes.getHeader('www-authenticate'), undefined);
});

