import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectGpuCapabilities,
  getH264VideoEncodeArgs,
  getChromiumLaunchArgs,
  isRemoteGpuWorkerConfigured,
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

