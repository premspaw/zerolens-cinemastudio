import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
    MCP_ISSUER,
    MCP_RESOURCE,
    getOAuthMetadata,
    getProtectedResourceMetadata,
    handleJwksGet,
    handleAuthorizeGet,
    handleAuthorizePost,
    handleTokenPost,
    verifyAccessToken,
} from '../mcp/auth/oauthHandler.js';
import { protectedResourceChallengeMiddleware } from '../mcp/auth/mcpAuthMiddleware.js';
import { generateOpenAPISpec } from '../mcp/openapiSpec.js';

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

test('OAuth supports confidential provided client without PKCE, trailing-slash resources, and padded S256', async () => {
    const prev = {
        ZEROLENS_MCP_SECRET: process.env.ZEROLENS_MCP_SECRET,
        OPENAI_APP_CLIENT_ID: process.env.OPENAI_APP_CLIENT_ID,
        OPENAI_APP_CLIENT_SECRET: process.env.OPENAI_APP_CLIENT_SECRET,
    };
    process.env.ZEROLENS_MCP_SECRET = 'fixture-secret-at-least-32-bytes-tests-only';
    process.env.OPENAI_APP_CLIENT_ID = 'zerolens-chatgpt-app';
    process.env.OPENAI_APP_CLIENT_SECRET = 'fixture-client-secret-value';

    const makeRes = () => ({
        code: 200,
        headers: {},
        status(n) { this.code = n; return this; },
        setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
        json(v) { this.body = v; return this; },
        send(v) { this.body = v; return this; },
        redirect(v) { this.location = v; return this; },
    });
    const authDeps = {
        createOAuthAuthClient: () => ({
            auth: {
                signInWithPassword: async () => ({
                    data: { user: { id: 'user-1', email: 'creator@zerolens.in' } },
                    error: null,
                }),
            },
        }),
    };

    try {
        // 1. Confidential provided client without PKCE + trailing slash resource
        const getRes = makeRes();
        const query = {
            client_id: 'zerolens-chatgpt-app',
            redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect',
            response_type: 'code',
            state: 'state-123',
            resource: `${MCP_RESOURCE}/`,
        };
        await handleAuthorizeGet({ query }, getRes);
        assert.equal(getRes.code, 200);
        const cookie = getRes.headers['set-cookie'].split(';')[0];
        const csrf = cookie.slice(cookie.indexOf('=') + 1);

        const postRes = makeRes();
        await handleAuthorizePost({
            headers: { cookie },
            body: { ...query, csrf, email: 'creator@zerolens.in', password: 'secret' },
        }, postRes, authDeps);
        assert.equal(postRes.code, 200);
        const code = new URL(postRes.location).searchParams.get('code');
        assert.ok(code);

        const basic = Buffer.from('zerolens-chatgpt-app:fixture-client-secret-value').toString('base64');
        const tokenRes = makeRes();
        await handleTokenPost({
            headers: { authorization: `Basic ${basic}` },
            body: {
                grant_type: 'authorization_code',
                code,
                redirect_uri: query.redirect_uri,
                resource: MCP_RESOURCE,
            },
        }, tokenRes);
        assert.equal(tokenRes.code, 200);
        assert.equal(verifyAccessToken(tokenRes.body.access_token).sub, 'user-1');

        // 2. Padded S256 challenge is accepted
        const verifier = 'v'.repeat(43);
        const paddedChallenge = `${crypto.createHash('sha256').update(verifier).digest('base64url')}=`;
        const pkceRes = makeRes();
        await handleAuthorizeGet({
            query: { ...query, code_challenge: paddedChallenge, code_challenge_method: 'S256' },
        }, pkceRes);
        assert.equal(pkceRes.code, 200);

        // 3. Plain challenge method is still rejected
        const plainRes = makeRes();
        await handleAuthorizeGet({
            query: { ...query, code_challenge: verifier, code_challenge_method: 'plain' },
        }, plainRes);
        assert.equal(plainRes.code, 400);

        // 4. Public client (no secret) still requires PKCE
        delete process.env.OPENAI_APP_CLIENT_SECRET;
        const pubRes = makeRes();
        await handleAuthorizeGet({ query }, pubRes);
        assert.equal(pubRes.code, 400);

        // 5. Legacy cached OpenAI DCR client_id (zl_<43-char>) works with OpenAI redirect + S256 PKCE, rejects attacker redirect or missing PKCE
        const legacyId = 'zl_giXZldeaSdmDML3gIM4rW141yXCbS7ugKvB2p7tOTaM';
        const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
        const legacyOk = makeRes();
        await handleAuthorizeGet({
            query: {
                client_id: legacyId,
                redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect',
                response_type: 'code',
                code_challenge: challenge,
                code_challenge_method: 'S256',
                resource: MCP_RESOURCE,
                state: 'openai_platform_oauth_relay__test',
            },
        }, legacyOk);
        assert.equal(legacyOk.code, 200);

        const legacyBadRedirect = makeRes();
        await handleAuthorizeGet({
            query: {
                client_id: legacyId,
                redirect_uri: 'https://attacker.invalid/cb',
                response_type: 'code',
                code_challenge: challenge,
                code_challenge_method: 'S256',
            },
        }, legacyBadRedirect);
        assert.equal(legacyBadRedirect.code, 400);

        const legacyNoPkce = makeRes();
        await handleAuthorizeGet({
            query: {
                client_id: legacyId,
                redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect',
                response_type: 'code',
            },
        }, legacyNoPkce);
        assert.equal(legacyNoPkce.code, 400);

        // 6. Legacy cached OpenAI DCR client_id (zl_client_<timestamp>_<hex>) works with ChatGPT connector redirect + S256 PKCE
        const legacyTimestampId = 'zl_client_1790102201455_125b2a83';
        const legacyTimestampOk = makeRes();
        await handleAuthorizeGet({
            query: {
                client_id: legacyTimestampId,
                redirect_uri: 'https://chatgpt.com/connector/oauth/veu5oGxlSqnf',
                response_type: 'code',
                code_challenge: challenge,
                code_challenge_method: 'S256',
                resource: MCP_RESOURCE,
                state: 'chatgpt_scheme__oauth_test',
            },
        }, legacyTimestampOk);
        assert.equal(legacyTimestampOk.code, 200);
    } finally {
        for (const [k, v] of Object.entries(prev)) {
            if (v === undefined) delete process.env[k];
            else process.env[k] = v;
        }
    }
});

test('OpenAPI spec exposes editing and animation tools within the 30-operation budget', () => {
    const spec = generateOpenAPISpec('https://zerolens.in');
    const paths = Object.keys(spec.paths || {});
    assert.ok(paths.length >= 24 && paths.length <= 30, `Expected 24-30 operations, got ${paths.length}`);
    for (const requiredTool of [
        'show_edit_menu',
        'edit_video',
        'split_footage',
        'prepare_animation',
        'create_animation',
        'list_creative_skills',
        'load_creative_skill',
        'list_templates',
        'generate_image',
        'generate_video',
        'render_motion_video',
        'stitch_movie_clips',
        'generate_voiceover',
        'generate_sfx',
        'transcribe_audio',
        'ffmpeg_probe_video',
        'ffmpeg_edit_video',
    ]) {
        assert.ok(spec.paths[`/api/mcp/action/${requiredTool}`], `Missing OpenAPI action for ${requiredTool}`);
    }
    const scopes = Object.keys(spec.components.securitySchemes.OAuth2.flows.authorizationCode.scopes);
    for (const requiredScope of ['search', 'fetch', 'get_project', 'generate_image', 'generate_video']) {
        assert.ok(scopes.includes(requiredScope), `Missing OAuth scope ${requiredScope}`);
    }
});

