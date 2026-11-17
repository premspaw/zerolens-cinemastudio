import { MCP_ISSUER, MCP_RESOURCE } from '../mcp/auth/oauthHandler.js';
import { estimateMarkdownTokens } from './markdownNegotiation.js';

/**
 * Build the /auth.md discovery and registration guide for AI agents and MCP clients.
 */
export function buildAuthMdDocument(baseOrigin = MCP_ISSUER) {
    const origin = (baseOrigin || 'https://zerolens.in').replace(/\/+$/, '');
    const resource = `${origin}/api/mcp`;

    return [
        '# ZeroLens auth.md',
        '',
        '> Agent authentication and OAuth discovery guide for the ZeroLens AI Video Studio API.',
        '',
        '## Audience',
        '',
        'This document is intended for AI agents, MCP clients, and automated integrations connecting to ZeroLens.',
        '',
        '## Discovery Endpoints',
        '',
        `- **Protected Resource Metadata (RFC 9728):** \`${origin}/.well-known/oauth-protected-resource\``,
        `- **Authorization Server Metadata (RFC 8414):** \`${origin}/.well-known/oauth-authorization-server\``,
        `- **API Catalog (RFC 9727):** \`${origin}/.well-known/api-catalog\``,
        `- **OpenAPI Specification:** \`${origin}/api/mcp/openapi.json\``,
        `- **Resource URI:** \`${resource}\``,
        '',
        '## Supported Registration & Authorization Methods',
        '',
        'ZeroLens authenticates agent access via **OAuth 2.0 Authorization Code Flow with PKCE (`S256`)** and **RFC 7591 Dynamic Client Registration**.',
        '',
        '### 1. Dynamic Client Registration (RFC 7591)',
        '',
        `- **Endpoint:** \`POST ${origin}/api/mcp/auth/register\``,
        '- **Request body (`application/json`):**',
        '  - `redirect_uris` (required): array of allowed HTTPS callback URLs',
        '  - `client_name` (optional): human-readable client name',
        '- **Response:** HTTP `201` JSON containing `client_id`, `redirect_uris`, `token_endpoint_auth_method: "none"`, `grant_types: ["authorization_code", "refresh_token"]`, and `response_types: ["code"]`.',
        '',
        '### 2. Authorization & Token Exchange (PKCE `S256`)',
        '',
        `- **Authorization endpoint:** \`GET ${origin}/api/mcp/auth/authorize\` (with \`client_id\`, \`redirect_uri\`, \`response_type=code\`, \`code_challenge\`, \`code_challenge_method=S256\`, and optional \`resource=${resource}\`)`,
        `- **Token endpoint:** \`POST ${origin}/api/mcp/auth/token\` (supports \`grant_type=authorization_code\` and \`grant_type=refresh_token\`)`,
        `- **UserInfo endpoint:** \`GET ${origin}/api/mcp/auth/userinfo\``,
        '',
        '### Supported Scopes',
        '',
        '- `generate_image` — Generate AI images using ZeroLens models',
        '- `generate_video` — Render cinematic AI videos',
        '- `check_generation` — Check render status and retrieve generated assets',
        '- `list_projects` — List user projects and folders',
        '- `get_project` — Retrieve project details and assets',
        '- `get_usage` — Inspect account tier, Shorts credit balance, and usage history',
        '- `search` — Search user assets and project resources',
        '- `fetch` — Fetch resource metadata and details by ID',
        '',
        '## Credential Use',
        '',
        `- Present the issued access token in the HTTP \`Authorization\` header (\`bearer_methods_supported: ["header"]\`):`,
        '  `Authorization: Bearer <access_token>`',
        `- Target resource endpoint: \`${resource}\` (Streamable HTTP MCP) or \`${origin}/api/mcp/action/{operationId}\` (REST actions).`,
        '',
        '## Notes',
        '',
        '- ZeroLens binds API usage and Shorts credit deductions to authenticated user accounts; unauthenticated anonymous token minting is not enabled.',
        `- The \`agent_auth\` block in \`${origin}/.well-known/oauth-authorization-server\` references \`${origin}/auth.md\` and \`${origin}/api/mcp/auth/register\`.`,
        ''
    ].join('\n');
}

export function handleAuthMdRequest(req, res) {
    const markdown = buildAuthMdDocument(MCP_ISSUER || MCP_RESOURCE.replace(/\/api\/mcp$/, ''));
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('x-markdown-tokens', String(estimateMarkdownTokens(markdown)));
    res.setHeader('Cache-Control', 'public, max-age=3600');

    if (req.method === 'HEAD') {
        return res.status(200).end();
    }
    return res.status(200).send(markdown);
}

