import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCinemaAudioPreferences,
  stripMusicFromPrompt,
  resolveEffectiveGenerateAudio,
  NO_MUSIC_SFX_ONLY_DIRECTIVE,
  NO_MUSIC_MUTED_DIRECTIVE,
  SFX_AND_MUSIC_DIRECTIVE,
  MUSIC_ONLY_DIRECTIVE,
} from '../../src/config/cinemaAudioPrompt.js';
import {
  buildCinemaVideoRequest,
  HAPPYWAN_VIDEO_MODEL,
  HAPPYWAN_STANDARD_VIDEO_MODEL,
  MAGIC_VIDEO_MODEL,
  MUSE_VIDEO_MODEL,
} from '../../src/config/cinemaVideoEngines.js';
import { VIVIX_AUTO_MODEL_ID } from '../../src/config/vivixVideo.js';

test('stripMusicFromPrompt removes labeled BGM/Music/Soundtrack sections and inline music clauses', () => {
  const input =
    'A samurai walks through heavy rain at night. BGM: dramatic orchestral strings. Raindrops slam onto bamboo leaves with eerie suspenseful background music playing in the background. [Music: soft piano]';
  const cleaned = stripMusicFromPrompt(input);

  assert.match(cleaned, /samurai walks through heavy rain at night/i);
  assert.match(cleaned, /Raindrops slam onto bamboo leaves/i);
  assert.doesNotMatch(cleaned, /dramatic orchestral strings/i);
  assert.doesNotMatch(cleaned, /background music/i);
  assert.doesNotMatch(cleaned, /soft piano/i);
});

test('stripMusicFromPrompt preserves visual nouns like music box, sheet music, and musician', () => {
  const input =
    'A lone musician opens a vintage music box next to sheet music on a dusty table, accompanied by dramatic cinematic score.';
  const cleaned = stripMusicFromPrompt(input);

  assert.match(cleaned, /musician/i);
  assert.match(cleaned, /vintage music box/i);
  assert.match(cleaned, /sheet music/i);
  assert.doesNotMatch(cleaned, /cinematic score/i);
});

test('applyCinemaAudioPreferences enforces SFX-only no-music directive when SFX ON and Music OFF', () => {
  const result = applyCinemaAudioPreferences(
    'A sports car drifts around a wet mountain hairpin with energetic synth soundtrack. Engine roars and tires screech.',
    { generateAudio: true, generateMusic: false }
  );

  assert.match(result, /sports car drifts/i);
  assert.match(result, /Engine roars and tires screech/i);
  assert.doesNotMatch(result, /energetic synth soundtrack/i);
  assert.ok(result.endsWith(NO_MUSIC_SFX_ONLY_DIRECTIVE));
});

test('applyCinemaAudioPreferences enforces muted no-music directive when SFX OFF and Music OFF', () => {
  const result = applyCinemaAudioPreferences(
    'Slow drone shot over foggy cliffs. Music: haunting cello.',
    { generateAudio: false, generateMusic: false }
  );

  assert.match(result, /Slow drone shot over foggy cliffs/i);
  assert.doesNotMatch(result, /haunting cello/i);
  assert.ok(result.endsWith(NO_MUSIC_MUTED_DIRECTIVE));
});

test('applyCinemaAudioPreferences preserves music when Music ON', () => {
  const withSfx = applyCinemaAudioPreferences(
    'Neon rain in Tokyo. Music: warm lo-fi jazz beat.',
    { generateAudio: true, generateMusic: true }
  );
  assert.match(withSfx, /warm lo-fi jazz beat/i);
  assert.ok(withSfx.endsWith(SFX_AND_MUSIC_DIRECTIVE));

  const musicOnly = applyCinemaAudioPreferences(
    'Sunset over the ocean with lush orchestral music.',
    { generateAudio: false, generateMusic: true }
  );
  assert.match(musicOnly, /lush orchestral music/i);
  assert.ok(musicOnly.endsWith(MUSIC_ONLY_DIRECTIVE));
});

test('applyCinemaAudioPreferences is idempotent across client and server passes', () => {
  const once = applyCinemaAudioPreferences('Waves crashing on dark rocks. BGM: epic choir.', {
    generateAudio: true,
    generateMusic: false,
  });
  const twice = applyCinemaAudioPreferences(once, {
    generateAudio: true,
    generateMusic: false,
  });
  assert.equal(once, twice);
});

test('resolveEffectiveGenerateAudio stays true when either SFX or Music is ON', () => {
  assert.equal(resolveEffectiveGenerateAudio({ generateAudio: true, generateMusic: false }), true);
  assert.equal(resolveEffectiveGenerateAudio({ generateAudio: false, generateMusic: true }), true);
  assert.equal(resolveEffectiveGenerateAudio({ generateAudio: true, generateMusic: true }), true);
  assert.equal(resolveEffectiveGenerateAudio({ generateAudio: false, generateMusic: false }), false);
});

test('buildCinemaVideoRequest applies no-music sanitization for HappyWan Prime, HappyWan Standard, Magic 2, and MAYA', () => {
  const basePrompt = 'Close-up of sizzling street noodles. Background music: upbeat electronic track.';

  for (const engine of [HAPPYWAN_VIDEO_MODEL, HAPPYWAN_STANDARD_VIDEO_MODEL, MAGIC_VIDEO_MODEL]) {
    const req = buildCinemaVideoRequest(engine, basePrompt, {
      duration: 5,
      resolution: '720p',
      aspectRatio: '16:9',
      generateAudio: true,
      generateMusic: false,
      projectId: 'default',
    });

    assert.equal(req.path, '/api/magi2/generate');
    assert.equal(req.body.generate_audio, true);
    assert.equal(req.body.generate_music, false);
    assert.doesNotMatch(req.body.prompt, /upbeat electronic track/i);
    assert.ok(req.body.prompt.includes('Strictly NO music at any cost'));
  }

  const mayaReq = buildCinemaVideoRequest(VIVIX_AUTO_MODEL_ID, basePrompt, {
    sceneId: 's1',
    duration: 5,
    resolution: '720p',
    aspectRatio: '16:9',
    generateAudio: true,
    generateMusic: false,
  });
  assert.equal(mayaReq.path, '/api/cinema/vivix/jobs');
  assert.doesNotMatch(mayaReq.body.prompt, /upbeat electronic track/i);
  assert.ok(mayaReq.body.prompt.includes('Strictly NO music at any cost'));

  const museReq = buildCinemaVideoRequest(MUSE_VIDEO_MODEL, 'Scene with @image1, @video1, and @audio1. Background music: synthwave.', {
    duration: 10,
    resolution: '1080p',
    aspectRatio: '21:9',
    generateAudio: true,
    generateMusic: false,
    projectId: 'proj-1',
    images: ['https://example.com/ref.jpg'],
    videos: ['https://example.com/ref.mp4'],
    audios: ['https://example.com/ref.mp3'],
  });
  assert.equal(museReq.path, '/api/muse-video/generate');
  assert.equal(museReq.body.model, 'muse-video-2.0');
  assert.equal(museReq.body.resolution, '720p');
  assert.equal(museReq.body.ratio, '21:9');
  assert.equal(museReq.body.folder, 'cinema');
  assert.equal(museReq.body.projectId, 'proj-1');
  assert.match(museReq.body.prompt, /@Image1, @Video1, and @Audio1/);
  assert.doesNotMatch(museReq.body.prompt, /synthwave/i);
  assert.ok(museReq.body.prompt.includes('Strictly NO music at any cost'));
});
