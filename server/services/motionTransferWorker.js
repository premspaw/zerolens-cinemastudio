import { isMotionApi, usesFullMotionClip } from '../config/motionTransferModels.js';
/**
 * ZeroLens Motion Transfer Studio — 6-Stage Async Pipeline Worker
 *
 * Stages:
 *   1. uploading            -> Archive untouched source video + photos to R2
 *   2. depth_and_vision     -> Parallel Depth/Motion Guide + Vertex Video Vision + Subject Forensics
 *   3. preparing_references -> Parallel Nano Banana 2 Character Sheet + Clean/Location Plates
 *   4. compiling_prompt     -> Jimp Contact Sheet + Vertex Seedance 2.5 Director Brief
 *   5. rendering            -> Persist Idempotency-Key & task_id -> Topview Seedance 2.5 / Fast
 *   6. restoring_audio      -> Local FFmpeg lossless source audio remux -> R2 CDN export
 */

import fs from 'fs';
import path from 'path';
import os from 'os';
import dns from 'node:dns/promises';
import { randomUUID } from 'node:crypto';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';
import { Jimp } from 'jimp';
import { isPrivateIp } from '../utils/safeProxy.js';
import {
  MOTION_TRANSFER_ENGINES,
  getMotionTransferModelMap,
  getMotionTransferOutputDuration,
  getKeyframeTimestampsForDuration,
} from '../config/motionTransferModels.js';
import { createMotionTransferAdapter } from './motionTransferAdapter.js';
import {
  computeFileSha256,
  detectVideoShots,
  extractFrameAt,
  sliceShotClip,
  assembleShotsWithAudio,
} from './motionShotDecompiler.js';
import { globalMotionTransferQueue } from './motionTransferQueue.js';

if (ffmpegStatic) ffmpeg.setFfmpegPath(ffmpegStatic);
if (ffprobeStatic?.path) ffmpeg.setFfprobePath(ffprobeStatic.path);

const SCRATCH_ROOT = path.join(os.tmpdir(), 'zerolens-motion-transfer');
const JOBS_DISK_DIR = path.join(SCRATCH_ROOT, '_jobs');
fs.mkdirSync(SCRATCH_ROOT, { recursive: true });
fs.mkdirSync(JOBS_DISK_DIR, { recursive: true });

function saveJobToDisk(job) {
  if (!job?.id) return;
  try {
    const safeId = String(job.id).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId) return;
    const { _localFinalPath, ...serializable } = job;
    fs.writeFileSync(path.join(JOBS_DISK_DIR, `${safeId}.json`), JSON.stringify(serializable), 'utf8');
  } catch (_) {}
}

function loadJobFromDisk(jobId) {
  if (!jobId) return null;
  try {
    const safeId = String(jobId).replace(/[^a-zA-Z0-9_-]/g, '');
    const filePath = path.join(JOBS_DISK_DIR, `${safeId}.json`);
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function listJobsFromDisk(userId, limit = 15) {
  try {
    if (!fs.existsSync(JOBS_DISK_DIR)) return [];
    const files = fs.readdirSync(JOBS_DISK_DIR).filter((f) => f.endsWith('.json'));
    const items = [];
    for (const f of files) {
      try {
        const parsed = JSON.parse(fs.readFileSync(path.join(JOBS_DISK_DIR, f), 'utf8'));
        if (parsed && (!userId || parsed.user_id === userId)) items.push(parsed);
      } catch (_) {}
    }
    return items
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
      .slice(0, limit);
  } catch {
    return [];
  }
}

// In-memory cache backed by Supabase `motion_transfer_jobs` table when available
const jobsCache = new Map();
const CONCURRENT_SHOT_RENDERS = Math.max(1, parseInt(process.env.MT_CONCURRENT_SHOT_RENDERS || '3', 10));

/**
 * Runs an array of async worker functions with bounded concurrency (`limit`).
 */
async function mapWithConcurrency(items, limit, workerFn) {
  const results = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await workerFn(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

/**
 * Builds a clean, shot-scoped director prompt by extracting ONLY the motion beats
 * overlapping `[shot.start, shot.end]` (shifted to `0.0s -> shot.duration`), preventing
 * Shot 3 from trying to perform Shot 1's actions.
 */
function buildShotScopedPrompt(job, shot, shotIdx, totalShots) {
  const allBeats = Array.isArray(job.motion_analysis?.beats) ? job.motion_analysis.beats : [];
  const overlapping = allBeats.filter(
    (b) => Number(b.end_sec) > shot.start + 0.05 && Number(b.start_sec) < shot.end - 0.05
  );

  const beatLines = overlapping.length
    ? overlapping
        .map((b) => {
          const relStart = Math.max(0, Number(b.start_sec) - shot.start).toFixed(1);
          const relEnd = Math.min(shot.duration, Number(b.end_sec) - shot.start).toFixed(1);
          return `${relStart}-${relEnd}s: [${b.framing || 'medium'}] ${b.body_mechanics || ''} ${b.hand_and_prop_action || ''} Camera: ${b.camera_move || 'match @Video1'}. Physics: ${b.secondary_physics || 'natural'}.`;
        })
        .join(' ')
    : `0.0-${shot.duration.toFixed(1)}s: Follow the exact body motion, pose timing, and camera trajectory of @Video1.`;

  const lockSummary = job.subject_forensics?.identity_lock
    ? [
        job.subject_forensics.identity_lock.facial_structure_and_features,
        job.subject_forensics.identity_lock.hair,
        job.subject_forensics.identity_lock.wardrobe_or_surface,
        job.subject_forensics.identity_lock.product_label_and_finish,
      ]
        .filter((v) => v && v !== 'N/A')
        .join('; ')
    : '';

  const modeLead =
    job.mode === 'object_swap'
      ? `Using @Video1 as base footage and @Image1 as the locked starting frame, REPLACE only the target object with @Image2 (${lockSummary}). Keep actor, hands, lighting, and background identical to @Video1.`
      : `Start from @Image1 (exact locked starting frame for Shot ${shotIdx + 1}/${totalShots}), lock subject identity strictly to @Image2 (${lockSummary}), and follow the exact choreography and camera path of @Video1.`;

  const lightingNote = job.motion_analysis?.lighting_profile?.key_direction
    ? ` Lighting: ${job.motion_analysis.lighting_profile.key_direction}, ${job.motion_analysis.lighting_profile.color_temp || 'natural'}.`
    : '';
  const briefNote = job.creative_brief ? ` Creative note: ${job.creative_brief}.` : '';

  return `${modeLead} ${beatLines}${lightingNote}${briefNote}`.trim();
}

/**
 * Probe video duration, dimensions, fps, and audio presence using ffprobe.
 */
export function probeVideoFile(videoPath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(videoPath, (err, metadata) => {
      if (err) return reject(new Error(`ffprobe failed: ${err.message}`));
      const streams = metadata?.streams || [];
      const vStream = streams.find((s) => s.codec_type === 'video');
      if (!vStream) return reject(new Error('No video stream found in uploaded file.'));

      const hasAudio = streams.some((s) => s.codec_type === 'audio');
      const duration = Number(vStream.duration) || Number(metadata?.format?.duration);
      if (!Number.isFinite(duration) || duration <= 0) return reject(new Error('Invalid video duration.'));
      const width = Number(vStream.width || 0);
      const height = Number(vStream.height || 0);

      let aspectRatio = '9:16';
      if (width > 0 && height > 0) {
        const ratio = width / height;
        if (ratio >= 1.5) aspectRatio = '16:9';
        else if (ratio >= 0.92 && ratio <= 1.08) aspectRatio = '1:1';
        else if (ratio >= 0.75 && ratio < 0.92) aspectRatio = '4:5';
        else aspectRatio = '9:16';
      }

      resolve({
        duration: Number(duration.toFixed(2)),
        width,
        height,
        hasAudio,
        aspectRatio,
      });
    });
  });
}

function extractKeyframe(videoPath, timestampSec, outPath) {
  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .seekInput(Math.max(0, Number(timestampSec) || 0))
      .frames(1)
      .outputOptions(['-q:v', '2'])
      .output(outPath)
      .on('end', () => resolve(outPath))
      .on('error', reject)
      .run();
  });
}

// Inspect each decoded frame before encoding. Bound the model context to one peak per second.
export function scanMotionFrames(videoPath, outPath, hasAudio) {
  return new Promise((resolve, reject) => {
    const peaks = new Map();
    let frameCount = 0;
    let time = 0;
    let peakDb = null;
    ffmpeg(videoPath, { timeout: 180 })
      .inputOptions(['-xerror'])
      .outputOptions([
        '-map 0:v:0', '-vsync 0',
        "-vf scale='min(640,iw)':'min(640,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p,signalstats,metadata=print:key=lavfi.signalstats.YDIF",
        ...(hasAudio ? ['-map 0:a:0', '-af volumedetect'] : ['-an']),
        ...(outPath ? ['-c:v libx264', '-preset veryfast', '-crf 24', '-maxrate 1800k', '-bufsize 1800k', '-c:a aac', '-b:a 96k'] : ['-f null']),
      ])
      .output(outPath || '-')
      .on('stderr', line => {
        const stamp = line.match(/pts_time:([\d.e+-]+)/);
        if (stamp) time = Number(stamp[1]);
        const diff = line.match(/lavfi\.signalstats\.YDIF=([\d.e+-]+)/);
        if (diff) {
          const change = Number(diff[1]);
          const second = Math.floor(time);
          if (!peaks.has(second) || peaks.get(second).change < change) {
            peaks.set(second, { time: +time.toFixed(4), change: +change.toFixed(4) });
          }
          frameCount++;
        }
        const volume = line.match(/max_volume: ([-\d.]+) dB/);
        if (volume) peakDb = Number(volume[1]);
      })
      .on('end', () => {
        if (!frameCount) return reject(new Error('No video frames could be analyzed.'));
        resolve({ frameCount, peakDb, peaks: [...peaks.values()] });
      })
      .on('error', reject)
      .run();
  });
}

/**
 * Restore the source soundtrack; motion-reference engines trim the export to the requested duration.
 */
export async function restoreSourceAudioLossless(generatedMp4, sourceMp4, outMp4, hasAudio, durationSec) {
  const audioCodec = hasAudio ? await new Promise((resolve, reject) =>
    ffmpeg.ffprobe(sourceMp4, (err, meta) => err ? reject(err) :
      resolve(meta.streams.find(stream => stream.codec_type === 'audio')?.codec_name))
  ) : null;
  return new Promise((resolve, reject) => {
    const command = ffmpeg().input(generatedMp4);
    if (hasAudio) command.input(sourceMp4);
    command.outputOptions([
        '-map', '0:v:0',
        ...(hasAudio ? ['-map 1:a:0'] : ['-an']),
        ...(durationSec
          ? ['-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-pix_fmt', 'yuv420p']
          : ['-c:v', 'copy']),
        ...(hasAudio ? (audioCodec === 'aac' ? ['-c:a copy'] : ['-c:a aac', '-b:a 192k']) : []),
        ...(durationSec ? ['-t', String(durationSec)] : []),
        '-movflags', '+faststart',
      ])
      .output(outMp4)
      .on('end', () => resolve(outMp4))
      .on('error', reject)
      .run();
  });
}

function getShotExportDimensions(job) {
  const width = job.source_meta?.width || 1080;
  const height = job.source_meta?.height || 1920;
  if (job.engine !== 'gemini_omni') return { width, height };

  const scale = Math.min(1, 720 / Math.min(width, height), 1280 / Math.max(width, height));
  return { width: Math.floor(width * scale), height: Math.floor(height * scale) };
}

/**
 * Tiles up to 6 reference buffers onto an obsidian contact sheet for the Prompt Compiler.
 */
async function buildContactSheetBuffer(buffers) {
  const valid = buffers.filter(Boolean).slice(0, 6);
  if (valid.length === 0) return null;

  const images = [];
  for (const buf of valid) {
    try {
      const img = await Jimp.read(buf);
      images.push(img);
    } catch {
      // skip unreadable image
    }
  }
  if (images.length === 0) return null;

  const cellW = 384;
  const cellH = 384;
  const cols = Math.min(3, images.length);
  const rows = Math.ceil(images.length / cols);
  const canvas = new Jimp({ width: cols * cellW, height: rows * cellH, color: 0x0a0a0bff });

  images.forEach((img, idx) => {
    img.scaleToFit({ w: cellW - 12, h: cellH - 12 });
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const x = c * cellW + Math.floor((cellW - img.width) / 2);
    const y = r * cellH + Math.floor((cellH - img.height) / 2);
    canvas.composite(img, x, y);
  });

  return canvas.getBuffer('image/jpeg', { quality: 88 });
}

export function createMotionTransferWorker(deps = {}) {
  const { supabaseAdmin, storageService, refundCredits, consumeCredits } = deps;

  async function uploadToR2OrGcs(buffer, objectKey, contentType) {
    if (storageService?.uploadToGCS) {
      return await storageService.uploadToGCS(buffer, objectKey, contentType);
    }
    throw new Error('Storage service (R2/GCS) is not configured.');
  }

  const adapter = createMotionTransferAdapter({ uploadToR2OrGcs });

  async function persistJob(job) {
    job.updated_at = new Date().toISOString();
    jobsCache.set(job.id, { ...job });
    saveJobToDisk(job);

    if (supabaseAdmin) {
      try {
        const dbRow = {
          id: job.id,
          user_id: job.user_id,
          mode: job.mode,
          engine: job.engine,
          status: job.status,
          stage: job.stage,
          aspect_ratio: job.aspect_ratio,
          resolution: job.resolution,
          duration_sec: job.duration_sec,
          creative_brief: job.creative_brief,
          source_meta: job.source_meta,
          source_video_url: job.source_video_url,
          depth_video_url: job.depth_video_url,
          motion_analysis: job.motion_analysis,
          subject_forensics: job.subject_forensics,
          character_sheets: job.character_sheets,
          environment_plates: job.environment_plates,
          compiled_prompt: job.compiled_prompt,
          render_idempotency_key: job.render_idempotency_key,
          render_task_id: job.render_task_id,
          raw_render_url: job.raw_render_url,
          final_export_url: job.final_export_url,
          credits_charged: job.credits_charged,
          credits_refunded: job.credits_refunded,
          model_snapshot: job.model_snapshot,
          error: job.error,
          updated_at: job.updated_at,
        };
        await supabaseAdmin.from('motion_transfer_jobs').upsert(dbRow, { onConflict: 'id' });
      } catch (err) {
        console.warn('[MOTION-TRANSFER-DB] Non-fatal upsert warning:', err.message);
      }
    }
    // Mirror job metadata to R2 so Stage-5 retry & Remix Gallery survive Cloud Run cold starts & restarts
    if (storageService?.uploadToGCS && job?.user_id && job?.id) {
      try {
        const { _localFinalPath, ...serializable } = job;
        await storageService.uploadToGCS(
          Buffer.from(JSON.stringify(serializable), 'utf8'),
          `users/${job.user_id}/motion-transfer/jobs/${job.id}.json`,
          'application/json'
        );
        // Also maintain a per-user R2 index so listUserJobs survives container restarts even without Supabase
        const existingIndex = listJobsFromDisk(job.user_id, 20);
        const mergedIndex = [
          serializable,
          ...existingIndex.filter((item) => item?.id && item.id !== job.id),
        ].slice(0, 20);
        await storageService.uploadToGCS(
          Buffer.from(JSON.stringify(mergedIndex), 'utf8'),
          `users/${job.user_id}/motion-transfer/jobs/_index.json`,
          'application/json'
        );
      } catch (_) {}
    }
  }

  async function getJob(jobId, userId = null) {
    if (jobsCache.has(jobId)) {
      return jobsCache.get(jobId);
    }
    const diskJob = loadJobFromDisk(jobId);
    if (diskJob) {
      jobsCache.set(jobId, diskJob);
      return diskJob;
    }
    if (supabaseAdmin) {
      try {
        const { data } = await supabaseAdmin
          .from('motion_transfer_jobs')
          .select('*')
          .eq('id', jobId)
          .maybeSingle();
        if (data) {
          jobsCache.set(jobId, data);
          saveJobToDisk(data);
          return data;
        }
      } catch (err) {
        console.warn('[MOTION-TRANSFER-DB] Read warning:', err.message);
      }
    }
    // Fallback: hydrate from per-user R2 job backup when userId is known
    if (userId && jobId) {
      try {
        const cdnBase = (process.env.R2_PUBLIC_URL || 'https://cdn.zerolens.in').replace(/\/+$/, '');
        const r2Resp = await fetch(`${cdnBase}/users/${encodeURIComponent(userId)}/motion-transfer/jobs/${encodeURIComponent(jobId)}.json`, {
          signal: AbortSignal.timeout(8000),
        });
        if (r2Resp.ok) {
          const r2Job = await r2Resp.json();
          if (r2Job?.id) {
            jobsCache.set(jobId, r2Job);
            saveJobToDisk(r2Job);
            return r2Job;
          }
        }
      } catch (_) {}
    }
    return null;
  }

  async function listUserJobs(userId, limit = 15) {
    if (supabaseAdmin) {
      try {
        const { data } = await supabaseAdmin
          .from('motion_transfer_jobs')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(limit);
        if (Array.isArray(data) && data.length > 0) return data;
      } catch (err) {
        console.warn('[MOTION-TRANSFER-DB] List warning:', err.message);
      }
    }
    const diskJobs = listJobsFromDisk(userId, limit);
    if (diskJobs.length > 0) {
      diskJobs.forEach((j) => {
        if (!jobsCache.has(j.id)) jobsCache.set(j.id, j);
      });
      return diskJobs;
    }
    const memJobs = Array.from(jobsCache.values())
      .filter((j) => j.user_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, limit);
    if (memJobs.length > 0) return memJobs;

    // Fallback: hydrate per-user job list from R2 index after Cloud Run container restart
    if (userId) {
      try {
        const cdnBase = (process.env.R2_PUBLIC_URL || 'https://cdn.zerolens.in').replace(/\/+$/, '');
        const r2Resp = await fetch(`${cdnBase}/users/${encodeURIComponent(userId)}/motion-transfer/jobs/_index.json`, {
          signal: AbortSignal.timeout(8000),
        });
        if (r2Resp.ok) {
          const r2List = await r2Resp.json();
          if (Array.isArray(r2List) && r2List.length > 0) {
            r2List.forEach((j) => {
              if (j?.id) {
                jobsCache.set(j.id, j);
                saveJobToDisk(j);
              }
            });
            return r2List.slice(0, limit);
          }
        }
      } catch (_) {}
    }
    return [];
  }

  async function safeRefundJob(job, reason) {
    if (!job || job.credits_refunded || !job.credits_charged || job.credits_charged <= 0) return;
    try {
      if (typeof refundCredits === 'function') {
        await refundCredits(job.user_id, job.credits_charged, reason);
      } else if (typeof consumeCredits === 'function') {
        await consumeCredits(job.user_id, -job.credits_charged, reason);
      }
      job.credits_refunded = true;
    } catch (err) {
      console.warn('[MOTION-TRANSFER-REFUND] Failed to refund Shorts:', err.message);
    }
  }

  function getJobDir(jobId) {
    const dir = path.join(SCRATCH_ROOT, jobId);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  async function prepareShotReference(job, sourcePath, shot, shotIndex) {
    const fileName = `shot_${shotIndex}_src_with_audio.mp4`;
    const localPath = path.join(getJobDir(job.id), fileName);
    await sliceShotClip(sourcePath, shot.start, shot.duration, localPath);
    const url = await uploadToR2OrGcs(
      fs.readFileSync(localPath),
      `motion-transfer/temp/${job.id}/${fileName}`,
      'video/mp4'
    );
    shot.sourceClipUrl = url;
    return { localPath, url };
  }

  /**
   * Topview / Seedance enforces a strict 20 MB per-media-URL fetch limit
   * ("Unable to fetch media: use a public HTTPS URL without redirects, up to 20 MB").
   * If a driving reference video exceeds 18 MB, transcode a crisp 720p H.264 proxy
   * sized safely under ~15 MB and upload it to R2, while keeping the untouched
   * original `localSource` for lossless audio restoration in Stage 6.
   */
  async function ensureProviderSafeVideoUrl({
    job,
    localVideoPath,
    referenceVideoUrl,
    durationSec,
    maxBytes = 18 * 1024 * 1024,
    maxDurationSec,
  }) {
    if (!referenceVideoUrl) return referenceVideoUrl;
    const validatePublicHttpsUrl = (url, label) => {
      if (typeof url !== 'string' || !url.trim()) {
        throw new Error(`${label} did not return a URL.`);
      }
      let parsed;
      try {
        parsed = new URL(url.trim());
      } catch {
        throw new Error(`${label} returned an invalid media URL.`);
      }
      if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) {
        throw new Error(`${label} must be a public HTTPS URL.`);
      }
      return url.trim();
    };
    const validatedReferenceUrl = validatePublicHttpsUrl(referenceVideoUrl, 'Reference video');
    const jobDir = getJobDir(job.id);
    const proxyId = randomUUID();
    let srcPath = localVideoPath && fs.existsSync(localVideoPath) ? localVideoPath : null;
    let fileBytes = srcPath ? fs.statSync(srcPath).size : 0;
    let downloadedPath = null;

    if (!fileBytes) {
      try {
        const headRes = await fetch(validatedReferenceUrl, { method: 'HEAD', signal: AbortSignal.timeout(15000) });
        const len = headRes.ok ? Number(headRes.headers.get('content-length')) : 0;
        if (Number.isFinite(len) && len > 0) fileBytes = len;
      } catch (_) {}
    }

    if (!maxDurationSec && fileBytes > 0 && fileBytes <= maxBytes) {
      return validatedReferenceUrl;
    }

    if (!srcPath) {
      const dlPath = path.join(jobDir, `ref_dl_${proxyId}.mp4`);
      try {
        const dlRes = await fetch(validatedReferenceUrl, { signal: AbortSignal.timeout(120000) });
        if (!dlRes.ok) throw new Error(`HTTP ${dlRes.status}`);
        const buf = Buffer.from(await dlRes.arrayBuffer());
        if (!maxDurationSec && buf.length <= maxBytes) return validatedReferenceUrl;
        fs.writeFileSync(dlPath, buf);
        srcPath = dlPath;
        downloadedPath = dlPath;
        fileBytes = buf.length;
      } catch (err) {
        throw new Error(`Could not verify or download the reference video before provider submission: ${err?.message || err}`);
      }
    }

    const safeDur = Math.max(4, Math.min(45, Number(durationSec) || Number(job?.source_meta?.duration) || 10));
    // Target ~14.5 MB total so even VBR peaks + MP4 atoms stay well below Topview's 20 MB ceiling
    const targetBytes = 14.5 * 1024 * 1024;
    const audioKbps = 96;
    const targetVideoKbps = Math.max(700, Math.min(5500, Math.floor((targetBytes * 8) / safeDur / 1000) - audioKbps));
    const proxyName = `driving_ref_under20mb_${proxyId}.mp4`;
    const compressedPath = path.join(jobDir, proxyName);

    try {
      await new Promise((resolve, reject) => {
        const cmd = ffmpeg(srcPath)
          .outputOptions([
            "-vf scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2",
            '-c:v libx264',
            '-preset fast',
            '-pix_fmt yuv420p',
            `-b:v ${targetVideoKbps}k`,
            `-maxrate ${Math.round(targetVideoKbps * 1.15)}k`,
            `-bufsize ${Math.round(targetVideoKbps * 2)}k`,
            '-map 0:v:0',
            ...(maxDurationSec
              ? ['-an', '-r 30', `-t ${Math.max(1, Number((maxDurationSec - 0.08).toFixed(2)))}`]
              : ['-map 0:a:0?', '-c:a aac', `-b:a ${audioKbps}k`]),
            '-movflags +faststart',
          ]);
        cmd
          .output(compressedPath)
          .on('end', resolve)
          .on('error', reject)
          .run();
      });

      const compressedBuf = fs.readFileSync(compressedPath);
      if (compressedBuf.length > maxBytes) {
        throw new Error(`Compressed reference video is still too large (${(compressedBuf.length / 1024 / 1024).toFixed(2)} MB; limit ${(maxBytes / 1024 / 1024).toFixed(0)} MB).`);
      }
      const uploadedProxyUrl = await uploadToR2OrGcs(
        compressedBuf,
        `motion-transfer/temp/${job.id}/${proxyName}`,
        'video/mp4'
      );
      const safeProxyUrl = validatePublicHttpsUrl(uploadedProxyUrl, 'Uploaded reference proxy');
      console.log(
        `[MOTION-TRANSFER] Prepared reference video (${(fileBytes / 1024 / 1024).toFixed(2)} MB -> ${(compressedBuf.length / 1024 / 1024).toFixed(2)} MB) for provider upload.`
      );
      return safeProxyUrl;
    } catch (compErr) {
      throw new Error(`Could not prepare a provider-safe reference video: ${compErr?.message || compErr}`);
    } finally {
      try { if (fs.existsSync(compressedPath)) fs.unlinkSync(compressedPath); } catch (_) {}
      try { if (downloadedPath && fs.existsSync(downloadedPath)) fs.unlinkSync(downloadedPath); } catch (_) {}
    }
  }

  async function renderOneClipToFile({
    job,
    engine,
    resolution,
    prompt,
    referenceImageUrls,
    referenceVideoPath,
    referenceVideoUrl,
    durationSec,
    outMp4Path,
    existingTaskId = '',
    onTaskId = null,
  }) {
    const models = getMotionTransferModelMap();
    const engineSpec = MOTION_TRANSFER_ENGINES[engine] || MOTION_TRANSFER_ENGINES.seedance_pro;
    const clampedImages = referenceImageUrls.filter(Boolean).slice(0, engineSpec.maxReferenceImages);

    if (engine === 'muse_2') {
      const { videoBuffer, rawRenderUrl, taskId, provider } = await adapter.renderWithMuse2({
        modelSlug: models.renderMuse,
        prompt,
        referenceImageUrls: clampedImages,
        referenceVideoPath: referenceVideoPath && fs.existsSync(referenceVideoPath) ? referenceVideoPath : null,
        referenceVideoUrl,
        durationSec: getMotionTransferOutputDuration(engine, durationSec),
        aspectRatio: job.aspect_ratio === 'auto' ? job.source_meta?.aspectRatio : job.aspect_ratio,
        existingTaskId,
        onTaskId: async (tid, providerName) => onTaskId?.(tid, tid, providerName),
      });
      if (taskId && typeof onTaskId === 'function') await onTaskId(taskId, taskId, provider || 'meta-muse-2');
      fs.writeFileSync(outMp4Path, videoBuffer);
      return { rawRenderUrl, taskId, provider: provider || 'meta-muse-2' };
    }

    if (engine === 'magi_2') {
      const safeRefVideoUrl = await ensureProviderSafeVideoUrl({
        job,
        localVideoPath: referenceVideoPath,
        referenceVideoUrl,
        durationSec,
      });
      const { videoBuffer, rawRenderUrl, taskId } = await adapter.renderWithMagi2({
        modelSlug: models.renderMagi2,
        prompt,
        referenceImageUrls: clampedImages,
        referenceVideoUrl: safeRefVideoUrl,
        durationSec: Math.max(4, Math.min(resolution === '720p' ? 15 : 30, Math.round(durationSec || 5))),
        resolution,
        aspectRatio: job.aspect_ratio,
        generateAudio: true,
      });
      if (taskId && typeof onTaskId === 'function') await onTaskId(taskId, taskId);
      fs.writeFileSync(outMp4Path, videoBuffer);
      return { rawRenderUrl, taskId };
    }

    if (isMotionApi(engine)) {
      const safeRefVideoUrl = await ensureProviderSafeVideoUrl({
        job,
        localVideoPath: referenceVideoPath,
        referenceVideoUrl,
        durationSec,
      });
      const { videoBuffer, rawRenderUrl, taskId, provider } = await adapter.renderWithHappyWanStandard({
        job,
        prompt,
        referenceImageUrls: clampedImages,
        referenceVideoUrl: safeRefVideoUrl,
        durationSec: Math.max(4, Math.min(engineSpec.maxDurationSec, Math.round(durationSec || 5))),
        resolution,
        aspectRatio: job.aspect_ratio,
        existingTaskId,
        existingTaskProvider: job.render_provider || 'tein',
        onTaskId: async (taskId, providerName) => onTaskId?.(taskId, taskId, providerName),
      });
      if (taskId && typeof onTaskId === 'function') await onTaskId(taskId, taskId, provider || 'tein');
      fs.writeFileSync(outMp4Path, videoBuffer);
      return { rawRenderUrl, taskId, provider: provider || 'tein' };
    }

    if (engine === 'gemini_omni') {
      const { videoBuffer } = await adapter.renderWithGeminiOmni({
        modelSlug: models.renderOmni,
        prompt,
        referenceImageUrls: clampedImages,
        referenceVideoPath: referenceVideoPath && fs.existsSync(referenceVideoPath) ? referenceVideoPath : null,
        referenceVideoUrl,
        durationSec,
        aspectRatio: job.aspect_ratio,
      });
      fs.writeFileSync(outMp4Path, videoBuffer);
      return { rawRenderUrl: '', taskId: '' };
    }

    if (engine === 'vivix_film') {
      const safeRefVideoUrl = existingTaskId ? undefined : await ensureProviderSafeVideoUrl({
        job,
        localVideoPath: referenceVideoPath,
        referenceVideoUrl,
        durationSec,
        maxDurationSec: engineSpec.maxDurationSec,
      });
      const { taskId, videoUrl } = await adapter.renderWithVivix({
        prompt,
        referenceImageUrls: clampedImages,
        referenceVideoUrl: safeRefVideoUrl,
        durationSec: getMotionTransferOutputDuration(engine, durationSec),
        resolution,
        aspectRatio: job.aspect_ratio === 'auto' ? job.source_meta?.aspectRatio : job.aspect_ratio,
        mode: job.mode,
        existingTaskId,
        onTaskId,
      });
      const parsedVideoUrl = new URL(videoUrl);
      const resolvedIps = await dns.lookup(parsedVideoUrl.hostname, { all: true });
      if (!resolvedIps?.length || resolvedIps.some(({ address }) => isPrivateIp(address))) {
        throw new Error('Vivix returned a blocked media URL.');
      }
      const response = await fetch(videoUrl, { redirect: 'error', signal: AbortSignal.timeout(120000) });
      if (!response.ok) throw new Error(`Could not download Film output (HTTP ${response.status}).`);
      const video = Buffer.from(await response.arrayBuffer());
      if (!video.length) throw new Error('Vivix returned an empty Film output.');
      fs.writeFileSync(outMp4Path, video);
      return { rawRenderUrl: videoUrl, taskId };
    }

    const modelSlug = engine === 'seedance_lite' ? models.renderLite : models.renderPro;
    let taskId = existingTaskId;

    if (!taskId) {
      // Seedance / Topview strictly rejects any media URL > 20 MB with HTTP 400.
      const safeRefVideoUrl = await ensureProviderSafeVideoUrl({
        job,
        localVideoPath: referenceVideoPath,
        referenceVideoUrl,
        durationSec,
      });
      const idempKey = randomUUID();
      const submitted = await adapter.submitTopviewOmniRender({
        modelSlug,
        prompt,
        referenceImageUrls: clampedImages,
        referenceVideoUrl: safeRefVideoUrl,
        durationSec: Math.max(4, Math.min(engineSpec.maxDurationSec, Math.round(durationSec || 5))),
        resolution,
        aspectRatio: job.aspect_ratio,
        idempotencyKey: idempKey,
      });
      taskId = submitted.taskId;
      if (typeof onTaskId === 'function') await onTaskId(taskId, idempKey);
    }

    const { videoUrl: rawRenderUrl } = await adapter.pollTopviewPrediction({ taskId });
    const dlResp = await fetch(rawRenderUrl, { signal: AbortSignal.timeout(180000) });
    if (!dlResp.ok) throw new Error(`Failed to download rendered video (HTTP ${dlResp.status})`);
    fs.writeFileSync(outMp4Path, Buffer.from(await dlResp.arrayBuffer()));
    return { rawRenderUrl, taskId };
  }

  async function runRenderAndAudioStage(job, sourcePath) {
    const jobDir = getJobDir(job.id);
    const rawMp4Path = path.join(jobDir, 'raw_render.mp4');
    const finalMp4Path = path.join(jobDir, 'final_export.mp4');

    let localSource = sourcePath;
    if (!localSource || !fs.existsSync(localSource)) {
      localSource = path.join(jobDir, 'source_restored.mp4');
      if (job.source_video_url) {
        const srcResp = await fetch(job.source_video_url, { signal: AbortSignal.timeout(120000) });
        if (srcResp.ok) fs.writeFileSync(localSource, Buffer.from(await srcResp.arrayBuffer()));
      }
    }

    const shots = Array.isArray(job.source_meta?.shots) ? job.source_meta.shots : [];
    const isFilm = job.engine === 'vivix_film';
    const usesOriginalMotionReference = isFilm || usesFullMotionClip(job.engine);
    const isMultiShot = shots.length > 1 && !usesOriginalMotionReference;

    // Stage 5: Render (single-shot fast path OR multi-shot exact-cut pipeline)
    job.stage = 'rendering';
    job.status = 'running';
    await persistJob(job);

    if (!isMultiShot) {
      const drivingVideoUrl = usesOriginalMotionReference ? job.source_video_url : job.depth_video_url || job.source_video_url;
      const firstLock = shots[0]?.swappedFirstFrameUrl ? [shots[0].swappedFirstFrameUrl] : [];
      const allImages = [
        ...firstLock,
        ...(Array.isArray(job.character_sheets) ? job.character_sheets : []),
        ...(Array.isArray(job.environment_plates) ? job.environment_plates : []),
      ];

      const { rawRenderUrl, provider: renderProvider } = await renderOneClipToFile({
        job,
        engine: job.engine,
        resolution: job.resolution,
        prompt: job.compiled_prompt,
        referenceImageUrls: allImages,
        referenceVideoPath: drivingVideoUrl === job.source_video_url ? localSource : null,
        referenceVideoUrl: drivingVideoUrl,
        durationSec: job.duration_sec,
        outMp4Path: rawMp4Path,
        existingTaskId: job.render_task_id,
        onTaskId: async (tid, idempKey, provider = 'tein') => {
          job.render_task_id = tid;
          job.render_idempotency_key = idempKey;
          job.render_provider = provider;
          await persistJob(job);
        },
      });
      if (renderProvider) job.render_provider = renderProvider;
      if (rawRenderUrl) job.raw_render_url = rawRenderUrl;
      for (const shot of shots) shot.status = 'completed';
      if (shots.length === 1) {
        shots[0].renderedUrl = rawRenderUrl || '';
      }
      await persistJob(job);

      // Stage 6: Lossless source soundtrack restoration
      job.stage = 'restoring_audio';
      await persistJob(job);

      const hasAudio = Boolean(job.source_meta?.hasAudio);
      await restoreSourceAudioLossless(rawMp4Path, localSource, finalMp4Path, hasAudio, usesOriginalMotionReference
        ? getMotionTransferOutputDuration(job.engine, job.duration_sec)
        : undefined);
    } else {
      // Multi-shot exact-cut remake: parallel shot rendering (up to 3 shots concurrently) + shot-scoped beat slicing
      const shotEntries = await mapWithConcurrency(shots, CONCURRENT_SHOT_RENDERS, async (shot, i) => {
        shot.status = 'rendering';
        await persistJob(job);

        const shotReference = await prepareShotReference(job, localSource, shot, i);

        const shotImages = [
          ...(shot.swappedFirstFrameUrl ? [shot.swappedFirstFrameUrl] : []),
          ...(Array.isArray(job.character_sheets) ? job.character_sheets : []),
          ...(Array.isArray(job.environment_plates) ? job.environment_plates : []),
        ];

        const scopedPrompt = buildShotScopedPrompt(job, shot, i, shots.length);
        const edit = job.source_meta?.regeneratePrompt;
        const shotPrompt = edit
          ? `${scopedPrompt}\n\nApply these revised directions wherever they concern this shot: ${edit}`
          : scopedPrompt;
        shot.scopedPrompt = shotPrompt;

        const shotRenderedPath = path.join(jobDir, `shot_${i}_rendered.mp4`);
        const { rawRenderUrl, taskId } = await renderOneClipToFile({
          job,
          engine: job.engine,
          resolution: job.resolution,
          prompt: shotPrompt,
          referenceImageUrls: shotImages,
          referenceVideoPath: shotReference.localPath,
          referenceVideoUrl: shotReference.url,
          durationSec: Math.max(4, Math.ceil(shot.duration)),
          outMp4Path: shotRenderedPath,
          existingTaskId: shot.renderTaskId || '',
          onTaskId: async (tid) => {
            shot.renderTaskId = tid;
            await persistJob(job);
          },
        });

        shot.status = 'completed';
        shot.renderTaskId = taskId || shot.renderTaskId;
        shot.renderedUrl =
          rawRenderUrl ||
          (await uploadToR2OrGcs(
            fs.readFileSync(shotRenderedPath),
            `motion-transfer/temp/${job.id}/shot_${i}_rendered.mp4`,
            'video/mp4'
          ));
        await persistJob(job);

        return {
          index: i,
          duration: shot.duration,
          renderedPath: shotRenderedPath,
        };
      });

      // Stage 6: Exact-cut fit_speed() timeline assembly + lossless audio restore
      job.stage = 'restoring_audio';
      await persistJob(job);

      await assembleShotsWithAudio({
        shotEntries,
        sourcePath: localSource,
        workDir: jobDir,
        outPath: finalMp4Path,
        ...getShotExportDimensions(job),
        fps: 30,
        hasAudio: Boolean(job.source_meta?.hasAudio),
      });
    }

    const finalBuffer = fs.readFileSync(finalMp4Path);
    const finalUrl = await uploadToR2OrGcs(
      finalBuffer,
      `users/${job.user_id}/motion-transfer/${job.id}_final.mp4`,
      'video/mp4'
    );

    job.final_export_url = finalUrl;
    job._localFinalPath = finalMp4Path;
    job.stage = 'completed';
    job.status = 'completed';
    await persistJob(job);

    // Also register final video in user's Supabase assets table so it appears in Assets Library
    if (supabaseAdmin && job.user_id && finalUrl) {
      try {
        await supabaseAdmin.from('assets').insert({
          user_id: job.user_id,
          type: 'video',
          url: finalUrl,
          prompt: (job.compiled_prompt || job.creative_brief || 'Motion Transfer Video').slice(0, 500),
          engine: job.engine || 'seedance_pro',
          aspect_ratio: job.aspect_ratio || 'auto',
          folder: 'motion-transfer',
          category: 'generation',
          created_at: new Date().toISOString(),
        });
      } catch (_) {}
    }
  }

  async function enqueueFullPipeline({
    job,
    sourcePath,
    characterFiles,
    character2Files = [],
    locationFiles,
    locationBrief,
    isCharacterSheet = false,
  }) {
    await persistJob(job);

    // Enqueue onto BullMQ + Redis (with automatic in-memory concurrency fallback)
    await globalMotionTransferQueue.enqueue(
      job.id,
      { type: 'full-pipeline', userId: job.user_id, mode: job.mode, engine: job.engine },
      async () => {
      const models = getMotionTransferModelMap();
      const jobDir = getJobDir(job.id);

      try {
        // Stage 1: Archive untouched source video + photos to R2
        job.status = 'running';
        job.stage = 'uploading';
        await persistJob(job);

        const sourceBuf = fs.readFileSync(sourcePath);
        const existingShots = Array.isArray(job.source_meta?.shots) && job.source_meta.shots.length > 0
          ? job.source_meta.shots
          : null;
        const [sourceSha256, detectedShots, uploadedSourceUrl] = await Promise.all([
          job.source_meta?.sha256 ? Promise.resolve(job.source_meta.sha256) : computeFileSha256(sourcePath),
          existingShots ? Promise.resolve(existingShots) : detectVideoShots(sourcePath, job.source_meta.duration),
          uploadToR2OrGcs(
            sourceBuf,
            `users/${job.user_id}/motion-transfer/${job.id}/source.mp4`,
            'video/mp4'
          ),
        ]);
        job.source_video_url = uploadedSourceUrl;
        job.source_meta = {
          ...job.source_meta,
          sha256: sourceSha256,
          shots: detectedShots.map((s) => ({
            status: 'pending',
            swappedFirstFrameUrl: '',
            renderedUrl: '',
            renderTaskId: '',
            ...s,
          })),
        };
        console.log(`[MOTION-TRANSFER] Job ${job.id}: Detected ${detectedShots.length} shot(s) (sha256=${sourceSha256.slice(0, 10)}).`);

        const uploadedCharUrls = await Promise.all(
          characterFiles.map((f, idx) =>
            uploadToR2OrGcs(
              f.buffer,
              `users/${job.user_id}/motion-transfer/${job.id}/char_${idx}.jpg`,
              f.mimetype || 'image/jpeg'
            )
          )
        );

        const uploadedChar2Urls = await Promise.all(
          character2Files.map((f, idx) =>
            uploadToR2OrGcs(
              f.buffer,
              `users/${job.user_id}/motion-transfer/${job.id}/char2_${idx}.jpg`,
              f.mimetype || 'image/jpeg'
            )
          )
        );

        const uploadedLocUrls = await Promise.all(
          locationFiles.map((f, idx) =>
            uploadToR2OrGcs(
              f.buffer,
              `users/${job.user_id}/motion-transfer/${job.id}/loc_${idx}.jpg`,
              f.mimetype || 'image/jpeg'
            )
          )
        );
        await persistJob(job);

        // Stage 2: Parallel Depth/Motion Guide + Vertex Video Vision + Subject Photo Forensics
        job.stage = 'depth_and_vision';
        await persistJob(job);

        const proxyPath = sourceBuf.length > 14 * 1024 * 1024 ? path.join(jobDir, 'vision_proxy.mp4') : null;
        const frameScan = await scanMotionFrames(sourcePath, proxyPath, job.source_meta.hasAudio);
        job.source_meta.frameScan = frameScan;
        const visionVideoBuf = proxyPath ? fs.readFileSync(proxyPath) : sourceBuf;

        const taggedAssetsSummary = [
          '@Video (source motion/camera reference)',
          characterFiles.length > 0 ? `@Person (${characterFiles.length} photo${characterFiles.length > 1 ? 's' : ''})` : null,
          character2Files.length > 0 ? `@Person2 (${character2Files.length} photo${character2Files.length > 1 ? 's' : ''})` : null,
          locationFiles.length > 0 || locationBrief ? `@Location (${locationFiles.length} photo${locationFiles.length !== 1 ? 's' : ''}${locationBrief ? `, "${locationBrief}"` : ''})` : null,
          job.mode === 'object_swap' ? `@Object (${characterFiles.length} photo${characterFiles.length > 1 ? 's' : ''})` : null,
        ].filter(Boolean).join(', ');

        const [guideRes, motionAnalysis, subjectForensics, subjectForensics2] = await Promise.all([
          adapter.extractMotionGuideVideo({
            sourceVideoUrl: job.source_video_url,
            mode: job.mode,
            depthWorkerUrl: job.engine === 'vivix_film' ? '' : models.depthWorkerUrl,
            jobId: job.id,
          }),
          adapter.analyzeSourceVideo({
            frameScan,
            videoBuffer: visionVideoBuf,
            mimeType: 'video/mp4',
            mode: job.mode,
            durationSec: job.source_meta.duration,
            creativeBrief: job.creative_brief,
            taggedAssets: taggedAssetsSummary,
            model: models.videoVision,
          }),
          characterFiles.length > 0
            ? adapter.inspectSubjectPhotos({
                imageItems: characterFiles.map((f) => ({ buffer: f.buffer, mimeType: f.mimetype || 'image/jpeg' })),
                mode: job.mode,
                creativeBrief: job.creative_brief,
                model: models.subjectInspector,
              })
            : Promise.resolve(null),
          character2Files.length > 0
            ? adapter.inspectSubjectPhotos({
                imageItems: character2Files.map((f) => ({ buffer: f.buffer, mimeType: f.mimetype || 'image/jpeg' })),
                mode: 'motion_transfer',
                creativeBrief: job.creative_brief,
                model: models.subjectInspector,
              })
            : Promise.resolve(null),
        ]);

        job.depth_video_url = guideRes.depthVideoUrl;
        job.source_meta = { ...job.source_meta, guideType: guideRes.guideType };
        job.motion_analysis = motionAnalysis;
        job.subject_forensics = subjectForensics;
        if (subjectForensics2) job.subject_forensics_2 = subjectForensics2;
        await persistJob(job);

        // Stage 3: Parallel Reference Plate Preparation (Character Sheet + Clean/Location Plates)
        job.stage = 'preparing_references';
        await persistJob(job);

        const primaryIdx = Math.max(
          0,
          Math.min(characterFiles.length - 1, Number(subjectForensics?.best_primary_index) || 0)
        );
        const detectedSheetIdx =
          subjectForensics?.is_already_character_sheet &&
          Number.isInteger(subjectForensics?.character_sheet_index) &&
          subjectForensics.character_sheet_index >= 0 &&
          subjectForensics.character_sheet_index < characterFiles.length
            ? subjectForensics.character_sheet_index
            : null;
        const alreadyHasSheet = Boolean(isCharacterSheet || detectedSheetIdx !== null);
        const sheetIdx = detectedSheetIdx !== null ? detectedSheetIdx : primaryIdx;
        const primaryPhotoUrl = uploadedCharUrls[primaryIdx];
        const contactBuffers = [];

        if (alreadyHasSheet) {
          console.log(`[MOTION-TRANSFER] Job ${job.id}: Using uploaded character sheet directly (skipping Stage 3a regeneration).`);
          job.source_meta = { ...job.source_meta, skippedCharacterSheetGen: true };
        }

        const sheetPromise = (alreadyHasSheet || characterFiles.length === 0)
          ? Promise.resolve(null)
          : adapter
              .generateCharacterSheet({
                imageItems: characterFiles.map((f) => ({ buffer: f.buffer, mimeType: f.mimetype || 'image/jpeg' })),
                mode: job.mode,
                identityLock: subjectForensics?.identity_lock,
                model: models.characterSheetGen,
                jobId: job.id,
              })
              .catch((err) => {
                console.warn('[MOTION-TRANSFER] Character sheet fallback to primary uploaded photos:', err.message);
                return null;
              });

        const sheet2Promise = character2Files.length === 0
          ? Promise.resolve(null)
          : adapter
              .generateCharacterSheet({
                imageItems: character2Files.map((f) => ({ buffer: f.buffer, mimeType: f.mimetype || 'image/jpeg' })),
                mode: 'motion_transfer',
                identityLock: subjectForensics2?.identity_lock,
                model: models.characterSheetGen,
                jobId: `${job.id}_c2`,
              })
              .catch((err) => {
                console.warn('[MOTION-TRANSFER] Character 2 sheet fallback to uploaded photos:', err.message);
                return null;
              });

        const platePromises = [];
        if (job.mode === 'location_swap' && uploadedLocUrls.length > 0) {
          job.environment_plates = uploadedLocUrls;
          locationFiles.slice(0, 3).forEach((f) => contactBuffers.push(f.buffer));
        } else if (job.mode === 'object_swap') {
          // Direct V2V preserves original actor, hands, and background cleanly
          job.environment_plates = [];
        } else {
          const timestamps = getKeyframeTimestampsForDuration(
            job.source_meta.duration,
            motionAnalysis?.clean_plate_timestamps
          );
          const resolvedRatio = job.aspect_ratio === 'auto' ? job.source_meta.aspectRatio : job.aspect_ratio;
          for (let i = 0; i < timestamps.length; i++) {
            const kfPath = path.join(jobDir, `kf_${i}.jpg`);
            await extractKeyframe(sourcePath, timestamps[i], kfPath);
            const kfBuf = fs.readFileSync(kfPath);
            platePromises.push(
              adapter
                .generateEnvironmentPlate({
                  keyframeBuffer: kfBuf,
                  keyframeMimeType: 'image/jpeg',
                  mode: job.mode,
                  lighting: motionAnalysis?.lighting,
                  locationBrief,
                  aspectRatio: resolvedRatio,
                  model: models.environmentPlateEd,
                  jobId: job.id,
                  index: i,
                })
                .catch((err) => {
                  console.warn(`[MOTION-TRANSFER] Env plate ${i} skipped:`, err.message);
                  return null;
                })
            );
          }
        }

        const [sheetResult, sheet2Result, ...plateResults] = await Promise.all([sheetPromise, sheet2Promise, ...platePromises]);

        // Keep original close-up face photo FIRST for each character, paired with their 3-view turnaround sheet,
        // and track exact manifest labels so both Character 1 and Character 2 bind cleanly in video prompts.
        const finalCharSheets = [];
        const charSheetLabels = [];
        const pushCharRef = (url, label) => {
          if (!url || finalCharSheets.includes(url)) return;
          finalCharSheets.push(url);
          charSheetLabels.push(label);
        };

        const char1Prefix = character2Files.length > 0 ? 'Character 1 (first/left performer) — ' : '';
        if (primaryPhotoUrl) {
          pushCharRef(primaryPhotoUrl, `${char1Prefix}User uploaded original close-up face & subject reference photo (primary facial likeness lock)`);
          contactBuffers.push(characterFiles[primaryIdx].buffer);
        }
        if (alreadyHasSheet && uploadedCharUrls[sheetIdx]) {
          pushCharRef(uploadedCharUrls[sheetIdx], `${char1Prefix}3-view turnaround character/object reference sheet (body & wardrobe lock)`);
          if (sheetIdx !== primaryIdx) contactBuffers.unshift(characterFiles[sheetIdx].buffer);
        } else if (sheetResult?.url) {
          pushCharRef(sheetResult.url, `${char1Prefix}3-view turnaround character/object reference sheet (body & wardrobe lock)`);
          contactBuffers.unshift(sheetResult.buffer);
        }
        // Include up to 1 extra distinct user angle for Character 1
        uploadedCharUrls.forEach((u) => {
          if (finalCharSheets.length < 3) {
            pushCharRef(u, `${char1Prefix}User uploaded secondary close-up reference photo`);
          }
        });

        // Character 2 (second/right performer) — kept strictly separate from Character 1
        const primary2Idx = character2Files.length > 0
          ? Math.max(0, Math.min(character2Files.length - 1, Number(subjectForensics2?.best_primary_index) || 0))
          : 0;
        const primary2PhotoUrl = uploadedChar2Urls[primary2Idx];
        if (primary2PhotoUrl) {
          pushCharRef(primary2PhotoUrl, 'Character 2 (second/right performer) — User uploaded original close-up face & subject reference photo (primary facial likeness lock)');
          contactBuffers.push(character2Files[primary2Idx].buffer);
        }
        if (sheet2Result?.url) {
          pushCharRef(sheet2Result.url, 'Character 2 (second/right performer) — 3-view turnaround character reference sheet (body & wardrobe lock)');
          contactBuffers.push(sheet2Result.buffer);
        }
        uploadedChar2Urls.forEach((u) => {
          if (finalCharSheets.length < 6) {
            pushCharRef(u, 'Character 2 (second/right performer) — User uploaded secondary close-up reference photo');
          }
        });
        job.character_sheets = finalCharSheets;

        if (platePromises.length > 0) {
          const validPlates = plateResults.filter((r) => r?.url);
          job.environment_plates = validPlates.map((r) => r.url);
          validPlates.forEach((r) => contactBuffers.push(r.buffer));
        }

        // Stage 3c: Per-Shot Swapped First-Frame Keyframe Lock (rea-video / capsule-cinema pattern)
        const resolvedRatioForLock = job.aspect_ratio === 'auto' ? job.source_meta.aspectRatio : job.aspect_ratio;
        const charLockInputs = characterFiles.length > 0
          ? [
              { buffer: characterFiles[primaryIdx].buffer, mimeType: characterFiles[primaryIdx].mimetype || 'image/jpeg' },
              ...(sheetResult?.buffer
                ? [{ buffer: sheetResult.buffer, mimeType: sheetResult.mimeType || 'image/png' }]
                : characterFiles.filter((_, idx) => idx !== primaryIdx).slice(0, 1).map((f) => ({ buffer: f.buffer, mimeType: f.mimetype || 'image/jpeg' }))),
            ]
          : [];
        const char2LockInputs = character2Files.length > 0
          ? [
              { buffer: character2Files[primary2Idx].buffer, mimeType: character2Files[primary2Idx].mimetype || 'image/jpeg' },
              ...(sheet2Result?.buffer
                ? [{ buffer: sheet2Result.buffer, mimeType: sheet2Result.mimeType || 'image/png' }]
                : character2Files.filter((_, idx) => idx !== primary2Idx).slice(0, 1).map((f) => ({ buffer: f.buffer, mimeType: f.mimetype || 'image/jpeg' }))),
            ]
          : [];
        const locLockInputs = locationFiles.slice(0, 2).map((f) => ({ buffer: f.buffer, mimeType: f.mimetype || 'image/jpeg' }));

        const jobShots = Array.isArray(job.source_meta?.shots) ? job.source_meta.shots : [];
        await Promise.all(
          jobShots.map(async (shot) => {
            try {
              const ffPath = path.join(jobDir, `shot_${shot.index}_first_src.jpg`);
              await extractFrameAt(sourcePath, shot.start + 0.08, ffPath);
              const ffBuf = fs.readFileSync(ffPath);
              const locked = await adapter.generateSwappedFirstFrame({
                firstFrameBuffer: ffBuf,
                characterImages: charLockInputs,
                character2Images: char2LockInputs,
                locationImages: locLockInputs,
                mode: job.mode,
                identityLock: subjectForensics?.identity_lock,
                identityLock2: subjectForensics2?.identity_lock || null,
                lighting: motionAnalysis?.lighting,
                locationBrief,
                creativeBrief: job.creative_brief,
                aspectRatio: resolvedRatioForLock,
                model: models.environmentPlateEd,
                jobId: job.id,
                shotIndex: shot.index,
              });
              shot.swappedFirstFrameUrl = locked.url;
              if (shot.index === 0) contactBuffers.unshift(locked.buffer);
            } catch (err) {
              console.warn(`[MOTION-TRANSFER] Shot ${shot.index} first-frame lock skipped:`, err.message);
            }
          })
        );
        await persistJob(job);

        // Stage 4: Build Contact Sheet + Compile Seedance 2.5 Director Brief
        job.stage = 'compiling_prompt';
        await persistJob(job);

        const assetManifest = {
          '@Video1': guideRes.guideType === 'depth_video'
            ? 'Depth-motion geometry guide video (motion, pose, timing, camera trajectory ONLY)'
            : 'Source reference video (motion, camera trajectory, and base footage)',
        };
        let imgIndex = 1;
        if (jobShots[0]?.swappedFirstFrameUrl) {
          assetManifest[`@Image${imgIndex++}`] =
            'Swapped First-Frame Keyframe Lock (exact starting pose, camera framing, lighting, and subject scale for Frame 1)';
        }
        job.character_sheets.forEach((_, idx) => {
          assetManifest[`@Image${imgIndex++}`] =
            charSheetLabels[idx] || 'User uploaded subject/object close-up reference photo';
        });
        job.environment_plates.forEach(() => {
          assetManifest[`@Image${imgIndex++}`] =
            job.mode === 'location_swap'
              ? 'Target new location environment plate (set, perspective, lighting)'
              : 'Clean empty background plate from source set (lighting, walls, camera match)';
        });

        const contactSheetBuffer = await buildContactSheetBuffer(contactBuffers);
        job.compiled_prompt = await adapter.compileSeedancePrompt({
          contactSheetBuffer,
          mode: job.mode,
          engine: job.engine,
          guideType: guideRes.guideType,
          durationSec: job.duration_sec,
          assetManifest,
          motionAnalysis,
          subjectForensics,
          subjectForensics2,
          creativeBrief: job.creative_brief,
          model: models.promptCompiler,
        });
        await persistJob(job);

        // Stages 5 & 6: Video Render + Lossless Audio Restore
        await runRenderAndAudioStage(job, sourcePath);
      } catch (err) {
        console.error(`[MOTION-TRANSFER] Job ${job.id} failed at stage=${job.stage}:`, err);
        job.status = 'failed';
        job.error = isMotionApi(job.engine)
          ? 'Video generation failed. Any deducted Shorts have been refunded.'
          : err?.message || 'Motion transfer failed. Any deducted Shorts have been refunded.';
        await safeRefundJob(job, `motion_transfer_failed_${job.id}`);
        await persistJob(job);
      }
    });
  }

  async function enqueueRegenerate({ job, editedPrompt, engineOverride, resolutionOverride, additionalShorts = 0 }) {
    const shots = Array.isArray(job.source_meta?.shots) ? job.source_meta.shots : [];
    if (shots.length > 1 && editedPrompt && editedPrompt !== job.compiled_prompt) {
      job.source_meta.regeneratePrompt = editedPrompt;
    }
    for (const shot of shots) {
      shot.status = 'pending';
      shot.renderTaskId = '';
      shot.renderedUrl = '';
    }
    job.compiled_prompt = editedPrompt || job.compiled_prompt;
    if (engineOverride && MOTION_TRANSFER_ENGINES[engineOverride]) {
      job.engine = engineOverride;
      job.model_snapshot = { ...job.model_snapshot, renderModel: MOTION_TRANSFER_ENGINES[engineOverride].modelSlug() };
    }
    if (resolutionOverride) {
      job.resolution = resolutionOverride;
    }
    job.render_idempotency_key = randomUUID();
    job.render_task_id = '';
    job.raw_render_url = '';
    job.final_export_url = '';
    job.error = '';
    job.status = 'queued';
    job.stage = 'rendering';
    job.credits_charged = additionalShorts;
    job.credits_refunded = false;
    await persistJob(job);

    await globalMotionTransferQueue.enqueue(
      job.id,
      { type: 'regenerate-full', userId: job.user_id, engine: job.engine },
      async () => {
        try {
          await runRenderAndAudioStage(job, null);
        } catch (err) {
          console.error(`[MOTION-TRANSFER] Regenerate job ${job.id} failed:`, err);
          job.status = 'failed';
          job.error = isMotionApi(job.engine)
            ? 'Video generation failed. Any deducted Shorts have been refunded.'
            : err?.message || 'Regeneration failed. Any deducted Shorts have been refunded.';
          await safeRefundJob(job, `motion_transfer_regen_failed_${job.id}`);
          await persistJob(job);
        }
      }
    );
  }

  async function enqueueRecover({ job, additionalShorts = 0 }) {
    if (!job?.render_task_id) {
      throw new Error('This job does not have a saved provider task ID to recover.');
    }
    job.raw_render_url = '';
    job.final_export_url = '';
    job.error = '';
    job.status = 'queued';
    job.stage = 'rendering';
    job.credits_charged = additionalShorts;
    job.credits_refunded = additionalShorts <= 0 ? job.credits_refunded : false;
    await persistJob(job);

    await globalMotionTransferQueue.enqueue(
      job.id,
      { type: 'recover-render', userId: job.user_id, engine: job.engine },
      async () => {
        try {
          await runRenderAndAudioStage(job, null);
        } catch (err) {
          console.error(`[MOTION-TRANSFER] Recover job ${job.id} failed:`, err);
          job.status = 'failed';
          job.error = isMotionApi(job.engine)
            ? 'Video generation failed. Any deducted Shorts have been refunded.'
            : err?.message || 'Could not recover rendered video. Any deducted Shorts have been refunded.';
          await safeRefundJob(job, `motion_transfer_recover_failed_${job.id}`);
          await persistJob(job);
        }
      }
    );
  }

  async function enqueueRegenerateSingleShot({
    job,
    shotIndex,
    editedPrompt,
    engineOverride,
    resolutionOverride,
    additionalShorts = 0,
  }) {
    const shots = Array.isArray(job.source_meta?.shots) ? job.source_meta.shots : [];
    const targetShot = shots[shotIndex];
    if (!targetShot) throw new Error(`Shot ${shotIndex} not found.`);

    const engine = engineOverride && MOTION_TRANSFER_ENGINES[engineOverride] ? engineOverride : job.engine;
    const resolution = resolutionOverride || job.resolution;
    job.status = 'running';
    job.stage = 'rendering';
    job.error = '';
    job.credits_charged = additionalShorts;
    job.credits_refunded = false;
    targetShot.status = 'rendering';
    targetShot.renderTaskId = '';
    await persistJob(job);

    await globalMotionTransferQueue.enqueue(
      job.id,
      { type: `regenerate-shot-${shotIndex}`, userId: job.user_id, engine },
      async () => {
      const jobDir = getJobDir(job.id);
      try {
        // Ensure untouched source is available locally
        let localSource = path.join(jobDir, 'source_restored.mp4');
        if (!fs.existsSync(localSource) && job.source_video_url) {
          const srcResp = await fetch(job.source_video_url, { signal: AbortSignal.timeout(120000) });
          if (srcResp.ok) fs.writeFileSync(localSource, Buffer.from(await srcResp.arrayBuffer()));
        }

        const shotReference = await prepareShotReference(job, localSource, targetShot, shotIndex);

        const shotImages = [
          ...(targetShot.swappedFirstFrameUrl ? [targetShot.swappedFirstFrameUrl] : []),
          ...(Array.isArray(job.character_sheets) ? job.character_sheets : []),
          ...(Array.isArray(job.environment_plates) ? job.environment_plates : []),
        ];
        const shotPrompt = editedPrompt || buildShotScopedPrompt(job, targetShot, shotIndex, shots.length);

        const shotRenderedPath = path.join(jobDir, `shot_${shotIndex}_rendered.mp4`);
        const { rawRenderUrl, taskId } = await renderOneClipToFile({
          job,
          engine,
          resolution,
          prompt: shotPrompt,
          referenceImageUrls: shotImages,
          referenceVideoPath: shotReference.localPath,
          referenceVideoUrl: shotReference.url,
          durationSec: Math.max(4, Math.ceil(targetShot.duration)),
          outMp4Path: shotRenderedPath,
        });

        targetShot.status = 'completed';
        targetShot.renderTaskId = taskId || '';
        targetShot.renderedUrl =
          rawRenderUrl ||
          (await uploadToR2OrGcs(
            fs.readFileSync(shotRenderedPath),
            `motion-transfer/temp/${job.id}/shot_${shotIndex}_rendered.mp4`,
            'video/mp4'
          ));
        await persistJob(job);

        // Re-assemble all shots on the exact original timeline
        job.stage = 'restoring_audio';
        await persistJob(job);

        const shotEntries = [];
        for (let i = 0; i < shots.length; i++) {
          const p = path.join(jobDir, `shot_${i}_rendered.mp4`);
          if (!fs.existsSync(p) && shots[i].renderedUrl) {
            const r = await fetch(shots[i].renderedUrl, { signal: AbortSignal.timeout(120000) });
            if (r.ok) fs.writeFileSync(p, Buffer.from(await r.arrayBuffer()));
          }
          shotEntries.push({ index: i, duration: shots[i].duration, renderedPath: p });
        }

        const finalMp4Path = path.join(jobDir, 'final_export.mp4');
        await assembleShotsWithAudio({
          shotEntries,
          sourcePath: localSource,
          workDir: jobDir,
          outPath: finalMp4Path,
          ...getShotExportDimensions(job),
          fps: 30,
          hasAudio: Boolean(job.source_meta?.hasAudio),
        });

        job.final_export_url = await uploadToR2OrGcs(
          fs.readFileSync(finalMp4Path),
          `users/${job.user_id}/motion-transfer/${job.id}_final.mp4`,
          'video/mp4'
        );
        job._localFinalPath = finalMp4Path;
        job.stage = 'completed';
        job.status = 'completed';
        await persistJob(job);
      } catch (err) {
        console.error(`[MOTION-TRANSFER] Single-shot regen ${job.id}#${shotIndex} failed:`, err);
        targetShot.status = 'failed';
        job.status = 'failed';
        job.error = isMotionApi(job.engine)
          ? 'Video generation failed. Any deducted Shorts have been refunded.'
          : err?.message || 'Single-shot regeneration failed. Deducted Shorts refunded.';
        await safeRefundJob(job, `motion_transfer_shot_regen_failed_${job.id}_${shotIndex}`);
        await persistJob(job);
      }
    });
  }

  function clearLocalJobFiles(jobId) {
    const dir = path.join(SCRATCH_ROOT, jobId);
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
      return true;
    }
    return false;
  }

  async function saveImportedJob(job) {
    await persistJob(job);
    if (supabaseAdmin && job.user_id && job.final_export_url) {
      try {
        await supabaseAdmin.from('assets').insert({
          user_id: job.user_id,
          type: 'video',
          url: job.final_export_url,
          prompt: (job.compiled_prompt || job.creative_brief || 'Motion Transfer Video').slice(0, 500),
          engine: job.engine || 'vivix_film',
          aspect_ratio: job.aspect_ratio || '9:16',
          folder: 'motion-transfer',
          category: 'generation',
          created_at: new Date().toISOString(),
        });
      } catch (_) {}
    }
    return job;
  }

  return {
    getJob,
    listUserJobs,
    enqueueFullPipeline,
    enqueueRegenerate,
    enqueueRecover,
    enqueueRegenerateSingleShot,
    saveImportedJob,
    clearLocalJobFiles,
    getJobDir,
  };
}
