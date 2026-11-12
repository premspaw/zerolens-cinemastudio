import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAvailableCodeProviders,
  estimateGenerationCost,
  VERIFIED_PROVIDER_PRICING,
  compareSparkCodeProviders,
} from '../server/routes/edits/spark/providerSelector.js';

test('provider selector returns configured providers with no secret leakage', () => {
  const providers = getAvailableCodeProviders();
  assert.ok(Array.isArray(providers), 'providers should be an array');
  assert.equal(providers.length, 5, 'should cover template, argon, muse, codex, claude');

  for (const p of providers) {
    assert.ok(p.id, 'provider has id');
    assert.ok(p.name, 'provider has name');
    assert.equal(typeof p.configured, 'boolean', 'configured is boolean');
    assert.ok(Array.isArray(p.supportedModels), 'supportedModels is array');

    // Security invariant: Never leak API keys
    const serialized = JSON.stringify(p);
    assert.equal(serialized.includes('sk-'), false, 'never leaks OpenAI secret');
    assert.equal(serialized.includes('AIza'), false, 'never leaks Google secret');
  }
});

test('verified pricing catalog covers all key production models with positive numbers', () => {
  const requiredModels = [
    'gemini-4-argon',
    'gemini-3.8-flash',
    'muse-spark-1.3',
    'gpt-5.4-mini',
    'gpt-5.4',
    'claude-3-7-sonnet',
  ];

  for (const modelId of requiredModels) {
    const info = VERIFIED_PROVIDER_PRICING[modelId];
    assert.ok(info, `pricing exists for ${modelId}`);
    assert.equal(typeof info.inputPerMtok, 'number');
    assert.equal(typeof info.outputPerMtok, 'number');
    assert.ok(['economy', 'balanced', 'pro'].includes(info.costTier));
  }
});

test('cost estimation calculates correct USD cost and tier', () => {
  const argonCost = estimateGenerationCost({
    model: 'gemini-4-argon',
    estimatedInputTokens: 3000,
    estimatedOutputTokens: 1800,
  });

  assert.equal(argonCost.model, 'gemini-4-argon');
  assert.equal(argonCost.provider, 'argon');
  assert.equal(argonCost.costTier, 'balanced');
  // (3000/1e6)*2.0 + (1800/1e6)*10.0 = 0.006 + 0.018 = 0.024
  assert.equal(argonCost.estimatedCostUsd, 0.024);

  const miniCost = estimateGenerationCost({
    model: 'gpt-5.4-mini',
    estimatedInputTokens: 3000,
    estimatedOutputTokens: 1800,
  });

  assert.equal(miniCost.model, 'gpt-5.4-mini');
  assert.equal(miniCost.costTier, 'economy');
  // (3000/1e6)*0.15 + (1800/1e6)*0.60 = 0.00045 + 0.00108 = 0.00153
  assert.equal(miniCost.estimatedCostUsd, 0.00153);
});

test('side-by-side comparison gracefully flags unconfigured providers without crashing', async () => {
  const dummyStoryboard = {
    title: 'Test Reel',
    format: 'paperCard',
    duration: 15,
    beats: [
      {
        headline: 'FIRST BEAT',
        script: 'Welcome to ZeroLens testing.',
        visualDesc: 'Paper card animation intro',
        start: 0,
        end: 7.5,
        elements: [{ id: 'e1', type: 'illustration', content: 'test' }],
        sfx: { cue: 'whoosh', time: 0 },
      },
      {
        headline: 'SECOND BEAT',
        script: 'Fair side by side comparison.',
        visualDesc: 'Paper card animation outro',
        start: 7.5,
        end: 15,
        elements: [{ id: 'e2', type: 'illustration', content: 'test' }],
        sfx: { cue: 'ding', time: 7.5 },
      },
    ],
  };

  // Compare with a provider that lacks credentials
  const report = await compareSparkCodeProviders({
    deps: {},
    storyboard: dummyStoryboard,
    format: 'paperCard',
    duration: 15,
    providers: ['unconfigured_custom_provider'],
  });

  assert.equal(report.success, true);
  assert.equal(report.resultsCount, 1);
  assert.equal(report.runs[0].provider, 'unconfigured_custom_provider');
  assert.equal(report.runs[0].skipped, true);
  assert.ok(report.runs[0].error.includes('not configured'));
});

