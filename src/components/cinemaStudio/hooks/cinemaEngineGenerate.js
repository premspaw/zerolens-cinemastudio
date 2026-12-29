import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { isVivixVideoModel, VIVIX_MAX_MOTION_BYTES } from '../../../config/vivixVideo';
import { buildCinemaVideoRequest, cinemaVideoEngineLabel, isCinemaVideoEngine, isHappyWanVideoModel, isKling45PreviewModel, isMuseVideoModel } from '../../../config/cinemaVideoEngines';
import { useAppStore } from '../../../store';
import { resolveBlobToBase64 } from '../SeedanceEngine';

const MIME_TYPES = {
  'image/jpeg': ['image/jpeg', 'jpg'], 'image/png': ['image/png', 'png'], 'image/webp': ['image/webp', 'webp'],
  'video/mp4': ['video/mp4', 'mp4'], 'video/quicktime': ['video/quicktime', 'mov'], 'video/webm': ['video/webm', 'webm'],
  'audio/mpeg': ['audio/mpeg', 'mp3'], 'audio/mp3': ['audio/mpeg', 'mp3'],
  'audio/wav': ['audio/wav', 'wav'], 'audio/x-wav': ['audio/wav', 'wav'], 'audio/wave': ['audio/wav', 'wav'],
  'audio/mp4': ['audio/mp4', 'm4a'], 'audio/x-m4a': ['audio/mp4', 'm4a'],
  'audio/ogg': ['audio/ogg', 'ogg'], 'audio/webm': ['audio/webm', 'webm'],
};
const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function postJson(path, body) {
  const response = await fetch(getApiUrl(path), { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The Cinema Studio request failed.');
  return data;
}

async function stageVivixReferences(sources = [], kind, label = 'Vivix') {
  const saved = [];
  for (const source of sources) {
    const reference = await resolveBlobToBase64(source);
    if (!reference) throw new Error(`A ${kind} reference could not be read.`);
    if (/^https:\/\//i.test(reference)) {
      saved.push(reference);
      continue;
    }

    let dataUrl = reference;
    if (!dataUrl.startsWith('data:')) {
      const response = await fetch(resolveUrl(reference));
      if (!response.ok) throw new Error(`The saved ${kind} reference could not be opened.`);
      const objectUrl = URL.createObjectURL(await response.blob());
      try {
        dataUrl = await resolveBlobToBase64(objectUrl);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    }
    const match = typeof dataUrl === 'string' && dataUrl.match(/^data:([^;]+);base64,(.+)$/i);
    const format = match && MIME_TYPES[match[1].toLowerCase()];
    if (!format || !format[0].startsWith(`${kind}/`)) throw new Error(`This ${kind} reference format is unsupported by ${label}.`);
    const limit = kind === 'video' ? VIVIX_MAX_MOTION_BYTES : 10 * 1024 * 1024;
    if (match[2].length > Math.ceil(limit / 3) * 4) throw new Error(`Each ${label} ${kind} reference must be ${limit / 1024 / 1024} MB or smaller.`);

    const uploaded = await postJson('/api/upload-asset', {
      imageData: `data:${format[0]};base64,${match[2]}`, type: kind, folder: 'reference',
      filename: `cinema-vivix-${crypto.randomUUID()}.${format[1]}`,
    });
    if (!/^https:\/\//i.test(uploaded.url || '')) throw new Error(`${label} references need a saved HTTPS URL.`);
    saved.push(uploaded.url);
  }
  return saved;
}

export async function generateCinemaEngine(ctx, engine, prompt, options) {
  if (!isCinemaVideoEngine(engine)) return;
  const vivix = isVivixVideoModel(engine);
  const muse = isMuseVideoModel(engine);
  const kling45 = isKling45PreviewModel(engine);
  const label = cinemaVideoEngineLabel(engine);
  const projectId = !ctx.activeProjectId || ctx.activeProjectId === 'all' ? 'default' : ctx.activeProjectId;
  const id = crypto.randomUUID();
  const { resolution, duration, aspectRatio, generateAudio, generateMusic, firstFrame, lastFrame, image_urls, video_urls, audio_urls, seed, inputVideoDuration, previousVideo, mode, editVideoUrl } = options;
  const effectiveGenerateMusic = generateMusic !== undefined ? Boolean(generateMusic) : Boolean(ctx.generateMusic);
  const isEditMode = mode === 'edit' && Boolean(editVideoUrl);
  const hasKeyframes = Boolean(firstFrame);
  const hasReferences = [image_urls, video_urls, audio_urls].some((sources) => sources?.length) || isEditMode;
  if (!prompt && !hasReferences && !hasKeyframes) {
    useAppStore.getState().showToast?.('Enter a scene prompt or attach a reference.', 'error');
    return;
  }
  // creditCost 0 means "the server prices this engine" (HappyWan Standard / Prime), so there is
  // no client-side number to gate on — the submit route re-prices and re-validates the balance.
  if (Number.isFinite(options.creditCost) && options.creditCost > 0 && ctx.userCredits < options.creditCost) {
    useAppStore.getState().showToast?.(`This shot requires ${options.creditCost} Coins.`, 'error');
    return;
  }
  const activePrompt = prompt || (hasKeyframes
    ? 'Smooth cinematic transition from the opening frame to the closing frame with natural motion and continuous camera movement.'
    : 'Animate the supplied references as one coherent cinematic shot.');
  const item = {
    id, type: 'video', loading: true, status: 'generating', prompt: activePrompt, engine: isEditMode ? `${label} Edit` : label, engineId: engine,
    provider: vivix ? 'vivix' : muse ? 'meta' : 'tein', mode: isEditMode ? 'edit' : hasKeyframes ? 'keyframe_transition' : hasReferences ? 'multi_reference' : 'text_to_video',
    aspect: aspectRatio, resolution, duration, ts: Date.now(), projectId,
  };

  ctx.isSubmittingRef.current = true;
  ctx.setIsSubmitting(true);
  ctx.setStatus('generating');
  ctx.setErrorMsg('');
  ctx.setPollMsg(`Preparing ${label} shot`);
  ctx.recordCinemaJob(item);
  ctx.galleryContainerRef.current?.scrollTo({ top: 0 });

  try {
    const settings = {
      sceneId: id, duration, resolution, aspectRatio, generateAudio, generateMusic: effectiveGenerateMusic,
      seed, projectId, inputVideoDuration, previousVideo,
      ...(isEditMode ? { mode: 'edit' } : {}),
      userId: ctx.userId,
      creditCost: options.creditCost,
    };
    if (isEditMode) {
      const stagedEdit = await stageVivixReferences([editVideoUrl], 'video', label);
      settings.editVideoUrl = stagedEdit[0];
    }
    // Frames are staged for every engine — Magic 2, HappyWan Prime and Muse 2 accept
    // first/last frame images, and HappyWan/Muse 2 may combine them with references.
    if (hasKeyframes) {
      const stagedFrames = await stageVivixReferences([firstFrame, lastFrame].filter(Boolean), 'image', label);
      settings.firstFrame = stagedFrames[0];
      if (lastFrame && stagedFrames[1]) settings.lastFrame = stagedFrames[1];
    }
    if (hasReferences) {
      // MAYA, HappyWan Prime and Muse 2 upload references as HTTPS URLs (Muse 2 accepts up to 20
      // images and HappyWan up to 50, which would be too large to inline). Magic 2 keeps base64.
      if (vivix || isHappyWanVideoModel(engine) || muse || kling45) {
        settings.images = await stageVivixReferences(image_urls, 'image', label);
        const stagedVideos = await stageVivixReferences(video_urls, 'video', label);
        // HappyWan bills reference SECONDS, so the clip length has to travel with its staged
        // URL — otherwise the server has to guess and the quoted price stops matching the
        // charge. The server still prefers its own FFprobe measurement and only falls back to
        // this number when a clip cannot be probed.
        settings.videos = isHappyWanVideoModel(engine)
          ? stagedVideos.map((url, index) => {
            const source = video_urls?.[index];
            const seconds = Number(typeof source === 'object' ? source?.duration : 0) || 0;
            return seconds > 0 ? { url, duration: seconds } : url;
          })
          : stagedVideos;
        settings.audios = await stageVivixReferences(audio_urls, 'audio', label);
      } else {
        const resolve = async (items = []) => {
          const media = await Promise.all(items.map(resolveBlobToBase64));
          if (media.some((source) => !source)) throw new Error(`A ${label} reference could not be read.`);
          return media;
        };
        [settings.images, settings.videos, settings.audios] = await Promise.all([resolve(image_urls), resolve(video_urls), resolve(audio_urls)]);
      }
    }
    const { path, body } = buildCinemaVideoRequest(engine, activePrompt, settings);
    const result = await postJson(path, body);
    const jobId = result.jobId || result.taskId || result.requestId;
    const url = result.videoUrl || result.url;
    if (!jobId && !url) throw new Error(result.error || `${label} did not return a job ID.`);
    ctx.recordCinemaJob({
      ...item, jobId, url, provider: result.provider || item.provider,
      status: result.status === 'queued' ? 'queued' : 'processing',
    });
    ctx.setStatus('idle');
    return jobId || url;
  } catch (error) {
    ctx.setStatus('error');
    const message = error.message || `${label} could not complete the video.`;
    ctx.recordCinemaJob({ ...item, loading: false, status: 'failed', error: message });
    ctx.setErrorMsg(message);
    useAppStore.getState().showToast?.(message, 'error');
  } finally {
    ctx.isSubmittingRef.current = false;
    ctx.setIsSubmitting(false);
    ctx.setPollMsg('');
    void ctx.refreshShorts();
  }
}
