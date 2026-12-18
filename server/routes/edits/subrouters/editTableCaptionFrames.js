import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { getChromiumLaunchArgs } from '../../../lib/gpuAcceleration.js';

const source = fileURLToPath(new URL('../../../../src/features/ZeroEdits/', import.meta.url));
let bundle;

// Only application code is bundled. Transcript text is passed as data to React.
async function captionBundle() {
  const result = await build({
    stdin: {
      resolveDir: source,
      contents: `
        import React from 'react';
        import {createRoot} from 'react-dom/client';
        import {flushSync} from 'react-dom';
        import Caption from './components/CaptionLayerOverlay';
        import {CAPTION_STYLES} from './lib/captions/styles';
        const host = document.getElementById('captions');
        const root = createRoot(host);
        window.prepare = async props => {
          const style = CAPTION_STYLES[props.styleId];
          if (!style) throw Error('Unknown Caption Studio preset');
          const face = style.loadFont().split(',')[0];
          const variants = props.styleId === 'pinterest' ? ['', 'italic '] :
            props.styleId === 'editorial' ? ['italic '] : [''];
          const sample = props.words.map(w => w.text).join('');
          for (const variant of variants) {
            await document.fonts.load(variant + style.weight + ' 16px ' + face, sample);
          }
          let last = null;
          window.draw = currentTime => {
            flushSync(() => root.render(React.createElement(Caption, {...props, currentTime})));
            const markup = host.innerHTML;
            if (markup === last) return false;
            last = markup;
            return true;
          };
        };
      `,
    },
    alias: { '@zeroedits': source },
    bundle: true, write: false, minify: true, outdir: 'captions',
    loader: { '.woff2': 'dataurl', '.woff': 'dataurl' },
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  return {
    js: result.outputFiles.find(file => file.path.endsWith('.js')).text,
    css: result.outputFiles.find(file => file.path.endsWith('.css')).text,
  };
}

export async function captureCaptionLayer({
  editedWords, captionStyle, captionSizeScale, captionYPercent, outW, outH, duration, tempDir,
}) {
  const words = editedWords.map(w => ({
    text: String(w.word ?? w.text ?? '').trim(),
    start: Number(w.editStart ?? w.start),
    end: Number(w.editEnd ?? w.end),
  })).filter(w => w.text && w.end > w.start && w.start < duration && w.end > 0);
  if (!words.length) throw Error('No timed captions to export. Check the caption track.');
  const { js, css } = await (bundle ??= captionBundle().catch(error => { bundle = null; throw error; }));
  const browser = await chromium.launch({
    args: getChromiumLaunchArgs(),
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  const fps = 30;
  const width = outW > outH ? 640 : 360;
  const first = Math.max(0, Math.floor(Math.min(...words.map(w => w.start)) * fps));
  const end = Math.min(duration, Math.max(...words.map(w => w.end)) + 0.5);
  try {
    const page = await browser.newPage({
      viewport: { width, height: Math.round(width * outH / outW) }, deviceScaleFactor: outW / width,
    });
    await page.route('**/*', route => route.abort());
    await page.setContent('<div id="captions"></div>');
    await page.addStyleTag({ content: css + `
      * { box-sizing:border-box; transition:none !important }
      body { margin:0 }
      #captions > div { position:absolute; left:0; right:0 }
      #captions div { display:flex; justify-content:center; align-items:center }
      #captions > div > div { width:90%; flex-wrap:wrap; text-align:center; padding:4px 10px; border-radius:16px }
    ` });
    await page.addScriptTag({ content: js });
    await page.evaluate(props => window.prepare(props), {
      words, styleId: captionStyle, sizeScale: captionSizeScale, captionYPercent,
    });
    let previous;
    for (let i = first; i < Math.ceil(end * fps); i++) {
      const file = path.join(tempDir, 'caption-' + String(i - first).padStart(5, '0') + '.png');
      const changed = await page.evaluate(time => window.draw(time), i / fps);
      if (changed || !previous) {
        await page.screenshot({ path: file, omitBackground: true });
        previous = file;
      } else {
        await fs.link(previous, file).catch(() => fs.copyFile(previous, file));
      }
    }
    return { pattern: path.join(tempDir, 'caption-%05d.png'), start: first / fps, end, fps };
  } finally {
    await browser.close();
  }
}
