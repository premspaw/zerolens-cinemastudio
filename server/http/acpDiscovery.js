import { MCP_ISSUER } from '../mcp/auth/oauthHandler.js';

/**
 * Build the /.well-known/acp.json discovery document mapped to ZeroLens's API and pricing surface.
 */
export function buildAcpDiscovery(baseOrigin = MCP_ISSUER) {
    const origin = (baseOrigin || 'https://zerolens.in').replace(/\/+$/, '');

    return {
        protocol: {
            name: 'acp',
            version: '2026-04-17',
            supported_versions: ['2026-01-30', '2026-04-17']
        },
        api_base_url: `${origin}/api/mcp`,
        transports: ['rest', 'mcp'],
        capabilities: {
            services: ['usage', 'pricing', 'media-generation']
        },
        documentation_url: `${origin}/auth.md`,
        pricing_url: `${origin}/pricing`
    };
}

export function handleAcpDiscoveryRequest(_req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).json(buildAcpDiscovery(MCP_ISSUER));
}
