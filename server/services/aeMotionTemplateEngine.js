import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';

const CANVAS_GRADE_FILTERS = {
    original: 'none',
    crisp_pop: 'contrast(1.10) saturate(1.22) brightness(1.02)',
    teal_orange: 'contrast(1.12) saturate(1.24) sepia(0.14) hue-rotate(-8deg)',
    kodak_warm: 'contrast(1.07) saturate(1.16) sepia(0.22) brightness(1.02)',
    moody_noir: 'contrast(1.24) saturate(0.70) brightness(0.92)',
    bw_editorial: 'grayscale(1) contrast(1.25) brightness(1.02)',
};

/**
 * Builds the self-contained HTML5 Canvas After Effects Motion Engine page.
 * Supports true cubic-bezier graph-editor ease-in/ease-out, borderless nested 16:9 photos,
 * infinite multi-layer full-res sharpness, velocity-driven zoom motion blur, and beat-synced timing.
 */
function buildAeInfiniteZoomHtml({
    width,
    height,
    fps,
    bpm,
    beatsPerZoom,
    gradeFilter,
    aspectMode,
    line1 = '',
    line2 = '',
    outroEnabled = false,
    brandText = '',
}) {
    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body { margin: 0; padding: 0; background: #000; overflow: hidden; width: ${width}px; height: ${height}px; }
  canvas { display: block; width: ${width}px; height: ${height}px; }
</style>
</head>
<body>
<canvas id="c" width="${width}" height="${height}"></canvas>
<script>
const W = ${width};
const H = ${height};
const FPS = ${fps};
const BPM = ${bpm};
const BEATS_PER_ZOOM = ${beatsPerZoom};
const GRADE_FILTER = ${JSON.stringify(gradeFilter || 'none')};
const ASPECT_MODE = ${JSON.stringify(aspectMode || '16:9')};
const LINE_1 = ${JSON.stringify(String(line1 || '').trim())};
const LINE_2 = ${JSON.stringify(String(line2 || '').trim())};
const OUTRO_ENABLED = ${Boolean(outroEnabled)};
const BRAND_TEXT = ${JSON.stringify(String(brandText || '').trim())};

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });

// ── True After Effects Graph-Editor Cubic-Bezier Solver ──────────────────────
// (0.86, 0, 0.14, 1) = iconic AE / CapCut whip ease-in-out
function createCubicBezier(x1, y1, x2, y2) {
  function sampleX(t) { return ((1 - 3*x2 + 3*x1)*t*t*t) + ((3*x2 - 6*x1)*t*t) + (3*x1*t); }
  function sampleY(t) { return ((1 - 3*y2 + 3*y1)*t*t*t) + ((3*y2 - 6*y1)*t*t) + (3*y1*t); }
  function sampleDX(t) { return (3*(1 - 3*x2 + 3*x1)*t*t) + (2*(3*x2 - 6*x1)*t) + (3*x1); }
  return function solve(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-6) break;
      const dx = sampleDX(t);
      if (Math.abs(dx) < 1e-6) break;
      t -= err / dx;
      t = Math.max(0, Math.min(1, t));
    }
    return sampleY(t);
  };
}

const aeEaseInOut = createCubicBezier(0.86, 0.0, 0.14, 1.0);
const aeSettleEase = createCubicBezier(0.22, 1.0, 0.36, 1.0);

// 9 distinct focal spots across the frame so every zoom lands in a fresh spot — ZERO borders!
const ANCHORS = [
  { ax: 0.76, ay: 0.24 }, // 1. top-right
  { ax: 0.22, ay: 0.72 }, // 2. bottom-left
  { ax: 0.76, ay: 0.72 }, // 3. bottom-right
  { ax: 0.22, ay: 0.24 }, // 4. top-left
  { ax: 0.78, ay: 0.48 }, // 5. middle-right
  { ax: 0.20, ay: 0.48 }, // 6. middle-left
  { ax: 0.50, ay: 0.22 }, // 7. upper-center
  { ax: 0.50, ay: 0.76 }, // 8. lower-center
  { ax: 0.50, ay: 0.48 }, // 9. center
];

const MINI_SCALE = 0.11; // Very small, sleek 16:9 nested photo (~9.1x deep infinite zoom)
const ZOOM_MAX = 1 / MINI_SCALE;

function getStageRect() {
  if (ASPECT_MODE === '16:9' || W >= H) {
    return { x: 0, y: 0, w: W, h: H };
  }
  if (ASPECT_MODE === '1:1') {
    return { x: 0, y: 0, w: W, h: H };
  }
  // 9:16 vertical reel: full-bleed 9:16 stage so every zoom fills the whole screen cleanly!
  return { x: 0, y: 0, w: W, h: H };
}

const STAGE = getStageRect();

function drawCoverImage(img, rx, ry, rw, rh, alpha = 1) {
  if (!img || !img.naturalWidth || !img.naturalHeight) return;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = rw / rh;
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.drawImage(img, sx, sy, sw, sh, rx, ry, rw, rh);
  ctx.restore();
}

let IMAGES = [];
let TIMING = null;

window.initScene = async function(dataUrls) {
  IMAGES = await Promise.all(
    dataUrls.map(
      (src) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('Image load failed'));
          img.src = src;
        })
    )
  );

  const beatSec = 60 / BPM;
  const stepSec = Math.max(0.9, Math.min(2.6, beatSec * BEATS_PER_ZOOM));
  const stepFrames = Math.max(24, Math.round(stepSec * FPS));
  const holdFrames = 0; // Continuous AE momentum — zero dead stop between photos!
  const zoomFrames = stepFrames;
  const finalHoldFrames = Math.max(30, Math.round((OUTRO_ENABLED ? 2.6 : 1.4) * FPS));
  const numTransitions = Math.max(0, IMAGES.length - 1);
  const totalFrames = numTransitions * stepFrames + finalHoldFrames;

  TIMING = {
    beatSec,
    stepSec,
    stepFrames,
    holdFrames,
    zoomFrames,
    finalHoldFrames,
    numTransitions,
    totalFrames,
    durationSec: Number((totalFrames / FPS).toFixed(2)),
  };
  return TIMING;
};

// Recursively draws Photo[idx] at rect (rx, ry, rw, rh) + borderless nested Photo[idx+1] (and Photo[idx+2])
function drawNestedPhoto(idx, rx, ry, rw, rh, depth, alpha = 1) {
  const img = IMAGES[idx];
  if (!img) return;
  if (rw < 4 || rh < 4) return;
  if (rx + rw < -50 || ry + rh < -50 || rx > W + 50 || ry > H + 50) return;

  drawCoverImage(img, rx, ry, rw, rh, alpha);

  if (depth > 0 && idx + 1 < IMAGES.length) {
    const anchor = ANCHORS[idx % ANCHORS.length];
    const nw = rw * MINI_SCALE;
    const nh = rh * MINI_SCALE;
    const nx = rx + anchor.ax * (rw - nw);
    const ny = ry + anchor.ay * (rh - nh);
    // Completely borderless nested photo
    drawNestedPhoto(idx + 1, nx, ny, nw, nh, depth - 1, alpha);
  }
}

function renderSinglePass(stepIdx, zoomT, alpha = 1) {
  const anchor = ANCHORS[stepIdx % ANCHORS.length];
  const zoom = Math.pow(ZOOM_MAX, zoomT);

  const baseW = STAGE.w;
  const baseH = STAGE.h;
  const miniW = baseW * MINI_SCALE;
  const miniH = baseH * MINI_SCALE;
  const targetOffsetX = anchor.ax * (baseW - miniW);
  const targetOffsetY = anchor.ay * (baseH - miniH);

  const invDenom = 1 - 1 / ZOOM_MAX;
  const camX = targetOffsetX * (1 - 1 / zoom) / invDenom;
  const camY = targetOffsetY * (1 - 1 / zoom) / invDenom;

  const drawX = STAGE.x - camX * zoom;
  const drawY = STAGE.y - camY * zoom;
  const drawW = baseW * zoom;
  const drawH = baseH * zoom;

  // Draw 3 nested layers (current + smaller next + upcoming third) for continuous infinite tunnel flow!
  drawNestedPhoto(stepIdx, drawX, drawY, drawW, drawH, 3, alpha);
}

window.renderFrame = function(frameIdx) {
  ctx.save();
  ctx.filter = 'none';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  const { stepFrames, holdFrames, zoomFrames, finalHoldFrames, numTransitions } = TIMING;
  const mainEndFrame = numTransitions * stepFrames;
  const inFinale = frameIdx >= mainEndFrame;

  ctx.save();
  ctx.beginPath();
  ctx.rect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  ctx.clip();
  ctx.filter = GRADE_FILTER;

  if (inFinale) {
    const f = frameIdx - mainEndFrame;
    const p = Math.min(1, f / Math.max(1, finalHoldFrames));
    const settle = aeSettleEase(p);
    const z = 1.04 - 0.04 * settle;
    const dw = STAGE.w * z;
    const dh = STAGE.h * z;
    const dx = STAGE.x - (dw - STAGE.w) / 2;
    const dy = STAGE.y - (dh - STAGE.h) / 2;
    drawCoverImage(IMAGES[IMAGES.length - 1], dx, dy, dw, dh, 1);

    if (OUTRO_ENABLED) {
      const darkAlpha = Math.min(0.62, p * 0.9);
      ctx.filter = 'none';
      ctx.fillStyle = 'rgba(0,0,0,' + darkAlpha.toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
      if (BRAND_TEXT && p > 0.20) {
        const isZeroLensDemo = BRAND_TEXT.toLowerCase() === 'zerolens';
        const textAlpha = Math.min(1, (p - 0.20) / 0.30);
        const tagAlpha = Math.min(1, Math.max(0, (p - 0.34) / 0.30));
        const titleSz = Math.round(Math.min(W, H) * 0.082);
        const tagSz = Math.round(Math.min(W, H) * 0.032);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255,255,255,' + textAlpha.toFixed(3) + ')';
        ctx.font = '800 ' + titleSz + 'px system-ui, -apple-system, sans-serif';
        ctx.fillText(BRAND_TEXT, W / 2, isZeroLensDemo ? H / 2 - tagSz * 0.75 : H / 2);
        if (isZeroLensDemo) {
          ctx.fillStyle = 'rgba(213,255,64,' + tagAlpha.toFixed(3) + ')';
          ctx.font = '700 ' + tagSz + 'px system-ui, -apple-system, sans-serif';
          ctx.fillText('zerolens.in', W / 2, H / 2 + titleSz * 0.65);
        }
      }
      if (p > 0.78) {
        const fadeOut = (p - 0.78) / 0.22;
        ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, fadeOut).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      }
    }
  } else {
    const stepIdx = Math.floor(frameIdx / stepFrames);
    const localFrame = frameIdx % stepFrames;
    const rawP = Math.max(0, Math.min(1, localFrame / Math.max(1, zoomFrames)));
    // Continuous After Effects Speed-Graph flow: gentle glide at boundaries + snappy whip mid-zoom (never freezes!)
    const flowCurve = (p) => 0.16 * p + 0.84 * aeEaseInOut(p);
    const easedT = flowCurve(rawP);

    const prevP = Math.max(0, Math.min(1, (localFrame - 1) / Math.max(1, zoomFrames)));
    const velocity = easedT - flowCurve(prevP);

    renderSinglePass(stepIdx, easedT, 1.0);

    // Velocity-driven 2-tap zoom motion blur trail during peak whip speed
    if (velocity > 0.022) {
      const trail1 = Math.max(0, easedT - velocity * 0.45);
      const trail2 = Math.max(0, easedT - velocity * 0.85);
      renderSinglePass(stepIdx, trail1, 0.22);
      renderSinglePass(stepIdx, trail2, 0.11);
    }
  }

  ctx.restore();

  // Stationary optional title text above all zoom layers during main sequence
  if (!inFinale && (LINE_1 || LINE_2)) {
    ctx.save();
    ctx.filter = 'none';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;
    const baseSize = Math.round(Math.min(W, H) * 0.072);
    if (LINE_1) {
      ctx.font = '800 ' + baseSize + 'px system-ui, -apple-system, sans-serif';
      ctx.fillText(LINE_1, W / 2, H * 0.47);
    }
    if (LINE_2) {
      ctx.font = '600 ' + Math.round(baseSize * 0.72) + 'px system-ui, -apple-system, sans-serif';
      ctx.fillText(LINE_2, W / 2, H * 0.47 + baseSize * 1.08);
    }
    ctx.restore();
  }

  ctx.restore();
  return canvas.toDataURL('image/jpeg', 0.90);
};
</script>
</body>
</html>`;
}

/**
 * Renders the Infinite Keyframe Photo Zoom / Memory Zoom Collage using our After Effects
 * Canvas motion engine + FFmpeg H.264 & optional beat-synced song audio muxing.
 */
// Reuse the process only. Each render gets an isolated context and page.
let browserPromise;
let users = 0;
let idleTimer;

async function acquireBrowser() {
    clearTimeout(idleTimer);
    users++;
    try {
        if (!browserPromise) {
            const { chromium } = await import('playwright');
            browserPromise ??= chromium.launch({
                args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
            }).then(browser => {
                browser.once('disconnected', () => {
                    if (browserPromise === current) browserPromise = null;
                });
                const current = browserPromise;
                return browser;
            });
        }
        return await browserPromise;
    } catch (error) {
        browserPromise = null;
        users--;
        throw error;
    }
}

function releaseBrowser(browser) {
    if (--users || !browser.isConnected()) return;
    idleTimer = setTimeout(() => {
        browserPromise = null;
        void browser.close().catch(() => {});
    }, 15000);
    idleTimer.unref();
}

export async function renderAeInfinitePhotoZoom({
    fullHD = false,
    files = [],
    audioPath = null,
    aspectRatio = '16:9',
    bpm = 120,
    beatsPerZoom = 3,
    grade = 'original',
    texts = {},
    outroEnabled = false,
    outroBrandText = '',
    outputDir = null,
    onProgress = null,
}) {
    const startedAt = Date.now();
    const validFiles = (Array.isArray(files) ? files : []).filter((f) => f && f.path && fs.existsSync(f.path));
    if (validFiles.length < 2) {
        throw new Error('This template requires at least 2 photos.');
    }

    const outDir = outputDir || path.join(os.tmpdir(), 'zerolens-ae-templates');
    fs.mkdirSync(outDir, { recursive: true });

    let width = 1280;
    let height = 720;
    if (aspectRatio === '9:16') {
        width = 720;
        height = 1280;
    } else if (aspectRatio === '1:1') {
        width = 960;
        height = 960;
    } else if (aspectRatio === '4:3') {
        width = 1080;
        height = 810;
    }

    if (fullHD) {
        width = Math.round(width * 1.5 / 2) * 2;
        height = Math.round(height * 1.5 / 2) * 2;
    }
    const fps = 30;
    const safeBpm = Math.max(60, Math.min(200, Number(bpm) || 120));
    const safeBeats = Math.max(1, Math.min(8, Number(beatsPerZoom) || 3));
    const gradeFilter = CANVAS_GRADE_FILTERS[grade] || 'none';

    const filename = `ae_keyframe_zoom_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
    const outputPath = path.join(outDir, filename);

    // Support up to 10 photos!
    const dataUrls = validFiles.slice(0, 10).map((f) => {
        const mime = f.mimeType || (f.path.endsWith('.png') ? 'image/png' : 'image/jpeg');
        const b64 = fs.readFileSync(f.path).toString('base64');
        return `data:${mime};base64,${b64}`;
    });

    onProgress?.(10, 'Preparing photo animation...');
    const browser = await acquireBrowser();
    let page;
    let ff;
    try {
        page = await browser.newPage({
            viewport: { width, height },
            deviceScaleFactor: 1,
        });

        const html = buildAeInfiniteZoomHtml({
            width,
            height,
            fps,
            bpm: safeBpm,
            beatsPerZoom: safeBeats,
            gradeFilter,
            aspectMode: aspectRatio,
            line1: texts?.line1 || '',
            line2: texts?.line2 || '',
            outroEnabled,
            brandText: outroBrandText || texts?.brandText || '',
        });

        await page.setContent(html, { waitUntil: 'load' });
        const timing = await page.evaluate((urls) => window.initScene(urls), dataUrls);
        const totalFrames = timing.totalFrames;
        const durationSec = timing.durationSec;

        onProgress?.(18, `Rendering ${totalFrames} keyframe-eased frames (${safeBpm} BPM)...`);

        // Spawn FFmpeg receiving raw JPEG frames over stdin + optional beat-synced song audio
        const hasAudio = Boolean(audioPath && fs.existsSync(audioPath));
        const ffArgs = [
            '-y',
            '-f', 'image2pipe',
            '-vcodec', 'mjpeg',
            '-r', String(fps),
            '-i', 'pipe:0',
        ];

        if (hasAudio) {
            ffArgs.push('-i', audioPath);
        }

        ffArgs.push(
            '-map', '0:v:0',
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-crf', '19',
            '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart'
        );

        if (hasAudio) {
            const fadeStart = Math.max(0, Number((durationSec - 0.6).toFixed(2)));
            ffArgs.push(
                '-map', '1:a:0',
                '-c:a', 'aac',
                '-b:a', '192k',
                '-af', `afade=t=out:st=${fadeStart}:d=0.6`,
                '-shortest'
            );
        } else {
            ffArgs.push('-an');
        }

        ffArgs.push(outputPath);

        ff = spawn(process.env.REELS_FFMPEG_PATH || 'ffmpeg', ffArgs, { windowsHide: true });
        let ffStderr = '';
        ff.stderr.on('data', (chunk) => {
            ffStderr += chunk.toString();
            if (ffStderr.length > 4000) ffStderr = ffStderr.slice(-4000);
        });

        const ffDone = new Promise((resolve, reject) => {
            ff.on('error', reject);
            ff.on('close', (code) => {
                if (code === 0) resolve();
                else reject(new Error(`FFmpeg pipe exited with code ${code}: ${ffStderr.slice(-600)}`));
            });
        });

        // Observe early pipe failures even while Chromium is generating a frame.
        let pipeError;
        ff.stdin.on('error', error => { pipeError = error; });
        ffDone.catch(error => { pipeError = error; });

        // Stream frames into FFmpeg stdin with backpressure handling
        for (let i = 0; i < totalFrames; i++) {
            const dataUrl = await page.evaluate((idx) => window.renderFrame(idx), i);
            const commaIdx = dataUrl.indexOf(',');
            const buf = Buffer.from(dataUrl.slice(commaIdx + 1), 'base64');

            if (pipeError) throw pipeError;
            if (!ff.stdin.write(buf)) {
                await new Promise((resolve, reject) => {
                    const cleanup = () => {
                        ff.stdin.off('drain', drained);
                        ff.stdin.off('close', closed);
                    };
                    const drained = () => { cleanup(); resolve(); };
                    const closed = () => { cleanup(); reject(pipeError || new Error('Encoder closed early')); };
                    ff.stdin.once('drain', drained);
                    ff.stdin.once('close', closed);
                    if (ff.stdin.destroyed) closed();
                });
            }

            if (i % 15 === 0 || i === totalFrames - 1) {
                const pct = 18 + Math.round(((i + 1) / totalFrames) * 72);
                onProgress?.(pct, `Rendering keyframe zoom (${Math.round(((i + 1) / totalFrames) * 100)}%)...`);
            }
        }

        ff.stdin.end();
        onProgress?.(94, hasAudio ? 'Muxing beat-synced song & finalizing MP4...' : 'Encoding HD MP4...', 'encoding');
        await ffDone;

        return {
            outputPath,
            filename,
            mediaType: 'video',
            durationSec,
            renderTimeMs: Date.now() - startedAt,
        };
    } finally {
        if (ff && ff.exitCode === null && !ff.killed) ff.kill();
        if (page) await page.close().catch(() => {});
        releaseBrowser(browser);
    }
}
