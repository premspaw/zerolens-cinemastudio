// server/lib/hyperframesRenderer.js — Optional HyperFrames (HTML + GSAP + BeginFrame) Runtime Bridge
// Provides safe capability detection, pre-render QA (`check --json`), and deterministic MP4/WebM
// rendering when the `hyperframes` CLI is installed, without affecting existing Pipeline A/B paths.

import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile, spawn } from 'child_process';
import { promisify } from 'util';
import { detectGpuCapabilities } from './gpuAcceleration.js';

const execFileAsync = promisify(execFile);
const NPX_BIN = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const LOCAL_HF_BIN = path.resolve(process.cwd(), 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');

function resolveHyperframesCommand(subArgs = []) {
  if (fs.existsSync(LOCAL_HF_BIN)) {
    return {
      bin: process.execPath,
      args: [LOCAL_HF_BIN, ...subArgs],
      options: { windowsHide: true },
    };
  }
  return {
    bin: NPX_BIN,
    args: ['--no-install', 'hyperframes', ...subArgs],
    options: { windowsHide: true, shell: process.platform === 'win32' },
  };
}

let _cachedAvailability = null;

/**
 * Detects whether an HTML document follows the HyperFrames composition contract
 * (`data-composition-id` + timing attributes or `window.__hf`).
 */
export function isHyperframesCompositionHtml(html) {
  if (typeof html !== 'string' || html.length < 40) return false;
  return (
    /data-composition-id\s*=\s*["'][^"']+["']/i.test(html) &&
    (/data-duration\s*=\s*["'][^"']+["']/i.test(html) ||
      /data-start\s*=\s*["'][^"']+["']/i.test(html) ||
      /window\.__hf\b/.test(html))
  );
}

/**
 * Checks whether the `hyperframes` CLI is installed and runnable in this environment.
 * Cached per process unless `forceRefresh: true`.
 */
export async function isHyperframesAvailable({ forceRefresh = false } = {}) {
  if (_cachedAvailability !== null && !forceRefresh) return _cachedAvailability;
  try {
    const cmd = resolveHyperframesCommand(['--version']);
    const { stdout } = await execFileAsync(cmd.bin, cmd.args, {
      ...cmd.options,
      timeout: 8000,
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
    const cmd = resolveHyperframesCommand(['check', projectDir, '--json']);
    const { stdout } = await execFileAsync(
      cmd.bin,
      cmd.args,
      { ...cmd.options, timeout: timeoutMs }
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
  const subArgs = [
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
    subArgs.push('--gpu');
  }
  if (variables && typeof variables === 'object') {
    subArgs.push('--variables', JSON.stringify(variables));
  }
  const cmd = resolveHyperframesCommand(subArgs);

  return new Promise((resolve, reject) => {
    const child = spawn(cmd.bin, cmd.args, { stdio: ['ignore', 'pipe', 'pipe'], ...cmd.options });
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

/**
 * Stages an inline HyperFrames HTML composition (or uses an existing `projectDir`),
 * runs `hyperframes check --json` QA, and renders to MP4 via Chrome BeginFrame lockstep.
 * Returns `{ rendered: true, outputPath, checkReport, engine: 'hyperframes' }` on success,
 * or `{ rendered: false, reason, checkReport }` so callers can fall back to the legacy renderer.
 */
export async function renderHyperframesHtmlWithFallback({
  html = '',
  projectDir = '',
  outputPath = '',
  fps = 30,
  quality = 'looks',
  variables = null,
  runCheck = true,
  timeoutMs = 240000,
} = {}) {
  const status = await isHyperframesAvailable();
  if (!status.available) {
    return { rendered: false, reason: 'hyperframes CLI not installed' };
  }

  let stagedDir = null;
  let targetDir = projectDir && fs.existsSync(projectDir) ? projectDir : '';
  if (!targetDir) {
    if (!isHyperframesCompositionHtml(html)) {
      return { rendered: false, reason: 'HTML is not a HyperFrames composition (missing data-composition-id/timing)' };
    }
    stagedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-hf-proj-'));
    fs.writeFileSync(path.join(stagedDir, 'index.html'), html, 'utf8');
    targetDir = stagedDir;
  }

  const outDir = outputPath ? path.dirname(path.resolve(outputPath)) : fs.mkdtempSync(path.join(os.tmpdir(), 'zerolens-clay-a6-hf-'));
  const finalOut = outputPath ? path.resolve(outputPath) : path.join(outDir, 'reel.mp4');

  try {
    let checkReport = null;
    if (runCheck) {
      checkReport = await checkHyperframesProject(targetDir);
      if (checkReport && !checkReport.ok && !checkReport.skipped) {
        return {
          rendered: false,
          reason: `HyperFrames check gate failed: ${checkReport.error || 'lint/layout error'}`,
          checkReport,
        };
      }
    }

    const res = await renderHyperframesToMp4({
      projectDir: targetDir,
      outputPath: finalOut,
      fps,
      quality,
      format: 'mp4',
      variables,
      timeoutMs,
    });
    return {
      rendered: true,
      outputPath: res.outputPath,
      stdout: res.stdout,
      checkReport,
      engine: 'hyperframes',
    };
  } catch (err) {
    return {
      rendered: false,
      reason: err?.message || 'HyperFrames render error',
    };
  } finally {
    if (stagedDir) {
      try { fs.rmSync(stagedDir, { recursive: true, force: true }); } catch {}
    }
  }
}

