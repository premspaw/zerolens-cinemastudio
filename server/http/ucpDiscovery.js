import { MCP_ISSUER } from '../mcp/auth/oauthHandler.js';

/**
 * Build the Universal Commerce Protocol (UCP) discovery document served at /.well-known/ucp.
 */
export function buildUcpDiscovery(baseOrigin = MCP_ISSUER) {
    const origin = (baseOrigin || 'https://zerolens.in').replace(/\/+$/, '');
    const version = '2026-01-23';

    const services = {
        'dev.ucp.shopping': [
            {
                version,
                spec: 'https://ucp.dev/specification/overview/',
                transport: 'mcp',
                endpoint: `${origin}/api/mcp`,
                schema: `${origin}/openapi.json`
            }
        ]
    };

    const capabilities = {
        'dev.ucp.shopping.checkout': [
            {
                version,
                spec: 'https://ucp.dev/specification/overview/',
                schema: 'https://ucp.dev/2026-01-23/schemas/shopping/checkout.json'
            }
        ]
    };

    return {
        protocol_version: version,
        services,
        capabilities,
        endpoints: {
            mcp: `${origin}/api/mcp`,
            rest: `${origin}/api/mcp/action`,
            openapi: `${origin}/openapi.json`,
            pricing: `${origin}/pricing`
        },
        ucp: {
            version,
            services,
            capabilities
        }
    };
}

export function handleUcpDiscoveryRequest(_req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).json(buildUcpDiscovery(MCP_ISSUER));
}
