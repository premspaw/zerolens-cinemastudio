import crypto from 'node:crypto';
import { MCP_ISSUER } from '../mcp/auth/oauthHandler.js';
import { estimateMarkdownTokens } from './markdownNegotiation.js';

function sha256Digest(content) {
    const hex = crypto.createHash('sha256').update(content, 'utf8').digest('hex');
    return `sha256:${hex}`;
}

function buildStudioSkillMarkdown(origin) {
    return [
        '# Skill: ZeroLens AI Video Studio',
        '',
        '## What This Skill Does',
        '',
        'Generates AI images, product ads, UGC reels, and cinematic videos via the ZeroLens MCP server and OpenAPI Actions gateway.',
        '',
        '## Endpoints',
        '',
        `- **MCP Streamable HTTP:** \`${origin}/api/mcp\``,
        `- **OpenAPI Specification:** \`${origin}/api/mcp/openapi.json\``,
        `- **REST Tool Actions:** \`POST ${origin}/api/mcp/action/{operationId}\``,
        `- **Health Status:** \`GET ${origin}/api/health\``,
        '',
        '## Available Tools',
        '',
        '- `generate_image`: Create AI-generated images from a prompt, style, and aspect ratio.',
        '- `generate_video`: Start asynchronous AI video rendering for product ads, UGC clips, or cinematic scenes.',
        '- `check_generation`: Poll status and retrieve completed asset URLs by `generation_id`.',
        '- `list_projects` / `get_project`: Browse and inspect user projects and saved assets.',
        '- `get_usage`: Check account tier, Shorts credit balance, and credit transactions.',
        '- `search` / `fetch`: Search and retrieve user project resources by ID.',
        '',
        '## Authentication',
        '',
        `Authenticate requests with an OAuth 2.0 Bearer token obtained via \`${origin}/auth.md\` and \`${origin}/.well-known/oauth-authorization-server\`.`,
        ''
    ].join('\n');
}

function buildAuthSkillMarkdown(origin) {
    return [
        '# Skill: ZeroLens Agent Authentication',
        '',
        '## What This Skill Does',
        '',
        'Guides AI agents through ZeroLens OAuth 2.0 Protected Resource discovery, RFC 7591 dynamic client registration, and PKCE S256 token issuance.',
        '',
        '## Discovery Documents',
        '',
        `- **Auth.md Guide:** \`${origin}/auth.md\``,
        `- **Protected Resource Metadata (RFC 9728):** \`${origin}/.well-known/oauth-protected-resource\``,
        `- **Authorization Server Metadata (RFC 8414):** \`${origin}/.well-known/oauth-authorization-server\``,
        '',
        '## Flow Summary',
        '',
        `1. Register an OAuth client via \`POST ${origin}/api/mcp/auth/register\` with HTTPS \`redirect_uris\`.`,
        `2. Direct the user through \`GET ${origin}/api/mcp/auth/authorize\` with \`code_challenge_method=S256\`.`,
        `3. Exchange the authorization code at \`POST ${origin}/api/mcp/auth/token\` for a Bearer JWT access token.`,
        `4. Send \`Authorization: Bearer <access_token>\` on requests to \`${origin}/api/mcp\`.`,
        ''
    ].join('\n');
}

function getSkillDefinitions(baseOrigin = MCP_ISSUER) {
    const origin = (baseOrigin || 'https://zerolens.in').replace(/\/+$/, '');
    const entries = [
        {
            name: 'zerolens-video-studio',
            type: 'skill-md',
            description: 'Generate AI images, product ads, UGC reels, and cinematic videos using ZeroLens MCP and REST Action endpoints.',
            url: '/.well-known/agent-skills/zerolens-video-studio/SKILL.md',
            content: buildStudioSkillMarkdown(origin)
        },
        {
            name: 'zerolens-auth',
            type: 'skill-md',
            description: 'Discover ZeroLens OAuth 2.0 PKCE endpoints, RFC 7591 dynamic client registration, and Bearer token usage.',
            url: '/.well-known/agent-skills/zerolens-auth/SKILL.md',
            content: buildAuthSkillMarkdown(origin)
        }
    ];

    return new Map(entries.map((entry) => [entry.name, entry]));
}

/**
 * Build an Agent Skills Discovery RFC v0.2.0 index document.
 */
export function buildAgentSkillsIndex(baseOrigin = MCP_ISSUER) {
    const definitions = getSkillDefinitions(baseOrigin);
    const skills = [];

    for (const { name, type, description, url, content } of definitions.values()) {
        skills.push({
            name,
            type,
            description,
            url,
            digest: sha256Digest(content)
        });
    }

    return {
        $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
        skills
    };
}

export function handleAgentSkillsIndexRequest(_req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).json(buildAgentSkillsIndex(MCP_ISSUER));
}

export function handleAgentSkillMarkdownRequest(req, res) {
    const skillName = String(req.params?.skillName || '').toLowerCase();
    const skill = getSkillDefinitions(MCP_ISSUER).get(skillName);

    if (!skill) {
        return res.status(404).json({ error: 'Skill not found' });
    }

    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('x-markdown-tokens', String(estimateMarkdownTokens(skill.content)));
    res.setHeader('Cache-Control', 'public, max-age=3600');

    if (req.method === 'HEAD') {
        return res.status(200).end();
    }
    return res.status(200).send(skill.content);
}

