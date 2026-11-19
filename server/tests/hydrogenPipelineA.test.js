import test from 'node:test';
import assert from 'node:assert/strict';
import { callGeminiModel, callUnifiedDirectorLLM } from '../routes/edits/shared/llm.js';
import { sparkVisualDensityError } from '../routes/edits/spark/sparkCodeContract.js';
import {
  PIPELINE_A_NEON_FUNCTION_DECLARATIONS,
  createPipelineAToolHandlers,
} from '../routes/edits/spark/neonTools.js';

test('Pipeline A codegen routes coder/hydrogen roles to CODER_MODEL (gemini-4-neon) with MEDIUM thinking by default and never XHIGH', async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  try {
    globalThis.fetch = async (url, options) => {
      captured = { url: String(url), options, body: JSON.parse(options.body) };
      return {
        ok: true,
        status: 200,
        json: async () => ({ candidates: [{ content: { parts: [{ text: 'export default function GeneratedReel() { return null; }' }] } }] }),
      };
    };

    const result = await callUnifiedDirectorLLM({
      role: 'hydrogen',
      engine: 'claude',
      systemInstruction: 'Coder instructions',
      userPrompt: 'Write a reel',
      deps: { getVertexToken: async () => 'vertex-token', VERTEX_PROJECT_ID: 'test-project' },
    });

    assert.equal(result.modelUsed, 'gemini-4-neon');
    assert.match(captured.url, /locations\/global\/publishers\/google\/models\/gemini-4-neon:generateContent$/);
    assert.equal(captured.body.generationConfig.thinkingConfig.thinkingLevel, 'MEDIUM');
    assert.equal(captured.options.headers.Authorization, 'Bearer vertex-token');
    assert.equal(captured.options.headers['x-goog-api-key'], undefined);

    // Clamps xhigh to HIGH (never emits XHIGH)
    await callUnifiedDirectorLLM({
      role: 'coder',
      reasoningEffort: 'xhigh',
      systemInstruction: 'Coder instructions',
      userPrompt: 'Retry reel',
      deps: { getVertexToken: async () => 'vertex-token', VERTEX_PROJECT_ID: 'test-project' },
    });
    assert.equal(captured.body.generationConfig.thinkingConfig.thinkingLevel, 'HIGH');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Director roles (wonder/router/argon) default to PRIMARY_MODEL (gemini-4-hydrogen) with Argon legacy fallback', async () => {
  const originalFetch = globalThis.fetch;
  const calledUrls = [];
  try {
    globalThis.fetch = async (url) => {
      calledUrls.push(String(url));
      if (String(url).includes('gemini-4-hydrogen')) {
        return {
          ok: false,
          status: 429,
          text: async () => JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED' } }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ candidates: [{ content: { parts: [{ text: '{"title":"Story","beats":[]}' }] } }] }),
      };
    };

    const result = await callUnifiedDirectorLLM({
      role: 'wonder',
      engine: 'gemini',
      systemInstruction: 'Director instructions',
      userPrompt: 'Write a fable storyboard',
      deps: { getVertexToken: async () => 'vertex-token', VERTEX_PROJECT_ID: 'test-project' },
    });

    assert.equal(calledUrls.length, 2);
    assert.match(calledUrls[0], /gemini-4-hydrogen:generateContent$/);
    assert.match(calledUrls[1], /gemini-4-argon:generateContent$/);
    assert.equal(result.modelUsed, 'gemini-4-argon');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Vertex API-key sentinel is not mistaken for an API key when ADC is unavailable', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => {
      throw new Error('fetch must not run without a Vertex token');
    };
    await assert.rejects(
      callGeminiModel({
        preferredModels: ['gemini-4-hydrogen'],
        deps: {
          resolveGoogleApiKey: async () => 'VERTEX_AI_CLIENT',
          getVertexToken: async () => null,
        },
      }),
      /request failed|credentials/i,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Pipeline A Neon codegen falls back to Hydrogen when Neon returns HTTP 429', async () => {
  const originalFetch = globalThis.fetch;
  const calledUrls = [];
  try {
    globalThis.fetch = async (url) => {
      calledUrls.push(String(url));
      if (String(url).includes('gemini-4-neon')) {
        return {
          ok: false,
          status: 429,
          text: async () => JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED' } }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'export default function GeneratedReel() { return null; }' }] } }],
        }),
      };
    };

    const result = await callUnifiedDirectorLLM({
      role: 'coder',
      engine: 'very_smart',
      systemInstruction: 'Coder instructions',
      userPrompt: 'Write a reel',
      deps: { getVertexToken: async () => 'vertex-token', VERTEX_PROJECT_ID: 'test-project' },
    });

    assert.equal(calledUrls.length, 2);
    assert.match(calledUrls[0], /gemini-4-neon:generateContent$/);
    assert.match(calledUrls[1], /gemini-4-hydrogen:generateContent$/);
    assert.equal(result.modelUsed, 'gemini-4-hydrogen');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Vertex AI Context Caching caches static system prompts on gemini-4-neon and respects explicit Hydrogen UI override', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const bigPrompt = 'STATIC_SYSTEM_PROMPT_BLOCK '.repeat(140);
  try {
    globalThis.fetch = async (url, options) => {
      const body = JSON.parse(options.body);
      calls.push({ url: String(url), body });
      if (String(url).endsWith('/cachedContents')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ name: 'projects/test-project/locations/global/cachedContents/cache-123' }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ candidates: [{ content: { parts: [{ text: 'export default function GeneratedReel() { return null; }' }] } }] }),
      };
    };

    const cachedRes = await callUnifiedDirectorLLM({
      role: 'coder',
      engine: 'neon',
      systemInstruction: bigPrompt,
      userPrompt: 'Compile storyboard',
      deps: { getVertexToken: async () => 'vertex-token', VERTEX_PROJECT_ID: 'test-project' },
    });
    assert.equal(cachedRes.modelUsed, 'gemini-4-neon');
    assert.equal(cachedRes.cachedContentUsed, true);
    assert.equal(calls.length, 2);
    assert.match(calls[0].url, /\/v1beta1\/projects\/test-project\/locations\/global\/cachedContents$/);
    assert.equal(calls[1].body.cachedContent, 'projects/test-project/locations/global/cachedContents/cache-123');
    assert.equal(calls[1].body.systemInstruction, undefined);

    // Explicit UI engine override to Hydrogen
    const overrideRes = await callUnifiedDirectorLLM({
      role: 'coder',
      engine: 'hydrogen',
      allowEngineOverride: true,
      systemInstruction: 'Short prompt',
      userPrompt: 'Compile storyboard',
      deps: { getVertexToken: async () => 'vertex-token', VERTEX_PROJECT_ID: 'test-project' },
    });
    assert.equal(overrideRes.modelUsed, 'gemini-4-hydrogen');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('sparkVisualDensityError flags sparse single-layer SVG and passes dense 5-layer fable scene', () => {
  const sparse = `import React from 'react'; export default function GeneratedReel({ currentTime = 0 }) { return <svg><rect width="100" height="100" /></svg>; }`;
  assert.ok(sparkVisualDensityError(sparse, { beats: [{ id: 1 }, { id: 2 }] }, 'fable_cutout_story'));

  const dense = `import React from 'react';
export default function GeneratedReel({ currentTime = 0 }) {
  const activeIdx = currentTime >= 3 ? 1 : 0;
  return (
    <svg viewBox="0 0 1080 1920">
      <defs><linearGradient id="sky" /><radialGradient id="halo" /></defs>
      <g id="sky-layer"><rect width="1080" height="1920" /><circle cx="540" cy="300" r="120" /></g>
      <g id="far-backdrop"><path d="M0 900 L1080 900" /><path d="M0 980 L1080 980" /></g>
      <g id="midground-set"><rect x="40" y="900" width="200" height="400" /><ellipse cx="300" cy="880" rx="80" ry="60" /><polygon points="0,0 10,10 20,0" /></g>
      <g id="cast-layer" stroke="#EAE8E0">
        {activeIdx === 0 ? <><path d="M1 1" /><path d="M2 2" /><circle cx="1" cy="1" r="5" /><rect width="5" height="5" /></> : <><path d="M3 3" /><ellipse cx="2" cy="2" rx="4" ry="4" /></>}
      </g>
      <g id="foreground-layer"><path d="M0 1800 L1080 1800" /><line x1="0" y1="0" x2="10" y2="10" /></g>
    </svg>
  );
}`;
  assert.equal(sparkVisualDensityError(dense, { beats: [{ id: 1 }, { id: 2 }] }, 'fable_cutout_story'), null);
});

test('Neon Coder multi-turn function calling executes local validate_reel_tsx and returns verified TSX', async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  let turn = 0;
  try {
    globalThis.fetch = async (url, options) => {
      const body = JSON.parse(options.body);
      requests.push({ url: String(url), body });
      turn += 1;
      if (turn === 1) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [{
              content: {
                role: 'model',
                parts: [{
                  functionCall: {
                    name: 'validate_reel_tsx',
                    args: {
                      code: 'import React from "react"; export default function GeneratedReel({ currentTime = 0 }) { return <svg><rect width="10" height="10" /></svg>; }',
                      format: 'fable_cutout_story',
                    },
                  },
                }],
              },
            }],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              role: 'model',
              parts: [{ text: 'import React from "react"; export default function GeneratedReel({ currentTime = 0 }) { return <svg viewBox="0 0 1080 1920" />; }' }],
            },
          }],
        }),
      };
    };

    const handlers = createPipelineAToolHandlers({
      storyboard: { format: 'fable_cutout_story', beats: [{ id: 1, start: 0, end: 5 }, { id: 2, start: 5, end: 10 }] },
      format: 'fable_cutout_story',
      duration: 10,
    });

    const result = await callUnifiedDirectorLLM({
      role: 'coder',
      engine: 'neon',
      systemInstruction: 'Short prompt',
      userPrompt: 'Build fable reel',
      functionDeclarations: PIPELINE_A_NEON_FUNCTION_DECLARATIONS,
      toolHandlers: handlers,
      maxToolRounds: 3,
      deps: { getVertexToken: async () => 'vertex-token', VERTEX_PROJECT_ID: 'test-project' },
    });

    assert.equal(requests.length, 2);
    assert.ok(Array.isArray(requests[0].body.tools));
    assert.equal(requests[0].body.tools[0].functionDeclarations.length, 3);
    // Turn 2 sends back the functionResponse with densityError from local gate
    const fnRespPart = requests[1].body.contents[2].parts[0].functionResponse;
    assert.equal(fnRespPart.name, 'validate_reel_tsx');
    assert.equal(fnRespPart.response.passed, false);
    assert.match(fnRespPart.response.densityError, /Sparse|SVG/i);
    assert.deepEqual(result.toolCallsExecuted, ['validate_reel_tsx']);
    assert.match(result.text, /export default function GeneratedReel/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('wonderStoryboard preserves ElevenLabs sfxCues without soundId and preserves explicit [] silence', async () => {
  const { validateWonderStoryboard } = await import('../routes/edits/spark/wonderStoryboard.js');
  const sb = validateWonderStoryboard(
    {
      title: 'Fable SFX Test',
      duration: 12,
      beats: [
        {
          id: 1,
          start: 0,
          end: 4,
          headline: 'DAWN',
          script: 'A lantern glows in the fog.',
          visualDesc: 'Quiet village pier at dawn with wooden lantern.',
          sfxCues: [
            {
              offsetSec: 0.1,
              query: 'Soft wooden lantern creak in quiet fog, close foley, no music, no voices',
              category: 'foley',
              durationSec: 1.1,
              reason: 'Lantern swings into frame',
            },
            {
              offsetSec: 3.8,
              query: 'Smooth silky air whoosh scene transition swish, dry studio, no music, no voices',
              category: 'design',
              durationSec: 0.45,
              reason: 'Transition into Beat 2',
            },
          ],
        },
        {
          id: 2,
          start: 4,
          end: 8,
          headline: 'STILLNESS',
          script: 'Nothing moves.',
          visualDesc: 'Still dark water.',
          sfxCues: [],
        },
        {
          id: 3,
          start: 8,
          end: 12,
          headline: 'RETURN',
          script: 'The bell rings across the harbor.',
          visualDesc: 'Harbor brass bell rings at sunrise.',
          sfxCues: [
            {
              offsetSec: 0.2,
              query: 'Distant warm brass harbor bell tolling softly, no music, no voices',
              category: 'hard',
              durationSec: 1.6,
              reason: 'Harbor bell strikes',
            },
          ],
        },
      ],
    },
    { prompt: 'Lantern fable', durationNum: 12, formatUsed: 'fable_cutout_story' }
  );

  assert.equal(sb.beats[0].sfxCues.length, 2);
  assert.match(sb.beats[0].sfxCues[0].query, /lantern creak/i);
  assert.equal(sb.beats[0].sfxCues[0].durationSec, 1.1);
  assert.equal(sb.beats[0].sfxCues[1].offsetSec, 3.8);
  assert.equal(sb.beats[0].sfxCues[1].durationSec, 0.45);
  assert.deepEqual(sb.beats[1].sfxCues, []);
  assert.equal(sb.beats[2].sfxCues.length, 1);
  assert.match(sb.beats[2].sfxCues[0].query, /brass harbor bell/i);
  assert.equal(sb.beats[2].sfxCues[0].durationSec, 1.6);
});

test('buildElevenLabsCuePlan generates valid cues for Pipeline A animation and Pipeline B talkingHead', async () => {
  const { buildElevenLabsCuePlan } = await import('../services/elevenLabsSfxService.js');

  const animPlan = buildElevenLabsCuePlan({
    duration: 15,
    format: 'fable_cutout_story',
    topic: 'A storm at sea',
    voiceEnabled: false,
    beats: [
      {
        start: 0,
        end: 5,
        headline: 'STORM',
        visualDesc: 'Ocean waves crashing against a wooden boat',
        sfxCues: [{ offsetSec: 0.1, query: 'Ocean wave crashing against wooden boat, no music, no voices', category: 'foley', durationSec: 1.4 }],
      },
      {
        start: 5,
        end: 10,
        headline: 'QUIET',
        visualDesc: 'Still cabin interior',
        sfxCues: [],
      },
      {
        start: 10,
        end: 15,
        headline: 'DAWN',
        visualDesc: 'Golden sunrise over calm water',
        sfxCues: [{ offsetSec: 0.2, query: 'Gentle morning sea breeze swell, no music, no voices', category: 'design', durationSec: 1.2 }],
      },
    ],
  });
  assert.equal(animPlan.mode, 'animation');
  assert.ok(animPlan.cues.length >= 2);
  assert.ok(animPlan.cues.some((c) => /wooden boat/i.test(c.prompt)));

  const thPlan = buildElevenLabsCuePlan({
    duration: 24,
    format: 'talkingHead',
    mode: 'talkingHead',
    topic: 'Creator tips',
    voiceEnabled: true,
    beats: [
      { start: 0, end: 6, headline: 'Hook', sfxCues: [{ offsetSec: 0.05, query: 'Clean subtle tactile UI pop click, no music, no voices', category: 'pop', durationSec: 0.7 }] },
      { start: 6, end: 12, headline: 'Plain speak', sfxCues: [] },
      { start: 12, end: 18, headline: 'Cutaway', sfxCues: [{ offsetSec: 0.0, query: 'Smooth silky airy UI whoosh transition swish, no music, no voices', category: 'whoosh', durationSec: 0.75 }] },
      { start: 18, end: 24, headline: 'Payoff', sfxCues: [{ offsetSec: 0.05, query: 'Clean subtle tactile UI pop click, no music, no voices', category: 'pop', durationSec: 0.7 }] },
    ],
  });
  assert.equal(thPlan.mode, 'talkingHead');
  assert.equal(thPlan.cues.length, 3);
  assert.ok(thPlan.cues.every((c) => c.gainDb >= -14));
});
