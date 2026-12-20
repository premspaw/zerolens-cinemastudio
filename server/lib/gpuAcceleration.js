// server/lib/gpuAcceleration.js — Runtime GPU (NVIDIA NVENC + Hardware WebGL) detection,
// FFmpeg/Chromium argument builder, and scale-to-zero GPU worker dispatcher (Modal T4).
//
// FALLBACK CONTRACT — read before touching fetchGpuWorker:
//   * Worker NOT configured (no GPU_RENDER_WORKER_URL, or MODE loop guard): `null` is returned and
//     callers render on CPU. That is a deliberate configuration, not a failure — stay quiet.
//   * Worker CONFIGURED but the render fails (404 wrong address, 401 bad secret, timeout, garbage
//     body): `GpuWorkerError` is thrown. Never silently degrade to CPU here — a broken GPU deploy
//     must surface as a failed export, not as a 10x-slower render that looks like success.
//   Escape hatch for the old behaviour: GPU_RENDER_STRICT=0.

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
  threads = process.env.FFMPEG_THREADS || null,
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

/**
 * Raised when a render was dispatched to the GPU worker and the worker failed.
 * Callers must NOT catch this into a local CPU render — it means the GPU path the operator
 * configured is broken (wrong URL, wrong secret, cold-start exceeded, truncated body).
 */
export class GpuWorkerError extends Error {
  constructor(message, { status = null, endpointPath = '' } = {}) {
    super(message);
    this.name = 'GpuWorkerError';
    this.status = status;
    this.endpointPath = endpointPath;
    this.isGpuWorkerError = true;
  }
}

/**
 * Strict by default: a configured-but-failing GPU worker throws `GpuWorkerError` so the export
 * fails loudly. Set GPU_RENDER_STRICT=0 to restore the legacy silent CPU fallback.
 */
export function isGpuWorkerStrict() {
  return !isFalsyEnv(process.env.GPU_RENDER_STRICT);
}

/**
 * Single-shape fallback decision for callers whose "give up" action is to return `null`:
 * throws in strict mode, warns and returns `null` when GPU_RENDER_STRICT=0.
 */
export function gpuWorkerFailure(message, { status = null, endpointPath = '' } = {}) {
  if (isGpuWorkerStrict()) throw new GpuWorkerError(message, { status, endpointPath });
  console.warn(`[GPU-WORKER] ${message} — falling back to local CPU (GPU_RENDER_STRICT=0).`);
  return null;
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
 * Calls the scale-to-zero GPU worker with automatic cold-start retry.
 * Returns the parsed Response on 2xx. Returns `null` only when the worker is not configured
 * (or GPU_RENDER_STRICT=0); otherwise throws `GpuWorkerError` so failures stay visible.
 */
export async function fetchGpuWorker(endpointPath, { method = 'POST', headers = {}, body, timeoutMs = 420000 } = {}) {
  const baseUrl = getRemoteGpuWorkerUrl();
  if (!baseUrl) return null;

  const url = `${baseUrl}${endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`}`;
  const strict = isGpuWorkerStrict();
  const secret = String(process.env.GPU_RENDER_WORKER_SECRET || '').trim();
  const reqHeaders = {
    ...(secret ? { 'x-gpu-worker-secret': secret } : {}),
    ...headers,
  };

  // Up to 2 attempts: handles Modal/Cloud Run scale-from-zero 503/cold-start hiccups gracefully.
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
      // 404 here almost never means "typo in the path". Two causes, both about the ADDRESS:
      // (a) it lacks the trailing -<function>.<region> segment of a Modal web endpoint, or
      // (b) it points at the depth-only `zerolens-motion-gpu-worker` app.
      const hint = resp.status === 404
        ? ' — nothing is served at that address. GPU_RENDER_WORKER_URL must be the exact URL `modal deploy modal_gpu_worker.py` printed (https://<workspace>--<app>-<function>.<region>.modal.run), not zerolens-motion-gpu-worker. Run `npm run gpu:doctor`.'
        : (resp.status === 401 || resp.status === 403 ? ' — GPU_RENDER_WORKER_SECRET does not match the deployed Modal secret.' : '');
      return gpuWorkerFailure(
        `${endpointPath} failed with HTTP ${resp.status}.${hint} Response: ${errText.slice(0, 240)}`,
        { status: resp.status, endpointPath },
      );
    } catch (err) {
      // `gpuWorkerFailure` throws from inside this try — never let our own error be re-wrapped
      // as a network hiccup and retried.
      if (err instanceof GpuWorkerError) throw err;
      if (attempt === 1) {
        console.warn(`[GPU-WORKER] ${endpointPath} attempt 1 error (${err.message}), retrying once...`);
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      return gpuWorkerFailure(
        `${endpointPath} unreachable at ${baseUrl} after 2 attempts: ${err.message}`,
        { endpointPath },
      );
    }
  }
  // Only reachable if both attempts `continue`d without returning.
  return strict
    ? gpuWorkerFailure(`${endpointPath} exhausted all retry attempts with no response from ${baseUrl}.`, { endpointPath })
    : null;
}

