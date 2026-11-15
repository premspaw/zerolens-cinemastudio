// server/pipeline-b/media/ffmpegCutter.js — Frame-Accurate Fast Media Cutter
// Strict ZeroLens Law: File must remain <= 600 lines.

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

/**
 * Executes frame-accurate cuts on a source video to generate clean_video.mp4
 * using FFmpeg select and concat filter complexes.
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
    // If no cuts, copy the raw video
    fs.copyFileSync(rawVideoPath, outputPath);
    return { outputPath, cutCount: 0, duration: 0, fallbackUsed: false };
  }

  const maxDur = typeof rawDuration === 'number' && rawDuration > 0 ? rawDuration : 9999;
  const filterParts = [];
  const concatInputs = [];
  const targetFps = Math.max(24, Math.min(60, Math.round(Number(fps) || 30))); // Frame-locked timebase matching remapWordsToEdit

  cuttableSegments.forEach((seg, idx) => {
    const rawStartFrame = Math.round(Math.max(0, Math.min(maxDur - 0.05, seg.rawStart)) * targetFps);
    const rawEndFrame = Math.max(rawStartFrame + 1, Math.round(Math.min(maxDur, Math.max(seg.rawStart + 0.1, seg.rawEnd)) * targetFps));
    const s = (rawStartFrame / targetFps).toFixed(4);
    const e = (rawEndFrame / targetFps).toFixed(4);
    const segDur = Math.max(0.05, +(e - s).toFixed(4));
    const fadeDur = Math.min(0.01, +(segDur / 4).toFixed(4));
    const fadeOutStart = Math.max(0, +(segDur - fadeDur).toFixed(4));

    filterParts.push(
      `[0:v]trim=start=${s}:end=${e},setpts=PTS-STARTPTS,fps=${targetFps},scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p,setsar=1[v${idx}]`
    );
    if (hasAudio) {
      filterParts.push(
        `[0:a]atrim=start=${s}:end=${e},asetpts=PTS-STARTPTS,aresample=async=1:first_pts=0,afade=t=in:ss=0:d=${fadeDur},afade=t=out:st=${fadeOutStart}:d=${fadeDur}[a${idx}]`
      );
      concatInputs.push(`[v${idx}][a${idx}]`);
    } else {
      concatInputs.push(`[v${idx}]`);
    }
  });

  const aCount = hasAudio ? 1 : 0;
  const concatFilter = `${concatInputs.join('')}concat=n=${cuttableSegments.length}:v=1:a=${aCount}${hasAudio ? '[outv][outa]' : '[outv]'}`;
  const fullFilter = `${filterParts.join(';')};${concatFilter}`;

  const args = [
    '-y',
    '-i', rawVideoPath,
    '-filter_complex', fullFilter,
    '-map', '[outv]',
    ...(hasAudio ? ['-map', '[outa]'] : []),
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-preset', 'veryfast',
    '-crf', '22',
    '-r', String(targetFps),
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

    const timeout = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      // Fallback: Copy raw video if timeout occurs
      try {
        fs.copyFileSync(rawVideoPath, outputPath);
        resolve({ outputPath, cutCount: cuttableSegments.length, fallbackUsed: true });
      } catch (copyErr) {
        reject(new Error('FFmpeg cut timed out after 120s and copy failed'));
      }
    }, 120000);

    child.on('close', (code) => {
      clearTimeout(timeout);
      if (code === 0 && fs.existsSync(outputPath)) {
        resolve({ outputPath, cutCount: cuttableSegments.length, fallbackUsed: false });
      } else {
        // Fallback gracefully to raw video copy to keep system resilient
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

