import assert from 'node:assert/strict';
import test from 'node:test';
import { filmDirection } from '../pipeline-c/makeTheFilm.js';
import { gatherAgentProductKnowledge, buildAgentSystemPrompt } from '../pipeline-c/showrunnerAgent.js';
import { getCinemaVideoGenerationMaxDuration } from '../../src/config/cinemaVideoEngines.js';
import { buildBalancedClipSchedule, splitAudioTranscriptIntoClips } from '../pipeline-c/pipelineCContract.js';

test('the original Make the Film method reaches custom planning without a preset ad arc', async () => {
  for (const [duration, cue] of [[15, 'expectation'], [30, 'complicate'], [45, 'reversal'], [59, 'second turn']]) {
    const { agentBrief } = await gatherAgentProductKnowledge({
      templateId: null, duration, input: 'A clockmaker hears a sound', useDeployedAgentEngine: false,
    });
    const prompt = buildAgentSystemPrompt(null, filmDirection(duration), agentBrief);
    assert.ok(prompt.includes('Each moment causes the next'));
    assert.ok(prompt.includes('Direct exactly ' + duration + 's'));
    assert.ok(prompt.includes(cue));
    assert.doesNotMatch(prompt, /Quick-Hit Commercial|Three-Act Commercial|Problem-Solution Arc/);
    assert.match(prompt, /Preserve requested dialogue/);
  }
});

test('both the cloud showrunner and local fallback receive custom story direction', async () => {
  let message;
  await gatherAgentProductKnowledge({
    input: 'A launch film', templateId: null, duration: 45, videoEngine: 'happywan-standard',
    videoResolution: '1080p', maxClipDurationSec: 45, useDeployedAgentEngine: true,
    queryAgentEngineImpl: async request => {
      message = request.message;
      return { text: 'A launch film', authors: [], modelUsed: 'mock' };
    },
  });
  assert.match(message, /Each moment causes the next/);
  assert.match(message, /happywan-standard at 1080p/);
  assert.match(message, /credible use or benefit/);
  let instruction;
  await gatherAgentProductKnowledge({
    input: 'A silent world', duration: 30, templateId: null, useDeployedAgentEngine: false,
    client: { models: { generateContent: async request => {
      instruction = request.config.systemInstruction;
      return { text: '{"productSummary":"A silent world"}' };
    } } },
  });
  assert.match(instruction, /Direct exactly 30s/);
});

test('runtime and voiceover use the minimum number of provider calls without losing words', () => {
  for (const [engine, res, cap] of [
    ['happywan-standard', '480p', 45], ['happywan-standard', '1080p', 45],
    ['happywan-prime', '720p', 45], ['omni-flash-1.2', '720p', 15],
    ['maya', '1440p', 15], ['magi-2', '720p', 15], ['magi-2', '1080p', 30],
  ]) {
    const maxClipSec = getCinemaVideoGenerationMaxDuration(engine, res);
    assert.equal(maxClipSec, cap);
    for (let duration = 5; duration <= 60; duration++) {
      const words = Array.from({ length: duration }, (_, i) => ({ word: String(i), start: i, end: i + 0.3 }));
      const audio = splitAudioTranscriptIntoClips(words, duration, { maxClipSec, minClipSec: 5, providerTiming: true });
      for (const { clips } of [audio, buildBalancedClipSchedule(duration, { maxClipSec })]) {
        assert.equal(clips.length, Math.ceil(duration / cap));
        assert.ok(clips.every(clip => Number.isInteger(clip.durationSec) && clip.durationSec <= cap));
        assert.equal(clips.reduce((sum, clip) => sum + clip.durationSec, 0), duration);
      }
      assert.equal(audio.audioSegments.map(seg => seg.transcript).join(' '), words.map(w => w.word).join(' '));
    }
  }
});
