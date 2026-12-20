import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import ffmpegStatic from 'ffmpeg-static';
import { probeMediaExact } from '../../../pipeline-b/media/mediaProbe.js';
import {
  ensureLocalRawVideoFromR2,
  sanitizeRunId,
  sanitizeUserId,
  uploadLocalVideoToR2,
  withFfmpegSlot,
} from './editTableR2Store.js';

const MAX_REFERENCE_SECONDS = 45;
const RUN_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

function referenceError(status, message) {
  return Object.assign(new Error(message), { status });
}

function atempoChain(rate) {
  const filters = [];
  let remaining = rate;
  while (remaining > 2) {
    filters.push('atempo=2');
    remaining /= 2;
  }
  while (remaining < 0.5) {
    filters.push('atempo=0.5');
    remaining /= 0.5;
  }
  filters.push(`atempo=${remaining.toFixed(5)}`);
  return filters.join(',');
}

function runFfmpeg(args, timeoutMs = 90000) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.REELS_FFMPEG_PATH || ffmpegStatic || 'ffmpeg', args, {
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      reject(referenceError(504, 'Preparing the selected video clip timed out.'));
    }, timeoutMs);
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > 12000) stderr = stderr.slice(-9000);
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(referenceError(503, err?.message || 'FFmpeg is unavailable on the server.'));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(referenceError(422, stderr.slice(-700) || 'Could not prepare the selected video clip.'));
      resolve();
    });
  });
}

function normalizeSegments(rawSegments, sourceDuration) {
  if (!Array.isArray(rawSegments) || rawSegments.length === 0 || rawSegments.length > 50) {
    throw referenceError(400, 'Select a video clip on the Edit Table timeline first.');
  }
  const segments = [];
  let outputDuration = 0;
  for (const raw of rawSegments) {
    const startSec = Number(raw?.startSec);
    const endSec = Number(raw?.endSec);
    const playbackRate = Number(raw?.playbackRate) || 1;
    if (!Number.isFinite(startSec) || !Number.isFinite(endSec) || endSec <= startSec ||
        !Number.isFinite(playbackRate) || playbackRate < 0.5 || playbackRate > 8 ||
        startSec < 0 || endSec > sourceDuration + 0.05) {
      throw referenceError(400, 'The selected Edit Table clip range is invalid.');
    }
    const segment = {
      startSec: +startSec.toFixed(3),
      endSec: +Math.min(sourceDuration, endSec).toFixed(3),
      playbackRate,
    };
    outputDuration += (segment.endSec - segment.startSec) / playbackRate;
    segments.push(segment);
  }
  if (outputDuration < 2) throw referenceError(400, 'Select at least 2 seconds of video for HappyWan.');
  if (outputDuration > MAX_REFERENCE_SECONDS + 0.02) {
    throw referenceError(400, 'HappyWan accepts up to 45 seconds of selected source video.');
  }
  return { segments, outputDuration };
}

/**
 * Cuts the selected Edit Table timeline ranges into one provider-readable MP4.
 * The generated reference is uploaded to R2 so Tein receives only the selected clip,
 * rather than the full source video stored for the editing session.
 */
export async function createEditTableAiReferenceVideo({ runId, userId, segments: rawSegments } = {}) {
  const safeRunId = sanitizeRunId(runId);
  if (!RUN_ID_RE.test(safeRunId)) throw referenceError(400, 'Upload your video to Edit Table first.');

  const runsRoot = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs');
  const runFolder = path.join(runsRoot, safeRunId);
  const statePath = path.join(runFolder, 'edit_table.json');
  if (!fs.existsSync(statePath)) throw referenceError(404, 'Edit Table source video was not found.');

  let state;
  try { state = JSON.parse(fs.readFileSync(statePath, 'utf8')); }
  catch { throw referenceError(404, 'Edit Table source video was not found.'); }
  const ownerId = sanitizeUserId(state?.userId);
  const requesterId = sanitizeUserId(userId);
  if (ownerId !== 'guest' && ownerId !== requesterId) {
    throw referenceError(404, 'Edit Table source video was not found.');
  }

  const rawVideoPath = path.join(runFolder, 'raw_video.mp4');
  if (!fs.existsSync(rawVideoPath)) await ensureLocalRawVideoFromR2({ runFolder, rawVideoPath });
  if (!fs.existsSync(rawVideoPath)) throw referenceError(404, 'Edit Table source video is no longer available.');

  const sourceMeta = await probeMediaExact(rawVideoPath).catch(() => null);
  const sourceDuration = Number(sourceMeta?.duration) || 0;
  if (!sourceMeta || sourceDuration <= 0) throw referenceError(422, 'Edit Table source video could not be read.');
  const { segments, outputDuration } = normalizeSegments(rawSegments, sourceDuration);

  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'edit-table-ai-ref-'));
  const outputPath = path.join(tmpDir, 'selected-reference.mp4');
  try {
    await withFfmpegSlot(async () => {
      const filters = [];
      const audioPresent = sourceMeta.hasAudio !== false;
      for (let i = 0; i < segments.length; i += 1) {
        const segment = segments[i];
        filters.push(
          `[0:v:0]trim=start=${segment.startSec}:end=${segment.endSec},setpts=(PTS-STARTPTS)/${segment.playbackRate},fps=30,format=yuv420p[v${i}]`
        );
        if (audioPresent) {
          filters.push(
            `[0:a:0]atrim=start=${segment.startSec}:end=${segment.endSec},asetpts=PTS-STARTPTS,${atempoChain(segment.playbackRate)}[a${i}]`
          );
        }
      }
      const concatInputs = segments
        .map((_, i) => audioPresent ? `[v${i}][a${i}]` : `[v${i}]`)
        .join('');
      if (segments.length > 1) {
        filters.push(audioPresent
          ? `${concatInputs}concat=n=${segments.length}:v=1:a=1[vout][aout]`
          : `${concatInputs}concat=n=${segments.length}:v=1:a=0[vout]`);
      }

      const videoOutput = segments.length > 1 ? '[vout]' : '[v0]';
      const args = [
        '-hide_banner', '-loglevel', 'error', '-y', '-i', rawVideoPath,
        '-filter_complex', filters.join(';'),
        '-map', videoOutput,
        ...(audioPresent ? ['-map', segments.length > 1 ? '[aout]' : '[a0]'] : []),
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-threads', String(Math.max(1, parseInt(process.env.FFMPEG_THREADS || '2', 10) || 2)), '-pix_fmt', 'yuv420p',
        ...(audioPresent ? ['-c:a', 'aac', '-b:a', '128k'] : ['-an']),
        '-movflags', '+faststart', outputPath,
      ];
      await runFfmpeg(args);
    });

    const outputMeta = await probeMediaExact(outputPath).catch(() => null);
    if (!outputMeta || !fs.existsSync(outputPath)) throw referenceError(422, 'Could not verify the selected video clip.');

    const r2Key = `zeroedits/references/${requesterId}/${safeRunId}/edit-${crypto.randomUUID()}.mp4`;
    const uploaded = await uploadLocalVideoToR2({ filePath: outputPath, r2Key });
    if (!uploaded?.publicUrl || !/^https:\/\//i.test(uploaded.publicUrl)) {
      throw referenceError(503, 'Could not stage the selected video clip for HappyWan.');
    }
    return {
      url: uploaded.publicUrl,
      duration: +outputDuration.toFixed(2),
    };
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
