import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildBalancedClipSchedule,
  buildClipIdempotencyKey,
  classifyPipelineCInput,
  compileClipPromptFromPlan,
  computeWordErrorRate,
  deterministicRepairPipelineCPlan,
  diffVerbatimScriptWords,
  enforceClipReferenceBudget,
  estimateLanguageSpeakingDuration,
  formatStyleBibleVerbatim,
  getLanguageSpeakingPace,
  lintPromptForSafety,
  normalizePipelineCTemplateId,
  parseUserTimestampsFromText,
  resolvePipelineCInputMatrix,
  splitAudioTranscriptIntoClips,
  validatePipelineCPlan,
} from '../pipeline-c/pipelineCContract.js';
import { getPipelineCArgonSystemPrompt } from '../pipeline-c/argonPlanner.js';
import { getCinemaVideoGenerationMaxDuration } from '../../src/config/cinemaVideoEngines.js';
import {
  buildCineDirectorOmniSkillPrompt,
  lintOmniFlash12Prompt,
  OMNI_12_REALITY_PHYSICS_LOCK_LINE,
} from '../pipeline-c/cineDirectorSkill.js';
import { recordCortexPreferencePair } from '../cortex/cortexBrain.js';

const promptsPath = path.resolve(process.cwd(), 'server/pipeline-c/prompts.json');
const promptsJson = JSON.parse(fs.readFileSync(promptsPath, 'utf8'));

test('Pipeline C uses the selected video model duration for provider clip schedules', () => {
  const caps = [
    ['omni-flash-1.2', '1080p', 15],
    ['maya', '1080p', 15],
    ['magi-2', '720p', 15],
    ['magi-2', '1080p', 30],
    ['happywan-standard', '720p', 45],
    ['happywan-prime', '1080p', 45],
  ];
  for (const [engine, resolution, expected] of caps) {
    assert.equal(getCinemaVideoGenerationMaxDuration(engine, resolution), expected);
  }

  const magicSchedule = buildBalancedClipSchedule(30, { maxClipSec: getCinemaVideoGenerationMaxDuration('magi-2', '1080p') });
  const happyWanSchedule = buildBalancedClipSchedule(45, { maxClipSec: getCinemaVideoGenerationMaxDuration('happywan-prime', '1080p') });
  const omniSchedule = buildBalancedClipSchedule(30, { maxClipSec: getCinemaVideoGenerationMaxDuration('omni-flash-1.2', '1080p') });
  assert.deepEqual(magicSchedule.clips.map((clip) => clip.durationSec), [30]);
  assert.deepEqual(happyWanSchedule.clips.map((clip) => clip.durationSec), [45]);
  assert.deepEqual(omniSchedule.clips.map((clip) => clip.durationSec), [15, 15]);
});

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

test('templateId null (No Template / Custom) normalizes cleanly, avoids preset leakage, and parses optional user timestamps', () => {
  assert.equal(normalizePipelineCTemplateId(null), null);
  assert.equal(normalizePipelineCTemplateId(undefined), null);
  assert.equal(normalizePipelineCTemplateId(''), null);
  assert.equal(normalizePipelineCTemplateId('none'), null);
  assert.equal(normalizePipelineCTemplateId('zack3d'), 'zack3d');

  // Null template system prompt has zero template addendum leakage
  const nullPrompt = getPipelineCArgonSystemPrompt(null);
  assert.match(nullPrompt, /# Make the Film/);
  assert.match(nullPrompt, /Do not request per-beat stills/);
  assert.doesNotMatch(getPipelineCArgonSystemPrompt('productAd'), /# Make the Film/);
  assert.doesNotMatch(nullPrompt, /ZACK D 3D/i);
  assert.doesNotMatch(nullPrompt, /MICRO DRAMA/i);
  assert.doesNotMatch(nullPrompt, /PRODUCT AD/i);
  assert.match(nullPrompt, /TIMESTAMPS & PACING CONTROL/);

  // Null template + attached script + prompt style classifies as script + text style (not preset)
  const scriptPlusPrompt = classifyPipelineCInput({
    input: 'MAYA: Turn off the engine right now.',
    inputType: 'verbatim_script',
    templateId: null,
    styleText: 'Cyberpunk anime style, 0-3s wide shot of neon rain, 3-7s close up on Maya',
  });
  assert.equal(scriptPlusPrompt.templateId, null);
  assert.equal(scriptPlusPrompt.contentSource, 'script');
  assert.equal(scriptPlusPrompt.styleSource, 'text');

  // Null template with no styleText classifies as styleSource: 'none'
  const pureCustom = classifyPipelineCInput({
    input: 'A lone astronaut discovers a glowing coral reef on Europa',
    templateId: null,
  });
  assert.equal(pureCustom.templateId, null);
  assert.equal(pureCustom.styleSource, 'none');

  // Explicit timestamps parsed when present
  const withTimestamps = parseUserTimestampsFromText(
    '0-3s: Wide establishing shot of rainy Tokyo alley\n[0:03 - 0:08] Slow push-in on detective\n8s-15s Hero reveal under neon sign'
  );
  assert.equal(withTimestamps.hasExplicitTimestamps, true);
  assert.equal(withTimestamps.cues.length, 3);
  assert.equal(withTimestamps.cues[0].startSec, 0);
  assert.equal(withTimestamps.cues[0].endSec, 3);
  assert.equal(withTimestamps.cues[1].startSec, 3);
  assert.equal(withTimestamps.cues[1].endSec, 8);
  assert.equal(withTimestamps.maxEndSec, 15);

  // No timestamps -> hasExplicitTimestamps is false (planner judges pacing autonomously)
  const withoutTimestamps = parseUserTimestampsFromText('Make a moody 16mm film noir short about a lost key.');
  assert.equal(withoutTimestamps.hasExplicitTimestamps, false);
  assert.equal(withoutTimestamps.cues.length, 0);
});

test('36-combination legal input-combination matrix (contentSource[3] x styleSource[4] x audio.role[3])', () => {
  const contentSources = ['brief', 'script', 'audio'];
  const styleSources = ['none', 'preset', 'text', 'reference_images'];
  const audioRoles = ['none', 'voice', 'music'];
  let checked = 0;

  for (const contentSource of contentSources) {
    for (const styleSource of styleSources) {
      for (const audioRole of audioRoles) {
        checked += 1;
        const res = resolvePipelineCInputMatrix({
          input: 'MAYA: Do not open that door.',
          contentSource,
          styleSource,
          styleText: styleSource === 'text' ? '16mm tungsten noir' : '',
          templateId: styleSource === 'preset' ? 'microDrama' : null,
          audio: {
            role: audioRole,
            url: audioRole === 'none' ? null : 'https://cdn.zerolens.in/sample.mp3',
          },
          references: styleSource === 'reference_images' ? [{ kind: 'style', url: 'https://cdn.zerolens.in/ref.png' }] : [],
        });

        if (contentSource === 'audio' && audioRole !== 'voice') {
          // Illegal: contentSource=audio without voice audio -> rejected
          assert.equal(res.valid, false);
          assert.equal(res.resolution, 'rejected');
        } else if (audioRole === 'voice' && contentSource !== 'audio') {
          // Conflict: script/brief + voice audio -> coerced to audio (Deepgram transcript wins)
          assert.equal(res.valid, true);
          assert.equal(res.resolution, 'coerced');
          assert.equal(res.contentSource, 'audio');
          assert.equal(res.coercions.length > 0, true);
        } else {
          // Legal combination -> valid
          assert.equal(res.valid, true);
          assert.equal(res.resolution, 'valid');
          assert.equal(res.contentSource, contentSource);
          assert.equal(res.styleSource, styleSource);
        }
      }
    }
  }
  assert.equal(checked, 36);

  // Unknown templateId is NOT silently swallowed to null (preserved for strict validation + warning logged)
  assert.equal(normalizePipelineCTemplateId('unknownTemplateXYZ', { warnOnUnknown: false }), 'unknownTemplateXYZ');
});

test('WER gate, balanced clip splitting (31s -> 11/10/10), cue-boundary snapping, template ref priority, safety lint, and DPO opt-out', async () => {
  // 1. WER gate (<= 10% pass, > 10% fail)
  const exact = computeWordErrorRate('Open the vault before midnight arrives.', 'Open the vault before midnight arrives.');
  assert.equal(exact.passed, true);
  assert.equal(exact.wer, 0);
  const drifted = computeWordErrorRate('Open the vault before midnight arrives right now today please.', 'Close the door after noon leaves.');
  assert.equal(drifted.passed, false);
  assert.equal(drifted.wer > 0.10, true);

  // 2. Balanced clip splitting: 31s -> 11 / 10 / 10 (NOT greedy 15 / 15 / 1)
  const balanced31 = buildBalancedClipSchedule(31);
  assert.deepEqual(balanced31.clips.map((c) => c.durationSec), [11, 10, 10]);

  // Cue spanning boundary (0:12-0:18 on a 24s video where balanced boundary is 12s or 15s) snaps cleanly
  const snapped = buildBalancedClipSchedule(26, {
    userTimestampCues: [{ startSec: 12, endSec: 18 }],
  });
  assert.equal(snapped.clips.length, 2);
  assert.equal(snapped.clips[0].durationSec, 12);
  assert.equal(snapped.clips[1].durationSec, 14);

  // 3. Template-aware ref priority: productAd puts product BEFORE continuation; microDrama puts character FIRST
  const refPlan = {
    references: [
      { referenceId: 'loc-1', kind: 'location' },
      { referenceId: 'char-1', kind: 'character' },
      { referenceId: 'prod-1', kind: 'product' },
      { referenceId: 'cont-1', kind: 'continuation' },
      { referenceId: 'style-1', kind: 'style' },
    ],
  };
  const adRefs = enforceClipReferenceBudget({ referenceIds: ['loc-1', 'char-1', 'prod-1', 'cont-1', 'style-1'] }, refPlan, 4, { templateId: 'productAd' });
  assert.deepEqual(adRefs, ['prod-1', 'cont-1', 'char-1', 'loc-1']);

  const dramaRefs = enforceClipReferenceBudget({ referenceIds: ['loc-1', 'char-1', 'prod-1', 'cont-1', 'style-1'] }, refPlan, 4, { templateId: 'microDrama' });
  assert.deepEqual(dramaRefs, ['char-1', 'cont-1', 'prod-1', 'loc-1']);

  // 4. Deterministic last-resort repair rescales beat durations & trims >4 refs
  const brokenPlan = {
    audioBible: { roomTone: 'hum', ambienceBed: 'rain', musicPolicy: 'upbeat pop' },
    references: refPlan.references,
    clips: [{ clipIndex: 1, startSec: 0, durationSec: 10, referenceIds: ['loc-1', 'char-1', 'prod-1', 'cont-1', 'style-1'] }],
    beats: [
      { beatId: 1, clipIndex: 1, startSec: 0, endSec: 3 },
      { beatId: 2, clipIndex: 1, startSec: 3, endSec: 6 }, // sums to 6s instead of 10s
    ],
  };
  const repaired = deterministicRepairPipelineCPlan(brokenPlan, {
    schedule: { clips: [{ clipIndex: 1, startSec: 0, durationSec: 10 }] },
    templateId: 'productAd',
    audio: { role: 'music' },
  });
  assert.equal(repaired.clips[0].referenceIds.length, 4);
  assert.equal(repaired.beats[1].endSec, 10);
  assert.match(repaired.audioBible.musicPolicy, /no generated music/i);

  // 5. Idempotency key is deterministic
  const k1 = buildClipIdempotencyKey('story-1', 2, 'prompt A');
  const k2 = buildClipIdempotencyKey('story-1', 2, 'prompt A');
  const k3 = buildClipIdempotencyKey('story-1', 2, 'prompt B');
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);

  // 6. Safety pre-flight lint rewrites trigger words to emotion-only phrasing
  const linted = lintPromptForSafety('He draws a gun with bloody hands during the murder scene.');
  assert.equal(linted.modified, true);
  assert.doesNotMatch(linted.prompt, /\b(?:gun|bloody|murder)\b/i);

  // 7. DPO excludes user uploads by default when userOptedInTraining is false
  const dpoRes = await recordCortexPreferencePair({
    pipeline: 'pipeline-c',
    runId: 'test-opt-out',
    templateId: 'custom',
    prompt: 'Secret user script',
    rejected: { a: 1 },
    chosen: { a: 2 },
    reason: 'test',
    contentSource: 'script',
    isUserUpload: true,
    userOptedInTraining: false,
  });
  assert.equal(dpoRes.recorded, false);
  assert.equal(dpoRes.excludedReason, 'user_upload_opt_out');
});

test('Cine-Director Omni 1.2 Flash skill loads for microDrama & storyboard with real-world physics, gravity, building rigidity & spin/walk anatomy locks', () => {
  const dramaPrompt = getPipelineCArgonSystemPrompt('microDrama');
  assert.match(dramaPrompt, /AUTHORITATIVE SKILL SET: CINE-DIRECTOR \(FOCUS: GEMINI OMNI 1\.2 FLASH ONLY\)/);
  assert.match(dramaPrompt, /ANATOMICAL INVARIANCE DURING MOTION/);
  assert.match(dramaPrompt, /ARCHITECTURAL & BUILDING PHYSICS/);
  assert.match(dramaPrompt, /9\.8 m\/s²/);
  assert.match(dramaPrompt, /CINE-DIRECTOR CRAFT HANDBOOK/);
  assert.match(dramaPrompt, /GEMINI OMNI 1\.2 FLASH MODEL REFERENCE/);
  assert.match(dramaPrompt, /References carry identity and place; keyframes carry composition/);

  const storyboardPrompt = getPipelineCArgonSystemPrompt(null, { contentSource: 'storyboard', isStoryboardMode: true });
  assert.match(storyboardPrompt, /AUTHORITATIVE SKILL SET: CINE-DIRECTOR/);
  assert.doesNotMatch(storyboardPrompt, /ZACK D 3D — SELECTED TEMPLATE ADDENDUM/i);

  // Storyboard contentSource resolves cleanly in input matrix
  const sbMatrix = resolvePipelineCInputMatrix({
    input: 'Panel 1: Wide rainy alley, Maya steps forward.',
    contentSource: 'storyboard',
    styleSource: 'reference_images',
    references: [{ kind: 'storyboard', url: 'https://cdn.zerolens.in/sb.png' }],
  });
  assert.equal(sbMatrix.valid, true);
  assert.equal(sbMatrix.contentSource, 'storyboard');

  const happyWanStoryboardPrompt = getPipelineCArgonSystemPrompt(null, {
    contentSource: 'storyboard',
    isStoryboardMode: true,
    effectiveDuration: 45,
    videoEngine: 'happywan-prime',
    videoResolution: '1080p',
  });
  assert.match(happyWanStoryboardPrompt, /One provider generation may be at most 45 seconds/);
  assert.match(happyWanStoryboardPrompt, /timed moment inside its generated clip/);
  assert.match(happyWanStoryboardPrompt, /AUTHORITATIVE SKILL SET: FILM STORYTELLER/);
  assert.doesNotMatch(happyWanStoryboardPrompt, /AUTHORITATIVE SKILL SET: CINE-DIRECTOR/);

  // Storyboard / Reference-to-Video (skipKeyframes: true) puts character sheet first
  const sbRefs = enforceClipReferenceBudget(
    { referenceIds: ['loc-1', 'char-1', 'prod-1', 'cont-1', 'style-1'] },
    {
      references: [
        { referenceId: 'loc-1', kind: 'location' },
        { referenceId: 'char-1', kind: 'character' },
        { referenceId: 'prod-1', kind: 'product' },
        { referenceId: 'cont-1', kind: 'continuation' },
        { referenceId: 'style-1', kind: 'style' },
      ],
    },
    4,
    { templateId: null, skipKeyframes: true }
  );
  assert.deepEqual(sbRefs, ['char-1', 'cont-1', 'prod-1', 'loc-1']);

  // Default null prompt without storyboard/cine flag stays clean of preset templates
  const zackOnly = buildCineDirectorOmniSkillPrompt({ templateId: 'zack3d', contentSource: 'brief', isStoryboardMode: false });
  assert.equal(zackOnly, '');

  // Compiled Omni 1.2 clip prompt includes the real-world physics & anatomy lock and passes linter
  const lintClean = lintOmniFlash12Prompt(
    `Fifteen seconds, single continuous shot, no scene cuts. Medium shot at eye level of Maya walking across a stone courtyard. 50mm lens, soft golden key light. ${OMNI_12_REALITY_PHYSICS_LOCK_LINE} Sound: footsteps on stone, room tone, no music.`,
    { durationSec: 15, mode: 'generate' }
  );
  assert.equal(lintClean.ok, true);
  assert.equal(lintClean.errors.length, 0);

  const lintOverDuration = lintOmniFlash12Prompt('Twenty second shot.', { durationSec: 20, mode: 'generate' });
  assert.equal(lintOverDuration.ok, false);
});

test('Collage B-Roll (collageBroll) loads zerolens-collage-broll skill, maps emotions to Semantic Color Fields, defaults script to TTS, and compiles tactile stop-motion prompts', () => {
  assert.equal(normalizePipelineCTemplateId('collageBroll', { warnOnUnknown: true }), 'collageBroll');

  const collagePrompt = getPipelineCArgonSystemPrompt('collageBroll', { contentSource: 'audio', isStoryboardMode: true });
  assert.match(collagePrompt, /COLLAGE B-ROLL — SELECTED TEMPLATE ADDENDUM/);
  assert.match(collagePrompt, /AUTHORITATIVE SKILL SET: ZEROLENS COLLAGE B-ROLL/);
  assert.match(collagePrompt, /#D9532F/);
  assert.match(collagePrompt, /#1F4E3D/);
  assert.match(collagePrompt, /#1E7A7A/);
  assert.doesNotMatch(collagePrompt, /AUTHORITATIVE SKILL SET: CINE-DIRECTOR/);

  // Script input on collageBroll defaults cleanly to deterministic TTS voice slicing
  const scriptClassified = classifyPipelineCInput({
    input: 'Most teams burn hours copying tasks by hand. Systems with memory execute automatically.',
    inputType: 'verbatim_script',
    templateId: 'collageBroll',
  });
  assert.equal(scriptClassified.valid, true);
  assert.equal(scriptClassified.contentSource, 'script');
  assert.equal(scriptClassified.voiceMode, 'tts');

  // Voice audio input on collageBroll locks contentSource to audio
  const audioClassified = classifyPipelineCInput({
    input: 'Editorial b-roll for founder voiceover',
    templateId: 'collageBroll',
    audio: { role: 'voice', url: 'https://cdn.zerolens.in/founder-vo.mp3', durationSec: 12 },
  });
  assert.equal(audioClassified.valid, true);
  assert.equal(audioClassified.contentSource, 'audio');
  assert.equal(audioClassified.audio.role, 'voice');

  // Compiled clip prompt includes Color Field hex, Stop-Motion Assembly sequence, and Tactile Paper-Collage Lock
  const compiled = compileClipPromptFromPlan({
    clip: {
      clipIndex: 1,
      durationSec: 4,
      openingState: 'Pure flat uniform Burnt Orange (#D9532F) uncoated paper field, 100% empty frame.',
      endingState: 'Completed editorial paper-collage tableau holding steady on flat #D9532F paper field.',
    },
    clipBeats: [
      {
        beatId: 1,
        startSec: 0,
        endSec: 4,
        label: 'Time Burn',
        visual: 'Oversized B&W halftone stopwatch snagged on cardstock gears.',
        camera: 'Locked-off 90-degree overhead poster frame; zero camera movement, zero zoom',
        backgroundHex: '#D9532F',
        colorFieldName: 'Burnt Orange',
        accentColors: ['#F5EBD6', '#1E7A7A'],
        assemblyOrder: '1. Brass gear base slides in -> 2. Halftone stopwatch snaps onto center -> 3. Cream ribbon locks, hold.',
        spokenLines: [],
        ambience: 'Quiet dry tabletop studio air',
        sfxCues: [],
      },
    ],
    plan: {
      templateId: 'collageBroll',
      styleBible: {
        look: 'Editorial halftone paper collage',
        lensRange: 'Overhead flat copy stand',
        cameraLanguage: 'Locked 90-degree poster plane',
        lighting: 'Single top-left tabletop light with soft multiply paper drop shadows',
        colorGrade: 'Matte spot-ink cardstock and newsprint halftone',
        paletteHex: ['#D9532F', '#F5EBD6', '#1E7A7A'],
        textureGrain: 'Fine uncoated paper fiber',
        productionDesignRules: '3-6 separable cutouts in middle 70%',
        forbiddenLooks: 'No typography, no readable letters, no numerals, no logos, no UI',
      },
      audioBible: {
        voice: { age: 'adult', accent: 'en', pitch: 'mid', wpm: 144, warmth: 'warm' },
        roomTone: 'Silent B-roll under external voiceover',
        ambienceBed: 'None',
        musicPolicy: 'Supplied external voice track is authoritative; no generated speech or music.',
      },
      characters: [],
    },
    audioRole: 'voice',
    soundEffectsEnabled: false,
    aspectRatio: '9:16',
    totalClips: 3,
  });
  assert.match(compiled, /#D9532F/);
  assert.match(compiled, /Stop-Motion Assembly:/);
  assert.match(compiled, /\[TACTILE PAPER-COLLAGE STOP-MOTION LOCK\]/);
  assert.doesNotMatch(compiled, /\[CAST LOCK/);
});

test('custom filmmaking instructions stay out of selected templates', () => {
  const options = { effectiveDuration: 30 };
  assert.match(getPipelineCArgonSystemPrompt(null, options), /Fill all 30s/);
  for (const id of ['microDrama', 'productAd', 'collageBroll']) {
    assert.equal(getPipelineCArgonSystemPrompt(id, options), getPipelineCArgonSystemPrompt(id));
  }
});
