import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { getChromiumLaunchArgs } from '../../../lib/gpuAcceleration.js';

import { buildCameraMotionScaleCropFilter } from './editTablePowerFeatures.js';
import { setCardTime } from './editTableCardTime.js';

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

export function resolveOverlayCaptureFps(overrideFps) {
  const raw = Number(overrideFps ?? process.env.EDIT_TABLE_OVERLAY_FPS ?? 30);
  if (!Number.isFinite(raw)) return 30;
  return Math.max(15, Math.min(60, Math.round(raw)));
}

export async function captureHtmlCards({ animations, runFolder, tempDir, outW, outH, duration, fps: requestedFps }) {
  const cards = (Array.isArray(animations) ? animations : []).filter(
    (a) => a?.htmlOverlay && Number(a.startSec) < duration && Number(a.endSec) > Math.max(0, Number(a.startSec))
  );
  if (!cards.length) return [];
  const fps = resolveOverlayCaptureFps(requestedFps);
  const width = outW > outH ? 640 : 360;
  const browser = await chromium.launch({
    args: getChromiumLaunchArgs(),
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  try {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      serviceWorkers: 'block',
      viewport: { width, height: Math.round((width * outH) / outW) },
      deviceScaleFactor: outW / width,
    });
    const sequences = [];
    for (const [index, card] of cards.entries()) {
      const page = await context.newPage();
      const origin = 'https://overlay.invalid';
      const imageName = path.basename(String(card.imageUrl || '').split(/[?#]/)[0]);
      const imageExt = path.extname(imageName).toLowerCase();
      const imagePath =
        /^overlay_[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/i.test(imageName) && runFolder
          ? path.join(runFolder, imageName)
          : null;
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (url.href === origin + '/' && route.request().isNavigationRequest()) {
          return route.fulfill({
            contentType: 'text/html',
            headers: {
              'Content-Security-Policy':
                "default-src 'none'; style-src 'unsafe-inline'; img-src data: https://overlay.invalid; frame-src 'none'; base-uri 'none'",
            },
            body: card.htmlOverlay,
          });
        }
        if (url.origin === origin && imagePath && fs.existsSync(imagePath) && path.posix.basename(url.pathname) === imageName) {
          return route.fulfill({ path: imagePath, contentType: MIME_BY_EXT[imageExt] || 'image/png' });
        }
        return route.abort();
      });
      await page.goto(origin, { waitUntil: 'load' });
      const offX = Number(card.offsetX) || 0;
      const offY = Number(card.offsetY) || 0;
      if (offX || offY) {
        await page.evaluate(
          ([x, y]) => {
            const stage = document.getElementById('stage');
            if (stage) stage.style.transform = `translate(${x}%, ${y}%)`;
          },
          [offX, offY]
        );
      }
      // Ensure inline/local <img> elements and system fonts finish decoding before frame 0
      await page.evaluate(async () => {
        const imgs = Array.from(document.images || []);
        await Promise.all(
          imgs.map((img) =>
            img.complete
              ? (typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve())
              : new Promise((res) => {
                  img.addEventListener('load', res, { once: true });
                  img.addEventListener('error', res, { once: true });
                })
          )
        );
      });
      const start = Math.max(0, Number(card.startSec));
      const end = Math.min(duration, Number(card.endSec));
      const cardDur = Math.max(0.5, end - start);
      const totalFrames = Math.max(1, Math.ceil((end - start) * fps));
      for (let frame = 0; frame < totalFrames; frame++) {
        await page.evaluate(setCardTime, [frame / fps, cardDur]);
        await page.screenshot({
          path: path.join(tempDir, `card-${index}-${String(frame).padStart(5, '0')}.png`),
          omitBackground: true,
        });
      }
      await page.close();
      sequences.push({
        pattern: path.join(tempDir, `card-${index}-%05d.png`),
        start,
        end,
        fps,
        behindSpeaker: Boolean(card.behindSpeaker),
      });
    }
    return sequences;
  } finally {
    await browser.close();
  }
}

/**
 * Builds FFmpeg filter_complex lines for animation cards + optional behind-speaker cutout foreground.
 * Layer order: base video -> behindSpeaker cards -> speaker_cutout.webm (alpha foreground) -> front cards.
 */
export function buildCardAndCutoutFilterPlan({
  cards = [],
  baseVideoLabel,
  firstCardInputIdx,
  runFolder,
  activeClips = [],
  gradeFilter = "",
  outW,
  outH,
}) {
  const filterLines = [];
  let video = baseVideoLabel;
  const cutoutPath = runFolder ? path.join(runFolder, 'speaker_cutout.webm') : null;
  const hasCutout =
    Boolean(cutoutPath && fs.existsSync(cutoutPath) && fs.statSync(cutoutPath).size > 2048) &&
    cards.some((c) => c.behindSpeaker);

  if (!hasCutout && cards.some(c => c.behindSpeaker)) {
    throw new Error('Speaker cutout is missing. Create the cutout again in Motion before exporting.');
  }
  const behindEntries = [];
  const frontEntries = [];
  cards.forEach((card, i) => {
    const entry = { card, idx: i, inputIdx: firstCardInputIdx + i };
    if (hasCutout && card.behindSpeaker) behindEntries.push(entry);
    else frontEntries.push(entry);
  });

  const applyCard = ({ card, idx, inputIdx }) => {
    filterLines.push(`[${inputIdx}:v]setpts=PTS-STARTPTS+${card.start.toFixed(3)}/TB[card${idx}]`);
    filterLines.push(`${video}[card${idx}]overlay=eof_action=pass:enable='between(t,${card.start},${card.end})'[layer${idx}]`);
    video = `[layer${idx}]`;
  };

  behindEntries.forEach(applyCard);

  const extraCutoutArgs = [];
  if (hasCutout && behindEntries.length > 0 && activeClips.length > 0) {
    const cutoutInputIdx = firstCardInputIdx + cards.length;
    extraCutoutArgs.push('-c:v', 'libvpx-vp9', '-i', cutoutPath);
    const segLabels = [];
    for (let i = 0; i < activeClips.length; i++) {
      const c = activeClips[i];
      const rs = Number(c.rawStart).toFixed(3);
      const re = Number(c.rawEnd).toFixed(3);
      const speed = Math.max(0.5, Math.min(8, Number(c.playbackRate) || 1));
      const setpts = speed === 1 ? 'PTS-STARTPTS' : `(PTS-STARTPTS)/${speed.toFixed(4)}`;
      const camera = buildCameraMotionScaleCropFilter({
        outW, outH, zoom: c.zoom, cameraMotion: c.cameraMotion, segEditDur: (re - rs) / speed,
      });
      // zoompan drops alpha. Apply the exact same camera path to both planes.
      filterLines.push(
        `[${cutoutInputIdx}:v]trim=start=${rs}:end=${re},setpts=${setpts},format=yuva420p,split[subject${i}][mask${i}]`,
        `[subject${i}]format=yuv420p,${camera}${gradeFilter ? ',' + gradeFilter : ''},setsar=1,fps=30,format=yuv420p[rgb${i}]`,
        `[mask${i}]alphaextract,${camera},setsar=1,fps=30,format=gray[alpha${i}]`,
        `[rgb${i}][alpha${i}]alphamerge[cut${i}]`
      );
      segLabels.push(`[cut${i}]`);
    }
    const fgLabel = segLabels.length === 1 ? segLabels[0] : '[cutfg]';
    if (segLabels.length > 1) {
      filterLines.push(`${segLabels.join('')}concat=n=${segLabels.length}:v=1:a=0${fgLabel}`);
    }
    const enabled = behindEntries.map(({ card }) => `between(t,${card.start},${card.end})`).join('+');
    filterLines.push(`${video}${fgLabel}overlay=eof_action=pass:enable='${enabled}'[cutcomp]`);
    video = '[cutcomp]';
  }

  frontEntries.forEach(applyCard);
  return { extraCutoutArgs, filterLines, outVideoLabel: video };
}
