// server/prism-agent/brainAdapter.js — Multi-provider LLM Brain Adapter for PRISM Agent
// Supports Gemini (Vertex AI or API Key), OpenAI, OpenRouter, Groq, DeepSeek, or any OpenAI-compatible baseURL.

import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';
import { getArgonGenAIClient, resolveArgonModelLocation } from '../pipeline-b/brain/argonDirector.js';

const PROVIDER_DEFAULTS = Object.freeze({
  gemini: { model: 'gemini-4-argon', envKey: 'GEMINI_API_KEY' },
  openai: { model: 'gpt-4o-mini', baseURL: 'https://api.openai.com/v1', envKey: 'OPENAI_API_KEY' },
  openrouter: { model: 'anthropic/claude-3.5-sonnet', baseURL: 'https://openrouter.ai/api/v1', envKey: 'OPENROUTER_API_KEY' },
  groq: { model: 'llama-3.3-70b-versatile', baseURL: 'https://api.groq.com/openai/v1', envKey: 'GROQ_API_KEY' },
  deepseek: { model: 'deepseek-chat', baseURL: 'https://api.deepseek.com/v1', envKey: 'DEEPSEEK_API_KEY' },
});

export function parseStrictJson(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  return JSON.parse(cleaned);
}

/**
 * Resolves ordered list of brain configs to try (primary -> fallback).
 * Supports custom overrides via opts or PRISM_* env vars.
 */
export function resolveBrainChain(opts = {}) {
  const primaryProvider = String(opts.provider || process.env.PRISM_PROVIDER || 'gemini').toLowerCase();
  const primary = {
    provider: primaryProvider,
    model: opts.model || process.env.PRISM_MODEL || PROVIDER_DEFAULTS[primaryProvider]?.model || 'gemini-2.5-flash',
    apiKey: opts.apiKey || process.env.PRISM_API_KEY || undefined,
    baseURL: opts.baseURL || process.env.PRISM_BASE_URL || PROVIDER_DEFAULTS[primaryProvider]?.baseURL,
  };

  const chain = [primary];
  const fbProvider = String(opts.fallbackProvider || process.env.PRISM_FALLBACK_PROVIDER || (primaryProvider === 'gemini' ? 'openai' : 'gemini')).toLowerCase();
  if (fbProvider && fbProvider !== primaryProvider) {
    chain.push({
      provider: fbProvider,
      model: opts.fallbackModel || process.env.PRISM_FALLBACK_MODEL || PROVIDER_DEFAULTS[fbProvider]?.model,
      apiKey: opts.fallbackApiKey || process.env.PRISM_FALLBACK_API_KEY || undefined,
      baseURL: opts.fallbackBaseURL || process.env.PRISM_FALLBACK_BASE_URL || PROVIDER_DEFAULTS[fbProvider]?.baseURL,
    });
  }
  return chain;
}

async function invokeGemini({ apiKey, model, systemPrompt, userPrompt, parts = [], responseSchema, temperature = 0.25, jsonMode = true }) {
  const directKey = apiKey || process.env.GEMINI_API_KEY;
  let client = null;
  let via = 'vertex';
  if (apiKey) {
    client = new GoogleGenAI({ apiKey });
    via = 'apiKey';
  } else {
    const vertexRes = await getArgonGenAIClient({ timeoutMs: 120000 });
    client = vertexRes.client;
    if (!client && directKey) {
      client = new GoogleGenAI({ apiKey: directKey });
      via = 'apiKey';
    }
    if (!client) throw vertexRes.error || new Error('Gemini client unavailable (neither Vertex AI nor GEMINI_API_KEY configured)');
  }

  const modelsToTry = via === 'apiKey'
    ? [...new Set([model === 'gemini-4-argon' ? 'gemini-2.5-flash' : model, 'gemini-2.5-flash'])]
    : [...new Set([model || 'gemini-4-argon', 'gemini-3.8-flash', 'gemini-2.5-flash'])];

  const contents = [...parts, { text: `${systemPrompt}\n\n${userPrompt}` }];
  const config = {
    temperature,
    ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    ...(responseSchema ? { responseSchema } : {}),
  };

  let lastErr = null;
  for (const m of modelsToTry) {
    try {
      let activeClient = client;
      if (via === 'vertex') {
        const modelClientRes = await getArgonGenAIClient({
          model: m,
          vertexLocation: resolveArgonModelLocation(m),
          timeoutMs: 120000,
        });
        if (modelClientRes.client) activeClient = modelClientRes.client;
      }
      const response = await activeClient.models.generateContent({ model: m, contents, config });
      const text = String(response?.text || '');
      return {
        text,
        json: jsonMode ? parseStrictJson(text) : null,
        provider: `gemini-${via}`,
        model: m,
        usage: response?.usageMetadata || null,
      };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Gemini invocation failed');
}

function resolveOpenAiCompatibleKey(cfg) {
  if (cfg.apiKey) return cfg.apiKey;
  if (cfg.provider === 'openrouter') return process.env.OPENROUTER_API_KEY;
  if (cfg.provider === 'groq') return process.env.GROQ_API_KEY;
  if (cfg.provider === 'deepseek') return process.env.DEEPSEEK_API_KEY;
  return process.env.OPENAI_API_KEY;
}

async function invokeOpenAICompatible(cfg, { systemPrompt, userPrompt, parts = [], temperature = 0.25, jsonMode = true }) {
  const apiKey = resolveOpenAiCompatibleKey(cfg);
  if (!apiKey) throw new Error(`Missing API key for provider "${cfg.provider}"`);
  const client = new OpenAI({ apiKey, ...(cfg.baseURL ? { baseURL: cfg.baseURL } : {}) });

  const userContent = [{ type: 'text', text: userPrompt }];
  for (const p of parts) {
    if (p?.inlineData?.mimeType?.startsWith('image/') && p.inlineData.data) {
      userContent.push({
        type: 'image_url',
        image_url: { url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}` },
      });
    }
  }

  const completion = await client.chat.completions.create({
    model: cfg.model,
    temperature,
    ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent.length === 1 ? userPrompt : userContent },
    ],
  });

  const text = String(completion?.choices?.[0]?.message?.content || '');
  return {
    text,
    json: jsonMode ? parseStrictJson(text) : null,
    provider: cfg.provider,
    model: cfg.model,
    usage: completion?.usage || null,
  };
}

/**
 * Calls the configured PRISM Brain with automatic multi-provider fallback.
 * Supports injecting a mock `transport` function for deterministic offline tests.
 */
export async function callPrismBrain(params) {
  if (typeof params.transport === 'function') {
    return params.transport(params);
  }
  const chain = resolveBrainChain(params.brainConfig);
  const errors = [];

  for (const cfg of chain) {
    try {
      if (cfg.provider === 'gemini') {
        return await invokeGemini({ ...params, apiKey: cfg.apiKey, model: cfg.model });
      }
      return await invokeOpenAICompatible(cfg, params);
    } catch (err) {
      errors.push(`${cfg.provider}(${cfg.model}): ${err.message}`);
    }
  }
  throw new Error(`All PRISM brain providers failed: ${errors.join(' | ')}`);
}
