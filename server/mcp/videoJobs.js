import { createHmac, timingSafeEqual } from 'node:crypto';
import { getOAuthSecret } from './auth/oauthHandler.js';
import { emitMcpJobEvent } from './mcpLiveBus.js';

export const MCP_VIDEO_JOB = 'mcp-video-generation';
const TICKET_TTL = 3600;

// Purpose-bound authorization for exactly one prepaid job. This is never a
// website bearer token and is never accepted on any HTTP endpoint.
function videoMac(message) {
  return createHmac('sha256', getOAuthSecret()).update('mcp-video:v1:').update(message).digest();
}

function signVideoJob(work) {
  const message = JSON.stringify({ ...work, expires: Date.now() + TICKET_TTL * 1000 });
  return { message, signature: videoMac(message).toString('base64url') };
}

export async function dispatchVideoJob(work, deps, render) {
  const { subject, cost, payload } = work;
  const { jobId, prompt, engine, aspect_ratio } = payload;
  const { videoQueue, updateJobStatus, consumeCredits } = deps;
  let redis;
  if (videoQueue?.add) {
    try {
      redis = await videoQueue.client;
    } catch (err) {
      console.warn('[MCP Video] Redis unavailable, using local worker:', err.message);
    }
  }
  const ticket = redis?.status === 'ready' ? signVideoJob(work) : null;
  if (typeof deps.refundCredits !== 'function') throw new Error('Video billing is unavailable.');
  await updateJobStatus(jobId, 'queued', { prompt, engine, aspect_ratio, userId: subject, cost });
  try {
    await consumeCredits(subject, cost, 'mcp_chatgpt_video_generation', { jobId });
  } catch (error) {
    await updateJobStatus(jobId, 'failed', { userId: subject, cost: 0 }, error.message);
    throw error;
  }

  if (ticket) {
    try {
      await videoQueue.add(MCP_VIDEO_JOB, ticket, { jobId, attempts: 1 });
      return;
    } catch (err) {
      console.warn('[MCP Video] Queue submission failed:', err.message);
    }
    // A lost acknowledgement can leave a real job in Redis. Both runners
    // compete for the same atomic claim in that case.
    try {
      if (!await claimVideo(redis, jobId)) return;
    } catch (err) {
      // No queue acknowledgement and Redis is down. The verified caller
      // still owns this work; a delayed worker must also check queued state.
      console.warn('[MCP Video] Redis claim unavailable:', err.message);
    }
  }
  const task = runVideo(work, deps, render);
  task.catch(err => console.error('[MCP Video]', jobId, err.message));
}

function claimVideo(redis, jobId) {
  return redis.set(`mcp-video:claimed:${jobId}`, '1', 'EX', TICKET_TTL, 'NX');
}

export async function processMcpVideoJob(job, deps, render) {
  const { message, signature } = job.data;
  const mac = Buffer.from(signature || '', 'base64url');
  if (typeof message !== 'string' || mac.length !== 32 || !timingSafeEqual(videoMac(message), mac)) {
    throw new Error('Invalid MCP video authorization.');
  }
  const work = JSON.parse(message);
  if (!work.subject || work.payload.jobId !== job.id || work.expires <= Date.now()) {
    throw new Error('Invalid MCP video job.');
  }
  const status = await deps.getJobStatus(job.id);
  if (!status || status.userId !== work.subject || status.cost !== work.cost) {
    throw new Error('MCP video job owner or charge mismatch.');
  }
  if (status.state !== 'queued' || !await claimVideo(await deps.videoQueue.client, job.id)) return;
  return runVideo(work, deps, render);
}

async function runVideo({ payload, subject, cost }, deps, render) {
  const { jobId } = payload;
  const liveMeta = {
    jobId,
    tool: 'generate_video',
    type: 'video',
    prompt: payload.prompt || 'Cloud MCP video',
    model: payload.engine || 'Cloud MCP',
    aspect: payload.aspectRatio || payload.aspect_ratio || '16:9',
    projectId: payload.projectId || 'default',
  };
  let videoUrl;
  try {
    await deps.updateJobStatus(jobId, 'processing', { userId: subject, progress: 0.1 });
    emitMcpJobEvent(subject, 'processing', { ...liveMeta, status: 'generating', loading: true, progress: 15 });
    videoUrl = await render(payload, subject, deps);
    if (!videoUrl || !/^https?:\/\//i.test(videoUrl)) throw new Error('Video generation did not return a playable URL.');
  } catch (err) {
    let refunded = false;
    try {
      const refund = await deps.refundCredits(subject, cost, 'refund_mcp_chatgpt_video_generation', { jobId });
      refunded = refund === true || refund?.refunded === true || refund?.deduplicated === true;
    } catch (refundErr) {
      console.error('[MCP Video] Refund failed:', jobId, refundErr.message);
    }
    await deps.updateJobStatus(jobId, 'failed', { userId: subject, refunded }, err.message);
    emitMcpJobEvent(subject, 'failed', { ...liveMeta, status: 'failed', loading: false, error: err.message });
    throw err;
  }
  // A status-write failure after delivery must never trigger a second render or refund.
  await deps.updateJobStatus(jobId, 'completed', { userId: subject, progress: 1, videoUrl, url: videoUrl });
  emitMcpJobEvent(subject, 'completed', { ...liveMeta, status: 'completed', loading: false, url: videoUrl, urls: [videoUrl] });
  return { videoUrl };
}
