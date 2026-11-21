import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  classifyPipelineCInput,
  compileClipPromptFromPlan,
  diffVerbatimScriptWords,
  enforceClipReferenceBudget,
  estimateLanguageSpeakingDuration,
  formatStyleBibleVerbatim,
  getLanguageSpeakingPace,
  splitAudioTranscriptIntoClips,
  validatePipelineCPlan,
} from '../pipeline-c/pipelineCContract.js';

const promptsPath = path.resolve(process.cwd(), 'server/pipeline-c/prompts.json');
const promptsJson = JSON.parse(fs.readFileSync(promptsPath, 'utf8'));

test('prompts.json keeps baseSystemPrompt clean (no Zack D or Micro Drama leakage) and includes Router, Precedence, Style/Audio Bibles & 4-Ref Budget', () => {
  const baseText = promptsJson.baseSystemPrompt.join('\n\n');
  assert.match(baseText, /PRECEDENCE/);
  assert.match(baseText, /INPUT ROUTER/);
  assert.match(baseText, /STYLE BIBLE/);
  assert.match(baseText, /AUDIO BIBLE/);
  assert.match(baseText, /REFERENCE BUDGET \(MAX 4 PER CLIP\)/);
  assert.doesNotMatch(baseText, /ZACK D 3D/i);
  assert.doesNotMatch(baseText, /MICRO DRAMA/i);

  const zackText = promptsJson.templates.zack3d.systemPrompt.join('\n');
  const microText = promptsJson.templates.microDrama.systemPrompt.join('\n');
  const adText = promptsJson.templates.productAd.systemPrompt.join('\n');
  assert.match(zackText, /ZACK D 3D/);
  assert.match(microText, /MICRO DRAMA/);
  assert.match(adText, /PRODUCT AD/);
});

test('classifyPipelineCInput resolves contentSource, styleSource, and audio.role independently', () => {
  const voiceAudio = classifyPipelineCInput({
    input: 'Visual brief for rain scene',
    audio: { role: 'voice', url: 'https://cdn.zerolens.in/voice.mp3', durationSec: 22 },
    references: [{ kind: 'style', url: 'https://cdn.zerolens.in/look.png' }],
  });
  assert.equal(voiceAudio.contentSource, 'audio');
  assert.equal(voiceAudio.styleSource, 'reference_images');
  assert.equal(voiceAudio.audio.role, 'voice');

  const musicBrief = classifyPipelineCInput({
    input: 'A lone cyclist rides through neon monsoon streets',
    styleText: '16mm Kodak Vision3 500T, handheld anamorphic',
    audio: { role: 'music', url: 'https://cdn.zerolens.in/beat.mp3' },
  });
  assert.equal(musicBrief.contentSource, 'brief');
  assert.equal(musicBrief.styleSource, 'text');
  assert.equal(musicBrief.audio.role, 'music');

  const legacyScript = classifyPipelineCInput({
    input: 'MAYA: Do not open that door.',
    inputType: 'verbatim_script',
    templateId: 'microDrama',
  });
  assert.equal(legacyScript.contentSource, 'script');
  assert.equal(legacyScript.styleSource, 'preset');
  assert.equal(legacyScript.audio.role, 'none');
});

test('getLanguageSpeakingPace & estimateLanguageSpeakingDuration vary cleanly by language', () => {
  const en = getLanguageSpeakingPace('en');
  const hi = getLanguageSpeakingPace('hi');
  const es = getLanguageSpeakingPace('es');
  const zh = getLanguageSpeakingPace('zh');
  assert.equal(en.ratePerSec > hi.ratePerSec, true);
  assert.equal(es.ratePerSec > en.ratePerSec, true);
  assert.equal(zh.unit, 'chars');

  const est = estimateLanguageSpeakingDuration('MAYA: Stop right there. Do not move a single inch.', 'en');
  assert.equal(est.wordCount, 9);
  assert.equal(est.estimatedSec > 3, true);
});

test('splitAudioTranscriptIntoClips splits at natural pauses <= 15s with 0.5-1.0s tail before boundary', () => {
  // Build 26s of words with a clear 0.9s pause around 12.2s–13.1s
  const words = [
    { word: 'One', start: 0.2, end: 0.6 },
    { word: 'cold', start: 0.7, end: 1.1 },
    { word: 'night', start: 1.2, end: 1.8 },
    { word: 'in', start: 5.0, end: 5.4 },
    { word: 'Tokyo,', start: 5.5, end: 6.2 },
    { word: 'the', start: 10.5, end: 10.8 },
    { word: 'lights', start: 10.9, end: 11.4 },
    { word: 'went', start: 11.5, end: 11.8 },
    { word: 'out.', start: 11.9, end: 12.2 },
    // 0.9s natural pause here (12.2 -> 13.1)
    { word: 'Nobody', start: 13.1, end: 13.7 },
    { word: 'moved', start: 13.8, end: 14.4 },
    { word: 'until', start: 18.0, end: 18.5 },
    { word: 'dawn', start: 22.0, end: 22.6 },
    { word: 'broke.', start: 23.0, end: 23.6 },
  ];

  const { clips, audioSegments } = splitAudioTranscriptIntoClips(words, 25);
  assert.equal(clips.length, 2);
  assert.equal(clips[0].durationSec <= 15, true);
  assert.equal(clips[1].durationSec <= 15, true);
  assert.equal(audioSegments[0].transcript, 'One cold night in Tokyo, the lights went out.');
  assert.equal(audioSegments[1].transcript, 'Nobody moved until dawn broke.');
  // Tail after "out." (12.2s) before clip 1 boundary should be >= 0.5s
  assert.equal(audioSegments[0].endSec - 12.2 >= 0.49, true);
});

test('enforceClipReferenceBudget caps clip.referenceIds to max 4 in strict priority order', () => {
  const plan = {
    references: [
      { referenceId: 'loc-kitchen', kind: 'location' },
      { referenceId: 'style-noir', kind: 'style' },
      { referenceId: 'char-maya', kind: 'character' },
      { referenceId: 'char-dev', kind: 'character' },
      { referenceId: 'prod-bottle', kind: 'product' },
      { referenceId: 'clip1-continuation', kind: 'continuation' },
    ],
  };
  const capped = enforceClipReferenceBudget(
    { referenceIds: ['loc-kitchen', 'style-noir', 'char-maya', 'char-dev', 'prod-bottle', 'clip1-continuation'] },
    plan,
    4
  );
  assert.equal(capped.length, 4);
  assert.deepEqual(capped, ['clip1-continuation', 'prod-bottle', 'char-maya', 'char-dev']);
});

test('validatePipelineCPlan catches verbatim script mismatch, >4 refs, voice-audio spokenLines, and compiles identical styleBible per clip', () => {
  const styleBible = {
    look: '16mm tungsten noir drama',
    lensRange: '35mm–50mm anamorphic',
    cameraLanguage: 'Slow motivated dolly and locked singles',
    lighting: 'Single sodium streetlamp key with deep shadows',
    colorGrade: 'Muted teal shadows with warm amber highlights',
    paletteHex: ['#0C141A', '#D98A36', '#E8DFD1'],
    textureGrain: 'Fine 16mm halation and organic grain',
    productionDesignRules: 'Wet asphalt, rain-streaked diner glass, worn wool coats',
    forbiddenLooks: 'No glossy CGI, no beauty filters, no neon cyberpunk overload',
  };
  const audioBible = {
    voice: { age: 'late 20s', accent: 'neutral English', pitch: 'low warm', wpm: 138, warmth: 'intimate' },
    roomTone: 'Quiet rainy diner hum',
    ambienceBed: 'Soft rain tapping on glass',
    musicPolicy: 'No generated music; user music track mixed once in post',
  };

  const basePlan = {
    status: 'ready',
    styleBible,
    audioBible,
    characters: [{ characterId: 'character-1', name: 'Maya', appearance: 'Woman in late 20s', wardrobe: 'Dark trench coat' }],
    locations: [{ locationId: 'location-1', description: 'Rainy corner diner' }],
    props: [{ propId: 'prop-1', description: 'Brass key' }],
    references: [
      { referenceId: 'ref-1', kind: 'continuation' },
      { referenceId: 'ref-2', kind: 'product' },
      { referenceId: 'ref-3', kind: 'character' },
      { referenceId: 'ref-4', kind: 'location' },
      { referenceId: 'ref-5', kind: 'style' },
    ],
    clips: [
      {
        clipIndex: 1,
        startSec: 0,
        durationSec: 6,
        referenceIds: ['ref-1', 'ref-2', 'ref-3', 'ref-4', 'ref-5'],
        openingState: 'Maya enters',
        endingState: 'Maya sets key down',
        openingAudio: 'Quiet rainy diner hum',
        endingAudio: 'Quiet rainy diner hum',
      },
    ],
    beats: [
      {
        beatId: 1,
        clipIndex: 1,
        startSec: 0,
        endSec: 3,
        characterIds: ['character-1'],
        locationIds: ['location-1'],
        visual: 'Maya wipes rain from her sleeve.',
        camera: 'Medium close-up 50mm',
        spokenLines: [{ speakerId: 'character-1', text: 'You left the wrong key.', delivery: 'Quiet, tense', startSec: 0, endSec: 3 }],
      },
      {
        beatId: 2,
        clipIndex: 1,
        startSec: 3,
        endSec: 6,
        characterIds: ['character-1'],
        locationIds: ['location-1'],
        visual: 'She slides the brass key across the counter.',
        camera: 'Insert macro 50mm',
        spokenLines: [{ speakerId: 'character-1', text: 'Take it back.', delivery: 'Firm whisper', startSec: 3, endSec: 5 }],
      },
    ],
  };

  // Fails on >4 refs AND verbatim script mismatch ("wrong" vs "brass")
  const badScriptRes = validatePipelineCPlan(basePlan, {
    contentSource: 'script',
    input: 'MAYA: You left the brass key. Take it back.',
    schedule: { totalDuration: 6 },
    voiceEnabled: true,
  });
  assert.equal(badScriptRes.ok, false);
  assert.equal(badScriptRes.errors.some((e) => /max allowed is 4/i.test(e)), true);
  assert.equal(badScriptRes.errors.some((e) => /Verbatim script mismatch/i.test(e)), true);
  assert.equal(diffVerbatimScriptWords('You left the brass key. Take it back.', 'You left the brass key. Take it back.').exactMatch, true);

  // Fails when audio.role === 'voice' still has spokenLines
  const badVoiceRes = validatePipelineCPlan(basePlan, {
    contentSource: 'audio',
    audio: { role: 'voice' },
    schedule: { totalDuration: 6 },
    voiceEnabled: false,
  });
  assert.equal(badVoiceRes.ok, false);
  assert.equal(badVoiceRes.errors.some((e) => /spokenLines MUST be empty/i.test(e)), true);

  // Passes when script matches verbatim & <= 4 refs
  const fixedPlan = {
    ...basePlan,
    clips: [{ ...basePlan.clips[0], referenceIds: ['ref-1', 'ref-2', 'ref-3', 'ref-4'] }],
    beats: [
      { ...basePlan.beats[0], spokenLines: [{ speakerId: 'character-1', text: 'You left the brass key.', delivery: 'Quiet', startSec: 0, endSec: 3 }] },
      basePlan.beats[1],
    ],
  };
  const goodRes = validatePipelineCPlan(fixedPlan, {
    contentSource: 'script',
    audio: { role: 'music' },
    input: 'MAYA: You left the brass key. Take it back.',
    schedule: { totalDuration: 6 },
    voiceEnabled: true,
  });
  assert.equal(goodRes.ok, true, `Unexpected validation errors: ${goodRes.errors.join('; ')}`);

  // Compiled prompts restate styleBible identically in canonical order on every clip
  const styleBlock = formatStyleBibleVerbatim(styleBible);
  const clip1Prompt = compileClipPromptFromPlan({ clip: fixedPlan.clips[0], clipBeats: fixedPlan.beats, plan: fixedPlan, totalClips: 2 });
  const clip2Prompt = compileClipPromptFromPlan({ clip: { ...fixedPlan.clips[0], clipIndex: 2 }, clipBeats: fixedPlan.beats, plan: fixedPlan, totalClips: 2 });
  assert.equal(clip1Prompt.startsWith(styleBlock), true);
  assert.equal(clip2Prompt.startsWith(styleBlock), true);
});
