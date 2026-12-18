function hasMotionProvider(engine) {
  return Boolean(process.env.TEIN_API_KEY?.trim() || (engine === 'happywan_standard' && (
    process.env.TOPVIEW_API_PLATFORM_KEY?.trim() || process.env.TOPVIEW_API_KEY?.trim() || process.env.PLATFORM_API_KEY?.trim()
  )));
}

import { isMotionApi, usesFullMotionClip } from '../config/motionTransferModels.js';
/**
 * ZeroLens Motion Transfer Studio — Express Router (/api/motion-transfer/*)
 */

import express from 'express';
import dns from 'node:dns/promises';
import fs from 'fs';
import os from 'os';
import path from 'path';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { createUtilityAuth } from '../utils/utilityAuth.js';
import { createProxyByteLimit, fetchAllowedProxyResource, fetchAllowedProxyResponse, isPrivateIp } from '../utils/safeProxy.js';
import { createVivixVideoService, vivixCdnUrl } from '../services/vivixVideoService.js';
import { assertFeatureTierAccess } from '../lib/planTiers.js';
import {
  MOTION_TRANSFER_MODES,
  MOTION_TRANSFER_LIMITS,
  MOTION_TRANSFER_PREP_FEE,
  MOTION_TRANSFER_ENGINES,
  getMotionTransferModelMap,
  getMotionTransferMaxDuration,
  getMotionTransferMinDuration,
  getMotionTransferOutputDuration,
  estimateMotionTransferShorts,
} from '../config/motionTransferModels.js';
import { createMotionTransferWorker, probeVideoFile, scanMotionFrames } from '../services/motionTransferWorker.js';
import { detectVideoShots, computeFileSha256 } from '../services/motionShotDecompiler.js';

const UPLOAD_STAGE_DIR = path.join(os.tmpdir(), 'zerolens-motion-transfer', '_incoming');
fs.mkdirSync(UPLOAD_STAGE_DIR, { recursive: true });

// Disk-backed multer storage: streams up to 100 MB video straight to disk with ZERO Node heap spike
const uploadFields = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(UPLOAD_STAGE_DIR, { recursive: true });
      cb(null, UPLOAD_STAGE_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '') || '.bin';
      cb(null, `up_${Date.now()}_${randomUUID().slice(0, 8)}${ext}`);
    },
  }),
  limits: {
    fileSize: MOTION_TRANSFER_LIMITS.MAX_VIDEO_BYTES,
    files: 16,
  },
}).fields([
  { name: 'source_video', maxCount: 1 },
  { name: 'character_images', maxCount: MOTION_TRANSFER_LIMITS.MAX_CHARACTER_IMAGES },
  { name: 'character_2_images', maxCount: 4 },
  { name: 'location_images', maxCount: MOTION_TRANSFER_LIMITS.MAX_LOCATION_IMAGES },
  { name: 'object_images', maxCount: 4 },
]);

const uploadSingleScanVideo = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(UPLOAD_STAGE_DIR, { recursive: true });
      cb(null, UPLOAD_STAGE_DIR);
    },
    filename: (_req, file, cb) => {
      const safeExt = path.extname(file.originalname || '.mp4').replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10) || '.mp4';
      cb(null, `scan_${Date.now()}_${randomUUID().slice(0, 8)}${safeExt}`);
    },
  }),
  limits: { fileSize: MOTION_TRANSFER_LIMITS.MAX_VIDEO_BYTES, files: 1 },
}).single('source_video');

function cleanupUploadedDiskFiles(filesObj) {
  if (!filesObj || typeof filesObj !== 'object') return;
  for (const list of Object.values(filesObj)) {
    if (!Array.isArray(list)) continue;
    for (const f of list) {
      if (f?.path && fs.existsSync(f.path)) {
        try { fs.unlinkSync(f.path); } catch (_) {}
      }
    }
  }
}

export default function createMotionTransferRouter(deps = {}) {
  const router = express.Router();
  const authenticate = createUtilityAuth(deps.requireAuth);

  /**
   * Multipart-safe auth wrapper: if auth fails while a large video body is still
   * streaming through Vite's HTTP proxy, drain the incoming stream first so the
   * browser receives a clean 401/503 JSON error instead of ERR_CONNECTION_RESET.
   */
  const authenticateMultipart = async (req, res, next) => {
    // Pause incoming multipart stream while awaiting async auth so busboy/multer
    // never misses early chunks on fast or proxy-buffered mobile uploads.
    try { req.pause?.(); } catch (_) {}
    const drainAndRespond = (status, payload) => {
      try {
        if (!req.readableEnded) {
          req.resume();
          req.once('end', () => {
            if (!res.headersSent) res.status(status).json(payload);
          });
          setTimeout(() => {
            if (!res.headersSent) res.status(status).json(payload);
          }, 1500).unref?.();
          return;
        }
      } catch (_) {}
      if (!res.headersSent) res.status(status).json(payload);
    };

    try {
      const user = await deps.requireAuth(req);
      if (!user?.id) {
        return drainAndRespond(401, { ok: false, error: 'Sign in required to run Motion Transfer.' });
      }
      req.utilityUser = user;
      return next();
    } catch (error) {
      const status = error?.status === 503 ? 503 : 401;
      return drainAndRespond(status, {
        ok: false,
        error: status === 503 ? 'Authentication service unavailable.' : 'Sign in required to run Motion Transfer.',
      });
    }
  };

  const getReqUser = (req) => req.utilityUser || req.appUser || req.user || null;
  const worker = deps.worker || createMotionTransferWorker(deps);
  const { consumeCredits, refundCredits } = deps;

  router.post('/quote', authenticateMultipart, (req, res, next) => {
    uploadFields(req, res, (err) => {
      if (err) return res.status(400).json({ ok: false, error: err.message || 'Invalid video upload.' });
      req.file = req.files?.source_video?.[0] || null;
      next();
    });
  }, async (req, res) => {
    const file = req.file;
    let downloadedPath = '';
    try {
      if (!file?.path && !req.body.source_video_url) return res.status(400).json({ ok: false, error: 'Source video is required for a quote.' });
      const engine = String(req.body.engine || 'happywan_standard');
      const spec = MOTION_TRANSFER_ENGINES[engine];
      if (!spec) return res.status(400).json({ ok: false, error: 'Unknown Motion Transfer engine.' });
      let probePath = file?.path;
      if (!probePath) {
        downloadedPath = path.join(UPLOAD_STAGE_DIR, `quote_${Date.now()}_${randomUUID().slice(0, 8)}.mp4`);
        const response = await fetchAllowedProxyResponse(req.body.source_video_url, {
          maxBytes: MOTION_TRANSFER_LIMITS.MAX_VIDEO_BYTES,
          timeoutMs: 120000,
        });
        const contentType = (response.headers.get('content-type') || '').split(';')[0].trim();
        if (!response.body || (contentType && !contentType.startsWith('video/') && contentType !== 'application/octet-stream')) {
          response.body?.destroy();
          return res.status(400).json({ ok: false, error: 'Source URL did not return a video.' });
        }
        await pipeline(response.body, createProxyByteLimit(MOTION_TRANSFER_LIMITS.MAX_VIDEO_BYTES), fs.createWriteStream(downloadedPath));
        probePath = downloadedPath;
      }
      const meta = await probeVideoFile(probePath);
      const resolution = spec.supportedResolutions.includes(req.body.resolution) ? req.body.resolution : spec.defaultResolution;
      const outputDuration = getMotionTransferOutputDuration(engine, meta.duration);
      const quote = { credits: estimateMotionTransferShorts({ engine, durationSec: outputDuration, resolution, motionSeconds: meta.duration }) };
      return res.json({ ok: true, credits: quote.credits, driverSeconds: meta.duration, outputSeconds: outputDuration, resolution });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err?.message || 'Could not calculate Motion Transfer quote.' });
    } finally {
      try { if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path); } catch (_) {}
      try { if (downloadedPath && fs.existsSync(downloadedPath)) fs.unlinkSync(downloadedPath); } catch (_) {}
    }
  });

  /**
   * POST /api/motion-transfer/scan-video
   * Fast pre-scan (~3-5s) to auto-detect Character 1, Character 2 (max 2), Location & Motion.
   */
  router.post('/scan-video', authenticateMultipart, (req, res, next) => {
    uploadSingleScanVideo(req, res, (err) => {
      if (err) {
        console.warn('[MOTION-TRANSFER] /scan-video upload error:', err.code || err.name || 'MulterError', err.message);
        return res.status(400).json({ ok: false, error: err.message || 'Invalid video upload.' });
      }
      next();
    });
  }, async (req, res) => {
    const file = req.file;
    if (!file?.path) {
      return res.status(400).json({ ok: false, error: 'Source video is required for scanning.' });
    }
    const reqUser = getReqUser(req);
    const tierAccess = await assertFeatureTierAccess({
      supabaseClient: deps.supabaseAdmin || deps.supabase,
      userId: reqUser?.id,
      userEmail: reqUser?.email,
      featureKey: 'motion_transfer',
    });
    if (!tierAccess.allowed) {
      try { if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path); } catch (_) {}
      return res.status(tierAccess.status || 403).json({ ok: false, error: tierAccess.error, requiredPlan: tierAccess.requiredPlan });
    }
    const previewPath = file.path + '.vision.mp4';
    try {
      const meta = await probeVideoFile(file.path);
      if (meta.duration >= MOTION_TRANSFER_LIMITS.MAX_DURATION_SEC + 0.9) {
        return res.status(400).json({ ok: false, error: 'Choose a video up to 45 seconds long.' });
      }
      const frameScan = await scanMotionFrames(file.path, previewPath, meta.hasAudio);
      const videoBuffer = await fs.promises.readFile(previewPath);
      const { createMotionTransferAdapter } = await import('../services/motionTransferAdapter.js');
      const adapter = createMotionTransferAdapter(deps);
      const scan = await adapter.quickScanSourceVideo({
        videoBuffer,
        mimeType: 'video/mp4',
      });
      return res.json({ ok: true, scan: { ...scan, frameCount: frameScan.frameCount } });
    } catch (err) {
      console.warn('[MOTION-TRANSFER] /scan-video skipped (non-fatal):', err?.message || err);
      return res.json({ ok: true, scan: { skipped: true } });
    } finally {
      await fs.promises.unlink(previewPath).catch(() => {});
      try { if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path); } catch (_) {}
    }
  });

  /**
   * GET /api/motion-transfer/config
   * Public studio config (limits, engines, modes, active model slot labels — zero secrets).
   */
  router.get('/config', (_req, res) => {
    const models = getMotionTransferModelMap();
    res.json({
      ok: true,
      modes: MOTION_TRANSFER_MODES,
      limits: MOTION_TRANSFER_LIMITS,
      engines: Object.values(MOTION_TRANSFER_ENGINES).filter((e) => !e.retired).map((e) => ({
        id: e.id,
        label: e.label,
        minDurationSec: getMotionTransferMinDuration(e.id),
        maxDurationSec: e.maxDurationSec,
        maxReferenceImages: e.maxReferenceImages,
        supportedResolutions: e.supportedResolutions,
        defaultResolution: e.defaultResolution,
        shortsPerSecond: e.shortsPerSecond,
      })),
      activeModels: {
        videoVision: models.videoVision,
        subjectInspector: models.subjectInspector,
        characterSheetGen: models.characterSheetGen,
        environmentPlateEd: models.environmentPlateEd,
        promptCompiler: models.promptCompiler,
        renderPro: models.renderPro,
        renderOmni: models.renderOmni,
        renderMagi2: models.renderMagi2,
        renderFilm: models.renderFilm,
        depthEnabled: Boolean(models.depthWorkerUrl),
      },
    });
  });

  /**
   * GET /api/motion-transfer/jobs
   * Lists the authenticated user's recent Motion Transfer jobs.
   */
  router.get('/jobs', authenticate, async (req, res) => {
    try {
      const userId = getReqUser(req)?.id || 'local_user';
      const jobs = await worker.listUserJobs(userId, 20);
      res.json({ ok: true, jobs });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Per-user server-side cooldown + in-flight lock to prevent accidental double/triple costly submissions
  const MOTION_SUBMIT_COOLDOWN_MS = 35_000;
  const recentMotionSubmitByUser = new Map();
  const inFlightMotionSubmitUsers = new Set();

  /**
   * POST /api/motion-transfer/jobs
   * Creates and starts a new 4-30s Motion Transfer / Object Swap / Location Swap job.
   */
  router.post('/jobs', authenticateMultipart, (req, res, next) => {
    uploadFields(req, res, (err) => {
      if (err) {
        return res.status(400).json({ ok: false, error: err.message || 'Invalid file upload.' });
      }
      next();
    });
  }, async (req, res) => {
    const reqUser = getReqUser(req);
    const userId = reqUser?.id || 'local_user';
    const userEmail = reqUser?.email || null;

    const lastSubmitAt = recentMotionSubmitByUser.get(userId) || 0;
    const elapsedSinceLast = Date.now() - lastSubmitAt;
    if (inFlightMotionSubmitUsers.has(userId) || elapsedSinceLast < MOTION_SUBMIT_COOLDOWN_MS) {
      cleanupUploadedDiskFiles(req.files);
      const waitSec = inFlightMotionSubmitUsers.has(userId)
        ? Math.ceil(MOTION_SUBMIT_COOLDOWN_MS / 1000)
        : Math.max(1, Math.ceil((MOTION_SUBMIT_COOLDOWN_MS - elapsedSinceLast) / 1000));
      return res.status(429).json({
        ok: false,
        error: `A Motion Control render was just started. Please wait ${waitSec}s before starting another.`,
      });
    }
    inFlightMotionSubmitUsers.add(userId);
    res.once('finish', () => inFlightMotionSubmitUsers.delete(userId));
    res.once('close', () => inFlightMotionSubmitUsers.delete(userId));

    const tierAccess = await assertFeatureTierAccess({
      supabaseClient: deps.supabaseAdmin || deps.supabase,
      userId,
      userEmail,
      featureKey: 'motion_transfer',
    });
    if (!tierAccess.allowed) {
      cleanupUploadedDiskFiles(req.files);
      return res.status(tierAccess.status || 403).json({
        ok: false,
        error: tierAccess.error,
        requiredPlan: tierAccess.requiredPlan,
      });
    }

    const sourceFiles = req.files?.source_video || [];
    const sourceVideoUrl = String(req.body.source_video_url || '').trim();
    const characterFiles = req.files?.character_images || [];
    const character2Files = req.files?.character_2_images || [];
    const locationFiles = req.files?.location_images || [];
    const objectFiles = req.files?.object_images || [];

    const toUrlList = (val) => (Array.isArray(val) ? val : val ? [val] : []).map((u) => String(u || '').trim()).filter(Boolean);
    const charUrls = toUrlList(req.body.character_image_urls);
    const char2Urls = toUrlList(req.body.character_2_image_urls);
    const locUrls = toUrlList(req.body.location_image_urls);
    const objUrls = toUrlList(req.body.object_image_urls);

    if (!sourceFiles.length && !sourceVideoUrl.startsWith('https://')) {
      cleanupUploadedDiskFiles(req.files);
      return res.status(400).json({ ok: false, error: 'Source video (.mp4 or .mov) is required.' });
    }
    const primarySubjectCount = characterFiles.length + charUrls.length + objectFiles.length + objUrls.length;
    const locationCount = locationFiles.length + locUrls.length;
    const hasPromptText = Boolean(String(req.body.creative_brief || '').trim()) || Boolean(String(req.body.location_brief || '').trim());
    if (primarySubjectCount === 0 && locationCount === 0 && !hasPromptText) {
      cleanupUploadedDiskFiles(req.files);
      return res.status(400).json({
        ok: false,
        error: 'Upload a Character, Location, or Object photo — or write a prompt describing what you want.',
      });
    }

    const hasCharacterInput = characterFiles.length > 0 || charUrls.length > 0;
    const hasObjectInput = objectFiles.length > 0 || objUrls.length > 0;
    const hasLocationSwapInput = locationCount > 0 || Boolean(String(req.body.location_brief || '').trim());

    // Auto-select pipeline mode from attached slots (zero manual mode selector needed)
    const mode = !hasCharacterInput && hasObjectInput
      ? 'object_swap'
      : hasLocationSwapInput
      ? 'location_swap'
      : (MOTION_TRANSFER_MODES.includes(req.body.mode) ? req.body.mode : 'motion_transfer');

    const defaultEngine = 'happywan_standard';
    const engine = MOTION_TRANSFER_ENGINES[req.body.engine] ? req.body.engine : defaultEngine;
    const engineSpec = MOTION_TRANSFER_ENGINES[engine];
    if (engineSpec.retired) {
      cleanupUploadedDiskFiles(req.files);
      return res.status(400).json({ ok: false, error: `${engineSpec.label} is no longer available in Remix. Choose Muse or another model.` });
    }
    const isMuse = engine === 'muse_2';
    const hasMuseKey = Boolean(
      process.env.META_MUSE_VIDEO_API_KEY?.trim() ||
      process.env.MUSE_API_KEY?.trim() ||
      process.env.MODEL_API_KEY?.trim() ||
      process.env.META_API_KEY?.trim()
    );
    if (isMuse && !hasMuseKey) {
      cleanupUploadedDiskFiles(req.files);
      return res.status(503).json({ ok: false, error: 'Muse is unavailable because Meta Muse API key is not configured.' });
    }
    const isFilm = engine === 'vivix_film';
    if (isMotionApi(engine) && !hasMotionProvider(engine)) {
      cleanupUploadedDiskFiles(req.files);
      return res.status(503).json({ ok: false, error: 'This model is currently unavailable. Please try again later.' });
    }
    if (isFilm && !process.env.VIVIX_API_KEY?.trim()) {
      cleanupUploadedDiskFiles(req.files);
      return res.status(503).json({ ok: false, error: 'MAYA is unavailable because Vivix is not configured.' });
    }
    const aspectRatio = String(req.body.aspect_ratio || 'auto').trim();
    const resolution = engineSpec.supportedResolutions.includes(req.body.resolution)
      ? req.body.resolution
      : engineSpec.defaultResolution;
    const rawCreativeBrief = String(req.body.creative_brief || '').trim().slice(0, 1000);
    const char1Desc = String(req.body.character_1_desc || '').trim().slice(0, 200);
    const char2Desc = String(req.body.character_2_desc || '').trim().slice(0, 200);
    const detectedCharCount = Math.max(1, Math.min(2, Number(req.body.detected_character_count) || 1));

    // Build automatic universal swap instructions from whichever slots were filled
    const autoDirectives = [];
    if (hasCharacterInput) {
      if (detectedCharCount >= 2 && character2Files.length > 0) {
        autoDirectives.push(
          `TWO-CHARACTER MOTION TRANSFER: Replace Character 1 (${char1Desc || 'primary performer'}) with Character 1 reference photo(s) (exact face + costume), AND replace Character 2 (${char2Desc || 'second performer'}) with Character 2 reference photo(s) (exact face + costume). Transfer ONLY the body motion, choreography, and timing from the source video.`
        );
      } else if (detectedCharCount >= 2) {
        autoDirectives.push(
          `SINGLE-TARGET MOTION TRANSFER (2 PEOPLE IN VIDEO): Replace ONLY Character 1 (${char1Desc || 'primary performer'}) with the attached reference photo(s) (exact face + costume), transferring their exact motion. Keep Character 2 (${char2Desc || 'second performer'}) unchanged from the original video.`
        );
      } else {
        autoDirectives.push(
          `UNIVERSAL MOTION TRANSFER: Replace the performer (${char1Desc || 'main subject'}) completely with the attached reference photo's exact face, hair, and costume/outfit. Transfer ONLY the body motion, dance/action timing, and camera movement from the source video.`
        );
      }
    }
    if (hasLocationSwapInput) {
      autoDirectives.push('LOCATION SWAP: Replace the background environment with the attached/described target location while matching camera perspective, lighting, and ground shadows.');
    }
    if (hasObjectInput) {
      autoDirectives.push('OBJECT SWAP: Replace the held/featured object in the scene with the exact attached Object reference photo(s), preserving shape, branding, and hand grip.');
    }
    const userIntentPrefix = rawCreativeBrief ? `USER PROMPT (HIGHEST PRIORITY): ${rawCreativeBrief}` : '';
    const creativeBrief = [userIntentPrefix, ...autoDirectives].filter(Boolean).join(' | ').slice(0, 1800);
    const locationBrief = String(req.body.location_brief || '').trim().slice(0, 600);
    const isCharacterSheet = String(req.body.is_character_sheet || '').toLowerCase() === 'true';

    const sourceFile = sourceFiles[0];
    if (sourceFile && sourceFile.size > MOTION_TRANSFER_LIMITS.MAX_VIDEO_BYTES) {
      cleanupUploadedDiskFiles(req.files);
      return res.status(400).json({ ok: false, error: 'Source video exceeds 100 MB limit.' });
    }
    for (const img of [...characterFiles, ...character2Files, ...locationFiles, ...objectFiles]) {
      if (img.size > MOTION_TRANSFER_LIMITS.MAX_IMAGE_BYTES) {
        cleanupUploadedDiskFiles(req.files);
        return res.status(400).json({ ok: false, error: `Image "${img.originalname}" exceeds 10 MB limit.` });
      }
    }

    const jobId = `mt_${randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const jobDir = worker.getJobDir(jobId);
    const ext = path.extname(sourceFile?.originalname || '.mp4') || '.mp4';
    const sourcePath = path.join(jobDir, `source${ext}`);

    let chargedShorts = 0;

    try {
      if (sourceFile) {
        fs.renameSync(sourceFile.path, sourcePath);
      } else {
        const maxBytes = MOTION_TRANSFER_LIMITS.MAX_VIDEO_BYTES;
        const response = await fetchAllowedProxyResponse(sourceVideoUrl, { maxBytes, timeoutMs: 120000 });
        const contentType = (response.headers.get('content-type') || '').split(';')[0].trim();
        if (!response.body || (contentType && !contentType.startsWith('video/') && contentType !== 'application/octet-stream')) {
          response.body?.destroy();
          throw new Error('This template did not return a video. Choose another template or upload your own video.');
        }
        await pipeline(response.body, createProxyByteLimit(maxBytes), fs.createWriteStream(sourcePath));
      }
      const [meta, sourceSha256] = await Promise.all([
        probeVideoFile(sourcePath),
        computeFileSha256(sourcePath),
      ]);

      if (meta.duration < MOTION_TRANSFER_LIMITS.MIN_DURATION_SEC - 0.1 || meta.duration >= MOTION_TRANSFER_LIMITS.MAX_DURATION_SEC + 0.9) {
        cleanupUploadedDiskFiles(req.files);
        worker.clearLocalJobFiles(jobId);
        return res.status(400).json({
          ok: false,
          error: `Source video must be ${MOTION_TRANSFER_LIMITS.MIN_DURATION_SEC}-${MOTION_TRANSFER_LIMITS.MAX_DURATION_SEC} seconds (got ${meta.duration.toFixed(1)}s).`,
        });
      }

      const minDuration = getMotionTransferMinDuration(engine);
      const maxDuration = getMotionTransferMaxDuration(engine);
      const outputDuration = usesFullMotionClip(engine)
        ? getMotionTransferOutputDuration(engine, meta.duration)
        : getMotionTransferOutputDuration(engine, Number(req.body.duration) || meta.duration);

      if (meta.duration < minDuration - 0.1 || meta.duration >= maxDuration + 0.9) {
        cleanupUploadedDiskFiles(req.files);
        worker.clearLocalJobFiles(jobId);
        return res.status(400).json({
          ok: false,
          error: `This model supports source clips from ${minDuration} to ${maxDuration} seconds.`,
        });
      }

      // Detect shot cuts BEFORE billing so multi-shot 4s provider minimums are metered accurately
      const detectedShots = usesFullMotionClip(engine)
        ? [{ start: 0, end: meta.duration, duration: meta.duration }]
        : await detectVideoShots(sourcePath, meta.duration);
      const billableDurationSec =
        !isFilm && !usesFullMotionClip(engine) && detectedShots.length > 1
          ? detectedShots.reduce((sum, s) => sum + Math.max(4, Math.ceil(s.duration)), 0)
          : outputDuration;

      const estimatedShorts = estimateMotionTransferShorts({
            engine,
            durationSec: billableDurationSec,
            resolution,
            motionSeconds: meta.duration,
          });

      recentMotionSubmitByUser.set(userId, Date.now());
      if (typeof consumeCredits === 'function') {
        await consumeCredits(userId, estimatedShorts, `motion_transfer_${mode}_${engine}`, { email: userEmail });
        chargedShorts = estimatedShorts;
      }

      // Hydrate small image buffers (<10MB each) from disk and immediately unlink temp image files
      const hydratePhotoFiles = (files) =>
        files.map((f) => {
          const buf = f.buffer || fs.readFileSync(f.path);
          if (f.path && fs.existsSync(f.path)) {
            try { fs.unlinkSync(f.path); } catch (_) {}
          }
          return { ...f, buffer: buf };
        });

      const hydrateUrlItems = async (urls, prefix) => {
        const out = [];
        for (let i = 0; i < urls.length; i++) {
          const rawUrl = urls[i];
          try {
            if (rawUrl.startsWith('data:image/')) {
              const match = rawUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
              if (match) {
                const buf = Buffer.from(match[2], 'base64');
                if (buf.length <= MOTION_TRANSFER_LIMITS.MAX_IMAGE_BYTES) {
                  out.push({ originalname: `${prefix}_${i}.png`, mimetype: match[1], buffer: buf });
                }
              }
              continue;
            }
            if (!rawUrl.startsWith('https://')) continue;
            const { buffer, contentType } = await fetchAllowedProxyResource(rawUrl, { maxBytes: MOTION_TRANSFER_LIMITS.MAX_IMAGE_BYTES });
            if (!contentType.startsWith('image/')) continue;
            out.push({
              originalname: `${prefix}_${i}.jpg`,
              mimetype: contentType.split(';')[0],
              buffer,
            });
          } catch (_) {}
        }
        return out;
      };

      const hydratedChars = [...hydratePhotoFiles(characterFiles), ...(await hydrateUrlItems(charUrls, 'char'))];
      const hydratedChar2 = [...hydratePhotoFiles(character2Files), ...(await hydrateUrlItems(char2Urls, 'char2'))];
      const hydratedObjs = [...hydratePhotoFiles(objectFiles), ...(await hydrateUrlItems(objUrls, 'obj'))];
      const hydratedLocationFiles = [...hydratePhotoFiles(locationFiles), ...(await hydrateUrlItems(locUrls, 'loc'))];
      if ((charUrls.length && !hydratedChars.length) ||
          (char2Urls.length && !hydratedChar2.length) ||
          (objUrls.length && !hydratedObjs.length) ||
          (locUrls.length && !hydratedLocationFiles.length)) {
        throw new Error('Could not load an image reference. Pick another image or upload it directly.');
      }

      const hydratedCharacterFiles = hydratedChars.length > 0
        ? [...hydratedChars, ...hydratedObjs]
        : hydratedObjs;
      const hydratedCharacter2Files = hydratedChar2;

      const models = getMotionTransferModelMap();
      const job = {
        id: jobId,
        user_id: userId,
        mode,
        engine,
        status: 'queued',
        stage: 'uploading',
        aspect_ratio: aspectRatio,
        resolution,
        duration_sec: outputDuration,
        creative_brief: creativeBrief,
        source_meta: {
          ...meta,
          sha256: sourceSha256,
          billableDurationSec,
          shots: detectedShots.map((s) => ({
            ...s,
            status: 'pending',
            swappedFirstFrameUrl: '',
            renderedUrl: '',
            renderTaskId: '',
          })),
        },
        source_video_url: '',
        depth_video_url: '',
        motion_analysis: {},
        subject_forensics: {},
        character_sheets: [],
        environment_plates: [],
        compiled_prompt: '',
        render_idempotency_key: '',
        render_task_id: '',
        raw_render_url: '',
        final_export_url: '',
        credits_charged: chargedShorts,
        credits_refunded: false,
        model_snapshot: {
          videoVision: models.videoVision,
          subjectInspector: models.subjectInspector,
          characterSheetGen: models.characterSheetGen,
          environmentPlateEd: models.environmentPlateEd,
          promptCompiler: models.promptCompiler,
          renderModel: engineSpec.modelSlug(),
        },
        error: '',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      await worker.enqueueFullPipeline({
        job,
        sourcePath,
        characterFiles: hydratedCharacterFiles,
        character2Files: hydratedCharacter2Files,
        locationFiles: hydratedLocationFiles,
        locationBrief,
        isCharacterSheet,
      });

      return res.status(201).json({ ok: true, job });
    } catch (err) {
      console.error('[MOTION-TRANSFER] POST /jobs error:', err?.message || err);
      cleanupUploadedDiskFiles(req.files);
      worker.clearLocalJobFiles(jobId);
      if (chargedShorts > 0 && typeof refundCredits === 'function') {
        await refundCredits(userId, chargedShorts, `motion_transfer_init_refund_${jobId}`).catch(() => {});
      }
      const status = err?.status || (String(err?.message || '').toLowerCase().includes('insufficient') ? 402 : 400);
      return res.status(status).json({ ok: false, error: err?.message || 'Failed to start motion transfer job.' });
    }
  });

  /**
   * GET /api/motion-transfer/jobs/:jobId
   */
  router.get('/jobs/:jobId', authenticate, async (req, res) => {
    try {
      const reqUser = getReqUser(req);
      const userId = reqUser?.id || 'local_user';
      const job = await worker.getJob(req.params.jobId, userId);
      if (!job) return res.status(404).json({ ok: false, error: 'Job not found.' });
      if (job.user_id !== userId && reqUser?.email !== 'premspaw@gmail.com') {
        return res.status(403).json({ ok: false, error: 'Access denied.' });
      }
      return res.json({ ok: true, job });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  /**
   * GET /api/motion-transfer/jobs/:jobId/download
   */
  router.get('/jobs/:jobId/download', authenticate, async (req, res) => {
    try {
      const reqUser = getReqUser(req);
      const userId = reqUser?.id || 'local_user';
      const job = await worker.getJob(req.params.jobId, userId);
      if (!job) return res.status(404).json({ ok: false, error: 'Job not found.' });
      if (job.user_id !== userId && reqUser?.email !== 'premspaw@gmail.com') {
        return res.status(403).json({ ok: false, error: 'Access denied.' });
      }
      if (job._localFinalPath && fs.existsSync(job._localFinalPath)) {
        return res.download(job._localFinalPath, `zerolens_motion_${job.id}.mp4`);
      }
      if (job.final_export_url) {
        return res.redirect(job.final_export_url);
      }
      return res.status(404).json({ ok: false, error: 'Export is not ready yet.' });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  /**
   * POST /api/motion-transfer/jobs/:jobId/regenerate
   * Re-runs ONLY Stage 5+6 (Render + Audio Restore) with edited prompt or Pro 1080p upgrade.
   */
  router.post('/jobs/:jobId/regenerate', authenticate, async (req, res) => {
    try {
      const reqUser = getReqUser(req);
      const userId = reqUser?.id || 'local_user';
      const userEmail = reqUser?.email || null;
      const job = await worker.getJob(req.params.jobId, userId);
      if (!job) return res.status(404).json({ ok: false, error: 'Job not found.' });
      if (job.user_id !== userId && userEmail !== 'premspaw@gmail.com') {
        return res.status(403).json({ ok: false, error: 'Access denied.' });
      }
      if (!job.source_video_url) {
        return res.status(400).json({ ok: false, error: 'Original job assets are no longer available.' });
      }

      const engineOverride = MOTION_TRANSFER_ENGINES[req.body.engine] ? req.body.engine : job.engine;
      const spec = MOTION_TRANSFER_ENGINES[engineOverride];
      if (spec.retired) {
        return res.status(400).json({ ok: false, error: 'Seedance Fast is no longer available in Remix. Choose another model.' });
      }
      if (engineOverride === 'vivix_film' && !process.env.VIVIX_API_KEY?.trim()) {
        return res.status(503).json({ ok: false, error: 'MAYA is unavailable because Vivix is not configured.' });
      }
      if (isMotionApi(engineOverride) && !hasMotionProvider(engineOverride)) {
        return res.status(503).json({ ok: false, error: 'This model is currently unavailable. Please try again later.' });
      }
      const resolutionOverride = spec.supportedResolutions.includes(req.body.resolution)
        ? req.body.resolution
        : spec.defaultResolution;
      const editedPrompt = typeof req.body.prompt === 'string' && req.body.prompt.trim()
        ? req.body.prompt.trim()
        : job.compiled_prompt;
      const sourceDuration = Number(job.source_meta?.duration || job.duration_sec);
      const minDuration = getMotionTransferMinDuration(engineOverride);
      const maxDuration = getMotionTransferMaxDuration(engineOverride);
      if (sourceDuration < minDuration - 0.1 || sourceDuration >= maxDuration + 0.9) {
        return res.status(400).json({ ok: false, error: `This model supports source clips from ${minDuration} to ${maxDuration} seconds.` });
      }

      // Render-only cost (no prep fee since sheets & plates are reused)
      const renderShorts = Math.max(
        1,
        estimateMotionTransferShorts({
          engine: engineOverride,
          durationSec: job.duration_sec,
          resolution: resolutionOverride,
          motionSeconds: sourceDuration,
        }) - (isMotionApi(engineOverride) ? 0 : MOTION_TRANSFER_PREP_FEE)
      );

      if (typeof consumeCredits === 'function') {
        await consumeCredits(userId, renderShorts, `motion_transfer_regen_${engineOverride}`, { email: userEmail });
      }

      await worker.enqueueRegenerate({
        job,
        editedPrompt,
        engineOverride,
        resolutionOverride,
        additionalShorts: renderShorts,
      });

      return res.json({ ok: true, job });
    } catch (err) {
      const status = err?.status || (String(err?.message || '').toLowerCase().includes('insufficient') ? 402 : 400);
      return res.status(status).json({ ok: false, error: err?.message || 'Regeneration failed.' });
    }
  });

  /**
   * POST /api/motion-transfer/jobs/:jobId/recover
   * Resumes a failed job from its saved provider render_task_id (without re-submitting to Vivix/Topview).
   */
  router.post('/jobs/:jobId/recover', authenticate, async (req, res) => {
    try {
      const reqUser = getReqUser(req);
      const userId = reqUser?.id || 'local_user';
      const userEmail = reqUser?.email || null;
      const job = await worker.getJob(req.params.jobId, userId);
      if (!job) return res.status(404).json({ ok: false, error: 'Job not found.' });
      if (job.user_id !== userId && userEmail !== 'premspaw@gmail.com') {
        return res.status(403).json({ ok: false, error: 'Access denied.' });
      }
      if (job.final_export_url && job.status === 'completed') {
        return res.json({ ok: true, job });
      }
      if (!['muse_2', 'vivix_film', 'seedance_pro', 'seedance_lite', 'happywan_standard', 'happywan_prime'].includes(job.engine)) {
        return res.status(400).json({ ok: false, error: 'This model does not support recovering an existing render task.' });
      }
      if (job.engine === 'vivix_film' && !process.env.VIVIX_API_KEY?.trim()) {
        return res.status(503).json({ ok: false, error: 'MAYA is unavailable because Vivix is not configured.' });
      }
      if (isMotionApi(job.engine) && !hasMotionProvider(job.engine)) {
        return res.status(503).json({ ok: false, error: 'This model is currently unavailable. Please try again later.' });
      }
      const taskIdOverride = typeof req.body?.renderTaskId === 'string' ? req.body.renderTaskId.trim() : '';
      if (taskIdOverride) {
        if (!/^[\w-]{1,128}$/.test(taskIdOverride)) {
          return res.status(400).json({ ok: false, error: 'Invalid provider task ID.' });
        }
        job.render_task_id = taskIdOverride;
      }
      if (!job.render_task_id) {
        return res.status(400).json({ ok: false, error: 'No saved render task ID found on this job. Use Try Again to render fresh.' });
      }

      const sourceDuration = Number(job.source_meta?.duration || job.duration_sec);
      const recoverShorts = job.credits_refunded
        ? Math.max(
            1,
            estimateMotionTransferShorts({
              engine: job.engine,
              durationSec: job.duration_sec,
              resolution: job.resolution,
              motionSeconds: sourceDuration,
            }) - (isMotionApi(job.engine) ? 0 : MOTION_TRANSFER_PREP_FEE)
          )
        : 0;

      if (recoverShorts > 0 && typeof consumeCredits === 'function') {
        await consumeCredits(userId, recoverShorts, `motion_transfer_recover_${job.engine}`, { email: userEmail });
      }

      await worker.enqueueRecover({
        job,
        additionalShorts: recoverShorts,
      });

      return res.json({ ok: true, job });
    } catch (err) {
      const status = err?.status || (String(err?.message || '').toLowerCase().includes('insufficient') ? 402 : 400);
      return res.status(status).json({ ok: false, error: err?.message || 'Could not recover render.' });
    }
  });

  /**
   * POST /api/motion-transfer/vivix/import-job
   * Pulls an already-succeeded Vivix job ID directly into the authenticated user's Remix Gallery & Assets Library.
   */
  router.post('/vivix/import-job', authenticate, async (req, res) => {
    try {
      const apiKey = String(process.env.VIVIX_API_KEY || '').trim();
      if (!deps.vivixService && !apiKey) {
        return res.status(503).json({ ok: false, error: 'Vivix is not configured on this server.' });
      }
      const reqUser = getReqUser(req);
      const userId = reqUser?.id || 'local_user';
      const vivixJobId = String(req.body?.vivixJobId || req.body?.jobId || '').trim();
      if (!/^[\w-]{1,128}$/.test(vivixJobId)) {
        return res.status(400).json({ ok: false, error: 'Enter a valid Vivix Job ID (e.g. job_...).' });
      }

      const vivix = deps.vivixService || createVivixVideoService({ apiKey });
      const shot = await vivix.checkShot(vivixJobId);
      if (shot?.status !== 'succeeded') {
        return res.status(400).json({
          ok: false,
          error: `Vivix job is currently "${shot?.status || 'unknown'}" (not succeeded yet).`,
        });
      }
      const rawUrl = shot.video_url || shot.playback_url || shot.playback?.url || shot.output_url || shot.url;
      const safeUrl = vivixCdnUrl(rawUrl);

      let finalUrl = safeUrl;
      if (deps.storageService?.uploadToGCS) {
        const parsed = new URL(safeUrl);
        const ips = await dns.lookup(parsed.hostname, { all: true });
        if (!ips?.length || ips.some(({ address }) => isPrivateIp(address))) {
          return res.status(502).json({ ok: false, error: 'Vivix returned a blocked media URL.' });
        }
        const dlRes = await fetch(safeUrl, { redirect: 'error', signal: AbortSignal.timeout(120000) });
        if (!dlRes.ok) {
          return res.status(502).json({ ok: false, error: `Could not download Vivix video (HTTP ${dlRes.status}).` });
        }
        const buf = Buffer.from(await dlRes.arrayBuffer());
        if (!buf.length) {
          return res.status(502).json({ ok: false, error: 'Vivix returned an empty video file.' });
        }
        finalUrl = await deps.storageService.uploadToGCS(
          buf,
          `users/${userId}/motion-transfer/vivix_import_${vivixJobId}.mp4`,
          'video/mp4'
        );
      }

      const now = new Date().toISOString();
      const job = {
        id: `mt_imp_${vivixJobId.replace(/[^a-zA-Z0-9]/g, '').slice(-14)}`,
        user_id: userId,
        mode: 'motion_transfer',
        engine: 'vivix_film',
        status: 'completed',
        stage: 'completed',
        aspect_ratio: shot.aspect_ratio || '9:16',
        resolution: shot.resolution || '1080p',
        duration_sec: Number(shot.duration) || 10,
        creative_brief: `Imported Vivix render (${vivixJobId})`,
        source_meta: { duration: Number(shot.duration) || 10, importedFromVivix: true },
        source_video_url: '',
        depth_video_url: '',
        motion_analysis: {},
        subject_forensics: {},
        character_sheets: [],
        environment_plates: [],
        compiled_prompt: '',
        render_idempotency_key: '',
        render_task_id: vivixJobId,
        raw_render_url: safeUrl,
        final_export_url: finalUrl,
        credits_charged: 0,
        credits_refunded: false,
        model_snapshot: { renderModel: 'vivix-w1.2-auto' },
        error: '',
        created_at: shot.created_at || now,
        updated_at: now,
      };

      await worker.saveImportedJob(job);
      return res.json({ ok: true, job });
    } catch (err) {
      const status = err?.status && err.status >= 400 && err.status < 600 ? err.status : 500;
      return res.status(status).json({ ok: false, error: err?.message || 'Could not import Vivix job.' });
    }
  });

  /**
   * POST /api/motion-transfer/jobs/:jobId/shots/:shotIndex/regenerate
   * Targeted single-shot rework (capsule-cinema pattern): re-renders ONLY shot N and reassembles.
   */
  router.post('/jobs/:jobId/shots/:shotIndex/regenerate', authenticate, async (req, res) => {
    try {
      const reqUser = getReqUser(req);
      const userId = reqUser?.id || 'local_user';
      const userEmail = reqUser?.email || null;
      const job = await worker.getJob(req.params.jobId, userId);
      if (!job) return res.status(404).json({ ok: false, error: 'Job not found.' });
      if (job.user_id !== userId && userEmail !== 'premspaw@gmail.com') {
        return res.status(403).json({ ok: false, error: 'Access denied.' });
      }
      const shotIndex = parseInt(req.params.shotIndex, 10);
      const shots = Array.isArray(job.source_meta?.shots) ? job.source_meta.shots : [];
      if (!Number.isInteger(shotIndex) || shotIndex < 0 || shotIndex >= shots.length) {
        return res.status(400).json({ ok: false, error: 'Invalid shot index.' });
      }

      const engineOverride = MOTION_TRANSFER_ENGINES[req.body.engine] ? req.body.engine : job.engine;
      if (usesFullMotionClip(job.engine) || usesFullMotionClip(engineOverride) || job.engine === 'vivix_film' || engineOverride === 'vivix_film') {
        return res.status(400).json({ ok: false, error: 'This model renders the full reference clip. Use Re-Render to revise the result.' });
      }
      const spec = MOTION_TRANSFER_ENGINES[engineOverride];
      if (spec.retired) {
        return res.status(400).json({ ok: false, error: 'Seedance Fast is no longer available in Remix. Choose another model.' });
      }
      const resolutionOverride = spec.supportedResolutions.includes(req.body.resolution)
        ? req.body.resolution
        : spec.defaultResolution;

      const shotDur = Math.max(4, Math.ceil(shots[shotIndex].duration || 4));
      const maxDuration = getMotionTransferMaxDuration(engineOverride);
      if (shotDur > maxDuration || Number(job.source_meta?.duration || job.duration_sec) > maxDuration) {
        return res.status(400).json({ ok: false, error: `This model supports source clips up to ${maxDuration}s.` });
      }
      const shotShorts = Math.max(
        1,
        estimateMotionTransferShorts({
          engine: engineOverride,
          durationSec: shotDur,
          resolution: resolutionOverride,
          motionSeconds: shots[shotIndex].duration || shotDur,
        }) - (isMotionApi(engineOverride) ? 0 : MOTION_TRANSFER_PREP_FEE)
      );

      if (typeof consumeCredits === 'function') {
        await consumeCredits(userId, shotShorts, `motion_transfer_shot_regen_${shotIndex}`, { email: userEmail });
      }

      await worker.enqueueRegenerateSingleShot({
        job,
        shotIndex,
        editedPrompt: typeof req.body.prompt === 'string' ? req.body.prompt.trim() : '',
        engineOverride,
        resolutionOverride,
        additionalShorts: shotShorts,
      });

      return res.json({ ok: true, job });
    } catch (err) {
      const status = err?.status || (String(err?.message || '').toLowerCase().includes('insufficient') ? 402 : 400);
      return res.status(status).json({ ok: false, error: err?.message || 'Single-shot regeneration failed.' });
    }
  });

  /**
   * DELETE /api/motion-transfer/jobs/:jobId/files
   * Clears temporary local scratch files for a session.
   */
  router.delete('/jobs/:jobId/files', authenticate, async (req, res) => {
    try {
      const reqUser = getReqUser(req);
      const userId = reqUser?.id || 'local_user';
      const job = await worker.getJob(req.params.jobId, userId);
      if (job && job.user_id !== userId && reqUser?.email !== 'premspaw@gmail.com') {
        return res.status(403).json({ ok: false, error: 'Access denied.' });
      }
      const cleared = worker.clearLocalJobFiles(req.params.jobId);
      return res.json({ ok: true, cleared });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  return router;
}
