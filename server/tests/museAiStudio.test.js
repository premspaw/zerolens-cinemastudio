import assert from 'node:assert/strict';
import test from 'node:test';
import { NEW_VIDEO_DEFAULTS, plannedClipLengths } from '../../src/features/Styles/videoPrompt.js';
import { buildMusePipelineClipPrompt } from '../../src/features/Styles/musePromptBuilder.js';
import {
  MUSE_VIDEO_MODEL,
  MUSE_REFERENCE_LIMITS,
  getCinemaVideoGenerationMaxDuration,
} from '../../src/config/cinemaVideoEngines.js';
import {
  META_MUSE_DIRECTOR_SKILL_PROMPT,
  getPipelineCArgonSystemPrompt,
} from '../pipeline-c/argonPlanner.js';
import { calculateEngineCredits } from '../../src/config/shortsConfig.js';
import {
  MOTION_TRANSFER_ENGINES,
  estimateMotionTransferShorts,
  usesFullMotionClip,
} from '../config/motionTransferModels.js';

test('Muse pricing applies 15% gross margin in Cinema, 20% in AI Studio, and 30% in Remix over input+output seconds', () => {
  // Wholesale $0.08/s * ₹96/USD = ₹7.68/s; realized ₹1.7392/Coin
  // Cinema (+15% gross margin): 7.68 / 0.85 / 1.7392 = 5.195 Coins/billable sec -> 30s = 156 Coins
  assert.equal(calculateEngineCredits('muse-video-2', { duration: 30, resolution: '720p' }), 156);
  // Cinema Video Edit with magi2Videos (15s input + 15s output = 30s billed -> 156 Coins; 20s+20s = 40s -> 208 Coins)
  assert.equal(calculateEngineCredits('muse-video-2', { duration: 15, resolution: '720p', magi2Videos: [{ duration: 15 }] }), 156);
  assert.equal(calculateEngineCredits('muse-video-2', { duration: 20, resolution: '720p', magi2Videos: [{ duration: 20 }] }), 208);
  // AI Studio (+20% gross margin): 7.68 / 0.80 / 1.7392 = 5.520 Coins/billable sec -> 30s = 166 Coins
  assert.equal(calculateEngineCredits('muse-video-2', { duration: 30, resolution: '720p', marginPct: 20 }), 166);
  // Remix / Motion Transfer (muse_2, 720p only, +30% gross margin on source + output + 14 prep fee)
  assert.equal(MOTION_TRANSFER_ENGINES.muse_2.label, 'Muse');
  assert.equal(MOTION_TRANSFER_ENGINES.muse_2.tagline, 'Best quality');
  assert.deepEqual(MOTION_TRANSFER_ENGINES.muse_2.supportedResolutions, ['720p']);
  assert.equal(MOTION_TRANSFER_ENGINES.magi_2.retired, true);
  assert.equal(usesFullMotionClip('muse_2'), true);
  // 15s Remix -> 30s billed: ceil(30 * 7.68 / 0.70 / 1.7392 + 14) = 204 Coins
  assert.equal(estimateMotionTransferShorts({ engine: 'muse_2', durationSec: 15, resolution: '720p', motionSeconds: 15 }), 204);
  // 20s Remix -> 40s billed: ceil(40 * 7.68 / 0.70 / 1.7392 + 14) = 267 Coins
  assert.equal(estimateMotionTransferShorts({ engine: 'muse_2', durationSec: 20, resolution: '720p', motionSeconds: 20 }), 267);
  // 30s Remix -> 60s billed: ceil(60 * 7.68 / 0.70 / 1.7392 + 14) = 393 Coins
  assert.equal(estimateMotionTransferShorts({ engine: 'muse_2', durationSec: 30, resolution: '720p', motionSeconds: 30 }), 393);
});

test('AI Studio defaults to Meta Muse 2 with 30s shots and 20 reference images', () => {
  assert.equal(NEW_VIDEO_DEFAULTS.videoEngine, MUSE_VIDEO_MODEL);
  assert.equal(getCinemaVideoGenerationMaxDuration('muse-video-2', '720p'), 30);
  assert.equal(MUSE_REFERENCE_LIMITS.images, 20);
  assert.deepEqual(plannedClipLengths(30, 'muse-video-2', '720p'), [30]);
  assert.deepEqual(plannedClipLengths(45, 'muse-video-2', '720p'), [23, 22]);
  assert.deepEqual(plannedClipLengths(60, 'muse-video-2', '720p'), [30, 30]);
});

test('buildMusePipelineClipPrompt follows Meta Muse 2 skill rules', () => {
  const prompt = buildMusePipelineClipPrompt({
    segmentFrames: [
      {
        beat: {
          text: 'The founder holds up the bottle by the window',
          cameraMove: 'slow push in',
          spokenLines: [{ speakerId: 'Founder', text: 'Two drops every morning.' }],
        },
      },
    ],
    references: [
      { url: 'https://example.com/char.jpg', role: 'locked cast Founder' },
      { url: 'https://example.com/prod.jpg', role: 'exact product appearance' },
      { url: 'https://example.com/loc.jpg', role: 'location sunlit kitchen' },
    ],
    durationSec: 30,
    voiceEnabled: true,
    isExternalVoiceTrack: false,
    singleTake: true,
  });

  assert.match(prompt, /@Image1/);
  assert.match(prompt, /@Image2/);
  assert.match(prompt, /already printed before the shot begins/);
  assert.match(prompt, /The whole scene takes place in @Image3\./);
  assert.match(prompt, /The character from @Image1 says, "Two drops every morning\."/);
  assert.match(prompt, /One continuous shot, no cuts\./);
  assert.match(prompt, /No music\.$/);
  assert.doesNotMatch(prompt, /<START_FRAME>|<END_FRAME>|@image\d|@Video1|seed=/);
});

test('buildMusePipelineClipPrompt handles previous_video continuation and casual text cleanly', () => {
  const cont = buildMusePipelineClipPrompt({
    topic: 'A golden retriever running through neon rain in Tokyo',
    hasPreviousVideo: true,
    previousHandoffType: 'continuation',
    voiceEnabled: false,
    soundEffectsEnabled: true,
  });

  assert.match(cont, /^Continue seamlessly from the previous video/);
  assert.match(cont, /golden retriever running through neon rain in Tokyo/);
  assert.match(cont, /No speech\. No music\.$/);
  assert.doesNotMatch(cont, /@Video1/);
});

test('Pipeline C Argon planner loads Meta Muse 2 skill for muse-video-2 and skips Omni Flash rules', () => {
  assert.ok(META_MUSE_DIRECTOR_SKILL_PROMPT.length > 200);
  const sysPrompt = getPipelineCArgonSystemPrompt('microDrama', {
    effectiveDuration: 60,
    videoEngine: 'muse-video-2',
    videoResolution: '720p',
    maxClipDurationSec: 30,
  });

  assert.match(sysPrompt, /AUTHORITATIVE VIDEO MODEL SKILL: META MUSE VIDEO 2/);
  assert.match(sysPrompt, /Up to 20 reference images/);
  assert.match(sysPrompt, /60s = 2x30s shots/);
  assert.doesNotMatch(sysPrompt, /CINE-DIRECTOR OMNI 1\.2 FLASH/);
});
