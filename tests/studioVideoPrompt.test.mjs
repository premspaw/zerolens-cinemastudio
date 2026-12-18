import test from 'node:test';
import assert from 'node:assert/strict';
import { NEW_VIDEO_DEFAULTS, promptTiming, videoPromptInfo, plannedClipLengths } from '../src/features/Styles/videoPrompt.js';
import { previousClipHandoff } from '../src/features/Styles/filmWorkflow.js';
import { buildBalancedClipSchedule } from '../server/pipeline-c/pipelineCContract.js';
import { getCinemaVideoGenerationMaxDuration } from '../src/config/cinemaVideoEngines.js';

test('fresh studio chats use Manual with HappyWan Standard and no template', () => {
  assert.equal(NEW_VIDEO_DEFAULTS.templateId, null);
  assert.equal(NEW_VIDEO_DEFAULTS.studioMode, 'manual');
  assert.equal(NEW_VIDEO_DEFAULTS.videoEngine, 'happywan-standard');
});

test('structured video directions keep one total duration across scene ranges', () => {
  assert.deepEqual(videoPromptInfo('Character: Jay\nLocation: Beach\n0–8s: Walk\n8–16s: Wave'), { structured: true, duration: 16 });
  assert.equal(videoPromptInfo('0:00-0:15 Walk\n0:15-0:30 Run').duration, 30);
  assert.equal(videoPromptInfo('A 16-second commercial with a 2 second hold').duration, 16);
  assert.equal(videoPromptInfo('Duration: 45 seconds\n0-15s: Opening shot').duration, 45);
  assert.equal(videoPromptInfo('```json\n{"duration_seconds":60,"characters":["Lina"]}\n```').duration, 60);
  assert.equal(videoPromptInfo('A 16-year-old walks through the station').duration, null);
  assert.equal(videoPromptInfo('A close-up of the moon').structured, false);
});

test('prompt summary and actual clip schedule agree across model switches', () => {
  for (const [duration, engine, resolution, lengths] of [
    [16, 'happywan-standard', '720p', [16]],
    [16, 'omni-flash-1.2', '720p', [8, 8]],
    [30, 'maya', '1080p', [15, 15]],
    [60, 'magi-2', '1080p', [30, 30]],
    [60, 'happywan-standard', '720p', [30, 30]],
  ]) {
    const maxClipSec = getCinemaVideoGenerationMaxDuration(engine, resolution);
    const schedule = buildBalancedClipSchedule(duration, { maxClipSec });
    assert.deepEqual(schedule.clips.map(clip => clip.durationSec), lengths);
    assert.deepEqual(plannedClipLengths(duration, engine, resolution), lengths);
    assert.ok(promptTiming(duration, engine, resolution).includes(lengths.length + ' clip'));
  }
});

test('a split carries the last action and sound forward unless a scene cut was requested', () => {
  const last = { text: 'The courier reaches for her keys.' };
  const fallback = previousClipHandoff(null, last);
  assert.equal(fallback.type, 'continuation');
  assert.equal(fallback.endingState, last.text);
  const clip = { endingState: 'Key in left hand', endingAudio: 'Rain', handoff: { nextAction: 'Open door' } };
  assert.deepEqual(previousClipHandoff(clip, last), {
    type: 'continuation', endingState: 'Key in left hand', endingAudio: 'Rain', nextAction: 'Open door',
  });
  clip.handoff.type = 'intentional_cut';
  assert.equal(previousClipHandoff(clip, last).type, 'intentional_cut');
});
