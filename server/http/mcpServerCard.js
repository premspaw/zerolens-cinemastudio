import { MCP_ISSUER } from '../mcp/auth/oauthHandler.js';

/**
 * Build an MCP Server Card (SEP-1649) describing ZeroLens's Streamable HTTP MCP server.
 */
export function buildMcpServerCard(baseOrigin = MCP_ISSUER) {
    const origin = (baseOrigin || 'https://zerolens.in').replace(/\/+$/, '');

    return {
        serverInfo: {
            name: 'zerolens-app',
            version: '2.0.0'
        },
        description: 'Edit or split footage, mix audio, browse animation templates, prepare editor drafts and create animations with ZeroLens. Generate images and videos, manage projects and check credits.',
        url: `${origin}/api/mcp`,
        transport: {
            type: 'streamable-http',
            endpoint: '/api/mcp'
        },
        capabilities: {
            tools: true,
            resources: true,
            prompts: true
        },
        documentationUrl: `${origin}/auth.md`
    };
}

export function handleMcpServerCardRequest(_req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).json(buildMcpServerCard(MCP_ISSUER));
}

