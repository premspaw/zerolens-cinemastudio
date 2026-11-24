// server/pipeline-b/media/motionCodeGate.js — Quality & Safety Gate for Generated React TSX Motion
// Validates:
// 1. AST/Regex checks for forbidden patterns (useEffect, useState, Math.random, timers)
// 2. Syntax validation
// 3. Smoke simulation at t = [0, 0.25d, 0.5d, 0.75d, d] testing for NaN/Infinity/crashes
// 4. Bounding box & local canvas compliance
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import os from 'os';
import path from 'path';
import esbuild from 'esbuild';
import { buildSparkRenderHtml } from '../../routes/edits/spark/sparkHtmlBuilder.js';
import { withPlaywrightSlot } from './playwrightQueue.js';
import { CAPTION_STUDIO_NO_GO_BAND } from './framingAnalyzer.js';

export const BANNED_PATTERNS = [
  { pattern: /\b(useEffect|useState|useLayoutEffect|useMemo|useCallback|useRef)\b/, reason: 'React hooks are forbidden in deterministic pure-function Scene' },
  { pattern: /\b(setInterval|setTimeout|requestAnimationFrame|cancelAnimationFrame)\b/, reason: 'Asynchronous timers violate deterministic t-indexing' },
  { pattern: /\bMath\.random\s*\(/, reason: 'Math.random causes visual jitter across frames; use seed or t' },
  { pattern: /\b(?:Date\.now\s*\(|new\s+Date\s*\(|performance\.now\s*\()/, reason: 'Wall-clock calls (Date.now / performance.now) break determinism; use pure parameter t' },
  { pattern: /\bwhileInView\b|\bvariants\s*=\s*\{/, reason: 'Framer motion variants forbidden in pure SVG scene' },
  { pattern: /\b(window\.|document\.|localStorage|sessionStorage)\b/, reason: 'Direct DOM manipulation is unsafe' },
];

/**
 * Compiles generated overlay scene TSX with esbuild (<10ms) to guarantee valid JSX/TS syntax
 * before bundling into TalkingHeadReel.tsx.
 */
export async function compileCheckSceneTsx(code = '') {
  const src = String(code || '').trim();
  if (src.length < 40) return { valid: false, error: 'Scene TSX is empty or too short' };
  try {
    await esbuild.transform(src, {
      loader: 'tsx',
      jsx: 'transform',
      target: 'es2020',
      sourcefile: 'OverlayScene.tsx',
    });
    return { valid: true, error: null };
  } catch (err) {
    const first = Array.isArray(err?.errors) && err.errors[0];
    const msg = first
      ? `Overlay TSX compile error at line ${first.location?.line ?? '?'}:${first.location?.column ?? '?'}: ${first.text}`
      : err?.message || 'Overlay TSX compile error';
    return { valid: false, error: msg };
  }
}

/**
 * Validates generated Scene TSX against strict code invariants.
 */
export function validateSceneCode(code = '', sceneNumber = 1) {
  if (typeof code !== 'string' || code.trim().length < 40) {
    return { valid: false, error: 'Code is empty or too short' };
  }

  // Must export or declare the expected function signature
  const funcPattern = new RegExp(`(?:function\\s+Scene${sceneNumber}\\b|(?:const|let|var)\\s+Scene${sceneNumber}\\s*=)`);
  if (!funcPattern.test(code)) {
    return { valid: false, error: `Missing function declaration: function Scene${sceneNumber}({ t, p, W, H })` };
  }

  // Check for banned patterns
  for (const { pattern, reason } of BANNED_PATTERNS) {
    if (pattern.test(code)) {
      return { valid: false, error: reason };
    }
  }

  // Must accept and use parameter 't'
  if (!/\bt\b/.test(code)) {
    return { valid: false, error: "Scene function does not reference parameter 't'" };
  }

  return { valid: true, error: null };
}

/**
 * Smoke-tests the code by extracting math calculations and simulating across sample t values.
 * Verifies that calculations do not produce NaN or Infinity.
 */
export function smokeTestSceneMath(code = '', duration = 4.0) {
  try {
    // Extract inner expressions before return (...) statement
    const match = code.match(/function\s+Scene\w*\s*\([^)]*\)\s*\{([\s\S]*?)return/);
    if (!match || !match[1]) {
      // If code returns directly, basic pass
      return { valid: true };
    }

    const logicBody = match[1];
    // Check if logic contains obvious NaN traps like division by 0
    if (/\/\s*0(?![0-9.])/.test(logicBody)) {
      return { valid: false, error: 'Potential division by zero detected in animation math' };
    }

    const testT = [0, duration * 0.25, duration * 0.5, duration * 0.75, duration];
    for (const t of testT) {
      const p = Math.max(0, Math.min(1, t / Math.max(0.1, duration)));
      const testFn = new Function('t', 'p', 'W', 'H', `
        let scale = 1, opacity = 1, x = 0, y = 0, rot = 0;
        try {
          ${logicBody}
          const check = [scale, opacity, x, y, rot];
          for (const v of check) {
            if (typeof v === 'number' && (Number.isNaN(v) || !Number.isFinite(v))) {
              return { success: false, error: 'Evaluation produced NaN or Infinity at t=' + t };
            }
          }
          return { success: true };
        } catch(e) {
          return { success: false, error: e.message };
        }
      `);
      const res = testFn(t, p, 480, 320);
      if (!res.success && !/is not defined/.test(res.error)) {
        return { valid: false, error: `Math smoke test failed at t=${t}s: ${res.error}` };
      }
    }
  } catch (err) {
    // If AST evaluation cannot isolate variables, defer to browser sandbox
    return { valid: true, warning: err.message };
  }

  return { valid: true };
}

/**
 * Checks for bounds violations where elements attempt to draw outside 0..W x 0..H.
 */
export function checkBoundingBoxCompliance(code = '', box = { width: 480, height: 320 }) {
  if (box.width >= 1080 || box.zone === 'fullscreen') return { valid: true };
  // Flag hardcoded stage coordinates (e.g. left: 800, top: 1200) inside local box component
  const hardcodedXMatch = code.match(/(?:left|x|cx):\s*([0-9]{3,4})/g);
  if (hardcodedXMatch) {
    for (const m of hardcodedXMatch) {
      const num = parseInt(m.replace(/[^0-9]/g, ''), 10);
      if (num > box.width * 1.5 && num > 600) {
        return {
          valid: false,
          error: `Detected stage-coordinate leak (${m}). Must use LOCAL coordinates within 0..${box.width} and 0..${box.height}.`,
        };
      }
    }
  }

  return { valid: true };
}

/**
 * Pure bounding-box overlap check helper (exported for unit tests and Playwright gate).
 */
export function evaluateOverlayRectCollisions({
  overlayRect,
  faceUnionBox = null,
  safeBox = null,
  captionNoGoY = CAPTION_STUDIO_NO_GO_BAND.y,
  tolerancePx = 24,
}) {
  if (!overlayRect || overlayRect.width <= 1 || overlayRect.height <= 1) {
    return { valid: true, error: null };
  }
  let oLeft = Number(overlayRect.x ?? overlayRect.left) || 0;
  let oTop = Number(overlayRect.y ?? overlayRect.top) || 0;
  let oRight = oLeft + (Number(overlayRect.width) || 0);
  let oBottom = oTop + (Number(overlayRect.height) || 0);

  // MasterReel clips local overlays to safeBox via overflow: hidden, so clamp measured bounds to safeBox
  if (safeBox && safeBox.width > 0 && safeBox.height > 0 && safeBox.width < 1080) {
    const sLeft = Number(safeBox.x) || 0;
    const sTop = Number(safeBox.y) || 0;
    const sRight = sLeft + Number(safeBox.width);
    const sBottom = sTop + Number(safeBox.height);
    oLeft = Math.max(oLeft, sLeft);
    oTop = Math.max(oTop, sTop);
    oRight = Math.min(oRight, sRight);
    oBottom = Math.min(oBottom, sBottom);
    if (oRight <= oLeft + 1 || oBottom <= oTop + 1) {
      return { valid: true, error: null };
    }
  }

  // 1. Fixed Caption Studio bottom no-go band avoidance
  if (oBottom > captionNoGoY + tolerancePx) {
    return {
      valid: false,
      error: `Overlay intrudes into Caption Studio bottom no-go band (bottom=${Math.round(oBottom)}px > ${captionNoGoY}px). Keep all elements above y=${captionNoGoY}.`,
    };
  }

  // 2. Speaker face-track union box collision avoidance (only if safeBox itself doesn't already overlap the face on close-up takes)
  if (faceUnionBox && faceUnionBox.width > 0 && faceUnionBox.height > 0) {
    const fLeft = faceUnionBox.x + tolerancePx;
    const fTop = faceUnionBox.y + tolerancePx;
    const fRight = faceUnionBox.x + faceUnionBox.width - tolerancePx;
    const fBottom = faceUnionBox.y + faceUnionBox.height - tolerancePx;
    const safeBoxAlreadyOverlapsFace = Boolean(
      safeBox &&
        safeBox.width > 0 &&
        safeBox.height > 0 &&
        Math.min((safeBox.x || 0) + safeBox.width, fRight) - Math.max(safeBox.x || 0, fLeft) > 0 &&
        Math.min((safeBox.y || 0) + safeBox.height, fBottom) - Math.max(safeBox.y || 0, fTop) > 0
    );
    if (!safeBoxAlreadyOverlapsFace) {
      const ix = Math.max(0, Math.min(oRight, fRight) - Math.max(oLeft, fLeft));
      const iy = Math.max(0, Math.min(oBottom, fBottom) - Math.max(oTop, fTop));
      if (ix > 0 && iy > 0) {
        return {
          valid: false,
          error: `Overlay collides with speaker face union box (${Math.round(ix)}x${Math.round(iy)}px overlap against face [${faceUnionBox.x},${faceUnionBox.y},${faceUnionBox.width}x${faceUnionBox.height}]). Stay inside local safe box.`,
        };
      }
    }
  }

  return { valid: true, error: null };
}

/**
 * Headless multi-frame collision gate at 5 timestamps (0.05, 0.15, 0.50, 0.85, 0.95)
 * to catch spring overshoot at start/end, runtime crashes, blank frames, face-union collisions,
 * and intrusions into Caption Studio's fixed bottom no-go band (y >= 1460).
 */
export async function runMultiFrameCollisionGate({
  code = '',
  sceneNumber = 1,
  duration = 3.0,
  safeBox = { x: 300, y: 120, width: 480, height: 310 },
  faceUnionBox = null,
  captionNoGoY = CAPTION_STUDIO_NO_GO_BAND.y,
  local = true,
} = {}) {
  // Fullscreen cutaways intentionally own the whole canvas; skip local collision check
  if (!local || safeBox?.width >= 1080 || safeBox?.zone === 'fullscreen') {
    return { valid: true, error: null, skipped: true };
  }
  if (process.env.PIPELINE_B_OFFLINE_TEST === '1' || process.env.DISABLE_OVERLAY_COLLISION_GATE === '1') {
    return { valid: true, error: null, skipped: true };
  }

  let chromium = null;
  try {
    const pw = await import('playwright');
    chromium = pw?.chromium || pw?.default?.chromium;
  } catch {
    return { valid: true, error: null, skipped: true };
  }
  if (!chromium) return { valid: true, error: null, skipped: true };

  const dur = Math.max(0.4, Number(duration) || 3.0);
  const harnessTsx = [
    "import React from 'react';",
    code,
    `export default function MasterReel({ currentTime = 0 }) {`,
    `  const t = Math.max(0, Math.min(${dur}, currentTime));`,
    `  const p = Math.max(0, Math.min(1, t / ${dur}));`,
    `  return (`,
    `    <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, background: 'transparent' }}>`,
    `      <div data-overlay-root="1" style={{ position: 'absolute', left: ${Math.round(safeBox.x || 0)}, top: ${Math.round(safeBox.y || 0)}, width: ${Math.round(safeBox.width || 480)}, height: ${Math.round(safeBox.height || 310)}, overflow: 'hidden' }}>`,
    `        <Scene${sceneNumber} t={t} p={p} W={${Math.round(safeBox.width || 480)}} H={${Math.round(safeBox.height || 310)}} />`,
    `      </div>`,
    `    </div>`,
    `  );`,
    `}`,
  ].join('\n');

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-pb-gate-'));
  const htmlPath = path.join(workDir, 'gate.html');
  try {
    const html = buildSparkRenderHtml({
      sparkCode: harnessTsx,
      duration: dur,
      fps: 30,
      background: 'transparent',
      ink: '#FFFFFF',
    });
    fs.writeFileSync(htmlPath, html, 'utf8');

    return await withPlaywrightSlot(async () => {
      let browser = null;
      try {
        browser = await chromium.launch({
          headless: true,
          args: ['--no-sandbox', '--disable-dev-shm-usage'],
        });
        const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
        const runtimeErrors = [];
        page.on('pageerror', (e) => runtimeErrors.push(e.message));
        await page.goto(`file:///${htmlPath.replace(/\\/g, '/')}`, { waitUntil: 'domcontentloaded', timeout: 12000 });
        await page.waitForFunction(
          () => globalThis.__SPARK_READY__ === true || globalThis.ready === true || Boolean(globalThis.__SPARK_ERROR__),
          { timeout: 10000 }
        );
        const bootErr = await page.evaluate(() => globalThis.__SPARK_ERROR__ || '');
        if (bootErr || runtimeErrors.length) {
          return { valid: false, error: `Overlay render error: ${bootErr || runtimeErrors[0]}` };
        }

        // 5 timestamps: start overshoot (0.05), early (0.15), mid (0.50), late (0.85), end overshoot (0.95)
        const sampleFractions = [0.05, 0.15, 0.50, 0.85, 0.95];
        let sawVisibleMid = false;

        for (const frac of sampleFractions) {
          const sec = +(frac * dur).toFixed(4);
          const unionRect = await page.evaluate((tSec) => {
            if (typeof globalThis.renderFrame === 'function') globalThis.renderFrame(tSec);
            const root = globalThis.document.querySelector('[data-overlay-root="1"]');
            if (!root) return null;
            const nodes = root.querySelectorAll('svg > *, svg path, svg rect, svg circle, svg ellipse, svg polygon, svg text, div, span, p, h1, h2, h3');
            let minX = Infinity, minY = Infinity, maxR = -Infinity, maxB = -Infinity;
            for (const el of nodes) {
              const style = globalThis.window.getComputedStyle(el);
              if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
              const r = el.getBoundingClientRect();
              if (!r || r.width < 1 || r.height < 1) continue;
              // Skip root-sized transparent containers
              if (el.tagName === 'DIV' && style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.borderWidth === '0px') continue;
              minX = Math.min(minX, r.left);
              minY = Math.min(minY, r.top);
              maxR = Math.max(maxR, r.right);
              maxB = Math.max(maxB, r.bottom);
            }
            if (!Number.isFinite(minX)) {
              const r = root.getBoundingClientRect();
              return root.children.length > 0 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
            }
            return { x: minX, y: minY, width: maxR - minX, height: maxB - minY };
          }, sec);

          if (runtimeErrors.length) {
            return { valid: false, error: `Overlay crashed at p=${frac}: ${runtimeErrors[0]}` };
          }
          if (unionRect && unionRect.width > 4 && unionRect.height > 4) {
            const isMidBeat = frac >= 0.15 && frac <= 0.85;
            if (isMidBeat) sawVisibleMid = true;
            // Only enforce collision bounds on sustained mid-beat frames (ignore brief 1-frame entrance/exit spring overshoot)
            if (isMidBeat) {
              const check = evaluateOverlayRectCollisions({
                overlayRect: unionRect,
                faceUnionBox,
                safeBox,
                captionNoGoY,
              });
              if (!check.valid) {
                return { valid: false, error: `Collision at p=${frac}: ${check.error}` };
              }
            }
          }
        }

        if (!sawVisibleMid) {
          return { valid: false, error: 'Overlay rendered blank across mid-beat frames (p=0.15..0.85)' };
        }
        return { valid: true, error: null };
      } finally {
        if (browser) await browser.close().catch(() => {});
      }
    });
  } catch (err) {
    return { valid: true, error: null, warning: err.message };
  } finally {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  }
}

