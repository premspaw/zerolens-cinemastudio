// server/lib/gpuAcceleration.js — Runtime GPU (NVIDIA NVENC + Hardware WebGL) detection,
// FFmpeg/Chromium argument builder, and scale-to-zero Cloud Run GPU worker dispatcher.

import fs from 'fs';
import { execFileSync } from 'child_process';

let _cachedCaps = null;

function isTruthyEnv(val) {
  return /^(1|true|yes|on)$/i.test(String(val || '').trim());
}

function isFalsyEnv(val) {
  return /^(0|false|no|off)$/i.test(String(val || '').trim());
}

/**
 * Detects whether an NVIDIA GPU + FFmpeg h264_nvenc encoder are available on this host.
 * Cached for process lifetime; override with USE_GPU_NVENC=0|1 and USE_GPU_CHROMIUM=0|1.
 */
export function detectGpuCapabilities({ ffmpegBin = process.env.REELS_FFMPEG_PATH || 'ffmpeg', forceRefresh = false } = {}) {
  if (_cachedCaps && !forceRefresh) return _cachedCaps;

  const hasNvidiaDev =
    fs.existsSync('/dev/nvidia0') ||
    fs.existsSync('/dev/nvidiactl') ||
    Boolean(process.env.NVIDIA_VISIBLE_DEVICES && process.env.NVIDIA_VISIBLE_DEVICES !== 'void' && process.env.NVIDIA_VISIBLE_DEVICES !== 'none');

  let ffmpegHasNvenc = false;
  if (!isFalsyEnv(process.env.USE_GPU_NVENC)) {
    if (hasNvidiaDev || isTruthyEnv(process.env.USE_GPU_NVENC)) {
      try {
        const out = execFileSync(ffmpegBin, ['-hide_banner', '-encoders'], {
          encoding: 'utf8',
          timeout: 4000,
          stdio: ['ignore', 'pipe', 'ignore'],
        });
        ffmpegHasNvenc = /\bh264_nvenc\b/.test(out);
      } catch (_) {
        ffmpegHasNvenc = false;
      }
    }
  }

  const useNvenc = isFalsyEnv(process.env.USE_GPU_NVENC)
    ? false
    : (isTruthyEnv(process.env.USE_GPU_NVENC) ? ffmpegHasNvenc : (hasNvidiaDev && ffmpegHasNvenc));

  const useGpuChromium = isFalsyEnv(process.env.USE_GPU_CHROMIUM)
    ? false
    : (isTruthyEnv(process.env.USE_GPU_CHROMIUM) || hasNvidiaDev);

  _cachedCaps = {
    hasGpuDevice: hasNvidiaDev,
    ffmpegHasNvenc,
    useNvenc,
    useGpuChromium,
    workerMode: isTruthyEnv(process.env.GPU_RENDER_WORKER_MODE),
    remoteWorkerUrl: getRemoteGpuWorkerUrl(),
  };
  return _cachedCaps;
}

const NVENC_PRESET_MAP = {
  ultrafast: 'p1',
  superfast: 'p2',
  veryfast: 'p2',
  faster: 'p3',
  fast: 'p4',
  medium: 'p5',
  slow: 'p6',
  slower: 'p7',
};

/**
 * Returns FFmpeg H.264 video encoding flags.
 * Uses NVIDIA NVENC (`h264_nvenc`) when a GPU is available, and falls back to `libx264` on CPU.
 */
export function getH264VideoEncodeArgs({
  preset = 'fast',
  crf = 18,
  profile = 'high',
  threads = null,
  ffmpegBin = process.env.REELS_FFMPEG_PATH || 'ffmpeg',
} = {}) {
  const caps = detectGpuCapabilities({ ffmpegBin });
  const safeCrf = Math.max(12, Math.min(35, Number(crf) || 18));

  const colorTags = [
    '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-color_range', 'tv',
  ];

  if (caps.useNvenc) {
    const nvPreset = NVENC_PRESET_MAP[String(preset || 'fast').toLowerCase()] || 'p4';
    return [
      '-c:v', 'h264_nvenc',
      '-preset', nvPreset,
      '-tune', 'hq',
      '-rc', 'vbr',
      '-cq', String(safeCrf),
      '-b:v', '0',
      ...(profile ? ['-profile:v', String(profile)] : []),
      ...colorTags,
    ];
  }

  const cpuArgs = [
    '-c:v', 'libx264',
    ...(profile ? ['-profile:v', String(profile)] : []),
    '-preset', String(preset || 'fast'),
    '-crf', String(safeCrf),
  ];
  if (threads != null && String(threads).trim() !== '') {
    cpuArgs.push('-threads', String(threads));
  }
  cpuArgs.push(...colorTags);
  return cpuArgs;
}

/**
 * Returns Chromium launch args tuned for either hardware GPU (Vulkan/ANGLE) or CPU SwiftShader.
 */
export function getChromiumLaunchArgs({ extraArgs = [] } = {}) {
  const caps = detectGpuCapabilities();
  const base = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-webgl'];
  if (caps.useGpuChromium) {
    base.push(
      '--ignore-gpu-blocklist',
      '--enable-gpu-rasterization',
      '--enable-zero-copy',
      '--use-gl=angle',
      '--use-angle=vulkan',
      '--enable-features=Vulkan'
    );
  } else {
    base.push('--use-gl=angle', '--use-angle=swiftshader');
  }
  return [...base, ...(Array.isArray(extraArgs) ? extraArgs : [])];
}

export function getRemoteGpuWorkerUrl() {
  if (isTruthyEnv(process.env.GPU_RENDER_WORKER_MODE)) return '';
  const raw = String(process.env.GPU_RENDER_WORKER_URL || '').trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(raw) ? raw : '';
}

export function isRemoteGpuWorkerConfigured() {
  return Boolean(getRemoteGpuWorkerUrl());
}

let _lastWarmupAt = 0;

/**
 * Non-blocking fire-and-forget wakeup ping to the scale-to-zero GPU worker (`/health`).
 * Call at the start of AI codegen / audio analysis so container cold-start (12–20s)
 * overlaps completely with LLM generation and costs 0ms when actual rendering begins.
 */
export function warmGpuWorker() {
  const baseUrl = getRemoteGpuWorkerUrl();
  if (!baseUrl) return;
  const now = Date.now();
  if (now - _lastWarmupAt < 20000) return;
  _lastWarmupAt = now;
  const secret = String(process.env.GPU_RENDER_WORKER_SECRET || '').trim();
  fetch(`${baseUrl}/health`, {
    method: 'GET',
    headers: secret ? { 'x-gpu-worker-secret': secret } : {},
    signal: AbortSignal.timeout(75000),
  }).catch(() => {});
}

/**
 * Calls the scale-to-zero Cloud Run GPU worker with automatic cold-start retry.
 * Returns the parsed Response on 2xx, or null if unavailable (so callers fall back to local CPU).
 */
export async function fetchGpuWorker(endpointPath, { method = 'POST', headers = {}, body, timeoutMs = 420000 } = {}) {
  const baseUrl = getRemoteGpuWorkerUrl();
  if (!baseUrl) return null;

  const url = `${baseUrl}${endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`}`;
  const secret = String(process.env.GPU_RENDER_WORKER_SECRET || '').trim();
  const reqHeaders = {
    ...(secret ? { 'x-gpu-worker-secret': secret } : {}),
    ...headers,
  };

  // Up to 2 attempts: handles Cloud Run scale-from-zero 503/cold-start hiccups gracefully.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const resp = await fetch(url, {
        method,
        headers: reqHeaders,
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (resp.ok) return resp;
      if ((resp.status === 502 || resp.status === 503 || resp.status === 504) && attempt === 1) {
        console.warn(`[GPU-WORKER] Cold-start/transient ${resp.status} on ${endpointPath}, retrying once...`);
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      const errText = await resp.text().catch(() => '');
      console.warn(`[GPU-WORKER] ${endpointPath} failed (${resp.status}): ${errText.slice(0, 240)}`);
      return null;
    } catch (err) {
      if (attempt === 1) {
        console.warn(`[GPU-WORKER] ${endpointPath} attempt 1 error (${err.message}), retrying once...`);
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      console.warn(`[GPU-WORKER] ${endpointPath} unreachable, falling back to local CPU:`, err.message);
      return null;
    }
  }
  return null;
}

