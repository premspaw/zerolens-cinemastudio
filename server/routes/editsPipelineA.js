import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';

// Polyfill String.prototype array methods if generated animation code calls .map / .filter on string tokens
try {
  if (typeof String.prototype.map !== 'function') {
    String.prototype.map = function(fn) {
      return this.trim().split(/\s+/).map(fn);
    };
  }
  if (typeof String.prototype.filter !== 'function') {
    String.prototype.filter = function(fn) {
      return this.trim().split(/\s+/).filter(fn);
    };
  }
  if (typeof String.prototype.forEach !== 'function') {
    String.prototype.forEach = function(fn) {
      return this.trim().split(/\s+/).forEach(fn);
    };
  }
} catch (_) {}
import {
  buildZAnimatorPromptContext,
  recordZAnimatorGeneration,
} from './zAnimatorBrain.js';
import {
  PIPELINE_A_TEMPLATE_VERSION,
  inferDomainAndSeedFromPrompt,
  generateTemplatePalette,
  generateClayPalette,
  computeContrastRatio,
  buildClayReelHtml,
  validateClayReelHtml,
  runClayGeometryAndContrastChecks,
  renderClayReelToMp4,
  buildPipelineAContentHash,
} from './clayPipelineRenderer.js';

export {
  PIPELINE_A_TEMPLATE_VERSION,
  inferDomainAndSeedFromPrompt,
  generateTemplatePalette,
  generateClayPalette,
  computeContrastRatio,
  buildClayReelHtml,
  validateClayReelHtml,
  runClayGeometryAndContrastChecks,
  renderClayReelToMp4,
  buildPipelineAContentHash,
};

// ── Extracted per-pipeline modules (see EDITS_ARCHITECTURE.md) ──────────────
// Template-specific logic lives in server/routes/edits/** — one folder per
// pipeline, every file ≤ ~600 lines. This monolith only orchestrates.
import {
  IMAGE_STORYTELLER_DIRECTOR_PROMPT,
  IMAGE_STORYTELLER_2_DIRECTOR_PROMPT,
  IMAGE_STORYTELLER_2_IMAGE_MODEL,
  LAYERED_STORY_LITE_PROMPT_BLOCK,
} from './edits/storyteller/storytellerPrompts.js';
import { extractForegroundCutout } from './edits/storyteller/cutoutHelper.js';
import { normalizeStory2Timing, buildImageStory2FramePrompt } from './edits/storyteller/storytellerTiming.js';
import { story2ZoomExpr } from './edits/storyteller/storytellerCamera.js';
import { sparkClayRichnessError, clayHasBeatSelection } from './edits/templates/clay3d/clayGate.js';
import { CLAY_HERO_KEYS, resolveClayHeroKey, normalizeClayProps } from './edits/templates/clay3d/clayHeroes.js';
import { buildClay3dFallbackCode } from './edits/templates/clay3d/clayFallback.js';
import { validateToon3dSpec } from './edits/templates/toon3d/toon3dFallback.js';
import { buildMotion3dPromptContext } from './edits/templates/motion3d/motion3dGenerator.js';
import { PIPELINE_A_TEMPLATES, FORMAT_DIRECTIONS, pickSmartFormat } from './edits/spark/templateDefinitions.js';
import { extractJsonObject, extractCodeBlock, extractResponseOutputText, parseDataUri } from './edits/shared/llmParsers.js';

export { extractJsonObject, extractCodeBlock, extractResponseOutputText, parseDataUri };
import { stripTechnicalHudFromSparkCode, sparkCodeContractError, repairSparkCodeSyntax, sparkCodeSyntaxError, sparkVisualDensityError } from './edits/spark/sparkCodeContract.js';
import { compileCheckSparkTsx, smokeTestSparkReel } from './edits/spark/sparkCodeValidator.js';

export { stripTechnicalHudFromSparkCode, sparkCodeContractError, repairSparkCodeSyntax, sparkCodeSyntaxError, sparkVisualDensityError };
import { runPipelineAQA } from './edits/spark/pipelineQA.js';

export { runPipelineAQA };
import { generateSceneImageNanoBanana } from './edits/shared/imageEngine.js';

export { generateSceneImageNanoBanana };
import { renderServerSideStoryMp4 } from './edits/storyteller/storytellerRender.js';

export { renderServerSideStoryMp4 };
import { estimateTokensFromText, buildTokenUsage, addTokenUsage } from './edits/shared/tokenUsage.js';
import { calculateVertexShortsCost, Z_STUDIO_MARGIN_MULTIPLIER } from '../lib/vertexTokenPricing.js';
import { warmGpuWorker } from '../lib/gpuAcceleration.js';

export { estimateTokensFromText, buildTokenUsage, addTokenUsage };
import {
  callGeminiModel,
  callMetaMuseModel,
  callOpenAICodexModel,
  callClaudeModel,
  callUnifiedDirectorLLM,
  getActiveBrain,
  setActiveBrain,
  AVAILABLE_BRAINS,
} from './edits/shared/llm.js';
import { HYDROGEN_PIPELINE_A_SYSTEM_PROMPT } from './edits/spark/hydrogenPrompts.js';
import {
  PIPELINE_A_NEON_FUNCTION_DECLARATIONS,
  createPipelineAToolHandlers,
} from './edits/spark/neonTools.js';

export {
  callGeminiModel,
  callMetaMuseModel,
  callOpenAICodexModel,
  callClaudeModel,
  callUnifiedDirectorLLM,
  getActiveBrain,
  setActiveBrain,
  AVAILABLE_BRAINS,
};
import {
  resolvePythonBin, GEMINI_TTS_VOICE_PROFILES, EDGE_VOICE_MAP, resolveVoiceProfile, probeMediaDurationSec,
  GEMINI_TTS_MODEL, VERTEX_TTS_LOCATION, VERTEX_TTS_PROJECT,
  synthesizeGeminiTtsAudio, synthesizeEdgeTtsAudio, transcribeAudioBuffer, ensureMultiBeatAudioSegments,
  isVideoUpload, extractAudioOnlyFromFile,
} from './edits/shared/media.js';

export {
  resolvePythonBin, GEMINI_TTS_VOICE_PROFILES, EDGE_VOICE_MAP, resolveVoiceProfile, probeMediaDurationSec,
  GEMINI_TTS_MODEL, VERTEX_TTS_LOCATION, VERTEX_TTS_PROJECT,
  synthesizeGeminiTtsAudio, synthesizeEdgeTtsAudio, transcribeAudioBuffer,
  isVideoUpload, extractAudioOnlyFromFile,
};
import { decideOptimalPipelineATemplate } from './edits/spark/aiDecide.js';

export { decideOptimalPipelineATemplate };
import { deepResearchCharacterAndWorld, researchTopicWithGoogleSearch } from './edits/spark/deepResearch.js';

export { deepResearchCharacterAndWorld };
import {
  getAvailableCodeProviders,
  estimateGenerationCost,
  compareSparkCodeProviders,
  VERIFIED_PROVIDER_PRICING,
} from './edits/spark/providerSelector.js';

export {
  getAvailableCodeProviders,
  estimateGenerationCost,
  compareSparkCodeProviders,
  VERIFIED_PROVIDER_PRICING,
};
import {
  PIPELINE_A_FPS, buildPipelineATimeline, snapTime30, buildCueSheet, buildCaptionsSrt,
  detectTextLanguage, factCheckStoryboardText, buildStoryboardAnalysis, validateAnalysisJson,
  buildEvenWordTimestamps, buildSegmentWordTimestamps, NUMERIC_RX,
} from './edits/shared/timeline.js';

export {
  PIPELINE_A_FPS, buildPipelineATimeline, snapTime30, buildCueSheet, buildCaptionsSrt,
  detectTextLanguage, factCheckStoryboardText, buildStoryboardAnalysis, validateAnalysisJson,
  buildEvenWordTimestamps, buildSegmentWordTimestamps,
};

export { PIPELINE_A_TEMPLATES, FORMAT_DIRECTIONS, pickSmartFormat };

export {
  normalizeStory2Timing,
  buildImageStory2FramePrompt,
  sparkClayRichnessError,
  clayHasBeatSelection,
  CLAY_HERO_KEYS,
  resolveClayHeroKey,
  normalizeClayProps,
};

// (execFile/promisify moved with the media engine to edits/shared/media.js)

// ── Generation token accounting & persistence (generation_logs) ─────────────
// Providers don't all return `usage`, so when it's missing we estimate with
// the standard chars/4 heuristic and flag it. Totals are accumulated across
// every attempt (including repair retries) so the number a creator sees is
// the true start-to-end cost of the generation.
export const ZEE_ENGINE_LABELS = {
  spark: 'Smart',
  gemini: 'Very Smart',
  codex: 'Ultra Smart',
  claude: 'Apex Smart',
};

// Token helpers moved to edits/shared/tokenUsage.js (imported + re-exported above)

let generationLogWarned = false;
export async function logGenerationLog(deps = {}, { req = null, engine = 'spark', stage = 'creating', tokenUsage = null, credits = 0, status = 'ready', topic = '', videoUrl = null } = {}) {
  try {
    const db = deps.supabaseAdmin || deps.supabase || deps.db || null;
    if (!db) return null;
    const userId =
      req?.headers?.['x-user-id'] || req?.query?.userId || req?.body?.userId || null;
    const { data, error } = await db
      .from('generation_logs')
      .insert({
        user_id: userId ? String(userId) : null,
        engine: ZEE_ENGINE_LABELS[engine] || 'Smart',
        stage,
        prompt_tokens: tokenUsage?.promptTokens || 0,
        completion_tokens: tokenUsage?.completionTokens || 0,
        total_tokens: tokenUsage?.totalTokens || 0,
        credits: credits || 0,
        status,
        topic: String(topic || '').slice(0, 300) || null,
        video_url: videoUrl || null,
      })
      .select('id')
      .single();
    if (error) throw error;
    return data?.id || null;
  } catch (err) {
    if (!generationLogWarned) {
      generationLogWarned = true;
      console.warn('[generation_logs] insert skipped (run the SQL / check Supabase):', err?.message || err);
    }
    return null;
  }
}

// ============================================================================
// 1. TEMPLATES & VISUAL DESIGN SYSTEMS (PIPELINE A)
// ============================================================================

// §1 moved to edits/spark/templateDefinitions.js (imported + re-exported above)

// §1 FORMAT_DIRECTIONS / pickSmartFormat moved to edits/spark/templateDefinitions.js

// ============================================================================
// 2. MULTI-PROVIDER LLM & IMAGE HELPERS (GEMINI + META MUSE + NANO BANANA 2 LITE)
// ============================================================================

// ── LLM parsers moved to edits/shared/llmParsers.js ──

// ── LLM providers moved to edits/shared/llm.js ──

/**
 * Generate Character-Consistent Scene Artwork using Nano Banana 2 Lite
 * (`gemini-3.1-flash-lite-image` -> `gemini-3.1-flash-image` -> `gemini-3-pro-image`),
 * with automatic fallback to Meta `muse-image-1.0`.
 */
// ── Image engine moved to edits/shared/imageEngine.js ──

// ============================================================================
// 3. "AI DECIDES" (format === "auto") MULTIMODAL TEMPLATE ROUTER
// ============================================================================

// ── AI-Decides router moved to edits/spark/aiDecide.js ──

// ============================================================================
// 3.5. DEEP RESEARCH CHARACTER, PROPERTY & LOCATION GROUNDING ENGINE
// ============================================================================

/**
 * Deep Research Character, Property & Location Visual Grounding Engine
 * Uses Gemini 2.5 Flash / Gemini 4 Argon with Vertex Google Search Grounding to extract
 * authentic, high-fidelity cultural, mythological, historical, and visual DNA:
 * - Exact character anatomy (face, hair, crown, beard, eyes, muscularity, posture)
 * - Signature attire & drapery (dhoti, armor, robes, sashes, footwear)
 * - Signature props & divine weapons (mace, mountain, shield, staff, vehicle)
 * - Location architecture, setting, terrain, sky, and atmosphere
 * - Template-specific translation (e.g. Clay 3D plasticine primitives, Paper-Cut planes)
 */
// ── Deep research moved to edits/spark/deepResearch.js ──

// ============================================================================
// 4. STAGE 1 — WONDER MASTER STORYBOARD DIRECTOR (/api/generate)
// Prompts & schema: edits/spark/wonderPrompts.js
// Validation & normalization: edits/spark/wonderStoryboard.js
// ============================================================================
import {
  WONDER_MASTER_SYSTEM_PROMPT,
  WONDER_STORYBOARD_JSON_SCHEMA,
} from './edits/spark/wonderPrompts.js';

export {
  WONDER_MASTER_SYSTEM_PROMPT,
  WONDER_STORYBOARD_JSON_SCHEMA,
};

import {
  TECHNICAL_META_TEXT_RX,
  inferVisualElementsFromBeat,
  inferContextualSfxForBeat,
  validateWonderStoryboard,
  normalizeWonderStoryboard,
  deriveCaptionAndSubtitle,
} from './edits/spark/wonderStoryboard.js';

export {
  TECHNICAL_META_TEXT_RX,
  inferVisualElementsFromBeat,
  inferContextualSfxForBeat,
  validateWonderStoryboard,
  normalizeWonderStoryboard,
  deriveCaptionAndSubtitle,
};

// ============================================================================
// 5. STAGE 2 — SPARK 1.3 / GEMINI 4 ARGON MASTER CODE GENERATOR (/api/code)
// Master prompt: edits/spark/sparkPrompts.js
// Template fallback & rich code: edits/spark/templateFallback.js
// Contract & QA gates: edits/spark/sparkCodeContract.js & edits/spark/pipelineQA.js
// ============================================================================
import { SPARK_1_3_MASTER_SYSTEM_PROMPT } from './edits/spark/sparkPrompts.js';
import {
  buildTemplateRichFallbackSparkCode,
  buildPipelineATemplateCode,
} from './edits/spark/templateFallback.js';

export {
  SPARK_1_3_MASTER_SYSTEM_PROMPT,
  buildTemplateRichFallbackSparkCode,
  buildPipelineATemplateCode,
};

/**
 * Clay richness gate: catches the "one cheap blob for every beat" failure
 * mode that syntax/contract checks cannot see. Returns an error string or
 * null when the code is rich enough to ship.
 */
// Clay quality gate (sparkClayRichnessError / clayHasBeatSelection) lives in
// ./edits/templates/clay3d/clayGate.js — imported & re-exported above.

// ── Pipeline QA moved to edits/spark/pipelineQA.js ──

// ============================================================================
// 6. PYTHON / EDGE-TTS / FFPROBE / TRANSCRIPTION UTILITIES
// ============================================================================

// §6 media/TTS/transcription moved to edits/shared/media.js (imported + re-exported above)

// ============================================================================
// 7. EXPRESS ROUTE HANDLERS FOR PIPELINE A
// ============================================================================

/**
 * POST /api/ai-decide
 * Analyzes user prompt/script + optional reference image + optional audio to choose the best Pipeline A template.
 */
export async function handleAiDecide(req, res, deps = {}) {
  try {
    const { prompt = '', userScript = '', referenceImage = null, hasAudioVoiceover = false } = req.body || {};
    const decision = await decideOptimalPipelineATemplate({
      deps,
      prompt,
      userScript,
      referenceImageDataUri: referenceImage,
      hasAudioVoiceover: Boolean(hasAudioVoiceover),
    });
    return res.json({
      success: true,
      ...decision,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'AI Decides routing failed',
    });
  }
}

/**
 * POST /api/generate (Stage 1 — Wonder Storyboard Director)
 */
export async function fetchLinkText(rawUrl = '') {
  // A0 link normalization: http(s) only, short timeout, capped size, tags stripped.
  let url;
  try { url = new URL(String(rawUrl || '').trim()); } catch { return ''; }
  if (!/^https?:$/.test(url.protocol)) return '';
  try {
    const resp = await fetch(url.toString(), {
      signal: AbortSignal.timeout(8000),
      headers: { 'user-agent': 'ZeroLensStudio/1.0 (+storyboard link import)' },
      redirect: 'follow',
    });
    if (!resp.ok) return '';
    const html = (await resp.text()).slice(0, 400_000);
    const title = (html.match(/<title[^>]*>([^<]{1,300})<\/title>/i)?.[1] || '').trim();
    const body = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;|&amp;|&quot;|&#39;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return `${title} ${body}`.trim().slice(0, 6000);
  } catch {
    return '';
  }
}

export async function handleGenerateStoryboard(req, res, deps = {}) {
  try {
    const {
      prompt = '',
      format = 'auto',
      engine = 'spark',
      timing = '15s',
      voice = 'male',
      voiceEnabled = false,
      voiceoverEnabled = false,
      userScript = '',
      referenceImage = null,
      referenceFrames = [],
      aspectRatio = '9:16',
      preferGemini = false,
    } = req.body || {};
    const validRefFrames = Array.isArray(referenceFrames)
      ? referenceFrames.filter((f) => typeof f === 'string' && f.startsWith('data:image/')).slice(0, 4)
      : [];

    let cleanPrompt = String(prompt || userScript || '').trim();
    if (!cleanPrompt) {
      return res.status(400).json({ success: false, error: 'Prompt is required' });
    }
    const originalInput = `${cleanPrompt}\n${String(userScript || '')}`;
    const sourceUrls = [...originalInput.matchAll(/https?:\/\/[^\s<>"')]+/gi)]
      .map((match) => match[0].replace(/[.,!?;:)]+$/, ''))
      .filter((url, index, all) => all.indexOf(url) === index)
      .slice(0, 20);
    // A0: Fetch embedded source URLs directly on the server so prompts with article links
    // (e.g. People's Daily / NYT / news URLs inside a multi-step brief) ALWAYS have the exact
    // article text grounded for both the Storyboard Director AND the Fact-Checker!
    let fetchedArticleTexts = [];
    if (/^https?:\/\/\S+$/i.test(cleanPrompt)) {
      const linkText = await fetchLinkText(cleanPrompt);
      if (!linkText) {
        return res.status(422).json({ success: false, code: 'LINK_FETCH_FAILED', error: 'Could not read that link. Paste the text instead.' });
      }
      cleanPrompt = linkText;
      fetchedArticleTexts.push({ url: cleanPrompt, text: linkText });
    } else if (sourceUrls.length > 0) {
      const fetchedList = await Promise.all(
        sourceUrls.slice(0, 3).map(async (u) => {
          const text = await fetchLinkText(u);
          return text ? { url: u, text } : null;
        })
      );
      fetchedArticleTexts = fetchedList.filter(Boolean);
    }
    const groundedSourceCorpus = fetchedArticleTexts.map((item) => `[SOURCE ARTICLE: ${item.url}]\n${item.text}`).join('\n\n');

    // Parse explicit timestamped shot lists (e.g. ChatGPT/Claude prompts with "0:00–0:04 ...", "[0s - 3.5s] ...")
    const parseSecToken = (tok) => {
      const s = String(tok || '').trim().toLowerCase().replace(/s$/, '');
      if (s.includes(':')) {
        const [mm, ss] = s.split(':').map(Number);
        return Number.isFinite(mm) && Number.isFinite(ss) ? +(mm * 60 + ss).toFixed(2) : NaN;
      }
      const n = Number(s);
      return Number.isFinite(n) ? +n.toFixed(2) : NaN;
    };
    const timestampedShots = [];
    for (const line of cleanPrompt.split(/\r?\n/)) {
      const m = line.match(
        /^\s*(?:[-*•]\s*)?(?:\d{1,2}[.)]\s*)?\[?\s*(\d{1,2}:\d{2}(?:\.\d+)?|\d+(?:\.\d+)?s?)\s*(?:-|–|—|to)\s*(\d{1,2}:\d{2}(?:\.\d+)?|\d+(?:\.\d+)?s?)\s*\]?\s*[:\-–—]?\s*(.+)$/i
      );
      if (!m) continue;
      const start = parseSecToken(m[1]);
      const end = parseSecToken(m[2]);
      if (Number.isFinite(start) && Number.isFinite(end) && end > start && end <= 180) {
        timestampedShots.push({ start, end, desc: m[3].trim() });
      }
    }
    const maxTimestampEnd = timestampedShots.length >= 2 ? Math.ceil(Math.max(...timestampedShots.map((s) => s.end))) : 0;

    const rawTiming = req.body?.duration ?? timing ?? '15s';
    const parsedTimingNum = parseInt(String(rawTiming).replace(/\D/g, ''), 10) || 15;
    const uploadedAudioDuration = Number(req.body?.audioDuration || 0);
    const hasUploadedAudio = Boolean(
      req.body?.hasUploadedAudio ||
      uploadedAudioDuration > 0 ||
      (Array.isArray(req.body?.audioSegments) && req.body.audioSegments.length > 0)
    );
    // STRICT DURATION PRIORITY LAW:
    // 1. If audio IS uploaded: ignore chat-bar timing completely and lock strictly to the uploaded audio's real duration!
    // 2. If audio is NOT uploaded: honor the chat-bar timing selector (or explicit user timestamp end if longer).
    const durationNum = hasUploadedAudio && uploadedAudioDuration > 0
      ? Math.max(4, Math.min(75, +uploadedAudioDuration.toFixed(2)))
      : Math.max(5, Math.min(75, maxTimestampEnd > parsedTimingNum ? maxTimestampEnd : parsedTimingNum));
    const audioWords = (Array.isArray(req.body?.audioWords) ? req.body.audioWords : [])
      .map((w) => ({
        word: String(w?.word || w?.text || '').trim(),
        start: Math.max(0, +Number(w?.start || 0).toFixed(3)),
        end: Math.min(durationNum, +Number(w?.end || 0).toFixed(3)),
      }))
      .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end) && w.end >= w.start);
    const audioSegments = ensureMultiBeatAudioSegments(
      Array.isArray(req.body?.audioSegments) ? req.body.audioSegments : [],
      audioWords,
      hasUploadedAudio ? String(userScript || '') : '',
      durationNum
    );

    const sliceWordsForWindow = (winStart, winEnd, fallbackText = '') => {
      if (audioWords.length > 0) {
        const matched = audioWords.filter((w) => {
          const mid = (w.start + w.end) / 2;
          return mid >= winStart - 0.04 && mid <= winEnd + 0.04;
        });
        if (matched.length > 0) {
          return matched.map((w) => ({
            word: w.word,
            start: +Math.max(winStart, Math.min(winEnd, w.start)).toFixed(3),
            end: +Math.max(winStart, Math.min(winEnd, w.end)).toFixed(3),
          }));
        }
      }
      const toks = String(fallbackText || '').trim().split(/\s+/).filter(Boolean);
      if (!toks.length) return [];
      const dur = Math.max(0.2, winEnd - winStart);
      const step = dur / toks.length;
      return toks.map((tok, i) => ({
        word: tok,
        start: +(winStart + i * step).toFixed(3),
        end: +(winStart + (i + 1) * step).toFixed(3),
      }));
    };

    // Helper: group uploaded-audio ASR segments into contiguous, phrase-aligned scene windows
    // spanning 0s -> durationNum so every scene cut and visual matches the exact spoken audio across ALL templates.
    const buildAudioLockedSchedule = (segments, totalDur, maxScenes = 20) => {
      let clean = (Array.isArray(segments) ? segments : [])
        .map((s) => ({
          start: Math.max(0, Number(s?.start) || 0),
          end: Math.min(totalDur, Number(s?.end) || 0),
          text: String(s?.text || '').trim(),
          words: Array.isArray(s?.words) ? s.words : undefined,
        }))
        .filter((s) => s.text && s.end > s.start)
        .sort((a, b) => a.start - b.start);

      // Guardrail: if ASR returned very few long segments (e.g. 2-3 blocks over 44s), subdivide long blocks
      // before grouping so `desiredScenes` is NEVER clamped down to 3 beats!
      const minExpectedBeats = totalDur < 4.5 ? 1 : Math.max(2, Math.min(maxScenes, Math.round(totalDur / 2.8)));
      if (clean.length > 0 && clean.length < minExpectedBeats) {
        const expanded = [];
        for (const seg of clean) {
          const segDur = Math.max(0.4, seg.end - seg.start);
          const toks = seg.text.split(/\s+/).filter(Boolean);
          const subN = segDur > 3.6 && toks.length >= 4
            ? Math.min(Math.max(2, Math.round(segDur / 2.75)), Math.max(2, Math.floor(toks.length / 2)))
            : 1;
          if (subN <= 1) {
            expanded.push(seg);
          } else {
            const segWords = sliceWordsForWindow(seg.start, seg.end, seg.text);
            const perSub = Math.ceil(segWords.length / subN);
            for (let k = 0; k < subN; k++) {
              const wSlice = segWords.slice(k * perSub, (k + 1) * perSub);
              if (!wSlice.length) break;
              expanded.push({
                start: wSlice[0].start,
                end: Math.max(wSlice[0].start + 0.3, wSlice[wSlice.length - 1].end),
                text: wSlice.map((w) => w.word).join(' '),
                words: wSlice,
              });
            }
          }
        }
        if (expanded.length > clean.length) clean = expanded;
      }

      if (clean.length === 0) {
        if (!hasUploadedAudio || totalDur < 4.5) return [];
        // Even for instrumental / unintelligible uploaded audio, create multi-beat visual progression windows!
        const silentBeatCount = Math.max(2, Math.min(maxScenes, Math.round(totalDur / 3.0)));
        return Array.from({ length: silentBeatCount }, (_, idx) => ({
          start: +((idx / silentBeatCount) * totalDur).toFixed(2),
          end: +(((idx + 1) / silentBeatCount) * totalDur).toFixed(2),
          text: '',
          words: [],
        }));
      }

      const desiredScenes = Math.max(
        totalDur < 4.5 ? 1 : 2,
        Math.min(maxScenes, Math.max(clean.length >= 2 ? 2 : 1, Math.min(clean.length, Math.round(totalDur / 2.75))))
      );
      const targetChunkDur = totalDur / desiredScenes;
      const groups = [];
      let cur = null;

      for (let i = 0; i < clean.length; i++) {
        const seg = clean[i];
        const remainingSegs = clean.length - i;
        const remainingSlots = desiredScenes - groups.length;
        if (!cur) {
          cur = { start: seg.start, end: seg.end, texts: [seg.text] };
        } else {
          const curDur = cur.end - cur.start;
          const nextDur = seg.end - cur.start;
          const mustSplitNow = remainingSegs <= remainingSlots - 1;
          const shouldSplit =
            groups.length < desiredScenes - 1 &&
            (mustSplitNow || (curDur >= Math.max(1.6, targetChunkDur * 0.62) && nextDur > targetChunkDur * 1.08));
          if (shouldSplit) {
            groups.push(cur);
            cur = { start: seg.start, end: seg.end, texts: [seg.text] };
          } else {
            cur.end = Math.max(cur.end, seg.end);
            cur.texts.push(seg.text);
          }
        }
      }
      if (cur) groups.push(cur);

      // Make windows strictly contiguous from 0s to totalDur on real phrase midpoints + attach exact words[]
      const contiguous = groups.map((g, idx) => {
        const prev = idx > 0 ? groups[idx - 1] : null;
        const next = idx < groups.length - 1 ? groups[idx + 1] : null;
        const start = idx === 0 ? 0 : +(((prev.end + g.start) / 2)).toFixed(2);
        const end = Math.max(
          +(start + 0.6).toFixed(2),
          idx === groups.length - 1 ? +totalDur.toFixed(2) : +(((g.end + next.start) / 2)).toFixed(2)
        );
        const text = g.texts.join(' ').trim();
        return {
          start,
          end,
          text,
          words: sliceWordsForWindow(start, end, text),
        };
      });

      // Final anti-freeze pass: subdivide ANY window > 4.6s (e.g. sparse ASR, dramatic pauses, or music tails)
      // into crisp ~3.1s visual sub-beats so 44s audio NEVER stays stuck on 1 frame for 20-30s!
      const finalWindows = [];
      for (const win of contiguous) {
        const winDur = win.end - win.start;
        if (winDur <= 4.6 || finalWindows.length >= maxScenes - 1) {
          finalWindows.push(win);
          continue;
        }
        const subParts = Math.min(Math.max(2, Math.ceil(winDur / 3.1)), Math.max(2, maxScenes - finalWindows.length));
        const toks = String(win.text || '').split(/\s+/).filter(Boolean);
        for (let k = 0; k < subParts; k++) {
          const subStart = +(win.start + (k / subParts) * winDur).toFixed(2);
          const subEnd = +(win.start + ((k + 1) / subParts) * winDur).toFixed(2);
          const perTok = Math.max(1, Math.ceil(toks.length / subParts));
          const subText = toks.slice(k * perTok, (k + 1) * perTok).join(' ').trim();
          finalWindows.push({
            start: subStart,
            end: subEnd,
            text: subText,
            words: sliceWordsForWindow(subStart, subEnd, subText),
          });
        }
      }
      return finalWindows;
    };

    req.editsJob?.setProgress?.('storyboard', `Planning ${durationNum}s ${format === 'auto' ? '' : `${format} `}storyboard...`);

    // Resolve format: if 'auto' (no template selected), run AI Decides and Character Deep Research in parallel.
    // When no template is selected and the user describes a brand-new custom style + dialogue, preserve
    // `customStyleMode` + `customStyle` so preset template palettes NEVER overwrite their creative direction!
    const internetSearchEnabled = req.body?.internetSearch === true || req.body?.internetSearch === 'true';
    const requestedCustomStyleMode = Boolean(req.body?.customStyleMode || !format || format === 'auto');
    let customStyle = req.body?.customStyle && typeof req.body.customStyle === 'object' ? req.body.customStyle : null;
    let resolvedFormat = format;
    let aiDecision = (req.body?.aiVisualDirection || req.body?.aiReferenceAnalysis || customStyle)
      ? {
          visualDirection: String(req.body?.aiVisualDirection || customStyle?.artDirection || '').trim(),
          referenceAnalysis: String(req.body?.aiReferenceAnalysis || '').trim(),
          isCustomStyle: Boolean(customStyle),
          customStyle,
        }
      : null;
    let characterDeepCheck = null;

    if (!resolvedFormat || resolvedFormat === 'auto') {
      const [decisionResult, deepCheckResult] = await Promise.all([
        decideOptimalPipelineATemplate({
          deps,
          prompt: cleanPrompt,
          userScript,
          referenceImageDataUri: referenceImage,
        }),
        deepResearchCharacterAndWorld({
          deps,
          prompt: cleanPrompt,
          userScript,
          format: 'custom',
          referenceImageDataUri: referenceImage,
        }),
      ]);
      aiDecision = decisionResult;
      if (decisionResult?.customStyle) customStyle = decisionResult.customStyle;
      resolvedFormat = aiDecision.chosenFormat;
      // If Stage 1 /api/generate is called directly for a code-driven reel, map imageStory -> clay3d/paperCard if caller didn't branch
      if (resolvedFormat === 'imageStory' && !req.body?.allowImageStoryRedirect) {
        resolvedFormat = pickSmartFormat(cleanPrompt);
      }
      characterDeepCheck = deepCheckResult;
    } else {
      characterDeepCheck = await deepResearchCharacterAndWorld({
        deps,
        prompt: cleanPrompt,
        userScript,
        format: resolvedFormat,
        referenceImageDataUri: referenceImage,
      });
    }

    const isFreeformCustomStyle = Boolean(
      (requestedCustomStyleMode && (customStyle || aiDecision?.isCustomStyle)) ||
      (requestedCustomStyleMode && !PIPELINE_A_TEMPLATES[format])
    );

    const templateConfig = PIPELINE_A_TEMPLATES[resolvedFormat] || PIPELINE_A_TEMPLATES.paperCard;
    const formatDirection = FORMAT_DIRECTIONS[resolvedFormat] || FORMAT_DIRECTIONS.paperCard;

    const hasUserScript = Boolean(String(userScript || '').trim());
    const hasEmbeddedDialogue =
      /(?:^|\n)\s*[A-Z][a-zA-Z0-9 _-]{1,22}\s*:\s*\S+/.test(cleanPrompt) ||
      /\b(dialogue|dialog|narrat|voiceover|says?|speaks?|line\s*\d+|scene\s*\d+)\b/i.test(cleanPrompt) ||
      /["“][^"”]{8,}["”]/.test(cleanPrompt);
    const asksForStoryOrCaptions =
      hasEmbeddedDialogue ||
      /\b(story|explain|explainer|fact|facts|history|myth|narrat|voiceover|caption|captions|hook|list|reasons|tips|steps|why\s+|how\s+to)\b/i.test(cleanPrompt);
    const hasUploadedAudioSegments = hasUploadedAudio || audioSegments.length > 0;
    // NEVER collapse normal 5s/10s prompts or uploaded audio into 1 static scene!
    // ONLY enter single-scene mode when explicitly requested via API flag or explicit "single scene / seamless loop" prompt text.
    const isExplicitSingleScene =
      !hasUploadedAudioSegments &&
      (Boolean((req.body?.singleScene || req.body?.singleSceneMode) && durationNum <= 12) ||
        /\b(single\s+(?:scene|loop)|ambient\s+loop|seamless\s+loop|background\s+only|one\s+continuous\s+shot|no\s+cuts?)\b/i.test(cleanPrompt));

    // If user provided a multi-line script, calculate beat count from script lines
    const scriptLines = String(userScript || '')
      .split(/(?:\r?\n+|(?<=[.!?])\s+)/)
      .map((s) => s.trim())
      .filter((s) => s.length > 8);

    // Detect explicit numbered shot/step lists in prompt (e.g. "1. ... 2. ... 8. ...")
    // so an 8-beat 30-second editorial sequence is honored 1:1 instead of clamped to 6!
    const numberedPromptSteps = [...cleanPrompt.matchAll(/(?:^|\n)\s*(\d{1,2})[.)]\s+\S+/g)].map((m) => Number(m[1]));
    const explicitNumberedCount =
      numberedPromptSteps.length >= 3 && numberedPromptSteps[0] === 1
        ? Math.min(12, numberedPromptSteps.length)
        : 0;

    // Scale shot count naturally (~2.7s per beat when audio uploaded, ~3.5s otherwise)
    const explicitShotCount =
      timestampedShots.length >= 2 ? Math.min(20, timestampedShots.length) : explicitNumberedCount;
    const durationShotCap = hasUploadedAudioSegments
      ? (durationNum <= 6 ? 3 : durationNum <= 12 ? 5 : durationNum <= 22 ? 9 : durationNum <= 38 ? 14 : 20)
      : durationNum <= 6
        ? Math.max(2, Math.min(3, explicitShotCount || 2))
        : durationNum <= 12
        ? Math.max(4, Math.min(6, explicitShotCount || 4))
        : durationNum <= 22
        ? Math.max(6, Math.min(8, explicitShotCount || 6))
        : durationNum <= 35
        ? Math.max(9, Math.min(10, explicitShotCount || 9))
        : 14;
    const naturalBeatCount =
      Math.max(2, Math.min(durationShotCap, Math.round(durationNum / (hasUploadedAudioSegments ? 2.75 : 3.5))));

    const audioLockedSchedule = buildAudioLockedSchedule(audioSegments, durationNum, durationShotCap);
    const targetBeatCount = isExplicitSingleScene
      ? 1
      : explicitShotCount >= 2
        ? Math.min(durationShotCap, explicitShotCount)
        : audioLockedSchedule.length >= 2
          ? audioLockedSchedule.length
          : scriptLines.length >= 2
            ? Math.max(2, Math.min(durationShotCap, scriptLines.length))
            : naturalBeatCount;

    const timestampedScheduleBlock =
      timestampedShots.length >= 2
        ? `\nLOCKED USER TIMESTAMPED SHOT SCHEDULE (OBEY THESE EXACT START/END SECONDS VERBATIM IN \`beats[]\`):\n${timestampedShots
            .slice(0, 12)
            .map((s, i) => `- Beat ${i + 1}: [${s.start}s – ${s.end}s] ${s.desc}`)
            .join('\n')}\n`
        : '';

    // Build Z Animator Skill-Aware + Persistent Memory Context
    const zBrain = buildZAnimatorPromptContext({
      prompt: cleanPrompt,
      format: resolvedFormat,
      hasReferenceImage: Boolean(referenceImage),
      hasAudio: Boolean(voiceEnabled || voiceoverEnabled),
    });

    const characterBlueprintBlock = characterDeepCheck ? `
================================================================================
DEEP RESEARCH: AUTHENTIC CHARACTER, WEAPONS/PROPS & LOCATION BLUEPRINT
================================================================================
SUBJECT / CHARACTER: ${characterDeepCheck.characterName || cleanPrompt} (${characterDeepCheck.archetype || 'Iconic Figure'})
• Cultural / Lore Context: ${characterDeepCheck.culturalContext || 'Canon visual representation'}
• Physical Anatomy: ${characterDeepCheck.anatomy || 'Detailed facial structure, eyes with catchlights, skin/fur color, build, and posture'}
• Signature Attire & Costume: ${characterDeepCheck.attire || 'Authentic garments, headwear, jewelry, ornaments, belt, and footwear'}
• Signature Props & Weapons: ${characterDeepCheck.propsAndWeapons || 'Authentic signature weapons, items, tools, and auras'}
• Authentic Colors: ${JSON.stringify(characterDeepCheck.authenticPalette || {})}
LOCATION & WORLD ARCHITECTURE: ${characterDeepCheck.locationName || 'Themed world'}
• Setting, Depth Layers & Terrain: ${characterDeepCheck.environment || 'Layered background architecture, ground terrain, and sky'}
FORMAT SCULPTING RECIPE (${resolvedFormat.toUpperCase()}):
• ${characterDeepCheck.formatSculptGuide || `Sculpt in ${resolvedFormat} style with multi-part primitives`}

CRITICAL DIRECTORIAL MANDATE:
Every single beat's \`visualDesc\` and \`elements[]\` MUST incorporate these exact anatomical, costume, prop, and location details!
================================================================================` : '';

    const isCleanEditorialOrNoDecor =
      resolvedFormat === 'newsroom' ||
      resolvedFormat === 'minimal' ||
      customStyle?.decorativePolicy === 'none' ||
      /\b(no\s+decorative\s+effects?|clean\s+newsroom|broadsheet|print\s+edition|use\s+only\s+facts\s+that\s+appear)\b/i.test(cleanPrompt);

    const structureInstructions = isExplicitSingleScene
      ? `SINGLE CONTINUOUS SCENE ANIMATION MODE (${durationNum}s — PURE VISUAL ANIMATION, NO CAPTIONS):
1. Output **EXACTLY 1 continuous scene beat** in \`beats\` (\`id: 1\`, \`start: 0\`, \`end: ${durationNum}\`, \`durNum: ${durationNum}\`, \`role: "scene"\`, \`label: "Continuous Scene"\`).
2. Set \`headline: ""\` and \`script: ""\` (EMPTY strings — do NOT invent random captions, headlines, or fake story narration for this pure visual animation!).
3. Focus 100% of \`visualDesc\` and \`elements[]\` on how to build and animate the exact character/subject/object, environment, colors, and motion from the user's prompt ("${cleanPrompt}").`
      : isCleanEditorialOrNoDecor
      ? `CLEAN NEWSROOM / EDITORIAL EXPLAINER MODE (${durationNum}s — EXACTLY ${targetBeatCount} SEQUENTIAL BEATS, STRICT FACTUAL & VISUAL RESTRAINT):
1. Create **EXACTLY ${targetBeatCount} contiguous beats** from \`0s\` to \`${durationNum}s\`. ${explicitNumberedCount >= 3 ? `Map Beat 1..${targetBeatCount} 1-to-1 to the user's ${targetBeatCount} numbered steps in exact order!` : ''}
2. **STRICT SOURCE-ONLY FACTUALITY**: Use ONLY facts, dates, names, themes, and numbers that explicitly appear in the provided SOURCE ARTICLE / prompt. Translate non-English source headlines/facts into clear, accurate English for an English-speaking audience when requested, while keeping original mastheads/headlines visible on the simulated print page when requested.
3. **CLEAN NEWSROOM RESTRAINT (ZERO DECORATIVE EFFECTS)**:
   - Do NOT invent fantasy characters, cast crowds, celestial halos, mountains, or floating particles! Set \`cast: []\`.
   - Use \`palettePreset: "custom"\` with clean editorial \`paletteTokens\` (off-white newsprint \`#F7F4EB\`, crisp card \`#FFFDF9\`, deep red accent \`#B91C1C\`, carbon ink \`#171614\`).
   - In \`visualDesc\` and \`elements[]\`, direct authentic typographic newspaper grids, masthead + date headers, slow smooth camera pans across printed columns, deep-red headline highlight sweeps, large serif title cards, concise sans-serif central points, numbered/iconic key fact cards, clean linking SVG arrows, and a clean source + date closing card.`
      : `MULTI-BEAT STORY REEL MODE (${durationNum}s — EXACTLY ${targetBeatCount} DISTINCT VISUAL BEATS ACROSS ${durationNum}s):
1. **CONTEXT UNDERSTANDING FIRST**: Read BOTH the User Prompt AND any Spoken Audio Transcript / Script together.
   - If audio was uploaded with only a short style or character note (or no prompt), extract the full narrative story, emotions, characters, and events directly from the spoken audio transcript and make every beat visually act out that exact spoken window!
   - If no audio/script was given and the prompt is brief, invent a complete, vivid hook-to-payoff story arc across all ${targetBeatCount} beats!
   - Calibrate spoken \`script\` word count to fit each beat's real duration (~2.3 words/sec) when generating original narration.
2. **LOCKED \`cast[]\` & TEMPLATE-NATIVE CHARACTER SYNTHESIS**:
   - Define a top-level \`cast[]\` array locking character IDs, colors, wardrobe, and signature props across every cut, **translated 100% natively into the "${resolvedFormat}" template's visual style** (e.g., an articulated stickman rig with the character's exact colors/crown/props on parchment if \`stickman\`; a cel-shaded 3D cartoon character if \`toon3d\`; a plasticine clay character if \`clay3d\`; etc.).
3. EVERY single beat MUST change the scene composition, character pose/action, camera framing, and props (NEVER hold one static image across beats!):
   - \`headline\`: Punchy, all-caps, 3 to 5 words for kinetic on-screen typography.
   - \`script\`: Exact spoken phrase from the uploaded audio window (if audio uploaded) OR 1 crisp spoken sentence matching this beat's duration.
   ${resolvedFormat === 'fable_cutout_story' ? `- \`palettePreset\`: Dynamic per-beat emotional atmosphere shift (\`"morning_pastoral"\` | \`"night_tragedy"\` | \`"stormy_maritime"\` | \`"feudal_noir"\` | \`"dusk_betrayal"\` | \`"dawn_redemption"\` | \`"custom"\` with \`paletteTokens\`).` : `- Keep the selected "${resolvedFormat}" template's stage/palette authentic while varying mood, lighting accents, and composition across beats.`}
   - \`castIds[]\`: Locked \`cast[].id\` entries present in this beat.
   - \`cameraFraming\`: Vary framing across consecutive cuts (\`"Wide"\` → \`"Medium Action"\` → \`"Mood Cut"\`).
   - \`visualDesc\`: Rich, vivid 3 to 4 sentence visual director breakdown built natively in "${resolvedFormat}" style${resolvedFormat === 'fable_cutout_story' ? ' detailing a 5-layer cutout depth stack with crisp #DCDAD2–#EAE8E0 hairline cast outlines' : ' detailing multi-plane background/midground/hero/foreground depth, exact character colors/attire/props, and distinct physical action for this beat'}.
   - \`elements[]\`: 6 to 8 distinct visual elements across depth layers (\`"sky-halo"\` / \`"stage-backdrop"\`, \`"far-backdrop"\`, \`"midground-set"\`, \`"character"\`, \`"prop"\`, \`"foreground-frame"\`, \`"headline"\`, \`"caption"\`).
   - \`motion\`: Concrete mathematical and physical animation choreography for this beat, including continuous mid-beat action (Phase 1 entrance pop, Phase 2 story action/prop reveal, Phase 3 settle).
   - \`sfxCues[]\`: Timestamped sound effects (\`offsetSec\`, \`query\`, \`category\`, \`durationSec\`, \`reason\`) anchored to concrete visual/story actions.
4. STRICT ZERO TECHNICAL / META TEXT OVERLAY LAW:
   - NEVER put template names ("Clay 3D", "Procedural", "Paper-Cut", "Fable", "Stickman"), debug/FPS tags ("60 FPS"), phase badges ("01 / HOOK", "SCENE 01"), or timer counters ("0.0s / 15.0s") inside headlines or captions! Only real story content!`;

    const internetBrief = internetSearchEnabled
      ? await researchTopicWithGoogleSearch({ deps, prompt: cleanPrompt, userScript })
      : '';

    const audioTimelineHint = audioLockedSchedule.length > 0
      ? `\nLOCKED UPLOADED-AUDIO SCENE SYNC SCHEDULE (HIGHEST PRIORITY — EVERY SCENE MUST MATCH THIS EXACT SPOKEN AUDIO TIMELINE):\n${audioLockedSchedule
          .map((s, idx) => `- Beat ${idx + 1} [${s.start.toFixed(2)}s – ${s.end.toFixed(2)}s]: "${s.text}"`)
          .join('\n')}\nMANDATORY AUDIO-TO-VISUAL MATCH LAW:\n- Create EXACTLY ${audioLockedSchedule.length} beats matching these exact start/end timestamps.\n- For EVERY Beat i, \`script\` MUST match the spoken words in that audio window, and \`visualDesc\`, \`elements[]\`, and \`motion\` MUST directly depict the exact event, subject, emotion, or idea being spoken in THAT exact window (combined with the user's prompt & Character Sheet)!\n`
      : audioSegments.length > 0
      ? `\nTIMED AUDIO TRANSCRIPT SEGMENTS (align beat boundaries & spoken scripts to these exact timestamps):\n${audioSegments
          .slice(0, 40)
          .map((s) => `- [${Number(s.start || 0).toFixed(1)}s–${Number(s.end || 0).toFixed(1)}s] ${String(s.text || '').trim()}`)
          .join('\n')}\n`
      : '';

    const sfxRequested =
      req.body?.soundEffectsEnabled !== false &&
      req.body?.soundEffectsEnabled !== 'false' &&
      req.body?.soundEffectsEnabled !== '0';

    const styleDirectiveBlock = isFreeformCustomStyle
      ? `FREEFORM BESPOKE STYLE MODE (NO PRESET TEMPLATE SELECTED — USER'S PROMPT STYLE IS 100% LAW):
- Do NOT force any preset template palette or boilerplate layout! Invent the complete visual world, color palette (\`theme.bg\`, \`theme.paper\`, \`theme.ink\`, \`theme.accent\`, \`theme.secondary\`), lighting, textures, character design, and camera feel strictly from the user's TOPIC / PROMPT!
${customStyle ? `- Detected Custom Style: "${customStyle.name}" (Recommended Engine: ${customStyle.renderEngine || 'hybrid'})
- Custom Palette Guidance: ${JSON.stringify(customStyle.palette || {})}
- Custom Art Direction: ${customStyle.artDirection || ''}
- Custom Typography: ${customStyle.typography || ''}
- Custom Motion Physics: ${customStyle.motionPhysics || ''}` : ''}
- DIALOGUE & NARRATION FIDELITY: If the prompt contains spoken dialogue, character lines (\`Speaker: "..."\`), or narration alongside visual style instructions, separate the visual direction from the spoken lines cleanly — preserve EVERY spoken dialogue line faithfully in \`beats[].script\` across the ${durationNum}s timeline (never drop or invent contradicting dialogue!) and choreograph expressive character reactions, props, and synced captions to match each spoken line!`
      : `SELECTED VISUAL TEMPLATE (LOCKED VISUAL MEDIUM): "${resolvedFormat}" — ${templateConfig.name}
TEMPLATE PALETTE & AESTHETIC LOCK:
- Background: ${templateConfig.bg}
- Card/Surface: ${templateConfig.paper}
- Primary Ink: ${templateConfig.ink}
- Primary Accent: ${templateConfig.accent}
- Secondary Accent: ${templateConfig.secondary}
- Visual Effect Signature: ${templateConfig.effect}

${formatDirection}

TEMPLATE + USER PROMPT + CHARACTER SHEET FUSION LAW (MANDATORY):
- ALWAYS keep the selected template's ("${resolvedFormat}") exact visual medium, rendering craft, materials, lighting, and motion physics.
- SIMULTANEOUSLY weave 100% of EVERY specific detail from the user's TOPIC / PROMPT and the CHARACTER & WORLD BLUEPRINT below (characters, faces, hair, clothing, colors, accessories, props, actions, locations, and dialogue) directly into every beat's \`cast[]\`, \`visualDesc\`, and \`elements[]\`, sculpted in the "${resolvedFormat}" style!
- NEVER replace the user's specific characters/objects/details with generic template filler, and NEVER abandon the selected "${resolvedFormat}" template style.`;

    const userDirectorPrompt = `Direct a complete ${durationNum}-second (${isExplicitSingleScene ? '1 continuous scene' : `${targetBeatCount} beats`}) vertical ${aspectRatio} animation storyboard for:

TOPIC / PROMPT: "${cleanPrompt}"
${userScript ? `\nUSER SCRIPT / DIALOGUE / NARRATION:\n"""\n${userScript}\n"""\n` : ''}${audioTimelineHint}${timestampedScheduleBlock}
${styleDirectiveBlock}
${characterBlueprintBlock}
${zBrain.promptBlock}
${aiDecision?.referenceAnalysis ? `\nUPLOADED REFERENCE PHOTO STYLE & CHARACTER LOCK:\n${aiDecision.referenceAnalysis}\n` : ''}
${aiDecision?.visualDirection ? `\nADDITIONAL AI DIRECTOR GUIDANCE:\n${aiDecision.visualDirection}\n` : ''}
USER PROMPT DETAIL & DIALOGUE PRIORITY:
- Every explicit character trait, outfit, color, prop, object, location, and story detail written in TOPIC / PROMPT MUST be preserved faithfully across \`cast[]\`, \`characterBible\`, and every beat's \`visualDesc\` and \`elements[]\`, rendered in the ${isFreeformCustomStyle ? 'user-specified custom style' : `selected "${resolvedFormat}" template style`}.
- If the prompt includes dialogue or narration lines, keep every spoken line intact across contiguous beats covering 0s to ${durationNum}s!
${sourceUrls.length ? `\nSOURCE URLS — READ THESE WITH URL CONTEXT AND USE THEM AS THE PRIMARY SOURCE OF TRUTH:\n${sourceUrls.join('\n')}\nDo not add unsupported facts. If a page cannot be retrieved, say so in the storyboard's claims/notes instead of guessing.\n` : ''}${groundedSourceCorpus ? `\nFETCHED VERBATIM SOURCE ARTICLE CONTENT (PRIMARY FACTUAL GROUND TRUTH — USE ONLY FACTS PRESENT HERE):\n"""\n${groundedSourceCorpus}\n"""\n` : ''}
${internetBrief ? `\nLIVE GOOGLE SEARCH KNOWLEDGE (USER ENABLED INTERNET SEARCH — USE THESE REAL-TIME FACTS IN AN ENGAGING INSTAGRAM STORY FORMAT):\n${internetBrief}\n` : ''}

REQUIREMENTS:
${structureInstructions}
${sfxRequested ? `3. Design rich, frame-synced **ElevenLabs Sound Effects** cues in \`sfxCues\` (analyze ALL sub-actions/sections and \`motionBeats\` inside each beat — use \`2–4\` cues when multiple visual sections, minor pops/ticks, or scene transitions occur, plus an explicit transition cue near the end of beats that cut to the next scene; use \`[]\` only if pure silence fits). Every cue MUST specify:
   - \`offsetSec\`: exact seconds into the beat aligned to its matching visual event, \`motionBeats\` step, or transition boundary
   - \`query\`: a vivid 5–15 word isolated physical/UI/transition sound prompt suitable for ElevenLabs SFX v3 ending with \`, no music, no voices\`
   - \`category\`: \`"foley" | "hard" | "design" | "ambience"\`
   - \`durationSec\`: clip length in seconds (\`0.3\`–\`2.5\`; use short \`0.3\`–\`0.45\`s for crisp minor/minute UI pops or ticks)
   - \`reason\`: the exact visual section, \`motionBeats\` trigger, or transition it accompanies.` : `3. Sound effects are TURNED OFF by the user — set \`sfxCues: []\` and \`sound: ""\` on EVERY beat (do NOT design or generate any sound effect cues).`}
4. Return ONLY valid JSON matching the Wonder Storyboard schema.`;

    req.editsJob?.setProgress?.('storyboard', `Directing ${targetBeatCount} ${resolvedFormat} scene${targetBeatCount === 1 ? '' : 's'}...`);
    const storyboardMaxTokens = durationNum >= 35 || targetBeatCount >= 7 ? 24576 : 16384;
    const llmResult = await callUnifiedDirectorLLM({
      deps,
      role: 'wonder',
      engine,
      systemInstruction: WONDER_MASTER_SYSTEM_PROMPT,
      userPrompt: userDirectorPrompt,
      referenceImageDataUri: referenceImage,
      inlineMedia: validRefFrames,
      jsonSchema: WONDER_STORYBOARD_JSON_SCHEMA,
      jsonMode: true,
      reasoningEffort: ['low', 'medium', 'high'].includes(String(req.body?.reasoningEffort || '').toLowerCase())
        ? String(req.body.reasoningEffort).toLowerCase()
        : 'low',
      maxOutputTokens: storyboardMaxTokens,
      temperature: 0.65,
      preferGemini: Boolean(preferGemini || ['gemini', 'hydrogen', 'neon', 'carbon', 'argon'].includes(String(engine || '').toLowerCase()) || referenceImage),
      enableGoogleSearch: Boolean(internetSearchEnabled),
      enableUrlContext: sourceUrls.length > 0,
      timeoutMs: 600000,
    });

    let extraRepairUsage = null;
    let parsedRaw = extractJsonObject(llmResult?.text);
    if (parsedRaw && !Array.isArray(parsedRaw.beats) && Array.isArray(parsedRaw.scenes)) {
      parsedRaw.beats = parsedRaw.scenes;
    }

    // ALL-TEMPLATE AUDIO BEAT COUNT REPAIR GATE:
    // If uploaded audio requires N phrase-locked beats (e.g. 15-16 beats for 44s audio) and the LLM
    // collapsed them into far fewer beats (e.g. 3 acts in stickman/anime/paperCard), run a fast targeted
    // expansion pass so every spoken phrase window gets its own bespoke scene direction before normalization!
    if (
      audioLockedSchedule.length >= 4 &&
      parsedRaw &&
      Array.isArray(parsedRaw.beats) &&
      parsedRaw.beats.length > 0 &&
      parsedRaw.beats.length < Math.ceil(audioLockedSchedule.length * 0.7)
    ) {
      console.warn(
        `[/api/generate] Director returned only ${parsedRaw.beats.length} beats for ${audioLockedSchedule.length}-slot uploaded audio (${durationNum}s, ${resolvedFormat}); expanding 1-to-1 to match audio windows...`
      );
      req.editsJob?.setProgress?.(
        'storyboard',
        `Syncing ${audioLockedSchedule.length} ${resolvedFormat} beats word-for-word to audio...`
      );
      try {
        const expandPrompt = `Your previous storyboard only generated ${parsedRaw.beats.length} beats, which breaks audio-visual sync for this ${durationNum}s uploaded audio!
You MUST output a valid Wonder Storyboard JSON containing **EXACTLY ${audioLockedSchedule.length} beats** mapped 1-to-1 to these exact spoken audio windows in "${resolvedFormat}" style:
${audioLockedSchedule
  .map((s, idx) => `- Beat ${idx + 1} [${s.start.toFixed(2)}s – ${s.end.toFixed(2)}s]: "${s.text}"`)
  .join('\n')}

TOPIC: "${cleanPrompt}"
TEMPLATE: "${resolvedFormat}"
CAST TO PRESERVE: ${JSON.stringify(parsedRaw.cast || [])}

RULES:
- Output EXACTLY ${audioLockedSchedule.length} items in \`beats[]\`. NEVER merge multiple windows into 3 acts!
- Every Beat i MUST use \`start: ${'slot.start'}\`, \`end: ${'slot.end'}\`, \`script\` = exact spoken window text, a punchy 3–5 word \`headline\`, a distinct \`visualDesc\`, character pose/action, props, and \`cameraFraming\` acting out THAT exact spoken phrase in "${resolvedFormat}" style!
- Keep fields crisp so JSON completes cleanly. Return ONLY valid JSON.`;
        const expandRes = await callUnifiedDirectorLLM({
          deps,
          role: 'wonder',
          engine,
          systemInstruction: WONDER_MASTER_SYSTEM_PROMPT,
          userPrompt: expandPrompt,
          jsonSchema: WONDER_STORYBOARD_JSON_SCHEMA,
          jsonMode: true,
          reasoningEffort: 'low',
          maxOutputTokens: 24576,
          temperature: 0.45,
          preferGemini: true,
          timeoutMs: 180000,
        });
        extraRepairUsage = addTokenUsage(extraRepairUsage, expandRes?.usage || null);
        const expandedParsed = extractJsonObject(expandRes?.text);
        if (expandedParsed && !Array.isArray(expandedParsed.beats) && Array.isArray(expandedParsed.scenes)) {
          expandedParsed.beats = expandedParsed.scenes;
        }
        if (expandedParsed && Array.isArray(expandedParsed.beats) && expandedParsed.beats.length > parsedRaw.beats.length) {
          if (!expandedParsed.cast && parsedRaw.cast) expandedParsed.cast = parsedRaw.cast;
          parsedRaw = expandedParsed;
        }
      } catch (expandErr) {
        console.warn('[/api/generate] Audio beat expansion pass warning (deterministic schedule lock will still enforce):', expandErr?.message);
      }
    }

    if (!parsedRaw || !Array.isArray(parsedRaw.beats) || parsedRaw.beats.length === 0) {
      console.warn('[/api/generate] Primary wonder attempt produced unusable JSON, running Gemini repair pass...');
      req.editsJob?.setProgress?.('storyboard', 'Refining storyboard structure...');
      try {
        const repairPrompt = `The previous storyboard response failed to parse as valid JSON. Generate a COMPLETE, clean, valid Wonder Storyboard JSON with { "title": "...", "beats": [...] } containing exactly ${targetBeatCount} contiguous beats from 0s to ${durationNum}s.
TOPIC: "${cleanPrompt}"
FORMAT: "${resolvedFormat}"
${userScript ? `SCRIPT:\n${userScript.slice(0, 4000)}\n` : ''}
Keep each beat's fields concise so the JSON is never truncated. Return ONLY valid JSON.`;
        const repairGem = await callGeminiModel({
          deps,
          systemInstruction: WONDER_MASTER_SYSTEM_PROMPT,
          userPrompt: repairPrompt,
          jsonMode: true,
          temperature: 0.4,
          maxOutputTokens: 24576,
          thinkingLevel: 'none',
          preferredModels: [process.env.PRIMARY_MODEL || 'gemini-4-hydrogen', 'gemini-4-neon', 'gemini-3.8-flash'],
          timeoutMs: 180000,
        });
        parsedRaw = extractJsonObject(repairGem?.text);
        if (parsedRaw && !Array.isArray(parsedRaw.beats) && Array.isArray(parsedRaw.scenes)) {
          parsedRaw.beats = parsedRaw.scenes;
        }
      } catch (gemRepairErr) {
        console.warn('[/api/generate] Gemini Wonder repair failed:', gemRepairErr?.message);
      }
    }

    if (!parsedRaw || !Array.isArray(parsedRaw.beats) || parsedRaw.beats.length === 0) {
      console.warn('[/api/generate] Trying OpenAI Codex Wonder repair fallback...');
      try {
        const repairRes = await callOpenAICodexModel({
          systemInstruction: WONDER_MASTER_SYSTEM_PROMPT,
          userPrompt: `The previous response failed to parse as valid JSON. Convert this topic and visual direction into a valid Wonder Storyboard JSON with { "title": "...", "beats": [...] }:
TOPIC: "${cleanPrompt}"
FORMAT: "${resolvedFormat}"
RAW OUTPUT:
${(llmResult?.text || userDirectorPrompt).slice(0, 14000)}`,
          jsonMode: true,
          timeoutMs: 60000,
        });
        parsedRaw = extractJsonObject(repairRes?.text);
        if (parsedRaw && !Array.isArray(parsedRaw.beats) && Array.isArray(parsedRaw.scenes)) {
          parsedRaw.beats = parsedRaw.scenes;
        }
      } catch (repairErr) {
        console.warn('[/api/generate] Secondary Wonder repair failed:', repairErr?.message);
      }
    }

    if (!parsedRaw || !Array.isArray(parsedRaw.beats) || parsedRaw.beats.length === 0) {
      const parseErrMsg = llmResult?.text
        ? `Hydrogen director did not return valid storyboard scenes. Model output preview: ${llmResult.text.slice(0, 300)}`
        : 'Hydrogen director returned an empty storyboard response.';
      console.error('[/api/generate]', parseErrMsg);
      return res.status(500).json({
        success: false,
        error: parseErrMsg,
        modelUsed: llmResult?.modelUsed || process.env.PRIMARY_MODEL || 'gemini-4-hydrogen',
      });
    }
    const validatedStoryboard = normalizeWonderStoryboard(parsedRaw, {
      durationNum,
      formatUsed: resolvedFormat,
      prompt: `${cleanPrompt}\n${userScript || ''}\n${groundedSourceCorpus || ''}`,
      aspectRatio,
      singleSceneMode: isExplicitSingleScene,
      soundEffectsEnabled: sfxRequested,
      characterBible: isCleanEditorialOrNoDecor ? null : characterDeepCheck,
      audioLockedSchedule,
    });
    if (characterDeepCheck && !validatedStoryboard.characterBible) {
      validatedStoryboard.characterBible = characterDeepCheck;
    }
    if (audioLockedSchedule.length > 0 && Array.isArray(validatedStoryboard.beats) && validatedStoryboard.beats.length > 0) {
      validatedStoryboard.audioSynced = true;
      if (audioWords.length > 0) {
        validatedStoryboard.audioWords = audioWords;
      }
      validatedStoryboard.beats = validatedStoryboard.beats.map((b, idx) => {
        const slot = audioLockedSchedule[Math.min(idx, audioLockedSchedule.length - 1)];
        const dur = +Math.max(0.5, slot.end - slot.start).toFixed(2);
        const wordsForBeat = Array.isArray(slot.words) && slot.words.length > 0
          ? slot.words
          : Array.isArray(b.words) && b.words.length > 0
            ? b.words
            : sliceWordsForWindow(slot.start, slot.end, slot.text || b.script);
        return {
          ...b,
          start: slot.start,
          end: slot.end,
          durNum: dur,
          duration: `${dur}s`,
          script: slot.text || b.script,
          ...(wordsForBeat.length > 0 ? { words: wordsForBeat } : {}),
        };
      });
    }
    if (!sfxRequested && Array.isArray(validatedStoryboard.beats)) {
      validatedStoryboard.beats = validatedStoryboard.beats.map((b) => ({
        ...b,
        sound: '',
        sfxCues: [],
      }));
      if (validatedStoryboard.cueSheet) validatedStoryboard.cueSheet = [];
      if (validatedStoryboard.cues) validatedStoryboard.cues = [];
      if (validatedStoryboard.timeline && typeof validatedStoryboard.timeline === 'object') {
        validatedStoryboard.timeline.sfxCues = [];
      }
      validatedStoryboard.soundEffectsEnabled = false;
    }
    if (isFreeformCustomStyle) {
      validatedStoryboard.customStyleMode = true;
      if (customStyle) {
        validatedStoryboard.customStyle = customStyle;
        if (customStyle.palette && typeof customStyle.palette === 'object') {
          validatedStoryboard.theme = {
            ...(validatedStoryboard.theme || {}),
            name: customStyle.name || validatedStoryboard.theme?.name || 'Custom Style',
            ...(customStyle.palette.bg ? { bg: customStyle.palette.bg } : {}),
            ...(customStyle.palette.paper ? { paper: customStyle.palette.paper } : {}),
            ...(customStyle.palette.ink ? { ink: customStyle.palette.ink } : {}),
            ...(customStyle.palette.accent ? { accent: customStyle.palette.accent } : {}),
            ...(customStyle.palette.secondary ? { secondary: customStyle.palette.secondary } : {}),
          };
        }
      }
    }
    if (isExplicitSingleScene && !hasUserScript && Array.isArray(validatedStoryboard.beats)) {
      validatedStoryboard.singleSceneMode = true;
      validatedStoryboard.beats = validatedStoryboard.beats.map((b) => ({
        ...b,
        headline: '',
        script: '',
      }));
    }

    // Update Z Animator persistent memory with this generation & any learned rules
    recordZAnimatorGeneration({
      prompt: cleanPrompt,
      format: resolvedFormat,
      engine,
      modelUsed: llmResult.modelUsed,
      hasReferenceImage: Boolean(referenceImage),
      hasAudio: Boolean(voiceEnabled || voiceoverEnabled),
      referenceAnalysis: aiDecision?.referenceAnalysis || '',
    });

    // Token accounting for this planning stage + durable generation log
    const baseTokenUsage =
      llmResult.usage ||
      buildTokenUsage({
        systemInstruction: WONDER_MASTER_SYSTEM_PROMPT,
        userPrompt: userDirectorPrompt,
        outputText: llmResult.text || '',
      });
    const tokenUsage = extraRepairUsage ? addTokenUsage(baseTokenUsage, extraRepairUsage) : baseTokenUsage;
    const costBreakdown = calculateVertexShortsCost({
      model: llmResult.modelUsed || process.env.PRIMARY_MODEL || 'gemini-4-hydrogen',
      inputTokens: tokenUsage?.promptTokens || 0,
      outputTokens: tokenUsage?.completionTokens || 0,
      cachedTokens: tokenUsage?.cachedTokens || 0,
      asrSeconds: hasUploadedAudio ? durationNum : 0,
      marginMultiplier: Z_STUDIO_MARGIN_MULTIPLIER,
      minShorts: 1,
    });
    const generationLogId = await logGenerationLog(deps, {
      req,
      engine,
      stage: 'planning',
      tokenUsage,
      credits: costBreakdown.shortsDeducted,
      status: 'ready',
      topic: cleanPrompt,
    });

    return res.json({
      success: true,
      data: {
        topic: cleanPrompt,
        format: resolvedFormat,
        aiDecision,
        timing: `${durationNum}s`,
        voice,
        voiceEnabled: Boolean(voiceEnabled || voiceoverEnabled),
        theme: validatedStoryboard.theme,
        beats: validatedStoryboard.beats,
        storyboard: validatedStoryboard,
        characterBible: characterDeepCheck,
        modelUsed: llmResult.modelUsed,
        provider: llmResult.provider,
        grounding: llmResult.groundingMetadata || null,
        urlContext: llmResult.urlContextMetadata || null,
        tokenUsage,
        costBreakdown,
        shortsCharged: costBreakdown.shortsDeducted,
        generationLogId,
        zAnimator: {
          activeSkills: zBrain.activeSkillNames,
          totalSkillsIndexed: zBrain.totalSkillsIndexed,
          learnedRulesCount: zBrain.learnedRulesCount,
        },
      },
    });
  } catch (err) {
    console.error('[/api/generate] Error:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Storyboard generation failed',
    });
  }
}

/**
 * POST /api/code (Stage 2 — Gemini 4 Hydrogen Animation Engineer)
 */
export async function handleGenerateSparkCode(req, res, deps = {}) {
  try {
    const {
      storyboard = null,
      beats: rawBeats = [],
      duration = 15,
      timing = '15s',
      format = 'paperCard',
      engine = 'spark',
      provider = null,
      model = null,
      topic = '',
      theme = null,
      referenceImage = null,
      referenceFrames = [],
      preferGemini = false,
    } = req.body || {};
    const validCodeRefFrames = Array.isArray(referenceFrames)
      ? referenceFrames.filter((f) => typeof f === 'string' && f.startsWith('data:image/')).slice(0, 4)
      : [];

    const resolvedEngine = provider ? provider.toLowerCase() : engine;

    const durationNum = +Math.max(4, Math.min(60, Number(duration) || parseInt(String(timing).replace(/\D/g, ''), 10) || 15)).toFixed(2);
    const resolvedFormat =
      format && format !== 'auto'
        ? format
        : storyboard?.format && storyboard.format !== 'auto'
        ? storyboard.format
        : pickSmartFormat(topic || storyboard?.title || '');

    const activeTheme =
      theme ||
      storyboard?.theme ||
      PIPELINE_A_TEMPLATES[resolvedFormat] ||
      PIPELINE_A_TEMPLATES.paperCard;

    const formatDirection = FORMAT_DIRECTIONS[resolvedFormat] || FORMAT_DIRECTIONS.paperCard;
    const rawCodeAudioWords = Array.isArray(req.body?.audioWords) && req.body.audioWords.length > 0
      ? req.body.audioWords
      : Array.isArray(storyboard?.audioWords)
        ? storyboard.audioWords
        : [];
    const cleanCodeAudioWords = rawCodeAudioWords
      .map((w) => ({
        word: String(w?.word || w?.text || '').trim(),
        start: Math.max(0, +Number(w?.start || 0).toFixed(3)),
        end: Math.min(durationNum, +Number(w?.end || 0).toFixed(3)),
      }))
      .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end) && w.end >= w.start);
    const inputBeatsList = Array.isArray(rawBeats) && rawBeats.length > 0 ? rawBeats : storyboard?.beats || [];
    const isAudioSyncedCode = Boolean(storyboard?.audioSynced || req.body?.hasUploadedAudio || cleanCodeAudioWords.length > 0);
    const beats = inputBeatsList.map((b) => {
      if (Array.isArray(b?.words) && b.words.length > 0) return b;
      if (!isAudioSyncedCode) return b;
      const bStart = Math.max(0, Number(b?.start) || 0);
      const bEnd = Math.max(bStart + 0.3, Number(b?.end) || durationNum);
      if (cleanCodeAudioWords.length > 0) {
        const sliced = cleanCodeAudioWords
          .filter((w) => {
            const mid = (w.start + w.end) / 2;
            return mid >= bStart - 0.04 && mid <= bEnd + 0.04;
          })
          .map((w) => ({
            word: w.word,
            start: +Math.max(bStart, Math.min(bEnd, w.start)).toFixed(3),
            end: +Math.max(bStart, Math.min(bEnd, w.end)).toFixed(3),
          }));
        if (sliced.length > 0) return { ...b, words: sliced };
      }
      const toks = String(b?.script || '').trim().split(/\s+/).filter(Boolean);
      if (!toks.length) return b;
      const step = (bEnd - bStart) / toks.length;
      return {
        ...b,
        words: toks.map((tok, wi) => ({
          word: tok,
          start: +(bStart + wi * step).toFixed(3),
          end: +(bStart + (wi + 1) * step).toFixed(3),
        })),
      };
    });

    // Only use the static locked template engine if explicitly requested via PIPELINE_A_TEMPLATE_FIRST=true or templateFirst: true.
    // By default, run Gemini 4 Hydrogen code synthesis so bespoke characters and scenes are generated for every template (including toon3d).
    const templateFirst =
      process.env.PIPELINE_A_TEMPLATE_FIRST === 'true' ||
      Boolean(req.body?.templateFirst);
    if (templateFirst) {
      const built = buildPipelineATemplateCode({
        storyboard,
        beats,
        format: resolvedFormat,
        duration: durationNum,
        sourceText: topic || '',
      });
      const qa = runPipelineAQA({ storyboard: built.storyboard, code: built.code, duration: durationNum });
      if (!qa.passed) {
        return res.status(422).json({
          success: false,
          code: 'PIPELINE_A_QA_FAILED',
          error: 'Generated reel failed Pipeline A QA. Adjust the storyboard and retry.',
          qa,
        });
      }
      const generationLogId = await logGenerationLog(deps, {
        req,
        engine,
        stage: 'creating',
        tokenUsage: null,
        status: 'ready',
        topic: topic || storyboard?.title || '',
      });
      return res.json({
        success: true,
        data: {
          code: built.code,
          reelHtml: built.reelHtml,
          model: 'pipeline-a-template-engine-v2',
          modelUsed: 'pipeline-a-template-engine-v2',
          format: built.storyboard.format,
          storyboard: built.storyboard,
          palette: built.storyboard.palette,
          timeline: built.storyboard.timeline,
          cueSheet: built.storyboard.cueSheet,
          cues: built.storyboard.cues,
          captionsSrt: built.storyboard.captionsSrt,
          claims: built.storyboard.claims,
          analysis: built.storyboard.analysis,
          contentHash: built.storyboard.contentHash,
          qa,
          generationLogId,
        },
      });
    }

    const fullCodeSkillQuery = [
      topic,
      storyboard?.title,
      req.body?.userScript,
      ...beats.slice(0, 8).map((b) => `${b?.headline || ''} ${b?.script || ''}`),
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 2000);
    const zBrainCode = buildZAnimatorPromptContext({
      prompt: fullCodeSkillQuery || 'Motion Reel',
      format: resolvedFormat,
      hasReferenceImage: Boolean(referenceImage || validCodeRefFrames.length),
      hasAudio: Boolean(isAudioSyncedCode || req.body?.voiceEnabled),
    });

    // Pre-warm the scale-to-zero GPU render worker while the LLM writes the animation TSX (~20–35s head start)
    warmGpuWorker();

    const isEditorialNoCharFormat =
      resolvedFormat === 'newsroom' ||
      resolvedFormat === 'minimal' ||
      req.body?.customStyle?.decorativePolicy === 'none';

    // Stage 1 (/api/generate) already runs deepResearchCharacterAndWorld and stores either an
    // object or explicit `null` on `storyboard.characterBible`. Only run research here when
    // `/api/code` was called standalone without a Stage-1 storyboard check (saves 4–9s).
    const stage1AlreadyCheckedCharacter = Boolean(
      storyboard && typeof storyboard === 'object' && Object.prototype.hasOwnProperty.call(storyboard, 'characterBible')
    );
    const hasExistingCharacterBible = Boolean(
      storyboard?.characterBible && typeof storyboard.characterBible === 'object'
    );
    const characterBible = hasExistingCharacterBible
      ? storyboard.characterBible
      : (isEditorialNoCharFormat || stage1AlreadyCheckedCharacter)
      ? null
      : await deepResearchCharacterAndWorld({
          deps,
          prompt: topic || storyboard?.title || '',
          userScript: req.body?.userScript || '',
          format: resolvedFormat,
          referenceImageDataUri: referenceImage,
        });

    const isExplicitSingleSceneCode = Boolean(
      beats.length <= 1 &&
        (durationNum <= 5 ||
          storyboard?.singleSceneMode ||
          storyboard?.singleScene ||
          (durationNum <= 10 && !beats[0]?.script && !beats[0]?.headline))
    );

    const isCustomStyleCode = Boolean(
      req.body?.customStyleMode ||
      storyboard?.customStyleMode ||
      req.body?.customStyle ||
      storyboard?.customStyle
    );
    const activeCustomStyle = req.body?.customStyle || storyboard?.customStyle || null;
    const needsThreeJsContract =
      ['motion3d', 'appleKeynote', 'logo3d', 'gourmetDish', 'mascot3d', 'deviceMockup3d'].includes(resolvedFormat) ||
      String(activeCustomStyle?.renderEngine || '').toLowerCase() === 'threejs' ||
      (isCustomStyleCode && /\b(three\.?js|webgl|3d\s+(?:scene|world|model|product|camera|orbit|room|city|planet|character|motion|render|diorama|isometric))\b/i.test(`${topic || ''} ${activeCustomStyle?.artDirection || ''}`));

    const userCodePrompt = `Compile this Wonder Storyboard into a complete, self-contained, studio-grade 60fps React/TSX component (\`export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number })\`). Choose React HTML/CSS, SVG, Canvas, or Three.js as best serves the selected template and skill. Three.js is available both via \`import * as THREE from 'three'\` and browser global \`window.THREE\`. Return TSX only.

TOPIC / USER PROMPT: "${topic || storyboard?.title || 'Motion Reel'}"
TOTAL DURATION: ${durationNum} seconds
MODE: ${isExplicitSingleSceneCode ? `PURE CONTINUOUS SCENE ANIMATION (1 single continuous visual world from 0s to ${durationNum}s)` : `MULTI-BEAT STORY REEL (${beats.length} beats across ${durationNum}s)`}
${isCustomStyleCode ? `FREEFORM CUSTOM STYLE MODE (NO PRESET TEMPLATE LOCK — HONOR USER'S CUSTOM STYLE 100%):
- Style Name: "${activeCustomStyle?.name || 'Bespoke Prompt Style'}"
- Preferred Render Engine: ${activeCustomStyle?.renderEngine || (needsThreeJsContract ? 'threejs' : 'hybrid')}
- Custom Art Direction: ${activeCustomStyle?.artDirection || 'Build 100% faithfully to the exact visual aesthetic, medium, textures, lighting, and characters described in the user prompt and storyboard.'}
- Custom Typography & Dialogue: ${activeCustomStyle?.typography || 'Match the prompt aesthetic; display spoken dialogue & captions cleanly synced to currentTime.'}
- Custom Motion Physics: ${activeCustomStyle?.motionPhysics || 'Smooth 60fps deterministic motion driven purely by currentTime.'}
THEME PALETTE (DERIVED FROM USER'S CUSTOM STYLE):
${JSON.stringify(activeTheme, null, 2)}` : `STRICT VISUAL TEMPLATE: "${resolvedFormat}" (${activeTheme.name})
THEME PALETTE:
${JSON.stringify(activeTheme, null, 2)}

${formatDirection}`}
${needsThreeJsContract ? `\n${resolvedFormat === 'motion3d' ? buildMotion3dPromptContext(topic || storyboard?.title || '', durationNum) : ''}\n
================================================================================
MANDATORY THREE.JS WEBGL 3D ENGINE CONTRACT:
================================================================================
- You MUST render the primary 3D world using **Three.js** (\`import * as THREE from 'three'\` or \`const THREE = (window as any).THREE;\` — both map directly to the pre-loaded Three.js runtime).
- Initialize ONE persistent \`THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })\` inside a \`useRef\` on mount, sized to \`390x693\` with \`setPixelRatio(Math.min(2, window.devicePixelRatio || 1))\` (full-bleed \`width: '100%', height: '100%'\`), and dispose it cleanly on unmount.
- NEVER use \`requestAnimationFrame\`, \`setInterval\`, or \`Date.now()\` inside the component! Drive ALL 3D object transforms, camera position/lookAt, light intensity, particle positions, and beat transitions deterministically inside \`useEffect(() => { ... renderer.render(scene, camera); }, [currentTime]);\`.
- Build real sculpted 3D meshes (\`CylinderGeometry\`, \`SphereGeometry\`, \`TorusGeometry\`, \`BoxGeometry\`, \`LatheGeometry\`, \`ExtrudeGeometry\`, \`InstancedMesh\`/\`Points\`) with PBR \`MeshStandardMaterial\` / \`MeshPhysicalMaterial\` (metalness, roughness, emissive accents) + 3-point studio + colored rim lighting matching the prompt and each beat's \`palettePreset\`.
- Vary the 3D camera choreography & active 3D hero props per beat (\`activeIdx\`) synced to \`currentTime\`, with crisp 2D kinetic typography / captions layered cleanly in an absolute overlay \`<div>\` above the WebGL \`<canvas>\`.
================================================================================\n` : ''}
${zBrainCode.promptBlock}
${characterBible ? `
================================================================================
CRITICAL GROUNDED CHARACTER, PROPERTY & LOCATION BLUEPRINT TO CONSTRUCT IN SVG, CSS, CANVAS, OR THREE.JS:
================================================================================
- Subject / Character: ${characterBible.characterName || 'Hero Subject'} (${characterBible.archetype || 'Iconic Figure'})
- Lore / Cultural Background: ${characterBible.culturalContext || ''}
- Physical Anatomy: ${characterBible.anatomy}
- Signature Attire, Drapery & Costume: ${characterBible.attire}
- Signature Props, Weapons & Divine Items: ${characterBible.propsAndWeapons}
- Location Architecture, Terrain & Sky: ${characterBible.environment}
- ${resolvedFormat.toUpperCase()} SVG Construction Recipe: ${characterBible.formatSculptGuide}

MANDATORY TEMPLATE-NATIVE SUBJECT ILLUSTRATION LAW:
Construct the character, props, and world 100% natively inside the "${resolvedFormat}" visual style while preserving every single character trait, color, outfit, accessory, and prop above! (e.g., if "${resolvedFormat}" is "stickman", build an expressive articulated stickman rig on the parchment stage tinted/adorned with those exact colors, crown/hair, and props; if "toon3d", build a cel-shaded 3D cartoon character; if "clay3d", build a sculpted plasticine clay character; if "paperCut", build layered shadowbox paper cutouts — NEVER draw a lazy nameless placeholder!)
================================================================================` : ''}

STORYBOARD LOCKED CAST (KEEP IDENTITIES CONSISTENT ACROSS CUTS):
${JSON.stringify(storyboard?.cast || [], null, 2)}

STORYBOARD SCENE & VISUAL ELEMENTS TO RENDER:
${JSON.stringify(beats, null, 2)}

CRITICAL Z ANIMATOR CHOREOGRAPHY INSTRUCTIONS FOR THIS "${resolvedFormat}" ANIMATION:
0. **${isCustomStyleCode ? 'USER PROMPT STYLE INSTRUCTIONS (HIGHEST PRIORITY)' : 'SELECTED TEMPLATE + USER PROMPT + CHARACTER SHEET FUSION (HIGHEST PRIORITY)'}**: ${
  isCustomStyleCode
    ? `Honor every explicit style, color, lighting, character, prop, and mood detail in "${topic || storyboard?.title || ''}" directly in your JSX/SVG palette, materials, and rendering.`
    : `Keep the selected "${resolvedFormat}" visual template craft, materials, lighting, and motion style locked, AND build EVERY specific character, costume, color, prop, object, setting, and story detail from "${topic || storyboard?.title || ''}" and the Character Blueprint above inside that "${resolvedFormat}" style!`
}
${isAudioSyncedCode ? `0b. **ALL-TEMPLATE UPLOADED AUDIO & WORD-TO-WORD SCENE-SYNC LAW (MANDATORY ACROSS ALL ${beats.length} BEATS)**:
   - This animation plays over a user-uploaded audio track (${durationNum}s, ${beats.length} phrase-synced beats). **NEVER** collapse ${beats.length} beats into 2–3 acts! Render ALL ${beats.length} distinct beat scenes switching strictly at \`beats[i].start\` → \`beats[i].end\` driven by \`currentTime\`.
   - **EXACT WORD-TO-WORD MICRO-CHOREOGRAPHY (\`activeBeat.words\`)**: Every beat includes \`words: [{ word, start, end }]\` with exact spoken word timestamps. Compute:
     \`const beatWords = Array.isArray(activeBeat.words) ? activeBeat.words : [];\`
     \`const activeWordIdx = beatWords.findIndex((w, wi) => currentTime >= w.start && (currentTime < w.end || wi === beatWords.length - 1));\`
     \`const spokenWordCount = beatWords.filter((w) => currentTime >= w.start).length;\`
     Use \`activeWordIdx\` and \`spokenWordCount\` to drive **word-by-word visual reactivity** inside every template:
     • Character gestures, stickman arm/head/mouth articulation, facial expression pulses, prop pops, counters, diagram/chart ticks, and highlighter sweeps step dynamically in sync with each spoken word!
     • For templates with skill-native on-screen headlines, keyword pills, or single-word captions (\`stickman\` top 2-line punchline, \`clay3d\` pill keyword, \`fable_cutout_story\` single-word caption, \`paperCard\`/\`vox\` highlighter sweep, etc.), reveal or highlight words progressively using \`spokenWordCount\` / \`activeWordIdx\` so text and action land on the exact spoken word!
   - For on-screen text, follow ONLY the selected "${resolvedFormat}" skill's native typography — do NOT force an extra narration subtitle/caption box over the animation unless the user explicitly asked for captions or the template skill calls for it!` : ''}
1. Fill 100% of the 9:16 viewport edge-to-edge (no small inner phone box or wrapper!).
${
  resolvedFormat === 'newsroom' ||
  activeCustomStyle?.decorativePolicy === 'none' ||
  /\b(no\s+decorative\s+effects?|clean\s+newsroom|broadsheet|print\s+edition)\b/i.test(`${topic || ''} ${storyboard?.title || ''}`)
    ? `1b. **CLEAN NEWSROOM PRINT ARCHITECTURE (STRICT EDITORIAL RESTRAINT — ZERO DECORATIVE EFFECTS)**:
    - **DO NOT** draw skies, mountains, trees, fantasy cast crowds, glowing halos, or floating particles!
    - Render an authentic, museum-grade editorial print design on off-white newsprint (\`#F7F4EB\`), crisp ivory broadsheet cards (\`#FFFDF9\`), carbon ink (\`#171614\`), and deep crimson press accent (\`#B91C1C\`) with serif headlines (\`'Playfair Display', 'Instrument Serif', Georgia, serif\`) and clean sans-serif body (\`'Inter', sans-serif\`):
      • **Newspaper Broadsheet Beats**: Full-bleed printed newspaper page with authentic masthead (e.g. \`人民日报\` + date visible), crimson double rules, multi-column print lines, and smooth slow deterministic pan/zoom onto the featured headline with an animated translucent crimson highlight bar (\`rgba(185,28,28,0.16)\`).
      • **Title & Central Thesis Beats**: Crisp off-white editorial title card displaying the English headline translation in large serif type, with the one-sentence central point revealed cleanly beneath it in sans-serif type.
      • **Sequential Key Fact Beats + Linking Arrows**: Clean structured fact cards displaying ONLY exact numbers/dates/names from \`BEATS\`, clean 2px minimal stroke icons, and an animated crimson SVG arrow graphic (\`#B91C1C\`) linking Fact 1 → Fact 2 → Fact 3 in order.
      • **Closing Attribution Beat**: Smooth fade to a clean closing card showing the exact source and date (e.g. \`"Source: People's Daily, 19 November 2026"\`).`
    : resolvedFormat === 'fable_cutout_story'
    ? `1b. **MANDATORY 5-LAYER FABLE CUTOUT DEPTH STACK & 6–8 VISUAL ELEMENTS PER BEAT**:
    - Layer 1 (Sky + Celestial Halo): Dynamic sky gradient honoring each beat's \`palettePreset\` (\`morning_pastoral\`, \`night_tragedy\`, \`stormy_maritime\`, \`feudal_noir\`, \`dusk_betrayal\`, \`dawn_redemption\`, or custom tokens) + glowing sun/moon halo, mist, stars, or clouds.
    - Layer 2 (Ghosted Far Backdrop): Low-opacity distant hills, spires, villages, or skyline ridges (0.25–0.45 opacity) moving with subtle parallax.
    - Layer 3 (Detailed Midground Set Pieces): Rich architectural & natural set pieces (trees, walls, bridges, ships, cobblestones, lanterns, ground terrain).
    - Layer 4 (Varied Cast + Micro-Detailed Props): Keep locked \`cast[]\` identities consistent across cuts; draw 3–6 varied cast figures when scenes call for a cast/crowd with crisp light hairline outlines (\`#DCDAD2\`–\`#EAE8E0\`, \`1.2–2.2px\`) and story props with micro-details.
    - Layer 5 (Foreground Framing + Centered Single-Word Captions): Outer-edge silhouettes (branches, reeds, arches, particles) + centered single-word kinetic captions synced to \`currentTime\` (unless pure single-scene / caption-free mode).`
    : `1b. **MANDATORY MULTI-LAYER TEMPLATE-AUTHENTIC DEPTH & CHARACTER ADAPTATION**:
    - Keep 100% of the "${resolvedFormat}" template's authentic stage, palette, outlines, shading, and motion physics (do NOT overwrite "${resolvedFormat}"'s palette with dark noir presets!).
    - Build 4–5 rich depth planes native to "${resolvedFormat}": (1) authentic "${resolvedFormat}" background/sky/parchment stage, (2) distant horizon/context parallax layer, (3) story-specific midground environment & props, (4) locked \`cast[]\` hero/characters adapted natively into "${resolvedFormat}" style WITH every requested character color, skin tint, headwear/crown, garment, and prop, changing pose & action on EVERY beat, and (5) foreground accents + ONLY the text/labels specified by the "${resolvedFormat}" skill (never a forced subtitle box covering the artwork).`
}
2. **STRICT ZERO TECHNICAL / META TEXT OVERLAY LAW**:
   - **NEVER** render any technical, algorithmic, template, or timing text on screen! Specifically, **NEVER** render \`"60 FPS"\`, \`"30 FPS"\`, \`"FBM"\`, \`"FBM × 3"\`, \`"mulberry32"\`, \`"ORGANIC SURFACE"\`, \`"PARALLAX 1.3x"\`, \`"SEED // ..."\`, \`"PHASE"\`, \`"TELEMETRY"\`, \`"SCENE 01"\`, \`"01 / HOOK"\`, \`"BEAT 1"\`, template names (\`"Clay 3D"\`, \`"Procedural"\`, \`"Paper-Cut"\`, etc.), or time counters (\`"0.0s / 5.0s"\`) anywhere in the JSX or SVG!
${
  isExplicitSingleSceneCode
    ? `3. **SINGLE CONTINUOUS SCENE ANIMATION LAW (${durationNum}s) — 100% PURE VISUAL WORLD, ZERO CAPTIONS**:
   - **ZERO TEXT / CAPTIONS / HEADLINES**: Do NOT render ANY caption box, subtitle bar, headline text, or narration text anywhere on the screen! This is a pure visual animation.
   - Render **ONE continuous, living, full-screen animated world** from \`0s\` to \`${durationNum}s\` that directly illustrates "${topic || storyboard?.title || beats[0]?.visualDesc}":
     • **Main Character / Vehicle / Subject**: Construct the hero subject in rich, recognizable detail with articulated parts, layered materials, and expressive motion. Choose SVG/CSS/Canvas or Three.js to suit the selected style.
     • **Environment, Sky, Water/Terrain & Colors**: Build 4 to 6 full-bleed depth layers with gradients, atmospheric perspective, lighting, and color matched to the prompt.
     • **Continuous 60fps Motion**: Drive every limb, wave, rotation, drift, and parallax smoothly from \`currentTime\` across the entire ${durationNum} seconds!`
    : `3. **MULTI-BEAT STORY REEL ARCHITECTURE (${beats.length} BEATS ACROSS ${durationNum}s) — RENDER ALL BEATS**:
   - Embed the complete \`BEATS\` array with shot \`layout\`, \`visualDesc\`, \`palettePreset\`, \`castIds\`, \`cameraFraming\`, \`words\`, \`motionBeats\`, \`camera\`, and \`transition\`:
     \`const BEATS = ${JSON.stringify(beats.map((b) => ({ id: b.id, start: b.start, end: b.end, headline: b.headline, script: b.script, layout: b.layout || 'establishing-world', visualDesc: b.visualDesc || '', ...(Array.isArray(b.words) && b.words.length ? { words: b.words } : {}), palettePreset: b.palettePreset || 'morning_pastoral', ...(b.paletteTokens ? { paletteTokens: b.paletteTokens } : {}), castIds: b.castIds || [], cameraFraming: b.cameraFraming || 'Wide', heroKey: b.heroKey || '', world: b.world || '', props: b.props || [], camera: b.camera || 'static-lock', transition: b.transition || 'cross-dissolve', motionBeats: b.motionBeats || [] })), null, 2)};\`
   - **EXPLICIT HYDROGEN PLAYBACK RULE**:
     Schedule every beat at \`shotStart + beat.startSec\`. Start each action from the previous beat’s end state. Keep future reveals hidden until their cue. This prevents all the details from appearing in the first second.
     • For each motion beat in \`activeBeat.motionBeats\`: compute \`const mbTime = (activeBeat.start || 0) + mb.startSec; const isRevealed = currentTime >= mbTime;\`.
     • Keep future reveals hidden until their cue: elements not yet reached must remain hidden (\`opacity: 0\`).
     • Start each action from the previous beat's end state: once revealed, carry forward its \`endState\` so visual progress builds accumulatively through the shot!
   - **CLAY HERO LAW (clay3d)**: Each beat carries \`heroKey\`, \`world\` and \`props[]\` as identity hints. Build a BESPOKE, richly-detailed clay scene for EACH beat — change the hero subject, its action/pose, the environment and composition, props, and camera framing per beat so every beat feels like a new hand-crafted diorama, not the same stage with an icon swapped. A \`switch (activeBeat.heroKey)\` or per-beat scene groups are good ways to organise this, but the priority is visual richness and variety: multi-part articulated heroes (20–40 paths), layered worlds, and beat-specific action. NEVER draw the same generic blob character for every beat.
   - **TOON 3D STORY LAW (toon3d)**: Render ONE single root full-bleed \`<svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>\` filling 100% of the 9:16 viewport edge-to-edge (NEVER a small inner box or 25% scaled frame). Build a BESPOKE cel-shaded 3D toon scene for EACH beat (\`switch (activeIdx)\`) that illustrates the user's exact topic, characters, vehicles, creatures, and story actions with 3-step cel-shading gradients (\`lit -> mid -> shadow\`), \`#1B1330\` dark violet ink outlines (\`strokeWidth="10"\`), 3 distant parallax mountain/horizon ridges (\`y ≈ 980, 1120, 1260\`), flanking midground props placed strictly on the outer left/right edges (\`x < 240\` or \`x > 840\`) so NOTHING blocks the hero in the center stage (\`x: 320..760\`), and a DIFFERENT 3D camera move on every beat (\`parallax_truck\`, \`dolly\`, \`crane\`, \`orbit\`, \`track\`). In \`toon3d\`, do NOT render intrusive bottom caption pills or large text boxes blocking the 3D characters/world unless the user explicitly asked for captions!
   - Compute \`activeIdx\` from \`currentTime\`:
     \`const activeIdx = Math.max(0, BEATS.findIndex((b, i) => currentTime >= b.start && (currentTime < b.end || i === BEATS.length - 1)));\`
     \`const activeBeat = BEATS[activeIdx] || BEATS[0];\`
     \`const beatDur = Math.max(0.5, (activeBeat.end || ${durationNum}) - (activeBeat.start || 0));\`
     \`const localT = Math.max(0, currentTime - (activeBeat.start || 0));\`
     \`const progress = Math.min(1, Math.max(0, localT / beatDur));\`
   - **VISUAL SCENE PROGRESSION & SHOT ARCHETYPE CYCLING ACROSS ALL ${beats.length} BEATS — ZERO SINGLE-CARD / SINGLE-FRAME REPETITION**:
     For EVERY beat (${beats.length} beats total), NEVER keep one persistent centered card, one unchanging room/horizon, or one fixed character on the left while only swapping a small prop or text on the right!
     You MUST implement an explicit multi-scene dispatcher (\`switch (activeIdx)\` with dedicated \`<Beat0Scene /> .. <Beat${Math.max(1, beats.length - 1)}Scene />\` components, OR >= 5 genuinely distinct template-native **Scene Archetype Components** matching \`activeBeat.layout\`: \`establishing-world\`, \`close-up-focal\`, \`split-contrast\`, \`animated-mechanism\`, \`tilted-cascade\`, \`climax-transformation\`) so consecutive beats look like completely fresh cinema cuts / motion-design plates with distinct stage layouts, camera framing, background geometry, character poses, and live animated diagrams/props!
   - **CINEMATIC CAMERA & CLEAN MASKING TRANSITIONS (HONOR \`beat.camera\` & \`beat.transition\`)**:
     - Apply \`beat.camera\` smoothly to the scene container using \`t = clamp((currentTime - beat.start) / Math.max(0.1, beat.end - beat.start), 0, 1)\` and \`easeOutCubic(t)\`:
       * \`auto-zoom-in\`: \`scale(1 -> 1.12)\`
       * \`zoom-out\`: \`scale(1.14 -> 1.0)\`
       * \`parallax-drift\`: background \`translateX(-18 -> +18)\`, mid \`translateX(-8 -> +8)\`, foreground \`translateX(+12 -> -12)\`
       * \`pan-left\` / \`pan-right\`: smooth horizontal \`translateX\` (\`±28px\`) with slight \`scale(1.06)\`
       * \`tilt-up\` / \`tilt-down\`: smooth vertical \`translateY\` (\`±28px\`) with slight \`scale(1.06)\`
       * \`handheld-breathe\`: subtle organic sine-wave drift \`translate(sin(t*5)*3, cos(t*4)*2.5)\`
       * \`whip-pan\`: fast ease-out horizontal sweep in the first \`0.25s\` of the beat
       * \`static-lock\`: \`scale(1)\` locked frame (use when clarity/diagram reading is needed).
     - Apply \`beat.transition\` cleanly across the first \`0.28s\` of each beat (no jarring or awkward cuts):
       * \`mask-iris-reveal\`: CSS \`clipPath: circle(\${p * 150}% at 50% 50%)\`
       * \`mask-wipe-slide\`: CSS \`clipPath: inset(0 \${(1 - p) * 100}% 0 0)\` (or vertical wipe)
       * \`zoom-through\`: quick scale \`0.92 -> 1.0\` + opacity \`0 -> 1\`
       * \`cross-dissolve\`: smooth opacity \`0 -> 1\`
       * \`match-cut\`: instant clean cut (\`opacity: 1\`) preserving focal position.
   - **CONTINUOUS STORY MOTION & 3-PHASE BEAT CHOREOGRAPHY (NEVER STATIC/FROZEN FOR 5 TO 8 SECONDS)**:
     A shot may last 5–10 seconds. When narration continues, the visual scene MUST evolve every 3 to 5 seconds! Do NOT leave the camera or character in a frozen pose while words are spoken!
     Every beat (lasting 3 to 5+ seconds) MUST remain dynamically active and evolving across 3 narrative phases:
     • Phase 1 (Entrance 0%–25% / 0–1.0s): Subject and backdrop enter with spring overshoot (\`easeOutBack(clamp(localT / 0.45, 0, 1))\`) and kinetic headline pop.
     • Phase 2 (Story Action & Continuation 25%–75% / 1.0–3.5s): As the narrator continues speaking, the character MUST perform a secondary physical action (draws weapon, moves arms, lifts prop, blinks/smiles, accelerates, or aura radiates), secondary props reveal or animate, and the camera subtly pushes in (\`transform: scale(1 + progress * 0.08)\`).
     • Phase 3 (Settle & Climax 75%–100%): Payoff locks in with glowing accents before transition.
     Drive continuous camera drift, parallax layer scrolling, cloth/wave sine physics, and particle flow smoothly at 60fps from \`currentTime\`.
   - **SKILL-FIRST TYPOGRAPHY & STRICT TEXT-INSIDE-BOX LAW (APPLIES TO ALL TEMPLATES)**:
     ${/\b(caption|captions|subtitle|subtitles|text\s+on\s+screen|with\s+subtitles|add\s+captions)\b/i.test(topic || '')
       ? `• The user explicitly requested captions/subtitles: render clean, concise captions synced to \`activeBeat.script\` in the safe lower/upper band (NEVER over a character's face/body).\n     • STRICT TEXT-INSIDE-BOX RULE: Keep ALL text strictly inside horizontal safe bounds (\`x: 90..990\` on \`1080x1920\`), wrap long lines cleanly into multi-line \`<tspan>\` elements (max 22–26 chars per line) or CSS \`maxWidth: '84%', wordBreak: 'break-word', whiteSpace: 'normal'\`, and size any background box dynamically around the wrapped text so text NEVER overflows outside its box or viewport.`
       : resolvedFormat === 'fable_cutout_story'
         ? `• Follow the \`fable_cutout_story\` skill: render crisp centered single-word kinetic narration captions synced to \`currentTime\`, strictly bounded inside safe margins (\`x: 120..960\`), never overlapping key character faces.`
         : `• **NO FORCED CAPTION / SUBTITLE BOX**: Do NOT inject a generic narration subtitle box, full-script caption card, or large text overlay covering the animation! Follow **ONLY** the selected "${resolvedFormat}" skill's own typography & placement rules:\n       - Pure visual / 3D templates (\`toon3d\`, \`procedural\`, \`motion3d\`, \`mascot3d\`, \`logo3d\`, \`deviceMockup3d\`, \`gourmetDish\`): keep the visual stage unobstructed (zero subtitle box; only skill-native title/spec/price tags where appropriate).\n       - \`stickman\`: ONLY the skill's crisp 2-line top punchline in the upper safe zone (\`y: 120..260\`) and short below-ground labels (\`y > 1400\`) / prop counters — NEVER a narration subtitle box over the stickman!\n       - \`clay3d\`: ONLY short 1–3 word keyword \`<PillCaption>\` or \`<ClayCounter>\` from the skill — never a paragraph box.\n       - Editorial / SaaS / diagram templates (\`paperCard\`, \`appleKeynote\`, \`minimal\`, \`vox\`, \`chalkboard\`, \`newsroom\`, \`glass\`, \`blackNeon\`): let the cards, UI mockups, charts, and diagrams carry the text natively — no redundant bottom subtitle box.\n     • **STRICT TEXT-INSIDE-BOX GUARDRAIL**: Whenever the skill DOES render a headline, label, or card text, keep it strictly inside horizontal safe margins (\`x: 90..990\` on \`1080x1920\`), wrap lines cleanly (\`<tspan>\` max 22–26 chars/line or CSS \`overflowWrap: 'break-word', whiteSpace: 'normal'\`), and NEVER let any text overflow outside its box, bleed off-screen, or cover a character's face/body!`}
   - STRICTLY ZERO technical/template/FPS/timer badges on screen! Only real story content!`
}
4. NEVER use \`Math.random()\`, \`Date.now()\`, \`performance.now()\`, \`setInterval\`, \`setTimeout\`, \`requestAnimationFrame\`, CSS \`@keyframes\`, or CSS \`transition:\` properties on \`currentTime\`-driven styles. All motion must be pure deterministic math of \`currentTime\`.
${beats.length >= 5 || durationNum >= 25 ? `5. **MULTI-SCENE ARCHITECTURE FOR ${beats.length}-BEAT REEL (ZERO SINGLE-CARD MONOTONY)**: Do NOT reuse one single \`Card\` / \`BackdropLayer\` container across all ${beats.length} beats! Instead, build either dedicated \`Beat0Scene .. Beat${beats.length - 1}Scene\` components OR 5–6 completely distinct "${resolvedFormat}"-native **Scene Archetype Renderers** (\`EstablishingWorldScene\`, \`CloseUpFocalScene\`, \`SplitContrastScene\`, \`AnimatedMechanismScene\`, \`TiltedCascadeScene\`, \`ClimaxPayoffScene\`) switched per beat via \`switch (activeIdx)\` / \`activeBeat.layout\`, with bespoke per-beat SVG illustrations, animated props/diagrams, and camera moves — keeping code clean and complete within output token limits!
6. Return ONLY valid, complete, syntax-checked TSX code starting with \`import React from 'react';\`.` : `5. Return ONLY valid, complete, syntax-checked TSX code starting with \`import React from 'react';\`.`}`;

    let candidateCode = '';
    let modelUsed = '';
    let lastSyntaxErr = null;
    let lastFinishReason = null;
    let totalTokenUsage = null;

    // Attempt 1: Smart Gemini Adapter (Neon / Carbon / Hydrogen / Gemini 3.1 Pro) with Vertex context caching.
    // Respect explicit UI engine override when provided (e.g. carbon, neon, hydrogen, codex, claude).
    const explicitEngineOverride = Boolean(
      provider ||
      req.body?.engineOverride ||
      ['hydrogen', 'neon', 'carbon', 'carbon_neon', 'hydrogen_carbon', 'codex', 'claude'].includes(
        String(resolvedEngine || '').toLowerCase()
      )
    );
    const isLongMultiBeat = beats.length >= 5 || durationNum >= 25;
    const codegenMaxTokens =
      durationNum > 45 ? 49152 : beats.length >= 4 || durationNum >= 18 ? 32768 : 24576;
    // Honor explicit user Thinking Depth setting (`low` | `medium` | `high`), defaulting to `low` to keep Shorts cost low.
    const requestedThinkingEffort = ['low', 'medium', 'high'].includes(
      String(req.body?.reasoningEffort || '').toLowerCase()
    )
      ? String(req.body.reasoningEffort).toLowerCase()
      : 'low';
    const codegenThinkingEffort = isExplicitSingleSceneCode ? 'low' : requestedThinkingEffort;
    req.editsJob?.setProgress?.('code', `Coding 60fps ${resolvedFormat} animation (${beats.length} scene${beats.length === 1 ? '' : 's'})...`);
    let primaryErr = null;
    try {
      const res1 = await callUnifiedDirectorLLM({
        deps,
        role: 'coder',
        engine: resolvedEngine,
        modelOverride: model || null,
        allowEngineOverride: explicitEngineOverride,
        systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
        userPrompt: validCodeRefFrames.length
          ? `${userCodePrompt}\n\nCRITICAL VISUAL REFERENCE MATCHING (${validCodeRefFrames.length} ATTACHED KEYFRAMES FROM USER'S REFERENCE VIDEO):\nSTUDY THE ATTACHED KEYFRAMES PIXEL-BY-PIXEL! Replicate their EXACT visual craft density, layout grid, color palette, typography weight, highlighter sweeps, elbow callouts, maps/charts, and surface textures — NEVER simplify to basic boxes!`
          : userCodePrompt,
        referenceImageDataUri: referenceImage,
        inlineMedia: validCodeRefFrames,
        reasoningEffort: codegenThinkingEffort,
        maxOutputTokens: codegenMaxTokens,
        temperature: 0.55,
        preferGemini: Boolean(preferGemini || engine === 'gemini' || engine === 'neon' || engine === 'hydrogen' || engine === 'argon' || resolvedEngine === 'neon'),
        enableGoogleSearch: false,
        enableUrlContext: false,
        enableContextCache: true,
        functionDeclarations: null,
        toolHandlers: null,
        maxToolRounds: 0,
        timeoutMs: 600000,
      });
      candidateCode = extractCodeBlock(res1.text);
      modelUsed = res1.modelUsed;
      lastFinishReason = res1.finishReason || null;
      totalTokenUsage = addTokenUsage(
        totalTokenUsage,
        res1.usage ||
          buildTokenUsage({
            systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
            userPrompt: userCodePrompt,
            outputText: res1.text || '',
          })
      );
      lastSyntaxErr = sparkCodeSyntaxError(candidateCode);
    } catch (err1) {
      primaryErr = err1;
      console.warn(`[/api/code engine=${engine}] Primary attempt failed:`, err1?.message);
    }

    // If medium-thinking codegen timed out (e.g. dense multi-beat reel), retry once with low thinking
    if (!candidateCode && primaryErr && /timeout|abort/i.test(String(primaryErr.message || '')) && codegenThinkingEffort !== 'low') {
      console.warn(`[/api/code engine=${engine}] Primary attempt timed out; retrying once with low thinking...`);
      req.editsJob?.setProgress?.('code', `Retrying ${resolvedFormat} animation in fast mode...`);
      try {
        const resFast = await callUnifiedDirectorLLM({
          deps,
          role: 'coder',
          engine: resolvedEngine,
          modelOverride: model || null,
          allowEngineOverride: explicitEngineOverride,
          systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
          userPrompt: userCodePrompt,
          reasoningEffort: 'low',
          maxOutputTokens: codegenMaxTokens,
          temperature: 0.55,
          preferGemini: Boolean(preferGemini || engine === 'gemini' || engine === 'neon' || engine === 'hydrogen' || engine === 'argon' || resolvedEngine === 'neon'),
          enableGoogleSearch: false,
          enableUrlContext: false,
          enableContextCache: true,
          functionDeclarations: null,
          toolHandlers: null,
          maxToolRounds: 0,
          timeoutMs: 600000,
        });
        candidateCode = extractCodeBlock(resFast.text);
        modelUsed = `${resFast.modelUsed} (fast-retry)`;
        lastFinishReason = resFast.finishReason || null;
        totalTokenUsage = addTokenUsage(
          totalTokenUsage,
          resFast.usage ||
            buildTokenUsage({
              systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
              userPrompt: userCodePrompt,
              outputText: resFast.text || '',
            })
        );
        lastSyntaxErr = sparkCodeSyntaxError(candidateCode);
      } catch (fastErr) {
        primaryErr = fastErr;
        console.warn(`[/api/code engine=${engine}] Low-thinking retry failed:`, fastErr?.message);
      }
    }

    // Quick syntax repair + fast esbuild TSX compile check (<15ms)
    if (candidateCode) {
      const repaired = repairSparkCodeSyntax(stripTechnicalHudFromSparkCode(candidateCode));
      const contractErr = sparkCodeSyntaxError(repaired);
      if (repaired && !contractErr) {
        const esb = await compileCheckSparkTsx(repaired);
        req.editsJob?.recordStage?.('esbuildCompileMs', esb.durationMs);
        if (esb.ok) {
          candidateCode = repaired;
          lastSyntaxErr = null;
        } else {
          candidateCode = repaired;
          lastSyntaxErr = esb.error;
        }
      } else if (contractErr) {
        lastSyntaxErr = contractErr;
      }
    }

    // One-shot syntax/truncation repair pass.
    // IMPORTANT: When output was truncated (MAX_TOKENS / unexpected EOF), NEVER escalate to `high`
    // thinking (which consumes even more output tokens and truncates again) — use `low` thinking
    // with 65536 maxOutputTokens and compact reusable scene helpers!
    if (candidateCode && lastSyntaxErr) {
      const looksTruncated =
        lastFinishReason === 'MAX_TOKENS' ||
        /unexpected end|truncated|unbalanced|corresponding closing tag|expected '\}'|expected '\)'/i.test(String(lastSyntaxErr));
      const repairThinking = looksTruncated || isLongMultiBeat ? 'low' : 'high';
      console.warn(`[/api/code] Coder syntax/contract error (${lastSyntaxErr}, truncated=${looksTruncated}), running 1-shot repair pass (${repairThinking} thinking)...`);
      req.editsJob?.setProgress?.('code', looksTruncated ? `Completing full ${resolvedFormat} animation...` : `Repairing ${resolvedFormat} animation code...`);
      try {
        const repairUserPrompt = looksTruncated
          ? `${userCodePrompt}

PREVIOUS ATTEMPT WAS TRUNCATED BEFORE CLOSING THE FILE (${lastSyntaxErr}).
MANDATORY FIX: Write a COMPLETE, COMPACT, syntactically valid TSX file from \`import React from 'react';\` through the final closing \`}\` of \`GeneratedReel\`.
Use shared reusable helper components (\`Backdrop\`, \`CastMember\`, \`PropItem\`) parameterized per beat so ALL ${beats.length} beats render with distinct visuals, colors, and animations while staying concise (~400–800 lines total) so it NEVER truncates.`
          : `${userCodePrompt}

PREVIOUS ATTEMPT FAILED VALIDATION WITH ERROR: "${lastSyntaxErr}"
Fix ONLY the reported error while preserving the full 5-layer visual richness, storyboard beats, and determinism. Return ONLY the complete, valid TSX starting with \`import React from 'react';\`.

PREVIOUS CODE:
${candidateCode.slice(0, 24000)}`;
        const repairRes = await callUnifiedDirectorLLM({
          deps,
          role: 'coder',
          engine: resolvedEngine,
          modelOverride: model || null,
          allowEngineOverride: explicitEngineOverride,
          systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
          userPrompt: repairUserPrompt,
          reasoningEffort: repairThinking,
          maxOutputTokens: 65536,
          temperature: 0.25,
          preferGemini: true,
          enableContextCache: true,
          timeoutMs: 600000,
        });
        const repairedCandidate = repairSparkCodeSyntax(stripTechnicalHudFromSparkCode(extractCodeBlock(repairRes.text)));
        totalTokenUsage = addTokenUsage(
          totalTokenUsage,
          repairRes.usage ||
            buildTokenUsage({
              systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
              userPrompt: userCodePrompt,
              outputText: repairRes.text || '',
            })
        );
        let repairErr = sparkCodeSyntaxError(repairedCandidate);
        if (repairedCandidate && !repairErr) {
          const esbRepair = await compileCheckSparkTsx(repairedCandidate);
          req.editsJob?.recordStage?.('esbuildCompileMs', esbRepair.durationMs);
          if (!esbRepair.ok) repairErr = esbRepair.error;
        }
        if (repairedCandidate && !repairErr) {
          candidateCode = repairedCandidate;
          modelUsed = `${repairRes.modelUsed} (syntax-repair)`;
          lastSyntaxErr = null;
        } else if (repairErr) {
          lastSyntaxErr = repairErr;
        }
      } catch (repairErr) {
        console.warn('[/api/code] Coder syntax-repair retry failed:', repairErr?.message);
      }
    }

    // Stage-3 Compact Rescue via Hydrogen (`low` thinking, 65536 tokens) if primary coder failed/truncated
    if (!candidateCode || lastSyntaxErr) {
      console.warn(`[/api/code] Running Stage-3 compact Hydrogen coder rescue (prevErr: ${lastSyntaxErr || primaryErr?.message})...`);
      req.editsJob?.setProgress?.('code', `Finalizing ${resolvedFormat} animation (rescue pass)...`);
      try {
        const rescueRes = await callUnifiedDirectorLLM({
          deps,
          role: 'coder',
          engine: 'hydrogen',
          hydrogenOnly: true,
          systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
          userPrompt: `${userCodePrompt}

FINAL COMPACT RELIABILITY PASS:
Produce ONE complete, self-contained, syntax-checked TSX component (\`export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number })\`) covering ALL ${beats.length} beats from 0s to ${durationNum}s.
Keep helpers clean and modular (~350–700 lines total) so the file finishes cleanly with zero truncation or syntax errors. Return ONLY valid TSX starting with \`import React from 'react';\`.`,
          reasoningEffort: 'low',
          maxOutputTokens: 65536,
          temperature: 0.3,
          preferGemini: true,
          enableContextCache: false,
          timeoutMs: 360000,
        });
        const rescueCandidate = repairSparkCodeSyntax(stripTechnicalHudFromSparkCode(extractCodeBlock(rescueRes.text)));
        totalTokenUsage = addTokenUsage(
          totalTokenUsage,
          rescueRes.usage ||
            buildTokenUsage({
              systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
              userPrompt: userCodePrompt,
              outputText: rescueRes.text || '',
            })
        );
        let rescueErr = sparkCodeSyntaxError(rescueCandidate);
        if (rescueCandidate && !rescueErr) {
          const esbRescue = await compileCheckSparkTsx(rescueCandidate);
          req.editsJob?.recordStage?.('esbuildCompileMs', esbRescue.durationMs);
          if (!esbRescue.ok) rescueErr = esbRescue.error;
        }
        if (rescueCandidate && !rescueErr) {
          candidateCode = rescueCandidate;
          modelUsed = `${rescueRes.modelUsed} (hydrogen-rescue)`;
          lastSyntaxErr = null;
        } else if (rescueErr) {
          lastSyntaxErr = rescueErr;
        }
      } catch (rescueFail) {
        console.warn('[/api/code] Stage-3 Hydrogen rescue failed:', rescueFail?.message);
      }
    }

    // Strict no-fallback rule: show error directly so user/creator can diagnose and notify model team
    if (!candidateCode || lastSyntaxErr) {
      const codeErrMsg = lastSyntaxErr
        ? `Coder generated code with syntax error: ${lastSyntaxErr}`
        : primaryErr?.message
        ? `Coder code generation failed: ${primaryErr.message}`
        : 'Coder generated empty or unparseable React component code.';
      console.error('[/api/code]', codeErrMsg);
      return res.status(500).json({
        success: false,
        error: codeErrMsg,
        details: { syntaxError: lastSyntaxErr, modelUsed },
      });
    }

    candidateCode = repairSparkCodeSyntax(stripTechnicalHudFromSparkCode(candidateCode));

    // Pre-"ready" Headless Smoke Gate (~0.8s): verify runtime mount, window.THREE (for 3D),
    // zero uncaught exceptions, and non-blank pixels. On failure, feed the exact runtime error
    // back to the coder for ONE targeted repair pass before returning.
    const requireThreeSmoke =
      Boolean(needsThreeJsContract) ||
      resolvedFormat === 'motion3d' ||
      resolvedFormat === 'toon3d' ||
      String(activeCustomStyle?.renderEngine || '').toLowerCase() === 'threejs';
    req.editsJob?.setProgress?.('verify', `Verifying ${resolvedFormat} animation frame...`);
    const smoke1 = await smokeTestSparkReel({
      sparkCode: candidateCode,
      duration: durationNum,
      requireThree: requireThreeSmoke,
      aspectRatio: storyboard?.aspectRatio || '9:16',
    });
    req.editsJob?.recordStage?.('smokeTestMs', smoke1.durationMs);

    if (!smoke1.ok) {
      console.warn(`[/api/code] Headless smoke gate failed (${smoke1.error}) — running 1 targeted runtime-repair pass...`);
      req.editsJob?.setProgress?.('repair', `Fixing runtime issue in ${resolvedFormat} animation...`);
      try {
        const smokeRepairStart = Date.now();
        const smokeFixRes = await callUnifiedDirectorLLM({
          deps,
          role: 'coder',
          engine: resolvedEngine,
          modelOverride: model || null,
          allowEngineOverride: explicitEngineOverride,
          systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
          userPrompt: `${userCodePrompt}

RUNTIME SMOKE TEST FAILED BEFORE RENDER:
"${smoke1.error}"
${smoke1.consoleErrors?.length ? `CONSOLE ERRORS:\n${smoke1.consoleErrors.slice(0, 4).join('\n')}` : ''}

MANDATORY FIX:
- Fix the exact runtime/render error above so the component mounts cleanly at t=0..${durationNum}s with visible non-blank visuals.
- ${requireThreeSmoke ? 'Use window.THREE directly (guard against undefined, create WebGLRenderer with preserveDrawingBuffer:true, and render on every currentTime update).' : 'Render crisp full-bleed SVG/Canvas visuals visible immediately at t=0.25s..1.0s.'}
- Return ONLY the complete, syntactically valid TSX starting with \`import React from 'react';\`.

PREVIOUS CODE:
${candidateCode.slice(0, 24000)}`,
          reasoningEffort: 'low',
          maxOutputTokens: 65536,
          temperature: 0.2,
          preferGemini: true,
          enableContextCache: true,
          timeoutMs: 360000,
        });
        req.editsJob?.recordStage?.('smokeRepairMs', Date.now() - smokeRepairStart, {
          model: smokeFixRes.modelUsed,
          promptTokens: smokeFixRes.usage?.promptTokens,
          completionTokens: smokeFixRes.usage?.completionTokens,
        });
        const fixedCandidate = repairSparkCodeSyntax(stripTechnicalHudFromSparkCode(extractCodeBlock(smokeFixRes.text)));
        totalTokenUsage = addTokenUsage(
          totalTokenUsage,
          smokeFixRes.usage ||
            buildTokenUsage({
              systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
              userPrompt: userCodePrompt,
              outputText: smokeFixRes.text || '',
            })
        );
        const esbFixed = await compileCheckSparkTsx(fixedCandidate);
        if (fixedCandidate && !sparkCodeSyntaxError(fixedCandidate) && esbFixed.ok) {
          const smoke2 = await smokeTestSparkReel({
            sparkCode: fixedCandidate,
            duration: durationNum,
            requireThree: requireThreeSmoke,
            aspectRatio: storyboard?.aspectRatio || '9:16',
          });
          req.editsJob?.recordStage?.('smokeTestMs', smoke2.durationMs);
          if (smoke2.ok) {
            candidateCode = fixedCandidate;
            modelUsed = `${smokeFixRes.modelUsed} (smoke-repaired)`;
          } else {
            console.error(`[/api/code] Second smoke check still failed: ${smoke2.error}`);
            return res.status(500).json({
              success: false,
              error: `Animation failed runtime check after repair: ${smoke2.error}`,
              details: { smokeError: smoke2.error, modelUsed },
            });
          }
        } else {
          const errStr = esbFixed.error || sparkCodeSyntaxError(fixedCandidate) || smoke1.error;
          return res.status(500).json({
            success: false,
            error: `Animation repair failed verification: ${errStr}`,
            details: { smokeError: errStr, modelUsed },
          });
        }
      } catch (smokeFixErr) {
        console.error('[/api/code] Runtime smoke-repair pass errored:', smokeFixErr?.message);
        return res.status(500).json({
          success: false,
          error: `Animation failed runtime smoke test (${smoke1.error}) and could not be repaired.`,
          details: { smokeError: smoke1.error, modelUsed },
        });
      }
    }

    req.editsJob?.recordStage?.('codegenTotalMs', Date.now() - (req.editsJob?.createdAt || Date.now()), {
      model: modelUsed,
      promptTokens: totalTokenUsage?.promptTokens,
      completionTokens: totalTokenUsage?.completionTokens,
    });

    const normalizedSb = validateWonderStoryboard(
      { title: storyboard?.title || topic, cast: storyboard?.cast, beats },
      {
        durationNum,
        formatUsed: resolvedFormat,
        prompt: [topic, storyboard?.title || '', ...beats.map((b) => `${b?.headline || ''} ${b?.script || ''}`)].join(' '),
        aspectRatio: storyboard?.aspectRatio || '9:16',
        singleSceneMode: isExplicitSingleSceneCode,
      }
    );

    // Clay quality gate: syntax-valid LLM code can still be one cheap blob
    // repeated for every beat. Only enforce when clay3d was explicitly chosen (never override freeform custom styles).
    let qualityNote = null;
    if (resolvedFormat === 'clay3d' && !isCustomStyleCode) {
      const richErr = sparkClayRichnessError(candidateCode, normalizedSb);
      if (richErr) {
        console.warn(`[/api/code] Clay quality gate rejected LLM output: ${richErr}. Retrying once with high thinking...`);
        let retried = false;
        try {
          const resGate = await callUnifiedDirectorLLM({
            deps,
            role: 'coder',
            engine: resolvedEngine,
            modelOverride: model || null,
            allowEngineOverride: explicitEngineOverride,
            systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
            userPrompt: `${userCodePrompt}

PREVIOUS ATTEMPT REJECTED BY THE CLAY QUALITY GATE: "${richErr}"
MANDATORY FIX: dispatch the hero per beat — e.g. \`switch (activeBeat.heroKey)\` with a DISTINCT multi-part clay hero drawn for every heroKey in BEATS (${[...new Set(normalizedSb.beats.map((b) => b.heroKey))].join(', ')}), a living hold (blinking eyes, breathing squash), the world from \`activeBeat.world\`, and \`activeBeat.props\` as clay props. Return ONLY the complete fixed TSX.`,
            reasoningEffort: 'low',
            maxOutputTokens: 24576,
            temperature: 0.45,
            preferGemini: Boolean(preferGemini || engine === 'gemini' || engine === 'neon' || engine === 'hydrogen' || engine === 'argon'),
            enableGoogleSearch: false,
            enableUrlContext: false,
            enableContextCache: true,
            timeoutMs: 600000,
          });
          const gatedCode = extractCodeBlock(resGate.text);
          totalTokenUsage = addTokenUsage(
            totalTokenUsage,
            resGate.usage ||
              buildTokenUsage({ systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT, userPrompt: userCodePrompt, outputText: resGate.text || '' })
          );
          const repairedGate = repairSparkCodeSyntax(stripTechnicalHudFromSparkCode(gatedCode));
          if (repairedGate && !sparkCodeSyntaxError(repairedGate) && !sparkClayRichnessError(repairedGate, normalizedSb)) {
            candidateCode = repairedGate;
            modelUsed = `${resGate.modelUsed} (quality-gate retry)`;
            retried = true;
          }
        } catch (gateRetryErr) {
          console.warn('[/api/code] Clay quality-gate retry failed:', gateRetryErr?.message);
        }
        if (!retried) {
          qualityNote = `Clay quality gate note (${richErr}) — bespoke LLM animation preserved.`;
          console.warn('[/api/code] Clay gate: preserving bespoke LLM animation.');
        }
      }
    }

    // Lightweight visual-density quality gate: catch sparse / single-layer scenes and
    // automatically retry once with `high` thinking (never `xhigh`) enforcing the 5-layer depth stack.
    if (resolvedFormat !== 'clay3d') {
      const densityErr = sparkVisualDensityError(candidateCode, normalizedSb, resolvedFormat);
      if (densityErr) {
        console.warn(`[/api/code] Visual-density gate flagged sparse scene (${densityErr}). Retrying once with high thinking...`);
        let densityRetried = false;
        try {
          const resDensity = await callUnifiedDirectorLLM({
            deps,
            role: 'coder',
            engine: resolvedEngine,
            modelOverride: model || null,
            allowEngineOverride: explicitEngineOverride,
            systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT,
            userPrompt: `${userCodePrompt}

PREVIOUS ATTEMPT FAILED THE VISUAL-DENSITY & SCENE-VARIETY GATE: "${densityErr}"
MANDATORY FIX FOR "${resolvedFormat}" (${normalizedSb.beats.length} BEATS):
1. Honor 100% of the "${resolvedFormat}" template's authentic palette, materials, and uploaded skill craft rules (NEVER mix unrelated styles).
2. Implement an explicit multi-scene dispatcher (\`switch (activeIdx)\` with dedicated \`Beat0Scene .. Beat${Math.max(1, normalizedSb.beats.length - 1)}Scene\` or >= 5 distinct "${resolvedFormat}"-native scene archetype components) so EVERY beat renders a genuinely different visual composition, camera angle, background stage, and animated illustration — NEVER one single persistent card or static frame!
3. Build rich 4–5 layer depth across every beat with deterministic \`currentTime\` motion. Return ONLY the complete fixed TSX.`,
            reasoningEffort: 'low',
            maxOutputTokens: codegenMaxTokens,
            temperature: 0.45,
            preferGemini: true,
            enableGoogleSearch: false,
            enableUrlContext: false,
            enableContextCache: true,
            timeoutMs: 600000,
          });
          const denseCode = extractCodeBlock(resDensity.text);
          totalTokenUsage = addTokenUsage(
            totalTokenUsage,
            resDensity.usage ||
              buildTokenUsage({ systemInstruction: HYDROGEN_PIPELINE_A_SYSTEM_PROMPT, userPrompt: userCodePrompt, outputText: resDensity.text || '' })
          );
          const repairedDense = repairSparkCodeSyntax(stripTechnicalHudFromSparkCode(denseCode));
          if (repairedDense && !sparkCodeSyntaxError(repairedDense) && !sparkVisualDensityError(repairedDense, normalizedSb, resolvedFormat)) {
            candidateCode = repairedDense;
            modelUsed = `${resDensity.modelUsed} (density-retry)`;
            densityRetried = true;
          }
        } catch (densityRetryErr) {
          console.warn('[/api/code] Visual-density retry failed:', densityRetryErr?.message);
        }
        if (!densityRetried) {
          qualityNote = `Visual-density gate note (${densityErr}) — bespoke LLM animation preserved.`;
          console.warn('[/api/code] Visual-density gate: preserving bespoke LLM animation.');
        }
      }
    }

    // Multi-beat visual scene progression:
    // Log telemetry if scene progression syntax is non-standard, but NEVER overwrite
    // syntax-valid bespoke LLM code with generic template fallbacks.
    if (resolvedFormat !== 'clay3d' && normalizedSb.beats.length > 1) {
      const hasVisualDispatch =
        /switch\s*\(\s*[\w.]*[Hh]ero[Kk]ey/i.test(candidateCode) ||
        /switch\s*\(\s*(activeIdx|activeBeat|beatIndex|sceneIndex|currentBeat)/i.test(candidateCode) ||
        /heroRenderers?\s*\[|HEROES\s*\[|scenes?\s*\[\s*(activeIdx|activeBeat|beatIndex)\s*\]|renderers?\s*\[/i.test(candidateCode) ||
        /(activeIdx|activeBeat|beatIndex|sceneIndex)\s*===/i.test(candidateCode) ||
        /activeIdx\s*%\s*\d+/i.test(candidateCode) ||
        /currentTime\s*>=/i.test(candidateCode);
      if (!hasVisualDispatch) {
        console.warn(`[/api/code] Note: LLM code for ${resolvedFormat} used non-standard progression syntax. Preserving bespoke LLM generation.`);
        qualityNote = `Multi-beat quality note: bespoke LLM animation preserved.`;
      }
    }

    const reelHtml = buildClayReelHtml({ storyboard: normalizedSb });
    const qa = runPipelineAQA({ storyboard: normalizedSb, code: candidateCode, reelHtml, duration: durationNum });

    const costBreakdown = calculateVertexShortsCost({
      model: modelUsed || process.env.CODER_MODEL || 'gemini-4-neon',
      inputTokens: totalTokenUsage?.promptTokens || 0,
      outputTokens: totalTokenUsage?.completionTokens || 0,
      cachedTokens: totalTokenUsage?.cachedTokens || 0,
      infraSeconds: durationNum,
      marginMultiplier: Z_STUDIO_MARGIN_MULTIPLIER,
      minShorts: Math.max(3, Math.ceil((Number(durationNum) || 15) / 15) * 2),
    });

    const generationLogId = await logGenerationLog(deps, {
      req,
      engine,
      stage: 'creating',
      tokenUsage: totalTokenUsage,
      credits: costBreakdown.shortsDeducted,
      status: 'ready',
      topic: topic || storyboard?.title || '',
    });

    return res.json({
      success: true,
      data: {
        code: candidateCode,
        reelHtml,
        model: modelUsed,
        modelUsed,
        format: resolvedFormat,
        storyboard: normalizedSb,
        palette: normalizedSb.palette,
        timeline: normalizedSb.timeline,
        cueSheet: normalizedSb.cueSheet,
        cues: normalizedSb.cues,
        captionsSrt: normalizedSb.captionsSrt,
        claims: normalizedSb.claims,
        analysis: normalizedSb.analysis,
        contentHash: normalizedSb.contentHash,
        qa,
        qualityNote,
        tokenUsage: totalTokenUsage,
        costBreakdown,
        shortsCharged: costBreakdown.shortsDeducted,
        generationLogId,
      },
    });
  } catch (err) {
    console.error('[/api/code] Error:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to synthesize Spark animation code',
    });
  }
}

/**
 * GET /api/edits/providers
 * Returns all available code generation providers, configuration status, models, and verified pricing.
 */
export function handleGetCodeProviders(req, res, deps = {}) {
  try {
    const providers = getAvailableCodeProviders(deps);
    const sampleEstimates = {
      economy: estimateGenerationCost({ model: 'gpt-5.4-mini' }),
      balanced: estimateGenerationCost({ model: 'gemini-4-argon' }),
      pro: estimateGenerationCost({ model: 'gpt-5.4' }),
    };

    return res.json({
      success: true,
      providers,
      verifiedPricing: VERIFIED_PROVIDER_PRICING,
      costTiers: sampleEstimates,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to retrieve code generation providers',
    });
  }
}

/**
 * POST /api/code/compare
 * Runs fair side-by-side code generation comparisons across multiple providers on the same storyboard.
 */
export async function handleCompareSparkCode(req, res, deps = {}) {
  try {
    const {
      storyboard = null,
      prompt = '',
      format = 'paperCard',
      duration = 15,
      providers = ['argon', 'codex', 'muse'],
      timeoutMs = 90000,
    } = req.body || {};

    const comparison = await compareSparkCodeProviders({
      deps,
      storyboard,
      prompt,
      format,
      duration,
      providers,
      timeoutMs,
    });

    return res.json(comparison);
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Provider comparison failed',
    });
  }
}

// ============================================================================
// 8. IMAGE STORYTELLER (/api/audio-story & /api/audio-story/media/:runId)
//    Uses Nano Banana 2 Lite for Character-Consistent Scene Artwork
// ============================================================================

// ── Image Storyteller ────────────────────────────────────────────────────────
// Director prompts + pinned Nano Banana 2 Lite model live in
// ./edits/storyteller/storytellerPrompts.js — imported above.
// Timing/frame-prompt helpers: ./edits/storyteller/storytellerTiming.js
// Camera mapping:                ./edits/storyteller/storytellerCamera.js






// ── Storyteller FFmpeg render moved to edits/storyteller/storytellerRender.js ──

export async function handleAudioStory(req, res, deps = {}) {
  try {
    // Image Storyteller 2 arrives via /api/audio-story-2 (route sets this flag)
    // or an explicit pipeline field; everything else is the original v1 flow.
    const isStory2 =
      req.imageStoryteller2 === true ||
      String(req.body?.pipeline || req.body?.template || '') === 'imageStory2';
    const isInternetSearch =
      req.body?.internetSearch === true || req.body?.internetSearch === 'true';
    const isLayeredLite = isStory2
      ? req.body?.layered !== false && req.body?.layered !== 'false'
      : req.body?.layered === true || req.body?.layered === 'true';
    const filesMap = {};
    if (Array.isArray(req.files)) {
      for (const f of req.files) filesMap[f.fieldname] = f;
    } else if (req.files && typeof req.files === 'object') {
      for (const [k, v] of Object.entries(req.files)) {
        filesMap[k] = Array.isArray(v) ? v[0] : v;
      }
    }

    const audioFile = filesMap.audio || req.file || null;
    const refImgFile = filesMap.referenceImage || null;

    const prompt = String(req.body?.prompt || '').trim();
    const userScript = String(req.body?.userScript || '').trim();
    const timing = String(req.body?.timing || '15s').trim();
    const voice = String(req.body?.voice || 'male').trim();
    const style = String(req.body?.style || 'auto').trim();
    const aspectRatio = req.body?.aspectRatio === '16:9' ? '16:9' : '9:16';
    const rawRunId = String(req.body?.runId || `story-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
    const runId = rawRunId || `story-${Date.now()}`;

    const runDir = path.join(process.cwd(), 'workspace', 'audio-stories', runId);
    if (!fs.existsSync(runDir)) fs.mkdirSync(runDir, { recursive: true });

    // 1. Extract reference image Data URI if uploaded (file or base64 string)
    let referenceImageDataUri = null;
    if (refImgFile?.buffer) {
      const mime = refImgFile.mimetype || 'image/png';
      referenceImageDataUri = `data:${mime};base64,${refImgFile.buffer.toString('base64')}`;
      const ext = mime.includes('jpeg') || mime.includes('jpg') ? '.jpg' : '.png';
      fs.writeFileSync(path.join(runDir, `reference_input${ext}`), refImgFile.buffer);
    } else if (typeof req.body?.referenceImage === 'string' && req.body.referenceImage.startsWith('data:image/')) {
      referenceImageDataUri = req.body.referenceImage;
    }

    // 2. If user uploaded an audio voiceover file, save & measure duration + transcribe
    let audioPath = null;
    let measuredDuration = parseFloat(req.body?.audioDuration) || 0;
    let spokenTranscript = userScript || '';
    let transcribedSegments = [];

    if (audioFile?.buffer) {
      if (audioFile.buffer.length > 40 * 1024 * 1024) {
        return res.status(400).json({
          success: false,
          error: 'Uploaded audio/video exceeds the 40 MB Z Animator limit. Please upload a file under 40 MB (max 60s).',
        });
      }
      req.editsJob?.setProgress?.('audio-story', 'Listening to & transcribing your uploaded audio...');
      const ext = path.extname(audioFile.originalname || '.mp3') || '.mp3';
      const rawUploadPath = path.join(runDir, `voiceover_raw${ext}`);
      fs.writeFileSync(rawUploadPath, audioFile.buffer);

      let audioBufferForTranscribe = audioFile.buffer;
      let mimeForTranscribe = audioFile.mimetype || 'audio/mpeg';
      if (isVideoUpload(audioFile)) {
        req.editsJob?.setProgress?.('audio-story', 'Extracting audio track from uploaded video...');
        const extractedMp3 = path.join(runDir, 'voiceover_extracted.mp3');
        await extractAudioOnlyFromFile(rawUploadPath, extractedMp3);
        audioPath = extractedMp3;
        audioBufferForTranscribe = fs.readFileSync(extractedMp3);
        mimeForTranscribe = 'audio/mpeg';
      } else {
        audioPath = rawUploadPath;
      }

      const probed = await probeMediaDurationSec(audioPath);
      if (probed) measuredDuration = probed;
      if (measuredDuration > 61) {
        return res.status(400).json({
          success: false,
          error: `Uploaded audio is ${Math.round(measuredDuration)}s long. Z Animator supports up to 60 seconds max. Please trim your audio to 60s or less and retry.`,
        });
      }

      if (typeof req.body?.preTranscribedText === 'string' && req.body.preTranscribedText.trim()) {
        spokenTranscript = spokenTranscript || req.body.preTranscribedText.trim();
        try {
          const parsedSegs = JSON.parse(String(req.body.preTranscribedSegments || '[]'));
          if (Array.isArray(parsedSegs) && parsedSegs.length > 0) transcribedSegments = parsedSegs;
        } catch (_) {}
      } else {
        req.editsJob?.setProgress?.('audio-story', 'Transcribing voiceover speech with timestamps...');
        const trans = await transcribeAudioBuffer({
          deps,
          audioBuffer: audioBufferForTranscribe,
          mimeType: mimeForTranscribe,
          durationSec: measuredDuration || 15,
        });
        if (!spokenTranscript && trans.transcript) {
          spokenTranscript = trans.transcript;
        }
        if (Array.isArray(trans.segments) && trans.segments.length > 0) {
          transcribedSegments = trans.segments;
        }
      }
    }

    const targetDuration =
      measuredDuration > 1
        ? Math.min(60, +measuredDuration.toFixed(2))
        : Math.max(5, Math.min(60, parseInt(timing.replace(/\D/g, ''), 10) || 15));

    // Image Storyteller 2 always directs exactly FIVE story beats, timed by
    // the narration. Original Image Storyteller scales cleanly up to 12 scenes so
    // long uploaded audio finishes reliably without excessive sequential image waits.
    const sceneCount = isStory2 ? 5 : Math.max(2, Math.min(12, Math.round(targetDuration / 5)));
    const storyAudioSlots = (() => {
      const clean = (transcribedSegments || [])
        .map((s) => ({
          start: Math.max(0, Number(s?.start) || 0),
          end: Math.min(targetDuration, Number(s?.end) || 0),
          text: String(s?.text || '').trim(),
        }))
        .filter((s) => s.text && s.end > s.start)
        .sort((a, b) => a.start - b.start);
      if (clean.length === 0) return [];
      const slots = [];
      const perSlot = Math.max(1, Math.ceil(clean.length / sceneCount));
      for (let i = 0; i < clean.length; i += perSlot) {
        const chunk = clean.slice(i, i + perSlot);
        slots.push({
          start: chunk[0].start,
          end: chunk[chunk.length - 1].end,
          text: chunk.map((c) => c.text).join(' ').trim(),
        });
      }
      return slots.map((g, idx) => ({
        start: idx === 0 ? 0 : +(((slots[idx - 1].end + g.start) / 2)).toFixed(2),
        end: idx === slots.length - 1 ? +targetDuration.toFixed(2) : +(((g.end + slots[idx + 1].start) / 2)).toFixed(2),
        text: g.text,
      }));
    })();
    const effectiveStorySceneCount = !isStory2 && storyAudioSlots.length >= 2 ? storyAudioSlots.length : sceneCount;
    const storyAudioScheduleBlock = storyAudioSlots.length > 0
      ? `\nLOCKED UPLOADED-AUDIO SCENE SCHEDULE (EVERY ILLUSTRATED SCENE MUST DIRECTLY DEPICT WHAT IS SPOKEN IN ITS EXACT TIME WINDOW):\n${storyAudioSlots
          .map((s, idx) => `- Scene ${idx + 1} [${s.start.toFixed(2)}s – ${s.end.toFixed(2)}s]: "${s.text}"`)
          .join('\n')}\n`
      : '';
    req.editsJob?.setProgress?.('audio-story', `Directing ${effectiveStorySceneCount} story scenes (${Math.round(targetDuration)}s)...`);

    // Inject Z Animator Brain skills (e.g. clay-reel-director, anime-blitz-director) into Audio/Image Storyteller
    const zBrainStory = buildZAnimatorPromptContext({
      prompt: prompt || spokenTranscript || '',
      format: style === 'clay' || style === 'clay3d' ? 'clay3d' : style === 'anime' ? 'anime' : 'paperCard',
      hasReferenceImage: Boolean(referenceImageDataUri),
      hasAudio: Boolean(audioFile),
    });

    // 3. Direct the scenes & Character/World Bible using Gemini 4 Argon / Meta Wonder 1.0
    const styleInstruction =
      style && style !== 'auto'
        ? `Requested Visual Style: ${style}`
        : referenceImageDataUri
        ? 'Match the exact visual art style, brushwork, color palette, and character identity of the attached Reference Image.'
        : 'Choose the most fitting rich illustration style (e.g., Makoto Shinkai anime cinema, Studio Ghibli watercolor, Pixar 3D tactile, dark fantasy oil painting, or warm graphic novel) based on the story tone.';

    const storyInternetBrief = isInternetSearch
      ? await researchTopicWithGoogleSearch({
          deps,
          prompt: prompt || spokenTranscript || '',
          userScript: spokenTranscript || '',
        })
      : '';

    const directorUserPrompt = isStory2
      ? `Direct a ${targetDuration}-second ${aspectRatio} universal cinematic story with EXACTLY FIVE images for:
TOPIC: "${prompt || spokenTranscript || 'An inspiring cinematic story'}"
${storyInternetBrief ? `\nLIVE GOOGLE SEARCH KNOWLEDGE (USER ENABLED INTERNET SEARCH — GROUND THIS STORY IN THESE REAL-TIME FACTS & EVENTS):\n${storyInternetBrief}\n` : ''}
VOICEOVER / NARRATION:
"""
${spokenTranscript || prompt || 'An inspiring cinematic story'}
"""
VIDEO_DURATION: ${targetDuration}
ASPECT_RATIO: ${aspectRatio}
IMAGE_COUNT: 5
${storyAudioScheduleBlock}${styleInstruction}

${zBrainStory.promptBlock}
${isLayeredLite ? LAYERED_STORY_LITE_PROMPT_BLOCK : ''}

Follow every stage of your system prompt. Return ONLY the strict JSON in your FINAL OUTPUT FORMAT — exactly 5 scenes, story-driven start_seconds/end_seconds (first 0, last exactly ${targetDuration}, contiguous, aligned to the spoken audio schedule above), plus story_analysis, video_plan, characterAndWorldBible and global_rendering.`
      : `Direct a ${targetDuration}-second (${effectiveStorySceneCount} scenes) ${aspectRatio} illustrated story for:
PROMPT / TOPIC: "${prompt || spokenTranscript || 'An inspiring cinematic story'}"
${spokenTranscript ? `SPOKEN NARRATION / TRANSCRIPT:\n"""\n${spokenTranscript}\n"""` : ''}${storyAudioScheduleBlock}
${storyInternetBrief ? `\nLIVE GOOGLE SEARCH KNOWLEDGE (USER ENABLED INTERNET SEARCH — GROUND THIS STORY IN THESE REAL-TIME FACTS & EVENTS):\n${storyInternetBrief}\n` : ''}
${styleInstruction}

${zBrainStory.promptBlock}

Create exactly ${effectiveStorySceneCount} contiguous scenes covering 0s to ${targetDuration}s, where EVERY scene visually illustrates the exact spoken lines in its corresponding audio window and preserves every detail of the user's prompt & Character Sheet.
Lock recurring \`cast[]\` IDs across cuts, shift per-beat \`palettePreset\` (\`morning_pastoral\` | \`night_tragedy\` | \`stormy_maritime\` | \`feudal_noir\` | \`dusk_betrayal\` | \`dawn_redemption\` | custom), vary \`cameraFraming\` (\`Wide\` → \`Medium Action\` → \`Mood Cut\`), and include timestamped \`sfxCues[]\`.
Return JSON with:
{
  "title": "Story Title",
  "style": "chosen style label",
  "cast": [{ "id": "protagonist", "name": "...", "silhouette": "...", "wardrobe": "...", "outlineColor": "#EAE8E0" }],
  "characterAndWorldBible": {
    "artStylePromptLock": "...",
    "protagonistIdentitySheet": "...",
    "worldEnvironmentSheet": "..."
  },
  "scenes": [
    {
      "index": 0,
      "headline": "...",
      "spokenText": "...",
      "palettePreset": "morning_pastoral | night_tragedy | stormy_maritime | feudal_noir | dusk_betrayal | dawn_redemption",
      "castIds": ["protagonist"],
      "cameraFraming": "Wide | Medium Action | Mood Cut",
      "characterAppearanceInScene": "...",
      "visualPrompt": "...",
      "cameraMotion": "push_in" | "pull_out" | "pan_left" | "pan_right" | "tilt_up" | "dramatic_zoom" | "slow_drift",
      "atmosphere": "sakura" | "embers" | "rain" | "starlight" | "golden_dust" | "snow" | "wind_streaks" | "none",
      "lightingMood": "golden_hour" | "twilight" | "moonlight" | "neon_night" | "stormy" | "sunbeams",
      "visualEffect": "divine_aura" | "lightning_flash" | "speed_lines" | "sun_flare" | "shockwave" | "magic_sparkles" | "none",
      "sfxCues": [{ "offsetSec": 0.1, "query": "isolated physical sound, no music, no voices", "category": "foley", "durationSec": 0.8, "reason": "visual event" }]
    }
  ]
}`;

    const directorRes = await callUnifiedDirectorLLM({
      deps,
      role: 'wonder',
      systemInstruction: isStory2 ? IMAGE_STORYTELLER_2_DIRECTOR_PROMPT : IMAGE_STORYTELLER_DIRECTOR_PROMPT,
      userPrompt: directorUserPrompt,
      referenceImageDataUri,
      jsonMode: true,
      reasoningEffort: 'medium',
      maxOutputTokens: 8192,
      temperature: 0.65,
      preferGemini: true,
      enableGoogleSearch: isInternetSearch,
      timeoutMs: 600000,
    });

    const directed = extractJsonObject(directorRes.text) || {};
    const bible = directed.characterAndWorldBible || {
      artStylePromptLock: 'Masterpiece cinematic illustration, rich atmospheric lighting, vibrant color grading',
      protagonistIdentitySheet: 'Consistent protagonist with expressive features and signature attire',
      worldEnvironmentSheet: 'Cohesive atmospheric world with deep parallax layers',
    };

    const rawScenes =
      Array.isArray(directed.scenes) && directed.scenes.length > 0
        ? directed.scenes
        : Array.from({ length: sceneCount }).map((_, idx) => ({
            index: idx,
            headline: `Scene ${idx + 1}`,
            spokenText: prompt || `Part ${idx + 1} of the story unfolds.`,
            visualPrompt: `${bible.artStylePromptLock}. ${prompt || 'Cinematic story scene'} - scene ${idx + 1}.`,
            cameraMotion: idx % 2 === 0 ? 'push_in' : 'slow_drift',
            atmosphere: 'golden_dust',
            lightingMood: 'golden_hour',
            visualEffect: 'sun_flare',
          }));

    // Image Storyteller 2: normalise the Universal director's fields onto the
    // internal scene shape while keeping the full plan per scene.
    const plannedScenes = isStory2
      ? rawScenes.slice(0, 5).map((s, idx) => ({
          ...s,
          index: idx,
          headline: String(s.scene_title || s.headline || `Scene ${idx + 1}`),
          spokenText: String(s.voiceover_segment || s.spokenText || ''),
          visualPrompt: String(s.image_prompt || s.visualPrompt || ''),
          cameraMotion: String(s.camera_animation?.movement || s.cameraMotion || 'push_in'),
          atmosphere: s.atmosphere || 'golden_dust',
          lightingMood: s.lightingMood || 'golden_hour',
          visualEffect: s.visualEffect || 'none',
        }))
      : rawScenes;
    while (isStory2 && plannedScenes.length < 5) {
      const idx = plannedScenes.length;
      plannedScenes.push({
        index: idx,
        headline: `Scene ${idx + 1}`,
        spokenText: prompt || `Part ${idx + 1} of the story unfolds.`,
        visualPrompt: `${bible.artStylePromptLock}. ${prompt || 'Cinematic story scene'} - scene ${idx + 1}.`,
        image_prompt: `${bible.artStylePromptLock}. ${prompt || 'Cinematic story scene'} - scene ${idx + 1}.`,
        cameraMotion: 'slow_drift',
        camera_animation: { movement: 'slow_drift' },
        atmosphere: 'golden_dust',
        lightingMood: 'golden_hour',
        visualEffect: 'none',
      });
    }

    // 4. If no uploaded audio file was provided, synthesize voiceover from the directed scenes' spokenText!
    const fullNarrationText =
      spokenTranscript ||
      plannedScenes
        .map((s) => String(s.spokenText || '').trim())
        .filter(Boolean)
        .join(' ');

    if (!audioPath && fullNarrationText) {
      const synthPath = path.join(runDir, 'voiceover.wav');
      const ttsRes = await synthesizeEdgeTtsAudio({
        text: fullNarrationText,
        voice,
        outputPath: synthPath,
      });
      if (ttsRes.ok) {
        audioPath = synthPath;
        if (ttsRes.duration > 1) {
          measuredDuration = ttsRes.duration;
        }
      }
    }

    const finalDuration = measuredDuration > 1 ? +measuredDuration.toFixed(2) : targetDuration;
    const stepDur = +(finalDuration / plannedScenes.length).toFixed(2);
    // Storyteller 2: story-driven timing from the director (scaled to the real
    // duration), never an equal split; v1 keeps its equal-step timing.
    const story2Timed = isStory2 ? normalizeStory2Timing(plannedScenes, finalDuration, 5) : null;

    // 5. Generate character-consistent images for every scene!
    //    Scene 1 uses user's referenceImage (if uploaded); subsequent scenes use user's referenceImage OR Scene 1's image as anchor!
    let anchorReferenceDataUri = referenceImageDataUri;
    const completedScenes = [];

    for (let i = 0; i < plannedScenes.length; i++) {
      req.editsJob?.setProgress?.('audio-story', `Illustrating scene ${i + 1} of ${plannedScenes.length}...`);
      const sc = plannedScenes[i];
      const audioSlot = !isStory2 && storyAudioSlots.length === plannedScenes.length ? storyAudioSlots[i] : null;
      const start = isStory2 ? story2Timed[i].start : audioSlot ? audioSlot.start : +(i * stepDur).toFixed(2);
      const end = isStory2 ? story2Timed[i].end : audioSlot ? audioSlot.end : i === plannedScenes.length - 1 ? finalDuration : +((i + 1) * stepDur).toFixed(2);
      const dur = +Math.max(1.0, end - start).toFixed(2);

      const fullVisualPrompt = isStory2
        ? buildImageStory2FramePrompt(sc, bible, aspectRatio)
        : [
            bible.artStylePromptLock,
            sc.characterAppearanceInScene || bible.protagonistIdentitySheet,
            sc.visualPrompt,
            bible.worldEnvironmentSheet,
          ]
            .filter(Boolean)
            .join('. ');

      let imgResult;
      let fgCutoutUrl;
      let fgCutoutFilePath;
      const fgMotion = String(sc.foreground_motion || sc.foregroundMotion || (i % 2 === 0 ? 'pop_up' : 'pop_in_right'));

      if (isLayeredLite) {
        const bgPrompt = sc.background_prompt
          ? `${bible.artStylePromptLock}. ${sc.background_prompt}. ${bible.worldEnvironmentSheet}. Empty background environment, no foreground characters, deep perspective.`
          : `${fullVisualPrompt}. Empty background environment only, no foreground characters.`;
        const fgPrompt = sc.foreground_prompt
          ? `${bible.artStylePromptLock}. ${bible.protagonistIdentitySheet}. ${sc.foreground_prompt}. Isolated single foreground subject centered, flat solid #00FF00 chroma green studio background, no background scenery, no cast shadow.`
          : `${bible.artStylePromptLock}. ${sc.characterAppearanceInScene || bible.protagonistIdentitySheet}. Isolated foreground subject from: ${sc.headline || sc.spokenText}, flat solid #00FF00 chroma green studio background, no background scenery, no cast shadow.`;

        const [bgRes, fgRawRes] = await Promise.all([
          generateSceneImageNanoBanana({
            deps,
            prompt: bgPrompt,
            runId,
            assetId: `scene_${i + 1}`,
            referenceImageDataUri: anchorReferenceDataUri,
            aspectRatio,
            imageModel: IMAGE_STORYTELLER_2_IMAGE_MODEL,
          }),
          generateSceneImageNanoBanana({
            deps,
            prompt: fgPrompt,
            runId,
            assetId: `scene_${i + 1}_fg_raw`,
            referenceImageDataUri: anchorReferenceDataUri,
            aspectRatio,
            imageModel: IMAGE_STORYTELLER_2_IMAGE_MODEL,
          }),
        ]);
        imgResult = bgRes;

        if (fgRawRes?.filePath) {
          const fgOutName = `scene_${i + 1}_fg.png`;
          const fgOutPath = path.join(path.dirname(fgRawRes.filePath), fgOutName);
          try {
            await extractForegroundCutout({ inputPath: fgRawRes.filePath, outputPath: fgOutPath });
            fgCutoutFilePath = fgOutPath;
            fgCutoutUrl = `/api/audio-story/media/${encodeURIComponent(runId)}?type=image&file=${encodeURIComponent(fgOutName)}`;
          } catch (cutErr) {
            console.warn(`[LayeredStoryLite] cutout extraction failed for scene ${i + 1}:`, cutErr?.message);
          }
        }
        if (!anchorReferenceDataUri && fgRawRes?.base64DataUri) {
          anchorReferenceDataUri = fgRawRes.base64DataUri;
        }
      } else {
        imgResult = await generateSceneImageNanoBanana({
          deps,
          prompt: fullVisualPrompt,
          runId,
          assetId: `scene_${i + 1}`,
          referenceImageDataUri: anchorReferenceDataUri,
          aspectRatio,
          // Storyteller 2 pins Nano Banana 2 Lite for now (swappable constant).
          ...(isStory2 ? { imageModel: IMAGE_STORYTELLER_2_IMAGE_MODEL } : {}),
        });
      }

      if (!anchorReferenceDataUri && imgResult.base64DataUri) {
        anchorReferenceDataUri = imgResult.base64DataUri;
      }

      completedScenes.push({
        id: `scene-${i + 1}`,
        index: i,
        start,
        end,
        duration: dur,
        headline: String(sc.headline || `Scene ${i + 1}`),
        spokenText: String(sc.spokenText || ''),
        visualPrompt: fullVisualPrompt,
        cameraMotion: sc.cameraMotion || (i % 2 === 0 ? 'push_in' : 'slow_drift'),
        atmosphere: sc.atmosphere || 'golden_dust',
        lightingMood: sc.lightingMood || 'golden_hour',
        visualEffect: sc.visualEffect || 'none',
        imageUrl: imgResult.publicUrl,
        assetUrl: imgResult.publicUrl,
        ...(fgCutoutUrl
          ? {
              backgroundAssetUrl: imgResult.publicUrl,
              foregroundAssetUrl: fgCutoutUrl,
              foregroundMotion: fgMotion,
              foregroundFilePath: fgCutoutFilePath,
            }
          : {}),
        localFilePath: imgResult.filePath,
        modelUsed: imgResult.modelUsed,
        ...(isStory2
          ? {
              scene_title: sc.scene_title || sc.headline,
              story_purpose: sc.story_purpose || '',
              visual_concept: sc.visual_concept || '',
              visual_metaphor: sc.visual_metaphor || '',
              art_direction: sc.art_direction || '',
              image_prompt: sc.image_prompt || sc.visualPrompt || '',
              negative_prompt: sc.negative_prompt || '',
              composition: sc.composition || null,
              depth_layers: sc.depth_layers || null,
              camera_animation: sc.camera_animation || { movement: sc.cameraMotion },
              editing: sc.editing || null,
            }
          : {}),
      });
    }

    // 6. Render 2.5D Ken Burns MP4 on server so download is immediately ready
    req.editsJob?.setProgress?.('audio-story', `Rendering ${Math.round(finalDuration)}s story video...`);
    const renderedMp4 = await renderServerSideStoryMp4({
      runDir,
      scenes: completedScenes,
      audioPath,
      duration: finalDuration,
      aspectRatio,
      cinematicV2: isStory2,
    });

    let audioUrl = audioPath ? `/api/audio-story/media/${encodeURIComponent(runId)}?type=audio` : undefined;
    let finalVideoUrl = renderedMp4 ? `/api/audio-story/media/${encodeURIComponent(runId)}?type=final` : undefined;

    // Persist Image Storyteller media to R2 so thumbnails/audio/video survive container restarts
    try {
      const storage = await import('../../services/storageService.js');
      if (typeof storage?.uploadToGCS === 'function') {
        const up = async (f, k, m) => (f && fs.existsSync(f) ? storage.uploadToGCS(fs.readFileSync(f), k, m).catch(() => null) : null);
        const [audioCloud, finalCloud] = await Promise.all([
          up(audioPath, `audio-stories/${runId}/voiceover${path.extname(audioPath || '.mp3') || '.mp3'}`, 'audio/mpeg'),
          up(renderedMp4, `audio-stories/${runId}/final_cinematic_story.mp4`, 'video/mp4'),
          ...completedScenes.map((sc) =>
            sc?.localFilePath
              ? up(sc.localFilePath, `audio-stories/${runId}/${path.basename(sc.localFilePath)}`, 'image/png').then((u) => {
                  if (u) {
                    sc.imageUrl = u;
                    sc.assetUrl = u;
                  }
                })
              : Promise.resolve()
          ),
        ]);
        if (audioCloud) audioUrl = audioCloud;
        if (finalCloud) finalVideoUrl = finalCloud;
      }
    } catch (_) {}
    const transcriptWords = buildEvenWordTimestamps(fullNarrationText, finalDuration);

    const storySfxRequested =
      req.body?.soundEffectsEnabled !== false &&
      req.body?.soundEffectsEnabled !== 'false' &&
      req.body?.soundEffectsEnabled !== '0';
    const usedStorySfx = new Set();
    const beats = completedScenes.map((sc, idx) => {
      const sfxCues = storySfxRequested
        ? inferContextualSfxForBeat({
            script: sc.spokenText,
            visualDesc: sc.visualPrompt,
            headline: sc.headline,
            role: idx === 0 ? 'hook' : idx === completedScenes.length - 1 ? 'payoff' : 'mechanism',
            motion: sc.cameraMotion,
            index: idx,
            usedCategories: usedStorySfx,
          })
        : [];
      return {
        id: idx + 1,
        label: `Scene ${idx + 1}`,
        start: sc.start,
        end: sc.end,
        durNum: sc.duration,
        duration: `${sc.duration}s`,
        headline: sc.headline,
        script: sc.spokenText,
        visualDesc: sc.visualPrompt,
        motion: `2.5D ${sc.cameraMotion} • ${sc.atmosphere}`,
        camera: sc.cameraMotion,
        tone: directed.style || style || 'cinematic',
        sfxCues,
      };
    });

    const storyTokenUsage = buildTokenUsage({
      systemInstruction: 'Image Storyteller Director',
      userPrompt: `${prompt || ''} ${spokenTranscript || ''}`,
      outputText: JSON.stringify(directed || {}),
    });
    const storyCostBreakdown = calculateVertexShortsCost({
      model: 'gemini-4-argon',
      inputTokens: storyTokenUsage.promptTokens,
      outputTokens: storyTokenUsage.completionTokens,
      ttsSeconds: audioFile ? 0 : finalDuration,
      asrSeconds: audioFile ? finalDuration : 0,
      infraSeconds: finalDuration,
      marginMultiplier: Z_STUDIO_MARGIN_MULTIPLIER,
      minShorts: Math.max(3, completedScenes.length, Math.ceil((Number(finalDuration) || 15) / 15) * 2),
    });

    return res.json({
      success: true,
      runId,
      title: String(directed.title || prompt || 'Illustrated Story'),
      style: String(directed.style || style || 'cinematic'),
      aspectRatio,
      duration: finalDuration,
      audioUrl,
      finalVideoUrl,
      characterAndWorldBible: bible,
      scenes: completedScenes.map(({ localFilePath, ...rest }) => rest),
      transcriptWords,
      beats,
      tokenUsage: storyTokenUsage,
      costBreakdown: storyCostBreakdown,
      shortsCharged: storyCostBreakdown.shortsDeducted,
      imageModel: completedScenes[0]?.modelUsed || 'gemini-3.1-flash-image (nano-banana-2)',
      ...(isStory2
        ? {
            pipeline: 'imageStory2',
            template: 'Image Storyteller 2',
            story_analysis: directed.story_analysis || null,
            video_plan: directed.video_plan || {
              duration_seconds: finalDuration,
              aspect_ratio: aspectRatio,
              image_count: 5,
              timing_method: 'story_driven',
            },
            global_rendering: directed.global_rendering || null,
          }
        : {}),
    });
  } catch (err) {
    console.error('[/api/audio-story] Error:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Image Storyteller pipeline failed',
    });
  }
}

export async function handleAudioStoryMedia(req, res) {
  try {
    const safeRunId = String(req.params.runId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const type = String(req.query.type || 'audio');
    const isDownload = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
    const runDir = path.join(process.cwd(), 'workspace', 'audio-stories', safeRunId);

    const tryR2Redirect = async (r2Key) => {
      try {
        const storage = await import('../../services/storageService.js');
        if (storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
          const candidateUrl = storage.getPublicUrl(r2Key);
          const head = await fetch(candidateUrl, { method: 'HEAD' }).catch(() => null);
          if (head?.ok) {
            res.redirect(302, candidateUrl);
            return true;
          }
        }
      } catch (_) {}
      return false;
    };

    const tryR2ProxyDownload = async (r2Key, filename) => {
      try {
        const storage = await import('../../services/storageService.js');
        if (storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
          const candidateUrl = storage.getPublicUrl(r2Key);
          const upstream = await fetch(candidateUrl, { method: req.method === 'HEAD' ? 'HEAD' : 'GET' });
          if (!upstream.ok) return false;
          const upstreamLen = upstream.headers.get('content-length');
          res.setHeader('Content-Type', upstream.headers.get('content-type') || 'video/mp4');
          if (upstreamLen) res.setHeader('Content-Length', upstreamLen);
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
          if (req.method === 'HEAD') {
            res.status(200).end();
            return true;
          }
          if (!upstream.body) return false;
          res.status(200);
          const nodeStream = typeof upstream.body.pipe === 'function' ? upstream.body : Readable.fromWeb(upstream.body);
          nodeStream.on('error', () => {
            if (!res.headersSent) res.status(502).end();
            else res.destroy();
          });
          req.on('close', () => {
            if (typeof nodeStream.destroy === 'function') nodeStream.destroy();
          });
          nodeStream.pipe(res);
          return true;
        }
      } catch (_) {}
      return false;
    };

    if (type === 'image') {
      const safeFile = path.basename(String(req.query.file || 'scene_1.png'));
      if (await tryR2Redirect(`audio-stories/${safeRunId}/${safeFile}`)) return;
      const candidates = [
        path.join(runDir, 'assets', safeFile),
        path.join(process.cwd(), 'public', 'assets', safeRunId, safeFile),
      ];
      const found = candidates.find((p) => fs.existsSync(p));
      if (!found) {
        return res.status(404).json({ error: 'Scene image not found' });
      }
      res.setHeader('Content-Type', safeFile.endsWith('.jpg') ? 'image/jpeg' : 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return fs.createReadStream(found).pipe(res);
    }

    if (type === 'final' || type === 'video') {
      if (!isDownload && await tryR2Redirect(`audio-stories/${safeRunId}/final_cinematic_story.mp4`)) return;
      const candidates = [
        path.join(runDir, 'final_cinematic_story.mp4'),
        path.join(runDir, 'cinematic_story.mp4'),
      ];
      const found = candidates.find((p) => fs.existsSync(p));
      if (!found) {
        const r2Key = `audio-stories/${safeRunId}/final_cinematic_story.mp4`;
        if (isDownload) {
          if (await tryR2ProxyDownload(r2Key, `image_story_${safeRunId}.mp4`)) return;
        } else if (await tryR2Redirect(r2Key)) {
          return;
        }
        return res.status(404).json({ error: 'Rendered story MP4 not found' });
      }
      const stat = fs.statSync(found);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', stat.size);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Disposition', `${isDownload ? 'attachment' : 'inline'}; filename="image_story_${safeRunId}.mp4"`);
      if (req.method === 'HEAD') {
        return res.status(200).end();
      }
      return fs.createReadStream(found).pipe(res);
    }

    // Default: serve voiceover audio
    const audioCandidates = [
      'voiceover.mp3',
      'voiceover.wav',
      'voiceover.m4a',
      'voiceover.ogg',
      'voiceover.webm',
    ].map((f) => path.join(runDir, f));
    const foundAudio = audioCandidates.find((p) => fs.existsSync(p));
    if (!foundAudio) return res.status(404).json({ error: 'Story voiceover audio not found' });

    const ext = path.extname(foundAudio).toLowerCase();
    res.setHeader(
      'Content-Type',
      ext === '.wav' ? 'audio/wav' : ext === '.m4a' ? 'audio/mp4' : ext === '.ogg' ? 'audio/ogg' : 'audio/mpeg'
    );
    return fs.createReadStream(foundAudio).pipe(res);
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to serve audio-story media' });
  }
}

// ============================================================================
// 9. PROCEDURAL STORY ENGINE (/api/procedural-story & /api/procedural-story/media/:runId)
// ============================================================================

const PROCEDURAL_DIRECTOR_SYSTEM_PROMPT = `You are the Master Director for the ZeroLens Procedural Generative Animation Engine.
Your job is to convert a user's prompt, topic, or voiceover transcript into a deterministic JSON \`SceneScript\` that drives a real-time mathematical 2D/2.5D procedural renderer.

Available Procedural Styles (\`style\`):
- "procedural-dusk": Sun-to-moon sky arc, FBM mountain ridges, shimmering lake reflections, birds & fireflies
- "neon-synthwave": Retro segmented sunset, 3D perspective wireframe grid, outrun peaks & chromatic scanlines
- "paper-cut-parallax": Multi-layered paper craft hills, deckle shadows, hanging sun/moon, pine woods & floating lanterns
- "particle-galaxy": Spiral nebula clouds, orbital gravity streams, constellation nodes & starfield warp
- "kinetic-typography": Swiss brutalist geometric stage, mathematical wave rings, harmonic equalizer & bold word pops
- "ink-wash": Rice-paper ink diffusion, misty brush mountains, swaying bamboo reeds, sampan boat & falling cherry petals
- "clay-3d-world": Handmade clay 3D characters with expressive faces, squash & stretch bounce, warm plasticine palette

Available Moods (\`mood\`): "calm" | "tense" | "dreamy" | "epic" | "melancholic" | "electric" | "zen"

Return ONLY valid JSON with:
{
  "title": "Poetic or punchy story title",
  "style": "procedural-dusk" | "neon-synthwave" | "paper-cut-parallax" | "particle-galaxy" | "kinetic-typography" | "ink-wash" | "clay-3d-world",
  "mood": "calm" | "tense" | "dreamy" | "epic" | "melancholic" | "electric" | "zen",
  "duration": 15,
  "seed": 42,
  "tracks": {
    "timeOfDay": [[0, 0.15], [7.5, 0.55], [15, 0.92]],
    "cloudDensity": [[0, 0.3], [15, 0.6]],
    "wind": [[0, 0.25], [15, 0.5]],
    "cameraDrift": [[0, 0.1], [15, 0.85]],
    "intensity": [[0, 0.3], [10, 0.85], [15, 0.5]],
    "colorMood": [[0, 0.2], [15, 0.8]]
  },
  "elements": {
    "birds": 6,
    "fireflies": 45,
    "lake": true,
    "stars": 110,
    "trees": 12,
    "lanterns": 16,
    "petals": 30,
    "rain": 0,
    "snow": 0,
    "boat": true,
    "traveler": true,
    "grid": false
  },
  "captions": [
    { "t": 0.0, "end": 3.8, "text": "First spoken narration sentence..." }
  ],
  "scenes": [
    {
      "id": "scene-1",
      "index": 0,
      "start": 0,
      "end": 3.8,
      "duration": 3.8,
      "style": "procedural-dusk",
      "mood": "dreamy",
      "headline": "Scene 1 Headline",
      "spokenText": "First spoken narration sentence...",
      "visualDesc": "Specific procedural layer progression",
      "transition": "crossfade"
    }
  ]
}`;

export async function handleProceduralStory(req, res, deps = {}) {
  try {
    const filesMap = {};
    if (Array.isArray(req.files)) {
      for (const f of req.files) filesMap[f.fieldname] = f;
    } else if (req.files && typeof req.files === 'object') {
      for (const [k, v] of Object.entries(req.files)) {
        filesMap[k] = Array.isArray(v) ? v[0] : v;
      }
    }
    const audioFile = filesMap.audio || req.file || null;

    const prompt = String(req.body?.prompt || req.body?.userScript || '').trim();
    const timing = String(req.body?.timing || '15s').trim();
    const voice = String(req.body?.voice || 'male').trim();
    const voiceoverEnabled = String(req.body?.voiceoverEnabled) !== 'false';
    const preferredStyle = String(req.body?.style || 'auto').trim();
    const rawRunId = String(req.body?.runId || `proc-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
    const runId = rawRunId || `proc-${Date.now()}`;

    const runDir = path.join(process.cwd(), 'workspace', 'procedural-stories', runId);
    if (!fs.existsSync(runDir)) fs.mkdirSync(runDir, { recursive: true });

    let audioPath = null;
    let measuredDuration = 0;
    let transcriptText = '';

    if (audioFile?.buffer) {
      const ext = path.extname(audioFile.originalname || '.mp3') || '.mp3';
      audioPath = path.join(runDir, `voiceover${ext}`);
      fs.writeFileSync(audioPath, audioFile.buffer);
      const probed = await probeMediaDurationSec(audioPath);
      if (probed) measuredDuration = probed;
      const trans = await transcribeAudioBuffer({
        deps,
        audioBuffer: audioFile.buffer,
        mimeType: audioFile.mimetype || 'audio/mpeg',
        durationSec: measuredDuration || 15,
      });
      transcriptText = trans.transcript;
    }

    const targetDuration =
      measuredDuration > 1
        ? Math.min(90, +measuredDuration.toFixed(2))
        : Math.max(5, Math.min(60, parseInt(timing.replace(/\D/g, ''), 10) || 15));

    // Inject Procedural Generative World skill & rules into Procedural Story Director
    const zBrainProcedural = buildZAnimatorPromptContext({
      prompt: prompt || transcriptText || '',
      format: 'procedural',
      hasAudio: Boolean(audioFile),
    });

    const llmRes = await callUnifiedDirectorLLM({
      deps,
      role: 'wonder',
      systemInstruction: PROCEDURAL_DIRECTOR_SYSTEM_PROMPT,
      userPrompt: `Direct a ${targetDuration}-second Procedural Generative Story for:
TOPIC / PROMPT: "${prompt || transcriptText || 'Journey across dusk mountains into starlight'}"
${transcriptText ? `VOICEOVER TRANSCRIPT:\n"""\n${transcriptText}\n"""` : ''}
PREFERRED PROCEDURAL STYLE: "${preferredStyle}"

${zBrainProcedural.promptBlock}

Break every 10 seconds of narration into 2–3 distinct 3–4s visual beats covering 0s to ${targetDuration}s with dynamic per-beat \`palettePreset\` shifts (\`morning_pastoral\`, \`night_tragedy\`, \`stormy_maritime\`, \`feudal_noir\`, \`dusk_betrayal\`, \`dawn_redemption\`, or custom tokens), locked \`cast[]\` IDs across cuts, camera framing variety (\`Wide\` → \`Medium Action\` → \`Mood Cut\`), evolving keyframe tracks, and timestamped \`sfxCues[]\`.`,
      jsonMode: true,
      reasoningEffort: 'medium',
      maxOutputTokens: 6144,
      temperature: 0.6,
      preferGemini: true,
      timeoutMs: 600000,
    });

    const rawScript = extractJsonObject(llmRes.text) || {};

    // Dynamically import validateSceneScript & generateProceduralSparkCode from procedural-engine.ts
    const procEngine = await import('../../src/features/ZeroEdits/lib/procedural-engine.ts');
    let sceneScript = procEngine.validateSceneScript(rawScript, {
      topic: prompt || transcriptText || 'Procedural Story',
      duration: targetDuration,
      preferredStyle: preferredStyle !== 'auto' ? preferredStyle : undefined,
      aspect: '9:16',
      seed: Number(rawScript.seed) || Math.floor(100 + Math.random() * 8900),
    });

    // Synthesize voiceover if enabled and no audio file was uploaded
    const narrationToSpeak =
      transcriptText ||
      (sceneScript.captions || [])
        .map((c) => c.text)
        .filter(Boolean)
        .join(' ');

    if (!audioPath && voiceoverEnabled && narrationToSpeak) {
      const synthPath = path.join(runDir, 'voiceover.wav');
      const tts = await synthesizeGeminiTtsAudio({
        text: narrationToSpeak,
        voice,
        outputPath: synthPath,
      });
      if (tts.ok) {
        audioPath = synthPath;
        if (tts.duration > 1) {
          sceneScript = procEngine.validateSceneScript(
            { ...sceneScript, duration: tts.duration },
            {
              topic: sceneScript.title,
              duration: tts.duration,
              preferredStyle: sceneScript.style,
              aspect: sceneScript.aspect,
              seed: sceneScript.seed,
            }
          );
        }
      }
    }

    sceneScript.words = buildEvenWordTimestamps(narrationToSpeak, sceneScript.duration);
    const sparkCode = procEngine.generateProceduralSparkCode(sceneScript);

    const beats = (sceneScript.scenes || []).map((sc, idx) => ({
      id: idx + 1,
      label: sc.headline || `Scene ${idx + 1}`,
      start: sc.start,
      end: sc.end,
      durNum: sc.duration,
      duration: `${sc.duration}s`,
      headline: sc.headline || `Scene ${idx + 1}`,
      script: sc.spokenText || '',
      visualDesc: sc.visualDesc || `${sceneScript.style} procedural canvas`,
      motion: `Procedural tracks (${sc.mood || sceneScript.mood})`,
      camera: 'Continuous procedural parallax',
      tone: sc.mood || sceneScript.mood || 'calm',
    }));

    const audioUrl = audioPath
      ? `/api/procedural-story/media/${encodeURIComponent(runId)}?type=audio`
      : undefined;

    return res.json({
      success: true,
      runId,
      title: sceneScript.title,
      duration: sceneScript.duration,
      audioUrl,
      sceneScript,
      sparkCode,
      beats,
      modelUsed: llmRes.modelUsed,
    });
  } catch (err) {
    console.error('[/api/procedural-story] Error:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to generate procedural story',
    });
  }
}

export function handleProceduralStoryMedia(req, res) {
  try {
    const safeRunId = String(req.params.runId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const type = String(req.query.type || 'audio');
    const isDownload = req.query.download === '1';
    const runDir = path.join(process.cwd(), 'workspace', 'procedural-stories', safeRunId);

    if (!fs.existsSync(runDir)) {
      return res.status(404).json({ error: 'Procedural run not found' });
    }

    if (type === 'final') {
      const mp4Path = path.join(runDir, 'final_procedural_story.mp4');
      if (!fs.existsSync(mp4Path)) return res.status(404).json({ error: 'Final MP4 not found' });
      const stat = fs.statSync(mp4Path);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', stat.size);
      res.setHeader('Accept-Ranges', 'bytes');
      const isDl = req.query.download === '1' || req.query.download === 'true' || req.query.dl === '1';
      res.setHeader('Content-Disposition', `${isDl ? 'attachment' : 'inline'}; filename="procedural_${safeRunId}.mp4"`);
      if (req.method === 'HEAD') {
        return res.status(200).end();
      }
      return fs.createReadStream(mp4Path).pipe(res);
    }

    const audioCandidates = [
      'voiceover.mp3',
      'voiceover.wav',
      'voiceover.m4a',
      'voiceover.ogg',
      'voiceover.webm',
    ].map((f) => path.join(runDir, f));
    const found = audioCandidates.find((p) => fs.existsSync(p));
    if (!found) return res.status(404).json({ error: 'Procedural audio not found' });

    res.setHeader('Content-Type', found.endsWith('.wav') ? 'audio/wav' : 'audio/mpeg');
    return fs.createReadStream(found).pipe(res);
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to serve procedural media' });
  }
}

// ============================================================================
// 10. VOICEOVER (/api/voiceover) & TRANSCRIBE AUDIO (/api/transcribe-audio)
// ============================================================================

export async function handleVoiceover(req, res) {
  try {
    const { beats = [], voice = 'IN-SLANG', slangNotes = '' } = req.body || {};
    const tmpDir = path.join(process.cwd(), 'workspace', 'voiceovers', `vo-${Date.now()}`);
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

    const profile = resolveVoiceProfile(voice);
    const TTS_CONCURRENCY = 5;
    const synthResults = new Array(beats.length);
    let nextIdx = 0;

    const runWorker = async () => {
      while (nextIdx < beats.length) {
        const i = nextIdx++;
        const b = beats[i] || {};
        const text = String(b.script || b.text || b.voiceover?.script || '').trim();
        const outPath = path.join(tmpDir, `beat_${i + 1}.wav`);
        if (!text) {
          synthResults[i] = { b, text: '', outPath, synth: null };
          continue;
        }
        const synth = await synthesizeEdgeTtsAudio({ text, voice, slangNotes, outputPath: outPath });
        synthResults[i] = { b, text, outPath, synth };
      }
    };

    const workerCount = Math.min(TTS_CONCURRENCY, Math.max(1, beats.length));
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

    const tracks = [];
    let cursor = 0;
    for (let i = 0; i < synthResults.length; i++) {
      const { b, text, outPath, synth } = synthResults[i];
      if (!text || !synth) {
        const dur = Number(b.durNum) || 2.5;
        const start = +cursor.toFixed(2);
        const end = +(start + dur).toFixed(2);
        cursor = end;
        tracks.push({
          id: b.id ?? i + 1,
          voiceId: `gemini-tts:${profile.geminiVoice}`,
          text: '',
          file: `beat_${i + 1}.wav`,
          start,
          end,
          duration: dur,
          url: '',
          hasAudio: false,
        });
        continue;
      }

      const dur = synth.duration || Number(b.durNum) || 2.5;
      const start = +cursor.toFixed(2);
      const end = +(start + dur).toFixed(2);
      cursor = end;
      if (synth.ok && fs.existsSync(outPath)) {
        const b64 = fs.readFileSync(outPath).toString('base64');
        const mime = synth.mimeType || 'audio/wav';
        tracks.push({
          id: b.id ?? i + 1,
          voiceId: synth.voiceId,
          text,
          file: `beat_${i + 1}.wav`,
          start,
          end,
          duration: dur,
          url: `data:${mime};base64,${b64}`,
          hasAudio: true,
        });
      } else {
        tracks.push({
          id: b.id ?? i + 1,
          voiceId: synth.voiceId,
          text,
          file: `beat_${i + 1}.wav`,
          start,
          end,
          duration: dur,
          url: '',
          hasAudio: false,
        });
      }
    }

    return res.json({
      success: true,
      data: {
        voice,
        voiceId: `gemini-tts:${profile.geminiVoice}`,
        voiceLabel: profile.label,
        tracks,
      },
    });
  } catch (err) {
    console.error('[/api/voiceover] Error:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Voiceover synthesis failed',
    });
  }
}

export async function handleTranscribeAudio(req, res, deps = {}) {
  try {
    const audioFile = req.file || (Array.isArray(req.files) ? req.files[0] : null);
    if (!audioFile?.buffer) {
      return res.json({ success: true, transcript: '', segments: [], duration: 0 });
    }
    if (audioFile.buffer.length > 40 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        error: 'Uploaded audio/video exceeds the 40 MB Z Animator limit. Please upload a file under 40 MB (max 60s).',
      });
    }
    const tmpDir = path.join(process.cwd(), 'workspace', 'tmp');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    const ext = path.extname(audioFile.originalname || '.mp3') || '.mp3';
    const tmpPath = path.join(tmpDir, `trans_${Date.now()}${ext}`);
    fs.writeFileSync(tmpPath, audioFile.buffer);

    let bufferToUse = audioFile.buffer;
    let mimeToUse = audioFile.mimetype || 'audio/mpeg';
    let extractedMp3Path = null;
    let extractedAudioDataUrl = null;
    const fromVideo = isVideoUpload(audioFile);

    if (fromVideo) {
      req.editsJob?.setProgress?.('transcribe', 'Extracting audio track from uploaded video...');
      extractedMp3Path = path.join(tmpDir, `trans_audio_${Date.now()}.mp3`);
      await extractAudioOnlyFromFile(tmpPath, extractedMp3Path);
      bufferToUse = fs.readFileSync(extractedMp3Path);
      mimeToUse = 'audio/mpeg';
      if (bufferToUse.length <= 15 * 1024 * 1024) {
        extractedAudioDataUrl = `data:audio/mpeg;base64,${bufferToUse.toString('base64')}`;
      }
    }

    const dur = (await probeMediaDurationSec(extractedMp3Path || tmpPath)) || 15;
    if (dur > 61) {
      try { fs.unlinkSync(tmpPath); } catch {}
      if (extractedMp3Path) {
        try { fs.unlinkSync(extractedMp3Path); } catch {}
      }
      return res.status(400).json({
        success: false,
        error: `Uploaded audio is ${Math.round(dur)}s long. Z Animator supports up to 60 seconds max. Please trim your audio to 60s or less and retry.`,
      });
    }
    // Persist uploaded/extracted audio to workspace/audio-uploads (+ R2/GCS) so playback & MP4 export
    // always have a durable HTTP URL across Cloud Run instances instead of an ephemeral browser blob: URL.
    let durableAudioUrl = null;
    try {
      const uploadsDir = path.join(process.cwd(), 'workspace', 'audio-uploads');
      if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
      const safeExt = (fromVideo ? '.mp3' : (ext || '.mp3')).replace(/[^a-zA-Z0-9.]/g, '') || '.mp3';
      const savedName = `vo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`;
      const savedPath = path.join(uploadsDir, savedName);
      fs.writeFileSync(savedPath, bufferToUse);
      durableAudioUrl = `/api/audio-uploads/${encodeURIComponent(savedName)}`;
      const storageSvc = deps?.storageService || deps?.storage;
      if (storageSvc && typeof storageSvc.uploadToR2 === 'function') {
        const r2Url = await storageSvc.uploadToR2(bufferToUse, `audio-uploads/${savedName}`, mimeToUse).catch(() => null);
        if (r2Url) durableAudioUrl = r2Url;
      } else if (storageSvc && typeof storageSvc.uploadToGCS === 'function') {
        const cloudUrl = await storageSvc.uploadToGCS(bufferToUse, `audio-uploads/${savedName}`, mimeToUse).catch(() => null);
        if (cloudUrl) durableAudioUrl = cloudUrl;
      }
    } catch (persistErr) {
      console.warn('[handleTranscribeAudio] Audio persistence warning:', persistErr?.message);
    }

    try { fs.unlinkSync(tmpPath); } catch {}
    if (extractedMp3Path) {
      try { fs.unlinkSync(extractedMp3Path); } catch {}
    }

    req.editsJob?.setProgress?.('transcribe', `Transcribing ${Math.round(dur)}s audio...`);
    const trans = await transcribeAudioBuffer({
      deps,
      audioBuffer: bufferToUse,
      mimeType: mimeToUse,
      durationSec: dur,
    });

    return res.json({
      success: true,
      transcript: trans.transcript,
      englishSummary: trans.englishSummary || '',
      language: trans.language || '',
      segments: trans.segments,
      words: trans.words,
      duration: dur,
      audioUrl: durableAudioUrl,
      extractedFromVideo: fromVideo,
      extractedAudioDataUrl,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Audio transcription failed',
    });
  }
}
