// server/routes/museVideoRoutes.js
// Express routes for Meta Muse Video 2 (model: "muse-video-2.0")
// Docs: POST /v1/videos -> poll GET /v1/videos/{id} -> download GET /v1/videos/{id}/content
// Supports 4–30s clips, up to 20 reference_images (@Image1..), up to 5 reference_audios (@Audio1..),
// up to 5 reference_videos (@Video1..), and seamless previous_video continuations.

import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const execFileAsync = promisify(execFile);

const RATIO_OUTPUT_SIZES = {
  '16:9': { w: 1280, h: 720 },
  '9:16': { w: 720, h: 1280 },
  '4:3': { w: 960, h: 720 },
  '3:4': { w: 720, h: 960 },
  '1:1': { w: 720, h: 720 },
  '21:9': { w: 1680, h: 720 },
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const GENERATED_DIR = path.join(ROOT_DIR, 'public', 'generated');

const DEFAULT_META_BASE_URL = 'https://api.meta.ai/v1';
const MUSE_VIDEO_MODEL = 'muse-video-2.0';
const ALLOWED_RATIOS = new Set(['16:9', '9:16', '4:3', '3:4', '1:1', '21:9', 'auto']);
const ALLOWED_MODERATIONS = new Set(['low', 'auto']);

function getMetaApiKey() {
  return (
    process.env.META_MUSE_VIDEO_API_KEY ||
    process.env.MUSE_API_KEY ||
    process.env.MODEL_API_KEY ||
    process.env.META_API_KEY ||
    ''
  ).trim();
}

function getMetaBaseUrl() {
  return (
    process.env.META_BASE_URL ||
    process.env.MODEL_API_BASE_URL ||
    DEFAULT_META_BASE_URL
  ).trim().replace(/\/+$/, '');
}

function buildSafetyIdentifier(userId) {
  if (!userId || userId === 'anonymous' || userId === 'guest') return undefined;
  return crypto
    .createHash('sha256')
    .update(`zerolens:${String(userId)}`)
    .digest('hex')
    .slice(0, 32);
}

/**
 * Convert a local path, data URL, or remote HTTP(S) URL into a base64 data URL
 * so Meta's servers never fail with 400 trying to fetch private/localhost URLs.
 */
async function resolveMediaToDataUrl(input, fallbackMime = 'image/jpeg') {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('data:')) {
    return trimmed;
  }

  // Local /uploads/... file on disk
  if (trimmed.startsWith('/uploads/')) {
    const localPath = path.join(ROOT_DIR, 'public', trimmed.replace(/^\/+/, ''));
    if (fs.existsSync(localPath)) {
      const buf = await fs.promises.readFile(localPath);
      const ext = path.extname(localPath).toLowerCase();
      const mime =
        ext === '.png' ? 'image/png' :
        ext === '.webp' ? 'image/webp' :
        ext === '.wav' ? 'audio/wav' :
        ext === '.mp3' ? 'audio/mpeg' :
        ext === '.mp4' ? 'video/mp4' :
        fallbackMime;
      return `data:${mime};base64,${buf.toString('base64')}`;
    }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const resp = await fetch(trimmed, { signal: AbortSignal.timeout(20000) });
      if (!resp.ok) {
        // Fall back to passing the public URL directly if fetch fails
        return trimmed;
      }
      const contentType = (resp.headers.get('content-type') || fallbackMime).split(';')[0].trim();
      const arrBuf = await resp.arrayBuffer();
      const buf = Buffer.from(arrBuf);
      // Keep base64 payloads reasonable (< 12MB); otherwise pass public URL
      if (buf.length > 12 * 1024 * 1024) {
        return trimmed;
      }
      return `data:${contentType};base64,${buf.toString('base64')}`;
    } catch {
      return trimmed;
    }
  }

  return null;
}

async function prepareReferenceImages(rawImages = []) {
  const out = [];
  for (const item of (Array.isArray(rawImages) ? rawImages : []).slice(0, 20)) {
    if (!item) continue;
    if (typeof item === 'object' && item.file_id) {
      out.push({ file_id: String(item.file_id) });
      continue;
    }
    const raw = typeof item === 'string' ? item : item.image_url || item.url;
    if (!raw) continue;
    if (raw.startsWith('file-')) {
      out.push({ file_id: raw });
      continue;
    }
    const resolved = await resolveMediaToDataUrl(raw, 'image/jpeg');
    if (resolved) {
      out.push({ image_url: resolved });
    }
  }
  return out;
}

async function prepareReferenceAudios(rawAudios = []) {
  const out = [];
  for (const item of (Array.isArray(rawAudios) ? rawAudios : []).slice(0, 5)) {
    if (!item) continue;
    if (typeof item === 'object' && item.file_id) {
      out.push({ file_id: String(item.file_id) });
      continue;
    }
    const raw = typeof item === 'string' ? item : item.audio_url || item.url;
    if (!raw) continue;
    if (raw.startsWith('file-')) {
      out.push({ file_id: raw });
      continue;
    }
    const resolved = await resolveMediaToDataUrl(raw, 'audio/wav');
    if (resolved) {
      out.push({ audio_url: resolved });
    }
  }
  return out;
}

async function uploadBufferToMetaFiles(buf, filename, mimeType, apiKey, baseUrl) {
  const form = new FormData();
  form.append('purpose', 'user_data');
  form.append('file', new Blob([buf], { type: mimeType }), filename);

  const resp = await fetch(`${baseUrl}/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.id) {
    throw new Error(data?.error?.message || `Meta Files API upload failed (${resp.status})`);
  }
  return data.id;
}

/**
 * Normalize an uploaded driving/motion reference video to Meta Muse Video 2's strict rules:
 * - Exact output dimensions for the target ratio (padded so the whole body stays in frame)
 * - Exact 24 fps, rotation applied to pixels (no rotation metadata), H.264 + stereo AAC, <= 30s
 * Then upload to Meta Files API to obtain a clean file_id.
 */
async function normalizeAndUploadVideoForMuse(rawInput, targetRatio, apiKey, baseUrl) {
  const size = RATIO_OUTPUT_SIZES[targetRatio] || RATIO_OUTPUT_SIZES['9:16'];
  const tmpId = `muse_ref_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const inPath = path.join(os.tmpdir(), `${tmpId}_in.mp4`);
  const outPath = path.join(os.tmpdir(), `${tmpId}_out.mp4`);

  try {
    let inputBuf = null;
    if (rawInput.startsWith('data:')) {
      const b64 = rawInput.split(',')[1] || '';
      inputBuf = Buffer.from(b64, 'base64');
    } else if (rawInput.startsWith('/uploads/') || rawInput.startsWith('/generated/')) {
      const localPath = path.join(ROOT_DIR, 'public', rawInput.replace(/^\/+/, ''));
      if (fs.existsSync(localPath)) {
        inputBuf = await fs.promises.readFile(localPath);
      }
    } else if (/^https?:\/\//i.test(rawInput)) {
      const resp = await fetch(rawInput, { signal: AbortSignal.timeout(30000) });
      if (resp.ok) {
        inputBuf = Buffer.from(await resp.arrayBuffer());
      }
    }

    if (!inputBuf || inputBuf.length === 0) {
      return /^https?:\/\//i.test(rawInput) ? { video_url: rawInput } : null;
    }

    await fs.promises.writeFile(inPath, inputBuf);

    // Pad to exact target dimensions so full body stays in frame (Meta Muse Guide Sec 1 & Sec 6),
    // exact 24 fps, stereo 48kHz audio, max 30s, pixel rotation applied cleanly.
    const vf = `scale=${size.w}:${size.h}:force_original_aspect_ratio=decrease,pad=${size.w}:${size.h}:(ow-iw)/2:(oh-ih)/2:black,fps=24,setsar=1`;
    await execFileAsync('ffmpeg', [
      '-y',
      '-i', inPath,
      '-t', '30',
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
    ], { timeout: 60000 });

    const outBuf = await fs.promises.readFile(outPath);
    const fileId = await uploadBufferToMetaFiles(outBuf, `${tmpId}.mp4`, 'video/mp4', apiKey, baseUrl);
    return { file_id: fileId };
  } finally {
    await fs.promises.unlink(inPath).catch(() => {});
    await fs.promises.unlink(outPath).catch(() => {});
  }
}

async function prepareReferenceVideos(rawVideos = [], targetRatio = '9:16', apiKey = '', baseUrl = '') {
  const out = [];
  for (const item of (Array.isArray(rawVideos) ? rawVideos : []).slice(0, 5)) {
    if (!item) continue;
    if (typeof item === 'object') {
      if (item.video_id) { out.push({ video_id: String(item.video_id) }); continue; }
      if (item.file_id) { out.push({ file_id: String(item.file_id) }); continue; }
      if (item.video_url) {
        const prepared = await normalizeAndUploadVideoForMuse(String(item.video_url), targetRatio, apiKey, baseUrl);
        if (prepared) out.push(prepared);
        continue;
      }
    }
    const raw = String(item).trim();
    if (!raw) continue;
    if (raw.startsWith('video_')) { out.push({ video_id: raw }); continue; }
    if (raw.startsWith('file-')) { out.push({ file_id: raw }); continue; }
    const prepared = await normalizeAndUploadVideoForMuse(raw, targetRatio, apiKey, baseUrl);
    if (prepared) out.push(prepared);
  }
  return out;
}

function sanitizePromptTags(prompt, { imageCount = 0, audioCount = 0, videoCount = 0, hasPreviousVideo = false } = {}) {
  let clean = String(prompt || '').trim();
  const maxVideoIndex = videoCount + (hasPreviousVideo ? 1 : 0);

  // Meta Muse Video 2 tags (@Image1, @Video1, @Audio1) are case-sensitive.
  // Normalize lowercase/mixed-case tags from Cinema Studio (@image1 -> @Image1)
  // and strip out-of-range tags so Meta never returns 400.
  clean = clean.replace(/@image(\d+)\b/gi, (_, numStr) => {
    const n = Number(numStr);
    return n >= 1 && n <= imageCount ? `@Image${n}` : '';
  });
  clean = clean.replace(/@audio(\d+)\b/gi, (_, numStr) => {
    const n = Number(numStr);
    return n >= 1 && n <= audioCount ? `@Audio${n}` : '';
  });
  clean = clean.replace(/@video(\d+)\b/gi, (_, numStr) => {
    const n = Number(numStr);
    return n >= 1 && n <= maxVideoIndex ? `@Video${n}` : '';
  });

  // Meta rejects "Copy the audio from @Audio1 as is" when previous_video is set
  if (hasPreviousVideo) {
    clean = clean.replace(/Copy the audio from @Audio\d+ as is\.?/gi, '').trim();
  }

  return clean.replace(/\s{2,}/g, ' ').trim();
}

export default function createMuseVideoRouter(deps = {}) {
  const router = express.Router();
  const { consumeCredits, refundCredits, uploadVideoToSupabase } = deps;

  // In-memory tracker for active/recent Muse Video 2 jobs (persisted URL + refund guard)
  const jobStore = new Map();

  // Periodically prune old entries (> 2 hours)
  const pruneOldJobs = () => {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const [id, entry] of jobStore.entries()) {
      if (entry.createdAt < cutoff) jobStore.delete(id);
    }
  };

  // POST /api/muse-video/generate
  router.post('/generate', async (req, res) => {
    pruneOldJobs();
    const apiKey = getMetaApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error: 'Meta Muse Video 2 is not configured on this server (missing MODEL_API_KEY).',
      });
    }

    const {
      prompt: rawPrompt = '',
      referenceImages = [],
      referenceAudios = [],
      referenceVideos = [],
      previousVideo = null,
      duration = 10,
      aspectRatio = '9:16',
      ratio,
      moderation,
      userId,
      creditCost = 0,
      folder = 'ugc',
      projectId = 'ugc-studio',
      engineLabel = 'Muse Pro',
    } = req.body || {};

    if (!String(rawPrompt || '').trim()) {
      return res.status(400).json({ error: 'A video prompt is required.' });
    }

    const isAutoDuration = String(duration || '').trim().toLowerCase() === 'auto';
    const clampedDuration = isAutoDuration
      ? 'auto'
      : Math.max(4, Math.min(30, Math.round(Number(duration) || 10)));
    const requestedRatio = String(ratio || aspectRatio || '9:16').trim();
    const safeRatio = ALLOWED_RATIOS.has(requestedRatio) ? requestedRatio : '9:16';
    const requestedModeration = typeof moderation === 'string' ? moderation.trim().toLowerCase() : '';
    const safeModeration = ALLOWED_MODERATIONS.has(requestedModeration) ? requestedModeration : undefined;
    const safeFolder = String(folder || 'ugc').trim() || 'ugc';
    const safeProjectId = String(projectId || 'ugc-studio').trim() || 'ugc-studio';
    const safeEngineLabel = String(engineLabel || 'Muse Pro').trim() || 'Muse Pro';

    let chargedAmount = 0;
    const effectiveUserId = req.utilityUser?.id || req.user?.id || userId || null;

    try {
      const baseUrl = getMetaBaseUrl();
      const preparedImages = await prepareReferenceImages(referenceImages);
      const preparedAudios = await prepareReferenceAudios(referenceAudios);
      const preparedVideos = await prepareReferenceVideos(referenceVideos, safeRatio, apiKey, baseUrl);

      let preparedPrevious = undefined;
      if (previousVideo) {
        if (typeof previousVideo === 'object') {
          if (previousVideo.video_id) preparedPrevious = { video_id: String(previousVideo.video_id) };
          else if (previousVideo.file_id) preparedPrevious = { file_id: String(previousVideo.file_id) };
          else if (previousVideo.video_url) preparedPrevious = { video_url: String(previousVideo.video_url) };
        } else if (typeof previousVideo === 'string') {
          const pv = previousVideo.trim();
          if (pv.startsWith('video_')) preparedPrevious = { video_id: pv };
          else if (pv.startsWith('file-')) preparedPrevious = { file_id: pv };
          else if (/^https?:\/\//i.test(pv)) preparedPrevious = { video_url: pv };
        }
      }

      const safePrompt = sanitizePromptTags(rawPrompt, {
        imageCount: preparedImages.length,
        audioCount: preparedAudios.length,
        videoCount: preparedVideos.length,
        hasPreviousVideo: Boolean(preparedPrevious),
      });

      // Deduct credits if configured
      const requestedCredits = Math.max(0, Math.round(Number(creditCost) || 0));
      if (requestedCredits > 0 && effectiveUserId && typeof consumeCredits === 'function') {
        const creditRes = await consumeCredits(effectiveUserId, requestedCredits, 'muse_video_2_generation');
        if (creditRes && creditRes.ok === false) {
          return res.status(402).json({ error: creditRes.error || 'Insufficient credits.' });
        }
        chargedAmount = requestedCredits;
      }

      const payload = {
        model: MUSE_VIDEO_MODEL,
        prompt: safePrompt,
        duration: clampedDuration,
        ratio: safeRatio,
        resolution: '720p',
      };

      if (preparedImages.length > 0) payload.reference_images = preparedImages;
      if (preparedAudios.length > 0) payload.reference_audios = preparedAudios;
      if (preparedVideos.length > 0) payload.reference_videos = preparedVideos;
      if (preparedPrevious) payload.previous_video = preparedPrevious;
      if (safeModeration) payload.moderation = safeModeration;

      const safetyId = buildSafetyIdentifier(effectiveUserId);
      if (safetyId) payload.safety_identifier = safetyId;

      const metaResp = await fetch(`${baseUrl}/videos`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const metaData = await metaResp.json().catch(() => ({}));
      if (!metaResp.ok) {
        if (chargedAmount > 0 && effectiveUserId && typeof refundCredits === 'function') {
          await refundCredits(effectiveUserId, chargedAmount, 'muse_video_2_submit_failed').catch(() => {});
        }
        const errMsg =
          metaData?.error?.message ||
          metaData?.message ||
          `Meta Muse Video 2 rejected the request (${metaResp.status}).`;
        return res.status(metaResp.status >= 400 && metaResp.status < 500 ? metaResp.status : 502).json({
          error: errMsg,
          code: metaData?.error?.code,
          details: metaData?.error,
        });
      }

      const jobId = metaData.id;
      jobStore.set(jobId, {
        createdAt: Date.now(),
        userId: effectiveUserId,
        aspectRatio: safeRatio === 'auto' ? '16:9' : safeRatio,
        prompt: safePrompt.slice(0, 1000),
        folder: safeFolder,
        projectId: safeProjectId,
        engineLabel: safeEngineLabel,
        chargedAmount,
        refunded: false,
        persistedUrl: null,
        downloading: null,
      });

      return res.json({
        ok: true,
        jobId,
        metaVideoId: jobId,
        provider: 'meta',
        model: metaData.model || MUSE_VIDEO_MODEL,
        status: metaData.status || 'queued',
        progress: metaData.progress || 0,
        size: metaData.size,
        seconds: metaData.seconds || String(clampedDuration),
      });
    } catch (err) {
      if (chargedAmount > 0 && effectiveUserId && typeof refundCredits === 'function') {
        await refundCredits(effectiveUserId, chargedAmount, 'muse_video_2_error').catch(() => {});
      }
      console.error('[museVideoRoutes] /generate error:', err);
      return res.status(500).json({
        error: err?.message || 'Failed to start Meta Muse Video 2 generation.',
      });
    }
  });

  // GET /api/muse-video/status/:jobId
  router.get('/status/:jobId', async (req, res) => {
    const apiKey = getMetaApiKey();
    if (!apiKey) {
      return res.status(503).json({ error: 'Meta Muse Video 2 is not configured.' });
    }

    const jobId = String(req.params.jobId || '').trim();
    if (!jobId) {
      return res.status(400).json({ error: 'Missing jobId' });
    }

    const tracked = jobStore.get(jobId) || {
      createdAt: Date.now(),
      userId: null,
      chargedAmount: 0,
      refunded: false,
      persistedUrl: null,
      downloading: null,
    };

    if (tracked.persistedUrl) {
      return res.json({
        status: 'completed',
        progress: 100,
        videoUrl: tracked.persistedUrl,
        url: tracked.persistedUrl,
        metaVideoId: jobId,
      });
    }

    try {
      const baseUrl = getMetaBaseUrl();
      const pollResp = await fetch(`${baseUrl}/videos/${encodeURIComponent(jobId)}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });

      const pollData = await pollResp.json().catch(() => ({}));
      if (!pollResp.ok) {
        return res.status(pollResp.status).json({
          error: pollData?.error?.message || `Failed to check Muse Video 2 status (${pollResp.status})`,
        });
      }

      if (pollData.status === 'failed') {
        if (tracked.chargedAmount > 0 && !tracked.refunded && tracked.userId && typeof refundCredits === 'function') {
          tracked.refunded = true;
          await refundCredits(tracked.userId, tracked.chargedAmount, 'muse_video_2_failed').catch(() => {});
        }
        return res.json({
          status: 'failed',
          error: pollData?.error?.message || 'Meta Muse Video 2 generation failed.',
          code: pollData?.error?.code,
          retryable: Boolean(pollData?.error?.retryable),
          blockReasons: pollData?.error?.block_reasons,
        });
      }

      if (pollData.status === 'completed') {
        // Deduplicate concurrent downloads while polling
        if (!tracked.downloading) {
          tracked.downloading = (async () => {
            const contentResp = await fetch(`${baseUrl}/videos/${encodeURIComponent(jobId)}/content`, {
              headers: { Authorization: `Bearer ${apiKey}` },
            });
            if (!contentResp.ok) {
              throw new Error(`Failed to download completed Muse Video 2 MP4 (${contentResp.status})`);
            }
            const arrBuf = await contentResp.arrayBuffer();
            const videoBuf = Buffer.from(arrBuf);
            const filename = `muse-video-${jobId.replace(/[^a-zA-Z0-9_-]/g, '')}-${Date.now()}.mp4`;

            // Persist to Supabase/GCS under the requested studio folder ('cinema' or 'ugc')
            if (typeof uploadVideoToSupabase === 'function') {
              try {
                const uploadedUrl = await uploadVideoToSupabase(
                  videoBuf,
                  tracked.userId || 'anon',
                  tracked.aspectRatio || '9:16',
                  tracked.folder || 'ugc',
                  tracked.prompt || '',
                  tracked.engineLabel || 'Muse Pro',
                  {
                    projectId: tracked.projectId || 'ugc-studio',
                    metaVideoId: jobId,
                    duration: pollData.seconds,
                  }
                );
                if (uploadedUrl && typeof uploadedUrl === 'string' && !uploadedUrl.startsWith('data:')) {
                  return uploadedUrl;
                }
              } catch (upErr) {
                console.warn('[museVideoRoutes] Supabase video upload fallback to local:', upErr?.message);
              }
            }

            // Local fallback under /generated/ (never /uploads/, which UGC Gallery filters out as reference assets)
            await fs.promises.mkdir(GENERATED_DIR, { recursive: true });
            const localPath = path.join(GENERATED_DIR, filename);
            await fs.promises.writeFile(localPath, videoBuf);
            return `/generated/${filename}`;
          })();
          jobStore.set(jobId, tracked);
        }

        const persistedUrl = await tracked.downloading;
        tracked.persistedUrl = persistedUrl;
        tracked.downloading = null;
        jobStore.set(jobId, tracked);

        return res.json({
          status: 'completed',
          progress: 100,
          provider: 'meta',
          videoUrl: persistedUrl,
          url: persistedUrl,
          metaVideoId: jobId,
          size: pollData.size,
          seconds: pollData.seconds,
        });
      }

      return res.json({
        status: pollData.status || 'in_progress',
        progress: Number(pollData.progress) || 0,
        provider: 'meta',
        metaVideoId: jobId,
      });
    } catch (err) {
      console.error('[museVideoRoutes] /status error:', err);
      return res.status(500).json({
        error: err?.message || 'Failed to poll Meta Muse Video 2 job.',
      });
    }
  });

  // GET /api/muse-video/list — proxies GET /v1/videos (limit, order, cursor)
  router.get('/list', async (req, res) => {
    const apiKey = getMetaApiKey();
    if (!apiKey) {
      return res.status(503).json({ error: 'Meta Muse Video 2 is not configured.' });
    }
    try {
      const baseUrl = getMetaBaseUrl();
      const params = new URLSearchParams();
      if (req.query.limit !== undefined) {
        const limit = Math.max(1, Math.min(100, Math.round(Number(req.query.limit) || 20)));
        params.set('limit', String(limit));
      }
      if (req.query.order === 'asc' || req.query.order === 'desc') {
        params.set('order', req.query.order);
      }
      if (typeof req.query.cursor === 'string' && req.query.cursor.trim()) {
        params.set('cursor', req.query.cursor.trim());
      }
      const qs = params.toString();
      const resp = await fetch(`${baseUrl}/videos${qs ? `?${qs}` : ''}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return res.status(resp.status).json({
          error: data?.error?.message || `Failed to list Muse Video 2 jobs (${resp.status})`,
        });
      }
      return res.json(data);
    } catch (err) {
      console.error('[museVideoRoutes] /list error:', err);
      return res.status(500).json({ error: err?.message || 'Failed to list Meta Muse Video 2 jobs.' });
    }
  });

  // GET /api/muse-video/content/:jobId — proxies GET /v1/videos/{video_id}/content
  router.get('/content/:jobId', async (req, res) => {
    const apiKey = getMetaApiKey();
    if (!apiKey) {
      return res.status(503).json({ error: 'Meta Muse Video 2 is not configured.' });
    }
    const jobId = String(req.params.jobId || '').trim();
    if (!jobId) {
      return res.status(400).json({ error: 'Missing jobId' });
    }
    try {
      const baseUrl = getMetaBaseUrl();
      const contentResp = await fetch(`${baseUrl}/videos/${encodeURIComponent(jobId)}/content`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!contentResp.ok) {
        const errData = await contentResp.json().catch(() => ({}));
        return res.status(contentResp.status).json({
          error: errData?.error?.message || `Failed to download Muse Video 2 content (${contentResp.status})`,
        });
      }
      res.setHeader('Content-Type', contentResp.headers.get('content-type') || 'video/mp4');
      const buf = Buffer.from(await contentResp.arrayBuffer());
      return res.send(buf);
    } catch (err) {
      console.error('[museVideoRoutes] /content error:', err);
      return res.status(500).json({ error: err?.message || 'Failed to download Meta Muse Video 2 content.' });
    }
  });

  return router;
}
