import test from 'node:test';
import assert from 'node:assert/strict';
import { callGeminiModel, callUnifiedDirectorLLM } from '../routes/edits/shared/llm.js';

test('Pipeline A codegen routes the explicit Hydrogen role to Hydrogen with supported thinking config', async () => {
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
      systemInstruction: 'Hydrogen instructions',
      userPrompt: 'Write a reel',
      deps: { getVertexToken: async () => 'vertex-token', VERTEX_PROJECT_ID: 'test-project' },
    });

    assert.equal(result.modelUsed, 'gemini-4-hydrogen');
    assert.match(captured.url, /locations\/global\/publishers\/google\/models\/gemini-4-hydrogen:generateContent$/);
    assert.equal(captured.body.generationConfig.thinkingConfig.thinkingLevel, 'HIGH');
    assert.equal(captured.options.headers.Authorization, 'Bearer vertex-token');
    assert.equal(captured.options.headers['x-goog-api-key'], undefined);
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

test('Pipeline A Hydrogen codegen falls back to Argon 4 when Hydrogen returns HTTP 429', async () => {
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
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'export default function GeneratedReel() { return null; }' }] } }],
        }),
      };
    };

    const result = await callUnifiedDirectorLLM({
      role: 'hydrogen',
      engine: 'very_smart',
      systemInstruction: 'Hydrogen instructions',
      userPrompt: 'Write a reel',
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
