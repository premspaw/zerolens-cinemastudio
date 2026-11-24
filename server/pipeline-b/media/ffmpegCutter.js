// server/pipeline-b/media/ffmpegCutter.js — Frame-Accurate Fast Media Cutter
// Strict ZeroLens Law: File must remain <= 600 lines.

import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { getH264VideoEncodeArgs } from '../../lib/gpuAcceleration.js';

const snapToFrame = (t, fps) => Math.round(t * fps) / fps;

/**
 * Ingest normalization: converts variable-frame-rate / rotated phone clips to constant 30 fps CFR
 * with applied rotation, and extracts a 16 kHz mono PCM WAV in a single FFmpeg pass for ASR.
 */
export async function normalizeIngestMedia({
  inputPath,
  normalizedVideoPath,
  wav16kPath,
  hasAudio = true,
  targetFps = 30,
  timeoutMs = 180000,
}) {
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Ingest input missing: ${inputPath}`);
  }
  const safeFps = Math.max(24, Math.min(60, Math.round(Number(targetFps) || 30)));
  const args = [
    '-hide_banner',
    '-y',
    '-i', inputPath,
    // Output 1: Constant 30 fps CFR video with applied rotation metadata & clean audio
    '-map', '0:v:0',
    ...(hasAudio ? ['-map', '0:a:0?'] : []),
    '-vf', `fps=${safeFps},scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1,format=yuv420p`,
    '-fps_mode', 'cfr',
    '-r', String(safeFps),
    ...getH264VideoEncodeArgs({ preset: 'veryfast', crf: 18, profile: '' }),
    ...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000'] : ['-an']),
    '-movflags', '+faststart',
    normalizedVideoPath,
  ];
  if (hasAudio && wav16kPath) {
    // Output 2: 16 kHz mono WAV from the original uncleaned audio for ASR (single decode!)
    args.push(
      '-map', '0:a:0?',
      '-vn',
      '-ac', '1',
      '-ar', '16000',
      '-c:a', 'pcm_s16le',
      wav16kPath
    );
  }

  return new Promise((resolve) => {
    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve({ normalized: false, videoPath: inputPath, wav16kPath: null, error: 'Ingest normalization timed out' });
    }, timeoutMs);
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ normalized: false, videoPath: inputPath, wav16kPath: null, error: err.message });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const okVideo = code === 0 && fs.existsSync(normalizedVideoPath) && fs.statSync(normalizedVideoPath).size > 1024;
      const okWav = Boolean(wav16kPath && fs.existsSync(wav16kPath) && fs.statSync(wav16kPath).size > 256);
      resolve({
        normalized: okVideo,
        videoPath: okVideo ? normalizedVideoPath : inputPath,
        wav16kPath: okWav ? wav16kPath : null,
        fps: safeFps,
        ...(okVideo ? {} : { error: stderr.slice(-260) }),
      });
    });
  });
}

/**
 * Executes frame-accurate cuts on a source video to generate clean_video.mp4
 * following the ffmpeg-auto-editor-qa skill:
 * - CFR normalization (fps + aresample=async=1:first_pts=0) before trim/atrim
 * - split/asplit single-decode graph with 20ms anti-pop afade (st=0)
 * - -filter_complex_script temp file to avoid OS ARG_MAX limits on 80+ cuts
 */
export async function buildCleanCutVideo({
  rawVideoPath,
  edlSegments,
  outputPath,
  onProgress,
  rawDuration,
  hasAudio = true,
  fps = 30,
}) {
  if (!fs.existsSync(rawVideoPath)) {
    throw new Error(`Raw video does not exist at: ${rawVideoPath}`);
  }

  // Filter out any pure animation segments (like APPENDED_FULL_ANIMATION where rawStart === rawEnd)
  const cuttableSegments = (edlSegments || []).filter(
    (seg) => seg.layout !== 'APPENDED_FULL_ANIMATION' && seg.rawEnd > seg.rawStart
  );

  if (cuttableSegments.length === 0) {
    fs.copyFileSync(rawVideoPath, outputPath);
    return { outputPath, cutCount: 0, duration: 0, fallbackUsed: false };
  }

  const maxDur = typeof rawDuration === 'number' && rawDuration > 0 ? rawDuration : 9999;
  const targetFps = Math.max(24, Math.min(60, Math.round(Number(fps) || 30)));
  const n = cuttableSegments.length;
  const filterLines = [];
  const concatInputs = [];

  // Normalize VFR source once before splitting & trimming (prevents VFR/keyframe drift)
  const vSplitPads = cuttableSegments.map((_, i) => `[v_in${i}]`).join('');
  filterLines.push(`[0:v]fps=${targetFps},settb=AVTB,scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1,format=yuv420p,split=${n}${vSplitPads};`);
  if (hasAudio) {
    const aSplitPads = cuttableSegments.map((_, i) => `[a_in${i}]`).join('');
    filterLines.push(`[0:a]aresample=48000:async=1:first_pts=0,asplit=${n}${aSplitPads};`);
  }

  cuttableSegments.forEach((seg, idx) => {
    const sNum = snapToFrame(Math.max(0, Math.min(maxDur - 0.05, Number(seg.rawStart) || 0)), targetFps);
    const eNum = Math.max(sNum + 1 / targetFps, snapToFrame(Math.min(maxDur, Math.max(sNum + 0.1, Number(seg.rawEnd) || sNum + 0.1)), targetFps));
    const s = sNum.toFixed(6);
    const e = eNum.toFixed(6);
    const segDur = Math.max(1 / targetFps, eNum - sNum);
    const fadeDur = Math.min(0.02, Math.max(0.01, +(segDur / 4).toFixed(4)));
    const fadeOutStart = Math.max(0, +(segDur - fadeDur).toFixed(4));

    // Alternate subtle 100% / ~110% punch-in zoom across jump cuts to mask visual jumps
    // BEFORE framingAnalyzer inspects the cut video (so face boxes & safe zones match the framed video!)
    const rawZoom = Number(seg.zoom);
    const zoomFactor =
      Number.isFinite(rawZoom) && rawZoom >= 1.0 && rawZoom <= 1.25
        ? rawZoom
        : idx % 2 === 1
        ? 1.10
        : 1.0;
    const zoomFilter =
      zoomFactor > 1.01
        ? `,crop=trunc(iw/${zoomFactor.toFixed(3)}/2)*2:trunc(ih/${zoomFactor.toFixed(3)}/2)*2:(iw-ow)/2:(ih-oh)*0.38,scale=iw*${zoomFactor.toFixed(3)}:ih*${zoomFactor.toFixed(3)}:flags=lanczos,scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1`
        : '';

    filterLines.push(`[v_in${idx}]trim=start=${s}:end=${e},setpts=PTS-STARTPTS${zoomFilter}[v${idx}];`);
    if (hasAudio) {
      filterLines.push(
        `[a_in${idx}]atrim=start=${s}:end=${e},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${fadeDur},afade=t=out:st=${fadeOutStart}:d=${fadeDur}[a${idx}];`
      );
      concatInputs.push(`[v${idx}][a${idx}]`);
    } else {
      concatInputs.push(`[v${idx}]`);
    }
  });

  const aCount = hasAudio ? 1 : 0;
  if (hasAudio) {
    filterLines.push(`${concatInputs.join('')}concat=n=${n}:v=1:a=${aCount}[outv][a_cat];`);
    // Studio voice polish AFTER cutting (ASR already ran on raw audio):
    // 80 Hz high-pass rumble removal -> light FFT denoise -> gentle 2.5:1 speech compression -> -14 LUFS loudnorm
    filterLines.push(
      `[a_cat]highpass=f=80,afftdn=nf=-25:nr=10,acompressor=threshold=-18dB:ratio=2.5:attack=15:release=180:makeup=2,loudnorm=I=-14:TP=-1.5:LRA=11[outa]`
    );
  } else {
    filterLines.push(`${concatInputs.join('')}concat=n=${n}:v=1:a=0[outv]`);
  }
  const fullFilter = filterLines.join('\n');

  const useScriptFile = fullFilter.length >= 6000;
  const scriptPath = useScriptFile ? path.join(os.tmpdir(), `edl_graph_${Date.now()}_${Math.random().toString(36).slice(2)}.txt`) : null;
  if (useScriptFile) fs.writeFileSync(scriptPath, fullFilter, 'utf8');
  const cleanupScript = () => { if (scriptPath) try { fs.unlinkSync(scriptPath); } catch {} };

  const args = [
    '-hide_banner',
    '-y',
    '-i', rawVideoPath,
    ...(useScriptFile ? ['-filter_complex_script', scriptPath] : ['-filter_complex', fullFilter]),
    '-map', '[outv]',
    ...(hasAudio ? ['-map', '[outa]'] : []),
    '-fps_mode', 'cfr',
    '-r', String(targetFps),
    ...getH264VideoEncodeArgs({ preset: 'fast', crf: 17, profile: 'high', threads: process.env.FFMPEG_THREADS || '2' }),
    ...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000'] : []),
    '-movflags', '+faststart',
    outputPath,
  ];

  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', args);
    let stderr = '';

    child.stderr.on('data', (d) => {
      stderr += d.toString();
      if (typeof onProgress === 'function') {
        onProgress('CUTTING_MEDIA', 60);
      }
    });

    const cutTimeoutMs = Math.max(360000, Math.min(900000, Math.round((Number(maxDur) || 60) * 3500)));
    const timeout = setTimeout(() => {
      try { child.kill(); } catch {}
      cleanupScript();
      try {
        fs.copyFileSync(rawVideoPath, outputPath);
        resolve({ outputPath, cutCount: cuttableSegments.length, fallbackUsed: true });
      } catch (copyErr) {
        reject(new Error(`FFmpeg cut timed out after ${Math.round(cutTimeoutMs / 1000)}s and copy failed`));
      }
    }, cutTimeoutMs);

    child.on('close', (code) => {
      clearTimeout(timeout);
      cleanupScript();
      if (code === 0 && fs.existsSync(outputPath)) {
        resolve({ outputPath, cutCount: cuttableSegments.length, fallbackUsed: false });
      } else {
        console.warn(`[FFMPEG-CUTTER] FFmpeg exited with code ${code}. Falling back to source copy. Tail: ${stderr.slice(-260)}`);
        try {
          fs.copyFileSync(rawVideoPath, outputPath);
          resolve({ outputPath, cutCount: cuttableSegments.length, fallbackUsed: true, stderrTail: stderr.slice(-260) });
        } catch (copyErr) {
          reject(new Error(`FFmpeg cut failed with code ${code}: ${stderr.slice(-300)}`));
        }
      }
    });

    child.on('error', (err) => {
      clearTimeout(timeout);
      cleanupScript();
      console.warn('[FFMPEG-CUTTER] Spawn error, falling back to source copy:', err.message);
      try {
        fs.copyFileSync(rawVideoPath, outputPath);
        resolve({ outputPath, cutCount: cuttableSegments.length, fallbackUsed: true });
      } catch (copyErr) {
        reject(err);
      }
    });
  });
}

