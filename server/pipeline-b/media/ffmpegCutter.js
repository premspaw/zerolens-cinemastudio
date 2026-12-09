// server/pipeline-b/media/ffmpegCutter.js — Frame-Accurate Fast Media Cutter
// Strict ZeroLens Law: File must remain <= 600 lines.

import { execFileSync, spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  fetchGpuWorker,
  getH264VideoEncodeArgs,
  isRemoteGpuWorkerConfigured,
  isGpuWorkerStrict,
  GpuWorkerError,
} from '../../lib/gpuAcceleration.js';

const snapToFrame = (t, fps) => Math.round(t * fps) / fps;

function probeEvenDimensions(videoPath, fallbackW, fallbackH) {
  const even = (n) => (Number.isFinite(n) && n >= 16 ? Math.floor(n / 2) * 2 : 0);
  const w0 = even(Number(fallbackW));
  const h0 = even(Number(fallbackH));
  if (w0 && h0) return { width: w0, height: h0 };
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', videoPath],
      { encoding: 'utf8', timeout: 8000, stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    const m = out.match(/(\d+)\s*x\s*(\d+)/i);
    if (m) {
      const pw = even(Number(m[1]));
      const ph = even(Number(m[2]));
      if (pw && ph) return { width: pw, height: ph };
    }
  } catch {}
  return { width: 0, height: 0 };
}

/**
 * Fast ingest preparation: extracts a 16 kHz mono PCM WAV in <0.5s for ASR WITHOUT
 * re-encoding the entire raw video on Cloud Run CPU (VFR -> 30fps CFR + auto-rotation
 * is performed once on the Modal NVIDIA T4 NVENC GPU inside buildCleanCutVideo).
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
  if (!hasAudio || !wav16kPath) {
    return { normalized: false, videoPath: inputPath, wav16kPath: null, fps: safeFps, fastIngest: true };
  }
  const args = [
    '-hide_banner',
    '-y',
    '-i', inputPath,
    '-map', '0:a:0?',
    '-vn',
    '-ac', '1',
    '-ar', '16000',
    '-c:a', 'pcm_s16le',
    wav16kPath,
  ];

  return new Promise((resolve) => {
    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve({ normalized: false, videoPath: inputPath, wav16kPath: null, fps: safeFps, error: 'Ingest WAV extraction timed out' });
    }, Math.min(timeoutMs, 60000));
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ normalized: false, videoPath: inputPath, wav16kPath: null, fps: safeFps, error: err.message });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const okWav = Boolean(wav16kPath && fs.existsSync(wav16kPath) && fs.statSync(wav16kPath).size > 256);
      resolve({
        normalized: false,
        videoPath: inputPath,
        wav16kPath: okWav ? wav16kPath : null,
        fps: safeFps,
        fastIngest: true,
        ...(okWav || code === 0 ? {} : { error: stderr.slice(-260) }),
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
  width = 0,
  height = 0,
  skipRemoteGpu = false,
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

  // Offload H.264 jump-cut + zoom + studio voice polish to Modal NVENC GPU worker when configured
  const rawSizeBytes = fs.statSync(rawVideoPath).size;
  const GPU_UPLOAD_CEILING_BYTES = 250 * 1024 * 1024;
  // Above the ceiling the source cannot be uploaded, so this cut genuinely has to run on CPU.
  // That is a capability limit, not a broken worker — but it must never be a *silent* skip.
  if (!skipRemoteGpu && isRemoteGpuWorkerConfigured() && rawSizeBytes > GPU_UPLOAD_CEILING_BYTES) {
    console.warn(
      `[FFMPEG-CUTTER] Source is ${(rawSizeBytes / 1048576).toFixed(1)}MB, above the ` +
        `${GPU_UPLOAD_CEILING_BYTES / 1048576}MB GPU upload ceiling — rendering this cut on local CPU.`,
    );
  }
  if (!skipRemoteGpu && isRemoteGpuWorkerConfigured() && rawSizeBytes <= GPU_UPLOAD_CEILING_BYTES) {
    try {
      if (typeof onProgress === 'function') onProgress('CUTTING_MEDIA', 55);
      const form = new FormData();
      form.append('rawVideo', new Blob([fs.readFileSync(rawVideoPath)], { type: 'video/mp4' }), 'raw_video.mp4');
      form.append('edlSegments', JSON.stringify(cuttableSegments));
      form.append('rawDuration', String(rawDuration || 0));
      form.append('hasAudio', hasAudio ? '1' : '0');
      form.append('fps', String(fps || 30));
      form.append('width', String(width || 0));
      form.append('height', String(height || 0));
      const gpuResp = await fetchGpuWorker('/render/z-editor-cut', {
        method: 'POST',
        body: form,
        timeoutMs: 180000,
      });
      if (gpuResp) {
        const ctype = (gpuResp.headers.get('content-type') || '').toLowerCase();
        if (ctype.includes('text/html') || ctype.includes('application/json')) {
          throw new GpuWorkerError(
            `/render/z-editor-cut returned "${ctype}" instead of video/mp4.`,
            { endpointPath: '/render/z-editor-cut' },
          );
        }
        const buf = Buffer.from(await gpuResp.arrayBuffer());
        if (buf.length <= 4096) {
          throw new GpuWorkerError(
            `/render/z-editor-cut returned a ${buf.length}-byte body instead of an MP4.`,
            { endpointPath: '/render/z-editor-cut' },
          );
        }
        fs.writeFileSync(outputPath, buf);
        const ms = gpuResp.headers.get('x-render-ms') || '?';
        console.log(`[FFMPEG-CUTTER] ✅ Offloaded ${cuttableSegments.length} cuts to Modal NVENC GPU worker (${buf.length} bytes in ${ms}ms)`);
        return { outputPath, cutCount: cuttableSegments.length, fallbackUsed: false, renderedOnGpu: true };
      }
    } catch (gpuErr) {
      // Strict (default): surface the failure — never let a broken GPU deploy look like a slow success.
      if (isGpuWorkerStrict()) throw gpuErr;
      console.warn('[FFMPEG-CUTTER] Modal GPU cut unavailable, falling back to local CPU:', gpuErr?.message);
    }
  }

  const maxDur = typeof rawDuration === 'number' && rawDuration > 0 ? rawDuration : 9999;
  const targetFps = Math.max(24, Math.min(60, Math.round(Number(fps) || 30)));
  const n = cuttableSegments.length;
  const dims = probeEvenDimensions(rawVideoPath, width, height);
  const hasExactDims = dims.width >= 16 && dims.height >= 16;

  const runCutPass = ({ enableZoom = false, enableVoicePolish = true } = {}) => {
    const filterLines = [];
    const concatInputs = [];

    // Normalize VFR source once before splitting & trimming (prevents VFR/keyframe drift)
    const vSplitPads = cuttableSegments.map((_, i) => `[v_in${i}]`).join('');
    const rootScale = hasExactDims
      ? `scale=${dims.width}:${dims.height}`
      : 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
    filterLines.push(`[0:v]fps=${targetFps},settb=AVTB,${rootScale},setsar=1,format=yuv420p,split=${n}${vSplitPads};`);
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
      const fadeDur = Math.min(0.012, Math.max(0.008, +(segDur / 6).toFixed(4)));
      const fadeOutStart = Math.max(0, +(segDur - fadeDur).toFixed(4));

      // Alternate subtle 100% / ~110% punch-in zoom across jump cuts to mask visual jumps
      // ONLY when exact even target dimensions are known so concat inputs NEVER differ by 2px!
      const rawZoom = Number(seg.zoom);
      const zoomFactor =
        Number.isFinite(rawZoom) && rawZoom >= 1.0 && rawZoom <= 1.25
          ? rawZoom
          : idx % 2 === 1
          ? 1.10
          : 1.0;
      let zoomFilter = '';
      if (enableZoom && hasExactDims && zoomFactor > 1.01) {
        const cropW = Math.max(16, Math.floor(dims.width / zoomFactor / 2) * 2);
        const cropH = Math.max(16, Math.floor(dims.height / zoomFactor / 2) * 2);
        zoomFilter = `,crop=${cropW}:${cropH}:(iw-ow)/2:(ih-oh)*0.38,scale=${dims.width}:${dims.height}:flags=lanczos,setsar=1`;
      }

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
      if (enableVoicePolish) {
        filterLines.push(`${concatInputs.join('')}concat=n=${n}:v=1:a=${aCount}[outv][a_cat];`);
        // Studio voice polish AFTER cutting (ASR already ran on raw audio):
        // 80 Hz high-pass rumble removal -> light FFT denoise -> gentle 2.5:1 speech compression -> -14 LUFS loudnorm
        filterLines.push(
          `[a_cat]highpass=f=80,afftdn=nf=-25:nr=10,acompressor=threshold=-18dB:ratio=2.5:attack=15:release=180:makeup=2,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[outa]`
        );
      } else {
        filterLines.push(`${concatInputs.join('')}concat=n=${n}:v=1:a=${aCount}[outv][outa]`);
      }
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
      '-g', String(targetFps * 2),
      ...getH264VideoEncodeArgs({ preset: 'fast', crf: 18, profile: 'high', threads: process.env.FFMPEG_THREADS || '2' }),
      ...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2'] : []),
      '-movflags', '+faststart',
      outputPath,
    ];

    return new Promise((resolve) => {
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
        resolve({ ok: false, code: -1, stderr: `FFmpeg cut timed out after ${Math.round(cutTimeoutMs / 1000)}s` });
      }, cutTimeoutMs);

      child.on('close', (code) => {
        clearTimeout(timeout);
        cleanupScript();
        const ok = code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1024;
        resolve({ ok, code, stderr });
      });

      child.on('error', (err) => {
        clearTimeout(timeout);
        cleanupScript();
        resolve({ ok: false, code: -1, stderr: err.message });
      });
    });
  };

  // Pass 1: Full quality frame-accurate cut with punch-in zoom & studio voice polish
  const pass1 = await runCutPass({ enableZoom: true, enableVoicePolish: true });
  if (pass1.ok) {
    return { outputPath, cutCount: cuttableSegments.length, fallbackUsed: false };
  }

  console.warn(`[FFMPEG-CUTTER] Primary cut pass exited with code ${pass1.code}. Retrying clean cut without zoom/voice polish. Tail: ${pass1.stderr.slice(-600)}`);
  // Pass 2: Safe frame-accurate cut without zoom/afftdn so silences & bad takes are STILL trimmed
  const pass2 = await runCutPass({ enableZoom: false, enableVoicePolish: false });
  if (pass2.ok) {
    return { outputPath, cutCount: cuttableSegments.length, fallbackUsed: false };
  }

  console.warn(`[FFMPEG-CUTTER] Safe cut pass also exited with code ${pass2.code}. Falling back to source copy. Tail: ${pass2.stderr.slice(-600)}`);
  try {
    fs.copyFileSync(rawVideoPath, outputPath);
    return { outputPath, cutCount: cuttableSegments.length, fallbackUsed: true, stderrTail: pass2.stderr.slice(-400) };
  } catch (copyErr) {
    throw new Error(`FFmpeg cut failed with code ${pass2.code}: ${pass2.stderr.slice(-400)}`);
  }
}

