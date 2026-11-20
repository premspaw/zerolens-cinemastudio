import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    createMarkdownNegotiationMiddleware,
    estimateMarkdownTokens,
    htmlToMarkdown,
    prefersMarkdown,
    resolveMarkdownForPath
} from '../http/markdownNegotiation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');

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
        vary(field) {
            const existing = headers.vary ? `${headers.vary}, ` : '';
            headers.vary = `${existing}${field}`;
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

test('prefersMarkdown honors Accept negotiation and keeps HTML default for browsers', () => {
    assert.equal(prefersMarkdown('text/markdown'), true);
    assert.equal(prefersMarkdown('text/markdown; charset=utf-8'), true);
    assert.equal(prefersMarkdown('text/markdown, text/html;q=0.9'), true);
    assert.equal(prefersMarkdown('text/html, text/markdown'), true);
    assert.equal(prefersMarkdown('text/markdown, */*;q=0.1'), true);

    assert.equal(prefersMarkdown(undefined), false);
    assert.equal(prefersMarkdown(''), false);
    assert.equal(prefersMarkdown('*/*'), false);
    assert.equal(prefersMarkdown('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'), false);
    assert.equal(prefersMarkdown('text/html, text/markdown;q=0.5'), false);
    assert.equal(prefersMarkdown('text/markdown;q=0'), false);
});

test('htmlToMarkdown strips scripts/styles and converts headings, links, details, and tables', () => {
    const html = `<!doctype html><html><head>
        <title>Sample &amp; Page</title>
        <meta name="description" content="Desc here" />
        <link rel="canonical" href="https://zerolens.in/sample" />
        <style>body { color: red; }</style>
    </head><body>
        <script>console.log("secret")</script>
        <h1>Main Heading</h1>
        <p>Visit <a href="https://zerolens.in">ZeroLens</a> &rarr; today.</p>
        <details><summary>How does it work?</summary><p>It works cleanly.</p></details>
        <table><thead><tr><th>Col A</th><th>Col B</th></tr></thead><tbody><tr><td>One</td><td>Two</td></tr></tbody></table>
    </body></html>`;

    const md = htmlToMarkdown(html);
    assert.match(md, /title: "Sample & Page"/);
    assert.match(md, /canonical: https:\/\/zerolens\.in\/sample/);
    assert.match(md, /# Main Heading/);
    assert.match(md, /\[ZeroLens\]\(https:\/\/zerolens\.in\) → today\./);
    assert.match(md, /### How does it work\?/);
    assert.match(md, /\| Col A \| Col B \|/);
    assert.match(md, /\| One \| Two \|/);
    assert.equal(md.includes('console.log'), false);
    assert.equal(md.includes('color: red'), false);
});

test('resolveMarkdownForPath renders public pages, home, and skips non-HTML assets/APIs', () => {
    const homeMd = resolveMarkdownForPath('/', ROOT_DIR);
    assert.ok(homeMd);
    assert.match(homeMd, /ZeroLens/);
    assert.equal(homeMd.includes('<script'), false);

    for (const route of [
        '/food', '/fashion', '/real-estate', '/cinema', '/privacy.html', '/terms.html', '/support.html', '/ugc',
        '/ai', '/ai/', '/image', '/images', '/ai/images', '/edits', '/avatar-studio', '/assets', '/pricing'
    ]) {
        const md = resolveMarkdownForPath(route, ROOT_DIR);
        assert.ok(md && md.length > 50, `Expected markdown for ${route}`);
        assert.equal(md.includes('<style'), false);
        assert.equal(md.includes('<script'), false);
    }

    assert.equal(resolveMarkdownForPath('/api/health', ROOT_DIR), null);
    assert.equal(resolveMarkdownForPath('/robots.txt', ROOT_DIR), null);
    assert.equal(resolveMarkdownForPath('/sitemap.xml', ROOT_DIR), null);
    assert.equal(resolveMarkdownForPath('/assets/main.js', ROOT_DIR), null);
    assert.equal(resolveMarkdownForPath('/does-not-exist', ROOT_DIR), null);
});

test('middleware serves text/markdown with x-markdown-tokens when Accept: text/markdown', () => {
    const middleware = createMarkdownNegotiationMiddleware(ROOT_DIR);

    const mdRes = createMockRes();
    let nextCalled = false;
    middleware({ method: 'GET', path: '/food', headers: { accept: 'text/markdown' } }, mdRes, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(mdRes.statusCode, 200);
    assert.equal(mdRes.getHeader('content-type'), 'text/markdown; charset=utf-8');
    assert.equal(mdRes.getHeader('vary'), 'Accept');
    const tokens = Number(mdRes.getHeader('x-markdown-tokens'));
    assert.ok(Number.isInteger(tokens) && tokens > 0);
    assert.equal(tokens, estimateMarkdownTokens(mdRes.body));
    assert.match(mdRes.body, /# AI FOOD VIDEOS FOR \*RESTAURANTS\.\*/i);

    const headRes = createMockRes();
    middleware({ method: 'HEAD', path: '/', headers: { accept: 'text/markdown' } }, headRes, () => {});
    assert.equal(headRes.statusCode, 200);
    assert.equal(headRes.ended, true);
    assert.equal(headRes.body, undefined);
    assert.equal(headRes.getHeader('content-type'), 'text/markdown; charset=utf-8');
});

test('middleware defaults to HTML (calls next with Vary: Accept) for browser Accept headers', () => {
    const middleware = createMarkdownNegotiationMiddleware(ROOT_DIR);
    const htmlRes = createMockRes();
    let nextCalled = false;

    middleware(
        { method: 'GET', path: '/', headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } },
        htmlRes,
        () => {
            nextCalled = true;
        }
    );

    assert.equal(nextCalled, true);
    assert.equal(htmlRes.getHeader('vary'), 'Accept');
    assert.equal(htmlRes.getHeader('content-type'), undefined);
});
