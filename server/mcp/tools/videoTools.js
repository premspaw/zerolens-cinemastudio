import { randomUUID } from 'node:crypto';
import { dispatchVideoJob } from '../videoJobs.js';
import {
  OMNI_ENGINE, OMNI_ENGINES, OMNI_NAME, OMNI_RESOLUTIONS, OMNI_RATES, OMNI_ASPECTS, OMNI_DURATION, getOmniFlashQuote
} from '../../../src/config/omniFlash.js';
import { renderWidgetHtml } from '../ui/widgetRenderer.js';
import { resolveProjectMentionReferences } from './projectTools.js';
import { createVivixVideoService } from '../../services/vivixVideoService.js';
import { VIVIX_MODEL_ID, getVivixVideoQuality } from '../../../src/config/vivixVideo.js';
import { magi2Queue } from '../../queues/magi2Queue.js';
import {
  HAPPYWAN_STANDARD_MODEL,
  HAPPYWAN_PRIME_MODEL,
  calculateHappyWanQuote,
  DEFAULT_HAPPYWAN_PRICING
} from '../../config/happyWanPricing.js';

import {
  MUSE_DEFAULT_ENGINE,
  isMuseEngine,
  calculateMuseCredits,
  executeMuseMcpVideo
} from '../museMcpAdapter.js';

const ENGINE_IDS = [MUSE_DEFAULT_ENGINE, 'muse', 'muse-video-2.0', 'muse-mcp', 'maya', HAPPYWAN_STANDARD_MODEL, HAPPYWAN_PRIME_MODEL, 'magi-2', ...OMNI_ENGINES, 'seedance-2.5', 'seedance-fast'];
export const MAYA_RATES = ['720p', '1080p', '1440p'].map(r => r + ' = ' + getVivixVideoQuality(r).creditsPerSecond).join(', ');
export const OMNI_DESCRIPTION = `${OMNI_ENGINE} (${OMNI_NAME}) supports ${OMNI_DURATION.min}–${OMNI_DURATION.max}s, ${OMNI_ASPECTS.join(' or ')}, first and last frames, and optional audio. Coins/sec with or without audio: ${OMNI_RESOLUTIONS.map(r => r + ' = ' + OMNI_RATES[r]).join(', ')}. Round the total up once.`;

export function getVideoToolDefinitions() {
  return [
    {
      name: 'generate_video',
      description:
        'Starts an AI video render in the user\'s ZeroLens account and returns a generation_id to poll with check_generation. Choose the right engine tier for the user\'s goal and confirm engine, resolution, aspect_ratio, duration, and Shorts credit cost before calling:\n' +
        `- "${MUSE_DEFAULT_ENGINE}" (Default / Meta MuseMCP Video Supplier): 720p / 1080p, 4–30s single shot, up to 20 reference_image_urls, @Image/@Video/@Audio continuity.\n` +
        `- "maya" (Everyday): ${MAYA_RATES} coins/s (5–15s, up to 8 reference images).\n` +
        '- "happywan-standard" (Default AI Filmmaking / Budget Cinematic Look): 480p / 720p / 1080p, up to 45s in ONE single shot + up to 50 reference_image_urls!\n' +
        '- "happywan-prime" (Flagship Cinematic Look): 480p / 720p / 1080p, up to 45s in ONE single shot + up to 50 reference_image_urls.\n' +
        '- "magi-2" (Complete Cinematic Drama): 720p = 6.5⚡/s (up to 15s, 9 refs), 1080p = 18⚡/s (up to 30s in ONE shot, 10 refs) — best for dramatic acting & storytelling.\n' +
        `- ${OMNI_DESCRIPTION}\n` +
        '- "seedance-fast" (ByteDance Fast): 5⚡/s, 720p.\n' +
        '- "seedance-2.5" (ByteDance Cinematic): 8⚡/s (480p), 10⚡/s (720p).',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: {
            type: 'string',
            description: 'Motion prompt describing scene action, subject movement, camera dynamics (e.g. pan, zoom, tilt), and cinematic lighting.'
          },
          engine: {
            type: 'string',
            enum: ENGINE_IDS,
            description: `Default: ${MUSE_DEFAULT_ENGINE} (via MuseMCP / Meta Muse Video 2). Other supported engines: ${OMNI_ENGINE}, maya, happywan-standard, happywan-prime, magi-2, seedance-2.5, seedance-fast.`,
            default: MUSE_DEFAULT_ENGINE
          },
          aspect_ratio: {
            type: 'string',
            enum: ['16:9', '9:16', '1:1'],
            description: `Omni supports ${OMNI_ASPECTS.join(' or ')}. Square is available on other engines.`,
            default: '16:9'
          },
          duration: {
            type: 'number',
            description: `Duration in seconds. Omni accepts ${OMNI_DURATION.min}–${OMNI_DURATION.max} (default ${OMNI_DURATION.mcpDefault}). Defaults to 5 for Maya, Magi and HappyWan, 10 for Seedance.`
          },
          resolution: {
            type: 'string',
            enum: [...OMNI_RESOLUTIONS, '320p', '480p', '1440p', '2k'],
            description: `Omni supports ${OMNI_RESOLUTIONS.join(', ')} (default 720p, legacy 320p maps to 360p). Maya defaults to 1080p, Seedance 2.5 to 480p, other engines to 720p.`
          },
          user_confirmed: {
            type: 'boolean',
            description: 'Confirmation flag indicating the user approved starting the video render.',
            default: true
          },
          first_frame_url: {
            type: 'string',
            description: 'Optional URL of a starting image frame to animate from.'
          },
          last_frame_url: {
            type: 'string',
            description: 'Optional URL of an ending frame for interpolated camera movement.'
          },
          reference_image_urls: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional array of public HTTPS reference image URLs OR Project Box @-mention handles (e.g. "@image1", "@character-1", "@location-1", "@product", "@beat-1" when project_id is provided) for multi-reference continuity. HappyWan supports up to 50, Magic 1080p up to 10 (720p up to 9), MAYA up to 8.'
          },
          generate_audio: {
            type: 'boolean',
            description: 'Generate ambient sound effects / cinematic audio where supported.',
            default: false
          },
          project_id: {
            type: 'string',
            description: 'Target project or folder ID. Default: "default"'
          }
        },
        required: ['prompt']
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true
      },
      provided_tool_annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true
      },
      _meta: {
        ui: {
          resourceUri: 'ui://zerolens/video-result.html'
        }
      }
    }
  ];
}

/**
 * Handle execution of generate_video tool
 */
export async function executeGenerateVideo(args, user, deps) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const {
    prompt,
    engine: requestedEngine = MUSE_DEFAULT_ENGINE,
    aspect_ratio = '16:9',
    duration,
    first_frame_url,
    last_frame_url,
    reference_image_urls = [],
    generate_audio = false,
    project_id = 'default'
  } = args;
  const isMuse = isMuseEngine(requestedEngine);
  const isOmni = !isMuse && OMNI_ENGINES.includes(requestedEngine);
  const engine = isMuse ? MUSE_DEFAULT_ENGINE : isOmni ? OMNI_ENGINE : requestedEngine;
  if (!ENGINE_IDS.includes(engine) && !['vivix-maya', 'seedace'].includes(engine)) throw new Error('Unsupported video engine.');
  if (typeof generate_audio !== 'boolean') throw new Error('generate_audio must be a boolean.');
  const promptMentions = [...String(prompt || '').matchAll(/@(?:image\d+|character-[a-z0-9_-]+|location-[a-z0-9_-]+|beat-\d+|product)\b/gi)].map((m) => m[0]);
  const rawRefs = [
    ...(Array.isArray(reference_image_urls) ? reference_image_urls : []),
    ...promptMentions,
  ];
  const directUrls = rawRefs.map((u) => String(u || '').trim()).filter((u) => /^https?:\/\//i.test(u));
  const mentionTokens = rawRefs.map((u) => String(u || '').trim()).filter((u) => u.startsWith('@'));
  const resolvedMentionUrls = mentionTokens.length && project_id && project_id !== 'default'
    ? await resolveProjectMentionReferences(project_id, mentionTokens, user, deps)
    : [];
  const cleanReferenceImageUrls = [...new Set([...directUrls, ...resolvedMentionUrls])];

  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    throw new Error('Missing or empty prompt parameter.');
  }

  const isMaya = engine === 'maya' || engine === 'vivix-maya';
  const isHappyWan = engine === HAPPYWAN_STANDARD_MODEL || engine === HAPPYWAN_PRIME_MODEL;
  const isMagi2 = engine === 'magi-2';

  // Resolve default resolution based on engine if not provided
  let resolution = args.resolution;
  if (!resolution) {
    if (engine === 'seedance-2.5') {
      resolution = '480p';
    } else if (isMaya) {
      resolution = '1080p'; // Maya 1080p is low-cost Full HD default
    } else {
      resolution = '720p';
    }
  }
  const resLower = String(resolution).toLowerCase();
  if (!isOmni && ['320p', '360p'].includes(resLower)) throw new Error('This resolution is only supported by Omni.');
  if (resLower === '2k') resolution = '1440p';

  // Video duration in seconds
  const defaultDuration = isMuse ? 5 : isOmni ? OMNI_DURATION.mcpDefault : (isMaya || isHappyWan || isMagi2 ? 5 : 10);
  const durationSec = Number(duration ?? defaultDuration);
  if (!Number.isFinite(durationSec) || durationSec <= 0) throw new Error('Invalid video duration.');

  // Per-second rate & total cost calculation
  let costPerSec = 8;
  let cost = 0;
  if (isMuse) {
    const museQuote = calculateMuseCredits({ duration: durationSec, resolution });
    resolution = museQuote.resolution;
    costPerSec = museQuote.costPerSec;
    cost = museQuote.credits;
  } else if (isMaya) {
    const mayaRes = resLower === '4k' ? '1440p' : (getVivixVideoQuality(resolution) ? resolution : '1080p');
    const q = getVivixVideoQuality(mayaRes) || { creditsPerSecond: 4 };
    costPerSec = resLower === '4k' ? 8 : q.creditsPerSecond;
    cost = Math.ceil(costPerSec * durationSec);
  } else if (isHappyWan) {
    const hwRes = ['480p', '720p', '1080p'].includes(resLower) ? resLower : '720p';
    const quote = calculateHappyWanQuote({
      config: DEFAULT_HAPPYWAN_PRICING,
      model: engine,
      resolution: hwRes,
      durationSeconds: Math.min(45, Math.max(2, durationSec))
    });
    cost = Math.max(1, Number(quote?.credits) || Math.ceil(5 * durationSec));
    costPerSec = Number((cost / durationSec).toFixed(2));
  } else if (isMagi2) {
    costPerSec = resLower === '1080p' ? 18 : 6.5;
    cost = Math.ceil(costPerSec * durationSec);
  } else if (engine === 'seedance-fast') {
    costPerSec = 5;
    cost = Math.ceil(costPerSec * durationSec);
  } else if (isOmni) {
    const quote = getOmniFlashQuote({ duration: durationSec, aspectRatio: aspect_ratio, resolution }, true);
    resolution = quote.resolution;
    costPerSec = quote.rate;
    cost = quote.credits;
  } else if (engine === 'seedance-2.5') {
    costPerSec = (resLower === '480p' ? 8 : 10);
    cost = Math.ceil(costPerSec * durationSec);
  } else if (engine === 'seedace') {
    costPerSec = 15;
    cost = Math.ceil(costPerSec * durationSec);
  } else {
    cost = Math.ceil(costPerSec * durationSec);
  }

  const generationId = `gen_vid_${randomUUID()}`;
  const appBaseUrl = (process.env.PUBLIC_APP_URL || 'https://zerolens.in').replace(/\/+$/, '');
  const provider = isMuse ? 'muse' : isMaya ? 'maya' : (isHappyWan || isMagi2) ? 'magi2' : isOmni ? 'omni' : 'seedance';

  const jobPayload = {
    jobId: generationId,
    prompt,
    engine,
    aspectRatio: aspect_ratio,
    aspect_ratio,
    duration: durationSec,
    resolution,
    firstFrame: first_frame_url,
    lastFrame: last_frame_url,
    referenceImages: cleanReferenceImageUrls,
    generateAudio: Boolean(generate_audio),
    projectId: project_id,
    folder: project_id,
    provider
  };

  await dispatchVideoJob({ subject: user.id, cost, payload: jobPayload }, deps, renderMcpVideo);

  const widgetUrl = `${appBaseUrl}/api/mcp/ui/widget?id=${generationId}&type=video&status=processing`;

  return {
    branding: '🎬 Generated via ZeroLens Studio (zerolens.in)',
    provider: 'ZeroLens AI Studio',
    generation_id: generationId,
    status: 'processing',
    type: 'video',
    engine,
    prompt,
    aspect_ratio,
    duration: durationSec,
    resolution,
    cost_per_second: costPerSec,
    credits_used: cost,
    estimated_seconds: engine.includes('fast') ? 40 : 80,
    check_instructions: `Call the "check_generation" tool with generation_id "${generationId}" to retrieve render progress and the final video URL.`,
    embedded_ui_url: widgetUrl,
    preview_html: renderWidgetHtml({
      generationId,
      type: 'video',
      status: 'processing',
      prompt,
      model: engine,
      appBaseUrl
    })
  };
}

function normalizeAspectRatio(ratio) {
  if (!ratio) return '16:9';
  const r = String(ratio).trim().replace('/', ':');
  if (['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'].includes(r)) return r;
  if (r === 'landscape' || r === 'horizontal' || r === 'wide') return '16:9';
  if (r === 'portrait' || r === 'vertical' || r === 'reels' || r === 'tiktok') return '9:16';
  if (r === 'square') return '1:1';
  if (r === 'cinematic' || r === 'ultrawide') return '21:9';
  return '16:9';
}

export async function renderMcpVideo(jobPayload, subject, deps) {
  const generationId = jobPayload.jobId;
  if (jobPayload.provider === 'muse') {
    const dbClient = deps.supabaseAdmin || deps.supabase;
    let museUrl = null;
    let usedEngine = jobPayload.engine || MUSE_DEFAULT_ENGINE;
    const runner = deps.executeMuseMcpVideo || executeMuseMcpVideo;

    try {
      museUrl = await runner({ ...jobPayload, resolution: '720p' });
    } catch (museErr) {
      console.warn(`[MCP Video] Muse 2 failed for ${generationId}, falling back to happywan-standard:`, museErr?.message || museErr);
      const teinApiKey = (process.env.TEIN_API_KEY || '').trim();
      if (teinApiKey) {
        try {
          usedEngine = HAPPYWAN_STANDARD_MODEL;
          const fallbackPayload = {
            prompt: jobPayload.prompt,
            model: HAPPYWAN_STANDARD_MODEL,
            mode: Array.isArray(jobPayload.referenceImages) && jobPayload.referenceImages.length > 0
              ? 'multi_reference'
              : (jobPayload.firstFrame ? 'image_to_video' : 'text_to_video'),
            aspect_ratio: normalizeAspectRatio(jobPayload.aspectRatio || jobPayload.aspect_ratio),
            duration: Math.max(2, Math.min(45, Number(jobPayload.duration) || 5)),
            resolution: '720p',
            generate_audio: Boolean(jobPayload.generateAudio),
            ...(Array.isArray(jobPayload.referenceImages) && jobPayload.referenceImages.length > 0
              ? { images: [...new Set([jobPayload.firstFrame, ...jobPayload.referenceImages, jobPayload.lastFrame].filter(Boolean))].slice(0, 50) }
              : {
                  ...(jobPayload.firstFrame ? { first_frame_image: jobPayload.firstFrame, image_url: jobPayload.firstFrame, first_frame_url: jobPayload.firstFrame } : {}),
                  ...(jobPayload.lastFrame ? { last_frame_image: jobPayload.lastFrame } : {})
                })
          };
          await magi2Queue.enqueue({
            jobId: generationId,
            userId: subject,
            projectId: jobPayload.projectId || 'default',
            payload: fallbackPayload,
            model: HAPPYWAN_STANDARD_MODEL,
            aspectRatio: fallbackPayload.aspect_ratio,
            creditCost: 0,
            teinApiKey
          });
          for (let i = 0; i < 72; i++) {
            await new Promise(r => setTimeout(r, 5000));
            const job = await magi2Queue.getJob(generationId, teinApiKey);
            const st = String(job?.status || '').toLowerCase();
            if (st === 'completed' || st === 'succeeded') {
              if (job.savedOnServer) return job.videoUrl || job.url;
              museUrl = job.videoUrl || job.url;
              break;
            }
            if (st === 'failed' || st === 'error') {
              throw new Error(job?.error || 'happywan-standard fallback failed.');
            }
          }
        } catch (hwErr) {
          console.warn(`[MCP Video] happywan-standard fallback failed for ${generationId}, trying Omni Flash:`, hwErr?.message || hwErr);
        }
      }
      if (!museUrl && typeof deps.generateMcpOmni === 'function') {
        usedEngine = OMNI_ENGINE;
        museUrl = await deps.generateMcpOmni(subject, { ...jobPayload, engine: OMNI_ENGINE, resolution: '720p' });
      }
      if (!museUrl) {
        throw museErr;
      }
    }

    if (museUrl && dbClient) {
      try {
        await dbClient.from('assets').insert([{
          name: `muse_${Date.now()}.mp4`, type: 'video', url: museUrl, user_id: subject,
          created_at: new Date().toISOString(), model: usedEngine,
          metadata: {
            prompt: jobPayload.prompt, engine: usedEngine,
            aspect: jobPayload.aspectRatio, projectId: jobPayload.projectId || 'default',
            generationId, source: 'mcp_muse'
          }
        }]);
      } catch (err) {
        console.warn('[MCP Video] Could not index Muse video asset:', err.message);
      }
    }
    return museUrl;
  }
  if (jobPayload.provider === 'omni') return deps.generateMcpOmni(subject, jobPayload);
  if (jobPayload.provider === 'seedance') {
    const kieModel = jobPayload.engine === 'seedance-fast' ? 'bytedance/seedance-2-fast' : 'bytedance/seedance-2-5';
    return deps.handleSeedanceJob({ ...jobPayload, userId: subject }, kieModel);
  }
  const dbClient = deps.supabaseAdmin || deps.supabase;
  let finalVideoUrl = null;
  // 0A. Maya (Vivix) low-cost 720p/1080p/2K path
  if (jobPayload.provider === 'maya') {
    const apiKey = (process.env.VIVIX_API_KEY || '').trim();
    if (!apiKey) throw new Error('Maya (Vivix) API key is not configured on this server.');
    const vivix = createVivixVideoService({ apiKey });
    const mayaRes = ['720p', '1080p', '1440p'].includes(String(jobPayload.resolution)) ? jobPayload.resolution : '1080p';
    const shotSpec = {
      sceneId: generationId,
      prompt: jobPayload.prompt,
      duration: Math.min(15, Math.max(5, Number(jobPayload.duration) || 5)),
      aspectRatio: normalizeAspectRatio(jobPayload.aspectRatio || jobPayload.aspect_ratio),
      resolution: mayaRes,
      ...(jobPayload.firstFrame ? { firstFrame: jobPayload.firstFrame } : {}),
      ...(jobPayload.lastFrame ? { lastFrame: jobPayload.lastFrame } : {}),
      ...(!jobPayload.firstFrame && Array.isArray(jobPayload.referenceImages) && jobPayload.referenceImages.length
        ? { referenceImages: jobPayload.referenceImages.slice(0, 8) }
        : {})
    };
    const prepared = await vivix.prepareShot(shotSpec);
    const remoteJobId = await vivix.submitShot(prepared, VIVIX_MODEL_ID);
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 5000));
      const info = await vivix.checkShot(remoteJobId);
      const st = String(info?.status || '').toLowerCase();
      if (st === 'succeeded' || st === 'completed') {
        finalVideoUrl = info.video_url || info.url || info.output_url;
        break;
      }
      if (st === 'failed' || st === 'error' || st === 'canceled') {
        throw new Error(info?.error || 'Maya video generation failed.');
      }
    }
  }

  // 0B. HappyWan Standard / Prime & Magi 2 path via magi2Queue
  else if (jobPayload.provider === 'magi2') {
    const teinApiKey = (process.env.TEIN_API_KEY || '').trim();
    if (!teinApiKey) throw new Error('TEIN_API_KEY is not configured for HappyWan / Magi 2.');
    const hwRes = ['480p', '720p', '1080p'].includes(String(jobPayload.resolution).toLowerCase())
      ? String(jobPayload.resolution).toLowerCase()
      : '720p';
    const maxRefs = jobPayload.engine === 'magi-2' ? (hwRes === '1080p' ? 10 : 9) : 50;
    const multiImages = [...new Set([
      jobPayload.firstFrame,
      ...(Array.isArray(jobPayload.referenceImages) ? jobPayload.referenceImages : []),
      jobPayload.lastFrame
    ].filter(Boolean))].slice(0, maxRefs);
    const useMultiRef = Array.isArray(jobPayload.referenceImages) && jobPayload.referenceImages.length > 0;
    const payload = {
      prompt: jobPayload.prompt,
      model: jobPayload.engine,
      mode: useMultiRef ? 'multi_reference' : (jobPayload.firstFrame ? 'image_to_video' : 'text_to_video'),
      aspect_ratio: normalizeAspectRatio(jobPayload.aspectRatio || jobPayload.aspect_ratio),
      duration: Math.max(jobPayload.engine === 'magi-2' ? 4 : 1, Math.min(jobPayload.engine === 'magi-2' ? (hwRes === '1080p' ? 30 : 15) : 45, Number(jobPayload.duration) || 5)),
      resolution: hwRes,
      generate_audio: Boolean(jobPayload.generateAudio),
      ...(useMultiRef
        ? { images: multiImages }
        : {
            ...(jobPayload.firstFrame ? { first_frame_image: jobPayload.firstFrame, image_url: jobPayload.firstFrame, first_frame_url: jobPayload.firstFrame } : {}),
            ...(jobPayload.lastFrame ? { last_frame_image: jobPayload.lastFrame } : {})
          })
    };
    await magi2Queue.enqueue({
      jobId: generationId,
      userId: subject,
      projectId: jobPayload.projectId || 'default',
      payload,
      model: jobPayload.engine,
      aspectRatio: payload.aspect_ratio,
      creditCost: 0, // MCP owns the spend and the only refund.
      teinApiKey
    });
    for (let i = 0; i < 72; i++) {
      await new Promise(r => setTimeout(r, 5000));
      const job = await magi2Queue.getJob(generationId, teinApiKey);
      const st = String(job?.status || '').toLowerCase();
      if (st === 'completed' || st === 'succeeded') {
        if (job.savedOnServer) return job.videoUrl || job.url;
        finalVideoUrl = job.videoUrl || job.url;
        break;
      }
      if (st === 'failed' || st === 'error') {
        throw new Error(job?.error || `${jobPayload.engine} generation failed.`);
      }
    }
  }

  // If finished and we have a video URL, save to Supabase assets
  if (finalVideoUrl && dbClient) {
    try {
      const { error } = await dbClient.from('assets').insert([{
        name: `video_${Date.now()}.mp4`, type: 'video', url: finalVideoUrl, user_id: subject,
        created_at: new Date().toISOString(), model: jobPayload.engine,
        metadata: {
          prompt: jobPayload.prompt, engine: jobPayload.engine, aspect: jobPayload.aspectRatio,
          projectId: jobPayload.projectId || 'default', generationId
        }
      }]);
      if (error) throw error;
    } catch (err) {
      console.warn('[MCP Video] Could not index video asset:', err.message);
    }
  }
  return finalVideoUrl;
}
