import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mediaResource } from '../ui/mediaResult.js';

test('MCP Apps iframe shows images, preserves links and polls video through the host', {
  skip: !process.env.MCP_TEST_BROWSER ? 'Set MCP_TEST_BROWSER to a Chromium executable' : false
}, async t => {
  const browser = await chromium.launch({ executablePath: process.env.MCP_TEST_BROWSER, headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const cdn = 'https://cdn.zerolens.in';
  const urls = [cdn + '/one.png', cdn + '/two.png'];
  await page.route('**/*', route => route.fulfill(route.request().isNavigationRequest() ? {
    contentType: 'text/html', body: '<!doctype html><body></body>'
  } : {
    contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
  }));
  await page.goto('https://host.invalid/');
  async function mount(kind, output) {
    const html = mediaResource('ui://zerolens/' + kind + '-result.html').text;
    await page.evaluate(({ html, output }) => {
      document.body.replaceChildren();
      const iframe = document.createElement('iframe');
      iframe.sandbox = 'allow-scripts';
      iframe.srcdoc = html;
      document.body.append(iframe);
      window.onmessage = ({ data, source }) => {
        const send = message => source.postMessage({ jsonrpc: '2.0', ...message }, '*');
        if (data.method === 'ui/initialize') send({ id: data.id, result: {} });
        if (data.method === 'ui/notifications/initialized') {
          send({ method: 'ui/notifications/tool-result', params: { structuredContent: output } });
        }
        if (data.method === 'tools/call' && data.params.name === 'check_generation'
            && data.params.arguments.generation_id === output.generation_id) {
          send({ id: data.id, result: { structuredContent: { status: 'completed', result_url: 'https://cdn.zerolens.in/out.mp4' } } });
        }
      };
    }, { html, output });
    const frame = page.frameLocator('iframe');
    await frame.locator('#btn-download').waitFor({ state: 'visible', timeout: 10000 });
    return frame;
  }
  const frame = await mount('image', { urls, prompt: '<script>untrusted</script>', model: 'test' });
  assert.equal(await frame.locator('#generated-image').evaluate(img => img.decode().then(() => img.naturalWidth)), 1);
  assert.equal(await frame.locator('#prompt-display').textContent(), '<script>untrusted</script>');
  assert.equal(await frame.locator('#btn-download').getAttribute('href'), urls[0]);
  await frame.getByText('Next image').click();
  assert.equal(await frame.locator('#generated-image').getAttribute('src'), urls[1]);
  assert.equal(await frame.locator('#btn-download').getAttribute('href'), urls[1]);
  const video = await mount('video', { generation_id: 'gen_vid_fixture', status: 'processing' });
  assert.equal(await video.locator('video').getAttribute('src'), cdn + '/out.mp4');
  assert.equal(await video.locator('#btn-download').getAttribute('href'), cdn + '/out.mp4');
  assert.deepEqual(errors, []);
});
