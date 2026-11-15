// ─────────────────────────────────────────────────────────────────────────────
// IMAGE STORYTELLER — FFmpeg compositor.
// Per-scene zoompan segments → concat → mux voiceover. Image Storyteller 2
// honours each scene's camera_animation (storytellerCamera.js) + fades;
// v1 keeps its alternating Ken Burns move.
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { story2ZoomExpr } from './storytellerCamera.js';

const execFileAsync = promisify(execFile);

export async function renderServerSideStoryMp4({ runDir, scenes = [], audioPath = null, duration = 15, aspectRatio = '9:16', cinematicV2 = false }) {
  const outMp4 = path.join(runDir, 'final_cinematic_story.mp4');
  const validScenes = scenes.filter((s) => s.localFilePath && fs.existsSync(s.localFilePath));
  if (validScenes.length === 0) return null;

  const W = aspectRatio === '16:9' ? 1280 : 720;
  const H = aspectRatio === '16:9' ? 720 : 1280;
  const fps = 25;

  try {
    const segmentFiles = [];
    for (let i = 0; i < validScenes.length; i++) {
      const sc = validScenes[i];
      const segDur = Math.max(1.5, Number(sc.duration) || +(duration / validScenes.length).toFixed(2));
      const frames = Math.max(25, Math.round(segDur * fps));
      const segPath = path.join(runDir, `seg_${i}.mp4`);

      // Smooth Ken Burns zoompan per scene. Image Storyteller 2 honours the
      // director's per-scene camera_animation; v1 keeps its alternating move.
      const zoomExpr = cinematicV2
        ? story2ZoomExpr(sc.cameraMotion, frames)
        : i % 2 === 0
          ? `z='min(zoom+0.0012,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`
          : `z='if(eq(on,1),1.14,max(1.0,zoom-0.0012))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
      const fadeFilter = cinematicV2
        ? `,fade=t=in:st=0:d=0.35,fade=t=out:st=${Math.max(0.1, segDur - 0.35).toFixed(2)}:d=0.35`
        : '';
      const hasFgCutout = Boolean(sc.foregroundFilePath && fs.existsSync(sc.foregroundFilePath));

      if (hasFgCutout) {
        const fgMotion = String(sc.foregroundMotion || 'pop_up');
        const easeDur = Math.min(0.65, segDur * 0.32).toFixed(2);
        // Ease-out quadratic progress p = 1 - pow(1 - min(1, t/easeDur), 2)
        const pExpr = `(1-pow(1-min(1\\,t/${easeDur})\\,2))`;
        const fgX =
          fgMotion === 'pop_in_left'
            ? `(W-w)/2 - (1-${pExpr})*${Math.round(W * 0.45)} + sin(t*1.2)*10`
            : fgMotion === 'pop_in_right'
              ? `(W-w)/2 + (1-${pExpr})*${Math.round(W * 0.45)} - sin(t*1.2)*10`
              : `(W-w)/2 + sin(t*1.1)*12`;
        const fgY =
          fgMotion === 'pop_up'
            ? `H-h + (1-${pExpr})*${Math.round(H * 0.28)} + cos(t*1.4)*6`
            : `(H-h)/2 + ${Math.round(H * 0.04)} + cos(t*1.4)*8`;

        await execFileAsync(
          'ffmpeg',
          [
            '-y',
            '-loop',
            '1',
            '-i',
            sc.localFilePath,
            '-loop',
            '1',
            '-i',
            sc.foregroundFilePath,
            '-filter_complex',
            `[0:v]scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},zoompan=${zoomExpr}:d=${frames}:s=${W}x${H}:fps=${fps},format=rgba[bg];` +
              `[1:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,format=rgba[fg];` +
              `[bg][fg]overlay=x='${fgX}':y='${fgY}':shortest=1:format=auto,format=yuv420p${fadeFilter}[v]`,
            '-map',
            '[v]',
            '-t',
            String(segDur),
            '-c:v',
            'libx264',
            '-preset',
            'ultrafast',
            '-pix_fmt',
            'yuv420p',
            segPath,
          ],
          { timeout: 60000 }
        );
      } else {
        await execFileAsync(
          'ffmpeg',
          [
            '-y',
            '-loop',
            '1',
            '-i',
            sc.localFilePath,
            '-vf',
            `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},zoompan=${zoomExpr}:d=${frames}:s=${W}x${H}:fps=${fps},format=yuv420p${fadeFilter}`,
            '-t',
            String(segDur),
            '-c:v',
            'libx264',
            '-preset',
            'ultrafast',
            '-pix_fmt',
            'yuv420p',
            segPath,
          ],
          { timeout: 60000 }
        );
      }
      if (fs.existsSync(segPath)) segmentFiles.push(segPath);
    }

    if (segmentFiles.length === 0) return null;

    const concatListPath = path.join(runDir, 'concat_list.txt');
    const concatBody = segmentFiles
      .map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
      .join('\n');
    fs.writeFileSync(concatListPath, concatBody, 'utf8');

    const args = ['-y', '-f', 'concat', '-safe', '0', '-i', concatListPath];
    if (audioPath && fs.existsSync(audioPath)) {
      args.push('-i', audioPath, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', outMp4);
    } else {
      args.push('-c:v', 'copy', outMp4);
    }

    await execFileAsync('ffmpeg', args, { timeout: 60000 });
    return fs.existsSync(outMp4) ? outMp4 : null;
  } catch (err) {
    console.warn('[ImageStory FFmpeg MP4 render] non-fatal warning:', err?.message);
    return null;
  }
}
