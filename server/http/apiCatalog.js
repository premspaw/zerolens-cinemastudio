import { MCP_ISSUER } from '../mcp/auth/oauthHandler.js';

export const DISCOVERY_LINKS = [
    '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
    '</api/mcp/openapi.json>; rel="service-desc"; type="application/json"',
    '</support.html>; rel="service-doc"; type="text/html"',
    '</llms.txt>; rel="describedby"; type="text/plain"'
];

export const DISCOVERY_LINK_HEADER = DISCOVERY_LINKS.join(', ');

/**
 * Attach RFC 8288 / RFC 9727 Link headers on homepage requests for agent discovery.
 */
export function discoveryLinkMiddleware(req, res, next) {
    if ((req.method === 'GET' || req.method === 'HEAD') && (req.path === '/' || req.path === '/index.html')) {
        res.setHeader('Link', DISCOVERY_LINK_HEADER);
    }
    return next();
}

/**
 * Build an RFC 9727 API Catalog Linkset (RFC 9264) describing ZeroLens public APIs.
 */
export function buildApiCatalog(baseOrigin = MCP_ISSUER) {
    const cleanOrigin = (baseOrigin || 'https://zerolens.in').replace(/\/+$/, '');

    return {
        linkset: [
            {
                anchor: `${cleanOrigin}/api/mcp`,
                'service-desc': [
                    {
                        href: `${cleanOrigin}/api/mcp/openapi.json`,
                        type: 'application/json'
                    }
                ],
                'service-doc': [
                    {
                        href: `${cleanOrigin}/support.html`,
                        type: 'text/html'
                    },
                    {
                        href: `${cleanOrigin}/llms.txt`,
                        type: 'text/plain'
                    }
                ],
                status: [
                    {
                        href: `${cleanOrigin}/api/health`,
                        type: 'application/json'
                    }
                ]
            }
        ]
    };
}

export function handleApiCatalogRequest(_req, res) {
    const catalog = buildApiCatalog(MCP_ISSUER);
    res.setHeader('Content-Type', 'application/linkset+json');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(JSON.stringify(catalog, null, 2));
}

