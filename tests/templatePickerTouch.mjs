import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
import theme from '../tailwind.config.js';
import { chromium } from 'playwright';
import { HYBRID_EDIT_PRESETS_CLIENT as presets } from '../src/components/templates/templatesConstants.js';

const modal = 'src/components/templates/components/HybridTemplateStudioModal.jsx';
const { outputFiles } = await build({
    stdin: {
        contents: `
          import React from 'react';
          import { createRoot } from 'react-dom/client';
          import { HybridTemplateStudioModal } from './${modal}';
          const root = createRoot(document.getElementById('test'));
          window.show = id => root.render(<HybridTemplateStudioModal key={id}
            template={{id, edit_preset:id, title:id, engine_mode:'non_ai', media_type:'video'}}
            onClose={() => {}} />);
        `,
        resolveDir: process.cwd(), loader: 'jsx',
    },
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [{
        name: 'offline',
        setup(b) {
            b.onResolve({ filter: /\/lib\/supabase$|\/config\/apiConfig$/ }, args => ({ path: args.path, namespace: 'fixture' }));
            b.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
                contents: 'export const supabase=null, getApiUrl=x=>x, resolveUrl=x=>x;',
            }));
        },
    }],
    bundle: true, write: false,
});
const { css } = await postcss([tailwind({
    ...theme,
    content: [{ raw: fs.readFileSync(modal, 'utf8'), extension: 'jsx' }],
})]).process(fs.readFileSync('src/index.css', 'utf8'), { from: undefined });
const browser = await chromium.launch({ channel: process.env.TEST_BROWSER_CHANNEL || 'chrome' });
try {
    const page = await browser.newPage({ viewport: { width: Number(process.env.PICKER_WIDTH || 375), height: 812 }, hasTouch: true, isMobile: true });
    page.setDefaultTimeout(4000);
    page.on('pageerror', e => console.error(e.message));
    await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><div id="test"></div>');
    await page.addStyleTag({ content: css });
    await page.evaluate(() => {
        const create = URL.createObjectURL.bind(URL);
        window.previewNames = {};
        URL.createObjectURL = file => {
            const url = create(file);
            window.previewNames[url] = file.name;
            return url;
        };
    });
    await page.addScriptTag({ content: outputFiles[0].text });
    const files = Array.from({ length: 31 }, (_, i) => ({
        name: i + '.png', mimeType: 'image/png',
        buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64'),
    }));
    let opens = 0;
    page.on('filechooser', () => opens++);
    async function choose(locator, multiple, picked) {
        await locator.scrollIntoViewIfNeeded();
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), locator.tap()]);
        assert.equal(chooser.isMultiple(), multiple);
        await chooser.setFiles(picked);
    }
    const filled = page.locator('button[aria-label^="Remove photo "]');
    const batch = page.locator('input[multiple]');
    const slot = n => page.locator('input[aria-label*="photo ' + n + ' "]');
    for (const [id, preset] of Object.entries(presets)) {
        const max = preset.max_slots;
        await page.evaluate(id => window.show(id), id);
        await page.getByText(id, { exact: true }).first().waitFor();
        await page.waitForTimeout(400);
        assert.equal(await page.getByText(/outro handle/i).count(), 0);
        if (max > 1) {
            assert.ok((await batch.boundingBox()).height >= 52);
            await choose(batch, true, files.slice(0, max + 1));
        } else {
            await choose(slot(1), false, files[0]);
        }
        await filled.nth(max - 1).waitFor({ state: 'attached' });
        assert.equal(await filled.count(), max);
        assert.deepEqual(
            await page.locator('img[alt]').evaluateAll(images => images.map(img => window.previewNames[img.src])),
            files.slice(0, max).map(file => file.name),
        );
        const index = Math.floor(max / 2);
        const urls = () => page.locator('img[alt]').evaluateAll(imgs => imgs.map(img => img.src));
        const before = await urls();
        const target = filled.nth(index);
        assert.ok((await target.boundingBox()).width >= 44);
        const count = opens;
        await target.tap();
        await page.waitForTimeout(120);
        assert.equal(opens, count, 'remove opened another picker');
        assert.equal(await filled.count(), max - 1);
        const rest = before.filter((_, i) => i !== index);
        assert.deepEqual(await urls(), rest);
        if (max > 1) await choose(batch, true, files.slice(0, 2));
        else await choose(slot(1), false, files[0]);
        assert.equal(await filled.count(), max);
        assert.deepEqual((await urls()).filter((_, i) => i !== index), rest);
        await choose(slot(index + 1), false, files[0]);
        assert.equal(await filled.count(), max);
        assert.deepEqual((await urls()).filter((_, i) => i !== index), rest);
        await filled.last().tap();
        assert.equal(await filled.count(), max - 1);
        if (max > 1) {
            await filled.first().tap();
            assert.equal(await filled.count(), max - 2);
            await choose(batch, true, files.slice(0, 2));
            assert.equal(await filled.count(), max);
        }
        console.log('Touch picker passed', id, max);
    }
} finally {
    await browser.close();
}
