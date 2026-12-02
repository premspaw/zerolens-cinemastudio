import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

import { ensureMultiBeatAudioSegments } from '../routes/edits/shared/media.js';
import { validateWonderStoryboard } from '../routes/edits/spark/wonderStoryboard.js';
import {
  AVAILABLE_BRAINS,
  normalizeBrainKey,
  selectSmartGeminiModels,
} from '../routes/edits/shared/llm.js';
import { buildTokenUsage } from '../routes/edits/shared/tokenUsage.js';
import { calculateVertexShortsCost, Z_STUDIO_MARGIN_MULTIPLIER } from '../lib/vertexTokenPricing.js';
import { createTemplateHouseRouter } from '../routes/edits/subrouters/templateHouseRouter.js';

test('44s uploaded audio never collapses to 3 beats across stickman, clay3d, toon3d, paperCard, and anime', () => {
  const durationSec = 44;
  // Simulate a 44-second spoken transcript (~100 words) with word-level timestamps
  const spokenText =
    'Most people wait months trying to make their first project completely perfect before they ever hit publish. ' +
    'Meanwhile the person who starts messy learns ten times faster from real feedback every single day. ' +
    'In week one they stumble, adjust their grip, and fix the obvious mistakes right away. ' +
    'By week three they have stacked seventeen small wins while the perfectionist is still staring at a blank page. ' +
    'Momentum comes from motion, never from overthinking on the sidelines. ' +
    'Take one small imperfect step today and let action build your confidence word by word.';
  const rawTokens = spokenText.split(/\s+/).filter(Boolean);
  const step = durationSec / rawTokens.length;
  const audioWords = rawTokens.map((word, idx) => ({
    word,
    start: +(idx * step).toFixed(3),
    end: +((idx + 1) * step - 0.03).toFixed(3),
  }));

  // Even if ASR initially returned only 3 giant utterances, ensureMultiBeatAudioSegments splits to ~15-16 phrase beats
  const coarseAsrSegments = [
    { start: 0, end: 14.5, text: rawTokens.slice(0, 32).join(' ') },
    { start: 14.5, end: 29.5, text: rawTokens.slice(32, 66).join(' ') },
    { start: 29.5, end: 44.0, text: rawTokens.slice(66).join(' ') },
  ];

  const multiSegments = ensureMultiBeatAudioSegments(coarseAsrSegments, audioWords, spokenText, durationSec);
  assert.ok(
    multiSegments.length >= 12,
    `Expected >= 12 phrase-synced segments for 44s audio, got ${multiSegments.length}`
  );

  // Build contiguous schedule from multiSegments
  const schedule = multiSegments.map((s, idx) => ({
    start: idx === 0 ? 0 : s.start,
    end: idx === multiSegments.length - 1 ? durationSec : multiSegments[idx + 1].start,
    text: s.text,
    words: s.words,
  }));

  // Simulate an LLM that stubbornly returned only 3 raw beats
  const collapsedRaw = {
    title: 'Action Beats Perfection',
    beats: [
      { headline: 'WAITING FOR PERFECT', script: coarseAsrSegments[0].text, visualDesc: 'Stickman hesitates' },
      { headline: 'REWIND THE HABIT', script: coarseAsrSegments[1].text, visualDesc: 'Rewind transition' },
      { headline: 'ACTION WINS', script: coarseAsrSegments[2].text, visualDesc: 'Stickman stacks wins' },
    ],
  };

  for (const fmt of ['stickman', 'clay3d', 'toon3d', 'paperCard', 'anime']) {
    const normalized = validateWonderStoryboard(collapsedRaw, {
      durationNum: durationSec,
      formatUsed: fmt,
      prompt: spokenText,
      audioLockedSchedule: schedule,
    });

    assert.equal(
      normalized.beats.length,
      schedule.length,
      `Template "${fmt}" must lock strictly to ${schedule.length} audio beats instead of 3`
    );
    assert.equal(normalized.beats[0].start, 0);
    assert.equal(normalized.beats[normalized.beats.length - 1].end, durationSec);

    // Every beat must carry word-level timestamps for word-to-word visual sync
    for (const beat of normalized.beats) {
      assert.ok(Array.isArray(beat.words) && beat.words.length > 0, `Beat ${beat.id} in ${fmt} missing words[]`);
      assert.ok(beat.words[0].start >= beat.start - 0.01);
      assert.ok(beat.words[beat.words.length - 1].end <= beat.end + 0.01);
    }
  }
});

test('Smart Gemini 4 adapter supports Carbon, Neon, Hydrogen, and Very Smart adaptive routing', () => {
  assert.ok(AVAILABLE_BRAINS.carbon);
  assert.ok(AVAILABLE_BRAINS.neon);
  assert.ok(AVAILABLE_BRAINS.hydrogen);
  assert.ok(AVAILABLE_BRAINS.gemini);

  assert.equal(normalizeBrainKey('carbon'), 'carbon');
  assert.equal(normalizeBrainKey('gemini-4-carbon'), 'carbon');
  assert.equal(normalizeBrainKey('neon'), 'neon');
  assert.equal(normalizeBrainKey('very_smart'), 'gemini');

  // Explicit Carbon selection prioritizes gemini-4-carbon in both wonder and coder roles
  assert.equal(selectSmartGeminiModels({ role: 'wonder', engine: 'carbon' })[0], 'gemini-4-carbon');
  assert.equal(selectSmartGeminiModels({ role: 'coder', engine: 'carbon' })[0], 'gemini-4-carbon');

  // Explicit Neon selection prioritizes gemini-4-neon in both roles
  assert.equal(selectSmartGeminiModels({ role: 'wonder', engine: 'neon' })[0], 'gemini-4-neon');
  assert.equal(selectSmartGeminiModels({ role: 'coder', engine: 'neon' })[0], 'gemini-4-neon');

  // Explicit Hydrogen selection prioritizes gemini-4-hydrogen in both roles
  assert.equal(selectSmartGeminiModels({ role: 'wonder', engine: 'hydrogen' })[0], 'gemini-4-hydrogen');
  assert.equal(selectSmartGeminiModels({ role: 'coder', engine: 'hydrogen' })[0], 'gemini-4-hydrogen');

  // "Very Smart" (`gemini`) adaptive routing:
  // - Multimodal director -> Carbon first
  assert.equal(
    selectSmartGeminiModels({ role: 'wonder', engine: 'gemini', hasMultimodalMedia: true })[0],
    'gemini-4-carbon'
  );
  // - Text/audio director -> Hydrogen first
  assert.equal(
    selectSmartGeminiModels({ role: 'wonder', engine: 'gemini', hasMultimodalMedia: false })[0],
    'gemini-4-hydrogen'
  );
  // - Code synthesis -> Neon first (with Carbon second when multimodal keyframes exist)
  const smartCoderMedia = selectSmartGeminiModels({ role: 'coder', engine: 'gemini', hasMultimodalMedia: true });
  assert.equal(smartCoderMedia[0], 'gemini-4-neon');
  assert.equal(smartCoderMedia[1], 'gemini-4-carbon');
});

test('Vertex token usage & Shorts calculator accurately price Carbon, Neon (with cache), and Hydrogen', () => {
  const usage = buildTokenUsage({
    usage: {
      promptTokenCount: 20_000,
      cachedContentTokenCount: 15_000,
      candidatesTokenCount: 6_000,
      thoughtsTokenCount: 2_000,
      totalTokenCount: 28_000,
    },
  });

  assert.equal(usage.estimated, false);
  assert.equal(usage.promptTokens, 20_000);
  assert.equal(usage.cachedTokens, 15_000);
  assert.equal(usage.completionTokens, 8_000);
  assert.equal(usage.totalTokens, 28_000);

  const neonCached = calculateVertexShortsCost({
    model: 'gemini-4-neon',
    inputTokens: usage.promptTokens,
    cachedTokens: usage.cachedTokens,
    outputTokens: usage.completionTokens,
    marginMultiplier: Z_STUDIO_MARGIN_MULTIPLIER,
    minShorts: 1,
  });
  const neonUncached = calculateVertexShortsCost({
    model: 'gemini-4-neon',
    inputTokens: usage.promptTokens,
    cachedTokens: 0,
    outputTokens: usage.completionTokens,
    marginMultiplier: Z_STUDIO_MARGIN_MULTIPLIER,
    minShorts: 1,
  });
  const carbonCost = calculateVertexShortsCost({
    model: 'gemini-4-carbon',
    inputTokens: 20_000,
    outputTokens: 8_000,
    marginMultiplier: Z_STUDIO_MARGIN_MULTIPLIER,
    minShorts: 1,
  });
  const hydrogenCost = calculateVertexShortsCost({
    model: 'gemini-4-hydrogen',
    inputTokens: 20_000,
    outputTokens: 8_000,
    marginMultiplier: Z_STUDIO_MARGIN_MULTIPLIER,
    minShorts: 1,
  });

  assert.ok(neonCached.llmUsd < neonUncached.llmUsd, 'Cached Neon tokens should reduce LLM USD cost');
  assert.ok(neonUncached.llmUsd < carbonCost.llmUsd, 'Neon should be more economical than Carbon');
  assert.ok(carbonCost.llmUsd < hydrogenCost.llmUsd, 'Carbon should sit between Neon and Hydrogen');
  assert.ok(hydrogenCost.shortsDeducted >= carbonCost.shortsDeducted);
});

test('Template House ★ Trending persists to R2, sets no-store Cache-Control, and survives fresh router/refresh', async () => {
  const localTrendingPath = path.join(process.cwd(), 'workspace', 'template-demos', 'trending.json');
  const hadLocalFile = fs.existsSync(localTrendingPath);
  const origLocalContent = hadLocalFile ? fs.readFileSync(localTrendingPath, 'utf-8') : null;
  const r2Store = new Map();
  const mockStorage = {
    readFromR2: async (key) => (r2Store.has(key) ? r2Store.get(key) : null),
    writeToR2: async (key, data) => {
      r2Store.set(key, typeof data === 'string' ? data : JSON.stringify(data));
    },
    listAssetsGCS: async () => [],
    getPublicUrl: () => null,
  };

  // Seed R2 with an initial trending list newer than local disk
  r2Store.set(
    'template-demos/trending.json',
    JSON.stringify({ ids: ['stickman'], updatedAt: new Date(Date.now() + 5000).toISOString() })
  );

  try {
    // Instance 1: toggle anime ON in Trending
    const app1 = express();
    app1.use(express.json());
    app1.use('/api', createTemplateHouseRouter({ storage: mockStorage }));
    const server1 = app1.listen(0, '127.0.0.1');
    await new Promise((r) => server1.once('listening', r));
    const origin1 = `http://127.0.0.1:${server1.address().port}`;
    try {
      const postRes = await fetch(`${origin1}/api/template-house/anime/trending`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trending: true }),
      });
      assert.equal(postRes.status, 200);
      const postJson = await postRes.json();
      assert.equal(postJson.success, true);
      assert.equal(postJson.data.trending, true);
      assert.ok(postJson.data.trendingIds.includes('anime'));
      assert.ok(postJson.data.trendingIds.includes('stickman'));
    } finally {
      server1.closeAllConnections();
      await new Promise((r) => server1.close(r));
    }

    // Instance 2 (fresh router simulating page refresh / another Cloud Run container): must read anime=true from R2
    const app2 = express();
    app2.use(express.json());
    app2.use('/api', createTemplateHouseRouter({ storage: mockStorage }));
    const server2 = app2.listen(0, '127.0.0.1');
    await new Promise((r) => server2.once('listening', r));
    const origin2 = `http://127.0.0.1:${server2.address().port}`;
    try {
      const getRes = await fetch(`${origin2}/api/template-house`);
      assert.equal(getRes.status, 200);
      assert.match(String(getRes.headers.get('cache-control') || ''), /no-store/i);
      const getJson = await getRes.json();
      assert.equal(getJson.success, true);
      const animeItem = getJson.data.templates.find((t) => t.id === 'anime');
      const stickmanItem = getJson.data.templates.find((t) => t.id === 'stickman');
      assert.equal(animeItem?.trending, true);
      assert.equal(stickmanItem?.trending, true);
    } finally {
      server2.closeAllConnections();
      await new Promise((r) => server2.close(r));
    }
  } finally {
    if (hadLocalFile && origLocalContent !== null) {
      fs.writeFileSync(localTrendingPath, origLocalContent, 'utf-8');
    } else if (!hadLocalFile && fs.existsSync(localTrendingPath)) {
      fs.unlinkSync(localTrendingPath);
    }
  }
});
