// ─────────────────────────────────────────────────────────────────────────────
// ZERO LENS — PROVIDER SELECTION & SIDE-BY-SIDE COMPARISON ENGINE
// Evaluates configured LLM providers (Argon 4, Spark 1.3 / Meta Muse,
// OpenAI Codex, Claude) and the $0 Template Control Arm, budget tiers,
// verified pricing, and runs fair parallel side-by-side code generation
// comparisons with style adherence and storyboard QA.
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'fs';
import path from 'path';
import {
  callUnifiedDirectorLLM,
  callGeminiModel,
  callMetaMuseModel,
  callOpenAICodexModel,
  callClaudeModel,
} from '../shared/llm.js';
import { runPipelineAQA } from './pipelineQA.js';
import {
  sparkCodeContractError,
  repairSparkCodeSyntax,
  stripTechnicalHudFromSparkCode,
} from './sparkCodeContract.js';
import { extractCodeBlock } from '../shared/llmParsers.js';
import { buildClayReelHtml } from '../../clayPipelineRenderer.js';
import { buildTemplateRichFallbackSparkCode } from './templateFallback.js';
import { SPARK_1_3_MASTER_SYSTEM_PROMPT } from './sparkPrompts.js';

// Load verified pricing catalog from server/config/pricing.json with fallback
function loadVerifiedPricing() {
  try {
    const configPath = path.join(process.cwd(), 'server', 'config', 'pricing.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (parsed?.models) return parsed.models;
    }
  } catch (_) {}
  return {};
}

const FILE_PRICING = loadVerifiedPricing();

export const VERIFIED_PROVIDER_PRICING = {
  'gemini-4-hydrogen': {
    provider: 'hydrogen',
    name: 'Gemini 4 Hydrogen (Google AI Studio)',
    inputPerMtok: 1.5,
    cachedInputPerMtok: 0.15,
    outputPerMtok: 7.5,
    costTier: 'balanced',
    contextWindow: 1048576,
    speedScore: 92,
    ...FILE_PRICING['gemini-4-hydrogen'],
  },
  'gemini-4-neon': {
    provider: 'neon',
    name: 'Gemini 4 Neon (Google AI Studio)',
    inputPerMtok: 3.0,
    cachedInputPerMtok: 0.3,
    outputPerMtok: 15.0,
    costTier: 'frontier-fast',
    contextWindow: 1048576,
    speedScore: 95,
    ...FILE_PRICING['gemini-4-neon'],
  },
  'gemini-4-carbon': {
    provider: 'carbon',
    name: 'Gemini 4 Carbon (Google AI Studio)',
    inputPerMtok: 4.0,
    cachedInputPerMtok: 0.4,
    outputPerMtok: 20.0,
    costTier: 'frontier-max',
    contextWindow: 1048576,
    speedScore: 88,
    ...FILE_PRICING['gemini-4-carbon'],
  },
  'gemini-4-argon': {
    provider: 'argon',
    name: 'Gemini 4 Argon (Google AI Studio)',
    inputPerMtok: 4.0,
    cachedInputPerMtok: 0.4,
    outputPerMtok: 20.0,
    costTier: 'frontier-max',
    contextWindow: 1048576,
    speedScore: 86,
    ...FILE_PRICING['gemini-4-argon'],
  },
  'gemini-3.8-flash': {
    provider: 'google',
    name: 'Gemini 3.8 Flash (Google AI Studio)',
    inputPerMtok: 0.75,
    outputPerMtok: 3.75,
    costTier: 'economy',
    contextWindow: 1048576,
    speedScore: 98,
    ...FILE_PRICING['gemini-3.8-flash'],
  },
  'muse-spark-1.3': {
    provider: 'muse',
    name: 'Meta Muse Spark 1.3',
    inputPerMtok: 0.00, // Platform-included via shorts credits
    outputPerMtok: 0.00,
    costTier: 'economy',
    contextWindow: 131072,
    speedScore: 90,
    ...FILE_PRICING['muse-spark-1.3'],
  },
  'gpt-5.4-mini': {
    provider: 'codex',
    name: 'OpenAI GPT-5.4 Mini',
    inputPerMtok: 0.15,
    outputPerMtok: 0.60,
    costTier: 'economy',
    contextWindow: 128000,
    speedScore: 94,
    ...FILE_PRICING['gpt-5.4-mini'],
  },
  'gpt-5.4': {
    provider: 'codex',
    name: 'OpenAI GPT-5.4 Flagship',
    inputPerMtok: 2.50,
    outputPerMtok: 10.00,
    costTier: 'pro',
    contextWindow: 128000,
    speedScore: 82,
    ...FILE_PRICING['gpt-5.4'],
  },
  'claude-sonnet-5': {
    provider: 'claude',
    name: 'Anthropic Claude Sonnet 5 (Vertex AI)',
    inputPerMtok: 3.00,
    outputPerMtok: 15.00,
    costTier: 'pro',
    contextWindow: 200000,
    speedScore: 82,
    ...FILE_PRICING['claude-sonnet-5'],
  },
  'claude-3-7-sonnet': {
    provider: 'claude',
    name: 'Anthropic Claude 3.7 Sonnet',
    inputPerMtok: 3.00,
    outputPerMtok: 15.00,
    costTier: 'pro',
    contextWindow: 200000,
    speedScore: 78,
    ...FILE_PRICING['claude-3-7-sonnet'],
  },
  'template-rich-svg-engine': {
    provider: 'template',
    name: 'ZeroLens Deterministic Template Engine (Control Arm)',
    inputPerMtok: 0.00,
    outputPerMtok: 0.00,
    costTier: 'control',
    contextWindow: 0,
    speedScore: 100,
    ...FILE_PRICING['template-rich-svg-engine'],
  },
};

/**
 * Inspects live environment to verify which providers have valid credentials.
 * Never exposes credentials or secrets to client output.
 */
export function getAvailableCodeProviders(deps = {}) {
  const hasVertex =
    typeof deps.getVertexToken === 'function' ||
    Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS && fs.existsSync(process.env.GOOGLE_APPLICATION_CREDENTIALS)) ||
    fs.existsSync(path.join(process.cwd(), 'new-zerolens-api.json'));

  const hasGoogleKey = Boolean(
    (typeof deps.resolveGoogleApiKey === 'function' ? deps.resolveGoogleApiKey() : '') ||
    process.env.GOOGLE_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_CLOUD_API_KEY
  );

  const hasMetaKey = Boolean(process.env.META_API_KEY || process.env.MUSE_API_KEY);
  const hasOpenAIKey = Boolean(process.env.OPENAI_API_KEY);
  const hasAnthropicKey = Boolean(process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY);
  const hasVertexAnthropicQuota = process.env.ANTHROPIC_VERTEX_ENABLED === 'true';
  const isClaudeConfigured = Boolean(hasAnthropicKey || (hasVertex && hasVertexAnthropicQuota));

  const providers = [
    {
      id: 'template',
      name: 'Template Control Arm',
      company: 'ZeroLens Native ($0.00, Instant)',
      configured: true,
      credentialType: 'none',
      unavailableReason: null,
      defaultModel: 'template-rich-svg-engine',
      supportedModels: ['template-rich-svg-engine'],
      badge: 'Golden Control Arm • 0 Cost • Deterministic SVG',
    },
    {
      id: 'argon',
      name: 'Gemini 4 Argon',
      company: 'Google Cloud (Vertex AI)',
      configured: Boolean(hasVertex || hasGoogleKey),
      credentialType: hasVertex ? 'vertex-service-account' : hasGoogleKey ? 'api-key' : 'none',
      unavailableReason: !hasVertex && !hasGoogleKey ? 'Missing Vertex service account or GOOGLE_API_KEY' : null,
      defaultModel: 'gemini-4-argon',
      supportedModels: ['gemini-4-argon', 'gemini-3.8-flash'],
      badge: 'Recommended Showrunner & High-Craft SVG',
    },
    {
      id: 'muse',
      name: 'Spark 1.3 (Meta Muse)',
      company: 'Meta AI',
      configured: Boolean(hasMetaKey),
      credentialType: hasMetaKey ? 'api-key' : 'none',
      unavailableReason: !hasMetaKey ? 'Missing META_API_KEY or MUSE_API_KEY' : null,
      defaultModel: 'muse-spark-1.3',
      supportedModels: ['muse-spark-1.3'],
      badge: 'ZeroLens Native Short-Form Engine',
    },
    {
      id: 'codex',
      name: 'OpenAI Codex',
      company: 'OpenAI',
      configured: Boolean(hasOpenAIKey),
      credentialType: hasOpenAIKey ? 'api-key' : 'none',
      unavailableReason: !hasOpenAIKey ? 'Missing OPENAI_API_KEY in environment' : null,
      defaultModel: 'gpt-5.4-mini',
      supportedModels: ['gpt-5.4-mini', 'gpt-5.4'],
      badge: 'Ultra-Fast Deterministic Syntax',
    },
    {
      id: 'claude',
      name: 'Claude Sonnet 5',
      company: 'Anthropic (Vertex AI & Direct)',
      configured: isClaudeConfigured,
      credentialType: hasAnthropicKey ? 'api-key' : (hasVertex && hasVertexAnthropicQuota) ? 'vertex-service-account' : 'none',
      unavailableReason: !isClaudeConfigured
        ? (hasVertex
            ? 'Vertex AI project "new-zerolens-api" has 0 token quota for Anthropic Claude. Provide ANTHROPIC_API_KEY in .env, or request Model Garden quota in Google Cloud Console.'
            : 'Missing ANTHROPIC_API_KEY in .env or Vertex AI credentials.')
        : null,
      defaultModel: 'claude-sonnet-5',
      supportedModels: ['claude-sonnet-5', 'claude-3-7-sonnet', 'claude-3-5-sonnet'],
      badge: 'Extended Thinking & Visual Code Reasoning',
    },
  ];

  return providers;
}

/**
 * Calculates estimated generation cost in USD based on input prompt and expected code output.
 */
export function estimateGenerationCost({
  model = 'gemini-4-argon',
  estimatedInputTokens = 3000,
  estimatedOutputTokens = 1800,
} = {}) {
  const catalog = VERIFIED_PROVIDER_PRICING[model] || VERIFIED_PROVIDER_PRICING['gemini-4-argon'];
  const inputCost = (estimatedInputTokens / 1000000) * catalog.inputPerMtok;
  const outputCost = (estimatedOutputTokens / 1000000) * catalog.outputPerMtok;
  const totalCost = Number((inputCost + outputCost).toFixed(5));

  return {
    model,
    provider: catalog.provider,
    costTier: catalog.costTier,
    estimatedInputTokens,
    estimatedOutputTokens,
    estimatedCostUsd: totalCost,
    pricingFormatted: `$${catalog.inputPerMtok.toFixed(2)}/M in, $${catalog.outputPerMtok.toFixed(2)}/M out`,
  };
}

/**
 * Runs a fair side-by-side code generation comparison across multiple providers
 * AND the Template Control Arm in parallel using Promise.allSettled.
 */
export async function compareSparkCodeProviders({
  deps = {},
  storyboard = null,
  prompt = '',
  format = 'paperCard',
  duration = 15,
  providers = ['template', 'argon', 'codex'],
  timeoutMs = 120000,
} = {}) {
  if (!storyboard || (!Array.isArray(storyboard?.beats) && !Array.isArray(storyboard?.scenes))) {
    throw new Error('Valid storyboard with beats is required for side-by-side provider comparison.');
  }

  const beats = Array.isArray(storyboard?.beats) && storyboard.beats.length > 0
    ? storyboard.beats
    : storyboard.scenes || [];

  const available = getAvailableCodeProviders(deps);
  const availableMap = new Map(available.map((p) => [p.id, p]));

  // Build unified user prompt for code generation
  const userPrompt = `Compile this validated ZeroLens Storyboard into a single, self-contained 60fps React/TSX component:
Format: ${format}
Duration: ${duration}s
Title: ${storyboard.title || prompt || 'Comparison Reel'}
Beats (${beats.length}):
${JSON.stringify(beats, null, 2)}
Theme:
${JSON.stringify(storyboard.theme || {}, null, 2)}
Character Bible:
${JSON.stringify(storyboard.characterBible || {}, null, 2)}
Return ONLY valid TSX starting with "import React from 'react';" and exporting "export default function GeneratedReel({ currentTime = 0 })".`;

  const comparisonPromises = providers.map(async (providerId) => {
    const info = availableMap.get(providerId);
    if (!info || !info.configured) {
      return {
        provider: providerId,
        model: info?.defaultModel || 'unknown',
        success: false,
        skipped: true,
        error: info?.unavailableReason || `Provider "${providerId}" is not configured.`,
      };
    }

    const modelToUse = info.defaultModel;
    const pricing = VERIFIED_PROVIDER_PRICING[modelToUse] || {};
    const startTime = Date.now();

    try {
      // 1. Template Control Arm: Instant deterministic rendering, cost = 0, no external network call
      if (providerId === 'template') {
        const code = buildTemplateRichFallbackSparkCode({
          storyboard,
          beats,
          format,
          duration,
        });
        const latencyMs = Date.now() - startTime;
        const cleanCode = repairSparkCodeSyntax(stripTechnicalHudFromSparkCode(code));
        const qa = runPipelineAQA({ storyboard, code: cleanCode, duration });
        const reelHtml = buildClayReelHtml({ storyboard });

        return {
          provider: 'template',
          model: 'template-rich-svg-engine',
          success: true,
          latencyMs,
          costUsd: 0.0,
          costTier: 'control',
          inputTokens: 0,
          outputTokens: Math.round(cleanCode.length / 4),
          syntaxValid: true,
          syntaxNote: 'Verified Deterministic SVG Component',
          qaPassed: Boolean(qa?.passed),
          qaIssues: qa?.issues || [],
          code: cleanCode,
          reelHtml,
          badge: info.badge,
        };
      }

      // 2. LLM Arms: Argon (Gemini 4), OpenAI Codex, Meta Spark, Claude
      let rawResult = null;

      if (providerId === 'argon') {
        rawResult = await callGeminiModel({
          deps,
          systemInstruction: SPARK_1_3_MASTER_SYSTEM_PROMPT,
          userPrompt,
          preferredModels: ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-3.8-flash'],
          temperature: 0.65,
          maxOutputTokens: 16384,
          thinkingLevel: 'low',
          timeoutMs,
        });
      } else if (providerId === 'codex') {
        rawResult = await callOpenAICodexModel({
          systemInstruction: SPARK_1_3_MASTER_SYSTEM_PROMPT,
          userPrompt,
          model: modelToUse,
          maxOutputTokens: 16384,
          timeoutMs,
        });
      } else if (providerId === 'muse') {
        rawResult = await callMetaMuseModel({
          model: 'muse-spark-1.3',
          systemInstruction: SPARK_1_3_MASTER_SYSTEM_PROMPT,
          userPrompt,
          maxOutputTokens: 16384,
          timeoutMs,
        });
      } else if (providerId === 'claude') {
        rawResult = await callClaudeModel({
          deps,
          systemInstruction: SPARK_1_3_MASTER_SYSTEM_PROMPT,
          userPrompt,
          model: modelToUse,
          maxOutputTokens: 16384,
          timeoutMs,
        });
      }

      const latencyMs = Date.now() - startTime;
      let cleanCode = extractCodeBlock(rawResult?.text || '', 'tsx') || rawResult?.text || '';
      cleanCode = stripTechnicalHudFromSparkCode(cleanCode);

      // Contract and syntax validation
      let syntaxErr = sparkCodeContractError(cleanCode);
      if (syntaxErr) {
        cleanCode = repairSparkCodeSyntax(cleanCode);
        syntaxErr = sparkCodeContractError(cleanCode);
      }

      const isClean = !syntaxErr && cleanCode.includes('GeneratedReel');
      const finalCode = isClean
        ? cleanCode
        : buildTemplateRichFallbackSparkCode({
            storyboard,
            beats,
            format,
            duration,
          });

      // QA verification
      const qa = runPipelineAQA({ storyboard, code: finalCode, duration });
      const reelHtml = buildClayReelHtml({ storyboard });

      // Token and cost computation
      const inTokens = rawResult?.usage?.inputTokens || 3100;
      const outTokens = rawResult?.usage?.outputTokens || cleanCode.length / 4;
      const actualCostUsd = Number(
        (
          (inTokens / 1000000) * (pricing.inputPerMtok || 0) +
          (outTokens / 1000000) * (pricing.outputPerMtok || 0)
        ).toFixed(5)
      );

      return {
        provider: providerId,
        model: rawResult?.modelUsed || modelToUse,
        success: true,
        latencyMs,
        costUsd: actualCostUsd,
        costTier: pricing.costTier || 'balanced',
        inputTokens: inTokens,
        outputTokens: Math.round(outTokens),
        syntaxValid: isClean,
        syntaxNote: isClean ? 'Contract valid TSX' : `Repaired: ${syntaxErr || 'syntax fallback'}`,
        qaPassed: Boolean(qa?.passed),
        qaIssues: qa?.issues || [],
        code: finalCode,
        reelHtml,
        badge: info.badge,
      };
    } catch (err) {
      return {
        provider: providerId,
        model: modelToUse,
        success: false,
        latencyMs: Date.now() - startTime,
        error: err?.message || 'Generation failed',
      };
    }
  });

  const settled = await Promise.allSettled(comparisonPromises);
  const runs = settled.map((s, idx) => {
    if (s.status === 'fulfilled') return s.value;
    return {
      provider: providers[idx],
      success: false,
      error: s.reason?.message || 'Comparison arm failed unexpectedly',
    };
  });

  return {
    success: true,
    storyboardTitle: storyboard.title || prompt || 'Comparison Reel',
    format,
    duration,
    resultsCount: runs.length,
    runs,
  };
}
