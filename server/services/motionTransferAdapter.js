import { usesFullMotionClip } from '../config/motionTransferModels.js';
/**
 * ZeroLens Motion Transfer Studio — Provider Adapter
 *
 * 100% Google Vertex AI (Vision, Subject Forensics, Nano Banana 2 Sheets/Plates,
 * Prompt Compiler) + Topview Seedance 2.5 / 2.0 Fast Omni Reference + Optional
 * self-hosted Modal T4 Depth Anything V2 (with seamless Direct V2V fallback).
 *
 * ZERO Muapi, ZERO Fal, ZERO logged API keys.
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
const execFileAsync = promisify(execFile);
import { Storage } from '@google-cloud/storage';
import { GoogleGenAI } from '@google/genai';
import { GoogleAuth } from 'google-auth-library';
import { setTimeout as delay } from 'node:timers/promises';
import { callVertexGenerateContent, getVertexGenAIClient, getVertexAccessToken, getFallbackVertexGenAIClient } from '../lib/vertexClient.js';
import { isTopviewMagi2Configured, runTopviewMagi2AndPoll, runTopviewHappyWanAndPoll, pollTopviewHappyWanPredictionOnce } from './topviewMagi2Fallback.js';
import { createVivixVideoService, vivixCdnUrl } from './vivixVideoService.js';
import { VIVIX_AUTO_MODEL_ID } from '../../src/config/vivixVideo.js';
import {
  VIDEO_VISION_SYSTEM_PROMPT,
  SUBMIT_MOTION_ANALYSIS_TOOL,
  SUBJECT_INSPECTOR_SYSTEM_PROMPT,
  SUBMIT_SUBJECT_FORENSICS_TOOL,
  PROMPT_COMPILER_SYSTEM_PROMPT,
  SUBMIT_COMPILED_PROMPT_TOOL,
  buildCharacterSheetPrompt,
  buildEnvironmentPlatePrompt,
  buildSwappedFirstFramePrompt,
  buildCompilerUserPrompt,
} from './motionTransferPrompts.js';

const VERTEX_SAFETY_OFF = [
  { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'OFF' },
  { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'OFF' },
  { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'OFF' },
  { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'OFF' },
];

const TOPVIEW_BASE = 'https://platform-backend.topview.ai/api/v1';

function getTopviewApiKey() {
  return (
    process.env.TOPVIEW_API_PLATFORM_KEY ||
    process.env.TOPVIEW_API_KEY ||
    process.env.PLATFORM_API_KEY ||
    ''
  ).trim();
}

function safeParseJson(text, fallback = {}) {
  if (!text || typeof text !== 'string') return fallback;
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

function resolveVertexImageModel(slotModel) {
  const m = String(slotModel || '').trim().toLowerCase();
  if (!m || m === 'nano-banana-2.1' || m === 'gemini-nano-banana-2.1') {
    return 'gemini-nano-banana-2.1';
  }
  if (m === 'nano-banana-2' || m === 'nano-banana-2-edit') {
    return 'gemini-nano-banana-3';
  }
  if (m === 'nano-banana-pro') {
    return 'gemini-3-pro-image-preview';
  }
  return slotModel;
}

/**
 * Resolves the active paid Vertex AI OAuth2 Service Account JSON.
 * Prefers `zerolensai-sa.json` (the new paid Vertex project in `.env`) over legacy `new-zerolens-api.json`.
 */
function resolveMotionVertexServiceAccount() {
  const candidates = [
    path.join(process.cwd(), 'zerolensai-sa.json'),
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    path.join(process.cwd(), 'new-zerolens-api.json'),
  ].filter(Boolean);

  for (const keyFile of candidates) {
    if (fs.existsSync(keyFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
        if (parsed?.project_id) {
          return { keyFile, projectId: parsed.project_id };
        }
      } catch (_) {}
    }
  }
  return { keyFile: null, projectId: process.env.GOOGLE_PROJECT_ID || 'zerolensai' };
}

function resolveMotionModelLocation(model) {
  const m = String(model || '').toLowerCase();
  if (m === 'gemini-2.5-flash' || m === 'gemini-2.5-flash-image') return 'us-central1';
  if (m.includes('neon')) return 'eu';
  if (m.includes('hydrogen') || m.includes('argon') || m.includes('carbon')) return 'us';
  return 'global';
}

/**
 * Creates a Vertex AI OAuth2 GoogleGenAI client bound strictly to the resolved paid service account
 * (`zerolensai-sa.json`), avoiding both API-key 401s and legacy project billing 403s.
 */
async function getMotionVertexClient({ model, locationOverride = null, timeoutMs = 180000 } = {}) {
  const { keyFile, projectId } = resolveMotionVertexServiceAccount();
  const location = locationOverride || resolveMotionModelLocation(model);

  if (keyFile) {
    const client = new GoogleGenAI({
      vertexai: true,
      project: projectId,
      location,
      googleAuthOptions: { keyFilename: keyFile },
      ...(Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
        ? { httpOptions: { timeout: Number(timeoutMs) } }
        : {}),
    });
    return { client, projectId, keyFile, location, authMode: 'vertex-oauth2-sa' };
  }

  const res = await getVertexGenAIClient({ model, locationOverride, timeoutMs });
  return { client: res.client, projectId: res.projectId, keyFile: null, location: res.location, authMode: 'vertex-default-sa' };
}

async function getMotionVertexAccessToken() {
  const { keyFile, projectId } = resolveMotionVertexServiceAccount();
  if (keyFile) {
    const auth = new GoogleAuth({
      keyFile,
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });
    const client = await auth.getClient();
    const tokenRes = await client.getAccessToken();
    const token = tokenRes?.token || tokenRes;
    if (token) return { token, projectId, keyFile };
  }
  const token = await getVertexAccessToken();
  return { token, projectId, keyFile };
}

/**
 * Creates a Google AI Studio GoogleGenAI client for LLM brain processing (Gemini 4 Carbon & Neon).
 * Image generation/editing and Omni Video stay strictly on Vertex AI via `getMotionVertexClient`.
 */
function getMotionAiStudioClient({ timeoutMs = 180000 } = {}) {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_STUDIO_API_KEY || '').trim();
  if (!apiKey || apiKey === 'VERTEX_AI_CLIENT') return null;
  return new GoogleGenAI({
    apiKey,
    ...(Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
      ? { httpOptions: { timeout: Number(timeoutMs) } }
      : {}),
  });
}

export function createMotionTransferAdapter(deps = {}) {
  const { uploadToR2OrGcs } = deps;

  async function renderWithVivix({
    prompt, referenceImageUrls, referenceVideoUrl, durationSec, resolution, aspectRatio,
    mode, existingTaskId, onTaskId,
  }) {
    const apiKey = process.env.VIVIX_API_KEY?.trim();
    if (!deps.vivixService && !apiKey) throw new Error('Film is unavailable because Vivix is not configured.');
    const service = deps.vivixService || createVivixVideoService({ apiKey });
    let taskId = existingTaskId;
    if (!taskId) {
      const video = await service.uploadMotionReference(referenceVideoUrl);
      const direction = prompt.replace(/@Video(\d*)\b/gi, (_, index) => 'video ' + (index || 1))
        .replace(/@Image(\d+)\b/gi, 'image $1');
      const modeDirective = mode === 'object_swap'
        ? 'Use reference video 1 for the person, hands, body motion, camera movement, lighting, and background. Replace ONLY the target object/product with reference image 1 while preserving natural hand grip, scale, shadows, and reflections.\n'
        : mode === 'location_swap'
          ? 'Use reference video 1 for the person, clothing, body motion, camera movement, and timing. Replace ONLY the background environment/location with reference image 1 while matching natural lighting and perspective.\n'
          : mode === 'motion_transfer'
            ? 'Completely replace the performing person in reference video 1 with the EXACT complete person from reference image 1 — match their exact face, facial features, 3/4 face profile, eyes, nose, lips, jawline, skin tone, hairstyle, body build, and full outfit/costume from reference image 1. Do NOT keep or blend the original actor\'s face or head from reference video 1. Use reference video 1 strictly for body motion, gestures, head movement, camera movement, framing, and timing.\n'
            : 'Use reference video 1 for the motion, camera movement, and timing.\n';
      const shot = await service.prepareShot({
        prompt: modeDirective + direction,
        duration: durationSec,
        resolution,
        aspectRatio: aspectRatio === '4:5' ? '3:4' : aspectRatio,
        referenceImages: referenceImageUrls,
        videos: [video],
      });
      taskId = await service.submitShot(shot, VIVIX_AUTO_MODEL_ID);
      await onTaskId?.(taskId, '');
    }

    const deadline = Date.now() + 12 * 60 * 1000;
    while (Date.now() < deadline) {
      const shot = await service.checkShot(taskId);
      if (shot.status === 'succeeded') {
        const rawVideoUrl = shot.video_url || shot.playback_url || shot.playback?.url || shot.output_url || shot.url;
        return { taskId, videoUrl: vivixCdnUrl(rawVideoUrl) };
      }
      if (['failed', 'canceled', 'cancelled', 'expired'].includes(shot.status)) {
        throw new Error('Vivix could not complete the Film motion transfer.');
      }
      await delay(5000);
    }
    throw new Error('Vivix timed out while rendering the Film motion transfer.');
  }

  function isRateLimitError(err) {
    const msg = String(err?.message || err || '');
    return err?.status === 429 || err?.code === 429 || /429|RESOURCE_EXHAUSTED/i.test(msg);
  }

  /**
   * Shared LLM Brain runner for Motion Control:
   * 1. Runs Google AI Studio FIRST with Gemini 4 Carbon & Gemini 4 Neon (highest-craft LLM brains).
   * 2. Falls back to Vertex AI (primary + legacy account) if AI Studio key is missing or throttled.
   * NOTE: Never used for Image or Video models — those stay strictly on Vertex AI.
   */
  async function runMotionLlmBrain({
    stageLabel,
    candidateModels,
    contents,
    configBuilder,
    timeoutMs = 180000,
    allowLegacyFallback = true,
  }) {
    const models = [...new Set(candidateModels.filter(Boolean))];
    let lastErr = null;

    // 1. Primary: Google AI Studio (Carbon & Neon)
    const aiStudioClient = getMotionAiStudioClient({ timeoutMs });
    if (aiStudioClient) {
      for (const candidateModel of models) {
        try {
          const response = await aiStudioClient.models.generateContent({
            model: candidateModel,
            contents,
            config: configBuilder(candidateModel, 'ai-studio'),
          });
          if (response) return response;
        } catch (err) {
          lastErr = err;
          console.warn(`[MOTION-TRANSFER] AI Studio ${stageLabel} (${candidateModel}) failed, trying next:`, err?.message || err);
          if (isRateLimitError(err)) {
            await new Promise((r) => setTimeout(r, 1800));
          }
        }
      }
    }

    // 2. Fallback: Primary Vertex AI account
    for (const candidateModel of models) {
      try {
        const locationOverride = resolveMotionModelLocation(candidateModel);
        const { client } = await getMotionVertexClient({ model: candidateModel, locationOverride, timeoutMs });
        const response = await client.models.generateContent({
          model: candidateModel,
          contents,
          config: configBuilder(candidateModel, 'vertex'),
        });
        if (response) return response;
      } catch (err) {
        lastErr = err;
        console.warn(`[MOTION-TRANSFER] Vertex ${stageLabel} (${candidateModel}) failed, trying next:`, err?.message || err);
        if (isRateLimitError(err)) {
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
    }

    // 3. Fallback: Legacy Vertex AI account (LLM text/vision only)
    if (allowLegacyFallback) {
      for (const fbModel of models.slice(0, 2)) {
        try {
          const fb = await getFallbackVertexGenAIClient({ model: fbModel, timeoutMs });
          if (!fb?.client) break;
          console.warn(`[MOTION-TRANSFER] Falling back to ${fb.projectId} for ${stageLabel} (${fbModel})`);
          const response = await fb.client.models.generateContent({
            model: fbModel,
            contents,
            config: configBuilder(fbModel, 'vertex-fallback'),
          });
          if (response) return response;
        } catch (fbErr) {
          lastErr = fbErr;
          console.warn(`[MOTION-TRANSFER] Legacy fallback ${stageLabel} (${fbModel}) failed:`, fbErr?.message || fbErr);
        }
      }
    }

    throw lastErr || new Error(`All Motion Control LLM models failed for ${stageLabel}.`);
  }

  /**
   * Slot 1: Video Vision (Google AI Studio Gemini 4 Carbon -> Neon) with native function calling (`submit_motion_analysis`).
   */
  async function analyzeSourceVideo({ videoBuffer, frameScan, mimeType = 'video/mp4', mode, durationSec, creativeBrief = '', taggedAssets = '', model }) {
    const intentBlock = creativeBrief
      ? ` USER_PROMPT: "${creativeBrief}".`
      : '';
    const assetsBlock = taggedAssets
      ? ` TAGGED_ASSETS: ${taggedAssets}.`
      : '';
    const userText =
      `Analyze this ${durationSec.toFixed(1)}-second source video for ZeroLens mode="${mode}".${assetsBlock}${intentBlock} ` +
      `Pay close attention to what the user requested in USER_PROMPT and how each tagged asset interacts with the video's subjects, hands, objects, and background. ` +
      (frameScan ? `Local scan of ${frameScan.frameCount} frames. Review motion near these times in seconds with the largest brightness changes per second: ${frameScan.peaks.map(p => p.time).join(', ')}. Check sound cues against visible actions when audio is present. ` : '') +
      `Cover the whole timeline, select optimal clean_plate_timestamps, ` +
      `and call submit_motion_analysis with the complete structured telemetry.`;

    const response = await runMotionLlmBrain({
      stageLabel: 'Video Vision',
      candidateModels: [model, 'gemini-4-carbon', 'gemini-4-neon'],
      timeoutMs: 240000,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data: videoBuffer.toString('base64'),
              },
            },
            { text: userText },
          ],
        },
      ],
      configBuilder: (candidateModel) => {
        const useThinking = /gemini-4|gemini-3\.8/i.test(candidateModel);
        return {
          systemInstruction: VIDEO_VISION_SYSTEM_PROMPT,
          tools: [{ functionDeclarations: [SUBMIT_MOTION_ANALYSIS_TOOL] }],
          toolConfig: {
            functionCallingConfig: {
              mode: 'ANY',
              allowedFunctionNames: ['submit_motion_analysis'],
            },
          },
          ...(useThinking ? { thinkingConfig: { thinkingLevel: 'MEDIUM' } } : {}),
          safetySettings: VERTEX_SAFETY_OFF,
          temperature: 0.25,
        };
      },
    });

    const parts = response?.candidates?.[0]?.content?.parts || [];
    const fnCall = parts.find((p) => p?.functionCall?.name === 'submit_motion_analysis')?.functionCall;
    const args = fnCall?.args && typeof fnCall.args === 'object' ? fnCall.args : null;

    if (args) {
      return {
        ...args,
        // Normalize lighting shortcut for downstream clean-plate prompt builder
        lighting: args.lighting || {
          direction: args.lighting_profile?.key_direction || 'natural ambient lighting',
          color_temp: args.lighting_profile?.color_temp || 'neutral',
        },
      };
    }

    const rawText = response?.text || parts.map((p) => p?.text || '').join('\n');
    const parsed = safeParseJson(rawText, null);
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }

    return {
      duration_sec: durationSec,
      camera_profile: { shot_type: 'handheld', motion_path_summary: 'Natural camera movement following the main subject.' },
      lighting: { direction: 'ambient natural light', color_temp: 'neutral' },
      environment_profile: { setting_summary: 'Original scene from the source video.' },
      beats: [
        {
          start_sec: 0,
          end_sec: durationSec,
          framing: 'medium',
          camera_move: 'Match source camera',
          body_mechanics: 'Perform exact source motion',
          face_and_gaze: 'Match source expression and gaze',
          secondary_physics: 'Natural cloth and lighting',
        },
      ],
      clean_plate_timestamps: [],
    };
  }

  /**
   * Slot 2: Vertex AI Face / Subject / Object Photo Forensics (gemini-4-neon + native tool calling).
   */
  async function inspectSubjectPhotos({ imageItems, mode, creativeBrief = '', model }) {
    const parts = [];
    imageItems.forEach((item, idx) => {
      parts.push({ text: `Reference Photo Index ${idx}:` });
      parts.push({
        inlineData: {
          mimeType: item.mimeType || 'image/jpeg',
          data: item.buffer.toString('base64'),
        },
      });
    });
    const briefLine = creativeBrief ? ` User goal/prompt: "${creativeBrief}".` : '';
    parts.push({
      text: `Inspect these ${imageItems.length} reference photos for ZeroLens mode="${mode}".${briefLine} Call submit_subject_forensics with the complete Identity/Object Lock.`,
    });

    const response = await runMotionLlmBrain({
      stageLabel: 'Subject Forensics',
      candidateModels: [model, 'gemini-4-neon', 'gemini-4-carbon'],
      timeoutMs: 120000,
      contents: [{ role: 'user', parts }],
      configBuilder: (candidateModel) => {
        const useThinking = /gemini-4|gemini-3\.8/i.test(candidateModel);
        return {
          systemInstruction: SUBJECT_INSPECTOR_SYSTEM_PROMPT,
          tools: [{ functionDeclarations: [SUBMIT_SUBJECT_FORENSICS_TOOL] }],
          toolConfig: {
            functionCallingConfig: {
              mode: 'ANY',
              allowedFunctionNames: ['submit_subject_forensics'],
            },
          },
          ...(useThinking ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}),
          safetySettings: VERTEX_SAFETY_OFF,
          temperature: 0.2,
        };
      },
    });

    const respParts = response?.candidates?.[0]?.content?.parts || [];
    const fnCall = respParts.find((p) => p?.functionCall?.name === 'submit_subject_forensics')?.functionCall;
    const args = fnCall?.args && typeof fnCall.args === 'object' ? fnCall.args : null;

    if (args) {
      return {
        ...args,
        character_sheet_index:
          typeof args.character_sheet_index === 'number' && args.character_sheet_index >= 0
            ? args.character_sheet_index
            : null,
      };
    }

    const rawText = response?.text || respParts.map((p) => p?.text || '').join('\n');
    return safeParseJson(rawText, {
      is_already_character_sheet: false,
      character_sheet_index: null,
      best_primary_index: 0,
      ranked_indices: imageItems.map((_, i) => i),
      identity_lock: {
        subject_type: mode === 'object_swap' ? 'product_object' : 'human',
        wardrobe_or_surface: 'Preserve exact subject appearance from the uploaded photos.',
      },
      warnings: [],
    });
  }

  /**
   * Helper: Calls Vertex AI image generation/editing model (Nano Banana 2.1 primary,
   * with automatic fallback to gemini-3.1-flash-image / gemini-2.5-flash-image).
   */
  async function callVertexImageModel({ model, prompt, inputImages = [], aspectRatio = '16:9' }) {
    const primaryModel = resolveVertexImageModel(model);
    const candidates = [...new Set([primaryModel, 'gemini-nano-banana-3', 'gemini-2.5-flash-image'])];

    const parts = [];
    for (const img of inputImages) {
      if (img?.buffer) {
        parts.push({
          inlineData: {
            mimeType: img.mimeType || 'image/jpeg',
            data: img.buffer.toString('base64'),
          },
        });
      }
    }
    parts.push({ text: prompt });

    let lastErr = null;
    for (const vertexModel of candidates) {
      try {
        const locationOverride = vertexModel === 'gemini-2.5-flash-image' ? 'us-central1' : 'global';
        const { client } = await getMotionVertexClient({
          model: vertexModel,
          locationOverride,
          timeoutMs: 120000,
        });

        const response = await client.models.generateContent({
          model: vertexModel,
          contents: [{ role: 'user', parts }],
          config: {
            responseModalities: ['IMAGE', 'TEXT'],
            imageConfig: { aspectRatio },
            safetySettings: VERTEX_SAFETY_OFF,
          },
        });

        const candidateParts = response?.candidates?.[0]?.content?.parts || [];
        const imgPart = candidateParts.find((p) => p?.inlineData?.data);
        if (imgPart) {
          return {
            buffer: Buffer.from(imgPart.inlineData.data, 'base64'),
            mimeType: imgPart.inlineData.mimeType || 'image/png',
          };
        }
        lastErr = new Error(`Vertex image model (${vertexModel}) returned no image data.`);
      } catch (err) {
        lastErr = err;
        console.warn(`[MOTION-TRANSFER] Image model ${vertexModel} failed, trying fallback:`, err.message);
      }
    }

    throw lastErr || new Error('All Vertex image models failed.');
  }

  /**
   * Slot 3: Character / Product 3-View Turnaround Sheet (Vertex AI Nano Banana 2).
   */
  async function generateCharacterSheet({ imageItems, mode, identityLock, model, jobId }) {
    const prompt = buildCharacterSheetPrompt({ mode, identityLock });
    const generated = await callVertexImageModel({
      model,
      prompt,
      inputImages: imageItems.slice(0, 4),
      aspectRatio: '16:9',
    });
    const ext = generated.mimeType.includes('png') ? 'png' : 'jpg';
    const url = await uploadToR2OrGcs(
      generated.buffer,
      `motion-transfer/temp/${jobId}/character_sheet.${ext}`,
      generated.mimeType
    );
    return { url, buffer: generated.buffer, mimeType: generated.mimeType };
  }

  /**
   * Slot 4: Clean Background Plate or Location Swap Plate (Vertex AI Nano Banana 2 Edit).
   */
  async function generateEnvironmentPlate({
    keyframeBuffer,
    keyframeMimeType = 'image/jpeg',
    mode,
    lighting,
    locationBrief,
    aspectRatio = '9:16',
    model,
    jobId,
    index = 0,
  }) {
    const prompt = buildEnvironmentPlatePrompt({ mode, lighting, locationBrief });
    const generated = await callVertexImageModel({
      model,
      prompt,
      inputImages: keyframeBuffer ? [{ buffer: keyframeBuffer, mimeType: keyframeMimeType }] : [],
      aspectRatio,
    });
    const ext = generated.mimeType.includes('png') ? 'png' : 'jpg';
    const url = await uploadToR2OrGcs(
      generated.buffer,
      `motion-transfer/temp/${jobId}/env_plate_${index}.${ext}`,
      generated.mimeType
    );
    return { url, buffer: generated.buffer, mimeType: generated.mimeType };
  }

  /**
   * Swapped First-Frame Keyframe Lock (rea-video / capsule-cinema pattern):
   * Edits a shot's original First Frame with the new person/product/location via Nano Banana 2.1
   * so Frame 1 composition, camera angle, scale, and lighting lock 100% before video rendering.
   */
  async function generateSwappedFirstFrame({
    firstFrameBuffer,
    characterImages = [],
    character2Images = [],
    locationImages = [],
    mode,
    identityLock,
    identityLock2 = null,
    lighting,
    locationBrief,
    creativeBrief,
    aspectRatio = '9:16',
    model,
    jobId,
    shotIndex = 0,
  }) {
    const c1 = characterImages.slice(0, 2);
    const c2 = character2Images.slice(0, 2);
    const prompt = buildSwappedFirstFramePrompt({
      mode,
      identityLock,
      identityLock2,
      char1Count: c1.length,
      char2Count: c2.length,
      lighting,
      locationBrief,
      creativeBrief,
    });

    const inputImages = [
      { buffer: firstFrameBuffer, mimeType: 'image/jpeg' },
      ...c1,
      ...c2,
      ...(mode === 'location_swap' ? locationImages.slice(0, 2) : []),
    ];

    const generated = await callVertexImageModel({
      model,
      prompt,
      inputImages,
      aspectRatio,
    });
    const ext = generated.mimeType.includes('png') ? 'png' : 'jpg';
    const url = await uploadToR2OrGcs(
      generated.buffer,
      `motion-transfer/temp/${jobId}/shot_${shotIndex}_first_lock.${ext}`,
      generated.mimeType
    );
    return { url, buffer: generated.buffer, mimeType: generated.mimeType };
  }

  /**
   * Optional Self-Hosted Depth Anything V2 (Modal T4) with seamless Direct V2V fallback.
   * Accepts either `{ depth_video_url }` or `{ depth_base64 }` (uploading directly to R2).
   * For object_swap, always uses Direct V2V so original hands/fingers/occlusion stay intact.
   */
  async function extractMotionGuideVideo({ sourceVideoUrl, mode, depthWorkerUrl, jobId = 'depth' }) {
    if (mode === 'object_swap') {
      return { depthVideoUrl: sourceVideoUrl, guideType: 'direct_v2v' };
    }
    if (!depthWorkerUrl) {
      return { depthVideoUrl: sourceVideoUrl, guideType: 'direct_v2v' };
    }

    try {
      const endpoint = `${depthWorkerUrl.replace(/\/+$/, '')}/depth-extract`;
      const headers = { 'Content-Type': 'application/json' };
      if (process.env.GPU_RENDER_WORKER_SECRET) {
        headers['x-worker-secret'] = process.env.GPU_RENDER_WORKER_SECRET;
      }
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ video_url: sourceVideoUrl }),
        signal: AbortSignal.timeout(180000),
      });
      if (!resp.ok) {
        throw new Error(`Depth worker HTTP ${resp.status}`);
      }
      const data = await resp.json();
      const directUrl = data?.depth_video_url || data?.url;
      if (directUrl) {
        return { depthVideoUrl: directUrl, guideType: 'depth_video' };
      }
      if (data?.depth_base64 && typeof data.depth_base64 === 'string') {
        const depthBuf = Buffer.from(data.depth_base64, 'base64');
        const uploadedUrl = await uploadToR2OrGcs(
          depthBuf,
          `motion-transfer/temp/${jobId}/depth_guide.mp4`,
          'video/mp4'
        );
        return { depthVideoUrl: uploadedUrl, guideType: 'depth_video' };
      }
    } catch (err) {
      console.warn('[MOTION-TRANSFER] Modal depth worker unavailable, falling back to direct_v2v:', err.message);
    }
    return { depthVideoUrl: sourceVideoUrl, guideType: 'direct_v2v' };
  }

  /**
   * Slot 5: Vertex AI Director-Brief Prompt Compiler (gemini-4-neon + native tool calling).
   */
  async function compileSeedancePrompt({
    contactSheetBuffer,
    mode,
    engine,
    guideType,
    durationSec,
    assetManifest,
    motionAnalysis,
    subjectForensics,
    subjectForensics2 = null,
    creativeBrief,
    model,
  }) {
    if (usesFullMotionClip(engine)) {
      const manifestEntries = Object.entries(assetManifest || {}).filter(([key]) => key.startsWith('@Image'));
      const images = manifestEntries.map(([key]) => key);
      const hasOpeningFrame = assetManifest?.['@Image1']?.startsWith('Swapped First-Frame');
      const char1Tokens = manifestEntries
        .filter(([key, desc]) => (!hasOpeningFrame || key !== '@Image1') && /Character 1|turnaround|close-up reference photo/i.test(String(desc)) && !/Character 2/i.test(String(desc)))
        .map(([key]) => key);
      const char2Tokens = manifestEntries
        .filter(([, desc]) => /Character 2/i.test(String(desc)))
        .map(([key]) => key);
      const envTokens = manifestEntries
        .filter(([, desc]) => /location|background plate/i.test(String(desc)))
        .map(([key]) => key);

      const formatTokens = (list, fallback) => (list.length ? list.join(' and ') : fallback);
      const identity1 = formatTokens(char1Tokens, images[hasOpeningFrame ? 1 : 0] || '@Image1');
      const identity2 = char2Tokens.length ? char2Tokens.join(' and ') : '';
      const faceCue1 = subjectForensics?.identity_lock?.facial_structure_and_features;
      const faceCue2 = subjectForensics2?.identity_lock?.facial_structure_and_features;
      const faceDetail1 = faceCue1 && faceCue1 !== 'N/A' ? ` (exact facial traits: ${faceCue1})` : '';
      const faceDetail2 = faceCue2 && faceCue2 !== 'N/A' ? ` (exact facial traits: ${faceCue2})` : '';

      let edit;
      if (mode === 'object_swap') {
        edit = `Replace only the target object with ${identity1}, preserving hand contact and occlusion.`;
      } else if (identity2) {
        const envClause = mode === 'location_swap' && envTokens.length
          ? ` Place both performers inside the new environment from ${envTokens.join(' and ')} with matched perspective, floor contact, and lighting.`
          : '';
        edit =
          `Completely replace BOTH performers in @Video1 with TWO distinct people: ` +
          `replace the first/primary (or left-side) performer with the EXACT complete person from ${identity1}${faceDetail1}, ` +
          `and replace the second (or right-side) performer with the EXACT complete person from ${identity2}${faceDetail2}. ` +
          `FACIAL LIKENESS IS TOP PRIORITY for both dancers: lock each person's exact face, eyes, eyebrows, nose, lips, jawline, skin tone, hairstyle, body build, and full costume throughout every turn and fast dance move — NEVER keep or blend the original actors' faces from @Video1, and never swap or merge Person 1 and Person 2.${envClause}`;
      } else if (mode === 'location_swap') {
        const envList = envTokens.length ? envTokens.join(' and ') : 'the supplied location references';
        edit = char1Tokens.length
          ? `Completely replace the performing person in @Video1 with the EXACT complete person from ${identity1}${faceDetail1} — lock their exact face, eyes, nose, lips, jawline, skin tone, hairstyle, body build, and full outfit — and place them inside the new environment from ${envList} with matched perspective, floor contact, and lighting. Do NOT keep or blend the original actor's face from @Video1.`
          : `Use ${envList} for the environment and preserve the performer's motion.`;
      } else {
        edit =
          `Completely replace the performing person in @Video1 with the EXACT complete person from ${identity1}${faceDetail1} — ` +
          `FACIAL LIKENESS IS TOP PRIORITY: match their exact face, eyes, eyebrows, nose, lips, jawline, skin tone, 3/4 face profile, hairstyle, body build, and full outfit/costume from ${identity1}. ` +
          `Do NOT only match the costume while letting the face drift, and do NOT keep or blend the original actor's face or head from @Video1 even during fast dance turns or head motion.`;
      }
      return [
        edit,
        'Use @Video1 strictly for body motion, choreography, head movement, camera move, framing, and timing from start to finish at its original pace.',
        hasOpeningFrame && 'Use @Image1 as the opening frame.',
        'Keep facial features sharp, lighting, shadows and perspective consistent throughout. Do not add cuts, loops or pauses.',
        creativeBrief?.trim(),
      ].filter(Boolean).join(' ');
    }
    const userPrompt = buildCompilerUserPrompt({
      mode,
      engine,
      guideType,
      durationSec,
      assetManifest,
      motionAnalysis,
      subjectForensics,
      subjectForensics2,
      creativeBrief,
    });

    const parts = [];
    if (contactSheetBuffer) {
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: contactSheetBuffer.toString('base64'),
        },
      });
    }
    parts.push({ text: userPrompt });

    let response = null;
    let lastErr = null;
    try {
      response = await runMotionLlmBrain({
        stageLabel: 'Prompt Compiler',
        candidateModels: [model, 'gemini-4-neon', 'gemini-4-carbon'],
        timeoutMs: 120000,
        allowLegacyFallback: true,
        contents: [{ role: 'user', parts }],
        configBuilder: (candidateModel) => {
          const useThinking = /gemini-4|gemini-3\.8/i.test(candidateModel);
          return {
            systemInstruction: PROMPT_COMPILER_SYSTEM_PROMPT,
            tools: [{ functionDeclarations: [SUBMIT_COMPILED_PROMPT_TOOL] }],
            toolConfig: {
              functionCallingConfig: {
                mode: 'ANY',
                allowedFunctionNames: ['submit_compiled_seedance_prompt'],
              },
            },
            ...(useThinking ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}),
            safetySettings: VERTEX_SAFETY_OFF,
            temperature: 0.35,
          };
        },
      });
    } catch (err) {
      lastErr = err;
    }

    if (!response) {
      // Unbreakable Stage 4 fallback: synthesize the @Video1/@ImageN timed brief directly from Stage 2 telemetry
      console.warn('[MOTION-TRANSFER] All Vertex compiler models rate-limited; using deterministic Stage 4 director-brief synthesizer:', lastErr?.message);
      const tokens = Object.keys(assetManifest || {});
      const imgTokens = tokens.filter((t) => t.startsWith('@Image'));
      const firstImg = imgTokens[0] || '@Image1';
      const idImg = imgTokens[1] || firstImg;
      const plateTokens = imgTokens.slice(2).join('-') || idImg;

      const lockSummary = subjectForensics?.identity_lock
        ? [
            subjectForensics.identity_lock.facial_structure_and_features,
            subjectForensics.identity_lock.hair,
            subjectForensics.identity_lock.wardrobe_or_surface,
            subjectForensics.identity_lock.product_label_and_finish,
          ]
            .filter((v) => v && v !== 'N/A')
            .join('; ')
        : 'preserve exact subject appearance from reference images';

      const lead =
        guideType === 'depth_video'
          ? `@Video1 is a geometric depth-motion guide ONLY — follow its exact body pose, limb timing, and camera trajectory while rendering 100% photorealistic skin, fabric, and lighting (never render depth-map grayscale). Start from ${firstImg} and lock subject identity to ${idImg} (${lockSummary}) inside environment ${plateTokens}.`
          : mode === 'object_swap'
          ? `Using @Video1 as base footage and ${firstImg} as the locked starting frame, REPLACE only the target object with ${idImg} (${lockSummary}). Keep actor, hands, finger occlusion, lighting, and background identical to @Video1.`
          : mode === 'location_swap'
          ? `Using @Video1 for exact choreography and camera trajectory, start from ${firstImg}, REPLACE the performer with ${idImg} (${lockSummary}), and place them inside the new environment ${plateTokens} with matched perspective and lighting.`
          : `Using @Video1 for exact choreography, timing, and camera trajectory, start from ${firstImg}, REPLACE the performer completely with ${idImg} (${lockSummary}), and preserve the background set and lighting from ${plateTokens}.`;

      const beats = Array.isArray(motionAnalysis?.beats) && motionAnalysis.beats.length
        ? motionAnalysis.beats
            .map(
              (b) =>
                `${Number(b.start_sec || 0).toFixed(1)}-${Number(b.end_sec || durationSec).toFixed(1)}s: [${b.framing || 'medium'}] ${b.body_mechanics || 'Follow @Video1 motion'}. Camera: ${b.camera_move || 'match @Video1'}. Physics: ${b.secondary_physics || 'natural cloth inertia and grounded contact shadows'}.`
            )
            .join(' ')
        : `0.0-${Number(durationSec || 8).toFixed(1)}s: Follow the exact body motion, weight shifts, and camera movement of @Video1 with natural cloth inertia and grounded contact shadows.`;

      const light = motionAnalysis?.lighting_profile?.key_direction
        ? ` Lighting: ${motionAnalysis.lighting_profile.key_direction}, ${motionAnalysis.lighting_profile.color_temp || 'natural'}.`
        : '';
      const brief = creativeBrief ? ` Creative direction: ${creativeBrief}.` : '';

      return `${lead} ${beats}${light}${brief}`.trim();
    }

    const respParts = response?.candidates?.[0]?.content?.parts || [];
    const fnCall = respParts.find((p) => p?.functionCall?.name === 'submit_compiled_seedance_prompt')?.functionCall;
    const compiledFromTool = fnCall?.args?.compiled_prompt;
    if (typeof compiledFromTool === 'string' && compiledFromTool.trim()) {
      return compiledFromTool.trim();
    }

    const text = (response?.text || respParts.map((p) => p?.text || '').join('\n'))
      .replace(/^```[a-z]*\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    if (!text) {
      throw new Error('Prompt compiler returned an empty director brief.');
    }
    return text;
  }

  /**
   * Slot 6a: Submit Topview Seedance 2.5 / 2.0 Fast Omni Reference Prediction.
   * Uses Idempotency-Key so retries never double-bill.
   */
  async function submitTopviewOmniRender({
    modelSlug,
    prompt,
    referenceImageUrls = [],
    referenceVideoUrl,
    durationSec = 8,
    resolution = '1080p',
    aspectRatio = '9:16',
    idempotencyKey,
  }) {
    const apiKey = getTopviewApiKey();
    if (!apiKey) {
      throw new Error('TOPVIEW_API_PLATFORM_KEY is not configured on the server.');
    }

    const endpoint = `${TOPVIEW_BASE}/models/${modelSlug}/omni-reference-to-video/predictions`;
    const content = [{ type: 'text', text: prompt }];

    for (const imgUrl of referenceImageUrls) {
      if (imgUrl) {
        content.push({
          type: 'image_url',
          role: 'reference_image',
          image_url: { url: imgUrl },
        });
      }
    }

    if (referenceVideoUrl) {
      content.push({
        type: 'video_url',
        role: 'reference_video',
        video_url: { url: referenceVideoUrl },
      });
    }

    const payload = {
      content,
      duration: Math.round(Number(durationSec) || 8),
      resolution,
      ratio: aspectRatio === 'auto' ? 'adaptive' : aspectRatio,
      generate_audio: false, // Original source audio is restored losslessly via FFmpeg
    };

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(120000),
    });

    const bodyText = await resp.text();
    let parsed = {};
    try {
      parsed = JSON.parse(bodyText);
    } catch {
      parsed = { raw: bodyText.slice(0, 300) };
    }

    if (!resp.ok) {
      throw new Error(`Render submission failed (HTTP ${resp.status}): ${parsed?.message || parsed?.error || bodyText.slice(0, 200)}`);
    }

    const taskId = parsed?.id || parsed?.taskId || parsed?.data?.id || parsed?.data?.taskId || parsed?.request_id;
    if (!taskId) {
      throw new Error('Render submission succeeded but returned no task ID.');
    }
    return { taskId: String(taskId) };
  }

  /**
   * Slot 6b: Poll Topview Prediction until completed or failed.
   * Never auto-resubmits on timeout to prevent duplicate charges.
   */
  async function pollTopviewPrediction({ taskId, maxWaitMs = 15 * 60 * 1000 }) {
    const apiKey = getTopviewApiKey();
    if (!apiKey) {
      throw new Error('TOPVIEW_API_PLATFORM_KEY is not configured on the server.');
    }

    const startedAt = Date.now();
    let intervalMs = 4000;

    while (Date.now() - startedAt < maxWaitMs) {
      await new Promise((r) => setTimeout(r, intervalMs));
      intervalMs = Math.min(8000, Math.round(intervalMs * 1.15));

      const resp = await fetch(`${TOPVIEW_BASE}/predictions/${encodeURIComponent(taskId)}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(30000),
      });

      if (!resp.ok) {
        if (resp.status >= 500 || resp.status === 429) continue;
        throw new Error(`Render poll failed (HTTP ${resp.status})`);
      }

      const data = await resp.json();
      const status = String(data?.status || data?.data?.status || '').toLowerCase();

      if (status === 'succeeded' || status === 'completed' || status === 'success') {
        const output = data?.output || data?.outputs || data?.data?.output || data?.data?.outputs;
        const videoUrl =
          typeof output === 'string'
            ? output
            : Array.isArray(output)
            ? output[0]?.url || output[0]
            : output?.video_url || output?.url || data?.video_url;
        if (!videoUrl) {
          throw new Error('Render completed but no output video URL was returned.');
        }
        return { videoUrl, status: 'completed' };
      }

      if (status === 'failed' || status === 'error' || status === 'canceled' || status === 'cancelled') {
        throw new Error(data?.error || data?.message || 'Video renderer reported failure.');
      }
    }

    throw new Error(`Render timed out while polling task ${taskId}. Inspect task status before retrying.`);
  }

  /**
   * Slot 6c: Vertex AI Gemini Omni 1.2 Flash (Interactions API, Api-Revision: 2026-05-20).
   * Supports reference video + reference images (character sheet + clean plates) -> rendered MP4 buffer.
   */
  async function renderWithGeminiOmni({
    modelSlug = 'gemini-omni-1.2-flash',
    prompt,
    referenceImageUrls = [],
    referenceVideoPath = null,
    referenceVideoUrl = null,
    durationSec,
    aspectRatio = 'auto',
  }) {
    const { token, projectId, keyFile } = await getMotionVertexAccessToken();
    const endpoint = `https://aiplatform.googleapis.com/v1beta1/projects/${encodeURIComponent(projectId)}/locations/global/interactions`;

    const contentParts = [];

    // 1. Attach reference video (inline base64 from local file or downloaded URL)
    let videoBuf = null;
    if (referenceVideoPath && fs.existsSync(referenceVideoPath)) {
      videoBuf = fs.readFileSync(referenceVideoPath);
    } else if (referenceVideoUrl) {
      const vResp = await fetch(referenceVideoUrl, { signal: AbortSignal.timeout(120000) });
      if (!vResp.ok) throw new Error(`Omni Flash could not download the driving reference (HTTP ${vResp.status}).`);
      videoBuf = Buffer.from(await vResp.arrayBuffer());
    }
    if (videoBuf) {
      contentParts.push({
        type: 'video',
        data: videoBuf.toString('base64'),
        mime_type: 'video/mp4',
      });
    }

    // 2. Attach reference images (character sheet + clean environment plates)
    for (const imgUrl of referenceImageUrls.slice(0, 8)) {
      if (!imgUrl) continue;
      try {
        const iResp = await fetch(imgUrl, { signal: AbortSignal.timeout(45000) });
        if (!iResp.ok) continue;
        const mime = (iResp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
        const buf = Buffer.from(await iResp.arrayBuffer());
        contentParts.push({
          type: 'image',
          data: buf.toString('base64'),
          mime_type: mime,
        });
      } catch (err) {
        console.warn('[MOTION-TRANSFER-OMNI] Skipped unreachable reference image:', err.message);
      }
    }

    // 3. Attach compiled director prompt (with aspect ratio note if non-auto)
    const ratioNote = aspectRatio && aspectRatio !== 'auto' ? ` Output aspect ratio: ${aspectRatio}.` : '';
    const durationNote = Number.isFinite(durationSec) && durationSec > 0
      ? ` Generate a ${durationSec}-second clip and preserve the order and relative timing of the actions in the driving video.`
      : '';
    contentParts.push({ type: 'text', text: `${prompt}${ratioNote}${durationNote}` });

    const candidates = [...new Set([modelSlug || 'gemini-omni-1.2-flash', 'gemini-omni-1.2-flash-preview'])];
    let interaction = null;
    let lastErr = null;

    for (const candidateModel of candidates) {
      const body = {
        model: candidateModel,
        input: [{ type: 'user_input', content: contentParts }],
        response_format: {
          type: 'video',
          resolution: '720p',
        },
      };

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Api-Revision': '2026-05-20',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(360000),
      });

      const txt = await resp.text();
      let payload = {};
      try {
        payload = txt ? JSON.parse(txt) : {};
      } catch {
        payload = { raw: txt.slice(0, 400) };
      }

      if (resp.ok) {
        interaction = payload;
        break;
      }

      const detail = payload?.error?.message || payload?.message || payload?.raw || resp.statusText;
      lastErr = new Error(`Vertex Omni Interactions API ${resp.status}: ${String(detail).slice(0, 600)}`);
      if (resp.status !== 404) break;
    }

    if (!interaction) {
      throw lastErr || new Error('Vertex Gemini Omni 1.2 Flash render failed.');
    }

    // Extract video output (inline base64 `data` or `gs://` Cloud Storage `uri`)
    const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
    for (const step of steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const part of step.content) {
          if (part?.type === 'video') {
            const mimeType = part.mime_type || 'video/mp4';
            if (part.data) {
              return { videoBuffer: Buffer.from(part.data, 'base64'), mimeType };
            }
            if (part.uri && part.uri.startsWith('gs://')) {
              const [bucketName, ...blobParts] = part.uri.slice('gs://'.length).split('/');
              const blobName = blobParts.join('/');
              const gcs = new Storage({
                keyFilename: keyFile || process.env.GOOGLE_APPLICATION_CREDENTIALS || undefined,
              });
              const [bytes] = await gcs.bucket(bucketName).file(blobName).download();
              return { videoBuffer: bytes, mimeType };
            }
          }
        }
      }
    }

    throw new Error('Vertex Gemini Omni 1.2 Flash completed without returning a video output part.');
  }

  /**
   * Slot 6 (Magic 2 via Tein AI, with automatic Topview MAGI-2 fallback):
   * Calls POST https://api.tein.ai/v1/generate (model: "magi-2", mode: "multi_reference")
   * and polls GET https://api.tein.ai/v1/jobs/{id} until succeeded.
   * If TEIN_API_KEY is missing or Tein fails (capacity/network/provider error),
   * automatically falls back to Topview sandai/magi-2/omni-reference-to-video.
   */
  async function renderWithMagi2({
    modelSlug = 'magi-2',
    prompt,
    referenceImageUrls = [],
    referenceVideoUrl = '',
    durationSec = 5,
    resolution = '720p',
    aspectRatio = '16:9',
    generateAudio = true,
  }) {
    const apiKey = String(process.env.TEIN_API_KEY || '').trim();
    const hasTopviewFallback = isTopviewMagi2Configured();
    if (!apiKey && !hasTopviewFallback) {
      throw new Error('Neither TEIN_API_KEY nor TOPVIEW_API_PLATFORM_KEY is configured on the server for Magic 2 Motion Transfer.');
    }

    const resolvedRes = resolution === '1080p' ? '1080p' : '720p';
    const maxDur = resolvedRes === '720p' ? 15 : 30;
    const maxImgs = resolvedRes === '720p' ? 9 : 10;
    const clampedDur = Math.max(4, Math.min(maxDur, Math.round(Number(durationSec) || 5)));

    const validAspects = new Set(['16:9', '9:16', '1:1', '4:3', '3:4', '21:9']);
    const resolvedAspect = validAspects.has(aspectRatio) ? aspectRatio : '16:9';

    const httpsUrl = (u) => typeof u === 'string' && /^https:\/\/\S+/i.test(u.trim());
    const images = (Array.isArray(referenceImageUrls) ? referenceImageUrls : [])
      .map((u) => String(u || '').trim())
      .filter(httpsUrl)
      .slice(0, maxImgs);
    const videos = httpsUrl(referenceVideoUrl) ? [referenceVideoUrl.trim()] : [];

    const hasRefs = images.length > 0 || videos.length > 0;
    const effectivePrompt = String(prompt || '').trim().slice(0, 15000) ||
      'Faithfully transfer the full body motion, camera choreography, and timing from the reference video onto the subject in the reference images.';
    const body = {
      model: modelSlug || 'magi-2',
      mode: hasRefs ? 'multi_reference' : 'text_to_video',
      prompt: effectivePrompt,
      duration: clampedDur,
      resolution: resolvedRes,
      aspect_ratio: resolvedAspect,
      generate_audio: generateAudio !== false,
    };
    if (hasRefs) {
      if (images.length > 0) body.images = images;
      if (videos.length > 0) body.videos = videos;
    }

    const maxCapacityRetries = 3;
    let taskId = '';
    let finalUrl = null;
    let providerUsed = 'tein';
    let teinFailureError = null;

    if (apiKey) {
      try {
        for (let attempt = 1; attempt <= maxCapacityRetries; attempt++) {
          taskId = '';
          finalUrl = null;

          const submitRes = await fetch('https://api.tein.ai/v1/generate', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(120000),
          });

          const submitText = await submitRes.text();
          let submitJson = null;
          try { submitJson = JSON.parse(submitText); } catch (_) {}

          if (!submitRes.ok) {
            const errMsg = submitJson?.error?.message || submitJson?.error || submitJson?.message || `Tein Magic 2 HTTP ${submitRes.status}: ${submitText.slice(0, 220)}`;
            const errStr = typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg);
            const isCapacity = submitRes.status === 503 || submitRes.status === 429 || /no capacity|capacity|busy|overloaded/i.test(errStr);
            if (isCapacity && attempt < maxCapacityRetries) {
              console.warn(`[MOTION-TRANSFER] Tein Magic 2 capacity notice (attempt ${attempt}/${maxCapacityRetries}), retrying in 6s:`, errStr);
              await new Promise((r) => setTimeout(r, 6000));
              continue;
            }
            throw new Error(errStr);
          }

          taskId = submitJson?.id || '';
          finalUrl =
            (Array.isArray(submitJson?.data) && submitJson.data[0]?.url) ||
            submitJson?.url ||
            submitJson?.video_url ||
            null;

          // Poll GET https://api.tein.ai/v1/jobs/{id} if queued/running (HTTP 202)
          let shouldRetryCapacity = false;
          if (!finalUrl) {
            if (!taskId) throw new Error('Tein Magic 2 did not return a job ID or video URL.');
            const deadline = Date.now() + 25 * 60 * 1000;
            let transientErrors = 0;

            while (Date.now() < deadline) {
              await new Promise((r) => setTimeout(r, 6000));
              let pollRes;
              try {
                pollRes = await fetch(`https://api.tein.ai/v1/jobs/${encodeURIComponent(taskId)}`, {
                  method: 'GET',
                  headers: { Authorization: `Bearer ${apiKey}` },
                  signal: AbortSignal.timeout(30000),
                });
              } catch (netErr) {
                transientErrors += 1;
                if (transientErrors >= 10) throw new Error(`Magic 2 status poll failed: ${netErr.message}`);
                continue;
              }

              if (!pollRes.ok) {
                if (pollRes.status === 429 || pollRes.status >= 500) {
                  transientErrors += 1;
                  if (transientErrors < 10) continue;
                }
                const txt = await pollRes.text().catch(() => '');
                throw new Error(`Tein Magic 2 status HTTP ${pollRes.status}: ${txt.slice(0, 180)}`);
              }

              const pollJson = await pollRes.json().catch(() => null);
              if (!pollJson) continue;
              transientErrors = 0;

              const st = String(pollJson.status || '').toLowerCase();
              const url =
                (Array.isArray(pollJson.data) && (pollJson.data[0]?.url || pollJson.data[0]?.video_url || (typeof pollJson.data[0] === 'string' ? pollJson.data[0] : null))) ||
                pollJson.data?.url ||
                pollJson.data?.video_url ||
                pollJson.output?.url ||
                pollJson.output?.video_url ||
                pollJson.result?.url ||
                pollJson.result?.video_url ||
                pollJson.videoUrl ||
                pollJson.video_url ||
                pollJson.url ||
                null;

              if (url || st === 'succeeded' || st === 'completed' || st === 'done' || st === 'success' || st === 'finished') {
                if (!url) throw new Error('Tein Magic 2 completed without returning a video URL.');
                finalUrl = url;
                break;
              }

              if (st === 'failed' || st === 'error' || st === 'canceled' || st === 'cancelled' || st === 'nsfw') {
                const failMsg = pollJson.error?.message || pollJson.error || pollJson.message || `Magic 2 ${st}`;
                const failStr = typeof failMsg === 'string' ? failMsg : JSON.stringify(failMsg);
                if (/no capacity|capacity|busy|overloaded/i.test(failStr) && attempt < maxCapacityRetries) {
                  console.warn(`[MOTION-TRANSFER] Tein Magic 2 job ${taskId} hit capacity (attempt ${attempt}/${maxCapacityRetries}), retrying in 6s...`);
                  shouldRetryCapacity = true;
                  await new Promise((r) => setTimeout(r, 6000));
                  break;
                }
                throw new Error(failStr);
              }
            }
          }

          if (finalUrl) break;
          if (!shouldRetryCapacity) break;
        }

        if (!finalUrl) {
          throw new Error('Magic 2 Motion Transfer timed out while waiting for Tein AI.');
        }
      } catch (err) {
        teinFailureError = err;
        console.warn(`[MOTION-TRANSFER] Tein Magic 2 failed (${err?.message || err}).`);
      }
    }

    if (!finalUrl) {
      const isPolicyBlock = Boolean(teinFailureError && /nsfw|safety|prohibited|policy/i.test(String(teinFailureError.message || '')));
      if (hasTopviewFallback && !isPolicyBlock) {
        console.log('[MOTION-TRANSFER] Falling back to Topview MAGI-2 (sandai/magi-2/omni-reference-to-video)...');
        const tvResult = await runTopviewMagi2AndPoll({
          prompt: effectivePrompt,
          duration: Math.max(4, Math.min(30, Math.round(Number(durationSec) || 5))),
          aspect_ratio: resolvedAspect,
          generate_audio: generateAudio !== false,
          reference_images: images,
          reference_videos: videos,
        });
        finalUrl = tvResult.videoUrl;
        taskId = tvResult.taskId;
        providerUsed = 'topview';
      } else {
        throw teinFailureError || new Error('Magic 2 Motion Transfer failed.');
      }
    }

    const dlResp = await fetch(finalUrl, { signal: AbortSignal.timeout(180000) });
    if (!dlResp.ok) throw new Error(`Failed to download Magic 2 video (HTTP ${dlResp.status})`);
    const videoBuffer = Buffer.from(await dlResp.arrayBuffer());
    return { videoBuffer, rawRenderUrl: finalUrl, taskId, provider: providerUsed };
  }

  async function renderWithHappyWanStandard({
    job = {},
    prompt,
    referenceImageUrls = [],
    referenceVideoUrl = '',
    durationSec = 5,
    resolution = '720p',
    aspectRatio = '16:9',
    existingTaskId = '',
    existingTaskProvider = 'tein',
    onTaskId = null,
  }) {
    const apiKey = String(process.env.TEIN_API_KEY || '').trim();
    const topviewConfigured = job.engine !== 'happywan_prime' && isTopviewMagi2Configured();
    if (!apiKey && !topviewConfigured) throw new Error('Happy is unavailable because neither TEIN_API_KEY nor TOPVIEW_API_PLATFORM_KEY is configured.');

    const validAspects = new Set(['16:9', '9:16', '1:1', '4:3', '3:4', '21:9']);
    const resolvedAspect = validAspects.has(aspectRatio) ? aspectRatio : '16:9';
    const images = (Array.isArray(referenceImageUrls) ? referenceImageUrls : [])
      .filter((url) => typeof url === 'string' && /^https:\/\/\S+/i.test(url.trim()) )
      .slice(0, 50);
    if (!images.length) throw new Error('Happy requires at least one public HTTPS character reference image.');
    if (typeof referenceVideoUrl !== 'string' || !/^https:\/\/\S+/i.test(referenceVideoUrl.trim())) {
      throw new Error('Happy requires a public HTTPS motion reference video.');
    }

    const body = {
      model: job.engine === 'happywan_prime' ? 'happywan-prime' : 'happywan-standard',
      mode: 'multi_reference',
      prompt: String(prompt || '').trim().slice(0, 15000),
      images,
      videos: [referenceVideoUrl.trim()],
      duration: Math.max(4, Math.min(45, Math.round(Number(durationSec) || 5))),
      resolution: ['480p', '720p', '1080p'].includes(resolution) ? resolution : '720p',
      aspect_ratio: resolvedAspect,
      purpose: 'motion_control',
    };

    let finalUrl = null;
    let taskId = '';
    let provider = 'tein';
    let teinError = null;
    if (existingTaskId) {
      provider = existingTaskProvider === 'topview' ? 'topview' : 'tein';
      taskId = String(existingTaskId);
      const deadline = Date.now() + 30 * 60 * 1000;
      let errors = 0;
      while (!finalUrl && Date.now() < deadline) {
        await delay(3000);
        if (provider === 'topview') {
          const poll = await pollTopviewHappyWanPredictionOnce(taskId);
          if (poll.transient) {
            if (++errors >= 10) throw new Error('Topview HappyWan status polling is temporarily unavailable.');
            continue;
          }
          errors = 0;
          finalUrl = poll.videoUrl;
          if (!finalUrl && poll.status === 'failed') throw new Error(poll.error || 'Topview HappyWan task failed.');
          if (!finalUrl && poll.status === 'payment_required') throw new Error('Topview HappyWan payment is required to complete this task.');
        } else {
          if (!apiKey) throw new Error('TEIN_API_KEY is required to resume this Happy task.');
          const response = await fetch(`https://api.tein.ai/v1/jobs/${encodeURIComponent(taskId)}`, {
            headers: { Authorization: `Bearer ${apiKey}` },
            signal: AbortSignal.timeout(30000),
          });
          if (!response.ok) {
            if ((response.status === 429 || response.status >= 500) && ++errors < 10) continue;
            throw new Error(`Tein Happy status HTTP ${response.status}.`);
          }
          const status = await response.json().catch(() => null);
          if (!status) continue;
          errors = 0;
          finalUrl =
            (Array.isArray(status.data) && (status.data[0]?.url || status.data[0]?.video_url || (typeof status.data[0] === 'string' ? status.data[0] : null))) ||
            status.data?.url ||
            status.data?.video_url ||
            status.output?.url ||
            status.output?.video_url ||
            status.result?.url ||
            status.result?.video_url ||
            status.videoUrl ||
            status.video_url ||
            status.url ||
            null;
          const state = String(status.status || '').toLowerCase();
          if (!finalUrl && ['completed', 'succeeded', 'done', 'success', 'finished'].includes(state)) {
            throw new Error(`Tein HappyWan completed (${state}) without returning a video URL.`);
          }
          if (!finalUrl && ['failed', 'error', 'canceled', 'cancelled', 'nsfw'].includes(state)) {
            const rawError = status.error?.message || status.error || status.message || `HappyWan Standard ${state}`;
            throw new Error(typeof rawError === 'string' ? rawError : JSON.stringify(rawError));
          }
        }
      }
      if (!finalUrl) throw new Error(`HappyWan task ${taskId} timed out while waiting for ${provider}.`);
    }

    if (!existingTaskId && apiKey) {
      let rejected = false;
      try {
        const submitRes = await fetch('https://api.tein.ai/v1/generate', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(180000),
        });
        const submitText = await submitRes.text();
        let submitted;
        try { submitted = JSON.parse(submitText); } catch (_) { submitted = null; }
        if (!submitRes.ok) {
          rejected = true;
          const rawError = submitted?.error?.message || submitted?.error || submitted?.message || `Tein HappyWan Standard HTTP ${submitRes.status}: ${submitText.slice(0, 220)}`;
          throw new Error(typeof rawError === 'string' ? rawError : JSON.stringify(rawError));
        }

        taskId = submitted?.id || '';
        finalUrl = (Array.isArray(submitted?.data) && submitted.data[0]?.url) || submitted?.url || submitted?.video_url || null;
        if (!finalUrl && !taskId) throw new Error('Tein HappyWan Standard did not return a job ID or video URL.');
        if (taskId && typeof onTaskId === 'function') await onTaskId(taskId, 'tein');

        const deadline = Date.now() + 30 * 60 * 1000;
        let transientErrors = 0;
        while (!finalUrl && Date.now() < deadline) {
          await delay(6000);
          let response;
          try {
            response = await fetch(`https://api.tein.ai/v1/jobs/${encodeURIComponent(taskId)}`, {
              headers: { Authorization: `Bearer ${apiKey}` },
              signal: AbortSignal.timeout(30000),
            });
          } catch (error) {
            if (++transientErrors >= 10) throw new Error(`Happy status polling failed: ${error.message}`);
            continue;
          }
          if (!response.ok) {
            if ((response.status === 429 || response.status >= 500) && ++transientErrors < 10) continue;
            const text = await response.text().catch(() => '');
            throw new Error(`Tein Happy status HTTP ${response.status}: ${text.slice(0, 180)}`);
          }
          const status = await response.json().catch(() => null);
          if (!status) continue;
          transientErrors = 0;
          finalUrl =
            (Array.isArray(status.data) && (status.data[0]?.url || status.data[0]?.video_url || (typeof status.data[0] === 'string' ? status.data[0] : null))) ||
            status.data?.url ||
            status.data?.video_url ||
            status.output?.url ||
            status.output?.video_url ||
            status.result?.url ||
            status.result?.video_url ||
            status.videoUrl ||
            status.video_url ||
            status.url ||
            null;
          const state = String(status.status || '').toLowerCase();
          if (!finalUrl && ['completed', 'succeeded', 'done', 'success', 'finished'].includes(state)) {
            throw new Error(`Tein HappyWan completed (${state}) without returning a video URL.`);
          }
          if (!finalUrl && ['failed', 'error', 'canceled', 'cancelled', 'nsfw'].includes(state)) {
            const rawError = status.error?.message || status.error || status.message || `HappyWan Standard ${state}`;
            throw new Error(typeof rawError === 'string' ? rawError : JSON.stringify(rawError));
          }
        }
        if (!finalUrl) throw new Error('HappyWan Standard motion transfer timed out while waiting for Tein AI.');
      } catch (error) {
        teinError = error;
        if (!rejected || taskId || !topviewConfigured) throw error;
        console.warn(`[MOTION-TRANSFER] Tein HappyWan failed; trying Topview fallback: ${error?.message || error}`);
      }
    }

    if (!finalUrl && topviewConfigured) {
      const fallback = await runTopviewHappyWanAndPoll({
        prompt: body.prompt
          .replace(/@Video(\d*)\b/gi, (_match, index) => `video ${index || 1}`)
          .replace(/@Image(\d+)\b/gi, (_match, index) => `image ${index}`),
        referenceImageUrls: images,
        referenceVideoUrl: referenceVideoUrl.trim(),
        duration: body.duration,
        resolution: body.resolution,
        aspectRatio: job?.aspect_ratio === 'auto' ? job?.source_meta?.aspectRatio : body.aspect_ratio,
      }, {
        maxWaitMs: 30 * 60 * 1000,
        onTaskId: async (id) => {
          taskId = id;
          provider = 'topview';
          await onTaskId?.(id, 'topview');
        },
      });
      taskId = fallback.taskId || '';
      finalUrl = fallback.videoUrl;
      provider = 'topview';
    }
    if (!finalUrl) throw teinError || new Error('HappyWan Standard render failed on all configured providers.');

    const download = await fetch(finalUrl, { redirect: 'error', signal: AbortSignal.timeout(240000) });
    if (!download.ok) throw new Error(`Failed to download Happy video (HTTP ${download.status}).`);
    const videoBuffer = Buffer.from(await download.arrayBuffer());
    if (!videoBuffer.length) throw new Error('HappyWan Standard returned an empty video.');
    return { videoBuffer, rawRenderUrl: finalUrl, taskId, provider };
  }

  /**
   * Fast Pre-Scan (~3-5s): Inspects the uploaded video before generation so the UI
   * automatically detects Character 1, Character 2 (max 2), Location, and Motion.
   */
  async function quickScanSourceVideo({ videoBuffer, mimeType = 'video/mp4' }) {
    // Gemini inlineData has a ~20 MB request ceiling; skip inline pre-scan for large HD clips cleanly
    if (!videoBuffer?.length || videoBuffer.length > 14 * 1024 * 1024) {
      return {
        character_count: 1,
        characters: [{ slot: 1, label: 'Character 1', description: 'Primary performer in video' }],
        location_summary: '',
        featured_object: '',
        motion_summary: '',
        skipped: true,
      };
    }
    const prompt = [
      'Inspect this short video and return ONLY valid JSON describing who and what is in the video so the user knows which upload slots to fill.',
      'Rules:',
      '- Identify up to 2 main people/characters (clamp character_count to 1 or 2; if 0 people, set character_count: 1 with a generic subject slot).',
      '- For each character, give a super short, clear visual description (position in frame + clothing + action, e.g. "Person on left in red jacket, dancing").',
      '- Summarize the background location in 4-10 words.',
      '- Summarize the main motion/action in 4-12 words.',
      '- Mention a featured held object ONLY if clearly prominent, otherwise empty string.',
      'Return exact JSON shape:',
      '{"character_count":1,"characters":[{"slot":1,"label":"Character 1","description":"..."}],"location_summary":"...","featured_object":"","motion_summary":"..."}',
    ].join('\n');

    const res = await runMotionLlmBrain({
      stageLabel: 'Quick Video Scan',
      candidateModels: ['gemini-4-neon', 'gemini-4-carbon'],
      timeoutMs: 45000,
      allowLegacyFallback: true,
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType, data: videoBuffer.toString('base64') } },
            { text: prompt },
          ],
        },
      ],
      configBuilder: (model) => {
        const useThinking = /gemini-4|gemini-3\.8/i.test(model);
        return {
          responseMimeType: 'application/json',
          ...(useThinking ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}),
          safetySettings: VERTEX_SAFETY_OFF,
          temperature: 0.1,
          maxOutputTokens: 512,
        };
      },
    });
    const text = res?.text || res?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = safeParseJson(text, null);
    if (parsed && typeof parsed === 'object') {
      const rawChars = Array.isArray(parsed.characters) ? parsed.characters.slice(0, 2) : [];
      const count = Math.max(1, Math.min(2, Number(parsed.character_count) || rawChars.length || 1));
      const characters = rawChars.length > 0
        ? rawChars.map((c, idx) => ({
            slot: idx + 1,
            label: c?.label || `Character ${idx + 1}`,
            description: String(c?.description || '').trim() || `Main subject ${idx + 1}`,
          }))
        : Array.from({ length: count }, (_, idx) => ({
            slot: idx + 1,
            label: `Character ${idx + 1}`,
            description: idx === 0 ? 'Primary performer in video' : 'Second performer in video',
          }));
      return {
        character_count: characters.length,
        characters,
        location_summary: String(parsed.location_summary || '').trim(),
        featured_object: String(parsed.featured_object || '').trim(),
        motion_summary: String(parsed.motion_summary || '').trim(),
      };
    }
    throw new Error('Video scan returned invalid JSON.');
  }

  async function renderWithMuse2({
    modelSlug = 'muse-video-2.0',
    prompt,
    referenceImageUrls = [],
    referenceVideoPath = null,
    referenceVideoUrl = null,
    durationSec = 10,
    aspectRatio = '9:16',
    existingTaskId = null,
    onTaskId = null,
  }) {
    const apiKey = (
      process.env.META_MUSE_VIDEO_API_KEY ||
      process.env.MUSE_API_KEY ||
      process.env.MODEL_API_KEY ||
      process.env.META_API_KEY ||
      ''
    ).trim();
    if (!apiKey) {
      throw new Error('Muse is not configured on this server (missing META_MUSE_VIDEO_API_KEY / MODEL_API_KEY).');
    }
    const baseUrl = (
      process.env.META_BASE_URL ||
      process.env.MODEL_API_BASE_URL ||
      'https://api.meta.ai/v1'
    ).trim().replace(/\/+$/, '');

    const ratioSizes = {
      '16:9': { w: 1280, h: 720 },
      '9:16': { w: 720, h: 1280 },
      '4:3': { w: 960, h: 720 },
      '3:4': { w: 720, h: 960 },
      '1:1': { w: 720, h: 720 },
      '21:9': { w: 1680, h: 720 },
    };
    const safeRatio = ratioSizes[aspectRatio] ? aspectRatio : '9:16';
    const size = ratioSizes[safeRatio];
    const clampedDur = Math.max(4, Math.min(30, Math.round(Number(durationSec) || 10)));

    let taskId = existingTaskId || null;

    if (!taskId) {
      // 1. Normalize the driving motion video to Meta Muse 2's strict rules (padded 720p, 24fps, rotate=0, stereo AAC, <=30s)
      // and upload via Meta Files API to obtain a clean file_id for reference_videos (@Video1).
      const tmpId = `mt_muse_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const inPath = path.join(os.tmpdir(), `${tmpId}_in.mp4`);
      const outPath = path.join(os.tmpdir(), `${tmpId}_out.mp4`);
      let videoFileId = null;

      try {
        let inputBuf = null;
        if (referenceVideoPath && fs.existsSync(referenceVideoPath)) {
          inputBuf = await fs.promises.readFile(referenceVideoPath);
        } else if (referenceVideoUrl && /^https?:\/\//i.test(referenceVideoUrl)) {
          const vResp = await fetch(referenceVideoUrl, { signal: AbortSignal.timeout(45000) });
          if (!vResp.ok) throw new Error(`Failed to fetch source video for Muse (${vResp.status})`);
          inputBuf = Buffer.from(await vResp.arrayBuffer());
        }
        if (!inputBuf || !inputBuf.length) {
          throw new Error('Muse motion transfer requires a driving source video.');
        }

        await fs.promises.writeFile(inPath, inputBuf);
        const vf = `scale=${size.w}:${size.h}:force_original_aspect_ratio=decrease,pad=${size.w}:${size.h}:(ow-iw)/2:(oh-ih)/2:black,fps=24,setsar=1`;
        await execFileAsync('ffmpeg', [
          '-y',
          '-i', inPath,
          '-t', String(clampedDur),
          '-vf', vf,
          '-c:v', 'libx264',
          '-pix_fmt', 'yuv420p',
          '-preset', 'fast',
          '-crf', '20',
          '-c:a', 'aac',
          '-ac', '2',
          '-ar', '48000',
          '-b:a', '128k',
          '-movflags', '+faststart',
          '-metadata:s:v:0', 'rotate=0',
          outPath,
        ], { timeout: 90000 });

        const outBuf = await fs.promises.readFile(outPath);
        const form = new FormData();
        form.append('purpose', 'user_data');
        form.append('file', new Blob([outBuf], { type: 'video/mp4' }), `${tmpId}.mp4`);
        const fileResp = await fetch(`${baseUrl}/files`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}` },
          body: form,
          signal: AbortSignal.timeout(60000),
        });
        const fileData = await fileResp.json().catch(() => ({}));
        if (!fileResp.ok || !fileData?.id) {
          throw new Error(fileData?.error?.message || `Muse video upload failed (${fileResp.status})`);
        }
        videoFileId = fileData.id;
      } finally {
        await fs.promises.unlink(inPath).catch(() => {});
        await fs.promises.unlink(outPath).catch(() => {});
      }

      // 2. Prepare up to 20 reference images (@Image1..@Image20)
      const preparedImages = [];
      for (const rawUrl of (referenceImageUrls || []).filter(Boolean).slice(0, 20)) {
        if (String(rawUrl).startsWith('data:')) {
          preparedImages.push({ image_url: rawUrl });
          continue;
        }
        if (/^https?:\/\//i.test(String(rawUrl))) {
          try {
            const imgResp = await fetch(rawUrl, { signal: AbortSignal.timeout(20000) });
            if (imgResp.ok) {
              const mime = (imgResp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
              const buf = Buffer.from(await imgResp.arrayBuffer());
              if (buf.length <= 12 * 1024 * 1024) {
                preparedImages.push({ image_url: `data:${mime};base64,${buf.toString('base64')}` });
                continue;
              }
            }
          } catch {
            // Fall back to public URL
          }
          preparedImages.push({ image_url: rawUrl });
        }
      }

      // 3. Build Meta Muse 2 motion-control / restyle prompt (meta-muse-ugc-director SKILL.md Section 8)
      const normalizedDirection = String(prompt || '')
        .replace(/@image(\d+)\b/gi, (_, n) => {
          const idx = Number(n);
          return idx >= 1 && idx <= preparedImages.length ? `@Image${idx}` : '';
        })
        .replace(/@video(\d+)\b/gi, (_, n) => (Number(n) === 1 ? '@Video1' : ''))
        .replace(/@audio\d+\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim();

      const musePrompt = [
        'Restyle @Video1, do not continue it. Recreate the exact body motion, hand gestures, facial energy, pacing, framing, and camera movement from @Video1.',
        preparedImages.length > 0 && !/@Image1\b/.test(normalizedDirection)
          ? `Use @Image1 for the primary subject's exact face, hair, proportions, and wardrobe.`
          : '',
        normalizedDirection,
        "Keep @Video1's original audio unchanged.",
      ].filter(Boolean).join(' ').trim();

      const payload = {
        model: modelSlug || 'muse-video-2.0',
        prompt: musePrompt,
        duration: clampedDur,
        ratio: safeRatio,
        resolution: '720p',
        reference_videos: [{ file_id: videoFileId }],
        ...(preparedImages.length > 0 ? { reference_images: preparedImages } : {}),
      };

      const submitResp = await fetch(`${baseUrl}/videos`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(45000),
      });
      const submitData = await submitResp.json().catch(() => ({}));
      if (!submitResp.ok || !submitData?.id) {
        throw new Error(submitData?.error?.message || `Muse video request failed (${submitResp.status})`);
      }
      taskId = submitData.id;
      if (typeof onTaskId === 'function') await onTaskId(taskId, 'meta-muse-2');
    }

    // 4. Poll GET /v1/videos/{id} until completed
    const pollStart = Date.now();
    const maxPollMs = 20 * 60 * 1000;
    let completed = false;
    while (Date.now() - pollStart < maxPollMs) {
      await delay(5000);
      const pollResp = await fetch(`${baseUrl}/videos/${encodeURIComponent(taskId)}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(20000),
      });
      const pollData = await pollResp.json().catch(() => ({}));
      if (!pollResp.ok) {
        if (pollResp.status === 404 || pollResp.status === 401) {
          throw new Error(pollData?.error?.message || `Muse status check failed (${pollResp.status})`);
        }
        continue;
      }
      if (pollData.status === 'completed') {
        completed = true;
        break;
      }
      if (pollData.status === 'failed' || pollData.status === 'canceled') {
        throw new Error(pollData?.error?.message || 'Muse motion transfer generation failed.');
      }
    }
    if (!completed) {
      throw new Error(`Muse task ${taskId} timed out while waiting for completion.`);
    }

    // 5. Download MP4 content
    const contentResp = await fetch(`${baseUrl}/videos/${encodeURIComponent(taskId)}/content`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(120000),
    });
    if (!contentResp.ok) {
      throw new Error(`Failed to download completed Muse video (${contentResp.status})`);
    }
    const videoBuffer = Buffer.from(await contentResp.arrayBuffer());
    if (!videoBuffer.length) {
      throw new Error('Muse returned an empty video buffer.');
    }
    return { videoBuffer, rawRenderUrl: '', taskId, provider: 'meta-muse-2' };
  }

  return {
    quickScanSourceVideo,
    analyzeSourceVideo,
    inspectSubjectPhotos,
    generateCharacterSheet,
    generateEnvironmentPlate,
    generateSwappedFirstFrame,
    extractMotionGuideVideo,
    compileSeedancePrompt,
    submitTopviewOmniRender,
    pollTopviewPrediction,
    renderWithGeminiOmni,
    renderWithMagi2,
    renderWithMuse2,
    renderWithHappyWanStandard,
    renderWithVivix,
  };
}
