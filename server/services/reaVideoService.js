import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fetchAllowedProxyResource as defaultFetchAllowed } from '../utils/safeProxy.js';

const execFileAsync = promisify(execFile);
const LOCAL_HF_BIN = path.resolve(process.cwd(), 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const MAX_VIDEO_MD_CHARS = 24_000;

let cachedReaBin = undefined; // { bin, baseArgs } | null

async function resolveReaVideoBinary() {
  if (cachedReaBin !== undefined) return cachedReaBin;

  const candidates = [
    { bin: 'rea-video', baseArgs: [] },
    { bin: process.env.PYTHON_BIN || 'python3', baseArgs: ['-m', 'rea_video'] },
    { bin: 'python', baseArgs: ['-m', 'rea_video'] }
  ];

  for (const cand of candidates) {
    try {
      await execFileAsync(cand.bin, [...cand.baseArgs, '--help'], {
        timeout: 6000,
        windowsHide: true
      });
      cachedReaBin = cand;
      return cachedReaBin;
    } catch {
      // try next candidate
    }
  }

  cachedReaBin = null;
  return null;
}

export async function isReaVideoAvailable({ forceRefresh = false } = {}) {
  if (forceRefresh) cachedReaBin = undefined;
  const bin = await resolveReaVideoBinary();
  return Boolean(bin);
}

async function runHyperframesMeasureFallback(videoPath) {
  const probe = {};
  const runJson = async (subCmd) => {
    try {
      const hasLocal = fs.existsSync(LOCAL_HF_BIN);
      const bin = hasLocal ? process.execPath : (process.platform === 'win32' ? 'npx.cmd' : 'npx');
      const args = hasLocal
        ? [LOCAL_HF_BIN, 'measure', subCmd, videoPath]
        : ['--no-install', 'hyperframes', 'measure', subCmd, videoPath];
      const { stdout } = await execFileAsync(bin, args, {
        timeout: 30_000,
        windowsHide: true,
        shell: !hasLocal && process.platform === 'win32'
      });
      const idx = stdout.indexOf('{');
      return idx >= 0 ? JSON.parse(stdout.slice(idx)) : null;
    } catch {
      return null;
    }
  };

  const [p, cuts, look] = await Promise.all([runJson('probe'), runJson('cuts'), runJson('look')]);
  if (p) probe.probe = p;
  if (cuts) {
    probe.cuts = {
      count: cuts?.cuts?.length ?? cuts?.shots?.length ?? 0,
      avgShotSec: cuts?.avgShotDuration ?? null,
      timestamps: Array.isArray(cuts?.cuts) ? cuts.cuts.slice(0, 40) : []
    };
  }
  if (look) probe.look = look;

  const lines = [
    '# VIDEO.md (HyperFrames Measure Fallback)',
    '',
    '*(rea-video CLI not installed in this environment; using HyperFrames probe/cuts/look measurements.)*',
    '',
    '```json',
    JSON.stringify(probe, null, 2),
    '```'
  ];

  return {
    engine: 'hyperframes-measure-fallback',
    reaVideoUsed: false,
    videoMd: lines.join('\n'),
    measured: probe
  };
}

/**
 * Decomposes a local video file into a shot-by-shot VIDEO.md blueprint using
 * JuneYaooo/rea-video (with automatic fallback to HyperFrames measure if unavailable).
 */
export async function decomposeVideoFile(videoPath, { lang = 'en', timeoutMs = 180_000 } = {}) {
  if (!videoPath || !fs.existsSync(videoPath)) {
    throw new Error('Reference video file not found.');
  }

  const rea = await resolveReaVideoBinary();
  if (!rea) {
    return await runHyperframesMeasureFallback(videoPath);
  }

  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-reavideo-'));
  try {
    const safeLang = /^[a-z]{2}(-[A-Z]{2})?$/i.test(String(lang || '')) ? String(lang).slice(0, 5) : 'en';
    await execFileAsync(
      rea.bin,
      [...rea.baseArgs, 'decompose', videoPath, '-o', outDir, '--lang', safeLang],
      {
        timeout: timeoutMs,
        maxBuffer: 16 * 1024 * 1024,
        windowsHide: true
      }
    );

    const videoMdPath = path.join(outDir, 'VIDEO.md');
    if (!fs.existsSync(videoMdPath)) {
      return await runHyperframesMeasureFallback(videoPath);
    }

    const rawMd = fs.readFileSync(videoMdPath, 'utf8');
    const truncated = rawMd.length > MAX_VIDEO_MD_CHARS;
    const videoMd = truncated
      ? `${rawMd.slice(0, MAX_VIDEO_MD_CHARS)}\n\n[...truncated at ${MAX_VIDEO_MD_CHARS} characters]`
      : rawMd;

    return {
      engine: 'rea-video',
      reaVideoUsed: true,
      truncated,
      videoMd,
      measured: null
    };
  } catch (err) {
    console.warn('[rea-video] decompose failed, falling back to hyperframes measure:', err?.message || err);
    return await runHyperframesMeasureFallback(videoPath);
  } finally {
    try { fs.rmSync(outDir, { recursive: true, force: true }); } catch {}
  }
}

/**
 * Downloads a public HTTPS video URL safely and runs decomposeVideoFile().
 */
export async function decomposeVideoUrl(videoUrl, { lang = 'en', fetchSafe = defaultFetchAllowed, timeoutMs = 180_000 } = {}) {
  const cleanUrl = String(videoUrl || '').trim();
  if (!cleanUrl || !/^https:\/\//i.test(cleanUrl)) {
    throw new Error('video_url must be a valid public HTTPS URL.');
  }

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-reavideo-dl-'));
  try {
    const media = await fetchSafe(cleanUrl, { maxBytes: 150 * 1024 * 1024 });
    const localVideo = path.join(workDir, 'reference.mp4');
    fs.writeFileSync(localVideo, media.buffer);
    return await decomposeVideoFile(localVideo, { lang, timeoutMs });
  } finally {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  }
}
