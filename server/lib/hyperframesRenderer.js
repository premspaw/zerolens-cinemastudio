// server/lib/hyperframesRenderer.js — Optional HyperFrames (HTML + GSAP + BeginFrame) Runtime Bridge
// Provides safe capability detection, pre-render QA (`check --json`), and deterministic MP4/WebM
// rendering when the `hyperframes` CLI is installed, without affecting existing Pipeline A/B paths.

import fs from 'fs';
import path from 'path';
import { execFile, spawn } from 'child_process';
import { promisify } from 'util';
import { detectGpuCapabilities } from './gpuAcceleration.js';

const execFileAsync = promisify(execFile);
const NPX_BIN = process.platform === 'win32' ? 'npx.cmd' : 'npx';

let _cachedAvailability = null;

/**
 * Checks whether the `hyperframes` CLI is installed and runnable in this environment.
 * Cached per process unless `forceRefresh: true`.
 */
export async function isHyperframesAvailable({ forceRefresh = false } = {}) {
  if (_cachedAvailability !== null && !forceRefresh) return _cachedAvailability;
  try {
    const { stdout } = await execFileAsync(NPX_BIN, ['--no-install', 'hyperframes', '--version'], {
      timeout: 8000,
      windowsHide: true,
    });
    _cachedAvailability = {
      available: true,
      version: String(stdout || '').trim() || 'installed',
    };
  } catch {
    _cachedAvailability = { available: false, version: null };
  }
  return _cachedAvailability;
}

/**
 * Runs `hyperframes check --json` (lint + runtime + layout + contrast gate) on a project directory.
 */
export async function checkHyperframesProject(projectDir, { timeoutMs = 45000 } = {}) {
  const status = await isHyperframesAvailable();
  if (!status.available) {
    return { ok: false, skipped: true, reason: 'hyperframes CLI not installed' };
  }
  try {
    const { stdout } = await execFileAsync(
      NPX_BIN,
      ['--no-install', 'hyperframes', 'check', projectDir, '--json'],
      { timeout: timeoutMs, windowsHide: true }
    );
    const parsed = JSON.parse(String(stdout || '{}'));
    return { ok: Boolean(parsed?.ok ?? true), report: parsed };
  } catch (err) {
    return {
      ok: false,
      error: err?.stderr || err?.message || 'hyperframes check failed',
    };
  }
}

/**
 * Renders a HyperFrames project directory (`index.html` + `compositions/` + `assets/`)
 * using Chrome BeginFrame lockstep capture + FFmpeg (with NVENC `--gpu` when available).
 */
export async function renderHyperframesToMp4({
  projectDir,
  outputPath,
  fps = 30,
  quality = 'looks',
  format = 'mp4',
  variables = null,
  timeoutMs = 240000,
} = {}) {
  const status = await isHyperframesAvailable();
  if (!status.available) {
    throw new Error('HyperFrames CLI is not installed. Run `npm i hyperframes` to enable native HyperFrames rendering.');
  }
  if (!projectDir || !fs.existsSync(projectDir)) {
    throw new Error(`HyperFrames project directory not found: ${projectDir}`);
  }
  const absOut = path.resolve(outputPath);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  const caps = detectGpuCapabilities();
  const args = [
    '--no-install',
    'hyperframes',
    'render',
    projectDir,
    '--output',
    absOut,
    '--fps',
    String(Math.max(24, Math.min(60, Number(fps) || 30))),
    '--quality',
    String(quality || 'looks'),
    '--format',
    String(format || 'mp4'),
  ];
  if (caps.useNvenc && format === 'mp4') {
    args.push('--gpu');
  }
  if (variables && typeof variables === 'object') {
    args.push('--variables', JSON.stringify(variables));
  }

  return new Promise((resolve, reject) => {
    const child = spawn(NPX_BIN, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      reject(new Error(`HyperFrames render timed out after ${Math.round(timeoutMs / 1000)}s`));
    }, timeoutMs);

    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && fs.existsSync(absOut) && fs.statSync(absOut).size > 1024) {
        resolve({ outputPath: absOut, stdout: stdout.slice(-800) });
      } else {
        reject(new Error(`HyperFrames render failed (code ${code}): ${(stderr || stdout).slice(-500)}`));
      }
    });
  });
}

