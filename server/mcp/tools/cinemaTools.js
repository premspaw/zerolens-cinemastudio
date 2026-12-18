/**
 * 🎬 Cinema Studio MCP Tools
 * Exposes video generation (Seedance 2.0, Seedance Fast, Veo 3.1, Omni Flash),
 * image generation (Nano Banana 2, GPT Image Pro), status polling, and asset queries.
 */

import { executeGenerateVideo, getVideoToolDefinitions } from './videoTools.js';
import { executeGenerateImage } from './imageTools.js';
import { executeCheckGeneration } from './statusTools.js';

export function registerCinemaTools() {
  const video = getVideoToolDefinitions()[0];
  const { aspect_ratio, generate_audio, ...params } = video.inputSchema.properties;
  return [
    {
      ...video,
      name: 'cinema_generate_video',
      inputSchema: {
        ...video.inputSchema,
        properties: { ...params, aspectRatio: aspect_ratio, generateAudio: generate_audio }
      }
    },
    {
      name: 'cinema_generate_image',
      description: 'Generate high-fidelity AI image masterworks using Nano Banana 2 (NB2) or GPT Image Pro.',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: { 
            type: 'string', 
            description: 'Detailed image prompt describing subject, composition, background details, lighting style.' 
          },
          engine: { 
            type: 'string', 
            enum: ['gemini-nano-banana-3', 'gpt-image-2.5-sunburst', 'gpt-image-2.5-flare', 'nano-banana-2', 'nano-banana-pro', 'nano-banana-2-lite', 'gpt-image-2'],
            default: 'gpt-image-2.5-sunburst' 
          },
          aspectRatio: { 
            type: 'string', 
            enum: ['16:9', '9:16', '1:1'], 
            default: '16:9' 
          },
          style: {
            type: 'string',
            enum: ['cinematic', 'photorealistic', 'anime', '3d-render'],
            description: 'Visual style preset'
          }
        },
        required: ['prompt']
      }
    },
    {
      name: 'cinema_get_task_status',
      description: 'Query asynchronous rendering status of a video generation task.',
      inputSchema: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'The task ID returned from video generation initialization' },
          engine: { type: 'string', description: 'Engine used for task (e.g. seedace, seedance-fast)' }
        },
        required: ['taskId']
      }
    },
    {
      name: 'cinema_list_user_assets',
      description: 'Retrieve recent generated videos and images from the Cinema Studio gallery.',
      inputSchema: {
        type: 'object',
        properties: {
          userId: { type: 'string', description: 'Target user ID' },
          limit: { type: 'number', description: 'Max number of assets to return', default: 20 }
        }
      }
    }
  ];
}

export async function handleCinemaToolCall(name, args, user, deps) {
  const API_BASE = (process.env.API_BASE_URL || process.env.PUBLIC_APP_URL || (process.env.NODE_ENV === 'production' ? 'https://zerolens.in' : `http://localhost:${process.env.PORT || 3002}`)).replace(/\/+$/, '');
  
  // Legacy names use the same scoped identity, billing and job handler.
  if (name === 'cinema_generate_video') {
    return executeGenerateVideo({
      ...args, aspect_ratio: args.aspectRatio ?? args.aspect_ratio,
      generate_audio: args.generateAudio ?? args.generate_audio
    }, user, deps);
  }
  if (name === 'cinema_generate_image') {
    return executeGenerateImage({
      ...args, model: args.engine ?? args.model, aspect_ratio: args.aspectRatio ?? args.aspect_ratio
    }, user, deps);
  }
  if (name === 'cinema_get_task_status') {
    return executeCheckGeneration({ generation_id: args.taskId }, user, deps);
  }

  if (name === 'cinema_list_user_assets') {
    const userId = user.id;
    const limit = args.limit || 20;
    const resp = await fetch(`${API_BASE}/api/get-user-assets?userId=${userId}&limit=${limit}`);
    const result = await resp.json();
    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]
    };
  }

  throw new Error(`Unhandled Cinema Studio tool: ${name}`);
}
