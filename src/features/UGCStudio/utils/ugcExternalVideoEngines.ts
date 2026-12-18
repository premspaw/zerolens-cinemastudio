import { getApiUrl } from '../../../config/apiConfig';

export type UGCVideoEngineId =
  | 'muse-video-2'
  | 'omni-flash-1.2'
  | 'omni-flash'
  | 'magi-2'
  | 'montage';

export function isExternalUgcVideoEngine(engine?: string): boolean {
  return engine === 'muse-video-2' || engine === 'magi-2';
}

export function getUgcVideoSpendReason(engine?: string): string {
  if (engine === 'muse-video-2') return 'muse_video_2_generation';
  if (engine === 'magi-2') return 'studio_magi2_generation';
  return 'veo_fast';
}

export function getUgcVideoEngineLabel(engine?: string): string {
  if (engine === 'muse-video-2') return 'Muse Pro';
  if (engine === 'magi-2') return 'Magi 2';
  return 'Omni Flash 1.2';
}

export interface RunExternalUgcVideoParams {
  engine: string;
  prompt: string;
  firstFrame?: string;
  lockFirstFrame?: boolean;
  referenceImages?: string[];
  referenceImageRoles?: string[];
  referenceAudios?: string[];
  referenceVideos?: string[];
  previousVideoId?: string;
  language?: string;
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

function buildMuseVideoPrompt(
  basePrompt: string,
  imageRoles: string[],
  imageCount: number,
  audioCount: number,
  videoCount: number,
  hasPreviousVideo: boolean,
  durationSec = 15,
  isSilentAsmr = false,
  language = 'English'
): string {
  let text = String(basePrompt || '').trim();

  // Strip Omni-style heavy negative AUDIO MIX blocks so Muse receives clean positive prompting
  text = text.replace(/AUDIO MIX:[\s\S]*$/i, '').trim();

  // When cloning voice via @Audio1, remove voice adjectives that override the audio sample (Meta Muse Guide Sec 4)
  if (audioCount > 0) {
    text = text
      .replace(/\b(warm|deep|bright|raspy|husky|energetic|soft|breathy|baritone|tenor|soprano)\s+(voice|tone|vocal)\b/gi, 'voice')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  const hasExplicitImageTags = /@Image\d+/i.test(text);
  const hasExplicitVideoTag = /@Video\d+/i.test(text);
  const roleSentences: string[] = [];

  let personTag = '';
  let productTag = '';
  let stageTag = '';
  let startTag = '';
  const extraTags: string[] = [];

  if (imageCount > 0 && !hasExplicitImageTags) {
    for (let i = 0; i < imageCount; i++) {
      const tag = `@Image${i + 1}`;
      const role = imageRoles[i];
      if (role === 'person' && !personTag) personTag = tag;
      else if (role === 'product' && !productTag) productTag = tag;
      else if (role === 'stage' && !stageTag) stageTag = tag;
      else if (role === 'start' && !startTag) startTag = tag;
      else extraTags.push(tag);
    }
  }

  // Motion Control / Driving Video mode (@Video1): copy actor's motion & camera, swap face/product/stage
  if (videoCount > 0 && !hasExplicitVideoTag) {
    const swapParts: string[] = [];
    if (personTag) swapParts.push(`replace the actor in @Video1 with the creator from ${personTag}`);
    if (productTag) {
      swapParts.push(
        `replace the product in @Video1 with the exact product from ${productTag} (all lettering on ${productTag} is already printed before the shot begins and remains unchanged through movement)`
      );
    }
    const swapClause = swapParts.length > 0 ? ` ${swapParts.join(' and ')}.` : '';
    roleSentences.push(
      `Restyle @Video1, do not continue it. Recreate the exact body motion, hand gestures, facial energy, pacing, framing, and camera movement from @Video1.${swapClause}`
    );
    if (stageTag) {
      roleSentences.push(`The whole scene takes place in ${stageTag}.`);
    }
    if (extraTags.length > 0) {
      roleSentences.push(`Keep visual details consistent with ${extraTags.join(', ')}.`);
    }
  } else if (imageCount > 0 && !hasExplicitImageTags) {
    if (startTag) {
      roleSentences.push(`Open directly on ${startTag} and animate naturally forward.`);
    }
    if (personTag && productTag) {
      roleSentences.push(
        `The creator from ${personTag} holds and naturally demonstrates the exact product from ${productTag}. All lettering on the product from ${productTag} is already printed before the shot begins and remains unchanged through hand movement and camera motion.`
      );
    } else if (personTag) {
      roleSentences.push(`The creator from ${personTag} appears naturally on camera.`);
    } else if (productTag) {
      roleSentences.push(
        `Focus on the exact product from ${productTag}. All lettering on the product is already printed before the shot begins and remains unchanged through movement.`
      );
    }
    // Explicitly assign Stage as the setting so Muse never renders it as a wall poster (Meta Muse Guide Sec 3)
    if (stageTag) {
      roleSentences.push(`The whole scene takes place in ${stageTag}.`);
    }
    if (extraTags.length > 0) {
      roleSentences.push(`Keep visual details consistent with ${extraTags.join(', ')}.`);
    }
  }

  // Long single takes (20–30s): prevent accidental jump cuts unless cuts are requested (Meta Muse Guide Sec 2)
  const continuityHint =
    videoCount === 0 && durationSec >= 20 && !/\b(cut|cuts|montage|multi-shot|quick-cut)\b/i.test(text)
      ? 'One continuous shot, no cuts.'
      : '';

  // Bind cloned/selected voice @Audio1 cleanly to the speaker (Meta Muse Guide Sec 4)
  const langPhrase =
    !isSilentAsmr && language && language !== 'English'
      ? ` in natural ${language}`
      : '';
  const voiceSentence =
    audioCount > 0 && !/@Audio1\b/.test(text)
      ? `The creator speaks naturally${langPhrase} with the voice of @Audio1.`
      : langPhrase
        ? `The creator speaks naturally${langPhrase}.`
        : '';

  const previousSentence =
    hasPreviousVideo && !/previous video/i.test(text)
      ? 'Continue seamlessly from the previous video.'
      : '';

  // Clean concise sound constraints (Meta Muse Guide Sec 1)
  const soundConstraints: string[] = [];
  if (isSilentAsmr && !/\bno speech\b/i.test(text)) soundConstraints.push('No speech.');
  if (!/\bno music\b/i.test(text)) soundConstraints.push('No music.');

  return [
    previousSentence,
    continuityHint,
    ...roleSentences,
    voiceSentence,
    text,
    ...soundConstraints,
  ]
    .filter(Boolean)
    .join(' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export async function runUgcExternalVideoEngine(params: RunExternalUgcVideoParams): Promise<string> {
  const {
    engine,
    prompt,
    firstFrame,
    lockFirstFrame = false,
    referenceImages = [],
    referenceImageRoles = [],
    referenceAudios = [],
    referenceVideos = [],
    previousVideoId,
    language = 'English',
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
  const cleanVideos = Array.from(new Set(referenceVideos.filter(Boolean)));
  const resolvedRes = String(resolution || '720p').toLowerCase() === '1080p' ? '1080p' : '720p';
  const resolvedAspect = aspectRatio === '1:1' ? '1:1' : aspectRatio === '16:9' ? '16:9' : '9:16';
  const prefix = shotPrefix ? `${shotPrefix} · ` : '';

  if (engine === 'muse-video-2') {
    onProgress?.(`${prefix}✨ Directing UGC video with Meta Muse 2...`);
    const clampedDur = Math.max(4, Math.min(30, Math.round(Number(duration) || 15)));

    // Preserve exact role-to-index alignment for @Image1..@Image20
    const orderedImages: string[] = [];
    const orderedRoles: string[] = [];
    const seen = new Set<string>();

    if (firstFrame && !seen.has(firstFrame)) {
      seen.add(firstFrame);
      orderedImages.push(firstFrame);
      orderedRoles.push(lockFirstFrame ? 'start' : (referenceImageRoles[0] || 'person'));
    }

    cleanRefs.forEach((img, idx) => {
      if (!seen.has(img) && orderedImages.length < 20) {
        seen.add(img);
        orderedImages.push(img);
        const roleIdx = firstFrame ? idx + 1 : idx;
        orderedRoles.push(referenceImageRoles[roleIdx] || referenceImageRoles[idx] || 'ref');
      }
    });

    const isSilentAsmr = !generateAudio || /\bno speech\b|zero spoken words/i.test(prompt);
    const musePrompt = buildMuseVideoPrompt(
      prompt,
      orderedRoles,
      orderedImages.length,
      cleanAudios.length,
      cleanVideos.length,
      Boolean(previousVideoId),
      clampedDur,
      isSilentAsmr,
      language
    );

    const musePayload: Record<string, any> = {
      prompt: musePrompt,
      referenceImages: orderedImages,
      referenceAudios: cleanAudios.slice(0, 5),
      referenceVideos: cleanVideos.slice(0, 5),
      duration: clampedDur,
      aspectRatio: resolvedAspect,
      userId,
      creditCost,
    };
    if (previousVideoId) {
      musePayload.previousVideo = { video_id: previousVideoId };
    }

    const resp = await fetch(getApiUrl('/api/muse-video/generate'), {
      method: 'POST',
      headers,
      body: JSON.stringify(musePayload),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || 'Meta Muse 2 generation request failed.');
    }

    let finalVideoUrl = data.videoUrl || data.url || '';
    const jobId = data.jobId || data.metaVideoId;

    if (!finalVideoUrl && jobId) {
      const startTime = Date.now();
      const maxPollMs = 15 * 60 * 1000;
      while (!finalVideoUrl && Date.now() - startTime < maxPollMs) {
        await new Promise((r) => setTimeout(r, 8000));
        const elapsedSec = Math.round((Date.now() - startTime) / 1000);
        onProgress?.(`${prefix}🎬 Rendering Meta Muse 2 (${elapsedSec}s)...`);

        try {
          const pollRes = await fetch(getApiUrl(`/api/muse-video/status/${encodeURIComponent(jobId)}`), {
            headers,
          });
          if (!pollRes.ok) continue;
          const pollData = await pollRes.json();
          if (pollData.status === 'completed') {
            finalVideoUrl = pollData.videoUrl || pollData.url || '';
            break;
          }
          if (pollData.status === 'failed') {
            throw new Error(pollData.error || 'Meta Muse 2 generation failed.');
          }
        } catch (pErr: any) {
          const errMsg = pErr instanceof Error ? pErr.message : String(pErr || '');
          if (errMsg && !errMsg.includes('fetch') && !errMsg.includes('network') && (errMsg.includes('failed') || errMsg.includes('policy') || errMsg.includes('violat'))) {
            throw pErr;
          }
        }
      }
    }

    if (!finalVideoUrl) {
      throw new Error('Meta Muse 2 generation timed out or returned no video URL.');
    }
    return finalVideoUrl;
  }

  // Magi 2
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
