/**
 * MuseMCP Adapter & I/O Mapper
 * Maps ZeroLens canonical video generation I/O to Meta MuseMCP (Streamable HTTP / REST)
 * and falls back cleanly to Meta Muse Video 2 REST API (api.meta.ai/v1/videos) when
 * MUSE_MCP_URL is not yet configured.
 */

export const MUSE_DEFAULT_ENGINE = 'muse-video-2';
export const MUSE_MODEL_ID = 'muse-video-2.0';
export const MUSE_ALLOWED_RATIOS = new Set(['16:9', '9:16', '1:1', '4:3', '3:4', '21:9']);
export const MUSE_COST_PER_SECOND_720P = 5.2; // 156 coins / 30s (matches shortsConfig.js)

export function isMuseEngine(engine) {
  const e = String(engine || '').trim().toLowerCase();
  return e === 'muse' || e === 'muse-video-2' || e === 'muse-video-2.0' || e === 'muse-mcp' || e === 'musemcp';
}

export function getMuseMcpConfig() {
  const mcpUrl = String(process.env.MUSE_MCP_URL || '').trim().replace(/\/+$/, '');
  const apiBaseUrl = String(process.env.META_API_BASE_URL || process.env.MUSE_API_BASE_URL || 'https://api.meta.ai/v1').trim().replace(/\/+$/, '');
  const hfKey = String(process.env.HF_CREDENTIALS || process.env.HF_KEY || '').trim();
  const apiKey = String(
    process.env.MUSE_MCP_API_KEY ||
    process.env.MUSE_API_KEY ||
    process.env.META_API_KEY ||
    process.env.MODEL_API_KEY ||
    ''
  ).trim();
  const toolName = String(process.env.MUSE_MCP_TOOL_NAME || 'generate_video').trim() || 'generate_video';

  return {
    mcpUrl,
    apiBaseUrl,
    hfKey,
    apiKey,
    toolName,
    usesMcpEndpoint: Boolean(mcpUrl),
    usesHiggsfield: Boolean(!mcpUrl && hfKey && process.env.MUSE_USE_DIRECT_META !== '1'),
    configured: Boolean(mcpUrl || hfKey || apiKey),
  };
}

export function clampMuseDuration(duration) {
  const n = Number(duration);
  if (!Number.isFinite(n) || n <= 0) return 5;
  return Math.max(4, Math.min(30, Math.round(n)));
}

export function normalizeMuseRatio(aspectRatio) {
  const r = String(aspectRatio || '16:9').trim().replace('/', ':');
  if (MUSE_ALLOWED_RATIOS.has(r)) return r;
  if (r === 'portrait' || r === 'vertical' || r === 'reels' || r === 'tiktok') return '9:16';
  if (r === 'square') return '1:1';
  if (r === 'landscape' || r === 'horizontal' || r === 'wide') return '16:9';
  return '16:9';
}

export function calculateMuseCredits({ duration = 5, resolution = '720p', inputVideoSec = 0 } = {}) {
  const dur = clampMuseDuration(duration);
  const res = String(resolution || '720p').toLowerCase();
  const rate = res === '1080p' ? 7.5 : MUSE_COST_PER_SECOND_720P;
  const billableSec = dur + Math.max(0, Number(inputVideoSec) || 0);
  return {
    duration: dur,
    resolution: res === '1080p' ? '1080p' : '720p',
    costPerSec: rate,
    credits: Math.max(1, Math.ceil(billableSec * rate)),
  };
}

/**
 * Map ZeroLens canonical generate_video payload -> MuseMCP / Meta Muse Video 2 input.
 */
export function mapToMuseMcpInput(jobPayload = {}) {
  const duration = clampMuseDuration(jobPayload.duration);
  const ratio = normalizeMuseRatio(jobPayload.aspectRatio || jobPayload.aspect_ratio);
  const resolution = String(jobPayload.resolution || '720p').toLowerCase() === '1080p' ? '1080p' : '720p';

  const imageUrls = [
    jobPayload.firstFrame || jobPayload.first_frame_url,
    ...(Array.isArray(jobPayload.referenceImages) ? jobPayload.referenceImages : []),
    ...(Array.isArray(jobPayload.reference_image_urls) ? jobPayload.reference_image_urls : []),
    jobPayload.lastFrame || jobPayload.last_frame_url,
  ]
    .map((u) => String(u || '').trim())
    .filter((u) => /^https?:\/\//i.test(u) || /^data:/i.test(u));

  const uniqueImages = [...new Set(imageUrls)].slice(0, 20);
  const referenceVideos = (
    Array.isArray(jobPayload.referenceVideos)
      ? jobPayload.referenceVideos
      : Array.isArray(jobPayload.reference_video_urls)
        ? jobPayload.reference_video_urls
        : []
  )
    .map((v) => (typeof v === 'string' ? (v.trim() ? { video_url: v.trim() } : null) : v))
    .filter(Boolean);

  const referenceAudios = (
    Array.isArray(jobPayload.referenceAudios)
      ? jobPayload.referenceAudios
      : Array.isArray(jobPayload.reference_audio_urls)
        ? jobPayload.reference_audio_urls
        : []
  )
    .map((a) => {
      if (typeof a === 'string') {
        const trimmed = a.trim();
        return trimmed ? { audio_url: trimmed } : null;
      }
      return a && typeof a === 'object' ? a : null;
    })
    .filter(Boolean);

  return {
    model: MUSE_MODEL_ID,
    prompt: String(jobPayload.prompt || '').trim(),
    duration,
    ratio,
    aspect_ratio: ratio,
    resolution,
    generate_audio: Boolean(jobPayload.generateAudio ?? jobPayload.generate_audio),
    ...(uniqueImages.length ? { reference_images: uniqueImages.map((url) => ({ image_url: url })) } : {}),
    ...(jobPayload.firstFrame || jobPayload.first_frame_url
      ? { first_frame_url: jobPayload.firstFrame || jobPayload.first_frame_url }
      : {}),
    ...(jobPayload.lastFrame || jobPayload.last_frame_url
      ? { last_frame_url: jobPayload.lastFrame || jobPayload.last_frame_url }
      : {}),
    ...(referenceVideos.length ? { reference_videos: referenceVideos } : {}),
    ...(referenceAudios.length ? { reference_audios: referenceAudios } : {}),
    ...(jobPayload.previousVideo ? { previous_video: jobPayload.previousVideo } : {}),
    metadata: {
      source: 'zerolens-mcp',
      job_id: jobPayload.jobId || null,
      project_id: jobPayload.projectId || 'default',
    },
  };
}

/**
 * Map MuseMCP / Meta Muse Video 2 response -> ZeroLens canonical status & video URL.
 */
export function mapFromMuseMcpOutput(raw = {}) {
  const payload = raw?.structuredContent || raw?.result?.structuredContent || raw?.result || raw?.data || raw || {};
  const statusRaw = String(payload.status || payload.state || '').trim().toLowerCase();
  const jobId = payload.id || payload.video_id || payload.job_id || payload.generation_id || null;
  const videoUrl =
    payload.video_url ||
    payload.videoUrl ||
    payload.url ||
    payload.output_url ||
    (Array.isArray(payload.outputs) ? payload.outputs[0]?.url : null) ||
    (Array.isArray(payload.urls) ? payload.urls[0] : null) ||
    null;
  const error = payload.error?.message || (typeof payload.error === 'string' ? payload.error : null);

  let status = 'processing';
  if (['completed', 'succeeded', 'done', 'ready'].includes(statusRaw) || (videoUrl && !statusRaw)) {
    status = 'completed';
  } else if (['failed', 'error', 'canceled', 'cancelled'].includes(statusRaw)) {
    status = 'failed';
  } else if (['queued', 'pending'].includes(statusRaw)) {
    status = 'queued';
  }

  return { status, jobId, videoUrl, error, raw: payload };
}

/**
 * Execute a MuseMCP video generation call (supports MUSE_MCP_URL JSON-RPC MCP endpoint
 * or falls back to Meta Muse Video 2 REST API /v1/videos).
 */
export async function executeMuseMcpVideo(jobPayload, { fetchImpl = fetch, pollIntervalMs = 5000, maxPolls = 72 } = {}) {
  const cfg = getMuseMcpConfig();
  if (!cfg.configured) {
    throw new Error('MuseMCP is not configured on this server (set MUSE_MCP_URL or MUSE_API_KEY / META_API_KEY / MODEL_API_KEY).');
  }

  const mappedInput = mapToMuseMcpInput(jobPayload);
  const authHeaders = {
    'Content-Type': 'application/json',
    ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
  };

  // Path A: Dedicated MuseMCP endpoint (Streamable HTTP JSON-RPC tools/call)
  if (cfg.usesMcpEndpoint) {
    const rpcRes = await fetchImpl(cfg.mcpUrl, {
      method: 'POST',
      headers: { ...authHeaders, Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: cfg.toolName,
          arguments: mappedInput,
        },
      }),
    });
    if (!rpcRes.ok) {
      const errText = await rpcRes.text().catch(() => '');
      throw new Error(`MuseMCP request failed (${rpcRes.status}): ${errText.slice(0, 240)}`);
    }
    const rpcJson = await rpcRes.json();
    if (rpcJson?.error) {
      throw new Error(rpcJson.error.message || 'MuseMCP returned an error.');
    }
    const mapped = mapFromMuseMcpOutput(rpcJson);
    if (mapped.status === 'completed' && mapped.videoUrl) return mapped.videoUrl;
    if (mapped.status === 'failed') throw new Error(mapped.error || 'MuseMCP video generation failed.');

    const remoteId = mapped.jobId;
    if (!remoteId) throw new Error('MuseMCP did not return a job_id or video_url.');

    for (let i = 0; i < maxPolls; i++) {
      await new Promise((r) => setTimeout(r, pollIntervalMs));
      const pollRes = await fetchImpl(cfg.mcpUrl, {
        method: 'POST',
        headers: { ...authHeaders, Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/call',
          params: {
            name: 'check_generation',
            arguments: { generation_id: remoteId, job_id: remoteId },
          },
        }),
      });
      if (!pollRes.ok) continue;
      const pollJson = await pollRes.json().catch(() => null);
      const next = mapFromMuseMcpOutput(pollJson);
      if (next.status === 'completed' && next.videoUrl) return next.videoUrl;
      if (next.status === 'failed') throw new Error(next.error || 'MuseMCP video generation failed.');
    }
    throw new Error('MuseMCP video generation timed out.');
  }

  // Path B: Higgsfield API (https://api.higgsfield.ai/meta/muse-video-2.0/reference-to-video)
  if (cfg.usesHiggsfield) {
    const hfHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Key ${cfg.hfKey}`,
    };
    const imageUrls = (mappedInput.reference_images || [])
      .map((item) => (typeof item === 'string' ? item : item?.image_url || item?.url))
      .filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u));
    const videoUrls = (mappedInput.reference_videos || [])
      .map((item) => (typeof item === 'string' ? item : item?.video_url || item?.url))
      .filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u));
    const audioUrls = (mappedInput.reference_audios || [])
      .map((item) => (typeof item === 'string' ? item : item?.audio_url || item?.url))
      .filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u));

    const isEditMode = String(job?.mode || job?.task || '').trim().toLowerCase() === 'edit' && videoUrls.length > 0;
    const hasAnyReference = imageUrls.length > 0 || videoUrls.length > 0 || audioUrls.length > 0;
    const hfEndpoint = isEditMode
      ? 'https://api.higgsfield.ai/meta/muse-video-2.0/edit'
      : hasAnyReference
      ? 'https://api.higgsfield.ai/meta/muse-video-2.0/reference-to-video'
      : 'https://api.higgsfield.ai/meta/muse-video-2.0/text-to-video';

    const hfBody = isEditMode
      ? {
          prompt: mappedInput.prompt,
          duration: mappedInput.duration,
          video_url: videoUrls[0],
          resolution: '720p',
          aspect_ratio: mappedInput.ratio,
          ...(imageUrls.length > 0 ? { image_urls: imageUrls.slice(0, 20) } : {}),
        }
      : hasAnyReference
      ? {
          prompt: mappedInput.prompt,
          duration: mappedInput.duration,
          resolution: '720p',
          aspect_ratio: mappedInput.ratio,
          video_urls: videoUrls,
          ...(imageUrls.length > 0 ? { image_urls: imageUrls } : {}),
          ...(audioUrls.length > 0 ? { audio_urls: audioUrls } : {}),
        }
      : {
          prompt: mappedInput.prompt,
          duration: mappedInput.duration,
          resolution: '720p',
          aspect_ratio: mappedInput.ratio,
        };

    const createRes = await fetchImpl(hfEndpoint, {
      method: 'POST',
      headers: hfHeaders,
      body: JSON.stringify(hfBody),
    });
    if (!createRes.ok) {
      const errText = await createRes.text().catch(() => '');
      throw new Error(`Higgsfield Muse Video 2.0 request failed (${createRes.status}): ${errText.slice(0, 240)}`);
    }
    const created = await createRes.json();
    const requestId = created?.request_id;
    if (!requestId) throw new Error('Higgsfield Muse Video 2.0 did not return a request_id.');
    const statusUrl = created?.status_url || `https://api.higgsfield.ai/requests/${encodeURIComponent(requestId)}/status`;

    for (let i = 0; i < maxPolls; i++) {
      await new Promise((r) => setTimeout(r, pollIntervalMs));
      const statusRes = await fetchImpl(statusUrl, {
        method: 'GET',
        headers: { Authorization: `Key ${cfg.hfKey}` },
      });
      if (!statusRes.ok) continue;
      const pollData = await statusRes.json().catch(() => null);
      const st = String(pollData?.status || '').toLowerCase();
      if (st === 'completed' && (pollData?.video?.url || pollData?.url)) {
        return pollData.video?.url || pollData.url;
      }
      if (['failed', 'nsfw', 'canceled'].includes(st)) {
        throw new Error(pollData?.error || `Higgsfield Muse Video 2.0 failed (${st}).`);
      }
    }
    throw new Error('Higgsfield Muse Video 2.0 generation timed out.');
  }

  // Path C: Direct Meta Muse Video 2 REST API (https://api.meta.ai/v1/videos)
  const createRes = await fetchImpl(`${cfg.apiBaseUrl}/videos`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      model: mappedInput.model,
      prompt: mappedInput.prompt,
      duration: mappedInput.duration,
      ratio: mappedInput.ratio,
      ...(mappedInput.reference_images ? { reference_images: mappedInput.reference_images } : {}),
      ...(mappedInput.reference_videos ? { reference_videos: mappedInput.reference_videos } : {}),
      ...(mappedInput.reference_audios ? { reference_audios: mappedInput.reference_audios } : {}),
      ...(mappedInput.previous_video ? { previous_video: mappedInput.previous_video } : {}),
    }),
  });
  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(`Meta Muse Video 2 request failed (${createRes.status}): ${errText.slice(0, 240)}`);
  }
  const created = mapFromMuseMcpOutput(await createRes.json());
  if (created.status === 'completed' && created.videoUrl) return created.videoUrl;
  if (created.status === 'failed') throw new Error(created.error || 'Meta Muse Video 2 failed.');

  const remoteId = created.jobId;
  if (!remoteId) throw new Error('Meta Muse Video 2 did not return a video job id.');

  for (let i = 0; i < maxPolls; i++) {
    await new Promise((r) => setTimeout(r, pollIntervalMs));
    const statusRes = await fetchImpl(`${cfg.apiBaseUrl}/videos/${encodeURIComponent(remoteId)}`, {
      method: 'GET',
      headers: authHeaders,
    });
    if (!statusRes.ok) continue;
    const status = mapFromMuseMcpOutput(await statusRes.json().catch(() => null));
    if (status.status === 'completed' && status.videoUrl) return status.videoUrl;
    if (status.status === 'failed') throw new Error(status.error || 'Meta Muse Video 2 failed.');
  }
  throw new Error('Meta Muse Video 2 generation timed out.');
}
