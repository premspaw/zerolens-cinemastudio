import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CORTEX_PIPELINES,
  computeRunQualityScore,
  getAllCortexStats,
  getCortexGuidance,
  normalizePipelineName,
  readCortexDataset,
  recordCortexPreferencePair,
  recordCortexRun,
  recordCortexSignal,
  scrubPrivateData,
} from '../cortex/cortexBrain.js';

const testRunId = `test-cx-${Date.now()}`;

test('ZeroLens Cortex normalizes pipeline folders and scrubs PII/private data', () => {
  assert.equal(normalizePipelineName('pipeline-c'), 'pipeline-c');
  assert.equal(normalizePipelineName('pipeline_b_edit'), 'pipeline-b');
  assert.equal(normalizePipelineName('ugc-studio'), 'ugc');
  assert.equal(normalizePipelineName('remix-swap'), 'remix');
  assert.equal(CORTEX_PIPELINES.includes('pipeline-b'), true);
  assert.equal(CORTEX_PIPELINES.includes('pipeline-c'), true);
  assert.equal(CORTEX_PIPELINES.includes('ugc'), true);

  const scrubbed = scrubPrivateData({
    userId: 'secret-uuid',
    email: 'founder@example.com',
    prompt: 'Contact me at test@example.com or 555-123-4567 with data:image/png;base64,' + 'A'.repeat(200),
    asset: 'https://cdn.example.com/v.mp4?X-Amz-Signature=abcdef123456',
  });
  assert.equal(scrubbed.userId, undefined);
  assert.equal(scrubbed.email, undefined);
  assert.match(scrubbed.prompt, /\[REDACTED_EMAIL\]/);
  assert.match(scrubbed.prompt, /\[REDACTED_PHONE\]/);
  assert.match(scrubbed.asset, /\[REDACTED_SIGNED_URL\]/);
});

test('ZeroLens Cortex computes quality scores, stores by pipeline folder, promotes winners, and exports SFT/DPO datasets', async () => {
  assert.equal(computeRunQualityScore({ validationPassedFirstTry: true, downloaded: true }), 95);
  assert.equal(computeRunQualityScore({ regeneratedCount: 2, deleted: true }), 0);

  const recorded = await recordCortexRun({
    pipeline: 'pipeline-c',
    runId: testRunId,
    templateId: 'microDrama',
    language: 'en',
    durationSec: 15,
    contentSource: 'script',
    styleSource: 'text',
    modelUsed: 'gemini-4-neon',
    inputSummary: 'A detective confronts her partner in a rainy diner.',
    outputSnapshot: { title: 'Rainy Diner', beats: [{ beatId: 1, visual: 'Close-up on rain-streaked glass' }] },
    craft: {
      summary: 'Tight 15s two-shot noir confrontation',
      styleBible: { look: '16mm tungsten noir', lensRange: '35mm-50mm', lighting: 'Practical diner neon + sodium rim' },
      beatPacing: [2, 3, 2, 4, 4],
    },
    signals: { validationPassedFirstTry: true, downloaded: true },
  });
  assert.equal(recorded.pipeline, 'pipeline-c');
  assert.equal(recorded.score >= 70, true);
  assert.equal(recorded.promoted, true);

  await recordCortexPreferencePair({
    pipeline: 'pipeline-c',
    runId: testRunId,
    templateId: 'microDrama',
    prompt: 'Rainy diner confrontation',
    rejected: { issue: 'paraphrased line' },
    chosen: { title: 'Rainy Diner', verbatim: true },
    reason: 'Verbatim script mismatch fixed on retry',
  });

  const sigRes = await recordCortexSignal({
    pipeline: 'pipeline-b',
    runId: `${testRunId}-pb`,
    signal: 'regenerated',
    templateId: 'talking-head-auto-edit',
    reason: 'Cut paused slightly too late after breath',
  });
  assert.equal(sigRes.ok, true);

  const guidance = await getCortexGuidance({
    pipeline: 'pipeline-c',
    templateId: 'microDrama',
    language: 'en',
    durationSec: 15,
  });
  assert.match(guidance.text, /ZEROLENS CORTEX/);
  assert.match(guidance.text, /16mm tungsten noir/);
  assert.match(guidance.text, /Verbatim script mismatch/);

  const stats = await getAllCortexStats();
  assert.equal(stats['pipeline-c'].totalRuns >= 1, true);
  assert.equal(stats['pipeline-c'].sftExamples >= 1, true);
  assert.equal(stats['pipeline-c'].dpoPairs >= 1, true);

  const sftJsonl = await readCortexDataset('pipeline-c', 'sft');
  const dpoJsonl = await readCortexDataset('pipeline-c', 'dpo');
  assert.equal(sftJsonl.includes(testRunId), true);
  assert.equal(dpoJsonl.includes(testRunId), true);

  // Clean up test run file so repo stays tidy
  const month = new Date().toISOString().slice(0, 7);
  const runFile = path.resolve(process.cwd(), 'server', 'data', 'cortex', 'pipeline-c', 'runs', month, `${testRunId}.json`);
  if (fs.existsSync(runFile)) fs.unlinkSync(runFile);
});

