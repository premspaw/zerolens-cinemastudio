import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectGpuCapabilities,
  getH264VideoEncodeArgs,
  getChromiumLaunchArgs,
  isRemoteGpuWorkerConfigured,
  isGpuWorkerStrict,
  GpuWorkerError,
  fetchGpuWorker,
} from '../lib/gpuAcceleration.js';

test('getH264VideoEncodeArgs falls back to libx264 when USE_GPU_NVENC=0', () => {
  const prev = process.env.USE_GPU_NVENC;
  process.env.USE_GPU_NVENC = '0';
  try {
    detectGpuCapabilities({ forceRefresh: true });
    const args = getH264VideoEncodeArgs({ preset: 'fast', crf: 18, profile: 'high', threads: '2' });
    assert.ok(args.includes('libx264'));
    assert.ok(args.includes('yuv420p'));
    assert.ok(!args.includes('h264_nvenc'));
  } finally {
    if (prev === undefined) delete process.env.USE_GPU_NVENC;
    else process.env.USE_GPU_NVENC = prev;
    detectGpuCapabilities({ forceRefresh: true });
  }
});

test('getChromiumLaunchArgs switches between Vulkan GPU and SwiftShader CPU', () => {
  const prev = process.env.USE_GPU_CHROMIUM;
  try {
    process.env.USE_GPU_CHROMIUM = '1';
    detectGpuCapabilities({ forceRefresh: true });
    const gpuArgs = getChromiumLaunchArgs();
    assert.ok(gpuArgs.includes('--use-angle=vulkan'));
    assert.ok(gpuArgs.includes('--ignore-gpu-blocklist'));

    process.env.USE_GPU_CHROMIUM = '0';
    detectGpuCapabilities({ forceRefresh: true });
    const cpuArgs = getChromiumLaunchArgs();
    assert.ok(cpuArgs.includes('--use-angle=swiftshader'));
  } finally {
    if (prev === undefined) delete process.env.USE_GPU_CHROMIUM;
    else process.env.USE_GPU_CHROMIUM = prev;
    detectGpuCapabilities({ forceRefresh: true });
  }
});

test('isRemoteGpuWorkerConfigured respects GPU_RENDER_WORKER_MODE=1 loop guard', () => {
  const prevUrl = process.env.GPU_RENDER_WORKER_URL;
  const prevMode = process.env.GPU_RENDER_WORKER_MODE;
  try {
    process.env.GPU_RENDER_WORKER_URL = 'https://zerolens-gpu-worker-xyz.run.app';
    delete process.env.GPU_RENDER_WORKER_MODE;
    assert.equal(isRemoteGpuWorkerConfigured(), true);

    process.env.GPU_RENDER_WORKER_MODE = '1';
    assert.equal(isRemoteGpuWorkerConfigured(), false);
  } finally {
    if (prevUrl === undefined) delete process.env.GPU_RENDER_WORKER_URL;
    else process.env.GPU_RENDER_WORKER_URL = prevUrl;
    if (prevMode === undefined) delete process.env.GPU_RENDER_WORKER_MODE;
    else process.env.GPU_RENDER_WORKER_MODE = prevMode;
  }
});

test('isGpuWorkerStrict is ON by default and OFF only via GPU_RENDER_STRICT=0', () => {
  const prev = process.env.GPU_RENDER_STRICT;
  try {
    delete process.env.GPU_RENDER_STRICT;
    assert.equal(isGpuWorkerStrict(), true);

    process.env.GPU_RENDER_STRICT = '0';
    assert.equal(isGpuWorkerStrict(), false);

    process.env.GPU_RENDER_STRICT = 'false';
    assert.equal(isGpuWorkerStrict(), false);

    process.env.GPU_RENDER_STRICT = '1';
    assert.equal(isGpuWorkerStrict(), true);
  } finally {
    if (prev === undefined) delete process.env.GPU_RENDER_STRICT;
    else process.env.GPU_RENDER_STRICT = prev;
  }
});

// The contract that matters: a CONFIGURED worker must never silently degrade to a CPU render.
test('fetchGpuWorker throws GpuWorkerError on a configured-but-failing worker', async () => {
  const prevUrl = process.env.GPU_RENDER_WORKER_URL;
  const prevMode = process.env.GPU_RENDER_WORKER_MODE;
  const prevStrict = process.env.GPU_RENDER_STRICT;
  const realFetch = globalThis.fetch;
  const warn = console.warn;
  try {
    console.warn = () => {};
    process.env.GPU_RENDER_WORKER_URL = 'https://example--zerolens-gpu-worker-gpu-render-worker.us-east.modal.run';
    delete process.env.GPU_RENDER_WORKER_MODE;
    delete process.env.GPU_RENDER_STRICT;
    globalThis.fetch = async () => ({ ok: false, status: 404, text: async () => 'no such app' });

    await assert.rejects(
      () => fetchGpuWorker('/render/edit-table'),
      (err) => err instanceof GpuWorkerError && err.status === 404 && err.endpointPath === '/render/edit-table',
    );

    // Unreachable worker (network error) is also a failure, not a CPU fallback.
    globalThis.fetch = async () => { throw new Error('ECONNREFUSED'); };
    await assert.rejects(() => fetchGpuWorker('/render/z-editor-cut'), (err) => err instanceof GpuWorkerError);

    // Escape hatch restores the legacy silent fallback.
    process.env.GPU_RENDER_STRICT = '0';
    globalThis.fetch = async () => ({ ok: false, status: 404, text: async () => 'no such app' });
    assert.equal(await fetchGpuWorker('/render/edit-table'), null);
  } finally {
    console.warn = warn;
    globalThis.fetch = realFetch;
    if (prevUrl === undefined) delete process.env.GPU_RENDER_WORKER_URL;
    else process.env.GPU_RENDER_WORKER_URL = prevUrl;
    if (prevMode === undefined) delete process.env.GPU_RENDER_WORKER_MODE;
    else process.env.GPU_RENDER_WORKER_MODE = prevMode;
    if (prevStrict === undefined) delete process.env.GPU_RENDER_STRICT;
    else process.env.GPU_RENDER_STRICT = prevStrict;
  }
});

test('fetchGpuWorker returns null without throwing when no worker is configured', async () => {
  const prevUrl = process.env.GPU_RENDER_WORKER_URL;
  try {
    delete process.env.GPU_RENDER_WORKER_URL;
    assert.equal(await fetchGpuWorker('/render/edit-table'), null);
  } finally {
    if (prevUrl === undefined) delete process.env.GPU_RENDER_WORKER_URL;
    else process.env.GPU_RENDER_WORKER_URL = prevUrl;
  }
});

