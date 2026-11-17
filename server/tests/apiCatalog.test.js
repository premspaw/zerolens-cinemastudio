import test from 'node:test';
import assert from 'node:assert/strict';
import {
    DISCOVERY_LINK_HEADER,
    buildApiCatalog,
    discoveryLinkMiddleware,
    handleApiCatalogRequest
} from '../http/apiCatalog.js';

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

test('buildApiCatalog produces RFC 9727 linkset structure with anchor, service-desc, service-doc, and status', () => {
    const catalog = buildApiCatalog('https://zerolens.in/');
    assert.ok(Array.isArray(catalog.linkset));
    assert.equal(catalog.linkset.length, 1);

    const entry = catalog.linkset[0];
    assert.equal(entry.anchor, 'https://zerolens.in/api/mcp');
    assert.deepEqual(entry['service-desc'], [
        { href: 'https://zerolens.in/api/mcp/openapi.json', type: 'application/json' }
    ]);
    assert.deepEqual(entry['service-doc'], [
        { href: 'https://zerolens.in/support.html', type: 'text/html' },
        { href: 'https://zerolens.in/llms.txt', type: 'text/plain' }
    ]);
    assert.deepEqual(entry.status, [
        { href: 'https://zerolens.in/api/health', type: 'application/json' }
    ]);
});

test('handleApiCatalogRequest serves HTTP 200 with Content-Type: application/linkset+json', () => {
    const res = createMockRes();
    handleApiCatalogRequest({}, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.getHeader('content-type'), 'application/linkset+json');

    const parsed = JSON.parse(res.body);
    assert.ok(Array.isArray(parsed.linkset));
    assert.ok(parsed.linkset[0].anchor.endsWith('/api/mcp'));
    assert.ok(parsed.linkset[0]['service-desc'][0].href.endsWith('/api/mcp/openapi.json'));
    assert.ok(parsed.linkset[0]['service-doc'][0].href.endsWith('/support.html'));
    assert.ok(parsed.linkset[0].status[0].href.endsWith('/api/health'));
});

test('discoveryLinkMiddleware sets RFC 8288 Link headers on homepage GET and HEAD only', () => {
    for (const method of ['GET', 'HEAD']) {
        for (const reqPath of ['/', '/index.html']) {
            const res = createMockRes();
            let nextCalled = false;
            discoveryLinkMiddleware({ method, path: reqPath }, res, () => {
                nextCalled = true;
            });

            assert.equal(nextCalled, true);
            const link = res.getHeader('link');
            assert.equal(link, DISCOVERY_LINK_HEADER);
            assert.match(link, /<\/\.well-known\/api-catalog>; rel="api-catalog"/);
            assert.match(link, /<\/api\/mcp\/openapi\.json>; rel="service-desc"/);
            assert.match(link, /<\/support\.html>; rel="service-doc"/);
            assert.match(link, /<\/llms\.txt>; rel="describedby"/);
        }
    }

    const otherRes = createMockRes();
    let otherNext = false;
    discoveryLinkMiddleware({ method: 'GET', path: '/api/health' }, otherRes, () => {
        otherNext = true;
    });
    assert.equal(otherNext, true);
    assert.equal(otherRes.getHeader('link'), undefined);

    const postRes = createMockRes();
    discoveryLinkMiddleware({ method: 'POST', path: '/' }, postRes, () => {});
    assert.equal(postRes.getHeader('link'), undefined);
});

