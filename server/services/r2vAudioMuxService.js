/**
 * ZeroLens R2V Post-Render FFmpeg Audio Mux Service
 *
 * Joins the template's music track onto the generated AI video AFTER video generation completes.
 * Why post-render FFmpeg?
 *   - Sending copyrighted/viral template music into AI video generators (Omni Flash, MAYA, HappyWan)
 *     triggers audio-copyright flags or corrupts generated motion/foley.
 *   - Instead, AI video generators produce clean video (+ natural foley when supported), and this
 *     service losslessly copies the video stream (`-c:v copy`) while joining/mixing the template's
 *     music track in < 1 second.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';

const execFileAsync = promisify(execFile);

const FFMPEG_BIN = ffmpegStatic || 'ffmpeg';
const FFPROBE_BIN = ffprobeStatic?.path || ffprobeStatic || 'ffprobe';

async function hasAudioStream(filePath) {
  try {
    const { stdout } = await execFileAsync(
      FFPROBE_BIN,
      [
        '-v', 'error',
        '-select_streams', 'a',
        '-show_entries', 'stream=codec_type',
        '-of', 'csv=p=0',
        filePath,
      ],
      { timeout: 15000 }
    );
    return String(stdout || '').trim().toLowerCase().includes('audio');
  } catch {
    return false;
  }
}

async function downloadToFile(urlOrPath, destPath, { fetchMedia } = {}) {
  const raw = String(urlOrPath || '').trim();
  if (!raw) throw new Error('Empty media source');

  // Safe local file inside public/ or server/templates/
  if (!/^https?:\/\//i.test(raw)) {
    const cleanRel = raw.replace(/^\/+/, '');
    const candidates = [
      path.resolve(process.cwd(), 'public', cleanRel),
      path.resolve(process.cwd(), cleanRel),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        await fs.promises.copyFile(candidate, destPath);
        return destPath;
      }
    }
    throw new Error(`Local media file not found: ${raw}`);
  }

  if (typeof fetchMedia === 'function') {
    const { buffer } = await fetchMedia(raw, { maxBytes: 120 * 1024 * 1024 });
    await fs.promises.writeFile(destPath, buffer);
    return destPath;
  }

  const res = await fetch(raw, { signal: AbortSignal.timeout(45000) });
  if (!res.ok) {
    throw new Error(`Failed to fetch media (${res.status}): ${raw}`);
  }
  const arrayBuf = await res.arrayBuffer();
  await fs.promises.writeFile(destPath, Buffer.from(arrayBuf));
  return destPath;
}

/**
 * Low-level FFmpeg mux: losslessly copies video from `videoPath` and joins/mixes audio from `musicPath`.
 * Exported directly so unit tests can verify real FFmpeg behavior without network calls.
 */
export async function runFfmpegMusicMux({
  videoPath,
  musicPath,
  outputPath,
  mixWithOriginalAudio = true,
  foleyVolume = 0.72,
  musicVolume = 0.85,
}) {
  const [videoHasAudio, musicHasAudio] = await Promise.all([
    hasAudioStream(videoPath),
    hasAudioStream(musicPath),
  ]);

  if (!musicHasAudio) {
    return { muxed: false, reason: 'music_source_has_no_audio' };
  }

  const args = ['-y', '-i', videoPath, '-i', musicPath];

  if (videoHasAudio && mixWithOriginalAudio) {
    // Keep natural AI foley (footsteps, lighter click, explosion) blended cleanly with template music
    args.push(
      '-filter_complex',
      `[0:a]volume=${foleyVolume}[sfx];[1:a]volume=${musicVolume}[bgm];[sfx][bgm]amix=inputs=2:duration=first:dropout_transition=2[aout]`,
      '-map', '0:v:0',
      '-map', '[aout]',
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest',
      '-movflags', '+faststart',
      outputPath
    );
  } else {
    // Generated video is silent (or replace mode): attach template music track directly
    args.push(
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest',
      '-movflags', '+faststart',
      outputPath
    );
  }

  await execFileAsync(FFMPEG_BIN, args, { timeout: 60000 });
  return {
    muxed: true,
    mode: videoHasAudio && mixWithOriginalAudio ? 'mix_foley_and_music' : 'attach_music',
  };
}

/**
 * High-level helper called right after an R2V video finishes generating.
 * Never throws: if muxing fails for any reason, falls back cleanly to the original `videoUrl`.
 */
export async function muxTemplateMusicOntoVideo({
  videoUrl,
  musicSourceUrl,
  jobId = 'r2v',
  userId = 'anon',
  storageService = null,
  resolveToPublicUrl = null,
  fetchAllowedProxyResource = null,
  mixWithOriginalAudio = true,
} = {}) {
  const rawVideoUrl = String(videoUrl || '').trim();
  const rawMusicUrl = String(musicSourceUrl || '').trim();
  if (!rawVideoUrl || !rawMusicUrl) {
    return { videoUrl: rawVideoUrl, muxed: false, reason: 'missing_source' };
  }

  const resolvedVideoUrl =
    !/^https?:\/\//i.test(rawVideoUrl) && typeof resolveToPublicUrl === 'function'
      ? resolveToPublicUrl(rawVideoUrl)
      : rawVideoUrl;

  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), `zerolens-r2v-mux-${jobId}-`));
  const genVideoPath = path.join(tmpDir, 'generated.mp4');
  const musicSrcPath = path.join(tmpDir, 'music_src.media');
  const outputPath = path.join(tmpDir, 'final_muxed.mp4');

  try {
    await Promise.all([
      downloadToFile(resolvedVideoUrl, genVideoPath, { fetchMedia: fetchAllowedProxyResource }),
      downloadToFile(rawMusicUrl, musicSrcPath, { fetchMedia: fetchAllowedProxyResource }),
    ]);

    const muxResult = await runFfmpegMusicMux({
      videoPath: genVideoPath,
      musicPath: musicSrcPath,
      outputPath,
      mixWithOriginalAudio,
    });

    if (!muxResult.muxed || !fs.existsSync(outputPath)) {
      return { videoUrl: rawVideoUrl, muxed: false, reason: muxResult.reason || 'mux_skipped' };
    }

    const finalBuffer = await fs.promises.readFile(outputPath);
    const safeUser = String(userId || 'anon').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36) || 'anon';
    const fileName = `users/${safeUser}/r2v/${jobId}_muxed_${crypto.randomBytes(3).toString('hex')}.mp4`;

    let uploadedUrl = null;
    if (storageService && typeof storageService.uploadToR2 === 'function') {
      uploadedUrl = await storageService.uploadToR2(finalBuffer, fileName, 'video/mp4');
    } else if (storageService && typeof storageService.uploadToGCS === 'function') {
      uploadedUrl = await storageService.uploadToGCS(finalBuffer, fileName, 'video/mp4');
    } else {
      // Local dev fallback: save under public/uploads/r2v-muxed
      const localDir = path.resolve(process.cwd(), 'public', 'uploads', 'r2v-muxed');
      await fs.promises.mkdir(localDir, { recursive: true });
      const localName = `${jobId}_muxed_${Date.now()}.mp4`;
      await fs.promises.writeFile(path.join(localDir, localName), finalBuffer);
      uploadedUrl = `/uploads/r2v-muxed/${localName}`;
    }

    if (!uploadedUrl) {
      return { videoUrl: rawVideoUrl, muxed: false, reason: 'upload_returned_empty' };
    }

    console.log(`[R2V-AUDIO-MUX] ✅ ${jobId} joined template music via FFmpeg (${muxResult.mode}) -> ${uploadedUrl}`);
    return {
      videoUrl: uploadedUrl,
      muxed: true,
      mode: muxResult.mode,
    };
  } catch (err) {
    console.warn(`[R2V-AUDIO-MUX] ⚠️ ${jobId} post-render music mux skipped (returning original video):`, err?.message || err);
    return {
      videoUrl: rawVideoUrl,
      muxed: false,
      error: err?.message || String(err),
    };
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
