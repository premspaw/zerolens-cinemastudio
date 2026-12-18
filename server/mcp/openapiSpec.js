/**
 * 🌐 Dynamic OpenAPI 3.0 Specification Generator for ChatGPT Custom GPT Actions
 * Automatically converts all registered ZeroLens MCP tools into OpenAPI 3.0 endpoints
 * with OAuth 2.0 and Bearer Auth security definitions.
 */

import { getAllMcpTools } from './server.js';

const ALL_OAUTH_SCOPES = [
  'generate_image',
  'generate_video',
  'check_generation',
  'list_projects',
  'get_project',
  'get_usage',
  'search',
  'fetch'
];

export function generateOpenAPISpec(baseUrl = (process.env.PUBLIC_APP_URL || 'https://zerolens.in')) {
  const cleanBaseUrl = baseUrl.replace(/\/+$/, '');

  // Expose the unified ZeroLens MCP toolset.
  // including all creative skills, templates, voiceover, SFX, transcription, FFmpeg, motion rendering, and media generation.
  const allTools = getAllMcpTools();

  // Deduplicate tools by name
  const seenNames = new Set();
  const uniqueTools = allTools.filter(t => {
    if (seenNames.has(t.name)) return false;
    seenNames.add(t.name);
    return true;
  });

  const paths = {};

  const TOOL_HINTS = {
    edit_video: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, consequential: true },
    split_footage: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, consequential: true },
    create_animation: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, consequential: true },
    show_edit_menu: { readOnlyHint: true, openWorldHint: false, destructiveHint: false, consequential: false },
    prepare_animation: { readOnlyHint: true, openWorldHint: false, destructiveHint: false, consequential: false },
    search: { readOnlyHint: true, openWorldHint: true, destructiveHint: false, consequential: false },
    fetch: { readOnlyHint: true, openWorldHint: true, destructiveHint: false, consequential: false },
    generate_image: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, consequential: true },
    generate_video: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, consequential: true },
    check_generation: { readOnlyHint: true, openWorldHint: false, destructiveHint: false, consequential: false },
    list_projects: { readOnlyHint: true, openWorldHint: false, destructiveHint: false, consequential: false },
    get_project: { readOnlyHint: true, openWorldHint: false, destructiveHint: false, consequential: false },
    get_usage: { readOnlyHint: true, openWorldHint: false, destructiveHint: false, consequential: false },
    render_motion_video: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, consequential: true },
    stitch_movie_clips: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, consequential: true },
    decompose_video: { readOnlyHint: true, openWorldHint: true, destructiveHint: false, consequential: false },
    list_creative_skills: { readOnlyHint: true, openWorldHint: false, destructiveHint: false, consequential: false },
    load_creative_skill: { readOnlyHint: true, openWorldHint: false, destructiveHint: false, consequential: false },
    list_templates: { readOnlyHint: true, openWorldHint: false, destructiveHint: false, consequential: false },
    generate_voiceover: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, consequential: true },
    generate_sfx: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, consequential: true },
    transcribe_audio: { readOnlyHint: true, openWorldHint: true, destructiveHint: false, consequential: false },
    ffmpeg_probe_video: { readOnlyHint: true, openWorldHint: true, destructiveHint: false, consequential: false },
    ffmpeg_edit_video: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, consequential: true }
  };

  const TOOL_PAYMENT_INFO = {
    generate_image: {
      intent: 'charge',
      method: 'card',
      amount: '1',
      currency: 'USD',
      description: 'Generate an AI image (Shorts credit usage depends on model and image count).'
    },
    generate_video: {
      intent: 'charge',
      method: 'card',
      amount: '25',
      currency: 'USD',
      description: 'Render an AI video (Shorts credit usage depends on model, duration, and resolution).'
    }
  };

  uniqueTools.forEach(tool => {
    const hints = TOOL_HINTS[tool.name] || { readOnlyHint: true, openWorldHint: false, destructiveHint: false, consequential: false };
    const paymentInfo = TOOL_PAYMENT_INFO[tool.name];
    const pathName = `/api/mcp/action/${tool.name}`;
    paths[pathName] = {
      post: {
        summary: tool.description,
        operationId: tool.name,
        ...(paymentInfo ? { 'x-payment-info': paymentInfo } : {}),
        'x-openai-isConsequential': hints.consequential,
        readOnlyHint: hints.readOnlyHint,
        openWorldHint: hints.openWorldHint,
        destructiveHint: hints.destructiveHint,
        'x-openai-hints': {
          readOnlyHint: hints.readOnlyHint,
          openWorldHint: hints.openWorldHint,
          destructiveHint: hints.destructiveHint
        },
        security: [
          { OAuth2: ALL_OAUTH_SCOPES },
          { BearerAuth: [] }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: tool.inputSchema || { type: 'object' }
            }
          }
        },
        responses: {
          '200': {
            description: 'Successful tool execution result',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    content: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          type: { type: 'string' },
                          text: { type: 'string' }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          '400': { description: 'Bad Request - Invalid input parameters' },
          '401': { description: 'Unauthorized - Missing or invalid Bearer token' },
          '402': { description: 'Payment Required - Insufficient Shorts credits' },
          '500': { description: 'Internal tool execution error' }
        }
      }
    };
  });

  return {
    openapi: '3.0.1',
    'x-service-info': {
      categories: ['ai', 'media', 'video', 'image-generation'],
      docs: {
        homepage: cleanBaseUrl,
        llms: `${cleanBaseUrl}/llms.txt`
      }
    },
    info: {
      title: 'ZeroLens AI Studio API for ChatGPT',
      description: 'Complete ZeroLens AI filmmaking, motion-graphics, creative skills, voiceover, SFX, FFmpeg editing, and video production tools for ChatGPT Apps & Custom GPTs. Always call list_creative_skills / load_creative_skill (e.g. make-the-film, film-storyteller, cine-director, rive-animation, product-ad-commercial-director, ugc-product-director, real-estate-floorplan-director) and list_templates before directing films, ads, explainers, or motion graphics.',
      version: '2.0.0',
      contact: {
        name: 'ZeroLens Support',
        url: 'https://zerolens.in'
      }
    },
    servers: [
      {
        url: cleanBaseUrl,
        description: 'ZeroLens Production Server'
      }
    ],
    components: {
      securitySchemes: {
        OAuth2: {
          type: 'oauth2',
          description: 'ZeroLens OAuth 2.0 Authorization Code Grant for ChatGPT App',
          flows: {
            authorizationCode: {
              authorizationUrl: `${cleanBaseUrl}/api/mcp/auth/authorize`,
              tokenUrl: `${cleanBaseUrl}/api/mcp/auth/token`,
              scopes: {
                'generate_image': 'Generate AI images using ZeroLens models',
                'generate_video': 'Render cinematic AI videos, voiceovers, SFX, motion graphics, and FFmpeg edits',
                'check_generation': 'Check status and retrieve rendered assets',
                'list_projects': 'Access user projects and folders',
                'get_project': 'Read project details and @-mention continuity plates',
                'get_usage': 'View account tier and credit balance',
                'search': 'Browse creative skills, templates, transcription, video decomposition, and studio search',
                'fetch': 'Fetch full project or generation records'
              }
            }
          }
        },
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'ZeroLens API Access Token or Supabase session JWT'
        }
      }
    },
    security: [
      { OAuth2: [] },
      { BearerAuth: [] }
    ],
    paths
  };
}
