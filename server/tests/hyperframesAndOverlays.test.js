import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveOverlayCaptureFps } from '../routes/edits/subrouters/editTableHtmlFrames.js';
import {
  isHyperframesAvailable,
  isHyperframesCompositionHtml,
  renderHyperframesHtmlWithFallback,
} from '../lib/hyperframesRenderer.js';
import { detectEditorialWordCuts } from '../routes/edits/subrouters/editTableVideoUseSkills.js';
import { buildCaptionStudioAss } from '../routes/edits/subrouters/editTableCaptionAss.js';

test('resolveOverlayCaptureFps defaults to 30 and clamps safely between 15 and 60', () => {
  assert.equal(resolveOverlayCaptureFps(undefined), 30);
  assert.equal(resolveOverlayCaptureFps(30), 30);
  assert.equal(resolveOverlayCaptureFps(60), 60);
  assert.equal(resolveOverlayCaptureFps(5), 15);
  assert.equal(resolveOverlayCaptureFps(120), 60);
  assert.equal(resolveOverlayCaptureFps('not-a-number'), 30);
});

test('isHyperframesCompositionHtml detects HyperFrames contracts and rejects plain HTML', () => {
  const validHf = `<!doctype html><html><body><div data-composition-id="intro" data-duration="5">Hello</div></body></html>`;
  const plainHtml = `<!doctype html><html><body><div id="root">Hello</div></body></html>`;
  assert.equal(isHyperframesCompositionHtml(validHf), true);
  assert.equal(isHyperframesCompositionHtml(plainHtml), false);
  assert.equal(isHyperframesCompositionHtml(''), false);
});

test('isHyperframesAvailable detects installed hyperframes CLI', async () => {
  const status = await isHyperframesAvailable({ forceRefresh: true });
  assert.equal(status.available, true);
  assert.ok(status.version && status.version.length > 0);
});

test('renderHyperframesHtmlWithFallback returns clean fallback signal for non-HyperFrames HTML', async () => {
  const res = await renderHyperframesHtmlWithFallback({
    html: '<html><body><div>Plain canvas reel</div></body></html>',
    fps: 30,
  });
  assert.equal(res.rendered, false);
  assert.match(res.reason, /not a HyperFrames composition/i);
});

test('detectEditorialWordCuts catches double words, filler-bridged repeats, fast fillers, 1-char retakes, and FFmpeg silences', () => {
  const words = [
    { word: 'two', start: 0.2, end: 0.28 },
    { word: 'two', start: 0.32, end: 0.5 },
    { word: 'house', start: 0.6, end: 0.85 },
    { word: 'uh', start: 0.9, end: 0.96 },
    { word: 'house', start: 1.02, end: 1.3 },
    { word: 'um', start: 1.4, end: 1.46 },
    { word: 'I', start: 1.6, end: 1.7 },
    { word: 'think', start: 1.72, end: 1.9 },
    { word: 'we', start: 1.92, end: 2.05 },
    { word: 'I', start: 2.2, end: 2.3 },
    { word: 'think', start: 2.32, end: 2.55 },
    { word: 'done', start: 3.5, end: 3.8 },
  ];
  const silences = [{ start: 2.6, end: 3.4, duration: 0.8 }];
  const cuts = detectEditorialWordCuts(words, silences, 4.0);

  assert.ok(cuts.some((c) => c.type === 'double_word' && /two/i.test(c.reason)), 'should catch "two two"');
  assert.ok(cuts.some((c) => c.type === 'double_word' && /house/i.test(c.reason)), 'should catch "house uh house"');
  assert.ok(cuts.some((c) => c.type === 'filler' && /um/i.test(c.reason)), 'should catch fast 60ms "um"');
  assert.ok(cuts.some((c) => c.type === 'retake' && /I think/i.test(c.reason)), 'should catch 1-char leading retake "I think"');
  assert.ok(cuts.some((c) => c.type === 'silence' && c.start >= 2.55 && c.end <= 3.5), 'should include dead pause');
});

test('buildCaptionStudioAss defaults to 50% caption scale', () => {
  const words = [{ word: 'Hello', editStart: 0.1, editEnd: 0.5 }];
  const assDefault = buildCaptionStudioAss({ editedWords: words, styleId: 'hormozi', outW: 1080, outH: 1920 });
  const assFull = buildCaptionStudioAss({ editedWords: words, styleId: 'hormozi', sizeScale: 1.0, outW: 1080, outH: 1920 });
  const sizeDefault = Number(assDefault.match(/Style: Default,[^,]+,(\d+),/)?.[1]);
  const sizeFull = Number(assFull.match(/Style: Default,[^,]+,(\d+),/)?.[1]);
  assert.ok(sizeDefault > 0 && sizeFull > 0);
  assert.equal(sizeDefault, Math.round(sizeFull / 2));
});
