// server/routes/magi2Routes.js
// Express routes for Tein AI Magic 2 (POST https://api.tein.ai/v1/generate, model: "magi-2")
// Supports text_to_video, image_to_video, and multi_reference with automatic R2 URL staging & Shorts credit accounting.

import express from 'express';
import crypto from 'crypto';
import { magi2Queue } from '../queues/magi2Queue.js';
import { createUtilityAuth } from '../utils/utilityAuth.js';
import { isTopviewMagi2Configured } from '../services/topviewMagi2Fallback.js';

const ALLOWED_ASPECT_RATIOS = new Set(['21:9', '16:9', '4:3', '1:1', '3:4', '9:16']);
const ALLOWED_MODES = new Set(['text_to_video', 'image_to_video', 'multi_reference']);
const ALLOWED_RESOLUTIONS = new Set(['720p', '1080p']);

// Tein AI Starter Tier + 40% margin @ ₹96/USD (24 fps; images/audio/SFX add 0)
const MAGI2_SHORTS_RATES = {
  '720p': 6.5,        // Wholesale ₹4.61/sec × 1.40
  '720p_video': 4,    // Wholesale ₹2.79/billed sec × 1.40; billed = max(out + refVid, out * 5/3)
  '1080p': 18,        // Wholesale ₹12.60/sec × 1.40
  '1080p_video': 36,  // Wholesale ₹25.21/sec × 1.40 (output frames only)
};

function calculateMagi2ShortsCost({ duration, resolution, hasRefVideo, refVideoDuration = 0 }) {
  if (resolution === '1080p') {
    const rate = hasRefVideo ? MAGI2_SHORTS_RATES['1080p_video'] : MAGI2_SHORTS_RATES['1080p'];
    return Math.ceil(duration * rate);
  }
  if (hasRefVideo) {
    const safeRefDur = Math.max(0, Math.min(15, Number(refVideoDuration) || 0));
    const billedSec = Math.max(duration + safeRefDur, duration * (5 / 3));
    return Math.ceil(billedSec * MAGI2_SHORTS_RATES['720p_video']);
  }
  return Math.ceil(duration * MAGI2_SHORTS_RATES['720p']);
}

function isPublicHttpsUrl(str) {
  return typeof str === 'string' && /^https:\/\/[^/\s?#]+(?:[/?#]\S*)?$/i.test(str.trim());
}

async function stageMediaUrlList(rawList, maxItems, kind, { resolveToPublicUrl, uploadImageToSupabase, storageService, userId }) {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];
  const trimmed = rawList.filter(Boolean).slice(0, maxItems);
  const out = [];

  for (const item of trimmed) {
    const val = typeof item === 'string' ? item.trim() : String(item?.url || item?.data || '').trim();
    if (!val) continue;

    if (isPublicHttpsUrl(val)) {
      out.push(val);
      continue;
    }

    // Convert base64 / data URI / relative path into a public HTTPS URL for Tein AI
    let staged = null;
    if (typeof resolveToPublicUrl === 'function') {
      try {
        staged = await resolveToPublicUrl(val, userId || 'anon', `magi2_${kind}`);
      } catch (_) {}
    }

    if (!isPublicHttpsUrl(staged) && val.startsWith('data:')) {
      const match = val.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const buffer = Buffer.from(match[2], 'base64');
        if (kind === 'image' && typeof uploadImageToSupabase === 'function') {
          try {
            staged = await uploadImageToSupabase(buffer, userId || 'anon', mimeType, undefined, 'reference', '1:1', 'Magic 2 Ref');
          } catch (_) {}
        } else if (storageService && typeof storageService.uploadBuffer === 'function') {
          try {
            const ext = mimeType.includes('wav') ? 'wav' : mimeType.includes('mpeg') || mimeType.includes('mp3') ? 'mp3' : mimeType.includes('quicktime') ? 'mov' : mimeType.includes('mp4') ? 'mp4' : 'bin';
            const key = `reference/magi2/${userId || 'anon'}/${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
            staged = await storageService.uploadBuffer(buffer, key, mimeType);
          } catch (_) {}
        }
      }
    }

    if (isPublicHttpsUrl(staged)) {
      out.push(staged);
    } else {
      throw new Error(`Magic 2 requires public HTTPS URLs for ${kind} references. Failed to stage one ${kind} input.`);
    }
  }

  return out;
}

export default function createMagi2Router(deps = {}) {
  const router = express.Router();
  const {
    requireAuth,
    consumeCredits,
    claimOrCreateSpend,
    refundCredits,
    resolveToPublicUrl,
    uploadImageToSupabase,
    uploadVideoToSupabase,
    storageService,
  } = deps;
  const authGuard = typeof requireAuth === 'function' ? createUtilityAuth(requireAuth) : (_req, _res, next) => next();

  magi2Queue.attachDeps({
    refundCredits,
    uploadVideoToSupabase,
    storageService,
  });

  // Queue & credential diagnostics
  router.get('/queue-health', async (_req, res) => {
    try {
      const health = await magi2Queue.getHealth();
      res.json({ success: true, ...health });
    } catch (err) {
      res.status(500).json({ error: err?.message || 'Failed to read Magic 2 queue health' });
    }
  });

  // Submit Magic 2 job into BullMQ/Redis FIFO queue (backed by Tein AI POST /v1/generate)
  router.post('/generate', authGuard, async (req, res) => {
    let deductedCost = 0;
    const userId = req.utilityUser?.id || req.user?.id || null;
    if (!userId && typeof requireAuth === 'function') {
      return res.status(401).json({ error: 'Authentication required' });
    }

    try {
      const {
        prompt = '',
        mode,
        first_frame_image,
        last_frame_image,
        images,
        videos,
        audios,
        image_urls,
        video_urls,
        audio_urls,
        reference_image_urls,
        reference_video_urls,
        reference_audio_urls,
        duration = 5,
        resolution = '720p',
        inputVideoDuration = 0,
        refVideoDuration = 0,
        aspect_ratio,
        aspectRatio = '16:9',
        generate_audio,
        generateAudio = true,
        callback_url,
        projectId = 'default',
      } = req.body || {};

      const teinApiKey =
        req.headers['x-tein-key'] ||
        process.env.TEIN_API_KEY ||
        '';

      if (!String(teinApiKey).trim() && !isTopviewMagi2Configured()) {
        return res.status(503).json({
          error: 'Magic 2 credentials (TEIN_API_KEY or TOPVIEW_API_PLATFORM_KEY) are not configured on the server yet.',
        });
      }

      // Resolve resolution (720p or 1080p; defaults to 720p matching Tein AI) and clamp duration & limits
      const resolvedResolution = ALLOWED_RESOLUTIONS.has(String(resolution).toLowerCase())
        ? String(resolution).toLowerCase()
        : '720p';
      const maxDuration = resolvedResolution === '720p' ? 15 : 30;
      const maxImages = resolvedResolution === '720p' ? 9 : 10;
      const maxVideos = resolvedResolution === '720p' ? 3 : 5;
      const maxAudios = resolvedResolution === '720p' ? 3 : 5;

      const parsedDuration = Math.max(4, Math.min(maxDuration, Math.round(Number(duration) || 5)));
      const resolvedAspect = ALLOWED_ASPECT_RATIOS.has(aspect_ratio || aspectRatio)
        ? (aspect_ratio || aspectRatio)
        : '16:9';
      const resolvedAudio = typeof generate_audio === 'boolean' ? generate_audio : Boolean(generateAudio);

      const stageDeps = { resolveToPublicUrl, uploadImageToSupabase, storageService, userId };

      // Stage reference media to public HTTPS URLs
      const rawImages = images || image_urls || reference_image_urls || [];
      const rawVideos = videos || video_urls || reference_video_urls || [];
      const rawAudios = audios || audio_urls || reference_audio_urls || [];

      const stagedImages = await stageMediaUrlList(rawImages, maxImages, 'image', stageDeps);
      const stagedVideos = await stageMediaUrlList(rawVideos, maxVideos, 'video', stageDeps);
      const stagedAudios = await stageMediaUrlList(rawAudios, maxAudios, 'audio', stageDeps);
      const stagedFirstFrame = first_frame_image
        ? (await stageMediaUrlList([first_frame_image], 1, 'image', stageDeps))[0]
        : null;
      const stagedLastFrame = last_frame_image
        ? (await stageMediaUrlList([last_frame_image], 1, 'image', stageDeps))[0]
        : null;

      // Determine mode: explicit if valid, otherwise auto-detect from inputs
      let resolvedMode = ALLOWED_MODES.has(mode) ? mode : null;
      if (!resolvedMode) {
        if (stagedFirstFrame && stagedImages.length === 0 && stagedVideos.length === 0 && stagedAudios.length === 0) {
          resolvedMode = 'image_to_video';
        } else if (stagedImages.length > 0 || stagedVideos.length > 0 || stagedAudios.length > 0) {
          resolvedMode = 'multi_reference';
        } else {
          resolvedMode = 'text_to_video';
        }
      }

      // Validate Tein AI per-mode constraints
      if (resolvedMode === 'image_to_video' && !stagedFirstFrame) {
        return res.status(400).json({
          error: 'Magic 2 image_to_video mode requires a first_frame_image.',
        });
      }
      if (resolvedMode === 'multi_reference') {
        if (stagedImages.length === 0 && stagedVideos.length === 0 && stagedAudios.length === 0) {
          return res.status(400).json({
            error: 'Magic 2 multi_reference mode requires at least one reference image or video.',
          });
        }
        if (stagedAudios.length > 0 && stagedImages.length === 0 && stagedVideos.length === 0) {
          return res.status(400).json({
            error: 'Magic 2 reference audio must be paired with at least one reference image or video.',
          });
        }
      }

      const trimmedPrompt = String(prompt || '').trim().slice(0, 15000);
      if (resolvedMode === 'text_to_video' && !trimmedPrompt) {
        return res.status(400).json({
          error: 'Magic 2 requires a prompt describing the scene.',
        });
      }
      const effectivePrompt =
        trimmedPrompt ||
        'Cinematic video faithfully guided by the attached reference media with natural motion and synchronized sound.';

      // Build strict Tein AI POST /v1/generate payload for model "magi-2"
      const payload = {
        model: 'magi-2',
        mode: resolvedMode,
        prompt: effectivePrompt,
        duration: parsedDuration,
        resolution: resolvedResolution,
        generate_audio: resolvedAudio,
      };

      if (resolvedMode === 'text_to_video' || resolvedMode === 'multi_reference') {
        payload.aspect_ratio = resolvedAspect;
      }

      if (resolvedMode === 'image_to_video') {
        payload.first_frame_image = stagedFirstFrame;
        if (stagedLastFrame) payload.last_frame_image = stagedLastFrame;
      } else if (resolvedMode === 'multi_reference') {
        if (stagedImages.length > 0) payload.images = stagedImages;
        if (stagedVideos.length > 0) payload.videos = stagedVideos;
        if (stagedAudios.length > 0) payload.audios = stagedAudios;
      }

      if (isPublicHttpsUrl(callback_url)) {
        payload.callback_url = callback_url.trim();
      }

      const hasRefVideo = resolvedMode === 'multi_reference' && stagedVideos.length > 0;
      const effectiveRefVideoDuration = Number(inputVideoDuration) || Number(refVideoDuration) || (hasRefVideo ? stagedVideos.length * 5 : 0);
      const creditCost = calculateMagi2ShortsCost({
        duration: parsedDuration,
        resolution: resolvedResolution,
        hasRefVideo,
        refVideoDuration: effectiveRefVideoDuration,
      });
      const creditReasonCharged = String(req.body?.creditReason || 'studio_magi2_generation').trim() || 'studio_magi2_generation';
      const chargeFn = typeof claimOrCreateSpend === 'function' ? claimOrCreateSpend : consumeCredits;
      if (userId && typeof chargeFn === 'function') {
        const spendRes = await chargeFn(userId, creditCost, creditReasonCharged, {
          engine: 'magi-2',
          provider: 'tein',
          mode: resolvedMode,
          duration: parsedDuration,
          resolution: resolvedResolution,
          aspect_ratio: resolvedAspect,
          images: stagedImages.length,
          videos: stagedVideos.length,
          audios: stagedAudios.length,
        });
        if (spendRes && spendRes.success === false) {
          return res.status(402).json({
            error: spendRes.error || `Insufficient Shorts. Need ${creditCost} Shorts for ${parsedDuration}s Magic 2 ${resolvedResolution} video.`,
            requiredCredits: creditCost,
          });
        }
        deductedCost = creditCost;
      }

      const jobId = `magi2_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const queued = await magi2Queue.enqueue({
        jobId,
        userId,
        projectId,
        payload,
        aspectRatio: resolvedAspect,
        creditCost: deductedCost,
        teinApiKey: String(teinApiKey).trim(),
      });

      return res.json({
        success: true,
        jobId: queued.jobId,
        requestId: queued.jobId,
        taskId: queued.jobId,
        status: queued.status,
        queuePosition: queued.queuePosition,
        queueMode: queued.queueMode,
        engine: 'magi-2',
        provider: queued.provider,
        mode: resolvedMode,
        resolution: resolvedResolution,
        creditCost: deductedCost,
      });
    } catch (err) {
      if (deductedCost > 0 && userId && typeof refundCredits === 'function') {
        try {
          await refundCredits(userId, deductedCost, 'magi2_submit_error');
        } catch (_) {}
      }
      console.error('[MAGIC2] Generate error:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to queue Magic 2 generation.' });
    }
  });

  // Poll Magic 2 job status (owner-scoped)
  router.get('/status/:jobId', authGuard, async (req, res) => {
    try {
      const { jobId } = req.params;
      const teinApiKey = req.headers['x-tein-key'] || process.env.TEIN_API_KEY || '';
      const job = await magi2Queue.getJob(jobId, teinApiKey);
      if (!job || (req.utilityUser?.id && job.userId && job.userId !== req.utilityUser.id)) {
        return res.status(404).json({ error: 'Magic 2 job not found or expired.' });
      }
      return res.json({
        success: true,
        jobId: job.jobId,
        requestId: job.requestId || job.jobId,
        status: job.status,
        queuePosition: job.queuePosition || 0,
        queueMode: job.queueMode,
        videoUrl: job.videoUrl || null,
        url: job.videoUrl || null,
        savedOnServer: Boolean(job.savedOnServer),
        error: job.error || null,
        engine: 'Magic 2',
        provider: job.provider,
      });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to check Magic 2 status.' });
    }
  });

  // Cancel Magic 2 job (owner-scoped)
  router.post('/cancel/:jobId', authGuard, async (req, res) => {
    try {
      const job = await magi2Queue.getJob(req.params.jobId);
      if (!job || (req.utilityUser?.id && job.userId && job.userId !== req.utilityUser.id)) {
        return res.status(404).json({ error: 'Magic 2 job not found.' });
      }
      const result = await magi2Queue.cancelJob(req.params.jobId);
      if (!result.found) return res.status(404).json({ error: 'Magic 2 job not found.' });
      return res.json({ success: true, status: result.status });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to cancel Magic 2 job.' });
    }
  });

  return router;
}
