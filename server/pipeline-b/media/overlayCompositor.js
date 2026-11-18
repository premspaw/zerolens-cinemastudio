// server/pipeline-b/media/overlayCompositor.js — Composites Hydrogen MasterReel TSX + SFX onto clean_video.mp4
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { buildSparkRenderHtml } from '../../routes/edits/spark/sparkHtmlBuilder.js';
import { probeMediaExact } from './mediaProbe.js';
import { mixVideoWithSfx } from './sfxPlanner.js';

/**
 * Renders transparent 1080x1920 PNG frames of MasterReel TSX using Playwright Chromium
 * and composites them frame-on-frame onto clean_video.mp4 + optional sfx.wav.
 */
export async function compositeHydrogenFinalMp4({
  runDir,
  cleanPath,
  sfxPath,
  outputPath,
}) {
  const masterPath = path.join(runDir, 'MasterReel.tsx');
  const reelPath = path.join(runDir, 'TalkingHeadReel.tsx');
  const statePath = path.join(runDir, 'state.json');

  let sparkCode = '';
  if (fs.existsSync(masterPath)) {
    sparkCode = fs.readFileSync(masterPath, 'utf8');
  } else if (fs.existsSync(reelPath)) {
    sparkCode = fs.readFileSync(reelPath, 'utf8');
  } else if (fs.existsSync(statePath)) {
    try {
      const s = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      sparkCode = s.sparkCode || s.motionCode || s.editPlan?.sparkCode || s.editPlan?.motionCode || '';
    } catch {}
  }

  if (!sparkCode || sparkCode.trim().length <= 30) {
    if (fs.existsSync(sfxPath)) {
      return mixVideoWithSfx({ cleanPath, sfxPath, outputPath });
    }
    fs.copyFileSync(cleanPath, outputPath);
    return outputPath;
  }

  let probe = { duration: 15, fps: 30, hasAudio: true };
  try {
    probe = await probeMediaExact(cleanPath);
  } catch {}

  const duration = Math.max(0.5, Number(probe.duration) || 15);
  const fps = Math.max(24, Math.min(30, Math.round(Number(probe.fps) || 30)));
  const totalFrames = Math.max(1, Math.round(duration * fps));
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-pb-comp-'));
  const overlayHtmlPath = path.join(workDir, 'overlay.html');

  let browser = null;
  try {
    const pw = await import('playwright');
    const chromium = pw?.chromium || pw?.default?.chromium;
    if (!chromium) throw new Error('Playwright Chromium unavailable');

    const html = buildSparkRenderHtml({
      sparkCode,
      duration,
      fps,
      background: 'transparent',
      ink: '#FFFFFF',
    }).replace(
      'background: transparent;',
      'background: transparent !important; background-color: transparent !important;'
    );
    fs.writeFileSync(overlayHtmlPath, html, 'utf8');

    const ffArgs = [
      '-y',
      '-i', cleanPath,
      '-f', 'image2pipe',
      '-vcodec', 'png',
      '-framerate', String(fps),
      '-i', '-',
    ];

    const hasSfx = fs.existsSync(sfxPath);
    if (hasSfx) {
      ffArgs.push('-i', sfxPath);
    }

    const filterGraphs = [
      '[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920[basev]',
      '[basev][1:v]overlay=0:0:shortest=1,format=yuv420p[outv]',
    ];
    if (hasSfx && probe.hasAudio) {
      filterGraphs.push(
        '[0:a]aformat=sample_rates=44100:channel_layouts=stereo,asplit=2[voiceOut][voiceKey];[2:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=0.22[sfxBase];[sfxBase][voiceKey]sidechaincompress=threshold=0.025:ratio=6:attack=15:release=250[sfxDuck];[voiceOut][sfxDuck]amix=inputs=2:duration=first:dropout_transition=2:normalize=0,alimiter=limit=0.95[outa]'
      );
    }

    ffArgs.push(
      '-filter_complex', filterGraphs.join(';'),
      '-map', '[outv]',
      ...(hasSfx && probe.hasAudio ? ['-map', '[outa]', '-c:a', 'aac', '-b:a', '192k'] : (probe.hasAudio ? ['-map', '0:a', '-c:a', 'copy'] : [])),
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '21',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      outputPath
    );

    const ffProc = spawn('ffmpeg', ffArgs);
    ffProc.stdin.on('error', () => {});
    let ffStderr = '';
    ffProc.stderr.on('data', (d) => { ffStderr += d.toString(); });
    const ffDone = new Promise((resolve, reject) => {
      ffProc.on('close', (code) => {
        if (code === 0 && fs.existsSync(outputPath)) resolve(outputPath);
        else reject(new Error(`Overlay FFmpeg failed (${code}): ${ffStderr.slice(-300)}`));
      });
      ffProc.on('error', reject);
    });

    browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await page.goto(`file:///${overlayHtmlPath.replace(/\\/g, '/')}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForFunction(() => globalThis.__SPARK_READY__ === true || Boolean(globalThis.__SPARK_ERROR__), { timeout: 15000 });

    const sparkErr = await page.evaluate(() => globalThis.__SPARK_ERROR__ || '');
    if (sparkErr) throw new Error(`MasterReel overlay error: ${sparkErr}`);

    for (let f = 0; f < totalFrames; f++) {
      const t = +(f / fps).toFixed(4);
      await page.evaluate((sec) => {
        if (typeof globalThis.renderFrame === 'function') globalThis.renderFrame(sec);
      }, t);
      const pngBuf = await page.screenshot({ type: 'png', omitBackground: true });
      if (!ffProc.stdin.write(pngBuf)) {
        await new Promise((res) => ffProc.stdin.once('drain', res));
      }
    }
    ffProc.stdin.end();
    await ffDone;
    return outputPath;
  } catch (err) {
    console.warn('[OVERLAY-COMPOSITOR] Falling back to SFX mix only:', err.message);
    if (fs.existsSync(sfxPath)) {
      return mixVideoWithSfx({ cleanPath, sfxPath, outputPath });
    }
    fs.copyFileSync(cleanPath, outputPath);
    return outputPath;
  } finally {
    if (browser) await browser.close().catch(() => {});
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  }
}
