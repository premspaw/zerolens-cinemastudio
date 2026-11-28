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
import path from 'path';
import { Storage } from '@google-cloud/storage';
import { GoogleGenAI } from '@google/genai';
import { GoogleAuth } from 'google-auth-library';
import { callVertexGenerateContent, getVertexGenAIClient, getVertexAccessToken, getFallbackVertexGenAIClient } from '../lib/vertexClient.js';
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
    return 'gemini-3.1-flash-image';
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

export function createMotionTransferAdapter(deps = {}) {
  const { uploadToR2OrGcs } = deps;

  function isRateLimitError(err) {
    const msg = String(err?.message || err || '');
    return err?.status === 429 || err?.code === 429 || /429|RESOURCE_EXHAUSTED/i.test(msg);
  }

  /**
   * Slot 1: Vertex AI Video Vision (gemini-4-carbon) with native function calling (`submit_motion_analysis`)
   * and automatic 429/RESOURCE_EXHAUSTED fallback across Vertex models.
   */
  async function analyzeSourceVideo({ videoBuffer, mimeType = 'video/mp4', mode, durationSec, model }) {
    const userText =
      `Analyze this ${durationSec.toFixed(1)}-second source video for ZeroLens mode="${mode}". ` +
      `Divide 0.0 to ${durationSec.toFixed(1)}s into contiguous 2-4s mechanical beats, select optimal clean_plate_timestamps, ` +
      `and call submit_motion_analysis with the complete structured telemetry.`;

    const candidates = [...new Set([model, 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-4-carbon'].filter(Boolean))];
    let response = null;
    let lastErr = null;
    for (const candidateModel of candidates) {
      try {
        const locationOverride = resolveMotionModelLocation(candidateModel);
        const { client } = await getMotionVertexClient({ model: candidateModel, locationOverride, timeoutMs: 240000 });
        const useThinking = /gemini-4|gemini-3\.8/i.test(candidateModel);
        response = await client.models.generateContent({
          model: candidateModel,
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
          config: {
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
          },
        });
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`[MOTION-TRANSFER] Video analysis model ${candidateModel} failed, trying fallback:`, err.message);
        if (isRateLimitError(err)) {
          await new Promise((r) => setTimeout(r, 2500));
        }
      }
    }
    if (!response) {
      // Fallback to legacy account (`new-zerolens-api`) ONLY for text/video-vision analysis (never images/Omni 1.2)
      for (const fbModel of [model, 'gemini-4-hydrogen', 'gemini-3.8-flash'].filter(Boolean)) {
        try {
          const fb = await getFallbackVertexGenAIClient({ model: fbModel, timeoutMs: 240000 });
          if (!fb?.client) break;
          console.warn(`[MOTION-TRANSFER] Primary account failed Stage 1; falling back to ${fb.projectId} (${fbModel})`);
          const useThinking = /gemini-4|gemini-3\.8/i.test(fbModel);
          response = await fb.client.models.generateContent({
            model: fbModel,
            contents: [{ role: 'user', parts: [{ inlineData: { mimeType, data: videoBuffer.toString('base64') } }, { text: userText }] }],
            config: {
              systemInstruction: VIDEO_VISION_SYSTEM_PROMPT,
              tools: [{ functionDeclarations: [SUBMIT_MOTION_ANALYSIS_TOOL] }],
              toolConfig: { functionCallingConfig: { mode: 'ANY', allowedFunctionNames: ['submit_motion_analysis'] } },
              ...(useThinking ? { thinkingConfig: { thinkingLevel: 'MEDIUM' } } : {}),
              safetySettings: VERTEX_SAFETY_OFF,
              temperature: 0.25,
            },
          });
          break;
        } catch (fbErr) {
          lastErr = fbErr;
          console.warn(`[MOTION-TRANSFER] Fallback account Stage 1 (${fbModel}) failed:`, fbErr.message);
        }
      }
    }
    if (!response) throw lastErr || new Error('All Vertex video analysis models failed.');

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
  async function inspectSubjectPhotos({ imageItems, mode, model }) {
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
    parts.push({
      text: `Inspect these ${imageItems.length} reference photos for ZeroLens mode="${mode}". Call submit_subject_forensics with the complete Identity/Object Lock.`,
    });

    const candidates = [...new Set([model, 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-4-carbon'].filter(Boolean))];
    let response = null;
    let lastErr = null;
    for (const candidateModel of candidates) {
      try {
        const locationOverride = resolveMotionModelLocation(candidateModel);
        const { client } = await getMotionVertexClient({ model: candidateModel, locationOverride, timeoutMs: 120000 });
        const useThinking = /gemini-4|gemini-3\.8/i.test(candidateModel);
        response = await client.models.generateContent({
          model: candidateModel,
          contents: [{ role: 'user', parts }],
          config: {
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
          },
        });
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`[MOTION-TRANSFER] Subject inspector model ${candidateModel} failed, trying fallback:`, err.message);
        if (isRateLimitError(err)) {
          await new Promise((r) => setTimeout(r, 2500));
        }
      }
    }
    if (!response) {
      // Fallback to legacy account (`new-zerolens-api`) ONLY for subject forensics LLM (never images/Omni 1.2)
      for (const fbModel of [model, 'gemini-4-neon', 'gemini-3.8-flash'].filter(Boolean)) {
        try {
          const fb = await getFallbackVertexGenAIClient({ model: fbModel, timeoutMs: 120000 });
          if (!fb?.client) break;
          console.warn(`[MOTION-TRANSFER] Primary account failed Stage 2; falling back to ${fb.projectId} (${fbModel})`);
          const useThinking = /gemini-4|gemini-3\.8/i.test(fbModel);
          response = await fb.client.models.generateContent({
            model: fbModel,
            contents: [{ role: 'user', parts }],
            config: {
              systemInstruction: SUBJECT_INSPECTOR_SYSTEM_PROMPT,
              tools: [{ functionDeclarations: [SUBMIT_SUBJECT_FORENSICS_TOOL] }],
              toolConfig: { functionCallingConfig: { mode: 'ANY', allowedFunctionNames: ['submit_subject_forensics'] } },
              ...(useThinking ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}),
              safetySettings: VERTEX_SAFETY_OFF,
              temperature: 0.2,
            },
          });
          break;
        } catch (fbErr) {
          lastErr = fbErr;
          console.warn(`[MOTION-TRANSFER] Fallback account Stage 2 (${fbModel}) failed:`, fbErr.message);
        }
      }
    }
    if (!response) throw lastErr || new Error('All Vertex subject inspector models failed.');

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
    const candidates = [...new Set([primaryModel, 'gemini-3.1-flash-image', 'gemini-2.5-flash-image'])];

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
    locationImages = [],
    mode,
    identityLock,
    lighting,
    locationBrief,
    creativeBrief,
    aspectRatio = '9:16',
    model,
    jobId,
    shotIndex = 0,
  }) {
    const prompt = buildSwappedFirstFramePrompt({
      mode,
      identityLock,
      lighting,
      locationBrief,
      creativeBrief,
    });

    const inputImages = [
      { buffer: firstFrameBuffer, mimeType: 'image/jpeg' },
      ...characterImages.slice(0, 2),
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
    creativeBrief,
    model,
  }) {
    const userPrompt = buildCompilerUserPrompt({
      mode,
      engine,
      guideType,
      durationSec,
      assetManifest,
      motionAnalysis,
      subjectForensics,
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

    const candidates = [...new Set([model, 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-4-carbon'].filter(Boolean))];
    let response = null;
    let lastErr = null;

    for (const candidateModel of candidates) {
      try {
        const locationOverride = resolveMotionModelLocation(candidateModel);
        const { client } = await getMotionVertexClient({ model: candidateModel, locationOverride, timeoutMs: 120000 });
        const useThinking = /gemini-4|gemini-3\.8/i.test(candidateModel);
        response = await client.models.generateContent({
          model: candidateModel,
          contents: [{ role: 'user', parts }],
          config: {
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
          },
        });
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`[MOTION-TRANSFER] Prompt compiler model ${candidateModel} failed (status=${err?.status || 'err'}), trying fallback:`, err.message);
        if (isRateLimitError(err)) {
          await new Promise((r) => setTimeout(r, 2500));
        }
      }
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
    resolution = '720p',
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
      if (vResp.ok) videoBuf = Buffer.from(await vResp.arrayBuffer());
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
    contentParts.push({ type: 'text', text: `${prompt}${ratioNote}` });

    const candidates = [...new Set([modelSlug || 'gemini-omni-1.2-flash', 'gemini-omni-1.2-flash-preview'])];
    let interaction = null;
    let lastErr = null;

    for (const candidateModel of candidates) {
      const body = {
        model: candidateModel,
        input: [{ type: 'user_input', content: contentParts }],
        response_format: {
          type: 'video',
          resolution: resolution === '1080p' ? '1080p' : '720p',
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

  return {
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
  };
}
