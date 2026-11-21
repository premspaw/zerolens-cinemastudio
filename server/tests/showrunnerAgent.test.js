import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import createUgcRouter from '../routes/ugcRoutes.js';
import { calculateVertexShortsCost } from '../lib/vertexTokenPricing.js';
import {
  AGENT_STUDIO_EXPORT_HEADERS,
  CREATIVE_DIRECTOR_CANDIDATE_MODELS,
  VERTEX_AGENT_ENGINE_RESOURCE,
  parseAgentEngineLocation,
  parseAgentEngineStreamEvents,
  queryDeployedAgentEngine,
  ZERO_LENS_AI_SHOWRUNNER_INSTRUCTION,
  ZEROLENS_CREATIVE_DIRECTOR_INSTRUCTION,
  isSafePublicUrl,
  getStoryFrameworkForDuration,
  gatherAgentProductKnowledge,
  buildAgentSystemPrompt,
  formatOmniFlash12Prompt,
} from '../pipeline-c/showrunnerAgent.js';

test('ADK Python agent files exist with ZeroLens_AI_Showrunner and zerolens_creative_director', () => {
  const initPath = path.join(process.cwd(), 'server', 'adk_agent', '__init__.py');
  const agentPath = path.join(process.cwd(), 'server', 'adk_agent', 'agent.py');
  assert.equal(fs.existsSync(initPath), true);
  assert.equal(fs.existsSync(agentPath), true);

  const agentSource = fs.readFileSync(agentPath, 'utf8');
  assert.match(agentSource, /name='ZeroLens_AI_Showrunner'/);
  assert.match(agentSource, /name='zerolens_creative_director'/);
  assert.match(agentSource, /GlobalGemini\(model='gemini-4-argon'\)/);
  assert.match(agentSource, /GlobalGemini\(model='gemini-3\.8-flash'\)/);
  assert.match(agentSource, /'x-goog-api-client': 'vertex-agent-studio-export\/1'/);
});

test('Showrunner instructions and export headers match Vertex Agent Studio spec', () => {
  assert.deepEqual(AGENT_STUDIO_EXPORT_HEADERS, {
    'x-goog-api-client': 'vertex-agent-studio-export/1',
  });
  assert.match(ZERO_LENS_AI_SHOWRUNNER_INSTRUCTION, /ZeroLens AI Showrunner/);
  assert.match(ZERO_LENS_AI_SHOWRUNNER_INSTRUCTION, /PHASE 1 — UNDERSTAND/);
  assert.match(ZERO_LENS_AI_SHOWRUNNER_INSTRUCTION, /PHASE 5 — DELIVERY/);
  assert.match(ZEROLENS_CREATIVE_DIRECTOR_INSTRUCTION, /ZeroLens Creative Director/);
  assert.match(ZEROLENS_CREATIVE_DIRECTOR_INSTRUCTION, /\[SHOT & CINEMATOGRAPHY\]/);
  assert.match(ZEROLENS_CREATIVE_DIRECTOR_INSTRUCTION, /\[NEGATIVE CONSTRAINTS\]/);
});

test('getStoryFrameworkForDuration maps 5-60s tiers accurately', () => {
  assert.equal(getStoryFrameworkForDuration(10).segmentCount, 1);
  assert.match(getStoryFrameworkForDuration(15).tierLabel, /Quick-Hit Commercial/);
  assert.equal(getStoryFrameworkForDuration(30).segmentCount, 2);
  assert.match(getStoryFrameworkForDuration(30).tierLabel, /Problem-Solution Arc/);
  assert.equal(getStoryFrameworkForDuration(45).segmentCount, 3);
  assert.match(getStoryFrameworkForDuration(45).tierLabel, /Three-Act Commercial/);
  assert.equal(getStoryFrameworkForDuration(60).segmentCount, 4);
  assert.match(getStoryFrameworkForDuration(60).tierLabel, /Save the Cat/);
});

test('isSafePublicUrl blocks localhost, http, and private IPs while allowing public https', () => {
  assert.equal(isSafePublicUrl('https://example.com/product'), true);
  assert.equal(isSafePublicUrl('http://example.com/product'), false);
  assert.equal(isSafePublicUrl('https://localhost:3000/secret'), false);
  assert.equal(isSafePublicUrl('https://127.0.0.1/admin'), false);
  assert.equal(isSafePublicUrl('https://192.168.1.10/router'), false);
  assert.equal(isSafePublicUrl('https://169.254.169.254/latest/meta-data/'), false);
});

test('buildAgentSystemPrompt and formatOmniFlash12Prompt output all 6 Omni Flash 1.2 sections', () => {
  const brief = {
    productSummary: 'Matte black insulated water bottle with copper cap and etched mountain logo.',
    brandIdentity: 'SummitPeak outdoor lifestyle, crisp confident tone.',
    storyFramework: 'Quick-Hit Commercial (5–15s)',
    continuityRules: 'Keep bottle cap copper sheen and slate counter lighting consistent.',
  };

  const combinedPrompt = buildAgentSystemPrompt('productAd', 'TEMPLATE_BASE_INSTRUCTIONS', brief);
  assert.match(combinedPrompt, /ZeroLens AI Showrunner/);
  assert.match(combinedPrompt, /ZeroLens Creative Director/);
  assert.match(combinedPrompt, /Matte black insulated water bottle/);
  assert.match(combinedPrompt, /TEMPLATE_BASE_INSTRUCTIONS/);

  const omniPrompt = formatOmniFlash12Prompt({
    clip: { clipIndex: 1, durationSec: 15, openingState: 'Bottle resting on wet basalt rock', endingState: 'Hero packshot with condensation' },
    clipBeats: [
      {
        beatId: 1,
        startSec: 0,
        endSec: 5,
        label: 'HOOK',
        camera: 'Extreme close-up push-in, 35mm macro',
        visual: 'Ice droplets slide down matte black bottle.',
        spokenLines: [{ speakerId: 'narrator', text: 'Cold for twenty-four hours.', delivery: 'Crisp confident' }],
      },
    ],
    plan: {
      characters: [{ characterId: 'character-1', name: 'Hiker', appearance: 'Athletic woman, dark ponytail', wardrobe: 'Olive jacket' }],
      props: [{ propId: 'bottle-1', description: 'Matte black insulated bottle with copper cap' }],
      locations: [{ locationId: 'loc-1', description: 'Misty alpine overlook at dawn' }],
    },
    templateId: 'productAd',
    topic: 'SummitPeak Bottle',
    agentBrief: brief,
  });

  for (const section of [
    '[SHOT & CINEMATOGRAPHY]',
    '[SUBJECT & PRODUCT FIDELITY]',
    '[ACTION & PERFORMANCE BEATS]',
    '[ENVIRONMENT & ATMOSPHERE]',
    '[CONTINUITY ANCHORS]',
    '[NEGATIVE CONSTRAINTS]',
  ]) {
    assert.equal(omniPrompt.includes(section), true, `Missing section ${section}`);
  }
  assert.match(omniPrompt, /Matte black insulated bottle with copper cap/);
  assert.match(omniPrompt, /Bottle resting on wet basalt rock/);
});

test('gatherAgentProductKnowledge passes multimodal image parts and export headers', async () => {
  const calls = [];
  const fakeClient = {
    models: {
      generateContent: async (req) => {
        calls.push(req);
        return {
          text: JSON.stringify({
            productSummary: 'Glass amber dropper serum bottle with white minimalist label.',
            brandIdentity: 'GlowLab Botanical skincare, calm editorial tone.',
            storyFramework: 'Quick-Hit Commercial (5–15s)',
            continuityRules: 'Warm bathroom morning sunlight, identical amber dropper bottle.',
          }),
          usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 45, totalTokenCount: 165 },
        };
      },
    },
  };

  const result = await gatherAgentProductKnowledge({
    client: fakeClient,
    input: 'Create an ad for this GlowLab serum',
    resolvedRefParts: [{ ref: { kind: 'product' }, part: { inlineData: { mimeType: 'image/png', data: 'AAAA' } } }],
    templateId: 'productAd',
    duration: 15,
    aspectRatio: '9:16',
    language: 'en',
    useDeployedAgentEngine: false,
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, 'gemini-4-hydrogen');
  assert.equal(CREATIVE_DIRECTOR_CANDIDATE_MODELS[0], 'gemini-4-hydrogen');
  assert.equal(CREATIVE_DIRECTOR_CANDIDATE_MODELS[1], 'gemini-4-neon');
  assert.deepEqual(calls[0].config.httpOptions.headers, AGENT_STUDIO_EXPORT_HEADERS);
  assert.equal(calls[0].contents[0].parts.length, 2);
  assert.equal(result.agentBrief.productSummary, 'Glass amber dropper serum bottle with white minimalist label.');
  assert.match(result.agentBrief.visualStyleDirection, /photoreal commercial/i);
  assert.equal(result.agentBrief.attachedImageCount, 1);
  assert.equal(result.knowledgeUsage.totalTokens, 165);
});

test('UGC router exposes /pipeline-c/agent-health verifying Showrunner & Creative Director readiness', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/ugc', createUgcRouter({
    requireAuth: async () => ({ id: '11111111-1111-4111-8111-111111111111' }),
    upload: { single: () => (_req, _res, next) => next() },
    broadcastProgress: () => {},
    broadcastComplete: () => {},
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    const res = await fetch(`${origin}/api/ugc/pipeline-c/agent-health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.agentModeReady, true);
    assert.equal(body.liveCloudAgentSync, true);
    assert.equal(body.deployedAgentEngine, VERTEX_AGENT_ENGINE_RESOURCE);
    assert.equal(body.deployedAgentLocation, 'us-west1');
    assert.equal(body.rootAgent, 'ZeroLens_AI_Showrunner');
    assert.equal(body.rootModel, 'gemini-4-hydrogen');
    assert.equal(body.subAgent, 'zerolens_creative_director');
    assert.equal(body.subAgentModel, 'gemini-4-hydrogen');
    assert.equal(body.fallbackModel, 'gemini-4-neon');
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Agent token cost applies 0% margin per selected model (argon vs flash)', () => {
  const argonZeroMargin = calculateVertexShortsCost({
    model: 'gemini-4-argon',
    inputTokens: 10_000,
    outputTokens: 2_000,
    marginMultiplier: 1.0,
    minShorts: 0,
  });
  const flashZeroMargin = calculateVertexShortsCost({
    model: 'gemini-3.8-flash',
    inputTokens: 10_000,
    outputTokens: 2_000,
    marginMultiplier: 1.0,
    minShorts: 0,
  });

  assert.equal(argonZeroMargin.marginPct, 0);
  assert.equal(argonZeroMargin.totalWithMarginUsd, argonZeroMargin.wholesaleUsd);
  assert.equal(flashZeroMargin.marginPct, 0);
  assert.equal(flashZeroMargin.totalWithMarginUsd, flashZeroMargin.wholesaleUsd);
  assert.equal(argonZeroMargin.wholesaleUsd > flashZeroMargin.wholesaleUsd, true);
});

test('Vertex AI Agent Engine stream parser and live cloud query prioritize deployed agent output', async () => {
  assert.equal(parseAgentEngineLocation(VERTEX_AGENT_ENGINE_RESOURCE), 'us-west1');
  const ndjson = [
    JSON.stringify({
      author: 'ZeroLens_AI_Showrunner',
      model_version: 'gemini-4-argon',
      content: { parts: [{ text: 'Routing to Product Ad pipeline.' }] },
      usage_metadata: { prompt_token_count: 500, candidates_token_count: 20, total_token_count: 520 },
    }),
    JSON.stringify({
      author: 'product_ad_director',
      model_version: 'gemini-3.8-flash',
      content: { parts: [{ text: 'Final Omni Flash 1.2 commercial direction for coffee brand.' }] },
      usage_metadata: { prompt_token_count: 800, candidates_token_count: 180, total_token_count: 980 },
    }),
  ].join('\n');

  const parsed = parseAgentEngineStreamEvents(ndjson);
  assert.deepEqual(parsed.authors, ['ZeroLens_AI_Showrunner', 'product_ad_director']);
  assert.equal(parsed.modelUsed, 'gemini-3.8-flash');
  assert.equal(parsed.usage.inputTokens, 1300);
  assert.equal(parsed.usage.outputTokens, 200);
  assert.equal(parsed.usage.totalTokens, 1500);
  assert.match(parsed.text, /Final Omni Flash 1\.2 commercial direction/);

  const queried = await queryDeployedAgentEngine({
    message: 'Create a 15s ad',
    userId: 'test-user',
    getAccessTokenImpl: async () => 'fake-token',
    fetchImpl: async (url, init) => {
      assert.match(url, /us-west1-aiplatform\.googleapis\.com\/v1beta1\/projects\/99582442891\/locations\/us-west1\/reasoningEngines\/5044159126003777536:streamQuery\?alt=sse/);
      assert.equal(init.headers.Authorization, 'Bearer fake-token');
      return { ok: true, status: 200, text: async () => ndjson };
    },
  });
  assert.equal(queried.ok, true);
  assert.equal(queried.location, 'us-west1');

  const sysPrompt = buildAgentSystemPrompt('productAd', 'SCHEMA_RULES', {
    deployedAgentOutput: queried.text,
    deployedAgentEngine: queried.resourceName,
    routedAgents: queried.authors,
  });
  assert.match(sysPrompt, /LIVE DEPLOYED GOOGLE CLOUD AGENT ENGINE OUTPUT/);
  assert.match(sysPrompt, /ZeroLens_AI_Showrunner -> product_ad_director/);
  assert.match(sysPrompt, /Final Omni Flash 1\.2 commercial direction/);
  assert.match(sysPrompt, /SCHEMA_RULES/);
});
