import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { getChromiumLaunchArgs } from '../../../lib/gpuAcceleration.js';

import { setCardTime } from './editTableCardTime.js';

export async function captureHtmlCards({ animations, runFolder, tempDir, outW, outH, duration }) {
  const cards = animations.filter(a => a?.htmlOverlay && a.startSec < duration && a.endSec > Math.max(0, a.startSec));
  if (!cards.length) return [];
  const width = outW > outH ? 640 : 360;
  const browser = await chromium.launch({
    args: getChromiumLaunchArgs(),
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  try {
    const context = await browser.newContext({
      javaScriptEnabled: false, serviceWorkers: 'block',
      viewport: { width, height: Math.round(width * outH / outW) }, deviceScaleFactor: outW / width,
    });
    const sequences = [];
    for (const [index, card] of cards.entries()) {
      const page = await context.newPage();
      const origin = 'https://overlay.invalid';
      const imageName = path.basename(String(card.imageUrl || '').split('?')[0]);
      const imagePath = /^overlay_[a-zA-Z0-9_-]+\.png$/.test(imageName) ? path.join(runFolder, imageName) : null;
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.href === origin + '/' && route.request().isNavigationRequest()) {
          return route.fulfill({ contentType: 'text/html', headers: {
            'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data: https://overlay.invalid; frame-src 'none'; base-uri 'none'",
          }, body: card.htmlOverlay });
        }
        if (url.origin === origin && imagePath && path.posix.basename(url.pathname) === imageName) {
          return route.fulfill({ path: imagePath, contentType: 'image/png' });
        }
        return route.abort();
      });
      await page.goto(origin, { waitUntil: 'load' });
      const start = Math.max(0, Number(card.startSec));
      const end = Math.min(duration, Number(card.endSec));
      const fps = 15;
      for (let frame = 0; frame < Math.ceil((end - start) * fps); frame++) {
        await page.evaluate(setCardTime, [frame / fps, Math.max(0.5, end - start)]);
        await page.screenshot({ path: path.join(tempDir, `card-${index}-${String(frame).padStart(5, '0')}.png`), omitBackground: true });
      }
      await page.close();
      sequences.push({ pattern: path.join(tempDir, `card-${index}-%05d.png`), start, end, fps });
    }
    return sequences;
  } finally {
    await browser.close();
  }
}
