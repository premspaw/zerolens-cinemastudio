// server/routes/edits/subrouters/editTableMediaHelpers.js
// Fast FFmpeg Multi-Clip Ingest (up to 5 clips / 5 minutes), Silence Detector,
// CapsuleMotion Frame Predictor, and 0-Credit Pinpoint FFmpeg Timeline Renderer.
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { probeMediaExact } from '../../../pipeline-b/media/mediaProbe.js';
import { getH264VideoEncodeArgs } from '../../../lib/gpuAcceleration.js';
import {
  resolveVideoUseGradeFilter,
} from './editTableVideoUseSkills.js';
import { captureCaptionLayer } from './editTableCaptionFrames.js';
import {
  buildBackdropAndOverlayFilters,
  buildCameraMotionScaleCropFilter,
  runExportLoudnessQa,
} from './editTablePowerFeatures.js';
import { resolveClipMayaInputs } from './editTableMayaBridge.js';
import { buildSfxMixFilter } from './editTableSfxEngine.js';
import { captureHtmlCards, buildCardAndCutoutFilterPlan } from './editTableHtmlFrames.js';

export const MAX_EDIT_TABLE_CLIPS = 5;
export const MAX_EDIT_TABLE_DURATION_SEC = 300; // 5 minutes raw footage cap
export const MAX_EDIT_TABLE_TOTAL_BYTES = 500 * 1024 * 1024; // 500 MB total cap

const POPCOUNT_8 = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  let v = i;
  let c = 0;
  while (v) {
    c += v & 1;
    v >>= 1;
  }
  POPCOUNT_8[i] = c;
}

function runFfmpegArgs(args, timeoutMs = 240000) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.REELS_FFMPEG_PATH || 'ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      reject(new Error('FFmpeg processing timed out'));
    }, timeoutMs);

    child.stderr.on('data', (d) => {
      stderr += d.toString();
      if (stderr.length > 32000) stderr = stderr.slice(-24000);
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      // FFmpeg 9 removed -filter_complex_script. Older deployment images
      // still require it, so retry only on this specific option error.
      if (code !== 0 && args.includes('-filter_complex_script') &&
          /Unrecognized option ['"]?filter_complex_script/i.test(stderr)) {
        return resolve(runFfmpegArgs(args.map(arg => arg === '-filter_complex_script'
          ? '-/filter_complex' : arg), timeoutMs));
      }
      if (code !== 0) {
        return reject(new Error(stderr.slice(-420) || `FFmpeg exited with code ${code}`));
      }
      resolve({ stderr });
    });
  });
}

/**
 * Normalizes and concatenates 1..5 uploaded video clips into a single raw_video.mp4
 * while recording exact source-clip boundaries so each clip appears independently on Track 3.
 */
export async function concatAndNormalizeClips({ files, outputPath, maxTotalDurationSec = MAX_EDIT_TABLE_DURATION_SEC }) {
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error('Please drop at least 1 raw video file.');
  }
  if (files.length > MAX_EDIT_TABLE_CLIPS) {
    throw new Error(`Maximum ${MAX_EDIT_TABLE_CLIPS} clips allowed per reel edit.`);
  }

  const probed = [];
  let runningSec = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    if (!f?.path || !fs.existsSync(f.path)) {
      throw new Error(`Uploaded clip ${i + 1} could not be read.`);
    }
    const meta = await probeMediaExact(f.path).catch(() => null);
    if (!meta || !Number.isFinite(meta.duration) || meta.duration <= 0.1) {
      throw new Error(`"${f.originalname || `Clip ${i + 1}`}" is not a valid readable video.`);
    }
    const startOffset = +runningSec.toFixed(3);
    runningSec += meta.duration;
    const endOffset = +runningSec.toFixed(3);
    probed.push({
      index: i,
      filePath: f.path,
      originalName: String(f.originalname || `Clip_${i + 1}.mp4`),
      sizeBytes: fs.statSync(f.path).size,
      duration: +meta.duration.toFixed(3),
      width: meta.width || 1080,
      height: meta.height || 1920,
      fps: meta.fps || 30,
      hasAudio: meta.hasAudio !== false,
      rawStartOffset: startOffset,
      rawEndOffset: endOffset,
    });
  }

  if (runningSec > maxTotalDurationSec + 0.75) {
    throw new Error(
      `Total raw video length is ${(runningSec / 60).toFixed(1)} min (${runningSec.toFixed(0)}s). Maximum allowed is 5 minutes (${maxTotalDurationSec}s).`
    );
  }

  // Fast path: single clip -> move/copy straight to raw_video.mp4 with zero re-encode wait
  if (probed.length === 1) {
    const single = probed[0];
    try {
      fs.renameSync(single.filePath, outputPath);
    } catch {
      fs.copyFileSync(single.filePath, outputPath);
      try { fs.unlinkSync(single.filePath); } catch {}
    }
    return {
      totalDuration: single.duration,
      width: single.width,
      height: single.height,
      fps: single.fps || 30,
      hasAudio: single.hasAudio,
      sourceClips: [
        {
          id: `src-1`,
          name: single.originalName,
          duration: single.duration,
          rawStart: 0,
          rawEnd: single.duration,
          sizeBytes: single.sizeBytes,
          hasAudio: single.hasAudio,
        },
      ],
    };
  }

  // Multi-clip path (2..5 clips): unify canvas orientation, 30fps CFR, and 48kHz stereo audio
  const first = probed[0];
  const isLandscape = first.width > first.height;
  const targetW = isLandscape ? 1280 : 720;
  const targetH = isLandscape ? 720 : 1280;

  const inputArgs = [];
  const filterLines = [];
  const concatInputs = [];

  for (let i = 0; i < probed.length; i++) {
    const clip = probed[i];
    inputArgs.push('-i', clip.filePath);
    filterLines.push(
      `[${i}:v:0]scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30,format=yuv420p[v${i}]`
    );
    if (clip.hasAudio) {
      filterLines.push(
        `[${i}:a:0]aresample=48000:async=1:first_pts=0,aformat=sample_fmts=fltp:channel_layouts=stereo[a${i}]`
      );
    } else {
      filterLines.push(
        `anullsrc=channel_layout=stereo:sample_rate=48000,atrim=0:${clip.duration.toFixed(3)},asetpts=PTS-STARTPTS[a${i}]`
      );
    }
    concatInputs.push(`[v${i}][a${i}]`);
  }

  filterLines.push(`${concatInputs.join('')}concat=n=${probed.length}:v=1:a=1[outv][outa]`);
  const scriptFile = path.join(os.tmpdir(), `et-concat-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.txt`);
  fs.writeFileSync(scriptFile, filterLines.join(';\n'), 'utf8');

  try {
    const encArgs = getH264VideoEncodeArgs({ crf: 21, preset: 'veryfast' });
    await runFfmpegArgs([
      '-hide_banner',
      '-y',
      ...inputArgs,
      '-filter_complex_script', scriptFile,
      '-map', '[outv]',
      '-map', '[outa]',
      ...encArgs,
      '-c:a', 'aac',
      '-b:a', '160k',
      '-movflags', '+faststart',
      outputPath,
    ]);
  } finally {
    try { fs.unlinkSync(scriptFile); } catch {}
    for (const c of probed) {
      try { if (fs.existsSync(c.filePath)) fs.unlinkSync(c.filePath); } catch {}
    }
  }

  const finalProbe = await probeMediaExact(outputPath).catch(() => null);
  return {
    totalDuration: +(finalProbe?.duration || runningSec).toFixed(3),
    width: finalProbe?.width || targetW,
    height: finalProbe?.height || targetH,
    fps: 30,
    hasAudio: true,
    sourceClips: probed.map((p, idx) => ({
      id: `src-${idx + 1}`,
      name: p.originalName,
      duration: p.duration,
      rawStart: p.rawStartOffset,
      rawEnd: p.rawEndOffset,
      sizeBytes: p.sizeBytes,
      hasAudio: p.hasAudio,
    })),
  };
}

/**
 * Fast 0-credit FFmpeg audio silence detection across up to 5 minutes of video (< 1s).
 */
export async function detectFfmpegSilences(videoPath, { noiseDb = -33, minSilenceSec = 0.45 } = {}) {
  return new Promise((resolve) => {
    const args = [
      '-hide_banner',
      '-nostats',
      '-i', videoPath,
      '-af', `silencedetect=noise=${noiseDb}dB:d=${minSilenceSec}`,
      '-vn',
      '-f', 'null',
      '-',
    ];
    const child = spawn(process.env.REELS_FFMPEG_PATH || 'ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve([]);
    }, 35000);

    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', () => {
      clearTimeout(timer);
      resolve([]);
    });
    child.on('close', () => {
      clearTimeout(timer);
      const silences = [];
      let currentStart = null;
      const lines = stderr.split(/\r?\n/);
      for (const line of lines) {
        const sMatch = line.match(/silence_start:\s*([0-9.]+)/);
        if (sMatch) {
          currentStart = Number(sMatch[1]);
          continue;
        }
        const eMatch = line.match(/silence_end:\s*([0-9.]+)/);
        if (eMatch && currentStart !== null) {
          const end = Number(eMatch[1]);
          if (Number.isFinite(currentStart) && Number.isFinite(end) && end - currentStart >= minSilenceSec) {
            silences.push({
              start: +currentStart.toFixed(2),
              end: +end.toFixed(2),
              duration: +(end - currentStart).toFixed(2),
            });
          }
          currentStart = null;
        }
      }
      resolve(silences);
    });
  });
}

/**
 * Lightweight CapsuleMotion visual predictor (Bause et al. 2026) over up to 5 minutes at 5 fps.
 * Returns frame states (OBSOLETE_STATIC, SLOW_DRIFT, ACTIVE_MOTION), segments, and scene-cut spikes.
 */
export async function runQuickCapsuleMotionScan(videoPath, maxSeconds = MAX_EDIT_TABLE_DURATION_SEC) {
  const sampleFps = 5;
  const W = 64;
  const H = 64;
  const ySize = W * H; // 4096
  const uvSize = (W >> 1) * (H >> 1); // 1024
  const frameBytes = ySize + uvSize * 2; // 6144 bytes/frame

  return new Promise((resolve) => {
    const args = [
      '-hide_banner',
      '-loglevel', 'error',
      '-t', String(Math.min(MAX_EDIT_TABLE_DURATION_SEC, Math.max(1, maxSeconds))),
      '-i', videoPath,
      '-vf', `fps=${sampleFps},scale=${W}:${H}:flags=fast_bilinear,format=yuv420p`,
      '-f', 'rawvideo',
      '-pix_fmt', 'yuv420p',
      'pipe:1',
    ];
    const child = spawn(process.env.REELS_FFMPEG_PATH || 'ffmpeg', args, { stdio: ['ignore', 'pipe', 'ignore'] });
    const chunks = [];
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve({ segments: [], sceneCutSpikes: [], deadAirPruneSec: 0, activeRatioPct: 100 });
    }, 40000);

    child.stdout.on('data', (c) => chunks.push(c));
    child.on('error', () => {
      clearTimeout(timer);
      resolve({ segments: [], sceneCutSpikes: [], deadAirPruneSec: 0, activeRatioPct: 100 });
    });
    child.on('close', () => {
      clearTimeout(timer);
      const buf = Buffer.concat(chunks);
      const frameCount = Math.floor(buf.length / frameBytes);
      if (frameCount < 2) {
        return resolve({ segments: [], sceneCutSpikes: [], deadAirPruneSec: 0, activeRatioPct: 100 });
      }

      const buildHash = (off) => {
        const means = new Float32Array(64);
        let total = 0;
        for (let by = 0; by < 8; by++) {
          for (let bx = 0; bx < 8; bx++) {
            let s = 0;
            for (let dy = 0; dy < 8; dy++) {
              const row = off + (by * 8 + dy) * W + bx * 8;
              for (let dx = 0; dx < 8; dx++) s += buf[row + dx];
            }
            const m = s / 64;
            means[by * 8 + bx] = m;
            total += m;
          }
        }
        const avg = total / 64;
        const bits = new Uint8Array(8);
        for (let i = 0; i < 64; i++) {
          if (means[i] >= avg) bits[i >> 3] |= 1 << (i & 7);
        }
        return bits;
      };

      const states = [];
      const mssims = [];
      const sceneCutSpikes = [];
      let prevHash = buildHash(0);

      for (let f = 1; f < frameCount; f++) {
        const offPrev = (f - 1) * frameBytes;
        const offCurr = f * frameBytes;
        let sadY = 0;
        for (let i = 0; i < ySize; i += 2) {
          sadY += Math.abs(buf[offCurr + i] - buf[offPrev + i]);
        }
        const normSadY = (sadY * 2) / (ySize * 255);
        const currHash = buildHash(offCurr);
        let hd = 0;
        for (let b = 0; b < 8; b++) hd += POPCOUNT_8[currHash[b] ^ prevHash[b]];
        prevHash = currHash;
        const normHd = hd / 64;

        const predMssim = Math.max(0, Math.min(1, 0.994 - 1.75 * normSadY - 0.36 * normHd));
        mssims.push(predMssim);
        const timeSec = +(f / sampleFps).toFixed(2);

        if (predMssim < 0.58) {
          sceneCutSpikes.push({ timeSec, predictedMssim: +predMssim.toFixed(3) });
        }
        if (predMssim >= 0.955) states.push('OBSOLETE_STATIC');
        else if (predMssim >= 0.86) states.push('SLOW_DRIFT');
        else states.push('ACTIVE_MOTION');
      }

      // Simple 3-frame majority Viterbi-style de-flicker smoothing
      const smoothed = states.map((st, idx) => {
        if (idx === 0 || idx === states.length - 1) return st;
        if (states[idx - 1] === states[idx + 1] && st !== states[idx - 1]) return states[idx - 1];
        return st;
      });

      const segments = [];
      let segStartIdx = 0;
      for (let i = 1; i <= smoothed.length; i++) {
        if (i === smoothed.length || smoothed[i] !== smoothed[segStartIdx]) {
          const startSec = +(segStartIdx / sampleFps).toFixed(2);
          const endSec = +(i / sampleFps).toFixed(2);
          segments.push({
            id: segments.length + 1,
            state: smoothed[segStartIdx],
            startSec,
            endSec,
            durationSec: +(endSec - startSec).toFixed(2),
          });
          segStartIdx = i;
        }
      }

      const staticFrames = smoothed.filter((s) => s === 'OBSOLETE_STATIC').length;
      const activeFrames = smoothed.filter((s) => s === 'ACTIVE_MOTION').length;
      resolve({
        segments,
        sceneCutSpikes: sceneCutSpikes.slice(0, 40),
        deadAirPruneSec: +(staticFrames / sampleFps).toFixed(2),
        activeRatioPct: Math.round(((activeFrames + (smoothed.length - staticFrames - activeFrames) * 0.5) / Math.max(1, smoothed.length)) * 100),
      });
    });
  });
}

function buildAtempoChain(rate) {
  const clamped = Math.max(0.5, Math.min(8.0, Number(rate) || 1.0));
  if (Math.abs(clamped - 1.0) < 0.02) return '';
  const filters = [];
  let rem = clamped;
  while (rem > 2.0 + 1e-4) {
    filters.push('atempo=2.0');
    rem /= 2.0;
  }
  while (rem < 0.5 - 1e-4) {
    filters.push('atempo=0.5');
    rem /= 0.5;
  }
  filters.push(`atempo=${rem.toFixed(4)}`);
  return filters.join(',');
}

export async function renderEditTableFfmpeg({
  rawVideoPath, outputPath, clips = [], aspectRatio = '9:16', hasAudio = true,
  grade = 'none', burnSubtitles = false, editedWords = [], loudnorm = true,
  animations = [], backgrounds = [], sfxCues = [], captionStyle = 'hormozi',
  captionSizeScale = 0.5, captionYPercent,
}) {
  if (!fs.existsSync(rawVideoPath)) throw new Error('Source raw video not found on server.');
  const activeClips = (clips || []).filter((c) => c && c.enabled !== false && Math.round((Number(c.rawEnd) - Number(c.rawStart)) * 1000) >= 40);
  if (activeClips.length === 0) throw new Error('Timeline has no active video slices to render.');
  const srcProbe = await probeMediaExact(rawVideoPath).catch(() => null);
  const effectiveHasAudio = hasAudio !== false && (srcProbe ? srcProbe.hasAudio !== false : true);
  const mixAudio = effectiveHasAudio || sfxCues.some(c => c?.audioUrl || c?.filePath);
  const outW = aspectRatio === '16:9' ? 1920 : 1080;
  const outH = aspectRatio === '16:9' ? 1080 : 1920;
  const gradeFilter = await resolveVideoUseGradeFilter(grade, rawVideoPath, 15);
  const { extraInputs, clipInputIdx } = resolveClipMayaInputs(activeClips, path.dirname(rawVideoPath));
  const lines = [];
  const concatPairs = [];

  for (let i = 0; i < activeClips.length; i++) {
    const c = activeClips[i];
    const rsNum = Math.max(0, Number(c.rawStart) || 0);
    const reNum = Number(c.rawEnd);
    const rs = rsNum.toFixed(3);
    const re = reNum.toFixed(3);
    const speed = Math.max(0.5, Math.min(8.0, Number(c.playbackRate) || 1.0));
    const segEditDur = (reNum - rsNum) / speed;
    const zoom = Math.max(1.0, Math.min(1.4, Number(c.zoom) || 1.0));
    const camFilter = buildCameraMotionScaleCropFilter({
      outW,
      outH,
      zoom,
      cameraMotion: c.cameraMotion || 'none',
      segEditDur,
    });

    const speedPts = Math.abs(speed - 1.0) >= 0.02 ? `/(${speed.toFixed(4)})` : '';
    const gradeChain = gradeFilter ? `,${gradeFilter}` : '';
    const aiInput = clipInputIdx.get(i);
    if (aiInput) {
      const offset = Math.max(0, Math.min(600, Number(c.aiOffsetSec) || 0));
      lines.push(
        `[${aiInput}:v:0]trim=start=${offset.toFixed(3)}:end=${(offset + segEditDur).toFixed(3)},setpts=PTS-STARTPTS,` +
          `${camFilter}${gradeChain},setsar=1,fps=30,format=yuv420p[v${i}]`
      );
    } else {
      lines.push(
        `[0:v:0]trim=start=${rs}:end=${re},setpts=(PTS-STARTPTS)${speedPts},` +
          `${camFilter}${gradeChain},setsar=1,fps=30,format=yuv420p[v${i}]`
      );
    }

    if (effectiveHasAudio) {
      const atempo = buildAtempoChain(speed);
      const fadeDur = Math.min(0.03, segEditDur * 0.35).toFixed(3);
      const fadeOutStart = Math.max(0, segEditDur - Number(fadeDur)).toFixed(3);
      lines.push(
        `[0:a:0]atrim=start=${rs}:end=${re},asetpts=PTS-STARTPTS${atempo ? `,${atempo}` : ''},` +
          `aresample=48000,aformat=channel_layouts=stereo,afade=t=in:st=0:d=${fadeDur},afade=t=out:st=${fadeOutStart}:d=${fadeDur}[a${i}]`
      );
      concatPairs.push(`[v${i}][a${i}]`);
    } else {
      concatPairs.push(`[v${i}]`);
    }
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'et-export-'));
  try {
    const duration = activeClips.reduce((sum, c) => sum + (c.rawEnd - c.rawStart) / Math.max(0.5, Math.min(8, Number(c.playbackRate) || 1)), 0);
    const cards = await captureHtmlCards({ animations, runFolder: path.dirname(rawVideoPath), tempDir, outW, outH, duration });
    if (burnSubtitles && editedWords.length) {
      cards.push(await captureCaptionLayer({
        editedWords, captionStyle, captionSizeScale, captionYPercent,
        outW, outH, duration, tempDir,
      }));
    }

    const spans = backgrounds.filter(b => b && b.preset !== 'none' && b.endSec > b.startSec && b.startSec < duration);
    const overlayFilters = buildBackdropAndOverlayFilters({ outW, outH, animations: animations.filter(a => !a?.htmlOverlay) });
    const hasPostVideoFx = spans.length || cards.length > 0 || overlayFilters.length > 0;
    const rawVLabel = hasPostVideoFx ? '[catv]' : '[outv]';

    let extraAudioInputs = [];
    if (mixAudio) {
      if (effectiveHasAudio) {
        lines.push(`${concatPairs.join('')}concat=n=${activeClips.length}:v=1:a=1${rawVLabel}[cata]`);
      } else {
        lines.push(`${concatPairs.join('')}concat=n=${activeClips.length}:v=1:a=0${rawVLabel}`);
        lines.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${duration.toFixed(3)}[cata]`);
      }
      const sfxMix = buildSfxMixFilter({
        sfxCues,
        baseInputIndex: 1 + extraInputs.length,
        voiceLabel: '[cata]',
        runFolder: path.dirname(rawVideoPath),
      });
      extraAudioInputs = sfxMix.extraAudioInputs;
      lines.push(...sfxMix.filterLines);
      if (loudnorm) {
        lines.push(`${sfxMix.outAudioLabel}loudnorm=I=-14:TP=-1.0:LRA=11[outa]`);
      } else {
        lines.push(`${sfxMix.outAudioLabel}acopy[outa]`);
      }
    } else {
      lines.push(`${concatPairs.join('')}concat=n=${activeClips.length}:v=1:a=0${rawVLabel}`);
    }

    // video-use Hard Rule 1: Backdrop & Callout Overlays FIRST, Subtitles ALWAYS LAST!
    let extraCutoutArgs = [];
    if (hasPostVideoFx) {
      let video = rawVLabel;
      // Use the unframed picture for every span. The first matching span wins, as in preview.
      if (spans.length) {
        const branches = spans.map((_, i) => '[bgsrc' + i + ']');
        lines.push(video + 'split=' + (spans.length + 1) + '[base]' + branches.join(''));
        video = '[base]';
        for (let i = spans.length - 1; i >= 0; --i) {
          const bg = spans[i];
          const frame = buildBackdropAndOverlayFilters({ outW, outH, backgrounds: [bg] });
          const start = Math.max(0, Number(bg.startSec)).toFixed(3);
          const end = Math.min(duration, Number(bg.endSec)).toFixed(3);
          lines.push(branches[i] + (frame.join(',') || 'null') + '[framed' + i + ']');
          lines.push(video + '[framed' + i + "]overlay=enable='between(t," + start + "," + end + ")'[span" + i + ']');
          video = '[span' + i + ']';
        }
      }
      if (overlayFilters.length) {
        lines.push(`${video}${overlayFilters.join(',')}[backdrop]`);
        video = '[backdrop]';
      }
      if (cards.length > 0) {
        const cardPlan = buildCardAndCutoutFilterPlan({ cards, baseVideoLabel: video, firstCardInputIdx: 1 + extraInputs.length + extraAudioInputs.length, runFolder: path.dirname(rawVideoPath), activeClips, gradeFilter, outW, outH });
        lines.push(...cardPlan.filterLines); extraCutoutArgs = cardPlan.extraCutoutArgs; video = cardPlan.outVideoLabel;
      }
      lines.push(`${video}format=yuv420p[outv]`);
    }
    const scriptFile = path.join(tempDir, 'filter.txt');
    fs.writeFileSync(scriptFile, lines.join(';\n'), 'utf8');
    const encArgs = getH264VideoEncodeArgs({ crf: 18, preset: 'fast', threads: 4 });
    const args = [
      '-hide_banner', '-y', '-i', rawVideoPath,
      ...extraInputs.flatMap((p) => ['-stream_loop', '-1', '-i', p]),
      ...extraAudioInputs.flatMap((p) => ['-i', p]),
      ...cards.flatMap((c) => ['-framerate', String(c.fps), '-i', c.pattern]),
      ...extraCutoutArgs,
      '-filter_complex_threads', '2', '-filter_complex_script', scriptFile, '-map', '[outv]',
      ...(mixAudio ? ['-map', '[outa]', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000'] : ['-an']),
      ...encArgs, '-movflags', '+faststart', outputPath,
    ];
      await runFfmpegArgs(args, 540000);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  const [probe, qa] = await Promise.all([
    probeMediaExact(outputPath).catch(() => null),
    mixAudio ? runExportLoudnessQa(outputPath) : Promise.resolve({ integratedLufs: -14.0, truePeakDbtp: -1.0, passed: true }),
  ]);
  return {
    duration: +(probe?.duration || 0).toFixed(2),
    width: probe?.width || outW,
    height: probe?.height || outH,
    sizeBytes: fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0,
    qa,
  };
}
