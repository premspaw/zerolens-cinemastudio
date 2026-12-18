import test from 'node:test';
import assert from 'node:assert/strict';
import { generateBeatMatchedHtmlOverlays, planOverlayWindows } from '../routes/edits/subrouters/editTableHtmlOverlays.js';
import { mountEditTableAiRoutes } from '../routes/edits/subrouters/editTableAiRoutes.js';

function mockDirector(t, result) {
  const key = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-only';
  t.after(() => {
    if (key === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = key;
  });
  return t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ output_text: JSON.stringify(result) }));
}

test('overlay planning snaps to speech, skips collisions and respects the end of the edit', () => {
  const items = [{startSec: 4, endSec: 8}, {startSec: 1, endSec: 3}, {startSec: 2, endSec: 5}];
  assert.deepEqual(planOverlayWindows(items, [{start: 1.2}], 0, 6, false),
    [{startSec: 1.2, endSec: 3}, {startSec: 4, endSec: 6}]);
  assert.deepEqual(planOverlayWindows(items, [], 5.1, 5.8, true), [{startSec: 5.1, endSec: 5.8}]);
});

test('late selection reaches OpenAI with HyperFrames skills and returns one seekable clip', async t => {
  const request = mockDirector(t, { overlays: [{
    startSec: 0, endSec: 5, placement: 'below_chin', headline: 'Margin',
    htmlSnippet: '<div><svg viewBox="0 0 320 170"><g class="step-1"><rect width="12" height="20"/><path/><circle/><line/></g></svg></div>',
  }] });
  const result = await generateBeatMatchedHtmlOverlays({
    words: Array.from({length: 90}, (_, i) => ({word: `phrase${i}.`, start: i, end: i + 0.7})),
    durationSec: 90, targetStartSec: 83, targetEndSec: 83.75, aspectRatio: '16:9', engine: 'codex',
  });
  const {input} = JSON.parse(request.mock.calls[0].arguments[1].body);
  assert.match(input[0].content[0].text, /\[hyperframes\]/);
  assert.match(input[0].content[0].text, /\[hyperframes-animation\]/);
  assert.match(input[1].content[0].text, /phrase83/);
  assert.doesNotMatch(input[1].content[0].text, /phrase1\./);
  const [card] = result.overlays;
  assert.deepEqual([card.startSec, card.endSec, card.placement], [83, 83.75, 'above_head']);
  assert.ok(card.htmlOverlay.includes('data-width="640" data-height="360" data-duration="0.75"'));
  assert.ok(card.htmlOverlay.includes('window.__timelines = { overlay: tl }'));
  assert.ok(card.htmlOverlay.includes('class="step-1"'));
});

test('Ask mode blocks model operations before triggering any tools', async t => {
  const request = mockDirector(t, { reply: 'Applied', operations: [{tool: 'pinpoint_cut', startSec: 1, endSec: 2}] });
  const routes = new Map();
  mountEditTableAiRoutes({post: (path, handler) => routes.set(path, handler)}, {});
  const result = await routes.get('/edit-table/hydrogen-agent')({
    headers: {}, body: { mode: 'ask', message: 'Suggest a cut', engine: 'codex', reasoningEffort: 'high' },
  }, {json: data => data});
  assert.deepEqual(result.operations, []);
  assert.notEqual(result.reply, 'Applied');
  const body = JSON.parse(request.mock.calls[0].arguments[1].body);
  assert.equal(body.reasoning.effort, 'high');
  assert.match(body.input[0].content[0].text, /ASK MODE/);
});

test('explicit outline title preserves copy and depth without calling a model', async t => {
  const request = mockDirector(t, {});
  const { overlays } = await generateBeatMatchedHtmlOverlays({
    durationSec: 4, targetStartSec: 1, targetEndSec: 3, titleText: 'AI VISION',
    titleStyle: 'outline', behindSpeaker: true,
  });
  assert.equal(request.mock.callCount(), 0);
  assert.equal(overlays[0].behindSpeaker, true);
  assert.match(overlays[0].htmlOverlay, /fill="none" stroke="#fff"[^>]*>AI VISION</);
});

test('automatic titles use spoken words and talking-head skills', async t => {
  const request = mockDirector(t, { overlays: [{startSec: 0, endSec: 2, headline: 'invented'}] });
  const { overlays } = await generateBeatMatchedHtmlOverlays({
    durationSec: 3, titleStyle: 'solid', words: [{word: 'Hello', start: 0, end: 1}],
  });
  const prompt = JSON.parse(request.mock.calls[0].arguments[1].body).input[0].content[0].text;
  assert.ok(prompt.includes('[talking-head-recut]') && prompt.includes('[kinetic-typography]'));
  assert.equal(overlays[0].headline, 'Hello');
});
