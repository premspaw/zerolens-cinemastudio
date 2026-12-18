import { createHash } from 'node:crypto';
import express from 'express';
import { editorMayaCredits } from '../../src/config/pipelineCVideoPricing.js';
import { createVivixVideoService, vivixCdnUrl } from '../services/vivixVideoService.js';
import { editTableMayaCredits, filmCredits, getVivixVideoQuality, isVivixVideoModel, vivixReferenceCredits, VIVIX_AUTO_MODEL_ID, VIVIX_MAX_REFERENCE_SECONDS, VIVIX_MAX_SEED, VIVIX_MODEL_ID, VIVIX_REFERENCE_LIMITS, VIVIX_RESOLUTION, VIVIX_VIDEO_QUALITIES } from '../../src/config/vivixVideo.js';

const SCENE_ID = /^[a-zA-Z0-9_-]{1,96}$/;
const ASPECT_RATIOS = new Set(['9:16', '16:9', '1:1']);
const CINEMA_ASPECT_RATIOS = new Set([...ASPECT_RATIOS, '4:3', '3:4']);

const routeError = (status, message) => Object.assign(new Error(message), { status });

function readShot(body = {}, cinema) {
  const { sceneId, prompt, duration, aspectRatio, firstFrame, lastFrame, referenceImages, motionReference, resolution = VIVIX_RESOLUTION } = body || {};
  const quality = getVivixVideoQuality(resolution);
  if (!quality) throw routeError(400, 'Select 720p, 1080p, or 1440p for Vivix.');
  if (typeof sceneId !== 'string' || !SCENE_ID.test(sceneId)) throw routeError(400, 'Invalid Vivix scene ID.');
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 10000) throw routeError(400, 'A valid scene prompt is required.');
  if (!Number.isInteger(duration) || duration < 5 || duration > 15 || !(cinema ? CINEMA_ASPECT_RATIOS : ASPECT_RATIOS).has(aspectRatio)) {
    throw routeError(400, 'Vivix needs a 5–15 second clip and a supported aspect ratio.');
  }
  const isImage = (value) => typeof value === 'string' && Boolean(value.trim());
  const isRemote = (value) => typeof value === 'string' && value.length <= 2048 && /^https:\/\//i.test(value);
  const base = { sceneId, prompt: prompt.trim(), duration, aspectRatio, resolution, quality };
  if (cinema) {
    const { referenceVideos = [], referenceAudios = [], seed } = body;
    if (seed !== undefined && (!Number.isInteger(seed) || seed < 0 || seed > VIVIX_MAX_SEED)) {
      throw routeError(400, `Use a whole-number seed from 0 to ${VIVIX_MAX_SEED}.`);
    }
    if (firstFrame !== undefined || lastFrame !== undefined) {
      if (!isImage(firstFrame) || (lastFrame !== undefined && !isImage(lastFrame))) {
        throw routeError(400, 'Start frame must be a valid image.');
      }
      if ((referenceImages && referenceImages.length) || referenceVideos.length || referenceAudios.length) {
        throw routeError(400, 'Choose keyframes or references for this shot.');
      }
      return { ...base, firstFrame, lastFrame, referenceImages: [], referenceVideos: [], referenceAudios: [], seed };
    }
    const images = referenceImages === undefined ? [] : referenceImages;
    for (const [kind, sources] of Object.entries({ images, videos: referenceVideos, audios: referenceAudios })) {
      if (!Array.isArray(sources) || sources.length > VIVIX_REFERENCE_LIMITS[kind] || !sources.every(isRemote)) {
        throw routeError(400, `Vivix accepts up to ${VIVIX_REFERENCE_LIMITS[kind]} saved reference ${kind}.`);
      }
    }
    return { ...base, referenceImages: images, referenceVideos, referenceAudios, seed };
  }
  if (referenceImages !== undefined || motionReference !== undefined) {
    if (firstFrame !== undefined || lastFrame !== undefined) throw routeError(400, 'Choose keyframes or references for the scene.');
    if (!Array.isArray(referenceImages) || referenceImages.length < 1 || referenceImages.length > 8 || !referenceImages.every(isImage)) {
      throw routeError(400, 'Add 1 to 8 images to guide this shot.');
    }
    if (motionReference !== undefined && !isRemote(motionReference)) {
      throw routeError(400, 'Choose a saved camera-motion clip.');
    }
  } else if (!isImage(firstFrame) || (lastFrame !== undefined && !isImage(lastFrame))) {
    throw routeError(400, 'The scene needs a valid opening keyframe.');
  }
  return { ...base, firstFrame, lastFrame, referenceImages, referenceVideos: motionReference ? [motionReference] : [], referenceAudios: [] };
}

function oncePending(pending, id, action) {
  if (pending.has(id)) return pending.get(id);
  const result = action().finally(() => pending.delete(id));
  pending.set(id, result);
  return result;
}

function jobView(jobId, record) {
  return {
    jobId,
    status: record.state === 'processing' ? record.providerStatus || 'processing' : record.state,
    ...(record.url ? { url: record.url } : {}),
    ...(record.error ? { error: record.error } : {}),
    engine: record.engine || VIVIX_AUTO_MODEL_ID,
    resolution: record.resolution || VIVIX_RESOLUTION,
    provider: 'vivix',
  };
}

export default function createVivixRouter(deps, options = {}) {
  const { requireAuth, consumeCredits, refundCredits, updateJobStatus, getJobStatus } = deps;
  const cinema = options.cinema === true;
  const editReference = options.prepareEditReference;
  const pipelineC = options.pipelineC === true;
  const creditReason = pipelineC ? 'pipeline_c_maya_generation' : editReference ? 'edit_table_maya_generation' : cinema ? 'cinematic_vivix_generation' : 'real_estate_vivix_generation';
  const jobPrefix = pipelineC ? 'vivix-pipeline-c-' : editReference ? 'vivix-edit-' : cinema ? 'vivix-cinema-' : 'vivix-';
  const jobPattern = new RegExp(`^${jobPrefix}[0-9a-f]{40}$`);
  const apiKey = (options.apiKey ?? process.env.VIVIX_API_KEY ?? '').trim();
  const vivix = createVivixVideoService({ ...options, apiKey });
  const router = express.Router();
  const submissions = new Map();
  const refreshes = new Map();

  router.use(async (req, res, next) => {
    try {
      req.vivixUser = await requireAuth(req);
      if (!req.vivixUser?.id) throw routeError(401, 'Sign in to generate a film.');
      next();
    } catch (error) {
      res.status(error.status === 503 ? 503 : 401).json({ error: 'Sign in to access Vivix video jobs.' });
    }
  });

  router.get('/availability', (_req, res) => res.json({
    configured: Boolean(apiKey),
    engine: VIVIX_MODEL_ID,
    resolutions: VIVIX_VIDEO_QUALITIES.map(({ resolution }) => resolution),
  }));

  async function refund(userId, jobId, amount) {
    try {
      const result = await refundCredits(userId, amount, `${creditReason}_refund`, { jobId });
      if (result?.success === false) throw new Error('Refund was rejected.');
    } catch (error) {
      console.warn('[Vivix] Could not refund job', jobId, error.message);
    }
  }

  router.post('/jobs', async (req, res) => {
    try {
      if (!apiKey) throw routeError(503, 'Vivix is not configured. Set VIVIX_API_KEY on the server or choose another video engine.');
      const model = req.body?.model === undefined ? VIVIX_MODEL_ID : req.body.model;
      if (!isVivixVideoModel(model)) throw routeError(400, 'Select Vivix W1.2 or Vivix W1.2 Auto.');
      const shot = readShot(req.body, cinema);
      if (pipelineC && (shot.referenceVideos.length || shot.referenceAudios.length)) {
        throw routeError(400, 'Editor Maya accepts image references only.');
      }
      if (editReference && !['720p', '1080p'].includes(shot.resolution)) {
        throw routeError(400, 'Edit Table Maya supports 720p and 1080p output.');
      }
      if (editReference && (shot.firstFrame || shot.referenceImages.length || shot.referenceVideos.length || shot.referenceAudios.length)) {
        throw routeError(400, 'Maya AI uses the selected footage as its reference.');
      }
      const userId = req.vivixUser.id;
      const digest = createHash('sha256').update(`${userId}:${shot.sceneId}`).digest('hex').slice(0, 40);
      const jobId = `${jobPrefix}${digest}`;
      const record = await oncePending(submissions, jobId, async () => {
        const previous = await getJobStatus(jobId);
        if (previous?.userId === userId) return previous;
        const edit = editReference ? await editReference(req.body, userId, vivix) : null;
        const [videos, audios] = await Promise.all([
          edit ? [edit.video] : Promise.all(shot.referenceVideos.map(vivix.uploadMotionReference)),
          Promise.all(shot.referenceAudios.map(vivix.uploadAudioReference)),
        ]);
        const videoSeconds = videos.reduce((total, item) => total + item.duration, 0);
        const audioSeconds = audios.reduce((total, item) => total + item.duration, 0);
        if (videoSeconds > VIVIX_MAX_REFERENCE_SECONDS || audioSeconds > VIVIX_MAX_REFERENCE_SECONDS) {
          throw routeError(400, 'Vivix allows up to 20 seconds of reference video and 20 seconds of reference audio per shot.');
        }
        const providerShot = await vivix.prepareShot({ ...shot, videos, audios });
        const imageCount = shot.referenceImages?.length || 0;
        const creditCost = pipelineC
          ? editorMayaCredits(shot.resolution, shot.duration, imageCount)
          : editReference
          ? editTableMayaCredits(shot.resolution, shot.duration)
          : cinema
            ? filmCredits(shot.resolution, shot.duration, imageCount, videoSeconds, audioSeconds)
            : shot.quality.creditsPerSecond * shot.duration
              + vivixReferenceCredits(shot.resolution, imageCount, videoSeconds, audioSeconds);
        const charge = await consumeCredits(userId, creditCost, creditReason, { jobId, email: req.vivixUser.email });
        if (charge?.success === false) throw routeError(402, 'Insufficient credits for this Vivix shot.');
        // A second server instance can see the debit before the accepted job is saved.
        if (charge?.deduplicated) {
          const existing = await getJobStatus(jobId);
          if (existing?.userId === userId) return existing;
          throw routeError(409, 'This shot is already being submitted. Check its job before trying again.');
        }
        const owner = { userId, creditCost, engine: model, resolution: shot.resolution, ...(edit && { editTarget: edit.target }) };
        try {
          const providerJobId = await vivix.submitShot(providerShot, model, shot.seed);
          const data = { ...owner, providerJobId, providerStatus: 'queued' };
          await updateJobStatus(jobId, 'processing', data);
          return { ...data, state: 'processing' };
        } catch (error) {
          await refund(userId, jobId, creditCost);
          await updateJobStatus(jobId, 'failed', owner, error.message);
          throw error;
        }
      });
      if ((record.engine || VIVIX_AUTO_MODEL_ID) !== model || (record.resolution || VIVIX_RESOLUTION) !== shot.resolution) {
        throw routeError(409, 'This scene already has a job with different Vivix settings. Regenerate the scene to apply the new settings.');
      }
      res.status(record.state === 'processing' ? 202 : 200).json(jobView(jobId, record));
    } catch (error) {
      const status = error.status || 500;
      res.status(status).json({ error: status === 500 ? 'The Vivix shot could not be started.' : error.message });
    }
  });

  router.get('/jobs/:jobId', async (req, res) => {
    try {
      const { jobId } = req.params;
      const userId = req.vivixUser.id;
      const previous = jobPattern.test(jobId) ? await getJobStatus(jobId) : null;
      if (previous?.userId !== userId) throw routeError(404, 'Video job not found or expired.');
      if (previous.state !== 'processing') return res.json(jobView(jobId, previous));
      if (!apiKey) throw routeError(503, 'Vivix is not configured on this server.');

      const record = await oncePending(refreshes, jobId, async () => {
        const current = await getJobStatus(jobId) || previous;
        if (current.state !== 'processing') return current;
        const fail = async (error) => {
          await refund(userId, jobId, current.creditCost);
          await updateJobStatus(jobId, 'failed', { userId }, error);
          return { ...current, state: 'failed', error };
        };

        let result;
        try {
          result = await vivix.checkShot(current.providerJobId);
        } catch (error) {
          if (error.status === 404) return fail(error.message);
          throw error;
        }
        if (result.status === 'failed') {
          return fail(result.error?.code === 'generation_cancelled' ? 'Vivix canceled the shot.' : 'Vivix could not generate the shot.');
        }
        if (result.status === 'succeeded') {
          let url;
          const rawVideoUrl = result.video_url || result.playback_url || result.playback?.url || result.output_url || result.url;
          try { url = vivixCdnUrl(rawVideoUrl); } catch (error) { return fail(error.message); }
          await updateJobStatus(jobId, 'completed', { userId, url });
          return { ...current, state: 'completed', url };
        }
        if (result.status !== 'queued' && result.status !== 'processing') throw routeError(502, 'Vivix returned an unknown video status.');
        return { ...current, providerStatus: result.status };
      });
      res.json(jobView(jobId, record));
    } catch (error) {
      const status = error.status || 500;
      res.status(status).json({ error: status === 500 ? 'Could not check the Vivix job.' : error.message });
    }
  });

  return router;
}
