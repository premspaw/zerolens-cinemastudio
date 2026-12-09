// server/pipeline-b/media/mediaProbe.js — High-Precision Media Probing
// Strict ZeroLens Law: File must remain <= 600 lines.

import { spawn } from 'child_process';
import fs from 'fs';

/**
 * Runs ffprobe on a video file to extract duration, dimensions, fps, and stream metadata.
 */
export async function probeMediaExact(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File does not exist for media probe: ${filePath}`);
  }

  return new Promise((resolve) => {
    const args = [
      '-v', 'error',
      '-show_entries', 'format=duration,size,bit_rate:stream=index,codec_type,width,height,avg_frame_rate,r_frame_rate,duration,nb_frames:stream_tags=rotate:stream_side_data=rotation',
      '-of', 'json',
      filePath,
    ];

    const child = spawn(process.env.REELS_FFPROBE_PATH || 'ffprobe', args);
    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });

    const timeout = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve(createFallbackProbe(filePath));
    }, 15000);

    child.on('close', (code) => {
      clearTimeout(timeout);
      if (code !== 0 || !stdout.trim()) {
        return resolve(createFallbackProbe(filePath));
      }

      try {
        const data = JSON.parse(stdout);
        const videoStream = (data.streams || []).find((s) => s.codec_type === 'video');
        const audioStream = (data.streams || []).find((s) => s.codec_type === 'audio');

        let width = Number(videoStream?.width) || 1080;
        let height = Number(videoStream?.height) || 1920;
        const sideRot = Array.isArray(videoStream?.side_data_list)
          ? videoStream.side_data_list.find((d) => d && d.rotation !== undefined)?.rotation
          : undefined;
        const rawRot = Number(videoStream?.tags?.rotate ?? sideRot ?? 0) || 0;
        const normRot = ((Math.round(rawRot) % 360) + 360) % 360;
        if (normRot === 90 || normRot === 270) {
          const tmp = width;
          width = height;
          height = tmp;
        }
        const formatDuration = Number(data.format?.duration) || 0;
        const videoDuration = Number(videoStream?.duration) || formatDuration;
        const audioDuration = Number(audioStream?.duration) || formatDuration;

        // Calculate average frame rate
        let fps = 30.0;
        if (videoStream?.avg_frame_rate) {
          const [num, den] = videoStream.avg_frame_rate.split('/').map(Number);
          if (den && den > 0) fps = +(num / den).toFixed(2);
        }

        const isVfr = videoStream?.r_frame_rate && videoStream.avg_frame_rate && videoStream.r_frame_rate !== videoStream.avg_frame_rate;
        const finalDuration = videoDuration > 0 ? videoDuration : formatDuration || 30.0;

        resolve({
          width,
          height,
          duration: +finalDuration.toFixed(2),
          fps,
          isVfr: !!isVfr,
          hasAudio: !!audioStream,
          sizeBytes: Number(data.format?.size) || 0,
        });
      } catch (parseErr) {
        resolve(createFallbackProbe(filePath));
      }
    });

    child.on('error', () => {
      clearTimeout(timeout);
      resolve(createFallbackProbe(filePath));
    });
  });
}

function createFallbackProbe(filePath) {
  let size = 0;
  try { size = fs.statSync(filePath).size; } catch {}
  return {
    width: 1080,
    height: 1920,
    duration: 30.0,
    fps: 30.0,
    isVfr: false,
    hasAudio: true,
    sizeBytes: size,
    isFallback: true,
  };
}

