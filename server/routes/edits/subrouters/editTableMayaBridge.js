// server/routes/edits/subrouters/editTableMayaBridge.js
// Connects Edit Table raw footage slices to Vivix Maya AI (W1.2 / Auto) for video-to-video
// background swaps, camera motion transfers, and multi-angle reframes, plus safe CDN caching.
// Strict ZeroLens Law: File must remain <= 600 lines.

import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { probeMediaExact } from '../../../pipeline-b/media/mediaProbe.js';
import { vivixCdnUrl } from '../../../services/vivixVideoService.js';
import { fetchAllowedProxyResource } from '../../../utils/safeProxy.js';
import { VIVIX_MAX_MOTION_BYTES, VIVIX_MAX_MOTION_SECONDS } from '../../../../src/config/vivixVideo.js';
import { ensureLocalRawVideoFromR2 } from './editTableR2Store.js';

const execFileAsync = promisify(execFile);
const RUN_ID_RE = /^[a-zA-Z0-9_-]{1,96}$/;

const bridgeError = (status, message) => Object.assign(new Error(message), { status });

export function resolveEditTableRunsRoot(customRoot) {
  return customRoot || path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs');
}

/**
 * Factory passed to `createVivixRouter(deps, { cinema: true, prepareEditReference })`
 * so `/api/edit-table/vivix/jobs` slices [rawStart, rawEnd] from the session's raw video
 * and uploads it as Maya AI's motion/subject reference video.
 */
export function createEditTableMayaReference(customRunsRoot) {
  const runsRoot = resolveEditTableRunsRoot(customRunsRoot);

  return async function prepareEditReference(body = {}, _userId, vivix) {
    const safeRunId = String(body?.runId || '').trim();
    if (!RUN_ID_RE.test(safeRunId)) {
      throw bridgeError(400, 'Upload your video to Edit Table first before generating a Maya AI shot.');
    }

    const runFolder = path.join(runsRoot, safeRunId);
    const rawVideoPath = path.join(runFolder, 'raw_video.mp4');
    if (!fs.existsSync(rawVideoPath)) {
      // Edit Table runs keep a durable R2 source/proxy so the local janitor can
      // reclaim disk. Rehydrate that source before reporting it missing.
      await ensureLocalRawVideoFromR2({ runFolder, rawVideoPath });
    }
    if (!fs.existsSync(rawVideoPath)) {
      throw bridgeError(404, 'Source video for this Edit Table session was not found on disk.');
    }

    const meta = await probeMediaExact(rawVideoPath).catch(() => null);
    const totalDur = Math.max(1, Number(meta?.duration) || 15);

    let start = Math.max(0, Number(body?.rawStart ?? 0) || 0);
    const requestedEnd = Number(body?.rawEnd);
    let end = Number.isFinite(requestedEnd) && requestedEnd > start
      ? Math.min(totalDur, requestedEnd)
      : Math.min(totalDur, start + Math.min(VIVIX_MAX_MOTION_SECONDS, Number(body?.duration) || 5));

    // Clamp cleanly to Vivix W1.2's 15s reference cap and >= 1.5s minimum
    if (end - start > VIVIX_MAX_MOTION_SECONDS) {
      end = +(start + VIVIX_MAX_MOTION_SECONDS).toFixed(3);
    }
    if (end - start < 1.5) {
      end = Math.min(totalDur, +(start + Math.min(5, totalDur)).toFixed(3));
      if (end - start < 1.5 && start > 0) {
        start = Math.max(0, +(end - Math.min(5, totalDur)).toFixed(3));
      }
    }

    const sliceDur = Math.max(1.0, +(end - start).toFixed(3));
    const tmpOut = path.join(
      os.tmpdir(),
      `maya-ref-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.mp4`
    );

    try {
      await execFileAsync(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel', 'error',
          '-y',
          '-ss', start.toFixed(3),
          '-t', sliceDur.toFixed(3),
          '-i', rawVideoPath,
          '-an',
          '-vf', "scale='min(1280,iw)':-2:force_original_aspect_ratio=decrease",
          '-c:v', 'libx264',
          '-preset', 'veryfast',
          '-crf', '22',
          '-pix_fmt', 'yuv420p',
          '-movflags', '+faststart',
          tmpOut,
        ],
        { timeout: 60000, windowsHide: true }
      );

      let buf = fs.readFileSync(tmpOut);
      if (buf.length > VIVIX_MAX_MOTION_BYTES) {
        // Re-encode slightly more compactly if 15s 720p exceeded 20 MB
        await execFileAsync(
          'ffmpeg',
          [
            '-hide_banner',
            '-loglevel', 'error',
            '-y',
            '-i', tmpOut,
            '-an',
            '-vf', "scale='min(720,iw)':-2",
            '-c:v', 'libx264',
            '-preset', 'fast',
            '-crf', '28',
            '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart',
            `${tmpOut}.sm.mp4`,
          ],
          { timeout: 60000, windowsHide: true }
        );
        buf = fs.readFileSync(`${tmpOut}.sm.mp4`);
        fs.rmSync(`${tmpOut}.sm.mp4`, { force: true });
      }

      const video = await vivix.uploadMotionBuffer(buf);
      return {
        video,
        target: {
          runId: safeRunId,
          rawStart: +start.toFixed(3),
          rawEnd: +end.toFixed(3),
          clipId: typeof body?.clipId === 'string' ? body.clipId : null,
        },
      };
    } catch (err) {
      if (err?.status) throw err;
      throw bridgeError(500, err?.message || 'Could not prepare reference clip for Maya AI.');
    } finally {
      fs.rmSync(tmpOut, { force: true });
      fs.rmSync(`${tmpOut}.sm.mp4`, { force: true });
    }
  };
}

/**
 * Safely downloads a completed Vivix CDN MP4 into the Edit Table run folder
 * so playback scrubbing and local FFmpeg timeline export run with zero CORS or network delay.
 */
export async function cacheCompletedMayaVideo({ customRunsRoot, runId, videoUrl }) {
  const safeRunId = String(runId || '').trim();
  if (!RUN_ID_RE.test(safeRunId)) {
    throw bridgeError(400, 'Invalid runId.');
  }
  const safeUrl = vivixCdnUrl(videoUrl);
  const runsRoot = resolveEditTableRunsRoot(customRunsRoot);
  const runFolder = path.join(runsRoot, safeRunId);
  fs.mkdirSync(runFolder, { recursive: true });

  const hash = crypto.createHash('sha1').update(safeUrl).digest('hex').slice(0, 12);
  const filename = `maya_${hash}.mp4`;
  const targetPath = path.join(runFolder, filename);

  if (!fs.existsSync(targetPath) || fs.statSync(targetPath).size < 4096) {
    const { buffer } = await fetchAllowedProxyResource(safeUrl, {
      maxBytes: 120 * 1024 * 1024,
      timeoutMs: 60000,
    });
    fs.writeFileSync(targetPath, buffer);
  }

  return {
    filename,
    localAssetUrl: `/api/edit-table/asset/${safeRunId}/${filename}`,
  };
}

/**
 * Resolves any Maya AI generated video clips attached to active Track 3 slices
 * into extra FFmpeg `-i` inputs mapped by input index so visual cuts blend seamlessly
 * while `[0:a:0]` preserves the original speech audio.
 */
export function resolveClipMayaInputs(activeClips = [], runDir = '') {
  const extraInputs = [];
  const clipInputIdx = new Map();
  if (!runDir) return { extraInputs, clipInputIdx };

  for (let i = 0; i < activeClips.length; i++) {
    const aiUrl = String(activeClips[i]?.aiVideoUrl || '').trim();
    if (!aiUrl) continue;
    const base = path.basename(aiUrl.split('?')[0]);
    if (!/^maya_[a-f0-9]+\.mp4$/i.test(base)) continue;
    const full = path.join(runDir, base);
    if (!fs.existsSync(full)) continue;
    let idx = extraInputs.indexOf(full);
    if (idx < 0) {
      extraInputs.push(full);
      idx = extraInputs.length; // 1-based because index 0 is raw_video.mp4
    } else {
      idx += 1;
    }
    clipInputIdx.set(i, idx);
  }
  return { extraInputs, clipInputIdx };
}
