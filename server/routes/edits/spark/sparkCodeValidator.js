// ─────────────────────────────────────────────────────────────────────────────
// SPARK CODE COMPILE + HEADLESS SMOKE GATE
// 1. Fast esbuild TSX compile check (<15ms) — catches 100% of JSX/TS syntax errors.
// 2. Lightweight 1-frame headless Playwright smoke check (~0.8s) — verifies
//    window.renderFrame mounts cleanly, window.THREE exists for 3D reels, zero
//    uncaught runtime errors, and the rendered frame is non-blank before "ready".
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'fs';
import os from 'os';
import path from 'path';
import esbuild from 'esbuild';
import { buildSparkRenderHtml } from './sparkHtmlBuilder.js';
import { getSharedRenderBrowser, fetchCdnCached } from '../../clayPipelineRenderer.js';

/**
 * Compile-checks generated TSX via esbuild in <15ms.
 * Returns { ok: true, durationMs } or { ok: false, error, durationMs }.
 */
export async function compileCheckSparkTsx(code = '') {
  const t0 = Date.now();
  const src = String(code || '').trim();
  if (src.length < 40) {
    return { ok: false, error: 'Generated TSX is empty or too short', durationMs: Date.now() - t0 };
  }
  try {
    await esbuild.transform(src, {
      loader: 'tsx',
      jsx: 'transform',
      target: 'es2020',
      sourcefile: 'GeneratedReel.tsx',
    });
    return { ok: true, durationMs: Date.now() - t0 };
  } catch (err) {
    const first = Array.isArray(err?.errors) && err.errors[0];
    const msg = first
      ? `TSX compile error at line ${first.location?.line ?? '?'}:${first.location?.column ?? '?'}: ${first.text}`
      : err?.message || 'TSX compile error';
    return { ok: false, error: msg, durationMs: Date.now() - t0 };
  }
}

/**
 * Lightweight 1-frame headless Chromium smoke test before returning "ready".
 * Reuses the shared render browser so RAM stays flat.
 * Returns { ok: true, durationMs, ... } or { ok: false, error, consoleErrors, durationMs }.
 */
export async function smokeTestSparkReel({
  sparkCode = '',
  duration = 10,
  requireThree = false,
  aspectRatio = '9:16',
  timeoutMs = 12000,
} = {}) {
  const t0 = Date.now();
  if (process.env.SKIP_SPARK_SMOKE_TEST === '1') {
    return { ok: true, skipped: true, durationMs: 0 };
  }

  let browser;
  try {
    browser = await getSharedRenderBrowser();
  } catch (err) {
    // Graceful skip if Chromium isn't installed in a minimal dev box
    console.warn('[SparkSmokeGate] Headless browser unavailable, skipping smoke test:', err?.message || err);
    return { ok: true, skipped: true, durationMs: Date.now() - t0 };
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zerolens-smoke-'));
  const htmlPath = path.join(tmpDir, 'smoke.html');
  const html = buildSparkRenderHtml({
    sparkCode,
    duration: Number(duration) || 10,
    fps: 24,
    aspectRatio,
  });
  fs.writeFileSync(htmlPath, html, 'utf8');

  const isLandscape = aspectRatio === '16:9';
  const context = await browser.newContext({
    viewport: { width: isLandscape ? 320 : 180, height: isLandscape ? 180 : 320 },
    deviceScaleFactor: 1,
  });

  const consoleErrors = [];
  const pageErrors = [];
  try {
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        // Ignore non-fatal third-party font/CDN noise
        if (!/favicon|fonts\.googleapis|ERR_ABORTED/i.test(txt)) {
          consoleErrors.push(txt);
        }
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err?.message || String(err));
    });

    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (url.startsWith('file://') || url.startsWith('data:')) {
        return route.continue();
      }
      if (
        url.includes('unpkg.com') ||
        url.includes('jsdelivr.net') ||
        url.includes('googleapis.com') ||
        url.includes('gstatic.com') ||
        url.includes('cdnjs.cloudflare.com')
      ) {
        try {
          const cached = await fetchCdnCached(url);
          return route.fulfill({
            status: cached.status,
            contentType: cached.contentType,
            body: cached.body,
          });
        } catch (_) {
          return route.continue();
        }
      }
      return route.abort();
    });

    const fileUrl = `file:///${htmlPath.replace(/\\/g, '/')}?render=1`;
    await page.goto(fileUrl, { waitUntil: 'load', timeout: timeoutMs });
    await page.waitForFunction(
      () => typeof globalThis.renderFrame === 'function' || Boolean(globalThis.__SPARK_ERROR__),
      { timeout: timeoutMs }
    );

    const sampleTime = Math.min(1.0, Math.max(0.25, (Number(duration) || 10) * 0.25));
    const codeUsesThree = /\bTHREE\b|from\s+['"]three['"]|require\(\s*['"]three['"]\s*\)/.test(String(sparkCode || ''));
    const check = await page.evaluate(async (t) => {
      if (globalThis.__SPARK_THREE_READY__ && typeof globalThis.__SPARK_THREE_READY__.then === 'function') {
        try {
          await Promise.race([
            globalThis.__SPARK_THREE_READY__,
            new Promise((r) => setTimeout(r, 4000)),
          ]);
        } catch (_) {}
      }
      if (globalThis.__SPARK_ERROR__) {
        return { error: String(globalThis.__SPARK_ERROR__) };
      }
      if (typeof globalThis.renderFrame !== 'function') {
        return { error: 'window.renderFrame did not mount' };
      }
      try {
        globalThis.renderFrame(t);
      } catch (e) {
        return { error: `renderFrame(${t}) threw: ${e?.message || String(e)}` };
      }
      const root = globalThis.document.getElementById('root');
      const hasThree = Boolean(globalThis.THREE);
      const canvas = root ? root.querySelector('canvas') : null;
      const svg = root ? root.querySelector('svg') : null;
      const svgShapes = svg ? svg.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line,text,image').length : 0;
      const textLen = (root?.innerText || '').trim().length;
      const childCount = root ? root.querySelectorAll('*').length : 0;
      const hasSizedCanvas = Boolean(canvas && canvas.width > 0 && canvas.height > 0);
      return {
        error: null,
        hasThree,
        hasSizedCanvas,
        svgShapes,
        textLen,
        childCount,
      };
    }, sampleTime);

    if (check?.error) {
      return { ok: false, error: check.error, consoleErrors, durationMs: Date.now() - t0 };
    }
    if (pageErrors.length > 0) {
      return {
        ok: false,
        error: `Uncaught runtime error: ${pageErrors[0]}`,
        consoleErrors,
        durationMs: Date.now() - t0,
      };
    }
    if (requireThree && codeUsesThree && !check.hasThree) {
      return {
        ok: false,
        error: 'window.THREE was not available in 3D animation runtime',
        consoleErrors,
        durationMs: Date.now() - t0,
      };
    }
    if (requireThree && codeUsesThree && !check.hasSizedCanvas && check.svgShapes < 3) {
      return {
        ok: false,
        error: '3D animation did not mount an active WebGL <canvas>',
        consoleErrors,
        durationMs: Date.now() - t0,
      };
    }

    // Blank-frame check: PNG entropy + DOM presence
    const png = await page.screenshot({ type: 'png' });
    const isLikelyBlank =
      png.length < 1800 &&
      !check.hasSizedCanvas &&
      check.svgShapes < 2 &&
      check.textLen < 3;
    if (isLikelyBlank) {
      return {
        ok: false,
        error: `Rendered frame at t=${sampleTime.toFixed(2)}s was blank (DOM children=${check.childCount}, svgShapes=${check.svgShapes}, pngBytes=${png.length})`,
        consoleErrors,
        durationMs: Date.now() - t0,
      };
    }

    return {
      ok: true,
      durationMs: Date.now() - t0,
      hasThree: check.hasThree,
      hasSizedCanvas: check.hasSizedCanvas,
      svgShapes: check.svgShapes,
      pngBytes: png.length,
    };
  } catch (err) {
    return {
      ok: false,
      error: `Headless smoke test failed: ${err?.message || String(err)}`,
      consoleErrors,
      durationMs: Date.now() - t0,
    };
  } finally {
    try { await context.close(); } catch (_) {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
  }
}

