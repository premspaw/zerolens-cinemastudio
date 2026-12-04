/**
 * ZeroLens Motion Transfer Studio — Frame-by-Frame Shot Decompiler & Exact-Cut Assembler
 *
 * Inspired by rea-video (shots.py + remake.py), implemented 100% natively in Node + FFmpeg
 * (zero Python/OpenCV dependency so it runs identically on Windows, Railway, and Cloud Run):
 *   1. SHA-256 source video fingerprinting (foundation for VIDEO.md memory caching)
 *   2. Frame-by-frame scene-cut detection via FFmpeg `select='gt(scene,thr)',showinfo`
 *   3. Per-shot clip slicing & First/Mid keyframe extraction
 *   4. Exact-cut timeline reassembly with rea-video's `fit_speed()` (up to 3x fast / 1.25x slow)
 *      + lossless original source audio restoration (-c:a copy)
 */

import fs from 'fs';
import path from 'path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';
import { getH264VideoEncodeArgs } from '../lib/gpuAcceleration.js';

const execFileAsync = promisify(execFile);
const FFMPEG_BIN = ffmpegStatic || 'ffmpeg';
const FFPROBE_BIN = ffprobeStatic?.path || 'ffprobe';

if (ffmpegStatic) ffmpeg.setFfmpegPath(ffmpegStatic);
if (ffprobeStatic?.path) ffmpeg.setFfprobePath(ffprobeStatic.path);

const MAX_SPEEDUP = 3.0;
const MAX_SLOWDOWN = 1.25;

/**
 * Computes SHA-256 fingerprint of a local file.
 */
export function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

/**
 * Detects hard shot boundaries frame-by-frame using FFmpeg's scene-change detector.
 * Returns contiguous shots [{ index, start, end, duration, transitionIn }].
 * Single-take videos cleanly return 1 shot covering [0, totalDuration].
 */
export async function detectVideoShots(
  videoPath,
  totalDuration,
  { sceneThreshold = 0.34, minShotSec = 1.25, maxShots = 6 } = {}
) {
  const dur = Math.max(1, Number(totalDuration) || 8);
  const rawCutTimes = [];

  try {
    // Analyze downscaled grayscale frames for ultra-fast (<1s) scene-cut detection
    const { stderr } = await execFileAsync(
      FFMPEG_BIN,
      [
        '-v', 'info',
        '-i', videoPath,
        '-vf', `scale=160:-2,select='gt(scene,${sceneThreshold})',showinfo`,
        '-f', 'null',
        '-',
      ],
      { maxBuffer: 12 * 1024 * 1024, timeout: 45000 }
    );

    const ptsRegex = /pts_time:([0-9]+(?:\.[0-9]+)?)/g;
    let match;
    while ((match = ptsRegex.exec(stderr || '')) !== null) {
      const t = Number(match[1]);
      if (Number.isFinite(t) && t >= minShotSec && t <= dur - minShotSec) {
        rawCutTimes.push(Number(t.toFixed(3)));
      }
    }
  } catch (err) {
    console.warn('[SHOT-DECOMPILER] Scene detection fell back to single-shot:', err.message);
  }

  // Deduplicate & enforce minimum shot duration
  const cuts = [];
  for (const t of rawCutTimes.sort((a, b) => a - b)) {
    const prev = cuts.length ? cuts[cuts.length - 1] : 0;
    if (t - prev >= minShotSec && dur - t >= minShotSec) {
      cuts.push(t);
    }
  }

  // Cap total shots so a rapid montage never explodes render billing
  let finalCuts = cuts;
  if (cuts.length > maxShots - 1) {
    // Keep the most evenly spaced cuts up to maxShots - 1
    const step = cuts.length / (maxShots - 1);
    finalCuts = [];
    for (let i = 0; i < maxShots - 1; i++) {
      finalCuts.push(cuts[Math.min(cuts.length - 1, Math.floor(i * step))]);
    }
    finalCuts = [...new Set(finalCuts)].sort((a, b) => a - b);
  }

  const points = [0, ...finalCuts, Number(dur.toFixed(3))];
  const shots = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start = Number(points[i].toFixed(3));
    const end = Number(points[i + 1].toFixed(3));
    const duration = Number(Math.max(0.2, end - start).toFixed(3));
    shots.push({
      index: i,
      start,
      end,
      duration,
      transitionIn: i === 0 ? 'start' : 'cut',
    });
  }

  return shots.length ? shots : [{ index: 0, start: 0, end: Number(dur.toFixed(3)), duration: Number(dur.toFixed(3)), transitionIn: 'start' }];
}

/**
 * Extracts a clean frame at timestampSec into outPath (JPEG).
 */
export function extractFrameAt(videoPath, timestampSec, outPath) {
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

/**
 * Slices a single shot clip from the source video for per-shot motion reference.
 * Automatically uses NVIDIA NVENC (`h264_nvenc`) when GPU is present, else `libx264`.
 */
export async function sliceShotClip(sourcePath, startSec, durationSec, outPath) {
  const encodeArgs = getH264VideoEncodeArgs({ preset: 'fast', crf: 18, ffmpegBin: FFMPEG_BIN });
  await execFileAsync(
    FFMPEG_BIN,
    [
      '-v', 'error',
      '-y',
      '-ss', String(Math.max(0, Number(startSec) || 0).toFixed(3)),
      '-i', sourcePath,
      '-t', String(Math.max(0.4, Number(durationSec) || 4).toFixed(3)),
      '-map', '0:v:0',
      '-map', '0:a:0?',
      '-c:a', 'aac',
      '-b:a', '128k',
      ...encodeArgs,
      '-movflags', '+faststart',
      outPath,
    ],
    { timeout: 90000 }
  );
  return outPath;
}

/**
 * Probes a clip's exact duration in seconds.
 */
async function probeClipDuration(clipPath) {
  try {
    const { stdout } = await execFileAsync(FFPROBE_BIN, [
      '-v', 'error',
      '-select_streams', 'v:0',
      '-show_entries', 'stream=duration:format=duration',
      '-of', 'json',
      clipPath,
    ]);
    const { streams, format } = JSON.parse(stdout);
    return [streams?.[0]?.duration, format?.duration]
      .map(Number)
      .find((duration) => Number.isFinite(duration) && duration > 0) || 0;
  } catch {
    return 0;
  }
}

/**
 * rea-video's fit_speed(): smoothly retimes a minimum-length (4-5s) generated clip
 * to fit a shorter original shot (e.g. 1.8s) without cutting off the action.
 */
export function computeFitSpeed(clipSec, targetDurationSec) {
  if (clipSec <= 0 || targetDurationSec <= 0) return 1.0;
  return Math.max(1 / MAX_SLOWDOWN, Math.min(MAX_SPEEDUP, clipSec / targetDurationSec));
}

/**
 * Retimes, scales, crops, and trims one generated shot clip to match its exact target duration.
 */
async function fitShotClip(srcPath, outPath, targetDurationSec, { width, height, fps = 30 }) {
  const actualSec = await probeClipDuration(srcPath);
  const speed = computeFitSpeed(actualSec, targetDurationSec);
  const w = Math.max(2, Math.floor((width || 1080) / 2) * 2);
  const h = Math.max(2, Math.floor((height || 1920) / 2) * 2);
  const vf = [
    `setpts=PTS/${speed.toFixed(4)}`,
    `scale=${w}:${h}:force_original_aspect_ratio=increase`,
    `crop=${w}:${h}`,
    `fps=${fps}`,
    `tpad=stop_mode=clone:stop_duration=${targetDurationSec.toFixed(3)}`,
    `trim=duration=${targetDurationSec.toFixed(3)}`,
    'setpts=PTS-STARTPTS',
  ].join(',');

  const encodeArgs = getH264VideoEncodeArgs({ preset: 'fast', crf: 18, ffmpegBin: FFMPEG_BIN });
  await execFileAsync(FFMPEG_BIN, [
    '-v', 'error',
    '-y',
    '-i', srcPath,
    '-an',
    '-vf', vf,
    ...encodeArgs,
    outPath,
  ], { timeout: 120000 });

  return { outPath, actualSec, speed: Number(speed.toFixed(2)) };
}

/**
 * Reassembles all per-shot generated clips onto the exact original cut timeline
 * and restores the untouched original source audio track losslessly (-c:a copy).
 */
export async function assembleShotsWithAudio({
  shotEntries, // [{ index, duration, renderedPath }]
  sourcePath,
  workDir,
  outPath,
  width = 1080,
  height = 1920,
  fps = 30,
  hasAudio = false,
}) {
  const fittedPaths = [];
  for (const entry of shotEntries) {
    const fittedPath = path.join(workDir, `fitted_shot_${entry.index}.mp4`);
    await fitShotClip(entry.renderedPath, fittedPath, entry.duration, { width, height, fps });
    fittedPaths.push(fittedPath);
  }

  const concatListPath = path.join(workDir, 'concat_shots.txt');
  const listContent = fittedPaths
    .map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
    .join('\n');
  fs.writeFileSync(concatListPath, listContent, 'utf8');

  const silentAssembledPath = path.join(workDir, 'assembled_silent.mp4');
  await execFileAsync(FFMPEG_BIN, [
    '-v', 'error',
    '-y',
    '-f', 'concat',
    '-safe', '0',
    '-i', concatListPath,
    '-c:v', 'copy',
    '-movflags', '+faststart',
    silentAssembledPath,
  ], { timeout: 120000 });

  if (!hasAudio || !sourcePath || !fs.existsSync(sourcePath)) {
    fs.copyFileSync(silentAssembledPath, outPath);
    return outPath;
  }

  // Restore untouched source soundtrack byte-for-byte
  await execFileAsync(FFMPEG_BIN, [
    '-v', 'error',
    '-y',
    '-i', silentAssembledPath,
    '-i', sourcePath,
    '-map', '0:v:0',
    '-map', '1:a:0?',
    '-c:v', 'copy',
    '-c:a', 'copy',
    '-shortest',
    '-movflags', '+faststart',
    outPath,
  ], { timeout: 120000 });

  return outPath;
}
