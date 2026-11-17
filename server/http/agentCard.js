import { MCP_ISSUER } from '../mcp/auth/oauthHandler.js';

/**
 * Build an A2A Agent Card (https://a2a-protocol.org/latest/topics/agent-discovery/).
 */
export function buildAgentCard(baseOrigin = MCP_ISSUER) {
    const origin = (baseOrigin || 'https://zerolens.in').replace(/\/+$/, '');

    return {
        name: 'ZeroLens AI Studio',
        description: 'AI video creation studio agent for generating product ads, UGC videos, fashion reels, food videos, real estate tours, images, and cinematic content.',
        version: '2.0.0',
        provider: {
            organization: 'ZeroLens',
            url: origin
        },
        documentationUrl: `${origin}/auth.md`,
        supportedInterfaces: [
            {
                url: `${origin}/api/mcp`,
                protocolBinding: 'JSONRPC',
                protocolVersion: '1.0'
            },
            {
                url: `${origin}/api/mcp/action`,
                protocolBinding: 'HTTP+JSON',
                protocolVersion: '1.0'
            }
        ],
        capabilities: {
            streaming: true,
            pushNotifications: false,
            stateTransitionHistory: false,
            extensions: [
                {
                    uri: 'https://github.com/google-agentic-commerce/AP2/tree/v0.1.0',
                    description: 'Supports the Agent Payments Protocol (AP2) as a merchant.',
                    required: true,
                    params: {
                        roles: ['merchant']
                    }
                }
            ]
        },
        defaultInputModes: ['text/plain', 'application/json'],
        defaultOutputModes: ['application/json', 'text/plain'],
        skills: [
            {
                id: 'generate_image',
                name: 'Generate Image',
                description: 'Create AI-generated images from text prompts, style directives, and aspect ratios.',
                tags: ['image', 'creative', 'generation']
            },
            {
                id: 'generate_video',
                name: 'Generate Video',
                description: 'Create AI-generated product ads, UGC reels, and cinematic video clips.',
                tags: ['video', 'ads', 'ugc', 'cinema']
            },
            {
                id: 'check_generation',
                name: 'Check Generation Status',
                description: 'Check the status and retrieve output URLs for asynchronous image and video renders.',
                tags: ['status', 'render', 'polling']
            },
            {
                id: 'manage_projects',
                name: 'Project & Asset Discovery',
                description: 'Search, list, and retrieve ZeroLens projects, assets, and Shorts credit usage.',
                tags: ['projects', 'assets', 'usage']
            }
        ]
    };
}

export function handleAgentCardRequest(_req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).json(buildAgentCard(MCP_ISSUER));
}

