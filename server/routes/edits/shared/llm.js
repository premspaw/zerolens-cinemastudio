// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// SHARED LLM PROVIDERS â€” Gemini (Vertex â†’ AI Studio) Â· Meta Muse Â· OpenAI
// Codex Â· Anthropic Claude, unified by callUnifiedDirectorLLM engine routing.
// Template-free; Wonder, Spark, Storyteller, Procedural and the AI-Decides
// router all call through here.
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GoogleAuth } from 'google-auth-library';
import { parseDataUri, extractResponseOutputText } from './llmParsers.js';
import { buildTokenUsage } from './tokenUsage.js';

export { parseDataUri, extractResponseOutputText };

let cachedVertexAuth = null;
const VERTEX_PROMPT_CACHE = new Map();
const VERTEX_FORBIDDEN_MODELS = new Map(); // modelId -> disabledUntilMs (circuit-breaks HTTP 403/429 models)
let AI_STUDIO_QUOTA_DISABLED_UNTIL = 0; // circuit-breaks AI Studio on HTTP 402 prepayment depleted
let OPENAI_QUOTA_DISABLED_UNTIL = 0; // circuit-breaks OpenAI on HTTP 429 credit_balance_exhausted

/**
 * Resolves the correct Vertex AI hostname for a location.
 * Multi-regions ('global', 'us', 'eu') MUST use 'aiplatform.googleapis.com' —
 * 'us-aiplatform.googleapis.com' and 'eu-aiplatform.googleapis.com' are invalid DNS/API hosts (HTTP 400).
 */
export function resolveVertexApiHost(location = 'global') {
  const loc = String(location || 'global').trim().toLowerCase();
  if (!loc || loc === 'global' || loc === 'us' || loc === 'eu') {
    return 'aiplatform.googleapis.com';
  }
  return `${loc}-aiplatform.googleapis.com`;
}

/**
 * Normalizes Gemini 4 thinking level. Never emits `xhigh`.
 */
function sanitizeGemini4ThinkingLevel(level, fallback = 'medium') {
  const raw = String(level || '').trim().toLowerCase();
  if (!raw) return fallback;
  if (raw === 'none' || raw === '0' || raw === 'off') return 'none';
  if (raw === 'xhigh' || raw === 'high') return 'high';
  if (raw === 'low') return 'low';
  if (raw === 'medium') return 'medium';
  return fallback;
}

/**
 * Resolves (or lazily creates) a Vertex AI Context Cache resource for large static
 * system prompts (e.g. HYDROGEN_PIPELINE_A_SYSTEM_PROMPT + SKILL.md) on gemini-4-neon.
 * Gracefully returns null if caching is disabled, prompt is small, or the endpoint rejects it.
 */
async function resolveVertexCachedContent({
  token,
  projectId,
  region,
  modelId,
  systemInstruction = '',
  functionDeclarations = null,
  ttlSeconds = 3600,
}) {
  if (!token || !systemInstruction || systemInstruction.length < 2500) return null;
  if (process.env.VERTEX_CONTEXT_CACHE === 'false') return null;
  if (!/neon/i.test(modelId)) return null;

  const hasFnDecls = Array.isArray(functionDeclarations) && functionDeclarations.length > 0;
  const cacheKey = crypto
    .createHash('sha256')
    .update(`${projectId}|${region}|${modelId}|${systemInstruction}|${hasFnDecls ? JSON.stringify(functionDeclarations) : ''}`)
    .digest('hex');

  const now = Date.now();
  const existing = VERTEX_PROMPT_CACHE.get(cacheKey);
  if (existing) {
    if (existing.disabledUntil && existing.disabledUntil > now) return null;
    if (existing.name && existing.expiresAt > now + 60_000) return existing.name;
  }

  try {
    const host = resolveVertexApiHost(region);
    const url = `https://${host}/v1beta1/projects/${projectId}/locations/${region}/cachedContents`;
    const modelResource = `projects/${projectId}/locations/${region}/publishers/google/models/${modelId}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: modelResource,
        systemInstruction: { parts: [{ text: systemInstruction }] },
        ...(hasFnDecls ? { tools: [{ functionDeclarations }] } : {}),
        ttl: `${ttlSeconds}s`,
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      VERTEX_PROMPT_CACHE.set(cacheKey, { disabledUntil: now + 10 * 60_000 });
      return null;
    }
    const data = await res.json();
    const cacheName = data?.name ? String(data.name) : null;
    if (!cacheName) {
      VERTEX_PROMPT_CACHE.set(cacheKey, { disabledUntil: now + 10 * 60_000 });
      return null;
    }
    const expiresAt = data?.expireTime ? Date.parse(data.expireTime) : now + ttlSeconds * 1000;
    VERTEX_PROMPT_CACHE.set(cacheKey, {
      name: cacheName,
      expiresAt: Number.isFinite(expiresAt) ? expiresAt : now + ttlSeconds * 1000,
    });
    return cacheName;
  } catch (_) {
    VERTEX_PROMPT_CACHE.set(cacheKey, { disabledUntil: now + 5 * 60_000 });
    return null;
  }
}

/**
 * Automatically acquires a Vertex AI OAuth2 access token using:
 * 1. deps.getVertexToken (if passed by caller)
 * 2. GOOGLE_APPLICATION_CREDENTIALS or local new-zerolens-api.json service account
 */
export async function getSharedVertexToken(deps = {}, forceRefresh = false) {
  if (typeof deps.getVertexToken === 'function') {
    try {
      const tok = await deps.getVertexToken(forceRefresh);
      return typeof tok === 'string' && tok.trim().length > 20 ? tok.trim() : null;
    } catch (_) {
      return null;
    }
  }
  if (forceRefresh) {
    cachedVertexAuth = null;
  }
  const rawJson = (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS_J || process.env.NEW_GOOGLE_APPLICATION_CREDENTIALS_JSON || '').trim();
  const keyPath = [
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    path.join(process.cwd(), 'zerolensai-sa.json'),
    path.join(process.cwd(), 'new-zerolens-api.json'),
  ].filter(Boolean).find((p) => fs.existsSync(p)) || path.join(process.cwd(), 'zerolensai-sa.json');
  try {
    if (!cachedVertexAuth) {
      if (rawJson) {
        let clean = rawJson.replace(/^['"]|['"]$/g, '').trim();
        if (!clean.startsWith('{') && clean.length > 50) {
          const decoded = Buffer.from(clean, 'base64').toString('utf8').trim();
          if (decoded.startsWith('{')) clean = decoded;
        }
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
      const tok = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token || null;
      return typeof tok === 'string' && tok.trim().length > 20 ? tok.trim() : null;
    }
  } catch (e) {
    console.warn('[SharedVertexToken] Auth error:', e?.message || e);
  }
  return null;
}

export const AVAILABLE_BRAINS = {
  gemini: {
    id: 'gemini',
    label: 'Hydrogen -> Neon (Default Dual-Brain)',
    models: ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon'],
    provider: 'google-ai-studio',
    description: 'Brain 1: Gemini 4 Hydrogen (Carbon on vision) -> Brain 2: Gemini 4 Neon 60fps TSX coder',
  },
  carbon_neon: {
    id: 'carbon_neon',
    label: 'Carbon -> Neon (Rich Story + Fast Code)',
    models: ['gemini-4-carbon', 'gemini-4-neon', 'gemini-4-hydrogen'],
    provider: 'google-ai-studio',
    description: 'Brain 1: Gemini 4 Carbon visual story director -> Brain 2: Gemini 4 Neon 60fps TSX coder',
  },
  hydrogen_carbon: {
    id: 'hydrogen_carbon',
    label: 'Hydrogen -> Carbon (Fast Plan + Rich SVG)',
    models: ['gemini-4-hydrogen', 'gemini-4-carbon', 'gemini-4-neon'],
    provider: 'google-ai-studio',
    description: 'Brain 1: Gemini 4 Hydrogen beat planner -> Brain 2: Gemini 4 Carbon high-detail SVG/TSX artist',
  },
  carbon: {
    id: 'carbon',
    label: 'Carbon -> Carbon (Max Visual Craft)',
    models: ['gemini-4-carbon', 'gemini-4-neon', 'gemini-4-hydrogen'],
    provider: 'google-ai-studio',
    description: 'Gemini 4 Carbon across both Brain 1 (director) and Brain 2 (detailed SVG/3D coder)',
  },
  neon: {
    id: 'neon',
    label: 'Neon -> Neon (Turbo Speed)',
    models: ['gemini-4-neon', 'gemini-4-carbon', 'gemini-4-hydrogen'],
    provider: 'google-ai-studio',
    description: 'Fast Gemini 4 Neon across both storyboard and 60fps TSX animation code',
  },
  hydrogen: {
    id: 'hydrogen',
    label: 'Hydrogen -> Neon (Story Primary)',
    models: ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon'],
    provider: 'google-ai-studio',
    description: 'Gemini 4 Hydrogen primary storyboard brain paired with Neon coder',
  },
  argon: {
    id: 'argon',
    label: 'Gemini 4 Hydrogen (Migrated from Argon)',
    models: ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon'],
    provider: 'google-ai-studio',
    description: 'Routes legacy Argon requests directly to Gemini 4 Hydrogen / Neon / Carbon',
  },
  codex: {
    id: 'codex',
    label: 'OpenAI GPT-6.3 Astra',
    models: ['gpt-6.3-astra'],
    provider: 'openai-codex',
    description: 'OpenAI reasoning and code generation',
  },
  claude: {
    id: 'claude',
    label: 'Anthropic Claude',
    models: ['claude-sonnet-4-6'],
    provider: 'vertex-anthropic',
    description: 'Anthropic Claude via Vertex AI',
  },
};

export function normalizeBrainKey(input = '') {
  const raw = String(input || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (raw === 'carbon_neon' || raw === 'carbon_to_neon') return 'carbon_neon';
  if (raw === 'hydrogen_carbon' || raw === 'hydrogen_to_carbon') return 'hydrogen_carbon';
  if (raw === 'carbon' || raw === 'gemini_4_carbon' || raw === 'carbon_carbon') return 'carbon';
  if (raw === 'neon' || raw === 'nexxon' || raw === 'gemini_4_neon' || raw === 'coder' || raw === 'neon_neon') return 'neon';
  if (raw === 'hydrogen' || raw === 'gemini_4_hydrogen') return 'hydrogen';
  if (raw === 'spark' || raw === 'meta' || raw === 'muse') return 'gemini';
  if (raw === 'openai' || raw === 'codex' || raw === 'gpt' || raw === 'gpt_5.4' || raw === 'ultra') return 'codex';
  if (raw === 'argon' || raw === 'gemini_4_argon') return 'gemini';
  if (raw === 'gemini' || raw === 'google' || raw === 'very_smart' || raw === 'smart' || raw === 'auto' || raw === 'hydrogen_neon') return 'gemini';
  if (raw === 'claude' || raw === 'anthropic' || raw === 'sonnet') return 'claude';
  return raw || 'gemini';
}

/**
 * Smart Gemini 4 Dual-Brain Combination Adapter:
 * Strictly uses ONLY Gemini 4 models (`gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-carbon`)
 * across both Brain 1 (`wonder`/`router`) and Brain 2 (`coder`), with zero 3.x fallbacks.
 */
export function selectSmartGeminiModels({
  role = 'wonder',
  engine = 'gemini',
  hasMultimodalMedia = false,
  modelOverride = null,
  hydrogenOnly = false,
} = {}) {
  const hydrogenModel = process.env.HYDROGEN_MODEL || process.env.PRIMARY_MODEL || 'gemini-4-hydrogen';
  const neonModel = process.env.CODER_MODEL || 'gemini-4-neon';
  const carbonModel = process.env.CARBON_MODEL || 'gemini-4-carbon';

  // STRICT GEMINI 4 ONLY POLICY: Never fall back to dated 3.x models (3.8-flash / 3.1-pro).
  if (hydrogenOnly) {
    return [...new Set([hydrogenModel, carbonModel, neonModel].filter(Boolean))];
  }

  if (modelOverride && typeof modelOverride === 'string' && modelOverride.trim()) {
    const lower = modelOverride.trim().toLowerCase();
    const cleaned =
      lower === 'gemini-4-argon' || /gemini-3/i.test(lower)
        ? hydrogenModel
        : modelOverride.trim();
    return [...new Set([cleaned, neonModel, carbonModel, hydrogenModel].filter(Boolean))];
  }

  const normalizedRole = String(role || 'wonder').trim().toLowerCase();
  const isCodegen =
    normalizedRole === 'coder' ||
    normalizedRole === 'hydrogen' ||
    normalizedRole === 'spark';
  const normalizedEng = normalizeBrainKey(engine);

  // 1. Carbon -> Neon: Carbon directs rich story/visuals (Brain 1), Neon writes crisp 60fps TSX (Brain 2)
  if (normalizedEng === 'carbon_neon') {
    return isCodegen
      ? [...new Set([neonModel, carbonModel, hydrogenModel].filter(Boolean))]
      : [...new Set([carbonModel, hydrogenModel, neonModel].filter(Boolean))];
  }

  // 2. Hydrogen -> Carbon: Hydrogen plans fast beats (Brain 1, or Carbon on vision), Carbon draws richer artistic SVG/TSX (Brain 2)
  if (normalizedEng === 'hydrogen_carbon') {
    return isCodegen
      ? [...new Set([carbonModel, neonModel, hydrogenModel].filter(Boolean))]
      : hasMultimodalMedia
        ? [...new Set([carbonModel, hydrogenModel, neonModel].filter(Boolean))]
        : [...new Set([hydrogenModel, carbonModel, neonModel].filter(Boolean))];
  }

  // 3. Carbon -> Carbon (Max Visual Craft): Carbon on BOTH Brain 1 and Brain 2
  if (normalizedEng === 'carbon') {
    return isCodegen
      ? [...new Set([carbonModel, neonModel, hydrogenModel].filter(Boolean))]
      : [...new Set([carbonModel, hydrogenModel, neonModel].filter(Boolean))];
  }

  // 4. Neon -> Neon (Turbo Speed): Neon on BOTH Brain 1 and Brain 2
  if (normalizedEng === 'neon') {
    return [...new Set([neonModel, carbonModel, hydrogenModel].filter(Boolean))];
  }

  // 5. Default (`gemini` / `hydrogen` — Hydrogen -> Neon):
  //    Brain 1 = Hydrogen (auto-switches to Carbon if reference image/video attached)
  //    Brain 2 = Neon 60fps TSX coder
  if (isCodegen) {
    return [...new Set([neonModel, carbonModel, hydrogenModel].filter(Boolean))];
  }
  if (hasMultimodalMedia) {
    return [...new Set([carbonModel, hydrogenModel, neonModel].filter(Boolean))];
  }
  return [...new Set([hydrogenModel, carbonModel, neonModel].filter(Boolean))];
}

let activePrimaryBrain = normalizeBrainKey(process.env.PRIMARY_AI_BRAIN || 'neon');

export function getActiveBrain() {
  return AVAILABLE_BRAINS[activePrimaryBrain] || AVAILABLE_BRAINS.neon;
}

export function setActiveBrain(brainKey = 'neon') {
  const key = normalizeBrainKey(brainKey);
  if (!AVAILABLE_BRAINS[key]) {
    throw new Error(`Unknown brain "${brainKey}". Supported brains: ${Object.keys(AVAILABLE_BRAINS).join(', ')} (aliases: nexxon, spark, openai, meta)`);
  }
  activePrimaryBrain = key;
  process.env.PRIMARY_AI_BRAIN = key;
  console.log(`[ZeroLens Brain Switch] Active Primary Brain set to: ${key} (${AVAILABLE_BRAINS[key].label})`);
  return getActiveBrain();
}

/**
 * Call Google Gemini via Vertex AI using Gemini 4 (`gemini-4-hydrogen`, `gemini-4-neon`,
 * legacy `gemini-4-argon`) and Gemini 3.8 (`gemini-3.8-flash`).
 * Supports Vertex AI Context/Prompt Caching on `gemini-4-neon` for static system prompts.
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
  preferredModels = [process.env.PRIMARY_MODEL || 'gemini-4-hydrogen'],
  enableGoogleSearch = false,
  enableUrlContext = false,
  enableContextCache = false,
  functionDeclarations = null,
  toolHandlers = null,
  maxToolRounds = 3,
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

  const canAttachFunctionTools =
    !enableGoogleSearch &&
    !enableUrlContext &&
    Array.isArray(functionDeclarations) &&
    functionDeclarations.length > 0;

  const buildPayload = (
    modelId = '',
    includeThinking = true,
    cachedContentName = null,
    conversationContents = [{ role: 'user', parts }],
    includeFunctionTools = true
  ) => {
    const isThinkingModel =
      includeThinking &&
      (/thinking|argon|carbon|hydrogen|neon|reasoning|3\.1-pro|3\.8|3\.7/i.test(modelId) || /pro/i.test(modelId));
    const isLevelOnlyThinking = /argon|carbon|hydrogen|neon|3\.1-pro|3\.8/i.test(modelId);
    const resolvedThinkingConfig = (() => {
      if (!includeThinking) return undefined;
      if (isLevelOnlyThinking) {
        const sanitized = sanitizeGemini4ThinkingLevel(thinkingLevel, 'none');
        if (!sanitized || sanitized === 'none') {
          return /argon|carbon|hydrogen|neon/i.test(modelId) ? undefined : { thinkingBudget: 0 };
        }
        return { thinkingLevel: sanitized.toUpperCase() };
      }
      if (typeof thinkingBudget === 'number') {
        return { thinkingBudget };
      }
      if (thinkingLevel === 'none' || thinkingLevel === 0) {
        return { thinkingBudget: 0 };
      }
      if (thinkingLevel && isThinkingModel) {
        return { thinkingLevel: sanitizeGemini4ThinkingLevel(thinkingLevel, 'medium').toUpperCase() };
      }
      return undefined;
    })();

    const inlineTools = [];
    if (!cachedContentName) {
      if (enableUrlContext) inlineTools.push({ url_context: {} });
      if (enableGoogleSearch) inlineTools.push({ google_search: {} });
      if (includeFunctionTools && canAttachFunctionTools) {
        inlineTools.push({ functionDeclarations });
      }
    }

    return {
      ...(cachedContentName
        ? { cachedContent: cachedContentName }
        : systemInstruction
          ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
          : {}),
      contents: conversationContents,
      generationConfig: {
        temperature,
        maxOutputTokens,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        ...(resolvedThinkingConfig ? { thinkingConfig: resolvedThinkingConfig } : {}),
      },
      ...(inlineTools.length > 0 ? { tools: inlineTools } : {}),
    };
  };

  let lastErr = null;

  // Normalize model list: remap legacy gemini-4-argon and dated gemini-3.x LLM models to Gemini 4 only
  // (allow Google's dedicated audio-ASR model `gemini-3.5-transcribe` when explicitly requested for speech-to-text)
  const normalizedGemini4Models = [...new Set(
    preferredModels
      .map((m) => {
        const s = String(m || '').trim();
        if (!s) return '';
        if (s.toLowerCase() === 'gemini-3.5-transcribe') return s;
        if (s.toLowerCase() === 'gemini-4-argon' || /^gemini-3/i.test(s)) return 'gemini-4-hydrogen';
        return s;
      })
      .filter(Boolean)
  )];
  const activeModelList = normalizedGemini4Models.length > 0
    ? normalizedGemini4Models
    : ['gemini-4-hydrogen', 'gemini-4-carbon', 'gemini-4-neon'];

  // `gemini-3.5-transcribe` is live on Vertex AI (`global` / `us` -> 200 OK), so run Vertex FIRST
  // and fall back to Google AI Studio; Gemini 4 LLMs run Google AI Studio Prepay FIRST with Vertex fallback.
  const preferVertexFirst = activeModelList[0]?.toLowerCase() === 'gemini-3.5-transcribe';

  const runAiStudioPass = async () => {
    const aiStudioKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_STUDIO_API_KEY || '').trim();
    if (!aiStudioKey || aiStudioKey === 'VERTEX_AI_CLIENT') return null;
    if (Date.now() < AI_STUDIO_QUOTA_DISABLED_UNTIL) return null;
    for (const modelId of activeModelList) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(aiStudioKey)}`;
        let includeThinking = true;
        let includeFunctionTools = canAttachFunctionTools;
        const conversationContents = [{ role: 'user', parts }];
        const toolCallsExecuted = [];
        const maxRounds = includeFunctionTools && toolHandlers ? Math.max(1, Number(maxToolRounds) || 3) : 0;
        const effectiveTimeout = timeoutMs || 180000;

        const sendAiStudioRequest = async () => {
          const reqInit = {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildPayload(modelId, includeThinking, null, conversationContents, includeFunctionTools)),
            signal: AbortSignal.timeout(effectiveTimeout),
          };
          if (effectiveTimeout > 300000 && typeof fetch === 'function' && fetch.toString().includes('[native code]')) {
            const { default: nodeFetch } = await import('node-fetch');
            return nodeFetch(url, reqInit);
          }
          return fetch(url, reqInit);
        };

        for (let round = 0; round <= maxRounds; round++) {
          let res = await sendAiStudioRequest();
          let rawText = await res.text();
          if (!res.ok && res.status === 400 && includeThinking && /thinking|budget|level|unknown name/i.test(rawText)) {
            includeThinking = false;
            res = await sendAiStudioRequest();
            rawText = await res.text();
          }
          if (!res.ok && res.status === 400 && includeFunctionTools && /tool|function|declaration/i.test(rawText)) {
            includeFunctionTools = false;
            res = await sendAiStudioRequest();
            rawText = await res.text();
          }
          if (!res.ok) {
            if (res.status === 402) {
              AI_STUDIO_QUOTA_DISABLED_UNTIL = Date.now() + 15 * 60_000;
              console.warn(`[PipelineA AI Studio Gemini] HTTP 402 prepayment depleted — routing to Vertex AI for 15m.`);
              return null;
            }
            throw new Error(`AI Studio Gemini (${modelId}) HTTP ${res.status}: ${rawText.slice(0, 260)}`);
          }
          const data = JSON.parse(rawText);
          const candidate = data?.candidates?.[0];
          const responseParts = candidate?.content?.parts || [];
          const functionCallParts = responseParts.filter((p) => p?.functionCall?.name);

          if (includeFunctionTools && toolHandlers && functionCallParts.length > 0 && round < maxRounds) {
            conversationContents.push({ role: 'model', parts: responseParts });
            const fnResponseParts = [];
            for (const fcPart of functionCallParts) {
              const { name, args } = fcPart.functionCall;
              toolCallsExecuted.push({ name, round });
              let resultObj = { error: `Unknown tool: ${name}` };
              try {
                const handler = toolHandlers[name];
                if (typeof handler === 'function') {
                  const out = await handler(args || {});
                  resultObj = out && typeof out === 'object' ? out : { result: out };
                }
              } catch (toolErr) {
                resultObj = { error: toolErr?.message || String(toolErr) };
              }
              fnResponseParts.push({ functionResponse: { name, response: resultObj } });
            }
            conversationContents.push({ role: 'user', parts: fnResponseParts });
            continue;
          }

          const text = responseParts
            .filter((p) => !p?.thought)
            .map((p) => p?.text || '')
            .join('')
            .trim();
          if (text) {
            return {
              text,
              modelUsed: modelId,
              provider: 'google-ai-studio',
              finishReason: candidate?.finishReason || null,
              cachedContentUsed: false,
              toolCallsExecuted,
              usageMetadata: data?.usageMetadata || null,
              groundingMetadata: candidate?.groundingMetadata || null,
              urlContextMetadata: candidate?.urlContextMetadata || null,
            };
          }
          const fallbackToolCode = functionCallParts
            .map((p) => p?.functionCall?.args?.code)
            .find((c) => typeof c === 'string' && c.trim().length > 40);
          if (fallbackToolCode) {
            return {
              text: fallbackToolCode.trim(),
              modelUsed: modelId,
              provider: 'google-ai-studio',
              finishReason: candidate?.finishReason || null,
              cachedContentUsed: false,
              toolCallsExecuted,
              usageMetadata: data?.usageMetadata || null,
              groundingMetadata: candidate?.groundingMetadata || null,
              urlContextMetadata: candidate?.urlContextMetadata || null,
            };
          }
          throw new Error(`AI Studio Gemini (${modelId}) returned empty text (finishReason: ${candidate?.finishReason || 'unknown'})`);
        }
      } catch (err) {
        lastErr = err;
        console.warn(`[PipelineA AI Studio Gemini] ${modelId} failed:`, err?.message || err);
      }
    }
    return null;
  };

  const runVertexPass = async () => {
  try {
    const token = await getSharedVertexToken(deps);
    if (token) {
      let saProjectId = '';
      try {
        const saPath = [
          process.env.GOOGLE_APPLICATION_CREDENTIALS,
          path.join(process.cwd(), 'zerolensai-sa.json'),
          path.join(process.cwd(), 'new-zerolens-api.json'),
        ].filter(Boolean).find((p) => fs.existsSync(p));
        if (saPath) saProjectId = JSON.parse(fs.readFileSync(saPath, 'utf8'))?.project_id || '';
      } catch {}
      const projectId = deps.VERTEX_PROJECT_ID || saProjectId || process.env.GOOGLE_PROJECT_ID || 'new-zerolens-api';
      const defaultRegion = deps.VERTEX_REGION || process.env.GOOGLE_VERTEX_REGION || 'us-central1';
      for (const modelId of activeModelList) {
        const forbiddenUntil = VERTEX_FORBIDDEN_MODELS.get(modelId) || 0;
        if (forbiddenUntil > Date.now() && preferredModels.length > 1) {
          continue;
        }
        try {
          // Gemini 4 Neon runs on 'eu'; Hydrogen, Carbon, Argon run on 'us' multi-region; 3.x models run on 'global'.
          const region = /neon/i.test(modelId)
            ? 'eu'
            : /hydrogen|carbon|argon/i.test(modelId)
            ? 'us'
            : /3\.8|3\.7|3\.6|3\.5|3\.1|3-pro|3-flash/i.test(modelId)
            ? 'global'
            : defaultRegion;
          const host = resolveVertexApiHost(region);
          const apiVersion = enableGoogleSearch || enableUrlContext || canAttachFunctionTools || /hydrogen|neon|carbon|3\./i.test(modelId) ? 'v1beta1' : 'v1';
          const url = `https://${host}/${apiVersion}/projects/${projectId}/locations/${region}/publishers/google/models/${modelId}:generateContent`;
          let authHeaders = { Authorization: `Bearer ${token}` };

          // Lazily resolve Vertex Context Cache for static system prompts (+ tools) on gemini-4-neon
          let cachedContentName = null;
          if (enableContextCache && /neon/i.test(modelId) && systemInstruction) {
            cachedContentName = await resolveVertexCachedContent({
              token,
              projectId,
              region,
              modelId,
              systemInstruction,
              functionDeclarations: canAttachFunctionTools ? functionDeclarations : null,
            });
          }

          let includeThinking = true;
          let includeFunctionTools = canAttachFunctionTools;
          const conversationContents = [{ role: 'user', parts }];
          const toolCallsExecuted = [];
          const maxRounds = includeFunctionTools && toolHandlers ? Math.max(1, Number(maxToolRounds) || 3) : 0;

          const effectiveTimeout = timeoutMs || 180000;
          const sendRequest = async () => {
            const reqInit = {
              method: 'POST',
              headers: {
                ...authHeaders,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(buildPayload(modelId, includeThinking, cachedContentName, conversationContents, includeFunctionTools)),
              signal: AbortSignal.timeout(effectiveTimeout),
            };
            // Node's built-in undici fetch enforces a 300s headersTimeout; use node-fetch (node:https)
            // when a long-running non-streaming Vertex call requests >300s and fetch is not test-mocked.
            if (effectiveTimeout > 300000 && typeof fetch === 'function' && fetch.toString().includes('[native code]')) {
              const { default: nodeFetch } = await import('node-fetch');
              return nodeFetch(url, reqInit);
            }
            return fetch(url, reqInit);
          };

          for (let round = 0; round <= maxRounds; round++) {
            let res = await sendRequest();
            if (res.status === 401) {
              const refreshedToken = await getSharedVertexToken(deps, true);
              if (refreshedToken) {
                authHeaders = { Authorization: `Bearer ${refreshedToken}` };
                res = await sendRequest();
              }
            }
            if (res.status === 400 || (res.status === 404 && cachedContentName)) {
              const errBody = await res.text().catch(() => '');
              if (cachedContentName && /cached|cache|not found/i.test(errBody)) {
                cachedContentName = null;
                res = await sendRequest();
              } else if (includeThinking && /thinking/i.test(errBody)) {
                includeThinking = false;
                res = await sendRequest();
              } else if (includeFunctionTools && /tool|function/i.test(errBody)) {
                includeFunctionTools = false;
                cachedContentName = null;
                res = await sendRequest();
              } else {
                throw new Error(`Vertex Gemini (${modelId}) HTTP ${res.status}: ${errBody.slice(0, 240)}`);
              }
            }
            if (!res.ok) {
              const errText = await res.text().catch(() => '');
              if (res.status === 403) {
                VERTEX_FORBIDDEN_MODELS.set(modelId, Date.now() + 30 * 60_000);
              } else if (res.status === 429 && activeModelList.length > 1) {
                VERTEX_FORBIDDEN_MODELS.set(modelId, Date.now() + 90_000);
              }
              throw new Error(`Vertex Gemini (${modelId}) HTTP ${res.status}: ${errText.slice(0, 240)}`);
            }
            const data = await res.json();
            const candidate = data?.candidates?.[0];
            const responseParts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
            const functionCallParts = responseParts.filter((p) => p && p.functionCall && p.functionCall.name);

            if (functionCallParts.length > 0 && toolHandlers && round < maxRounds) {
              conversationContents.push({ role: 'model', parts: responseParts });
              const fnResponseParts = [];
              for (const part of functionCallParts) {
                const { name, args } = part.functionCall;
                toolCallsExecuted.push(name);
                let resultObj;
                try {
                  const handler = toolHandlers[name];
                  if (typeof handler !== 'function') {
                    resultObj = { error: `Unknown tool: ${name}` };
                  } else {
                    const out = await handler(args || {});
                    resultObj = out && typeof out === 'object' ? out : { result: out };
                  }
                } catch (toolErr) {
                  resultObj = { error: toolErr?.message || String(toolErr) };
                }
                fnResponseParts.push({
                  functionResponse: {
                    name,
                    response: resultObj,
                  },
                });
              }
              conversationContents.push({ role: 'user', parts: fnResponseParts });
              continue;
            }

            const text = responseParts
              .map((p) => p?.text || '')
              .join('')
              .trim();
            if (text) {
              return {
                text,
                modelUsed: modelId,
                provider: 'vertex-gemini',
                finishReason: candidate?.finishReason || null,
                cachedContentUsed: Boolean(cachedContentName),
                toolCallsExecuted,
                usageMetadata: data?.usageMetadata || null,
                groundingMetadata: candidate?.groundingMetadata || null,
                urlContextMetadata: candidate?.urlContextMetadata || null,
              };
            }
            const fallbackToolCode = functionCallParts
              .map((p) => p?.functionCall?.args?.code)
              .find((c) => typeof c === 'string' && c.trim().length > 40);
            if (fallbackToolCode) {
              return {
                text: fallbackToolCode.trim(),
                modelUsed: modelId,
                provider: 'vertex-gemini',
                finishReason: candidate?.finishReason || null,
                cachedContentUsed: Boolean(cachedContentName),
                toolCallsExecuted,
                usageMetadata: data?.usageMetadata || null,
                groundingMetadata: candidate?.groundingMetadata || null,
                urlContextMetadata: candidate?.urlContextMetadata || null,
              };
            }
            throw new Error(`Vertex Gemini (${modelId}) returned empty text (finishReason: ${candidate?.finishReason || 'unknown'})`);
          }
        } catch (err) {
          lastErr = err;
          console.warn(`[PipelineA Vertex Gemini] ${modelId} failed:`, err?.message || err);
        }
      }
    }
  } catch (tokenErr) {
    lastErr = tokenErr;
  }
  return null;
  };

  const passes = preferVertexFirst ? [runVertexPass, runAiStudioPass] : [runAiStudioPass, runVertexPass];
  for (const runPass of passes) {
    const out = await runPass();
    if (out) return out;
  }

  throw lastErr || new Error('Gemini 4 request failed across all configured credentials.');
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
 * Call OpenAI GPT-6.3 Astra (`gpt-6.3-astra`) via OpenAI Responses API (`/v1/responses`).
 */
export async function callOpenAICodexModel({
  systemInstruction = '',
  userPrompt = '',
  referenceImageDataUri = null,
  jsonMode = false,
  maxOutputTokens = 16384,
  reasoningEffort = 'medium',
  preferredModels = [process.env.OPENAI_GPT_MODEL || 'gpt-6.3-astra'],
  timeoutMs = 150000,
}) {
  const apiKey = (process.env.OPENAI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('Missing OpenAI API key (OPENAI_API_KEY)');
  }
  if (Date.now() < OPENAI_QUOTA_DISABLED_UNTIL) {
    throw new Error('OpenAI credit balance exhausted (cached quota circuit-breaker).');
  }
  const baseUrl = (process.env.OPENAI_API_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');

  const userContent =
    referenceImageDataUri && String(referenceImageDataUri).startsWith('data:image/')
      ? [
          { type: 'input_text', text: userPrompt },
          { type: 'input_image', image_url: referenceImageDataUri },
        ]
      : [{ type: 'input_text', text: userPrompt }];

  const input = [];
  if (systemInstruction) {
    input.push({ role: 'developer', content: [{ type: 'input_text', text: systemInstruction }] });
  }
  input.push({ role: 'user', content: userContent });

  let lastErr = null;
  for (const modelId of preferredModels) {
    try {
      const body = {
        model: modelId,
        service_tier: 'default',
        input,
        max_output_tokens: Math.max(1024, Number(maxOutputTokens) || 8192),
        text: {
          format: { type: jsonMode ? 'json_object' : 'text' },
          verbosity: 'medium',
        },
        reasoning: {
          effort: reasoningEffort || 'medium',
          mode: 'standard',
          summary: 'auto',
        },
        tools: [],
        store: true,
      };

      const res = await fetch(`${baseUrl}/responses`, {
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
        if (res.status === 429 && /credit_balance_exhausted|insufficient_quota/i.test(rawText)) {
          OPENAI_QUOTA_DISABLED_UNTIL = Date.now() + 5 * 60_000;
        }
        throw new Error(`OpenAI (${modelId}) HTTP ${res.status}: ${rawText.slice(0, 260)}`);
      }
      const data = JSON.parse(rawText);
      const outputTextFromItems = Array.isArray(data?.output)
        ? data.output
            .filter((item) => item?.type === 'message' && Array.isArray(item.content))
            .flatMap((item) => item.content)
            .filter((c) => c?.type === 'output_text' && typeof c.text === 'string')
            .map((c) => c.text)
            .join('')
        : '';
      const text = String(data?.output_text || outputTextFromItems || extractResponseOutputText(data) || '').trim();
      if (text) {
        const usage = buildTokenUsage({
          systemInstruction,
          userPrompt,
          outputText: text,
          usage: data?.usage || null,
        });
        return { text, modelUsed: modelId, provider: 'openai', usage };
      }
    } catch (err) {
      lastErr = err;
      console.warn(`[PipelineA OpenAI] ${modelId} failed:`, err?.message || err);
    }
  }

  throw lastErr || new Error('OpenAI GPT-6.3 Astra failed.');
}

/**
 * Call Anthropic Claude Sonnet 5 via Google Cloud Vertex AI (rawPredict) or Direct ANTHROPIC_API_KEY,
 * with automatic fallback to OpenAI Codex / Gemini 4 Argon.
 */
export async function callClaudeModel({
  strictEngine = false,
  deps = {},
  systemInstruction = '',
  userPrompt = '',
  referenceImageDataUri = null,
  jsonMode = false,
  maxOutputTokens = 16384,
  timeoutMs = 150000,
}) {
  let claudeError;
  const claudeModel = process.env.ANTHROPIC_VERTEX_MODEL || "claude-sonnet-5";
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
      const modelId = claudeModel;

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
            claudeError = new Error("Claude HTTP 429");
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
    for (const modelId of strictEngine ? [claudeModel] : claudeModels) {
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

        if (!res.ok) claudeError = new Error('Claude HTTP ' + res.status);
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
        claudeError = err;
        console.warn(`[PipelineA Claude] ${modelId} failed:`, err?.message || err);
      }
    }
  }

  if (strictEngine) throw claudeError || new Error("Claude unavailable");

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
 * Unified director/code-generation LLM caller.
 * - Director / Storyboard / Router roles (`wonder`, `router`, `argon`) default to
 *   `PRIMARY_MODEL || 'gemini-4-hydrogen'` (with `ARGON_MODEL` as legacy fallback).
 * - Animation / Motion Coding roles (`coder`, `hydrogen`, `spark`) default to
 *   `CODER_MODEL || 'gemini-4-neon'` with `medium` thinking (escalate to `high`
 *   only on retries; never `xhigh`) and Vertex AI context caching enabled.
 */
export async function callUnifiedDirectorLLM({
  strictEngine = false,
  deps = {},
  role = 'wonder', // 'wonder' | 'router' | 'argon' | 'coder' | 'hydrogen' | legacy 'spark'
  engine = 'spark', // 'gemini' | 'hydrogen' | 'neon' | 'spark' | 'codex' | 'claude' | 'argon'
  modelOverride = null,
  allowEngineOverride = false,
  systemInstruction = '',
  userPrompt = '',
  referenceImageDataUri = null,
  inlineMedia = [],
  jsonSchema = null,
  jsonMode = false,
  reasoningEffort = undefined,
  maxOutputTokens = 16384,
  temperature = 0.7,
  preferGemini = false,
  hydrogenOnly = false,
  enableGoogleSearch = false,
  enableUrlContext = false,
  enableContextCache = undefined,
  functionDeclarations = null,
  toolHandlers = null,
  maxToolRounds = 3,
  timeoutMs = 150000,
}) {
  const allMedia = [
    ...(referenceImageDataUri ? [referenceImageDataUri] : []),
    ...(inlineMedia || []),
  ];

  const primaryModel = process.env.PRIMARY_MODEL || 'gemini-4-hydrogen';
  const flashFallbackModel = 'gemini-3.8-flash';
  const coderModel = process.env.CODER_MODEL || 'gemini-4-neon';
  const hydrogenModel = process.env.HYDROGEN_MODEL || 'gemini-4-hydrogen';

  const normalizedRole = String(role || 'wonder').trim().toLowerCase();
  const isPipelineACodegen =
    normalizedRole === 'coder' ||
    normalizedRole === 'hydrogen' ||
    normalizedRole === 'spark';

  const currentBrainKey = getActiveBrain().id;
  const normalizedEngine = normalizeBrainKey(engine);
  const effectiveEngine =
    normalizedEngine && AVAILABLE_BRAINS[normalizedEngine]
      ? normalizedEngine
      : currentBrainKey;

  const hasMultimodalMedia = allMedia.length > 0;
  const geminiModels = selectSmartGeminiModels({
    role: normalizedRole,
    engine: effectiveEngine,
    hasMultimodalMedia,
    modelOverride,
    hydrogenOnly,
  });

  // Default to `medium` thinking for codegen; honor explicit `reasoningEffort` (`low`/`medium`) on storyboard director too!
  const resolvedCodegenThinking = sanitizeGemini4ThinkingLevel(reasoningEffort, 'medium');
  const resolvedDirectorThinking = sanitizeGemini4ThinkingLevel(reasoningEffort, normalizedRole === 'wonder' ? 'low' : 'none');
  const activeThinkingLevel = isPipelineACodegen ? resolvedCodegenThinking : resolvedDirectorThinking;
  const shouldUseContextCache =
    typeof enableContextCache === 'boolean'
      ? enableContextCache
      : (isPipelineACodegen || effectiveEngine === 'neon');

  const tryGemini = async () =>
    callGeminiModel({
      deps,
      systemInstruction,
      userPrompt,
      inlineMedia: allMedia,
      jsonMode,
      temperature,
      maxOutputTokens,
      thinkingLevel: activeThinkingLevel,
      thinkingBudget: activeThinkingLevel === 'none' ? 0 : undefined,
      preferredModels: strictEngine ? [modelOverride || geminiModels[0]] : geminiModels,
      enableGoogleSearch,
      enableUrlContext,
      enableContextCache: shouldUseContextCache,
      functionDeclarations,
      toolHandlers,
      maxToolRounds,
      timeoutMs,
    });

  const tryCodex = async () =>
    callOpenAICodexModel({
      systemInstruction,
      userPrompt,
      referenceImageDataUri,
      jsonMode,
      reasoningEffort,
      maxOutputTokens,
      timeoutMs,
    });

  const tryClaude = async () =>
    callClaudeModel({
      strictEngine,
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
        usage: result.usageMetadata || null,
      });
    }
    return result;
  };

  // Build the provider plan for this request.
  const enginePriorityMap = {
    gemini: [tryGemini],
    carbon_neon: [tryGemini],
    hydrogen_carbon: [tryGemini],
    hydrogen: [tryGemini],
    neon: [tryGemini],
    carbon: [tryGemini],
    argon: [tryGemini],
    muse: [tryGemini],
    spark: [tryGemini],
    codex: [tryCodex, tryGemini],
    claude: [tryClaude, tryGemini],
  };

  // Pipeline A Stage 2 defaults to Gemini (CODER_MODEL = gemini-4-neon),
  // while optionally respecting an explicit engine override from the UI if provided.
  const useExplicitUiOverride =
    Boolean(allowEngineOverride) &&
    (effectiveEngine === 'codex' || effectiveEngine === 'claude');
  const plan = isPipelineACodegen
    ? (useExplicitUiOverride ? enginePriorityMap[effectiveEngine] : [tryGemini])
    : (enginePriorityMap[effectiveEngine] || [tryGemini]);
  let lastBrainErr = null;

  for (const fn of strictEngine ? plan.slice(0, 1) : plan) {
    try {
      return done(await fn());
    } catch (err) {
      lastBrainErr = err;
      console.warn(`[UnifiedLLM ${role}][Brain: ${effectiveEngine}] Execution failed: ${err?.message || err}`);
    }
  }

  throw lastBrainErr || new Error(`[UnifiedLLM ${role}] ${isPipelineACodegen ? 'Neon Coder' : 'Hydrogen Brain'} execution failed.`);
}
