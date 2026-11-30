import { getApiUrl } from '../../../config/apiConfig';

export type UGCVideoEngineId =
  | 'omni-flash-1.2'
  | 'omni-flash'
  | 'magi-2'
  | 'seedance-2.5'
  | 'seedance-fast'
  | 'montage';

export function isExternalUgcVideoEngine(engine?: string): boolean {
  return engine === 'magi-2' || engine === 'seedance-2.5' || engine === 'seedance-fast';
}

export function getUgcVideoSpendReason(engine?: string): string {
  if (engine === 'magi-2') return 'studio_magi2_generation';
  if (engine === 'seedance-2.5') return 'seedance_2_5';
  if (engine === 'seedance-fast') return 'seedance_fast';
  return 'veo_fast';
}

export function getUgcVideoEngineLabel(engine?: string): string {
  if (engine === 'magi-2') return 'Magi 2';
  if (engine === 'seedance-2.5') return 'Seedance 2.5';
  if (engine === 'seedance-fast') return 'Seedance 2.0 Fast';
  return 'Omni Flash 1.2';
}

export interface RunExternalUgcVideoParams {
  engine: string;
  prompt: string;
  firstFrame?: string;
  lockFirstFrame?: boolean;
  referenceImages?: string[];
  referenceAudios?: string[];
  duration: number;
  aspectRatio: string;
  resolution: string;
  userId: string;
  generateAudio: boolean;
  creditCost: number;
  headers?: Record<string, string>;
  shotPrefix?: string;
  onProgress?: (msg: string) => void;
}

export async function runUgcExternalVideoEngine(params: RunExternalUgcVideoParams): Promise<string> {
  const {
    engine,
    prompt,
    firstFrame,
    lockFirstFrame = false,
    referenceImages = [],
    referenceAudios = [],
    duration,
    aspectRatio,
    resolution,
    userId,
    generateAudio,
    creditCost,
    headers = { 'Content-Type': 'application/json' },
    shotPrefix = '',
    onProgress,
  } = params;

  const cleanRefs = Array.from(new Set(referenceImages.filter(Boolean)));
  const cleanAudios = Array.from(new Set(referenceAudios.filter(Boolean)));
  const resolvedRes = String(resolution || '720p').toLowerCase() === '1080p' ? '1080p' : '720p';
  const resolvedAspect = aspectRatio === '1:1' ? '1:1' : aspectRatio === '16:9' ? '16:9' : '9:16';
  const prefix = shotPrefix ? `${shotPrefix} · ` : '';

  if (engine === 'magi-2') {
    onProgress?.(`${prefix}✨ Directing UGC video with Magi 2...`);
    const maxDur = resolvedRes === '1080p' ? 30 : 15;
    const clampedDur = Math.max(4, Math.min(maxDur, Math.round(Number(duration) || 10)));
    const maxImgs = resolvedRes === '1080p' ? 10 : 9;

    const allImages = Array.from(new Set([firstFrame, ...cleanRefs].filter((v): v is string => Boolean(v))));
    let mode: 'text_to_video' | 'image_to_video' | 'multi_reference' = 'text_to_video';
    if (firstFrame && (lockFirstFrame || (cleanRefs.length === 0 && cleanAudios.length === 0))) {
      mode = 'image_to_video';
    } else if (allImages.length > 0) {
      mode = 'multi_reference';
    }

    const magiPayload: Record<string, any> = {
      prompt,
      mode,
      duration: clampedDur,
      resolution: resolvedRes,
      aspect_ratio: resolvedAspect,
      aspectRatio: resolvedAspect,
      generate_audio: generateAudio,
      generateAudio,
      creditReason: getUgcVideoSpendReason('magi-2'),
      projectId: 'ugc-studio',
    };

    if (mode === 'image_to_video' && firstFrame) {
      magiPayload.first_frame_image = firstFrame;
    } else if (mode === 'multi_reference') {
      magiPayload.images = allImages.slice(0, maxImgs);
      if (cleanAudios.length > 0) {
        magiPayload.audios = cleanAudios.slice(0, 3);
      }
    }

    const mResp = await fetch(getApiUrl('/api/magi2/generate'), {
      method: 'POST',
      headers,
      body: JSON.stringify(magiPayload),
    });
    const mData = await mResp.json().catch(() => ({}));
    if (!mResp.ok) {
      throw new Error(mData.error || 'Magi 2 generation request failed.');
    }

    let finalVideoUrl = mData.videoUrl || mData.url || '';
    const jobId = mData.jobId || mData.requestId || mData.taskId;

    if (!finalVideoUrl && jobId) {
      const startTime = Date.now();
      const maxPollMs = 25 * 60 * 1000;
      while (!finalVideoUrl && Date.now() - startTime < maxPollMs) {
        await new Promise((r) => setTimeout(r, 4000));
        const elapsedSec = Math.round((Date.now() - startTime) / 1000);
        onProgress?.(`${prefix}🎬 Rendering Magi 2 (${elapsedSec}s)...`);

        try {
          const pollRes = await fetch(getApiUrl(`/api/magi2/status/${encodeURIComponent(jobId)}`), {
            headers,
          });
          if (!pollRes.ok) continue;
          const pollData = await pollRes.json();
          if (pollData.status === 'queued' && Number(pollData.queuePosition) > 0) {
            onProgress?.(`${prefix}⏳ Queued (#${pollData.queuePosition}) on Magi 2...`);
          }
          if (pollData.status === 'completed') {
            finalVideoUrl = pollData.videoUrl || pollData.url || '';
            break;
          }
          if (pollData.status === 'failed' || pollData.status === 'canceled') {
            throw new Error(pollData.error || 'Magi 2 generation failed.');
          }
        } catch (pErr: any) {
          const errMsg = pErr instanceof Error ? pErr.message : String(pErr || '');
          if (errMsg && !errMsg.includes('fetch') && !errMsg.includes('network') && (errMsg.includes('failed') || errMsg.includes('flagged') || errMsg.includes('canceled'))) {
            throw pErr;
          }
        }
      }
    }

    if (!finalVideoUrl) {
      throw new Error('Magi 2 generation timed out or returned no video URL.');
    }
    return finalVideoUrl;
  }

  // Seedance 2.5 (or Seedance Fast fallback)
  const label = getUgcVideoEngineLabel(engine);
  onProgress?.(`${prefix}✨ Directing UGC video with ${label}...`);

  const allSeedanceImages = Array.from(
    new Set([firstFrame, ...cleanRefs].filter((v): v is string => Boolean(v)))
  ).slice(0, 10);
  const useLockedStartFrame = Boolean(lockFirstFrame && firstFrame);
  const useMultiRefSeedance = !useLockedStartFrame && allSeedanceImages.length > 1;
  const primarySeedanceFrame = useLockedStartFrame
    ? firstFrame
    : (!useMultiRefSeedance && allSeedanceImages.length === 1 ? allSeedanceImages[0] : undefined);
  const seedanceRefUrls = useMultiRefSeedance ? allSeedanceImages : [];

  const seedancePayload = {
    engine,
    provider: engine === 'seedance-2.5' ? 'higgsfield' : 'auto',
    prompt,
    first_frame_url: primarySeedanceFrame,
    firstFrame: primarySeedanceFrame,
    reference_image_urls: seedanceRefUrls,
    reference_audio_urls: cleanAudios,
    duration,
    aspectRatio: resolvedAspect,
    resolution: resolvedRes,
    userId,
    generateAudio,
    creditCost,
    creditReason: getUgcVideoSpendReason(engine),
  };

  const sResp = await fetch(getApiUrl('/api/seedance/generate'), {
    method: 'POST',
    headers,
    body: JSON.stringify(seedancePayload),
  });
  const sData = await sResp.json().catch(() => ({}));
  if (!sResp.ok) {
    throw new Error(sData.error || `${label} generation request failed.`);
  }

  let finalVideoUrl = sData.videoUrl || sData.url || '';
  if (!finalVideoUrl && sData.requestId) {
    const taskId = sData.requestId;
    const startTime = Date.now();
    const maxPollMs = 25 * 60 * 1000;

    while (!finalVideoUrl && Date.now() - startTime < maxPollMs) {
      await new Promise((r) => setTimeout(r, 4000));
      const elapsedSec = Math.round((Date.now() - startTime) / 1000);
      onProgress?.(`${prefix}🎬 Rendering ${label} (${elapsedSec}s)...`);

      try {
        const pollRes = await fetch(
          getApiUrl(`/api/seedance/status/${encodeURIComponent(taskId)}?userId=${encodeURIComponent(userId || '')}&aspectRatio=${encodeURIComponent(resolvedAspect)}&engine=${encodeURIComponent(sData.engine || engine)}`),
          { headers }
        );
        if (!pollRes.ok) continue;
        const pollData = await pollRes.json();
        if (pollData.status === 'completed') {
          finalVideoUrl = pollData.url || pollData.videoUrl || pollData.resultUrl || '';
          break;
        }
        if (pollData.status === 'failed') {
          throw new Error(pollData.error || pollData.message || `${label} generation failed.`);
        }
      } catch (pErr: any) {
        const errMsg = pErr instanceof Error ? pErr.message : String(pErr || '');
        if (errMsg && !errMsg.includes('fetch') && !errMsg.includes('network') && (errMsg.includes('failed') || errMsg.includes('flagged'))) {
          throw pErr;
        }
      }
    }
  }

  if (!finalVideoUrl) {
    throw new Error(`${label} generation timed out or returned no video URL.`);
  }
  return finalVideoUrl;
}

