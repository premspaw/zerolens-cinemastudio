import test from 'node:test';
import assert from 'node:assert/strict';
import { chatContext, progressQuestion } from '../src/features/Styles/hooks/chatContext.js';
import { estimateHappyWanClip, editorMayaCredits, editorHappyWanCredits } from '../src/config/pipelineCVideoPricing.js';
import { calculateHappyWanQuote } from '../server/config/happyWanPricing.js';

test('context stays with its story, strips links and does not repeat the new request', () => {
  const workspace = { activeStoryId: 'a', plan: { title: 'Sunrise', characters: [{name: 'Riya'}] },
    beats: [{visual: 'Red car'}], messages: [
      {role: 'user', text: 'Keep the red car https://example.com/private'},
      {role: 'user', text: 'Make it darker'}] };
  assert.equal(chatContext(workspace, 'b', 'More'), null);
  const context = chatContext(workspace, 'a', 'Make it darker');
  assert.deepEqual(context.cast, ['Riya']);
  assert.equal(context.shots[0].visual, 'Red car');
  assert.deepEqual(context.turns, [{role:'user', text:'Keep the red car [attachment]'}]);
  assert.ok(progressQuestion('What are you doing?'));
  assert.ok(!progressQuestion('Show progress in the final shot'));
});

test('editor HappyWan estimates use Cinema plus 5 percent, rounded up once per clip', () => {
  for (const model of ['happywan-standard','happywan-prime']) {
    for (const resolution of ['480p','720p','1080p']) {
      for (const outputDuration of [5,10,12,15]) {
        const {credits} = calculateHappyWanQuote({model,resolution,outputDuration});
        assert.equal(estimateHappyWanClip(model,resolution,outputDuration), Math.ceil(credits * 105 / 100));
      }
    }
  }
  assert.equal(editorHappyWanCredits(100),105);
  assert.equal(editorMayaCredits('720p',15,4),75);
  assert.equal(editorMayaCredits('1080p',15,4),90);
});
