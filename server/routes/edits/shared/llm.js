// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// SHARED LLM PROVIDERS â€” Gemini (Vertex â†’ AI Studio) Â· Meta Muse Â· OpenAI
// Codex Â· Anthropic Claude, unified by callUnifiedDirectorLLM engine routing.
// Template-free; Wonder, Spark, Storyteller, Procedural and the AI-Decides
// router all call through here.
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
import fs from 'fs';
import path from 'path';
import { GoogleAuth } from 'google-auth-library';
import { parseDataUri, extractResponseOutputText } from './llmParsers.js';
import { buildTokenUsage } from './tokenUsage.js';

export { parseDataUri, extractResponseOutputText };

let cachedVertexAuth = null;

/**
 * Automatically acquires a Vertex AI OAuth2 access token using:
 * 1. deps.getVertexToken (if passed by caller)
 * 2. GOOGLE_APPLICATION_CREDENTIALS or local new-zerolens-api.json service account
 */
export async function getSharedVertexToken(deps = {}) {
  if (typeof deps.getVertexToken === 'function') {
    try {
      const tok = await deps.getVertexToken();
      return tok || null;
    } catch (_) {
      return null;
    }
  }
  const rawJson = (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS_J || process.env.NEW_GOOGLE_APPLICATION_CREDENTIALS_JSON || '').trim();
  const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(process.cwd(), 'new-zerolens-api.json');
  try {
    if (!cachedVertexAuth) {
      if (rawJson) {
        let clean = rawJson.replace(/^['"]|['"]$/g, '');
        const credentials = JSON.parse(clean);
        if (credentials.private_key) credentials.private_key = credentials.private_key.replace(/\\n/g, '\n');
        cachedVertexAuth = new GoogleAuth({
          credentials,
          scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        });
      } else if (fs.existsSync(keyPath)) {
        cachedVertexAuth = new GoogleAuth({
          keyFile: keyPath,
          scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        });
      }
    }
    if (cachedVertexAuth) {
      const client = await cachedVertexAuth.getClient();
      const tokenRes = await client.getAccessToken();
      return tokenRes.token || tokenRes;
    }
  } catch (e) {
    console.warn('[SharedVertexToken] Auth error:', e?.message || e);
  }
  return null;
}

export const AVAILABLE_BRAINS = {
  argon: {
    id: 'argon',
    label: 'Gemini 4 Argon (Primary Brain)',
    models: ['gemini-4-argon'],
    provider: 'vertex-gemini',
    description: 'Vertex AI Gemini 4 Argon with 1M tokens, live search/maps grounding, and zero-waste token allocation',
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini 4 Argon',
    models: ['gemini-4-argon'],
    provider: 'vertex-gemini',
    description: 'Google Gemini 4 Argon primary video & code generation engine',
  },
  codex: {
    id: 'codex',
    label: 'OpenAI Codex (GPT-5.4)',
    models: ['gpt-5.4-mini', 'gpt-5.4', 'gpt-4o', 'gpt-4o-mini'],
    provider: 'openai-codex',
    description: 'OpenAI high-tier reasoning and code generation',
  },
  claude: {
    id: 'claude',
    label: 'Anthropic Claude Sonnet 5 (Vertex AI)',
    models: ['claude-sonnet-5', 'claude-3-7-sonnet'],
    provider: 'vertex-anthropic',
    description: 'Anthropic Claude Sonnet 5 on Google Cloud Vertex AI with 200K context & hybrid reasoning',
  },
};

export function normalizeBrainKey(input = '') {
  const raw = String(input || '').trim().toLowerCase();
  // Per user instruction: do not use meta model. Map spark/meta/muse to Argon 4 (gemini-4-argon).
  if (raw === 'spark' || raw === 'meta' || raw === 'muse') return 'argon';
  if (raw === 'openai' || raw === 'codex' || raw === 'gpt' || raw === 'gpt-5.4' || raw === 'ultra') return 'codex';
  if (raw === 'argon' || raw === 'gemini-4-argon' || raw === 'very_smart') return 'argon';
  if (raw === 'gemini' || raw === 'google') return 'argon';
  if (raw === 'claude' || raw === 'anthropic' || raw === 'sonnet' || raw === 'claude-sonnet-5') return 'claude';
  return raw || 'argon';
}

let activePrimaryBrain = normalizeBrainKey(process.env.PRIMARY_AI_BRAIN || 'argon');

export function getActiveBrain() {
  return AVAILABLE_BRAINS[activePrimaryBrain] || AVAILABLE_BRAINS.argon;
}

export function setActiveBrain(brainKey = 'argon') {
  const key = normalizeBrainKey(brainKey);
  if (!AVAILABLE_BRAINS[key]) {
    throw new Error(`Unknown brain "${brainKey}". Supported brains: ${Object.keys(AVAILABLE_BRAINS).join(', ')} (aliases: spark, openai, meta)`);
  }
  activePrimaryBrain = key;
  process.env.PRIMARY_AI_BRAIN = key;
  console.log(`[ZeroLens Brain Switch] Active Primary Brain set to: ${key} (${AVAILABLE_BRAINS[key].label})`);
  return getActiveBrain();
}

/**
 * Call Google Gemini (via Vertex AI FIRST with service-account credentials, then Google AI Studio API Key)
 * using Gemini 4 (`gemini-4-argon`), Gemini 3.8 (`gemini-3.8-flash`), and Gemini 3.1 Pro (`gemini-3.1-pro-preview`).
 * Never uses legacy Gemini 2.5 models.
 */
export async function callGeminiModel({
  deps = {},
  systemInstruction = '',
  userPrompt = '',
  inlineMedia = [], // Array of { mimeType, data (base64) } or dataUri strings
  jsonMode = false,
  temperature = 0.7,
  maxOutputTokens = 16384,
  thinkingLevel = 'low',
  thinkingBudget = undefined,
  preferredModels = [process.env.ARGON_MODEL || 'gemini-4-argon'],
  enableGoogleSearch = false,
  enableUrlContext = false,
  timeoutMs = 150000,
}) {
  let dependencyGoogleKey = '';
  if (!process.env.GOOGLE_CLOUD_API_KEY && !process.env.GOOGLE_API_KEY && !process.env.GEMINI_API_KEY) {
    try {
      dependencyGoogleKey =
        (typeof deps.resolveGoogleApiKey === 'function' ? await deps.resolveGoogleApiKey() : '') || '';
    } catch (_) {}
  }
  const resolvedGoogleKey =
    process.env.GOOGLE_CLOUD_API_KEY ||
    dependencyGoogleKey ||
    process.env.GOOGLE_API_KEY ||
    process.env.GEMINI_API_KEY ||
    '';
  // The server resolver uses this sentinel to signal that requests must use
  // Vertex ADC. It is not a Google API key and must never be sent as one.
  const googleKey = resolvedGoogleKey === 'VERTEX_AI_CLIENT' ? '' : resolvedGoogleKey;

  const parts = [];
  for (const media of inlineMedia || []) {
    if (!media) continue;
    const parsed = typeof media === 'string' ? parseDataUri(media) : media;
    if (parsed?.data && parsed?.mimeType) {
      parts.push({
        inlineData: {
          mimeType: parsed.mimeType,
          data: parsed.data,
        },
      });
    }
  }
  parts.push({ text: userPrompt });

  const buildPayload = (modelId = '', includeThinking = true) => {
    const isThinkingModel = includeThinking && /thinking|argon|carbon|hydrogen|reasoning/i.test(modelId) && !/flash/i.test(modelId);
    const isLevelOnlyThinking = /argon|carbon|hydrogen/i.test(modelId);
    const resolvedThinkingConfig = (() => {
      if (!includeThinking) return undefined;
      // Gemini 4 models reject thinkingBudget (HTTP 400); they use thinkingLevel.
      if (isLevelOnlyThinking) {
        if (!thinkingLevel || thinkingLevel === 'none' || thinkingLevel === 0) {
          return undefined;
        }
        return { thinkingLevel: String(thinkingLevel).toUpperCase() };
      }
      if (typeof thinkingBudget === 'number') {
        return { thinkingBudget };
      }
      if (
        thinkingLevel === 'none' ||
        thinkingLevel === 0 ||
        (/flash/i.test(modelId) && (!thinkingLevel || thinkingLevel === 'low'))
      ) {
        return { thinkingBudget: 0 };
      }
      if (thinkingLevel && isThinkingModel) {
        return { thinkingLevel };
      }
      return undefined;
    })();

    return {
      ...(systemInstruction
        ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
        : {}),
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature,
        maxOutputTokens,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        ...(resolvedThinkingConfig ? { thinkingConfig: resolvedThinkingConfig } : {}),
      },
      ...(enableGoogleSearch || enableUrlContext
        ? {
            tools: [
              ...(enableUrlContext ? [{ url_context: {} }] : []),
              ...(enableGoogleSearch ? [{ google_search: {} }] : []),
            ],
          }
        : {}),
    };
  };

  let lastErr = null;

  // 1. Try Vertex AI FIRST (uses new-zerolens-api service account with live Gemini 4 Argon & Gemini 2.5/3.8 Flash)
  try {
    const token = await getSharedVertexToken(deps);
    if (token) {
      const projectId = deps.VERTEX_PROJECT_ID || process.env.GOOGLE_PROJECT_ID || 'new-zerolens-api';
      const defaultRegion = deps.VERTEX_REGION || process.env.GOOGLE_VERTEX_REGION || 'us-central1';
      for (const modelId of preferredModels) {
        try {
          // Gemini 4 Hydrogen, Carbon, and Argon are published under global.
          const region = /hydrogen|carbon|argon/i.test(modelId) ? 'global' : defaultRegion;
          const host = region === 'global' ? 'aiplatform.googleapis.com' : `${region}-aiplatform.googleapis.com`;
          const apiVersion = enableGoogleSearch || enableUrlContext || /hydrogen/i.test(modelId) ? 'v1beta1' : 'v1';
          const url = `https://${host}/${apiVersion}/projects/${projectId}/locations/${region}/publishers/google/models/${modelId}:generateContent`;
          const authHeaders = { Authorization: `Bearer ${token}` };
          const request = (headers) => fetch(url, {
            method: 'POST',
            headers: {
              ...headers,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(buildPayload(modelId, true)),
            signal: AbortSignal.timeout(timeoutMs || 180000),
          });
          const activeAuthHeaders = authHeaders;
          let res = await request(activeAuthHeaders);
          if (res.status === 400) {
            const err400 = await res.text().catch(() => '');
            if (/thinking/i.test(err400)) {
              res = await fetch(url, {
                method: 'POST',
                headers: {
                  ...activeAuthHeaders,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(buildPayload(modelId, false)),
                signal: AbortSignal.timeout(timeoutMs || 180000),
              });
            } else {
              throw new Error(`Vertex Gemini (${modelId}) HTTP 400: ${err400.slice(0, 240)}`);
            }
          }
          if (!res.ok) {
            const errText = await res.text().catch(() => '');
            throw new Error(`Vertex Gemini (${modelId}) HTTP ${res.status}: ${errText.slice(0, 240)}`);
          }
          const data = await res.json();
          const candidate = data?.candidates?.[0];
          const text = (candidate?.content?.parts || [])
            .map((p) => p?.text || '')
            .join('')
            .trim();
          if (text) {
            return {
              text,
              modelUsed: modelId,
              provider: 'vertex-gemini',
              groundingMetadata: candidate?.groundingMetadata || null,
              urlContextMetadata: candidate?.urlContextMetadata || null,
            };
          }
          throw new Error(`Vertex Gemini (${modelId}) returned empty text (finishReason: ${candidate?.finishReason || 'unknown'})`);
        } catch (err) {
          lastErr = err;
          console.warn(`[PipelineA Vertex Gemini] ${modelId} failed:`, err?.message || err);
        }
      }
    }
  } catch (tokenErr) {
    lastErr = tokenErr;
  }

  // Vertex AI only: no Google AI Studio / API-key fallback (project policy).

  throw lastErr || new Error('Gemini 4 / 3.8 request failed across all configured credentials.');
}

/**
 * Call Meta Muse API (/v1/responses SSE or /v1/chat/completions) with structured JSON schema or code output.
 */
export async function callMetaMuseModel({
  model = 'muse-wonder-1.0',
  systemInstruction = '',
  userPrompt = '',
  referenceImageDataUri = null,
  jsonSchema = null,
  reasoningEffort = 'high',
  maxOutputTokens = 16384,
  temperature = 0.7,
  timeoutMs = 150000,
}) {
  const apiKey = (
    process.env.MODEL_API_KEY ||
    process.env.META_API_KEY ||
    process.env.LLAMA_API_KEY ||
    ''
  ).trim();
  if (!apiKey) {
    throw new Error('Missing Meta API key (MODEL_API_KEY / META_API_KEY)');
  }
  const baseUrl = (process.env.META_API_BASE_URL || 'https://api.meta.ai/v1').replace(/\/+$/, '');

  const userContent = [{ type: 'input_text', text: userPrompt }];
  if (referenceImageDataUri && String(referenceImageDataUri).startsWith('data:image/')) {
    userContent.push({
      type: 'input_image',
      image_url: referenceImageDataUri,
    });
  }

  const responsesBody = {
    model,
    input: [
      ...(systemInstruction
        ? [{ role: 'developer', content: [{ type: 'input_text', text: systemInstruction }] }]
        : []),
      { role: 'user', content: userContent },
    ],
    ...(jsonSchema ? { text: { format: jsonSchema } } : {}),
    reasoning: { effort: reasoningEffort },
    max_output_tokens: maxOutputTokens,
    temperature,
    top_p: 0.9,
    stream: true,
    store: true,
  };

  try {
    const res = await fetch(`${baseUrl}/responses`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(responsesBody),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const rawText = await res.text();
    if (res.ok) {
      const parsedText = extractResponseOutputText(rawText);
      if (parsedText && parsedText.trim()) {
        return { text: parsedText.trim(), modelUsed: model, provider: 'meta-responses' };
      }
    } else {
      console.warn(`[Meta /v1/responses ${model}] HTTP ${res.status}: ${rawText.slice(0, 220)}`);
    }
  } catch (err) {
    console.warn(`[Meta /v1/responses ${model}] error:`, err?.message || err);
  }

  // Fallback to /v1/chat/completions
  const chatMessages = [];
  if (systemInstruction) {
    chatMessages.push({ role: 'system', content: systemInstruction });
  }
  if (referenceImageDataUri && String(referenceImageDataUri).startsWith('data:image/')) {
    chatMessages.push({
      role: 'user',
      content: [
        { type: 'text', text: userPrompt },
        { type: 'image_url', image_url: { url: referenceImageDataUri } },
      ],
    });
  } else {
    chatMessages.push({ role: 'user', content: userPrompt });
  }

  const chatRes = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: chatMessages,
      max_completion_tokens: maxOutputTokens,
      reasoning_effort: reasoningEffort === 'xhigh' ? 'high' : reasoningEffort,
      temperature,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const chatRaw = await chatRes.text();
  if (!chatRes.ok) {
    throw new Error(`Meta ${model} HTTP ${chatRes.status}: ${chatRaw.slice(0, 240)}`);
  }
  const parsed = extractResponseOutputText(chatRaw);
  if (!parsed || !parsed.trim()) {
    throw new Error(`Meta ${model} returned empty content`);
  }
  return { text: parsed.trim(), modelUsed: model, provider: 'meta-chat' };
}

/**
 * Call OpenAI Codex / GPT-5.4 (`gpt-5.4` -> `gpt-5` -> `o3`) via OPENAI_API_KEY.
 */
export async function callOpenAICodexModel({
  systemInstruction = '',
  userPrompt = '',
  referenceImageDataUri = null,
  jsonMode = false,
  maxOutputTokens = 16384,
  preferredModels = ['gpt-5.4-mini', 'gpt-5.4', 'gpt-5', 'o3'],
  timeoutMs = 150000,
}) {
  const apiKey = (process.env.OPENAI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('Missing OpenAI API key (OPENAI_API_KEY)');
  }
  const baseUrl = (process.env.OPENAI_API_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');

  const messages = [];
  if (systemInstruction) {
    messages.push({ role: 'system', content: systemInstruction });
  }
  if (referenceImageDataUri && String(referenceImageDataUri).startsWith('data:image/')) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: userPrompt },
        { type: 'image_url', image_url: { url: referenceImageDataUri } },
      ],
    });
  } else {
    messages.push({ role: 'user', content: userPrompt });
  }

  let lastErr = null;
  for (const modelId of preferredModels) {
    try {
      const body = {
        model: modelId,
        messages,
        max_completion_tokens: maxOutputTokens,
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      };

      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });

      const rawText = await res.text();
      if (!res.ok) {
        throw new Error(`OpenAI Codex (${modelId}) HTTP ${res.status}: ${rawText.slice(0, 240)}`);
      }
      const data = JSON.parse(rawText);
      const content = data?.choices?.[0]?.message?.content;
      const text = typeof content === 'string' ? content.trim() : '';
      if (text) {
        return { text, modelUsed: `codex-${modelId}`, provider: 'openai-codex' };
      }
    } catch (err) {
      lastErr = err;
      console.warn(`[PipelineA OpenAI Codex] ${modelId} failed:`, err?.message || err);
    }
  }

  throw lastErr || new Error('OpenAI Codex models (gpt-5.4 / gpt-5 / o3) failed.');
}

/**
 * Call Anthropic Claude Sonnet 5 via Google Cloud Vertex AI (rawPredict) or Direct ANTHROPIC_API_KEY,
 * with automatic fallback to OpenAI Codex / Gemini 4 Argon.
 */
export async function callClaudeModel({
  deps = {},
  systemInstruction = '',
  userPrompt = '',
  referenceImageDataUri = null,
  jsonMode = false,
  maxOutputTokens = 16384,
  timeoutMs = 150000,
}) {
  const userContent = [];
  if (referenceImageDataUri && String(referenceImageDataUri).startsWith('data:image/')) {
    const parsed = parseDataUri(referenceImageDataUri);
    if (parsed?.data && parsed?.mimeType) {
      userContent.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: parsed.mimeType,
          data: parsed.data,
        },
      });
    }
  }
  userContent.push({ type: 'text', text: userPrompt });

  // 1. Google Cloud Vertex AI Anthropic (Claude Sonnet 5 via rawPredict endpoint)
  try {
    const vertexToken = await getSharedVertexToken(deps);
    if (vertexToken) {
      const projectId = deps.VERTEX_PROJECT_ID || process.env.GOOGLE_PROJECT_ID || 'new-zerolens-api';
      const primaryRegion = process.env.ANTHROPIC_VERTEX_REGION || 'global';
      const regions = [primaryRegion, ...(primaryRegion === 'global' ? ['us-east5'] : ['global'])];
      const modelId = process.env.ANTHROPIC_VERTEX_MODEL || 'claude-sonnet-5';

      for (const region of regions) {
        const host = region === 'global' ? 'aiplatform.googleapis.com' : `${region}-aiplatform.googleapis.com`;
        try {
          const url = `https://${host}/v1/projects/${projectId}/locations/${region}/publishers/anthropic/models/${modelId}:rawPredict`;
          const res = await fetch(url, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${vertexToken}`,
              'Content-Type': 'application/json; charset=utf-8',
            },
            body: JSON.stringify({
              anthropic_version: 'vertex-2023-10-16',
              messages: [{ role: 'user', content: userContent }],
              max_tokens: Math.min(maxOutputTokens, 8192),
              ...(systemInstruction ? { system: systemInstruction } : {}),
            }),
            signal: AbortSignal.timeout(timeoutMs),
          });

          if (res.ok) {
            const data = await res.json();
            const text = (data?.content || [])
              .filter((b) => b?.type === 'text')
              .map((b) => b?.text || '')
              .join('')
              .trim();
            if (text) {
              return {
                text,
                modelUsed: `${modelId} (${region})`,
                provider: 'vertex-anthropic',
                usage: data?.usage || null,
              };
            }
          } else if (res.status === 429) {
            console.warn(`[Vertex Claude ${modelId} in ${region}] Quota limit reached (HTTP 429).`);
            break; // Don't churn all regions if quota is 0 in project
          }
        } catch (_) {}
      }
    }
  } catch (vertexClaudeErr) {
    console.warn('[Vertex Claude] Error authenticating with Vertex:', vertexClaudeErr?.message || vertexClaudeErr);
  }

  // 2. Direct Anthropic API Key (if configured in environment)
  const claudeKey = (
    process.env.ANTHROPIC_API_KEY ||
    process.env.CLAUDE_API_KEY ||
    ''
  ).trim();

  if (claudeKey) {
    const claudeModels = [
      'claude-3-7-sonnet-20250219',
      'claude-3-7-sonnet-latest',
      'claude-3-5-sonnet-latest',
      'claude-3-5-sonnet-20241022',
      'claude-3-5-haiku-latest',
    ];
    for (const modelId of claudeModels) {
      try {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': claudeKey,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: modelId,
            max_tokens: Math.min(maxOutputTokens, 8192),
            ...(systemInstruction ? { system: systemInstruction } : {}),
            messages: [{ role: 'user', content: userContent }],
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (res.ok) {
          const data = await res.json();
          const text = (data?.content || [])
            .filter((b) => b?.type === 'text')
            .map((b) => b?.text || '')
            .join('')
            .trim();
          if (text) {
            return { text, modelUsed: modelId, provider: 'anthropic-claude', usage: data?.usage || null };
          }
        }
      } catch (err) {
        console.warn(`[PipelineA Claude] ${modelId} failed:`, err?.message || err);
      }
    }
  }

  // 3. Automatic bridge fallback via OpenAI Codex GPT-5.4 or Gemini 4 Argon
  try {
    const codexFallback = await callOpenAICodexModel({
      systemInstruction,
      userPrompt,
      referenceImageDataUri,
      jsonMode,
      maxOutputTokens,
      timeoutMs,
    });
    return {
      text: codexFallback.text,
      modelUsed: `claude-bridge (${codexFallback.modelUsed})`,
      provider: 'claude-bridge-codex',
    };
  } catch {
    const gemFallback = await callGeminiModel({
      deps,
      systemInstruction,
      userPrompt,
      inlineMedia: referenceImageDataUri ? [referenceImageDataUri] : [],
      jsonMode,
      maxOutputTokens,
      thinkingLevel: 'low',
      timeoutMs,
    });
    return {
      text: gemFallback.text,
      modelUsed: `claude-bridge (${gemFallback.modelUsed})`,
      provider: 'claude-bridge-gemini',
    };
  }
}

/**
 * Unified director/code-generation LLM caller. Aragon remains the Pipeline A
 * storyboard director; Pipeline A's legacy "spark" code-generation role is
 * implemented by Gemini 4 Hydrogen.
 */
export async function callUnifiedDirectorLLM({
  deps = {},
  role = 'wonder', // 'wonder' | 'hydrogen' | legacy 'spark' | 'router'
  engine = 'spark', // 'spark' | 'gemini' | 'codex' | 'claude'
  systemInstruction = '',
  userPrompt = '',
  referenceImageDataUri = null,
  inlineMedia = [],
  jsonSchema = null,
  jsonMode = false,
  reasoningEffort = 'high',
  maxOutputTokens = 16384,
  temperature = 0.7,
  preferGemini = false,
  hydrogenOnly = false,
  enableGoogleSearch = false,
  enableUrlContext = false,
  timeoutMs = 150000,
}) {
  const allMedia = [
    ...(referenceImageDataUri ? [referenceImageDataUri] : []),
    ...(inlineMedia || []),
  ];

  const metaModel =
    role === 'spark'
      ? process.env.META_SPARK_MODEL || 'muse-spark-1.3'
      : process.env.META_WONDER_MODEL || 'muse-wonder-1.0';

  const argonModel = process.env.ARGON_MODEL || process.env.PRIMARY_MODEL || 'gemini-4-argon';
  const hydrogenModel = process.env.HYDROGEN_MODEL || 'gemini-4-hydrogen';
  const isPipelineACodegen = role === 'hydrogen' || role === 'spark';
  const geminiModels = isPipelineACodegen
    ? (hydrogenOnly
        ? [hydrogenModel]
        : [...new Set([hydrogenModel, argonModel].filter(Boolean))])
    : [argonModel];

  const resolvedCodegenThinking =
    reasoningEffort === 'low' || reasoningEffort === 'medium' || reasoningEffort === 'high'
      ? reasoningEffort
      : 'medium';

  const tryGemini = async () =>
    callGeminiModel({
      deps,
      systemInstruction,
      userPrompt,
      inlineMedia: allMedia,
      jsonMode,
      temperature,
      maxOutputTokens,
      thinkingLevel: isPipelineACodegen ? resolvedCodegenThinking : 'none',
      thinkingBudget: isPipelineACodegen ? undefined : 0,
      preferredModels: geminiModels,
      enableGoogleSearch,
      enableUrlContext,
      timeoutMs,
    });

  const tryCodex = async () =>
    callOpenAICodexModel({
      systemInstruction,
      userPrompt,
      referenceImageDataUri,
      jsonMode,
      maxOutputTokens,
      timeoutMs,
    });

  const tryClaude = async () =>
    callClaudeModel({
      deps,
      systemInstruction,
      userPrompt,
      referenceImageDataUri,
      jsonMode,
      maxOutputTokens,
      timeoutMs,
    });

  // Attach token usage (real when the provider sent it, estimated otherwise)
  const done = (result) => {
    if (result && !result.usage) {
      result.usage = buildTokenUsage({
        systemInstruction,
        userPrompt,
        outputText: result.text || '',
        usage: null,
      });
    }
    return result;
  };

  // Brain-based engine selection; Pipeline A codegen retains its explicit Hydrogen model.
  // Meta model is disabled per user directive. Fail-fast on model errors with no random fallbacks.
  const currentBrainKey = getActiveBrain().id;
  const normalizedEngine = normalizeBrainKey(engine);
  const effectiveEngine =
    normalizedEngine && AVAILABLE_BRAINS[normalizedEngine]
      ? normalizedEngine
      : currentBrainKey;

  // Build the provider plan for this request.
  const enginePriorityMap = {
    argon: [tryGemini],
    gemini: [tryGemini],
    muse: [tryGemini],
    spark: [tryGemini],
    codex: [tryCodex],
    claude: [tryClaude],
  };

  // Pipeline A Stage 2 is intentionally pinned to Hydrogen. The UI's selected
  // brain controls other workflows but must not switch this coding stage back
  // to Aragon, Codex, or Claude.
  const plan = isPipelineACodegen ? [tryGemini] : enginePriorityMap[effectiveEngine] || enginePriorityMap.argon;
  let lastBrainErr = null;

  for (const fn of plan) {
    try {
      return done(await fn());
    } catch (err) {
      lastBrainErr = err;
      console.warn(`[UnifiedLLM ${role}][Brain: ${effectiveEngine}] Execution failed: ${err?.message || err}`);
    }
  }

  throw lastBrainErr || new Error(`[UnifiedLLM ${role}] ${isPipelineACodegen ? 'Hydrogen' : 'Argon 4'} execution failed.`);
}
