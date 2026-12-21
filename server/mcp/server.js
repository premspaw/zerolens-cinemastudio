/**
 * 🚀 ZeroLens OpenAI App & MCP Server
 * Conforms to Model Context Protocol (MCP) standards for ChatGPT OpenAI Apps.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema
} from '@modelcontextprotocol/sdk/types.js';

import { MEDIA_MIME, mediaResource, imagePreview } from './ui/mediaResult.js';
import { MENU_URI, editMenuTool, editMenuResource, editChoices, menuChoices } from './ui/editMenu.js';
import {
  AI_STUDIO_PICKER_URI,
  aiStudioPickerTool,
  aiStudioPickerResult,
  aiStudioPickerResource,
} from './ui/aiStudioPicker.js';
import { emitMcpJobEvent } from './mcpLiveBus.js';
import { executeStudioTool, getStudioToolDefinitions } from './tools/studioTools.js';

import { getImageToolDefinitions, executeGenerateImage } from './tools/imageTools.js';
import { OMNI_DESCRIPTION, getVideoToolDefinitions, executeGenerateVideo } from './tools/videoTools.js';
import { getStatusToolDefinitions, executeCheckGeneration } from './tools/statusTools.js';
import { getProjectToolDefinitions, executeListProjects, executeGetProject } from './tools/projectTools.js';
import { getUsageToolDefinitions, executeGetUsage } from './tools/usageTools.js';
import { getSearchToolDefinitions, executeSearch, executeFetch } from './tools/searchTools.js';
import {
  getProductionToolDefinitions,
  executeRenderMotionVideo,
  executeStitchMovieClips,
  executeDecomposeVideo
} from './tools/productionTools.js';
import {
  getSkillToolDefinitions,
  executeListCreativeSkills,
  executeLoadCreativeSkill,
  prepareAnimation,
  executeListTemplates
} from './tools/skillTools.js';
import {
  getVoiceToolDefinitions,
  executeGenerateVoiceover,
  executeGenerateSfx,
  executeTranscribeAudio
} from './tools/voiceTools.js';
import {
  getFfmpegToolDefinitions,
  executeFfmpegProbeVideo,
  executeFfmpegEditVideo
} from './tools/ffmpegTools.js';
import {
  getUploadToolDefinitions,
  executeCreateUploadUrl
} from './tools/uploadTools.js';
import {
  getRealEstate3dToolDefinitions,
  executeBuildFloorplan3d
} from './tools/realEstate3dTools.js';
import {
  ZEROLENS_MCP_INSTRUCTIONS,
  ZEROLENS_GUIDE_RESOURCES,
  readGuideResource,
  PRODUCTION_PROMPT_DEFINITIONS,
  buildProductionPromptMessage
} from './directorGuides.js';

// Legacy tools for backward compatibility with Claude / Cursor
import { handleCinemaToolCall } from './tools/cinemaTools.js';
import { registerUGCTools, handleUGCToolCall } from './tools/ugcTools.js';
import { registerMarketingTools, handleMarketingToolCall } from './tools/marketingTools.js';

/**
 * Mandatory OpenAI MCP Tool Annotations Dictionary
 */
const TOOL_ANNOTATION_DEFAULTS = {
  search: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
  fetch: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  generate_image: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  generate_video: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  check_generation: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  list_projects: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  get_project: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  get_usage: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  render_motion_video: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  stitch_movie_clips: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  decompose_video: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
  list_creative_skills: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  load_creative_skill: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  list_templates: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  generate_voiceover: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  generate_sfx: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  transcribe_audio: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
  ffmpeg_probe_video: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
  ffmpeg_edit_video: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  create_upload_url: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  build_floorplan_3d: { readOnlyHint: false, destructiveHint: false, openWorldHint: false }
};
// Chat clients can display these titles while keeping tool identifiers stable.
const EDIT_TOOL_TITLES = {
  ffmpeg_probe_video: 'Check Clip Details',
  ffmpeg_edit_video: 'Edit Video',
  render_motion_video: 'Create Animation',
  stitch_movie_clips: 'Combine Clips',
  transcribe_audio: 'Transcribe Speech',
  check_generation: 'Check Progress',
};
const TOOL_REQUIRED_SCOPES = {
  edit_video: 'generate_video', split_footage: 'generate_video', create_animation: 'generate_video',
  show_edit_menu: 'search',
  show_ai_video_templates: 'search',
  prepare_animation: 'search',
  cinema_generate_video: 'generate_video', cinema_generate_image: 'generate_image',
  cinema_get_task_status: 'check_generation', cinema_list_user_assets: 'search',
  search: 'search', fetch: 'fetch', generate_image: 'generate_image', generate_video: 'generate_video',
  check_generation: 'check_generation', list_projects: 'list_projects', get_project: 'get_project', get_usage: 'get_usage',
  render_motion_video: 'generate_video', stitch_movie_clips: 'generate_video', decompose_video: 'search',
  list_creative_skills: 'search', load_creative_skill: 'search', list_templates: 'search',
  generate_voiceover: 'generate_video', generate_sfx: 'generate_video', transcribe_audio: 'search',
  ffmpeg_probe_video: 'search', ffmpeg_edit_video: 'generate_video',
  create_upload_url: 'search',
  build_floorplan_3d: 'generate_image'
};

/**
 * Returns all tool definitions exposed to ChatGPT with guaranteed annotations
 */
export function getAllMcpTools() {
  const tools = [
    editMenuTool,
    aiStudioPickerTool,
    ...getStudioToolDefinitions(),
    ...getSearchToolDefinitions(),
    ...getImageToolDefinitions(),
    ...getVideoToolDefinitions(),
    ...getStatusToolDefinitions(),
    ...getProjectToolDefinitions(),
    ...getUsageToolDefinitions(),
    ...getProductionToolDefinitions(),
    ...getFfmpegToolDefinitions(),
    ...getSkillToolDefinitions(),
    ...getVoiceToolDefinitions(),
    ...getUploadToolDefinitions(),
    ...getRealEstate3dToolDefinitions()
  ];

  return tools.map((tool) => {
    const ann = TOOL_ANNOTATION_DEFAULTS[tool.name] || {
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: false
    };

    const resolvedAnnotations = {
      readOnlyHint: Boolean(tool.annotations?.readOnlyHint ?? ann.readOnlyHint),
      destructiveHint: Boolean(tool.annotations?.destructiveHint ?? ann.destructiveHint),
      openWorldHint: Boolean(tool.annotations?.openWorldHint ?? ann.openWorldHint)
    };

    return {
      ...tool,
      ...(EDIT_TOOL_TITLES[tool.name] ? { title: EDIT_TOOL_TITLES[tool.name] } : {}),
      _meta: {
        ...tool._meta,
        ...(tool._meta?.ui?.resourceUri ? { 'openai/outputTemplate': tool._meta.ui.resourceUri } : {}),
        ...(tool.name === 'check_generation' ? { ui: { visibility: ['app', 'model'] }, 'openai/widgetAccessible': true } : {}),
        securitySchemes: [{ type: 'oauth2', scopes: ['generate_image', 'generate_video', 'check_generation', 'list_projects', 'get_project', 'get_usage', 'search', 'fetch'] }]
      },
      annotations: resolvedAnnotations,
      provided_tool_annotations: resolvedAnnotations,
      readOnlyHint: resolvedAnnotations.readOnlyHint,
      destructiveHint: resolvedAnnotations.destructiveHint,
      openWorldHint: resolvedAnnotations.openWorldHint
    };
  });
}

const LIVE_MEDIA_TOOLS = new Map([
  ['generate_image', 'image'],
  ['generate_video', 'video'],
  ['generate_voiceover', 'audio'],
  ['generate_sfx', 'audio'],
  ['render_motion_video', 'video'],
  ['stitch_movie_clips', 'video'],
]);

async function executeMcpToolInternal(name, args, user, deps) {
  switch (name) {
    case 'show_edit_menu':
      return menuChoices(args?.section);

    case 'show_ai_video_templates':
      return aiStudioPickerResult(args?.category);

    case 'edit_video':
    case 'split_footage':
    case 'create_animation':
      return executeStudioTool(name, args, user, deps);

    case 'search':
      return await executeSearch(args, user, deps);

    case 'fetch':
      return await executeFetch(args, user, deps);

    case 'generate_image':
      return await executeGenerateImage(args, user, deps);

    case 'generate_video':
      return await executeGenerateVideo(args, user, deps);

    case 'check_generation':
      return await executeCheckGeneration(args, user, deps);

    case 'list_projects':
      return await executeListProjects(args, user, deps);

    case 'get_project':
      return await executeGetProject(args, user, deps);

    case 'get_usage':
      return await executeGetUsage(args, user, deps);

    case 'render_motion_video':
      return await executeRenderMotionVideo(args, user, deps);

    case 'stitch_movie_clips':
      return await executeStitchMovieClips(args, user, deps);

    case 'decompose_video':
      return await executeDecomposeVideo(args, user, deps);

    case 'list_creative_skills':
      return await executeListCreativeSkills(args);

    case 'load_creative_skill':
      return await executeLoadCreativeSkill(args);

    case 'list_templates':
      return await executeListTemplates(args);

    case 'prepare_animation':
      return prepareAnimation(args);

    case 'generate_voiceover':
      return await executeGenerateVoiceover(args, user, deps);

    case 'generate_sfx':
      return await executeGenerateSfx(args, user, deps);

    case 'transcribe_audio':
      return await executeTranscribeAudio(args, user, deps);

    case 'ffmpeg_probe_video':
      return await executeFfmpegProbeVideo(args, user, deps);

    case 'ffmpeg_edit_video':
      return await executeFfmpegEditVideo(args, user, deps);

    case 'create_upload_url':
      return await executeCreateUploadUrl(args, user, deps);

    case 'build_floorplan_3d':
      return await executeBuildFloorplan3d(args, user, deps);

    default:
      // Fallback for legacy names
      if (name.startsWith('cinema_')) {
        return await handleCinemaToolCall(name, args, user, deps);
      } else if (name.startsWith('ugc_')) {
        return await handleUGCToolCall(name, args);
      } else if (name.startsWith('marketing_')) {
        return await handleMarketingToolCall(name, args);
      }
      throw new Error(`Unknown MCP tool requested: ${name}`);
  }
}

/**
 * Dispatch an MCP tool call by name
 */
export async function dispatchMcpToolCall(name, args, user, deps = {}) {
  if(!user?.id)throw new Error('Unauthorized');
  const requiredScope=TOOL_REQUIRED_SCOPES[name];
  if(requiredScope && user.authMethod==='oauth2' && !user.scopes?.includes(requiredScope))throw new Error('Insufficient scope');

  const mediaType = LIVE_MEDIA_TOOLS.get(name);
  if (!mediaType) {
    return await executeMcpToolInternal(name, args, user, deps);
  }

  const jobId = `mcp_${name}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const jobMeta = {
    jobId,
    tool: name,
    type: mediaType,
    prompt: args?.prompt || args?.text || args?.script || `Cloud MCP ${name.replace(/_/g, ' ')}`,
    model: args?.model || args?.engine || 'Cloud MCP',
    aspect: args?.aspect_ratio || args?.aspectRatio || (mediaType === 'video' ? '16:9' : '1:1'),
    projectId: args?.project_id || args?.projectId || 'default',
  };

  emitMcpJobEvent(user.id, 'started', {
    ...jobMeta,
    status: 'generating',
    loading: true,
  });

  try {
    const result = await executeMcpToolInternal(name, args, user, deps);
    const urls = Array.isArray(result?.urls)
      ? result.urls.filter(Boolean)
      : [result?.url || result?.image_url || result?.video_url || result?.audio_url].filter(Boolean);
    const realJobId = result?.generation_id || result?.job_id || jobId;
    const rawStatus = String(result?.status || '').toLowerCase();
    const isAsyncPending = urls.length === 0 && ['processing', 'queued', 'pending', 'generating'].includes(rawStatus);

    if (isAsyncPending) {
      // Replace the temporary tool-call placeholder id with the real generation_id
      // and keep it live in the UI while the background worker renders.
      emitMcpJobEvent(user.id, 'processing', {
        ...jobMeta,
        jobId: realJobId,
        previousJobId: realJobId !== jobId ? jobId : undefined,
        status: 'generating',
        loading: true,
        progress: result?.progress ?? 10,
      });
    } else {
      emitMcpJobEvent(user.id, 'completed', {
        ...jobMeta,
        jobId: realJobId,
        previousJobId: realJobId !== jobId ? jobId : undefined,
        status: result?.status || 'completed',
        loading: false,
        url: urls[0] || null,
        urls,
      });
    }
    return result;
  } catch (err) {
    emitMcpJobEvent(user.id, 'failed', {
      ...jobMeta,
      status: 'failed',
      loading: false,
      error: err?.message || 'MCP generation failed',
    });
    throw err;
  }
}

/**
 * Factory to create an MCP Server instance with bound dependencies and optional user context
 */
export function createZeroLensMcpServer(userContext = null, deps = {}) {
  const server = new Server(
    {
      name: 'zerolens-app',
      version: '2.0.0'
    },
    {
      capabilities: {
        tools: {},
        prompts: {},
        resources: {}
      },
      instructions: ZEROLENS_MCP_INSTRUCTIONS
    }
  );

  // List all registered UI and data resources (MCP Apps standard)
  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
      resources: [
        { uri: MENU_URI, name: 'ZeroLens Editing Shortcuts', mimeType: MEDIA_MIME },
        { uri: AI_STUDIO_PICKER_URI, name: 'ZeroLens AI Video & UGC Template Picker', mimeType: MEDIA_MIME },
        {
          uri: 'ui://zerolens/image-result.html',
          name: 'ZeroLens Image Preview Widget',
          description: 'Interactive high-resolution image preview widget with ZeroLens Studio actions',
          mimeType: MEDIA_MIME
        },
        {
          uri: 'ui://zerolens/video-result.html',
          name: 'ZeroLens Video Player Widget',
          description: 'Interactive high-definition video player widget with ZeroLens Studio controls',
          mimeType: MEDIA_MIME
        },
        ...ZEROLENS_GUIDE_RESOURCES
      ]
    };
  });

  // Read resource content
  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const { uri } = request.params;
    if (uri === MENU_URI) return { contents: [editMenuResource()] };
    if (uri === AI_STUDIO_PICKER_URI) return { contents: [aiStudioPickerResource()] };
    const guideText = readGuideResource(uri);
    if (guideText) {
      return {
        contents: [
          {
            uri,
            mimeType: 'text/markdown',
            text: guideText
          }
        ]
      };
    }
    if (typeof uri === 'string' && uri.startsWith('zerolens://skills/')) {
      const skillId = uri.slice('zerolens://skills/'.length).trim();
      const loaded = await executeLoadCreativeSkill({ skill_id: skillId });
      return {
        contents: [
          {
            uri,
            mimeType: 'text/markdown',
            text: loaded.content
          }
        ]
      };
    }
    if (uri === 'ui://zerolens/image-result.html' || uri === 'ui://zerolens/video-result.html') {
      return { contents: [mediaResource(uri)] };
    }
    throw new Error(`Resource not found: ${uri}`);
  });

  // List all registered tools
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: getAllMcpTools()
    };
  });

  // List all available guided prompt workflows
  server.setRequestHandler(ListPromptsRequestSchema, async () => {
    return {
      prompts: [
        ...editChoices.map(({ id, label, text }) => ({ name: id, title: label, description: text, arguments: [] })),
        ...PRODUCTION_PROMPT_DEFINITIONS,
        {
          name: 'create_video',
          description: `Confirm engine, aspect ratio, duration and price before rendering. ${OMNI_DESCRIPTION}`,
          arguments: [
            {
              name: 'prompt',
              description: 'Scene description or video concept',
              required: true
            }
          ]
        },
        {
          name: 'create_carousel',
          description: 'Design and generate a multi-slide social media carousel (LinkedIn / Instagram). Asks for format/ratio, plans each slide, and renders every image inline.',
          arguments: [
            {
              name: 'topic',
              description: 'Topic or headline of the carousel',
              required: true
            },
            {
              name: 'slides_count',
              description: 'Number of slides (default: 4)',
              required: false
            },
            {
              name: 'aspect_ratio',
              description: 'Aspect ratio (e.g. 1:1, 4:5, 3:4, 16:9)',
              required: false
            }
          ]
        },
        {
          name: 'create_image',
          description: 'Generate high-fidelity AI images. Confirms model (Nano Banana 2 vs GPT Image 2.5), aspect ratio, and style, then embeds the image directly in chat.',
          arguments: [
            {
              name: 'prompt',
              description: 'Description of the image to generate',
              required: true
            }
          ]
        },
        {
          name: 'create_product_shot',
          description: 'Generate a commercial studio photograph for a product using ZeroLens Nano Banana 2.',
          arguments: [
            {
              name: 'product',
              description: 'Description of the product to photograph',
              required: true
            },
            {
              name: 'lighting_style',
              description: 'e.g. moody, soft studio, neon, sunlight',
              required: false
            }
          ]
        }
      ]
    };
  });

  // Get specific prompt content
  server.setRequestHandler(GetPromptRequestSchema, async (request) => {
    const { name, arguments: promptArgs } = request.params;
    const shortcut = editChoices.find(item => item.id === name);
    if (shortcut) {
      return {
        description: shortcut.label,
        messages: [{ role: 'user', content: { type: 'text', text: shortcut.text } }]
      };
    }

    const productionPrompt = buildProductionPromptMessage(name, promptArgs);
    if (productionPrompt) {
      return productionPrompt;
    }

    if (name === 'create_video') {
      const promptText = promptArgs?.prompt || 'Cinematic drone shot over misty mountains';
      return {
        description: `Generate an AI video for: "${promptText}"`,
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `I want to generate a video for: "${promptText}". 
DO NOT generate immediately. Please ask me to confirm:
1. Video Engine:
   - ${OMNI_DESCRIPTION}
   - "Seedance 2.5" (ByteDance Seedance 2.5 — Cinematic fidelity, 8⚡/s at 480p, 10⚡/s at 720p)
   - "Seedance Fast" (ByteDance Seedance Fast — Ultra-fast 720p rendering, 5⚡/s)
2. Aspect Ratio: "16:9" (Landscape/YouTube), "9:16" (Vertical/Instagram Reels/TikTok), or "1:1" (Square, Seedance only)?
3. Choose a resolution supported by the selected engine.
4. Duration: Default is 10 seconds (or 5s).
Once I confirm, call the ZeroLens generate_video tool with my chosen parameters and provide the generation ID.`
            }
          }
        ]
      };
    }

    if (name === 'create_image') {
      const promptText = promptArgs?.prompt || 'Futuristic cybernetic city';
      return {
        description: `Generate an image for: "${promptText}"`,
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `I want to generate an image for: "${promptText}".
DO NOT generate immediately. Please ask me to confirm:
1. Engine Choice:
   - "Nano Banana Lite" (Fast & budget-friendly generation)
   - "Nano Banana Pro" (Maximum studio detail & resolution)
   - "GPT Image 2.5 Flare" (Fast high-quality GPT model)
   - "GPT Image 2.5 Sunburst" (Deep typography, textures & editing fidelity)
2. Aspect Ratio: "1:1" Square (Instagram Feed), "9:16" Vertical (Story/Reels), "16:9" Landscape, or "3:4" Portrait?
3. Visual Aesthetic/Style: Photorealistic, Cinematic, Cyberpunk, 3D Render, or Minimalist?
Once confirmed, call ZeroLens generate_image and embed the resulting image directly in the chat with markdown: ![Image](url).`
            }
          }
        ]
      };
    }

    if (name === 'create_carousel') {
      const topic = promptArgs?.topic || 'Founder Lessons';
      const count = promptArgs?.slides_count || 4;
      const ratio = promptArgs?.aspect_ratio || '1:1';
      return {
        description: `Create a ${count}-slide carousel about ${topic}`,
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `I want to create a ${count}-slide carousel about "${topic}". First, confirm with me:
1. Engine: "Nano Banana Lite" (fast & budget), "Nano Banana Pro" (ultra detail), "GPT Image 2.5 Flare" (fast GPT), or "GPT Image 2.5 Sunburst" (typography & editing)?
2. Aspect Ratio: (recommended: ${ratio}, or 4:5 / 1:1)?
3. Visual style aesthetic?
Then plan the title, slide content, and invoke ZeroLens generate_image for each slide, embedding every image directly into the chat with Markdown (![Slide](url)).`
            }
          }
        ]
      };
    }

    if (name === 'create_product_shot') {
      const product = promptArgs?.product || 'Luxury watch';
      const style = promptArgs?.lighting_style || 'professional studio lighting';
      return {
        description: `Create a studio product shot of ${product}`,
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Generate a studio product photo of "${product}" with ${style} using ZeroLens generate_image. Make sure to embed the final image directly into the chat using markdown: ![${product}](url).`
            }
          }
        ]
      };
    }

    throw new Error(`Unknown prompt: ${name}`);
  });

  // Call tool handler - returns both structuredContent and content for OpenAI Deep Research & Plugin compatibility
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const activeUser = userContext;

    try {
      const previews = [];
      const toolDeps = name === 'generate_image' || name === 'cinema_generate_image'
        ? { ...deps, onMcpImage: async bytes => previews.push(await imagePreview(bytes)) }
        : deps;
      const result = await dispatchMcpToolCall(name, args || {}, activeUser, toolDeps);
      // Raw website widget markup wastes model context. MCP Apps fetch a
      // standalone resource and receive the structured fields separately.
      const { preview_html, widget_html, ...structuredContent } = result;
      const response = {
        structuredContent,
        content: [{ type: 'text', text: formatToolCallResponseText(name, structuredContent) }, ...previews]
      };

      // Attach UI resource metadata according to OpenAI MCP Apps standard
      if (name === 'show_edit_menu') {
        response._meta = { ui: { resourceUri: MENU_URI } };
      } else if (name === 'show_ai_video_templates') {
        response._meta = {
          ui: { resourceUri: AI_STUDIO_PICKER_URI },
          'openai/outputTemplate': AI_STUDIO_PICKER_URI,
        };
      } else if (name === 'generate_image') {
        response._meta = {
          ui: {
            resourceUri: 'ui://zerolens/image-result.html'
          }
        };
      } else if (['generate_video', 'render_motion_video', 'stitch_movie_clips', 'ffmpeg_edit_video', 'edit_video', 'create_animation'].includes(name)) {
        response._meta = {
          ui: {
            resourceUri: 'ui://zerolens/video-result.html'
          }
        };
      }

      return response;
    } catch (err) {
      console.error(`[MCP Tool Error] ${name}:`, err);
      return {
        content: [
          {
            type: 'text',
            text: `Error executing ${name}: ${err.message}`
          }
        ],
        isError: true
      };
    }
  });

  return server;
}

/**
 * Formats the response text for ChatGPT / Claude / AI agents so it prominently
 * features ZeroLens Studio branding, credits, and markdown-rendered media.
 */
export function formatToolCallResponseText(name, result) {
  if (!result || typeof result !== 'object') {
    return typeof result === 'string' ? result : JSON.stringify(result, null, 2);
  }

  if (name === 'prepare_animation') {
    return `[Open ${result.template} in ZeroLens](${result.draft_url}) · ${result.duration_sec}s · ${result.aspect_ratio}\nReview your brief in Generate Motion. No credits spent. Anyone with this link can read the brief.`;
  }

  if (result.status === 'awaiting_approval') {
    return `${result.action} costs ${result.credits_required} Shorts credits in total. Nothing started. Ask for approval before proceeding.`;
  }
  if (name === 'split_footage') {
    return [
      result.message || `Splitting your video at ${result.split_sec} seconds.`,
      ...result.clips.map((clip, i) => `Part ${i + 1} · ${clip.start_sec}–${clip.end_sec}s · Job ${clip.generation_id}`),
      `Total charged · ${result.credits_used} Shorts credits. Check progress on each job for its download link.`,
    ].join('\n');
  }

  if (name === 'show_edit_menu') {
    if (result.section === 'animations') {
      return ['Choose an animation style, then describe your idea. Ask for a video or an editable brief in ZeroLens.', ...result.templates.map(item => item.label)].join('\n');
    }
    return ['Choose an edit or describe it in your own words.', ...result.shortcuts.map(item => item.shortcut + '  ' + item.label)].join('\n');
  }

  if (name === 'show_ai_video_templates') {
    return [
      'Choose a ZeroLens template to start:',
      ...(result.templates || []).map((t) => `- **${t.label}** (${t.badge}): ${t.subtitle}`),
    ].join('\n');
  }

  if (name === 'generate_image') {
    const rawList = result.urls?.length ? result.urls : (result.url ? [result.url] : (result.raw_cdn_url ? [result.raw_cdn_url] : []));
    const cleanUrls = rawList.filter(u => typeof u === 'string' && u.startsWith('http') && !u.includes('/api/proxy-image'));
    const urls = cleanUrls.length ? cleanUrls : (result.url ? [result.url] : []);

    const mediaMarkdown = urls
      .map((u, i) => {
        const label = urls.length > 1 ? `Image ${i + 1}` : 'Generated Image';
        return `![${label}](${u})\n\n[🖼️ **View / Download Full-Resolution Image**](${u})`;
      })
      .join('\n\n');

    return [
      mediaMarkdown,
      ``,
      `### 🎨 Generated via ZeroLens Studio`,
      ``,
      `* **Prompt:** "${result.prompt || ''}"`,
      `* **Engine:** \`${result.model || 'Nano Banana 2'}\``,
      `* **Aspect Ratio:** \`${result.aspect_ratio || '1:1'}\``,
      `* **Direct Image Link:** ${urls[0] ? `[${urls[0]}](${urls[0]})` : 'N/A'}`,
      `* **Shorts Credits Deducted:** \`${result.credits_used ?? 1}\``,
      `* **Remaining Shorts Balance:** \`${result.remaining_balance ?? 'N/A'}\``,
      `* **Job ID:** \`${result.generation_id || ''}\``,
      ``,
      `---`,
      `*Created with [ZeroLens Studio](https://zerolens.in)*`
    ].join('\n');
  }

  if (['render_motion_video', 'stitch_movie_clips', 'ffmpeg_edit_video', 'edit_video', 'create_animation'].includes(name)) {
    const label = ['render_motion_video', 'create_animation'].includes(name) ? 'Animation' : name === 'stitch_movie_clips' ? 'Combining clips' : 'Video edit';
    return [
      `### 🎬 ${label} Started — ZeroLens Studio`,
      ``,
      `* **Status:** \`${result.status || 'processing'}\``,
      `* **Aspect Ratio:** \`${result.aspect_ratio || '9:16'}\``,
      ...(result.clip_count ? [`* **Clips:** \`${result.clip_count}\``] : []),
      `* **Shorts Credits Deducted:** \`${result.credits_used ?? 0}\``,
      `* **Job ID:** \`${result.generation_id || ''}\``,
      ``,
      'Ask “Is my video ready?” in this chat to get the download link.',
      ``,
      `---`,
      `*Created with [ZeroLens Studio](https://zerolens.in)*`
    ].join('\n');
  }

  if (name === 'generate_video') {
    const duration = result.duration || 10;
    const rate = result.cost_per_second || (result.credits_used ? Math.round(result.credits_used / duration) : 5);
    return [
      `### 🎬 Generated via ZeroLens Studio`,
      ``,
      `* **Status:** \`${result.status || 'processing'}\``,
      `* **Engine:** \`${result.engine || 'Seedance 2.5'}\``,
      `* **Prompt:** "${result.prompt || ''}"`,
      `* **Aspect Ratio:** \`${result.aspect_ratio || '16:9'}\``,
      `* **Resolution:** \`${result.resolution || '720p'}\``,
      `* **Duration:** \`${duration}s\``,
      `* **Rate:** \`${rate} Shorts/sec\``,
      `* **Shorts Credits Deducted:** \`${result.credits_used ?? (duration * rate)}\` (${duration}s × ${rate} credits/sec)`,
      `* **Remaining Shorts Balance:** \`${result.remaining_balance ?? 'N/A'}\``,
      `* **Job ID:** \`${result.generation_id || ''}\``,
      ``,
      result.video_url
        ? `[🎥 Watch Generated Video](${result.video_url})`
        : `⏳ **Rendering in progress.** *Please call \`check_generation\` with Job ID \`${result.generation_id}\` to retrieve the video link.*`,
      ``,
      `---`,
      `*Created with [ZeroLens Studio](https://zerolens.in)*`
    ].join('\n');
  }

  if (name === 'check_generation') {
    const mediaUrl = result.result_url || result.video_url || result.output_url;
    if (result.status === 'completed' && mediaUrl) {
      return [
        `### ✨ ZeroLens Studio: Media Ready!`,
        ``,
        `* **Status:** \`completed\``,
        `* **Job ID:** \`${result.generation_id || ''}\``,
        `* **Media URL:** [📥 Download / Watch Result](${mediaUrl})`,
        ``,
        `---`,
        `*Created with [ZeroLens Studio](https://zerolens.in)*`
      ].join('\n');
    }
    return JSON.stringify({ generation_id: result.generation_id, status: result.status,
      progress: result.progress, error: result.error, refunded: result.refunded });
  }

  if (name === 'get_usage') {
    return [
      `### 💳 ZeroLens Studio Account Status`,
      ``,
      `* **User:** \`${result.email || 'Creator'}\``,
      `* **Shorts Balance:** \`${result.shorts_balance ?? 0} Credits\``,
      `* **Subscription Tier:** \`${result.tier || 'Standard'}\``,
      ``,
      `---`,
      `*Manage your account at [ZeroLens Studio](https://zerolens.in)*`
    ].join('\n');
  }

  return JSON.stringify(result, null, 2);
}
