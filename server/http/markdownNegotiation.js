import fs from 'node:fs';
import path from 'node:path';

export const APP_ROUTES = new Set([
    '/', '/home',
    '/edits', '/z-editor', '/zeditor', '/reels', '/ai-reel-editor', '/mobile-record',
    '/ai', '/ai-studio', '/aistudio', '/ai-create', '/pipeline-c', '/styles', '/z-animator', '/zanimator',
    '/image', '/images', '/ai/image', '/ai/images', '/image-studio',
    '/ugc', '/ugc-engine', '/ugc-studio',
    '/avatar', '/avatar-studio', '/avatarstudio', '/avatar-character', '/character-sheet', '/living-avatar',
    '/cinematic-studio', '/cinema-studio', '/real-estate-studio',
    '/studio', '/studio-generator',
    '/marketing', '/marketing-templates', '/ads-studio', '/carousel',
    '/template', '/templates', '/design',
    '/remix', '/remix-studio', '/object-swap', '/ai-influencer', '/creator-influencer', '/remixnfluencer',
    '/mcp-connection', '/brand-voice', '/yourvoice',
    '/assets', '/assets-library',
    '/script-writer', '/scriptwriter',
    '/playground', '/directors-cut', '/motion-control', '/motion-transfer', '/motiontransfer', '/storyboard', '/agent', '/prism-lab',
    '/admin', '/auth', '/settings', '/pricing'
]);

const STATIC_HTML_PAGES = new Map([
    ['/blog', 'blog/index.html'],
    ['/blog/zerolens-vs-higgsfield-ai-pricing-comparison', 'blog/zerolens-vs-higgsfield-ai-pricing-comparison/index.html'],
    ['/blog/higgsfield-genjutsu-alternative-zerolens-remix', 'blog/higgsfield-genjutsu-alternative-zerolens-remix/index.html'],
    ['/real-estate', 'real-estate/index.html'],
    ['/real-estate/index.html', 'real-estate/index.html'],
    ['/fashion', 'fashion/index.html'],
    ['/fashion/index.html', 'fashion/index.html'],
    ['/food', 'food/index.html'],
    ['/food/index.html', 'food/index.html'],
    ['/cinema', 'cinema/index.html'],
    ['/cinema/index.html', 'cinema/index.html'],
    ['/privacy.html', 'privacy.html'],
    ['/terms.html', 'terms.html'],
    ['/support.html', 'support.html']
]);

const NAMED_ENTITIES = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    copy: '©',
    reg: '®',
    trade: '™',
    bull: '•',
    middot: '·',
    ndash: '–',
    mdash: '—',
    hellip: '…',
    rarr: '→',
    larr: '←',
    lsquo: '‘',
    rsquo: '’',
    ldquo: '“',
    rdquo: '”'
};

export function decodeHtmlEntities(input) {
    if (!input) return '';
    return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
        const lower = entity.toLowerCase();
        if (lower.startsWith('#x')) {
            const code = Number.parseInt(lower.slice(2), 16);
            return Number.isFinite(code) ? String.fromCodePoint(code) : match;
        }
        if (lower.startsWith('#')) {
            const code = Number.parseInt(lower.slice(1), 10);
            return Number.isFinite(code) ? String.fromCodePoint(code) : match;
        }
        return Object.hasOwn(NAMED_ENTITIES, lower) ? NAMED_ENTITIES[lower] : match;
    });
}

/**
 * Parse RFC 9110 Accept header and determine whether text/markdown is explicitly
 * requested with quality >= text/html (HTML remains default otherwise).
 */
export function prefersMarkdown(acceptHeader) {
    if (!acceptHeader || typeof acceptHeader !== 'string') return false;

    let markdownQ = 0;
    let htmlQ = 0;

    for (const rawPart of acceptHeader.split(',')) {
        const part = rawPart.trim();
        if (!part) continue;

        const segments = part.split(';').map((s) => s.trim());
        const mediaType = segments[0].toLowerCase();
        if (!mediaType) continue;

        let q = 1;
        for (let i = 1; i < segments.length; i += 1) {
            const [key, val] = segments[i].split('=').map((s) => s.trim());
            if (key?.toLowerCase() === 'q' && val !== undefined) {
                const parsed = Number.parseFloat(val);
                if (!Number.isNaN(parsed)) {
                    q = Math.max(0, Math.min(1, parsed));
                }
            }
        }

        if (mediaType === 'text/markdown') {
            markdownQ = Math.max(markdownQ, q);
        } else if (mediaType === 'text/html' || mediaType === 'application/xhtml+xml') {
            htmlQ = Math.max(htmlQ, q);
        }
    }

    return markdownQ > 0 && markdownQ >= htmlQ;
}

export function estimateMarkdownTokens(markdown) {
    if (!markdown) return 0;
    return Math.max(1, Math.ceil(markdown.length / 4));
}

function normalizeInlineText(text) {
    return decodeHtmlEntities(text)
        .replace(/[\t\r\n]+/g, ' ')
        .replace(/ {2,}/g, ' ')
        .trim();
}

function stripTags(html) {
    return html.replace(/<[^>]+>/g, '');
}

function extractHeadMetadata(html) {
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descMatch =
        html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ||
        html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i);
    const canonicalMatch =
        html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([\s\S]*?)["'][^>]*>/i) ||
        html.match(/<link[^>]+href=["']([\s\S]*?)["'][^>]+rel=["']canonical["'][^>]*>/i);

    return {
        title: titleMatch ? normalizeInlineText(stripTags(titleMatch[1])) : '',
        description: descMatch ? normalizeInlineText(descMatch[1]) : '',
        canonical: canonicalMatch ? normalizeInlineText(canonicalMatch[1]) : ''
    };
}

function formatTableToMarkdown(tableHtml) {
    const rows = [];
    const rowMatches = tableHtml.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
    for (const rowHtml of rowMatches) {
        const cells = [];
        const cellMatches = rowHtml.match(/<t[hd]\b[^>]*>[\s\S]*?<\/t[hd]>/gi) || [];
        for (const cellHtml of cellMatches) {
            const inner = convertInlineHtml(cellHtml.replace(/^<t[hd]\b[^>]*>|<\/t[hd]>$/gi, ''))
                .replace(/\|/g, '\\|')
                .replace(/\n+/g, ' ')
                .trim();
            cells.push(inner);
        }
        if (cells.length > 0) {
            rows.push(cells);
        }
    }
    if (rows.length === 0) return '';

    const colCount = Math.max(...rows.map((r) => r.length));
    const padRow = (row) => {
        const padded = [...row];
        while (padded.length < colCount) padded.push('');
        return `| ${padded.join(' | ')} |`;
    };

    const lines = [padRow(rows[0]), `| ${Array(colCount).fill('---').join(' | ')} |`];
    for (let i = 1; i < rows.length; i += 1) {
        lines.push(padRow(rows[i]));
    }
    return `\n\n${lines.join('\n')}\n\n`;
}

function convertInlineHtml(fragment) {
    let text = fragment;
    text = text.replace(/<br\s*\/?>/gi, '\n');
    text = text.replace(/<a\b[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href, label) => {
        const cleanLabel = normalizeInlineText(stripTags(label));
        const cleanHref = decodeHtmlEntities(href).trim();
        if (!cleanLabel) return '';
        if (!cleanHref || cleanHref.startsWith('#')) return cleanLabel;
        return `[${cleanLabel}](${cleanHref})`;
    });
    text = text.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _tag, inner) => {
        const clean = normalizeInlineText(stripTags(inner));
        return clean ? `**${clean}**` : '';
    });
    text = text.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _tag, inner) => {
        const clean = normalizeInlineText(stripTags(inner));
        return clean ? `*${clean}*` : '';
    });
    text = text.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_m, inner) => {
        const clean = normalizeInlineText(stripTags(inner));
        return clean ? `\`${clean}\`` : '';
    });
    text = stripTags(text);
    return decodeHtmlEntities(text);
}

export function htmlToMarkdown(html, { includeNoscript = false } = {}) {
    if (!html || typeof html !== 'string') return '';

    const meta = extractHeadMetadata(html);
    const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    let body = bodyMatch ? bodyMatch[1] : html;

    // Strip non-content tags first
    body = body.replace(/<!--[\s\S]*?-->/g, '');
    body = body.replace(/<(script|style|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    if (includeNoscript) {
        body = body.replace(/<\/?noscript\b[^>]*>/gi, '\n');
    } else {
        body = body.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '');
    }

    // Convert tables before general block replacement
    body = body.replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi, (m) => formatTableToMarkdown(m));

    // Convert FAQ <details>/<summary>
    body = body.replace(/<summary\b[^>]*>([\s\S]*?)<\/summary>/gi, (_m, inner) => {
        const clean = normalizeInlineText(convertInlineHtml(inner));
        return clean ? `\n\n### ${clean}\n\n` : '\n\n';
    });
    body = body.replace(/<\/?details\b[^>]*>/gi, '\n\n');

    // Convert headings
    body = body.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, level, inner) => {
        const clean = normalizeInlineText(convertInlineHtml(inner));
        return clean ? `\n\n${'#'.repeat(Number(level))} ${clean}\n\n` : '\n\n';
    });

    // Convert blockquotes
    body = body.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, inner) => {
        const clean = normalizeInlineText(convertInlineHtml(inner));
        return clean ? `\n\n> ${clean}\n\n` : '\n\n';
    });

    // Convert list items
    body = body.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_m, inner) => {
        const clean = normalizeInlineText(convertInlineHtml(inner));
        return clean ? `\n- ${clean}` : '';
    });
    body = body.replace(/<\/?(ul|ol)\b[^>]*>/gi, '\n\n');

    // Convert paragraphs & common block containers into separated blocks
    body = body.replace(/<(p|div|section|article|header|footer|nav|main|aside)\b[^>]*>/gi, '\n');
    body = body.replace(/<\/(p|div|section|article|header|footer|nav|main|aside)>/gi, '\n\n');

    // Convert remaining inline formatting & strip remaining tags
    body = convertInlineHtml(body);

    // Clean whitespace line by line
    const lines = body
        .split('\n')
        .map((line) => line.replace(/[ \t]+/g, ' ').trim());

    const compact = [];
    let blankRun = 0;
    for (const line of lines) {
        if (!line) {
            blankRun += 1;
            if (compact.length > 0 && blankRun <= 1) {
                compact.push('');
            }
        } else {
            blankRun = 0;
            compact.push(line);
        }
    }

    const content = compact.join('\n').trim();

    const frontmatterLines = [];
    if (meta.title) frontmatterLines.push(`title: "${meta.title.replace(/"/g, '\\"')}"`);
    if (meta.description) frontmatterLines.push(`description: "${meta.description.replace(/"/g, '\\"')}"`);
    if (meta.canonical) frontmatterLines.push(`canonical: ${meta.canonical}`);

    if (frontmatterLines.length > 0) {
        return `---\n${frontmatterLines.join('\n')}\n---\n\n${content}\n`;
    }
    return content ? `${content}\n` : '';
}

function buildHomeMarkdown(rootDir) {
    const distIndex = path.join(rootDir, 'dist', 'index.html');
    const rootIndex = path.join(rootDir, 'index.html');
    const indexFile = fs.existsSync(distIndex) ? distIndex : rootIndex;
    const html = fs.existsSync(indexFile) ? fs.readFileSync(indexFile, 'utf8') : '';
    const baseMarkdown = html ? htmlToMarkdown(html, { includeNoscript: true }) : '';

    const llmsPath = path.join(rootDir, 'public', 'llms.txt');
    const llmsText = fs.existsSync(llmsPath) ? fs.readFileSync(llmsPath, 'utf8').trim() : '';

    if (baseMarkdown && llmsText) {
        return `${baseMarkdown.trim()}\n\n${llmsText}\n`;
    }
    if (baseMarkdown) return baseMarkdown;
    if (llmsText) return `${llmsText}\n`;
    return '# ZeroLens\n\nWeb-based AI video creation studio at https://zerolens.in/.\n';
}

function buildAppRouteMarkdown(routePath) {
    const label = routePath
        .slice(1)
        .split(/[-/]+/)
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');

    return [
        '---',
        `title: "ZeroLens — ${label}"`,
        `canonical: https://zerolens.in${routePath}`,
        '---',
        '',
        `# ZeroLens — ${label}`,
        '',
        `Interactive studio route: \`${routePath}\`.`,
        '',
        'ZeroLens is a web-based AI video creation studio for product ads, UGC videos, fashion reels, food videos, real estate tours, and cinematic projects.',
        '',
        '## Public Pages',
        '',
        '- [Home](https://zerolens.in/)',
        '- [AI food videos](https://zerolens.in/food)',
        '- [AI fashion videos](https://zerolens.in/fashion)',
        '- [Real estate videos](https://zerolens.in/real-estate)',
        '- [AI cinema](https://zerolens.in/cinema)',
        '- [Privacy](https://zerolens.in/privacy.html)',
        '- [Terms](https://zerolens.in/terms.html)',
        '- [Support](https://zerolens.in/support.html)',
        ''
    ].join('\n');
}

export function resolveMarkdownForPath(reqPath, rootDir) {
    const normalized = (reqPath || '/').toLowerCase().replace(/\/+$/, '') || '/';

    // Never hijack API, MCP, assets, well-known, or non-HTML static files
    if (
        normalized.startsWith('/api') ||
        normalized === '/mcp' ||
        normalized.startsWith('/mcp/') ||
        normalized === '/sse' ||
        normalized.startsWith('/sse/') ||
        normalized.startsWith('/assets/') ||
        normalized.startsWith('/.well-known/')
    ) {
        return null;
    }

    if (normalized === '/' || normalized === '/index.html') {
        return buildHomeMarkdown(rootDir);
    }

    const staticRelPath = STATIC_HTML_PAGES.get(normalized);
    if (staticRelPath) {
        const fullPath = path.join(rootDir, 'public', staticRelPath);
        if (fs.existsSync(fullPath)) {
            const html = fs.readFileSync(fullPath, 'utf8');
            return htmlToMarkdown(html);
        }
    }

    // Ignore requests with file extensions other than .html
    const ext = path.extname(normalized);
    if (ext && ext !== '.html') {
        return null;
    }

    if (APP_ROUTES.has(normalized)) {
        return buildAppRouteMarkdown(normalized);
    }

    return null;
}

export function createMarkdownNegotiationMiddleware(rootDir) {
    return function markdownNegotiationMiddleware(req, res, next) {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            return next();
        }

        const normalized = (req.path || '/').toLowerCase().replace(/\/+$/, '') || '/';
        const isPageCandidate =
            normalized === '/' ||
            normalized === '/index.html' ||
            STATIC_HTML_PAGES.has(normalized) ||
            APP_ROUTES.has(normalized);

        if (isPageCandidate) {
            res.vary('Accept');
        }

        if (!prefersMarkdown(req.headers?.accept)) {
            return next();
        }

        const markdown = resolveMarkdownForPath(req.path, rootDir);
        if (!markdown) {
            return next();
        }

        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        res.setHeader('x-markdown-tokens', String(estimateMarkdownTokens(markdown)));
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

        if (req.method === 'HEAD') {
            return res.status(200).end();
        }
        return res.status(200).send(markdown);
    };
}

