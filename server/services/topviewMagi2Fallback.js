/**
 * Topview MAGI-2 Fallback Client
 *
 * Official Topview Platform API integration for:
 * - sandai/magi-2/omni-reference-to-video (when any reference image/video/audio is supplied)
 * - sandai/magi-2/text-to-video (when pure text-to-video with no references)
 *
 * Docs: https://platform.topview.ai/llms/models/sandai/magi-2/omni-reference-to-video.txt
 * Auth: Server-side TOPVIEW_API_PLATFORM_KEY (or TOPVIEW_API_KEY / PLATFORM_API_KEY)
 */

import crypto from 'crypto';

export const TOPVIEW_MAGI2_OMNI_ENDPOINT =
  'https://platform-backend.topview.ai/api/v1/models/sandai/magi-2/omni-reference-to-video/predictions';
export const TOPVIEW_MAGI2_T2V_ENDPOINT =
  'https://platform-backend.topview.ai/api/v1/models/sandai/magi-2/text-to-video/predictions';
export const TOPVIEW_PREDICTIONS_BASE =
  'https://platform-backend.topview.ai/api/v1/predictions';

const VALID_ASPECT_RATIOS = new Set(['21:9', '16:9', '4:3', '1:1', '3:4', '9:16']);

export function getTopviewMagi2ApiKey(override = '') {
  const raw =
    override ||
    process.env.TOPVIEW_API_PLATFORM_KEY ||
    process.env.TOPVIEW_API_KEY ||
    process.env.PLATFORM_API_KEY ||
    '';
  return String(raw).trim();
}

export function isTopviewMagi2Configured(override = '') {
  return Boolean(getTopviewMagi2ApiKey(override));
}

function isValidHttpOrDataUri(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return /^https?:\/\/\S+/i.test(trimmed) || /^data:[^;]+;base64,/i.test(trimmed);
}

function isValidHttpsUrl(val) {
  if (typeof val !== 'string') return false;
  return /^https?:\/\/\S+/i.test(val.trim());
}

/**
 * Translates a Tein MAGI-2 payload (or Motion Transfer payload) into a strict
 * Topview Platform request body (additionalProperties: false).
 */
export function buildTopviewMagi2Request(rawPayload = {}) {
  const promptText = String(rawPayload.prompt || '').trim().slice(0, 15000);
  const clampedDuration = Math.max(4, Math.min(30, Math.round(Number(rawPayload.duration) || 5)));
  const rawAspect = String(rawPayload.aspect_ratio || rawPayload.aspectRatio || '16:9').trim();
  const aspectRatio = VALID_ASPECT_RATIOS.has(rawAspect) ? rawAspect : '16:9';
  const generateAudio = rawPayload.generate_audio !== undefined
    ? Boolean(rawPayload.generate_audio)
    : rawPayload.generateAudio !== undefined
      ? Boolean(rawPayload.generateAudio)
      : true;

  // Collect reference images from either Topview or Tein field names
  const rawImages = [];
  if (Array.isArray(rawPayload.reference_images)) rawImages.push(...rawPayload.reference_images);
  if (Array.isArray(rawPayload.images)) rawImages.push(...rawPayload.images);
  if (rawPayload.first_frame_image) rawImages.push(rawPayload.first_frame_image);
  if (rawPayload.last_frame_image) rawImages.push(rawPayload.last_frame_image);
  if (rawPayload.image) rawImages.push(rawPayload.image);

  const referenceImages = Array.from(
    new Set(
      rawImages
        .map((u) => (typeof u === 'string' ? u.trim() : String(u?.url || u?.data || '').trim()))
        .filter(isValidHttpOrDataUri)
    )
  ).slice(0, 10);

  // Collect reference videos (public HTTPS URLs, up to 5)
  const rawVideos = [];
  if (Array.isArray(rawPayload.reference_videos)) rawVideos.push(...rawPayload.reference_videos);
  if (Array.isArray(rawPayload.videos)) rawVideos.push(...rawPayload.videos);
  if (rawPayload.video) rawVideos.push(rawPayload.video);

  const referenceVideos = Array.from(
    new Set(
      rawVideos
        .map((u) => (typeof u === 'string' ? u.trim() : String(u?.url || '').trim()))
        .filter(isValidHttpsUrl)
    )
  ).slice(0, 5);

  // Collect reference audios (public HTTPS URLs or data URIs, up to 5)
  const rawAudios = [];
  if (Array.isArray(rawPayload.reference_audios)) rawAudios.push(...rawPayload.reference_audios);
  if (Array.isArray(rawPayload.audios)) rawAudios.push(...rawPayload.audios);

  const referenceAudios = Array.from(
    new Set(
      rawAudios
        .map((u) => (typeof u === 'string' ? u.trim() : String(u?.url || u?.data || '').trim()))
        .filter(isValidHttpOrDataUri)
    )
  ).slice(0, 5);

  const hasReferences =
    referenceImages.length > 0 || referenceVideos.length > 0 || referenceAudios.length > 0;

  // Topview MAGI-2 supports 1080P only ("1080P")
  const input = {
    duration: clampedDuration,
    resolution: '1080P',
    aspect_ratio: aspectRatio,
    generate_audio: generateAudio,
  };

  if (promptText) {
    input.prompt = promptText;
  } else if (!hasReferences) {
    input.prompt = 'Cinematic high-definition video scene with natural lighting and smooth camera motion.';
  }

  if (hasReferences) {
    if (referenceImages.length > 0) input.reference_images = referenceImages;
    if (referenceVideos.length > 0) input.reference_videos = referenceVideos;
    if (referenceAudios.length > 0) input.reference_audios = referenceAudios;
  }

  return {
    endpoint: hasReferences ? TOPVIEW_MAGI2_OMNI_ENDPOINT : TOPVIEW_MAGI2_T2V_ENDPOINT,
    modelSlug: hasReferences
      ? 'sandai/magi-2/omni-reference-to-video'
      : 'sandai/magi-2/text-to-video',
    input,
  };
}

/**
 * Submits a single MAGI-2 prediction to Topview Platform API with Idempotency-Key.
 */
export async function submitTopviewMagi2Prediction(rawPayload, options = {}) {
  const apiKey = getTopviewMagi2ApiKey(options.apiKey);
  if (!apiKey) {
    throw new Error('Topview API key (TOPVIEW_API_PLATFORM_KEY / TOPVIEW_API_KEY) is not configured on the server.');
  }

  const { endpoint, modelSlug, input } = buildTopviewMagi2Request(rawPayload);
  const idempotencyKey = options.idempotencyKey || crypto.randomUUID();

  console.log(
    `[TOPVIEW-MAGI2] Submitting fallback prediction -> ${modelSlug} (dur=${input.duration}s, ratio=${input.aspect_ratio}, imgs=${input.reference_images?.length || 0}, vids=${input.reference_videos?.length || 0}, auds=${input.reference_audios?.length || 0})`
  );

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(options.timeoutMs || 120000),
  });

  const rawText = await response.text();
  let body = null;
  try {
    body = rawText ? JSON.parse(rawText) : null;
  } catch (_) {}

  if (!response.ok || (body && body.code !== undefined && body.code !== 200)) {
    const detail =
      body?.data?.error ||
      body?.message ||
      body?.error?.message ||
      body?.error ||
      rawText.slice(0, 260) ||
      `HTTP ${response.status}`;
    throw new Error(`Topview MAGI-2 submit failed (HTTP ${response.status}): ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`);
  }

  const task = body?.data || {};
  const taskId = String(task.id || '').trim();
  const outputs = Array.isArray(task.outputs) ? task.outputs : [];
  const immediateUrl = outputs.find((u) => typeof u === 'string' && /^https?:\/\//i.test(u)) || null;

  if (!taskId && !immediateUrl) {
    throw new Error('Topview MAGI-2 submission returned neither a task ID nor an output URL.');
  }

  return {
    taskId,
    status: immediateUrl ? 'completed' : (task.status || 'created'),
    videoUrl: immediateUrl,
    chargedUsd: task.charged_usd ?? null,
    billingState: task.billing_state ?? null,
    modelSlug,
    endpoint,
  };
}

/**
 * Performs one stateless poll against GET /api/v1/predictions/{taskId}.
 */
export async function pollTopviewMagi2PredictionOnce(taskId, options = {}) {
  const apiKey = getTopviewMagi2ApiKey(options.apiKey);
  if (!apiKey) {
    throw new Error('Topview API key is not configured on the server.');
  }
  const cleanId = String(taskId || '').trim();
  if (!cleanId) {
    throw new Error('Invalid Topview prediction taskId.');
  }

  const response = await fetch(`${TOPVIEW_PREDICTIONS_BASE}/${encodeURIComponent(cleanId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(options.timeoutMs || 30000),
  });

  if (response.status === 429 || response.status >= 500) {
    return {
      transient: true,
      httpStatus: response.status,
      retryAfter: response.headers.get('Retry-After') || null,
    };
  }

  const rawText = await response.text();
  let body = null;
  try {
    body = rawText ? JSON.parse(rawText) : null;
  } catch (_) {}

  if (!response.ok || (body && body.code !== undefined && body.code !== 200)) {
    const detail = body?.data?.error || body?.message || rawText.slice(0, 220) || `HTTP ${response.status}`;
    throw new Error(`Topview MAGI-2 status HTTP ${response.status}: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`);
  }

  const task = body?.data || {};
  const status = String(task.status || '').toLowerCase();
  const outputs = Array.isArray(task.outputs) ? task.outputs : [];
  const videoUrl = outputs.find((u) => typeof u === 'string' && /^https?:\/\//i.test(u)) || null;

  return {
    transient: false,
    status,
    executionState: task.execution_state || null,
    billingState: task.billing_state || null,
    chargedUsd: task.charged_usd ?? null,
    videoUrl,
    error: task.error || '',
    shortfallUsd: task.shortfall_usd || null,
  };
}

/**
 * Submits a MAGI-2 fallback job to Topview and polls until completion or failure.
 * Used by server-side workers like Motion Transfer.
 */
export async function runTopviewMagi2AndPoll(rawPayload, options = {}) {
  const submitted = await submitTopviewMagi2Prediction(rawPayload, options);
  if (submitted.videoUrl) {
    return {
      videoUrl: submitted.videoUrl,
      taskId: submitted.taskId,
      chargedUsd: submitted.chargedUsd,
      modelSlug: submitted.modelSlug,
    };
  }

  const maxWaitMs = Number(options.maxWaitMs) || 25 * 60 * 1000;
  const deadline = Date.now() + maxWaitMs;
  let intervalMs = 4000;
  let transientFailures = 0;

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, Math.min(intervalMs, Math.max(0, deadline - Date.now()))));
    let poll;
    try {
      poll = await pollTopviewMagi2PredictionOnce(submitted.taskId, options);
    } catch (netErr) {
      transientFailures += 1;
      if (transientFailures >= 10) {
        throw new Error(`Topview MAGI-2 polling failed for ${submitted.taskId}: ${netErr.message}`);
      }
      intervalMs = Math.min(15000, Math.round(intervalMs * 1.25));
      continue;
    }

    if (poll.transient) {
      transientFailures += 1;
      if (transientFailures >= 10) {
        throw new Error(`Topview MAGI-2 polling unavailable (HTTP ${poll.httpStatus}) for ${submitted.taskId}`);
      }
      intervalMs = Math.min(20000, Math.round(intervalMs * 1.35));
      continue;
    }

    transientFailures = 0;

    if (poll.status === 'completed') {
      if (!poll.videoUrl) {
        throw new Error('Topview MAGI-2 completed without returning a video output URL.');
      }
      return {
        videoUrl: poll.videoUrl,
        taskId: submitted.taskId,
        chargedUsd: poll.chargedUsd,
        modelSlug: submitted.modelSlug,
      };
    }

    if (poll.status === 'payment_required') {
      throw new Error(`Topview MAGI-2 workspace balance insufficient (shortfall: ${poll.shortfallUsd || 'unknown'} USD).`);
    }

    if (poll.status === 'failed') {
      throw new Error(poll.error || `Topview MAGI-2 task ${submitted.taskId} failed.`);
    }

    intervalMs = Math.min(12000, Math.round(intervalMs * 1.15));
  }

  throw new Error(`Topview MAGI-2 timed out waiting for task ${submitted.taskId}.`);
}

