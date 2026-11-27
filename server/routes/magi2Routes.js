// server/routes/magi2Routes.js
// Express routes for KIE MAGI-2 (magi-2/reference-to-video via api.kie.ai)
// Backed by magi2Queue (BullMQ + Redis, concurrency: 1) with automatic R2 URL staging & Shorts credit accounting.

import express from 'express';
import crypto from 'crypto';
import { magi2Queue } from '../queues/magi2Queue.js';
import { createUtilityAuth } from '../utils/utilityAuth.js';

const ALLOWED_ASPECT_RATIOS = new Set(['21:9', '16:9', '4:3', '1:1', '3:4', '9:16']);
const MAGI2_SHORTS_PER_SEC = 10; // $0.08/sec wholesale @ ₹96/USD + margin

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

    // Convert base64 / data URI / relative path into a public HTTPS URL for Higgsfield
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
            staged = await uploadImageToSupabase(buffer, userId || 'anon', mimeType, undefined, 'reference', '1:1', 'MAGI-2 Ref');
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
      throw new Error(`MAGI-2 requires public HTTPS URLs for ${kind} references. Failed to stage one ${kind} input.`);
    }
  }

  return out;
}

export default function createMagi2Router(deps = {}) {
  const router = express.Router();
  const {
    requireAuth,
    consumeCredits,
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
      res.status(500).json({ error: err?.message || 'Failed to read MAGI-2 queue health' });
    }
  });

  // Submit MAGI-2 Reference-to-Video job into BullMQ/Redis FIFO queue (concurrency: 1)
  router.post('/generate', authGuard, async (req, res) => {
    let deductedCost = 0;
    const userId = req.utilityUser?.id || req.user?.id || null;
    if (!userId && typeof requireAuth === 'function') {
      return res.status(401).json({ error: 'Authentication required' });
    }

    try {
      const {
        prompt = '',
        image_urls,
        video_urls,
        audio_urls,
        reference_image_urls,
        reference_video_urls,
        reference_audio_urls,
        duration = 5,
        aspect_ratio,
        aspectRatio = '16:9',
        generate_audio,
        generateAudio = true,
        seed,
        projectId = 'default',
      } = req.body || {};

      const kieApiKey =
        req.headers['x-kie-key'] ||
        process.env.KIE_API_KEY ||
        '';

      if (!String(kieApiKey).trim()) {
        return res.status(503).json({
          error: 'MAGI-2 KIE credentials (KIE_API_KEY) are not configured on the server yet.',
        });
      }

      // Clamp duration strictly to MAGI-2 schema (4..30 integer)
      const parsedDuration = Math.max(4, Math.min(30, Math.round(Number(duration) || 5)));
      const resolvedAspect = ALLOWED_ASPECT_RATIOS.has(aspect_ratio || aspectRatio)
        ? (aspect_ratio || aspectRatio)
        : '16:9';
      const resolvedAudio = typeof generate_audio === 'boolean' ? generate_audio : Boolean(generateAudio);

      // Stage all reference media to public HTTPS URLs
      const stagedImages = await stageMediaUrlList(
        image_urls || reference_image_urls || [],
        10,
        'image',
        { resolveToPublicUrl, uploadImageToSupabase, storageService, userId }
      );
      const stagedVideos = await stageMediaUrlList(
        video_urls || reference_video_urls || [],
        5,
        'video',
        { resolveToPublicUrl, uploadImageToSupabase, storageService, userId }
      );
      const stagedAudios = await stageMediaUrlList(
        audio_urls || reference_audio_urls || [],
        5,
        'audio',
        { resolveToPublicUrl, uploadImageToSupabase, storageService, userId }
      );

      // Enforce MAGI-2 schema conditional rule: at least 1 image, video, or audio reference required
      if (stagedImages.length === 0 && stagedVideos.length === 0 && stagedAudios.length === 0) {
        return res.status(400).json({
          error: 'MAGI-2 Reference-to-Video requires at least one reference image, video, or audio clip.',
        });
      }

      const trimmedPrompt = String(prompt || '').trim().slice(0, 15000);
      // KIE magi-2/reference-to-video requires non-empty prompt (minLength: 1)
      const effectivePrompt = trimmedPrompt || 'Cinematic 1080p video faithfully guided by the attached reference media with natural motion and synchronized sound.';

      // Build strict KIE MAGI-2 Reference-to-Video input payload
      const payload = {
        prompt: effectivePrompt,
        duration: parsedDuration,
        resolution: '1080p',
        aspect_ratio: resolvedAspect,
        generate_audio: resolvedAudio,
      };
      if (stagedImages.length > 0) payload.reference_image_urls = stagedImages;
      if (stagedVideos.length > 0) payload.reference_video_urls = stagedVideos;
      if (stagedAudios.length > 0) payload.reference_audio_urls = stagedAudios;
      if (seed !== undefined && seed !== null && String(seed).trim() !== '') {
        const parsedSeed = Math.floor(Number(seed));
        if (Number.isFinite(parsedSeed) && parsedSeed >= 0 && parsedSeed <= 4294967295) {
          payload.seed = parsedSeed;
        }
      }

      const creditCost = parsedDuration * MAGI2_SHORTS_PER_SEC;
      if (userId && typeof consumeCredits === 'function') {
        const spendRes = await consumeCredits(userId, creditCost, 'studio_magi2_generation', {
          engine: 'magi-2',
          duration: parsedDuration,
          aspect_ratio: resolvedAspect,
          images: stagedImages.length,
          videos: stagedVideos.length,
          audios: stagedAudios.length,
        });
        if (spendRes && spendRes.success === false) {
          return res.status(402).json({
            error: spendRes.error || `Insufficient Shorts. Need ${creditCost} Shorts for ${parsedDuration}s MAGI-2 1080p video.`,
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
        creditCost: deductedCost,
        kieApiKey: String(kieApiKey).trim(),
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
        creditCost: deductedCost,
      });
    } catch (err) {
      if (deductedCost > 0 && userId && typeof refundCredits === 'function') {
        try {
          await refundCredits(userId, deductedCost, 'magi2_submit_error');
        } catch (_) {}
      }
      console.error('[MAGI2] Generate error:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to queue MAGI-2 generation.' });
    }
  });

  // Poll MAGI-2 job status (owner-scoped)
  router.get('/status/:jobId', authGuard, async (req, res) => {
    try {
      const { jobId } = req.params;
      const job = await magi2Queue.getJob(jobId);
      if (!job || (req.utilityUser?.id && job.userId && job.userId !== req.utilityUser.id)) {
        return res.status(404).json({ error: 'MAGI-2 job not found or expired.' });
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
        engine: 'MAGI-2',
      });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to check MAGI-2 status.' });
    }
  });

  // Cancel MAGI-2 job (owner-scoped)
  router.post('/cancel/:jobId', authGuard, async (req, res) => {
    try {
      const job = await magi2Queue.getJob(req.params.jobId);
      if (!job || (req.utilityUser?.id && job.userId && job.userId !== req.utilityUser.id)) {
        return res.status(404).json({ error: 'MAGI-2 job not found.' });
      }
      const result = await magi2Queue.cancelJob(req.params.jobId);
      if (!result.found) return res.status(404).json({ error: 'MAGI-2 job not found.' });
      return res.json({ success: true, status: result.status });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to cancel MAGI-2 job.' });
    }
  });

  return router;
}

