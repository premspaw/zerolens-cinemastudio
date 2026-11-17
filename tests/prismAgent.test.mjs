// tests/prismAgent.test.mjs — Isolated verification tests for PRISM Agent (Pipeline B & Pipeline C)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';

import {
  PRISM_AGENT_IDENTITY,
  resolveBrainChain,
  recordPipelineBFeedback,
  recordPipelineCFeedback,
  getCalibratedCutSettings,
  buildMemoryPromptContext,
  detectAcousticSilences,
  auditCutSeams,
  repairClippedBoundaries,
  runPrismPipelineBAgent,
  runPrismPipelineCAgent,
} from '../server/prism-agent/index.js';

test('1. PRISM Identity & Multi-API Brain Chain resolves custom OpenAI-compatible providers', () => {
  assert.equal(PRISM_AGENT_IDENTITY.name, 'PRISM');
  const chain = resolveBrainChain({
    provider: 'openrouter',
    model: 'anthropic/claude-3.5-sonnet',
    fallbackProvider: 'groq',
  });
  assert.equal(chain.length, 2);
  assert.equal(chain[0].provider, 'openrouter');
  assert.equal(chain[0].baseURL, 'https://openrouter.ai/api/v1');
  assert.equal(chain[1].provider, 'groq');
  assert.equal(chain[1].baseURL, 'https://api.groq.com/openai/v1');
});

test('2. Self-Improving Memory Store calibrates thresholds and injects prompt context', () => {
  const memPath = path.join(os.tmpdir(), `prism-mem-${Date.now()}.json`);
  try {
    // Creator restores 2 aggressive cuts and corrects a brand spelling
    recordPipelineBFeedback({
      creatorId: 'hemanth',
      proposedCuts: [
        { start: 1.0, end: 1.24, affectedText: 'pause' },
        { start: 3.0, end: 3.25, affectedText: 'uh' },
      ],
      userFinalCuts: [],
      captionOverrides: { seg_1: 'ZeroLens PRISM Studio' },
      note: 'User keeps short breathing pauses',
      memoryPath: memPath,
    });

    const cal = getCalibratedCutSettings('hemanth', 'fast', memPath);
    assert.ok(cal.minPauseSec > 0.22, `Expected relaxed minPauseSec > 0.22, got ${cal.minPauseSec}`);
    assert.ok(cal.cutPadMs > 35, `Expected increased cutPadMs > 35, got ${cal.cutPadMs}`);
    assert.ok(cal.vocabHints.includes('PRISM'));

    const promptMem = buildMemoryPromptContext({ creatorId: 'hemanth', domain: 'pipelineB', memoryPath: memPath });
    assert.match(promptMem, /PRISM CREATOR MEMORY \(hemanth\)/);
    assert.match(promptMem, /ZeroLens/);

    recordPipelineCFeedback({
      brandId: 'lumina-watch',
      winningHook: 'Stop charging your watch every night.',
      productLock: 'Matte titanium bezel, sapphire glass',
      memoryPath: memPath,
    });
    const brandMem = buildMemoryPromptContext({ brandId: 'lumina-watch', domain: 'pipelineC', memoryPath: memPath });
    assert.match(brandMem, /Matte titanium bezel/);
  } finally {
    try { fs.unlinkSync(memPath); } catch {}
  }
});

test('3. FFmpeg Acoustic Silence Detector & Seam Clipping Critic catches and repairs mid-speech cuts', async () => {
  const wavPath = path.join(os.tmpdir(), `prism-audio-${Date.now()}.wav`);
  try {
    // Build 3.0s WAV: silence (0-0.3), loud tone (0.3-1.2), silence (1.2-2.0), loud tone (2.0-2.8), silence (2.8-3.0)
    const gen = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'aevalsrc=if(between(t\\,0.3\\,1.2)+between(t\\,2.0\\,2.8)\\,0.45*sin(2*PI*440*t)\\,0):s=16000:d=3.0',
      wavPath,
    ]);
    assert.equal(gen.status, 0, 'FFmpeg must generate test WAV cleanly');

    const silences = await detectAcousticSilences(wavPath, { noiseDb: -34, minSilenceSec: 0.2, totalDuration: 3.0 });
    assert.ok(silences.length >= 2, `Expected >=2 silences, got ${JSON.stringify(silences)}`);

    // Deliberately cut mid-tone at rawEnd=0.80 and rawStart=2.30 (clipping hot audio!)
    const badEdl = [
      { idx: 0, rawStart: 0.30, rawEnd: 0.80, editStart: 0, editEnd: 0.50, layout: 'TOP_BOTTOM_50' },
      { idx: 1, rawStart: 2.30, rawEnd: 2.80, editStart: 0.50, editEnd: 1.00, layout: 'SIDE_BY_SIDE_50' },
    ];
    const issues = await auditCutSeams(wavPath, badEdl, { rawDuration: 3.0 });
    assert.ok(issues.some((i) => i.segIdx === 0 && i.edge === 'end'), 'Should flag hot audio right after seg 0 rawEnd=0.80');
    assert.ok(issues.some((i) => i.segIdx === 1 && i.edge === 'start'), 'Should flag hot audio right before seg 1 rawStart=2.30');

    const repaired = repairClippedBoundaries(badEdl, issues, 3.0);
    assert.ok(repaired[0].rawEnd > 0.80, 'Seg 0 rawEnd should expand to avoid clipping');
    assert.ok(repaired[1].rawStart < 2.30, 'Seg 1 rawStart should expand earlier to avoid clipping');
    assert.equal(repaired[0].editStart, 0);
    assert.equal(repaired[1].editStart, repaired[0].editEnd, 'Repaired timeline remains contiguous');
  } finally {
    try { fs.unlinkSync(wavPath); } catch {}
  }
});

test('4. PRISM-B Video Editor Agent executes full Observe -> Plan -> Self-Repair Seam loop', async () => {
  const wavPath = path.join(os.tmpdir(), `prism-b-run-${Date.now()}.wav`);
  const memPath = path.join(os.tmpdir(), `prism-b-mem-${Date.now()}.json`);
  try {
    spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'aevalsrc=if(between(t\\,0.2\\,1.2)\\,0.45*sin(2*PI*380*t)\\,0):s=16000:d=2.2',
      wavPath,
    ]);
    const result = await runPrismPipelineBAgent({
      runId: `test-prism-b-${Date.now()}`,
      videoPath: wavPath,
      cuttingPace: 'fast',
      creatorId: 'creator-1',
      memoryPath: memPath,
      skipCut: true,
      asrOverride: {
        source: 'deepgram',
        text: 'Hello everyone testing',
        words: [
          { word: 'Hello', start: 0.2, end: 0.5 },
          { word: 'everyone', start: 0.52, end: 0.85 },
          { word: 'testing', start: 0.88, end: 1.2 },
        ],
      },
      brainTransport: async () => ({
        provider: 'mock-brain',
        model: 'test-model',
        json: {
          totalDuration: 0.65,
          edlSegments: [{ idx: 0, rawStart: 0.2, rawEnd: 0.85, editStart: 0, editEnd: 0.65, layout: 'TOP_BOTTOM_50', zoom: 1.1 }],
          scenes: [],
          captions: [],
          sfxEvents: [],
        },
      }),
    });

    assert.equal(result.agent, 'PRISM-B');
    assert.equal(result.asrSource, 'deepgram');
    assert.ok(result.seamRepairCount >= 1, 'PRISM-B should automatically repair clipped end seam at 0.85 inside tone');
    assert.ok(result.manifest.edlSegments[0].rawEnd > 0.85);
    assert.ok(result.prismTrace.some((t) => t.stage === 'SELF_REPAIR_SEAMS'));
  } finally {
    try { fs.unlinkSync(wavPath); } catch {}
  }
});

test('5. PRISM-C Story & Ad Agent automatically self-repairs failed validation instead of crashing', async () => {
  const memPath = path.join(os.tmpdir(), `prism-c-mem-${Date.now()}.json`);
  let calls = 0;

  const basePlan = {
    status: 'ready',
    title: 'ZeroLens Studio Micro Drama',
    templateId: 'microDrama',
    storyArc: 'Creator struggling with dead air finds PRISM.',
    hookSuggestions: ['Stop cutting your own pauses.'],
    voiceover: 'Stop cutting dead air manually.',
    characters: [{ characterId: 'c1', name: 'Maya', appearance: 'Creator in studio', wardrobe: 'Black hoodie', voiceId: 'v1', voiceDirection: 'Warm', referenceIds: ['r1'] }],
    locations: [{ locationId: 'l1', description: 'Warm home studio', referenceIds: ['r1'] }],
    props: [{ propId: 'p1', description: 'Phone on tripod', referenceIds: ['r1'] }],
    references: [{ referenceId: 'r1', kind: 'character', description: 'Maya reference', sourceAssetIds: [] }],
    clips: [{ clipIndex: 0, startSec: 0, durationSec: 8, referenceIds: ['r1'], openingState: 'Maya sighs', endingState: 'Maya smiles', handoff: { type: 'intentional_cut', match: 'eye', nextAction: 'nod', audio: 'room' } }],
    beats: [{
      beatId: 1, storySceneId: 's1', locationIds: ['l1'], characterIds: ['c1'], clipIndex: 0,
      globalStartSec: 0, globalEndSec: 8, startSec: 0, endSec: 8, label: 'HOOK',
      visual: 'Close-up on Maya', camera: 'Slow push in',
      spokenLines: [{ speakerId: 'c1', text: 'WRONG MISMATCHED LINE', delivery: 'Urgent', startSec: 0.2, endSec: 3.5 }],
      ambience: 'Quiet room', sfxCues: [], openingState: 'Sigh', endingState: 'Smile',
    }],
  };

  try {
    const out = await runPrismPipelineCAgent({
      prompt: 'Make a short story about an editor saving 2 hours.',
      templateId: 'microDrama',
      brandId: 'zerolens-brand',
      memoryPath: memPath,
      brainTransport: async ({ userPrompt }) => {
        calls += 1;
        if (calls === 1) {
          return { provider: 'mock', model: 'm1', json: structuredClone(basePlan) };
        }
        assert.match(userPrompt, /VALIDATION ERRORS TO FIX/);
        const fixed = structuredClone(basePlan);
        fixed.beats[0].spokenLines[0].text = 'Stop cutting dead air manually.';
        return { provider: 'mock', model: 'm1', json: fixed };
      },
    });

    assert.equal(out.status, 'ready');
    assert.equal(out.attempts, 2);
    assert.equal(out.repaired, true);
    assert.ok(out.prismTrace.some((t) => t.stage === 'PLAN_VALIDATION_FAILED'));
    assert.ok(out.prismTrace.some((t) => t.stage === 'PLAN_VALIDATED'));
  } finally {
    try { fs.unlinkSync(memPath); } catch {}
  }
});

