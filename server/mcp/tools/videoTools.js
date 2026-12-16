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

export function getVideoToolDefinitions() {
  return [
    {
      name: 'generate_video',
      description:
        'Starts an AI video render in the user\'s ZeroLens account and returns a generation_id to poll with check_generation. Choose the right engine tier for the user\'s goal and confirm engine, resolution, aspect_ratio, duration, and Shorts credit cost before calling:\n' +
        '- "maya" (Low-Cost / Everyday Tier): cheapest 1080p! 720p = 2⚡/s, 1080p = 4⚡/s, 1440p/2K = 6⚡/s (5–15s, up to 8 reference images).\n' +
        '- "happywan-standard" (Default AI Filmmaking / Budget Cinematic Look): 480p / 720p / 1080p, up to 45s in ONE single shot + up to 50 reference_image_urls!\n' +
        '- "happywan-prime" (Flagship Cinematic Look): 480p / 720p / 1080p, up to 45s in ONE single shot + up to 50 reference_image_urls.\n' +
        '- "magi-2" (Complete Cinematic Drama): 720p = 6.5⚡/s (up to 15s, 9 refs), 1080p = 18⚡/s (up to 30s in ONE shot, 10 refs) — best for dramatic acting & storytelling.\n' +
        '- "omni-flash-1.1" (Google Gemini Omni Flash): 5⚡/s (6⚡/s with audio), 720p.\n' +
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
            enum: ['maya', 'happywan-standard', 'happywan-prime', 'magi-2', 'omni-flash-1.1', 'seedance-2.5', 'seedance-fast'],
            description: 'Video generation engine tier: "maya" (low-cost everyday & cheap 1080p), "happywan-standard" / "happywan-prime" (complete cinematic look), "magi-2" (complete cinematic drama), "omni-flash-1.1" (Google Gemini with audio), "seedance-2.5", "seedance-fast". Default: "maya"',
            default: 'maya'
          },
          aspect_ratio: {
            type: 'string',
            enum: ['16:9', '9:16', '1:1'],
            description: 'Video aspect ratio. "16:9" (Landscape/YouTube), "9:16" (Vertical/Instagram Reels/TikTok), "1:1" (Square). Default: "16:9"',
            default: '16:9'
          },
          duration: {
            type: 'number',
            description: 'Duration in seconds (e.g. 5, 8, 10). Default: 5 for maya/magi-2/happywan, 10 for omni/seedance.',
            default: 5
          },
          resolution: {
            type: 'string',
            enum: ['480p', '720p', '1080p', '1440p', '2k', '4k'],
            description: 'Resolution: maya supports 720p/1080p/1440p(2k)/4k (1080p is low cost); happywan supports 480p/720p/1080p; magi-2 supports 720p/1080p; omni/seedance default 720p or 480p.',
            default: '720p'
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
    engine = 'omni-flash-1.1',
    aspect_ratio = '16:9',
    duration = 10,
    first_frame_url,
    last_frame_url,
    reference_image_urls = [],
    generate_audio = false,
    project_id = 'default'
  } = args;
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
  if (resLower === '2k') resolution = '1440p';

  // Video duration in seconds
  const durationSec = Math.max(Number(duration) || (isMaya || isHappyWan || isMagi2 ? 5 : 10), 1);

  // Per-second rate & total cost calculation
  let costPerSec = 8;
  let cost = 0;
  if (isMaya) {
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
  } else if (engine.toLowerCase().includes('omni')) {
    costPerSec = resLower === '4k' ? 27 : (resLower === '1080p' ? 13 : ((resLower === '360p' || resLower === '320p') ? 2.7 : 8));
    cost = Math.ceil(costPerSec * durationSec);
  } else if (engine === 'seedance-2.5') {
    costPerSec = (resLower === '480p' ? 8 : 10);
    cost = Math.ceil(costPerSec * durationSec);
  } else if (engine === 'seedace') {
    costPerSec = 15;
    cost = Math.ceil(costPerSec * durationSec);
  } else {
    cost = Math.ceil(costPerSec * durationSec);
  }

  const {
    consumeCredits,
    supabaseAdmin,
    supabase,
    videoQueue,
    updateJobStatus
  } = deps;
  const dbClient = supabaseAdmin || supabase;

  // 1. Check user credit balance
  let currentBalance = 0;
  if (dbClient) {
    const { data: profile } = await dbClient
      .from('profiles')
      .select('shorts_balance, brand_voice')
      .eq('id', user.id)
      .maybeSingle();

    if (profile) {
      const fractional = profile.brand_voice?.fractional_shorts || 0;
      currentBalance = (profile.shorts_balance ?? 0) + fractional;
      if (currentBalance < cost) {
        throw new Error(`Insufficient Shorts credits. Current balance: ${currentBalance}, required: ${cost}.`);
      }
    }
  }

  // 2. Deduct credits server-side
  if (typeof consumeCredits === 'function') {
    try {
      await consumeCredits(user.id, cost, 'mcp_chatgpt_video_generation');
    } catch (creditErr) {
      throw new Error(`Credit verification failed: ${creditErr.message}`);
    }
  }

  const generationId = `gen_vid_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const appBaseUrl = (process.env.PUBLIC_APP_URL || 'https://zerolens.in').replace(/\/+$/, '');
  const isOmni = engine.toLowerCase().includes('omni');
  let targetKieModel = 'bytedance/seedance-2-5';
  if (engine === 'seedance-fast' || resolution === '480p') {
    targetKieModel = 'bytedance/seedance-2-fast';
  }

  const provider = isMaya ? 'maya' : (isHappyWan || isMagi2) ? 'magi2' : isOmni ? 'omni' : 'seedance';

  const jobPayload = {
    jobId: generationId,
    prompt,
    engine,
    targetModel: targetKieModel,
    aspectRatio: aspect_ratio,
    aspect_ratio,
    duration: durationSec,
    resolution,
    firstFrame: first_frame_url,
    lastFrame: last_frame_url,
    referenceImages: cleanReferenceImageUrls,
    generateAudio: Boolean(generate_audio),
    userId: user.id,
    projectId: project_id,
    folder: project_id,
    provider
  };

  // 3. Mark job as queued in tracking system
  if (typeof updateJobStatus === 'function') {
    await updateJobStatus(generationId, 'queued', {
      prompt,
      engine,
      aspect_ratio,
      userId: user.id,
      cost
    });
  }

  // 4. Enqueue into BullMQ or background runner
  if (videoQueue && typeof videoQueue.add === 'function') {
    try {
      await videoQueue.add('video-generation', { reqBody: jobPayload }, { jobId: generationId });
      console.log(`[MCP Video] Enqueued job ${generationId} in Redis BullMQ`);
    } catch (qErr) {
      console.warn('[MCP Video] Failed to add to BullMQ, falling back to background worker:', qErr.message);
      launchBackgroundVideoWorker(jobPayload, generationId, cost, user, deps);
    }
  } else {
    // Background execution with automatic status updates and refunds on failure
    launchBackgroundVideoWorker(jobPayload, generationId, cost, user, deps);
  }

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

/**
 * Fallback background runner when Redis/BullMQ worker is not running in separate process
 */
async function launchBackgroundVideoWorker(jobPayload, generationId, cost, user, deps) {
  const { updateJobStatus, supabaseAdmin, supabase } = deps;
  const dbClient = supabaseAdmin || supabase;

  // Run asynchronously without blocking tool return
  (async () => {
    try {
      if (typeof updateJobStatus === 'function') {
        await updateJobStatus(generationId, 'processing', { progress: 0.1 });
      }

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
          userId: user.id,
          projectId: jobPayload.projectId || 'default',
          payload,
          model: jobPayload.engine,
          aspectRatio: payload.aspect_ratio,
          creditCost: cost,
          teinApiKey
        });
        for (let i = 0; i < 72; i++) {
          await new Promise(r => setTimeout(r, 5000));
          const job = await magi2Queue.getJob(generationId, teinApiKey);
          const st = String(job?.status || '').toLowerCase();
          if (st === 'completed' || st === 'succeeded') {
            finalVideoUrl = job.videoUrl || job.url;
            break;
          }
          if (st === 'failed' || st === 'error') {
            throw new Error(job?.error || `${jobPayload.engine} generation failed.`);
          }
        }
      }

      // 1. Omni Flash 1.1 path (Google Gemini Omni Flash 1.1)
      else if (jobPayload.provider === 'omni' || jobPayload.engine.toLowerCase().includes('omni')) {
        const port = process.env.PORT || 3002;
        const appBaseUrl = (process.env.PUBLIC_APP_URL || 'https://zerolens.in').replace(/\/+$/, '');
        console.log(`[MCP Video Worker] Generating video with Google Gemini Omni Flash 1.1 on port ${port}...`);

        const omniPayload = {
          prompt: jobPayload.prompt,
          image: jobPayload.firstFrame || null,
          lastFrame: jobPayload.lastFrame || null,
          duration: Number(jobPayload.duration) || 6,
          aspect_ratio: normalizeAspectRatio(jobPayload.aspectRatio || jobPayload.aspect_ratio),
          resolution: jobPayload.resolution || '720p',
          generate_audio: Boolean(jobPayload.generateAudio),
          userId: user.id
        };

        let resp;
        const localUrl = `http://127.0.0.1:${port}/api/omni-i2v`;
        try {
          resp = await fetch(localUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(omniPayload)
          });
        } catch (fetchErr) {
          console.warn(`[MCP Video Worker] Local loopback failed (${localUrl}): ${fetchErr.message}, falling back to ${appBaseUrl}`);
          resp = await fetch(`${appBaseUrl}/api/omni-i2v`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(omniPayload)
          });
        }

        const data = await resp.json();
        const videoOutputUrl = data.videoUrl || data.url || data.resultUrl;
        if (!resp.ok || !videoOutputUrl) {
          throw new Error(data.error || data.message || `Omni Flash 1.1 generation failed with status ${resp.status}`);
        }
        finalVideoUrl = videoOutputUrl;
        console.log(`[MCP Video Worker] ✅ Omni Flash 1.1 render finished: ${finalVideoUrl}`);
      }

      // 2. Seedance path via Kie.ai
      else if (jobPayload.provider === 'seedance') {
        const arkApiKey = process.env.ARK_API_KEY;
        const kieApiKey = process.env.KIE_API_KEY;

        if (kieApiKey) {
          const input = {
            prompt: jobPayload.prompt,
            aspect_ratio: normalizeAspectRatio(jobPayload.aspectRatio || jobPayload.aspect_ratio),
            duration: Number(jobPayload.duration) || 5,
            resolution: jobPayload.resolution || '720p',
            generate_audio: Boolean(jobPayload.generateAudio)
          };
          if (jobPayload.firstFrame) input.first_frame_url = jobPayload.firstFrame;

          const resp = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${kieApiKey}` },
            body: JSON.stringify({ model: jobPayload.targetModel || 'bytedance/seedance-2-5', input })
          });
          const d = await resp.json();
          if (d.code !== 200 || !d.data?.taskId) {
            throw new Error(`Kie.ai task creation failed: ${d.msg || JSON.stringify(d)}`);
          }
          const taskId = d.data.taskId;

          if (taskId) {
            // Poll Kie.ai
            for (let i = 0; i < 60; i++) {
              await new Promise(r => setTimeout(r, 5000));
              const poll = await fetch(`https://api.kie.ai/api/v1/jobs/task?taskId=${taskId}`, {
                headers: { 'Authorization': `Bearer ${kieApiKey}` }
              });
              const pData = await poll.json();
              const st = pData.data?.status;
              if (st === 'succeed' || st === 'completed') {
                finalVideoUrl = pData.data?.videos?.[0]?.url || pData.data?.resultUrl;
                break;
              }
              if (st === 'failed' || st === 'error') {
                throw new Error(pData.data?.failMsg || 'Kie.ai render failed');
              }
              if (typeof updateJobStatus === 'function') {
                await updateJobStatus(generationId, 'processing', { progress: Math.min(0.15 + (i * 0.015), 0.9) });
              }
            }
          }
        }
      }

      // If finished and we have a video URL, save to Supabase assets
      if (finalVideoUrl) {
        if (dbClient) {
          try {
            await dbClient.from('assets').insert([{
              name: `video_${Date.now()}.mp4`,
              type: 'video',
              url: finalVideoUrl,
              user_id: user.id,
              created_at: new Date().toISOString(),
              model: jobPayload.engine || 'omni-flash-1.1',
              metadata: {
                prompt: jobPayload.prompt,
                engine: jobPayload.engine,
                aspect: jobPayload.aspectRatio,
                projectId: jobPayload.projectId || 'default',
                generationId
              }
            }]);
          } catch (dbErr) {
            console.warn('[MCP Video Worker] DB insert warning:', dbErr.message);
          }
        }

        if (typeof updateJobStatus === 'function') {
          await updateJobStatus(generationId, 'completed', { videoUrl: finalVideoUrl, url: finalVideoUrl });
        }
        console.log(`[MCP Video Worker] ✅ Completed job ${generationId}: ${finalVideoUrl}`);
      } else {
        throw new Error('Video generation reached maximum timeout without result URL.');
      }

    } catch (err) {
      console.error(`[MCP Video Worker] ❌ Job ${generationId} failed:`, err.message);
      if (typeof updateJobStatus === 'function') {
        await updateJobStatus(generationId, 'failed', null, err.message);
      }

      // Refund user credits on failure
      if (dbClient) {
        try {
          const { data: prof } = await dbClient.from('profiles').select('shorts_balance').eq('id', user.id).single();
          if (prof) {
            await dbClient.from('profiles').update({ shorts_balance: prof.shorts_balance + cost }).eq('id', user.id);
            await dbClient.from('shorts_transactions').insert([{
              user_id: user.id,
              amount: Math.round(cost),
              action_type: 'refund_mcp_chatgpt_video_generation',
              created_at: new Date().toISOString()
            }]);
            console.log(`[MCP Video Worker] 🔄 Refunded ${cost} credits to user ${user.id}`);
          }
        } catch (refErr) {
          console.warn('[MCP Video Worker] Refund error:', refErr.message);
        }
      }
    }
  })();
}
