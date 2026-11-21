import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getArgonGenAIClient } from '../pipeline-b/brain/argonDirector.js';
import { createRequire } from 'node:module';
import { normalizeProductAdBrief, validateProductAdPlan } from './productAdContract.js';
import { extractGeminiUsage, mergeTokenUsages, calculateVertexShortsCost } from '../lib/vertexTokenPricing.js';
import { callGeminiModel } from '../routes/edits/shared/llm.js';
import {
  AGENT_STUDIO_EXPORT_HEADERS,
  CREATIVE_DIRECTOR_CANDIDATE_MODELS,
  gatherAgentProductKnowledge,
  buildAgentSystemPrompt,
  formatOmniFlash12Prompt,
} from './showrunnerAgent.js';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PIPELINE_C_PROMPTS = require('./prompts.json');

const loadSkillContent = (relativeSkillPath) => {
  try {
    const fullPath = path.resolve(__dirname, '../..', relativeSkillPath);
    const raw = fs.readFileSync(fullPath, 'utf8');
    return raw.replace(/^---[\s\S]*?---\s*/, '').trim();
  } catch {
    return '';
  }
};

const PRODUCT_AD_SKILL_PROMPT = loadSkillContent('.agents/skills/product-ad-commercial-director/SKILL.md');

// Pipeline C owns this registry. Other pipelines may use different templates and prompts.
export const PIPELINE_C_TEMPLATES = Object.freeze({
  zack3d: Object.freeze({ id: 'zack3d', name: 'Zack D 3D', style: 'curiosity-led educational explainer; stylized expressive 3D, tactile clay/plastic materials, warm key light, contrasting rim light, macro depth of field, accurate cutaways when relevant' }),
  microDrama: Object.freeze({ id: 'microDrama', name: 'Micro Drama', style: 'character-led cinematic short with a clear want, obstacle, rising stakes, turning point and visible payoff; grounded photoreal human appearance, natural skin texture and tone, restrained emotionally specific acting, physically correct anatomy, stable faces/wardrobe/locations, motivated camera and lighting' }),
  productAd: Object.freeze({ id: 'productAd', name: 'Product Ad', style: PIPELINE_C_PROMPTS.templates.productAd.style, settings: PIPELINE_C_PROMPTS.templates.productAd.settings, skill: '.agents/skills/product-ad-commercial-director/SKILL.md' }),
});

export const PIPELINE_C_ARGON_SYSTEM_PROMPT = PIPELINE_C_PROMPTS.baseSystemPrompt.join('\n\n');
export const getPipelineCArgonSystemPrompt = (templateId) => [
  ...PIPELINE_C_PROMPTS.baseSystemPrompt,
  ...(PIPELINE_C_PROMPTS.templates[templateId]?.systemPrompt || []),
  ...(templateId === 'productAd' && PRODUCT_AD_SKILL_PROMPT ? [PRODUCT_AD_SKILL_PROMPT] : []),
].join('\n\n');

const parseJson = (text) => {
  const cleaned = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (firstErr) {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw firstErr;
  }
};
const fail = (message, status = 502) => Object.assign(new Error(message), { status });

const isSafePublicImageUrl = (rawUrl) => {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local')) return false;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
    return true;
  } catch {
    return false;
  }
};

async function resolveReferenceImagePart(rawUrl) {
  const value = String(rawUrl || '').trim();
  if (!value) return null;
  const dataMatch = value.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataMatch) {
    return { inlineData: { mimeType: dataMatch[1], data: dataMatch[2] } };
  }
  if (!isSafePublicImageUrl(value)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch(value, { signal: controller.signal });
    if (!resp.ok) return null;
    const contentType = String(resp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/')) return null;
    const buf = Buffer.from(await resp.arrayBuffer());
    if (!buf.length || buf.length > 6 * 1024 * 1024) return null;
    return { inlineData: { mimeType: contentType, data: buf.toString('base64') } };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
const PIPELINE_C_PLAN_SCHEMA = {
  type: 'OBJECT', required: ['status', 'title', 'templateId', 'storyArc', 'hookSuggestions', 'voiceover', 'characters', 'locations', 'props', 'references', 'clips', 'beats'],
  properties: {
    status: { type: 'STRING', enum: ['ready', 'needs_input'] }, issue: { type: 'STRING' }, title: { type: 'STRING' }, templateId: { type: 'STRING' }, storyArc: { type: 'STRING' }, hookSuggestions: { type: 'ARRAY', items: { type: 'STRING' } }, voiceover: { type: 'STRING' },
    characters: { type: 'ARRAY', items: { type: 'OBJECT', required: ['characterId', 'name', 'appearance', 'wardrobe', 'voiceId', 'voiceDirection', 'referenceIds'], properties: { characterId: { type: 'STRING' }, name: { type: 'STRING' }, appearance: { type: 'STRING' }, wardrobe: { type: 'STRING' }, voiceId: { type: 'STRING' }, voiceDirection: { type: 'STRING' }, referenceIds: { type: 'ARRAY', items: { type: 'STRING' } } } } },
    locations: { type: 'ARRAY', items: { type: 'OBJECT', required: ['locationId', 'description', 'referenceIds'], properties: { locationId: { type: 'STRING' }, description: { type: 'STRING' }, referenceIds: { type: 'ARRAY', items: { type: 'STRING' } } } } },
    props: { type: 'ARRAY', items: { type: 'OBJECT', required: ['propId', 'description', 'referenceIds'], properties: { propId: { type: 'STRING' }, description: { type: 'STRING' }, referenceIds: { type: 'ARRAY', items: { type: 'STRING' } } } } },
    references: { type: 'ARRAY', items: { type: 'OBJECT', required: ['referenceId', 'kind', 'description', 'sourceAssetIds'], properties: { referenceId: { type: 'STRING' }, kind: { type: 'STRING' }, description: { type: 'STRING' }, sourceAssetIds: { type: 'ARRAY', items: { type: 'STRING' } } } } },
    clips: { type: 'ARRAY', items: { type: 'OBJECT', required: ['clipIndex', 'startSec', 'durationSec', 'referenceIds', 'openingState', 'endingState', 'handoff'], properties: { clipIndex: { type: 'INTEGER' }, startSec: { type: 'NUMBER' }, durationSec: { type: 'NUMBER' }, referenceIds: { type: 'ARRAY', items: { type: 'STRING' } }, openingState: { type: 'STRING' }, endingState: { type: 'STRING' }, handoff: { type: 'OBJECT', required: ['type', 'match', 'nextAction', 'audio'], properties: { type: { type: 'STRING', enum: ['continuation', 'intentional_cut'] }, match: { type: 'STRING' }, nextAction: { type: 'STRING' }, audio: { type: 'STRING' } } } } } },
    beats: { type: 'ARRAY', items: { type: 'OBJECT', required: ['beatId', 'storySceneId', 'locationIds', 'characterIds', 'clipIndex', 'globalStartSec', 'globalEndSec', 'startSec', 'endSec', 'label', 'visual', 'camera', 'spokenLines', 'ambience', 'sfxCues', 'openingState', 'endingState'], properties: { beatId: { type: 'INTEGER' }, storySceneId: { type: 'STRING' }, locationIds: { type: 'ARRAY', items: { type: 'STRING' } }, characterIds: { type: 'ARRAY', items: { type: 'STRING' } }, clipIndex: { type: 'INTEGER' }, globalStartSec: { type: 'NUMBER' }, globalEndSec: { type: 'NUMBER' }, startSec: { type: 'NUMBER' }, endSec: { type: 'NUMBER' }, label: { type: 'STRING' }, visual: { type: 'STRING' }, camera: { type: 'STRING' }, spokenLines: { type: 'ARRAY', items: { type: 'OBJECT', required: ['speakerId', 'text', 'delivery', 'startSec', 'endSec'], properties: { speakerId: { type: 'STRING' }, text: { type: 'STRING' }, delivery: { type: 'STRING' }, startSec: { type: 'NUMBER' }, endSec: { type: 'NUMBER' } } } }, ambience: { type: 'STRING' }, sfxCues: { type: 'ARRAY', items: { type: 'OBJECT', required: ['description', 'visibleTrigger', 'startSec', 'endSec'], properties: { description: { type: 'STRING' }, visibleTrigger: { type: 'STRING' }, startSec: { type: 'NUMBER' }, endSec: { type: 'NUMBER' } } } }, openingState: { type: 'STRING' }, endingState: { type: 'STRING' } } } },
  },
};

const PRODUCT_AD_CONCEPT_SCHEMA = {
  type: 'OBJECT', required: ['conceptId', 'title', 'description', 'narrativeApproach', 'whyItWorks', 'hook', 'visualApproach'],
  properties: { conceptId: { type: 'STRING' }, title: { type: 'STRING' }, description: { type: 'STRING' }, narrativeApproach: { type: 'STRING' }, whyItWorks: { type: 'STRING' }, hook: { type: 'STRING' }, visualApproach: { type: 'STRING' } },
};
const PRODUCT_AD_CATEGORY_IDS = ['hook', 'audience_relevance', 'message_clarity', 'storytelling', 'emotional_engagement', 'product_benefits', 'visual_storytelling', 'audio_dialogue', 'pacing', 'cta', 'platform_fit'];
const PRODUCT_AD_PLAN_SCHEMA = {
  ...PIPELINE_C_PLAN_SCHEMA,
  required: [...PIPELINE_C_PLAN_SCHEMA.required, 'adStrategy', 'adConcepts', 'selectedAdConcept', 'adEvaluation', 'claimLedger'],
  properties: {
    ...PIPELINE_C_PLAN_SCHEMA.properties,
    adStrategy: {
      type: 'OBJECT', required: ['audienceInsight', 'primaryProblem', 'desiredOutcome', 'productPositioning', 'uniqueSellingProposition', 'advertisingAngle', 'emotionalDirection', 'centralMessage', 'selectedConceptId', 'hookOptions', 'ctaStrategy', 'assumptions'],
      properties: {
        audienceInsight: { type: 'STRING' }, primaryProblem: { type: 'STRING' }, desiredOutcome: { type: 'STRING' }, productPositioning: { type: 'STRING' }, uniqueSellingProposition: { type: 'STRING' }, advertisingAngle: { type: 'STRING' }, emotionalDirection: { type: 'STRING' }, centralMessage: { type: 'STRING' }, selectedConceptId: { type: 'STRING' },
        hookOptions: { type: 'ARRAY', minItems: '1', maxItems: '3', items: { type: 'OBJECT', required: ['hook', 'hookType', 'visualApproach'], properties: { hook: { type: 'STRING' }, hookType: { type: 'STRING' }, visualApproach: { type: 'STRING' } } } },
        ctaStrategy: { type: 'OBJECT', required: ['message', 'action'], properties: { message: { type: 'STRING' }, action: { type: 'STRING' } } },
        assumptions: { type: 'ARRAY', items: { type: 'STRING' } },
      },
    },
    adConcepts: { type: 'ARRAY', minItems: '1', maxItems: '3', items: PRODUCT_AD_CONCEPT_SCHEMA },
    selectedAdConcept: PRODUCT_AD_CONCEPT_SCHEMA,
    adEvaluation: {
      type: 'OBJECT', required: ['overallScore', 'categories', 'strengths', 'weaknesses', 'claimRisks', 'timingIssues', 'verdict'],
      properties: {
        overallScore: { type: 'NUMBER' },
        categories: { type: 'ARRAY', minItems: '11', maxItems: '11', items: { type: 'OBJECT', required: ['id', 'weight', 'rawScore', 'weightedScore', 'explanation'], properties: { id: { type: 'STRING', enum: PRODUCT_AD_CATEGORY_IDS }, weight: { type: 'NUMBER' }, rawScore: { type: 'NUMBER' }, weightedScore: { type: 'NUMBER' }, explanation: { type: 'STRING' } } } },
        strengths: { type: 'ARRAY', items: { type: 'STRING' } },
        weaknesses: { type: 'ARRAY', items: { type: 'OBJECT', required: ['category', 'problem', 'recommendation', 'priority'], properties: { sceneId: { type: 'STRING' }, category: { type: 'STRING' }, problem: { type: 'STRING' }, recommendation: { type: 'STRING' }, priority: { type: 'STRING', enum: ['low', 'medium', 'high'] } } } },
        claimRisks: { type: 'ARRAY', items: { type: 'STRING' } }, timingIssues: { type: 'ARRAY', items: { type: 'STRING' } }, verdict: { type: 'STRING', enum: ['production_ready', 'minor_revision', 'major_revision', 'rewrite_required'] },
      },
    },
    claimLedger: { type: 'ARRAY', maxItems: '30', items: { type: 'OBJECT', required: ['text', 'source', 'verification', 'evidence'], properties: { text: { type: 'STRING' }, source: { type: 'STRING', enum: ['user', 'brand_asset', 'external_source', 'inference'] }, verification: { type: 'STRING', enum: ['verified', 'unverified', 'prohibited'] }, evidence: { type: 'STRING' } } } },
  },
};

function buildClipSchedule(duration, beatDurations) {
  const clips = [];
  let startSec = 0;
  while (startSec < duration - 0.001) {
    const durationSec = Math.min(15, duration - startSec);
    clips.push({ clipIndex: clips.length + 1, startSec, durationSec });
    startSec += durationSec;
  }
  const beats = [];
  let globalStart = 0;
  for (let index = 0; index < beatDurations.length; index += 1) {
    const beatDuration = beatDurations[index];
    const globalEnd = globalStart + beatDuration;
    let cursor = globalStart;
    while (cursor < globalEnd - 0.001) {
      const clip = clips.find((item) => cursor >= item.startSec - 0.001 && cursor < item.startSec + item.durationSec - 0.001);
      if (!clip) throw fail('Could not map a timed beat to the clip schedule.', 400);
      const end = Math.min(globalEnd, clip.startSec + clip.durationSec);
      beats.push({ beatId: index + 1, clipIndex: clip.clipIndex, globalStartSec: cursor, globalEndSec: end, startSec: cursor - clip.startSec, endSec: end - clip.startSec });
      cursor = end;
    }
    globalStart = globalEnd;
  }
  return { clips, beats };
}

function spokenTextToTimedLines(text, timedBeats) {
  const source = String(text || '').trim();
  if (!source) return timedBeats.map(() => []);
  const sentences = source.match(/[^.!?]+[.!?]+["'”’)]*|[^.!?]+$/g)?.map((item) => item.trim()).filter(Boolean) || [source];
  const totalWords = Math.max(1, source.split(/\s+/).length);
  const totalDuration = Math.max(0.01, timedBeats.at(-1)?.globalEndSec || 0.01);
  const result = timedBeats.map(() => []);
  let wordsBefore = 0;
  for (const sentence of sentences) {
    const words = Math.max(1, sentence.split(/\s+/).length);
    const middleSec = ((wordsBefore + words / 2) / totalWords) * totalDuration;
    let beatIndex = timedBeats.findIndex((beat) => middleSec <= beat.globalEndSec + 0.001);
    if (beatIndex < 0) beatIndex = timedBeats.length - 1;
    const timing = timedBeats[beatIndex];
    result[beatIndex].push({ speakerId: 'narrator', text: sentence, delivery: 'Natural, clear delivery that fits the scene.', startSec: timing.startSec, endSec: timing.endSec });
    wordsBefore += words;
  }
  return result;
}

export async function planPipelineCStory({ input, duration, beatDurations, templateId, templateSettings, userOverrides = {}, inputType = 'topic_or_brief', language = 'en', aspectRatio = '9:16', references = [], voice, voiceEnabled, soundEffectsEnabled, agentMode = false, onAgentProgress = null }) {
  const template = PIPELINE_C_TEMPLATES[templateId];
  if (!template) throw fail(`Unknown Pipeline C template ID: ${templateId || '(missing)'}`, 400);
  // Product Ad inputs are normalized before any creative model receives them.
  const adBrief = templateId === 'productAd'
    ? normalizeProductAdBrief({ input, duration, aspectRatio, language, references, userOverrides })
    : null;
  const vertexLocation = process.env.PIPELINE_C_VERTEX_LOCATION || 'global';
  // Keep the model timeout below the HTTP server's 15-minute socket timeout,
  // leaving time for the route to return a useful error or completed plan.
  const plannerTimeoutMs = Number(process.env.PIPELINE_C_ARGON_TIMEOUT_MS) || 12 * 60 * 1000;
  const { client, mode: authMode, error: authError } = await getArgonGenAIClient({ vertexLocation, requireVertex: true, timeoutMs: plannerTimeoutMs });
  if (!client) {
    const authCode = authError?.code || authError?.cause?.code || authError?.errno || authError?.cause?.errno;
    const authDetail = authCode === 'EACCES'
      ? 'The service-account file was found, but this server cannot reach Google OAuth. Allow outbound HTTPS to oauth2.googleapis.com.'
      : authError?.message || 'Check GOOGLE_APPLICATION_CREDENTIALS and the service-account permissions.';
    throw Object.assign(new Error(`Pipeline C could not initialize Vertex AI: ${authDetail}`), { status: 503 });
  }
  const schedule = buildClipSchedule(Number(duration), beatDurations.map(Number));
  const prioritizedRefs = [
    ...(Array.isArray(references) ? references : []).filter((ref) => ref?.kind === 'product' && (ref?.url || ref?.imageUrl)),
    ...(Array.isArray(references) ? references : []).filter((ref) => ref?.kind !== 'product' && (ref?.url || ref?.imageUrl)),
  ].slice(0, 4);
  const resolvedRefParts = (await Promise.all(prioritizedRefs.map(async (ref) => {
    const part = await resolveReferenceImagePart(ref.url || ref.imageUrl);
    return part ? { ref, part } : null;
  }))).filter(Boolean);
  let agentBrief = null;
  let knowledgeUsage = null;
  const agentTrace = [];
  if (agentMode) {
    onAgentProgress?.({
      activeAgent: 'ZeroLens AI Showrunner',
      phaseMessage: 'Phase 1/2 · ZeroLens AI Showrunner: Analyzing brief & directing creative workflow...',
      agentTrace: [...agentTrace],
    });
    const knowledgeResult = await gatherAgentProductKnowledge({
      client,
      input,
      resolvedRefParts,
      templateId,
      duration,
      aspectRatio,
      language,
    });
    agentBrief = knowledgeResult.agentBrief;
    knowledgeUsage = knowledgeResult.knowledgeUsage;
    const isLiveCloudAgent = agentBrief?.source === 'vertex-agent-engine';
    const routedAgentsLabel = Array.isArray(agentBrief?.routedAgents) && agentBrief.routedAgents.length
      ? agentBrief.routedAgents.join(' → ')
      : 'ZeroLens_AI_Showrunner';
    const step2AgentLabel = isLiveCloudAgent
      ? (templateId === 'microDrama' ? 'Micro Drama Beat & Omni Flash Formatter' : 'Omni Flash 1.2 Beat Formatter')
      : 'zerolens_creative_director';
    agentTrace.push({
      step: 1,
      agent: isLiveCloudAgent
        ? `${routedAgentsLabel} (Cloud Agent Engine)`
        : 'ZeroLens_AI_Showrunner',
      model: agentBrief?.modelUsed || 'gemini-4-hydrogen',
      source: isLiveCloudAgent ? 'vertex-agent-engine' : 'vertex-direct',
      cloudAgentError: agentBrief?.cloudAgentError || null,
      deployedAgentEngine: agentBrief?.deployedAgentEngine || null,
      routedAgents: agentBrief?.routedAgents || [],
      status: 'completed',
      summary: agentBrief?.productSummary || '',
      searchGrounded: Boolean(agentBrief?.searchGrounded),
      imageCount: resolvedRefParts.length,
    });
    onAgentProgress?.({
      activeAgent: step2AgentLabel,
      phaseMessage: isLiveCloudAgent
        ? `Phase 2/2 · Structuring Cloud Agent (${routedAgentsLabel}) direction into Omni Flash 1.2 beats...`
        : 'Phase 2/2 · ZeroLens Creative Director: Writing script, timed beats & Omni Flash 1.2 prompts...',
      agentTrace: [...agentTrace],
    });
  }
  const systemInstruction = agentMode
    ? buildAgentSystemPrompt(templateId, getPipelineCArgonSystemPrompt(templateId), agentBrief)
    : getPipelineCArgonSystemPrompt(templateId);
  const request = JSON.stringify({ mode: 'PLAN', ...(agentMode ? { agentMode: true, agentBrief } : {}), template: { ...template, settings: templateSettings || template.settings || {} }, ...(adBrief ? { adBrief } : { userOverrides, userInput: input }), inputType, language, aspectRatio, durationSec: duration, clipSchedule: schedule.clips, dynamicBeatPacing: true, beatDurationRule: 'Dynamically decide variable beat durations between 1s and 4s (1s, 2s, 3s, or 4s MAX — NEVER exceed 4 seconds per beat) inside each 15s clip based on story pacing and dramatic cuts—do NOT force every beat to be 3 seconds. Every beat must be 1s–4s, fit wholly inside its clip, and be contiguous so beats in each clip sum exactly to clip.durationSec.', suggestedBaselineBeats: schedule.beats, references, attachedVisualInspectionCount: resolvedRefParts.length, voice: { enabled: voiceEnabled !== false, selection: voice || 'default narrator', requirement: voiceEnabled === false ? 'No speech.' : 'Write exact timed spoken lines and detailed per-line performance direction. The selected voice is a performance target for Omni Flash native audio; do not create a separate voiceover asset. Keep vocal identity, pitch, pace, and cadence continuous across every clip boundary.' }, sound: { effectsEnabled: soundEffectsEnabled !== false, musicEnabled: false, requirement: soundEffectsEnabled === false ? 'No foreground SFX.' : 'Describe timed, scene-specific SFX cues triggered by visible events; Omni Flash generates them with the video.' } });
  const userParts = [
    ...resolvedRefParts.map(({ part }) => part),
    {
      text: resolvedRefParts.length
        ? `Analyze the ${resolvedRefParts.length} attached reference image(s) deeply (exact product shape, materials, colors, visible branding/label, texture, and design details) and use those exact visual facts to craft the script, ad concepts, and detailed keyframe/camera prompts.\n\n${request}`
        : request,
    },
  ];
  const candidateModels = agentMode
    ? [...CREATIVE_DIRECTOR_CANDIDATE_MODELS]
    : [
        process.env.PIPELINE_C_PLANNER_MODEL || process.env.PRIMARY_MODEL || 'gemini-4-hydrogen',
        process.env.CODER_MODEL || 'gemini-4-neon',
        process.env.PIPELINE_C_ARGON_MODEL || 'gemini-4-argon',
      ];
  let response;
  let modelUsed = candidateModels[0];
  for (const model of candidateModels) {
    try {
      console.info(`[PIPELINE-C] Planning with Vertex model=${model}, location=${vertexLocation}, auth=${authMode}, attachedImages=${resolvedRefParts.length}, agentMode=${Boolean(agentMode)}`);
      const isThinking = /hydrogen|neon|argon|thinking/i.test(model);
      const thinkingLevel = /argon/i.test(model) ? 'MEDIUM' : 'LOW';
      const baseCall = (useStrictSchema, useJsonMime = true) => client.models.generateContent({
        model,
        contents: [{ role: 'user', parts: userParts }],
        config: {
          systemInstruction,
          ...(agentMode ? { httpOptions: { headers: AGENT_STUDIO_EXPORT_HEADERS } } : {}),
          ...(useStrictSchema && isThinking ? { thinkingConfig: { thinkingLevel } } : {}),
          ...(useJsonMime ? { responseMimeType: 'application/json' } : {}),
          ...(useStrictSchema ? { responseSchema: templateId === 'productAd' ? PRODUCT_AD_PLAN_SCHEMA : PIPELINE_C_PLAN_SCHEMA } : {}),
          maxOutputTokens: 12000,
        },
      });
      try {
        response = await baseCall(true, true);
      } catch (strictErr) {
        const sMsg = String(strictErr?.message || '');
        if (/RESOURCE_EXHAUSTED|429/i.test(sMsg) || strictErr?.status === 429) {
          console.warn(`[PIPELINE-C] ${model} rate-limited (429), backing off 3s before retry...`);
          await new Promise((r) => setTimeout(r, 3000));
          response = await baseCall(true, true);
        } else if (strictErr?.status === 400 || /INVALID_ARGUMENT/i.test(sMsg)) {
          console.warn(`[PIPELINE-C] ${model} rejected strict schema/thinking (400), retrying in relaxed JSON mode...`);
          try {
            response = await baseCall(false, true);
          } catch (relaxedErr) {
            if (relaxedErr?.status === 400 || /INVALID_ARGUMENT/i.test(String(relaxedErr?.message || ''))) {
              console.warn(`[PIPELINE-C] ${model} rejected responseMimeType (400), retrying in plain JSON text mode...`);
              response = await baseCall(false, false);
            } else {
              throw relaxedErr;
            }
          }
        } else {
          throw strictErr;
        }
      }
      modelUsed = model;
      break;
    } catch (providerError) {
      console.warn(`[PIPELINE-C] Model ${model} failed, attempting fallback:`, providerError.message);
      const providerCode = providerError?.code || providerError?.cause?.code;
      const providerDetail = String(providerError?.message || 'Unknown provider error').slice(0, 1200);
      if (providerCode === 'ETIMEDOUT' || providerCode === 'DEADLINE_EXCEEDED' || /timed? ?out|deadline exceeded|aborted/i.test(providerDetail)) {
        throw fail(`Vertex model ${model} timed out while planning the story: ${providerDetail}`, 504);
      }
      if (model === candidateModels[candidateModels.length - 1]) {
        try {
          console.warn('[PIPELINE-C] All direct @google/genai calls failed; attempting callGeminiModel REST fallback...');
          const llmFallback = await callGeminiModel({
            systemInstruction,
            userPrompt: request,
            jsonMode: true,
            thinkingLevel: 'low',
            maxOutputTokens: 12000,
            preferredModels: candidateModels,
            timeoutMs: plannerTimeoutMs,
          });
          response = { text: llmFallback.text, usageMetadata: llmFallback.usageMetadata || null };
          modelUsed = llmFallback.modelUsed || model;
          break;
        } catch (restErr) {
          const providerStatus = Number(restErr?.status || providerError?.status || providerError?.statusCode);
          const detail = String(restErr?.message || providerDetail).slice(0, 1200);
          console.error(`[PIPELINE-C] All planner candidate models failed:`, detail);
          const responseStatus = Number.isFinite(providerStatus) && providerStatus >= 400 && providerStatus < 500 ? providerStatus : 502;
          throw fail(`Story planner request failed${Number.isFinite(providerStatus) ? ` (provider HTTP ${providerStatus})` : ''}: ${detail}`, responseStatus);
        }
      }
    }
  }
  let plan;
  try { plan = parseJson(response.text); } catch (error) { throw fail(`${modelUsed} returned an invalid JSON story plan: ${error.message}`); }
  if (plan?.status === 'needs_input') throw fail(plan.issue || 'The supplied script needs adjustment before generation.', 422);
  if (!plan || typeof plan !== 'object') {
    throw fail(`${modelUsed} returned an empty story plan. Please retry.`);
  }
  plan.status = 'ready';
  plan.characters = Array.isArray(plan.characters) ? plan.characters : [];
  plan.locations = Array.isArray(plan.locations) && plan.locations.length
    ? plan.locations
    : [{ locationId: 'loc-1', name: 'Primary location', description: `Coherent visual setting for ${String(input || '').slice(0, 200)}`, referenceIds: [] }];
  plan.props = Array.isArray(plan.props) ? plan.props : [];
  plan.references = Array.isArray(plan.references) ? plan.references : [];
  plan.hookSuggestions = Array.isArray(plan.hookSuggestions) ? plan.hookSuggestions : [];

  if (templateId === 'productAd' && !plan.props.length) {
    plan.props.push({
      propId: 'product-hero',
      name: adBrief?.product?.name || 'Hero Product',
      description: adBrief?.product?.description || String(input || 'Featured advertised product').slice(0, 300),
      referenceIds: plan.references.filter((r) => r?.kind === 'product').map((r) => r.referenceId),
    });
  }

  const rawBeats = Array.isArray(plan.beats) && plan.beats.length
    ? plan.beats
    : Array.isArray(plan.scenes) && plan.scenes.length
      ? plan.scenes
      : [];
  if (!rawBeats.length) {
    throw fail(`${modelUsed} returned a plan with 0 storyboard beats. Please retry.`);
  }

  // Preserve Hydrogen AI's dynamic story-driven beat durations (1s, 2s, 3s, 4s, 5s+)
  // while guaranteeing exact clip boundaries (0..clip.durationSec), >= 1s per beat, and zero gaps/overlaps.
  const normalizedBeats = [];
  const normalizedTimingSchedule = [];
  let runningBeatId = 1;
  for (const clip of schedule.clips) {
    const clipEndGlobal = clip.startSec + clip.durationSec;
    // Match beats assigned to this clipIndex, or falling within this clip's global time window.
    let clipRawBeats = rawBeats.filter((b) => Number(b.clipIndex) === clip.clipIndex);
    if (!clipRawBeats.length) {
      clipRawBeats = rawBeats.filter((b) => {
        const gs = Number(b.globalStartSec);
        return Number.isFinite(gs) && gs >= clip.startSec - 0.01 && gs < clipEndGlobal - 0.01;
      });
    }
    if (!clipRawBeats.length) {
      // Fall back to proportional slice of rawBeats for this clip.
      const clipIdxZero = clip.clipIndex - 1;
      const startIdx = Math.floor((clipIdxZero * rawBeats.length) / schedule.clips.length);
      const endIdx = Math.max(startIdx + 1, Math.floor(((clipIdxZero + 1) * rawBeats.length) / schedule.clips.length));
      clipRawBeats = rawBeats.slice(startIdx, endIdx);
    }
    // Cap beat count per clip so every beat can be >= 1s.
    const maxBeatsInClip = Math.max(1, Math.floor(clip.durationSec));
    if (clipRawBeats.length > maxBeatsInClip) {
      clipRawBeats = clipRawBeats.slice(0, maxBeatsInClip);
    }

    // Compute AI-chosen raw durations (1s, 2s, 3s, or 4s MAX — never > 4s) and normalize to clip.durationSec.
    const MAX_BEAT_SEC = 4;
    const rawDurs = clipRawBeats.map((b) => {
      const localSpan = Number(b.endSec) - Number(b.startSec);
      const globalSpan = Number(b.globalEndSec) - Number(b.globalStartSec);
      const dur = Number.isFinite(localSpan) && localSpan >= 0.5
        ? localSpan
        : Number.isFinite(globalSpan) && globalSpan >= 0.5
          ? globalSpan
          : Number(b.duration) >= 0.5 ? Number(b.duration) : 3;
      return Math.max(1, Math.min(MAX_BEAT_SEC, Math.round(dur)));
    });

    // Ensure enough beats in this clip so no beat ever has to exceed 4s.
    const targetClipDur = Math.max(1, Math.round(clip.durationSec));
    const minBeatsNeeded = Math.ceil(targetClipDur / MAX_BEAT_SEC);
    while (clipRawBeats.length < minBeatsNeeded && clipRawBeats.length < targetClipDur) {
      let splitIdx = 0;
      for (let j = 1; j < rawDurs.length; j += 1) {
        if (rawDurs[j] > rawDurs[splitIdx]) splitIdx = j;
      }
      const origDur = rawDurs[splitIdx];
      const firstHalf = Math.max(1, Math.floor(origDur / 2));
      const secondHalf = Math.max(1, origDur - firstHalf);
      const origBeat = clipRawBeats[splitIdx];
      clipRawBeats.splice(splitIdx, 1, origBeat, { ...origBeat, spokenLines: [], sfxCues: [] });
      rawDurs.splice(splitIdx, 1, firstHalf, secondHalf);
    }

    // Adjust integer durations to sum exactly to clip.durationSec while staying strictly within 1s..4s.
    let durSum = rawDurs.reduce((s, d) => s + d, 0);
    if (durSum !== targetClipDur) {
      const scaled = rawDurs.map((d) => Math.max(1, Math.min(MAX_BEAT_SEC, Math.round((d / Math.max(1, durSum)) * targetClipDur))));
      let diff = targetClipDur - scaled.reduce((s, d) => s + d, 0);
      let guard = 0;
      while (diff !== 0 && guard < 120) {
        guard += 1;
        if (diff > 0) {
          let shortestIdx = -1;
          for (let j = 0; j < scaled.length; j += 1) {
            if (scaled[j] < MAX_BEAT_SEC && (shortestIdx < 0 || scaled[j] < scaled[shortestIdx])) shortestIdx = j;
          }
          if (shortestIdx < 0) break;
          scaled[shortestIdx] += 1;
          diff -= 1;
        } else {
          let longestIdx = -1;
          for (let j = 0; j < scaled.length; j += 1) {
            if (scaled[j] > 1 && (longestIdx < 0 || scaled[j] > scaled[longestIdx])) longestIdx = j;
          }
          if (longestIdx < 0) break;
          scaled[longestIdx] -= 1;
          diff += 1;
        }
      }
      for (let j = 0; j < rawDurs.length; j += 1) rawDurs[j] = scaled[j];
    }

    let localCursor = 0;
    for (let j = 0; j < clipRawBeats.length; j += 1) {
      const source = clipRawBeats[j] || {};
      const beatDur = j === clipRawBeats.length - 1
        ? Math.max(1, clip.durationSec - localCursor)
        : rawDurs[j];
      const startSec = localCursor;
      const endSec = Math.min(clip.durationSec, localCursor + beatDur);
      const globalStartSec = clip.startSec + startSec;
      const globalEndSec = clip.startSec + endSec;
      const beatId = runningBeatId++;
      normalizedTimingSchedule.push({ beatId, clipIndex: clip.clipIndex, globalStartSec, globalEndSec, startSec, endSec });
      normalizedBeats.push({
        ...source,
        beatId,
        clipIndex: clip.clipIndex,
        globalStartSec,
        globalEndSec,
        startSec,
        endSec,
        storySceneId: String(source.storySceneId || `scene-${beatId}`),
        label: String(source.label || `BEAT ${beatId}`),
        visual: String(source.visual || source.text || `Cinematic shot continuing ${String(input || 'the story').slice(0, 160)}`).trim(),
        camera: String(source.camera || source.cameraMove || 'Smooth cinematic push-in').trim(),
        locationIds: Array.isArray(source.locationIds) ? source.locationIds : [],
        characterIds: Array.isArray(source.characterIds) ? source.characterIds : [],
        spokenLines: Array.isArray(source.spokenLines) ? source.spokenLines : [],
        ambience: String(source.ambience || 'Natural room tone and scene ambience').trim(),
        sfxCues: Array.isArray(source.sfxCues) ? source.sfxCues : [],
        openingState: String(source.openingState || 'Clean opening composition continuing the scene.').trim(),
        endingState: String(source.endingState || 'Clear terminal pose ready for the next beat.').trim(),
      });
      localCursor = endSec;
    }
  }
  schedule.beats = normalizedTimingSchedule;
  plan.beats = normalizedBeats;

  // Align clips to the authoritative clip schedule.
  const rawClips = Array.isArray(plan.clips) ? plan.clips : [];
  plan.clips = schedule.clips.map((expected, index) => {
    const source = rawClips[index] || {};
    const clipBeats = plan.beats.filter((b) => Number(b.clipIndex) === expected.clipIndex);
    const defaultHandoff = {
      type: index === 0 ? 'intentional_cut' : 'continuation',
      match: 'Preserve character identity, wardrobe, lighting temperature, and spatial continuity.',
      nextAction: clipBeats[0]?.visual || 'Continue the visual narrative smoothly.',
      audio: 'Carry natural room tone cleanly across the transition.',
    };
    return {
      ...source,
      clipIndex: expected.clipIndex,
      startSec: expected.startSec,
      durationSec: expected.durationSec,
      referenceIds: Array.isArray(source.referenceIds) ? source.referenceIds : [],
      openingState: String(source.openingState || clipBeats[0]?.openingState || 'Clean opening frame matching scene continuity.').trim(),
      endingState: String(source.endingState || clipBeats.at(-1)?.endingState || 'Stable terminal frame ready for handoff.').trim(),
      handoff: source.handoff && typeof source.handoff === 'object'
        ? {
            type: source.handoff.type === 'continuation' || source.handoff.type === 'intentional_cut' ? source.handoff.type : defaultHandoff.type,
            match: String(source.handoff.match || defaultHandoff.match),
            nextAction: String(source.handoff.nextAction || defaultHandoff.nextAction),
            audio: String(source.handoff.audio || defaultHandoff.audio),
          }
        : defaultHandoff,
    };
  });

  const characterIds = new Set((plan.characters || []).map((character) => character.characterId));
  const characterForName = (name) => plan.characters?.find((character) => character.name?.toLowerCase() === String(name || '').trim().toLowerCase());
  const resolveSpeakerId = (rawSpeakerId) => {
    const id = String(rawSpeakerId || '').trim();
    if (!id || id.toLowerCase() === 'narrator' || id.toLowerCase() === 'voiceover') return 'narrator';
    if (characterIds.has(id)) return id;
    const byName = characterForName(id);
    if (byName?.characterId) return byName.characterId;
    return 'narrator';
  };
  const locationIds = new Set((plan.locations || []).map((location) => location.locationId));
  const fallbackLocationId = plan.locations[0]?.locationId;
  const referenceIds = new Set((plan.references || []).map((reference) => reference.referenceId));

  plan.clips.forEach((clip) => {
    clip.referenceIds = (clip.referenceIds || []).filter((id) => referenceIds.has(id));
  });

  plan.beats.forEach((beat, index) => {
    const timing = schedule.beats[index];
    const beatDuration = Math.max(0.5, timing.endSec - timing.startSec);
    const clipGlobalStart = timing.globalStartSec - timing.startSec;

    beat.characterIds = (beat.characterIds || [])
      .map((id) => (characterIds.has(id) ? id : characterForName(id)?.characterId || null))
      .filter(Boolean);
    beat.locationIds = (beat.locationIds || []).filter((id) => locationIds.has(id));
    if (!beat.locationIds.length && fallbackLocationId) {
      beat.locationIds = [fallbackLocationId];
    }

    beat.sfxCues = (beat.sfxCues || []).filter((cue) => cue && String(cue.description || '').trim()).map((cue) => {
      let startSec = Number(cue.startSec);
      let endSec = Number(cue.endSec);
      if (Number.isFinite(startSec) && Number.isFinite(endSec) && endSec > startSec) {
        // Accept either beat-relative cues or global-timeline cues, then store clip-local times.
        if (timing.startSec > 0.01 && startSec >= 0 && startSec < timing.startSec - 0.01 && endSec <= beatDuration + 0.01) {
          startSec += timing.startSec;
          endSec += timing.startSec;
        } else if (startSec >= timing.globalStartSec - 0.01 && endSec <= timing.globalEndSec + 0.01 && startSec > timing.endSec + 0.01) {
          startSec -= clipGlobalStart;
          endSec -= clipGlobalStart;
        }
        if (endSec <= timing.startSec || startSec >= timing.endSec) {
          startSec = timing.startSec;
          endSec = Math.min(timing.endSec, startSec + Math.min(1, beatDuration));
        } else {
          startSec = Math.max(timing.startSec, startSec);
          endSec = Math.min(timing.endSec, endSec);
        }
      } else {
        startSec = timing.startSec;
        endSec = Math.min(timing.endSec, startSec + Math.min(1, beatDuration));
      }
      if (endSec <= startSec) endSec = Math.min(timing.endSec, startSec + Math.min(0.5, beatDuration));
      return {
        description: String(cue.description || '').trim(),
        visibleTrigger: String(cue.visibleTrigger || 'On-screen visual action').trim(),
        startSec,
        endSec,
      };
    });

    if (voiceEnabled === false) {
      beat.spokenLines = [];
      return;
    }

    let lines = Array.isArray(beat.spokenLines) ? beat.spokenLines.filter((line) => String(line?.text || '').trim()) : [];
    if (!lines.length) {
      const legacyLines = [];
      if (typeof beat.narration === 'string' && beat.narration.trim()) legacyLines.push({ speakerId: 'narrator', text: beat.narration.trim(), delivery: 'Natural narration.' });
      if (typeof beat.dialogue === 'string' && beat.dialogue.trim()) {
        const match = beat.dialogue.match(/^([^:]{1,80}):\s*(.+)$/s);
        const character = match ? characterForName(match[1].trim()) : plan.characters?.[0];
        legacyLines.push({ speakerId: character?.characterId || 'narrator', text: match ? match[2].trim() : beat.dialogue.trim(), delivery: 'Natural, emotionally truthful dialogue.' });
      }
      lines = legacyLines;
    }
    beat.spokenLines = lines.map((line) => {
      let startSec = Number(line.startSec);
      let endSec = Number(line.endSec);
      if (!Number.isFinite(startSec) || startSec < timing.startSec - 0.01 || startSec >= timing.endSec) startSec = timing.startSec;
      if (!Number.isFinite(endSec) || endSec <= startSec) endSec = timing.endSec;
      if (endSec > timing.endSec + 0.01) endSec = timing.endSec;
      return {
        ...line,
        speakerId: resolveSpeakerId(line.speakerId),
        text: String(line.text || '').trim(),
        delivery: String(line.delivery || 'Natural, clear delivery.').trim(),
        startSec,
        endSec,
      };
    });
  });

  if (voiceEnabled !== false && !plan.beats.some((beat) => beat.spokenLines.length)) {
    const fallbackSpeech = String(plan.voiceover || plan.storyArc || (inputType === 'verbatim_script' ? input : '') || '').trim();
    if (fallbackSpeech) {
      spokenTextToTimedLines(fallbackSpeech, schedule.beats).forEach((lines, index) => { plan.beats[index].spokenLines = lines; });
    }
  }
  const allLines = plan.beats.flatMap((beat) => beat.spokenLines);
  if ((templateId === 'zack3d' || templateId === 'productAd') && voiceEnabled !== false && allLines.length) {
    const originalHookDirection = String(allLines[0].delivery || '');
    const hookDirection = templateId === 'productAd'
      ? 'PRODUCT AD HOOK: begin immediately with natural curiosity or recognition of the supplied customer need; emphasize the product-relevant question without sounding like an announcer or making an unsupported claim.'
      : 'OPENING HOOK: begin immediately, with an alert, curious, confident energy lift; punch the key word, use a slight pitch rise for a question, and leave a short pause at the end. Do not shout or sound like an announcer. Preserve the line\'s natural emotion.';
    allLines[0].delivery = `${hookDirection} ${originalHookDirection}`.trim();
    if (allLines[1]) {
      const originalFollowDirection = String(allLines[1].delivery || '');
      allLines[1].delivery = `AFTER THE HOOK: relax into a warm, clear, natural conversational tone at a calmer pace while keeping the viewer curious. ${originalFollowDirection}`.trim();
    }
  }
  if (voiceEnabled !== false && !allLines.length) {
    throw fail(`${modelUsed} returned no timed spoken lines for a speech-enabled video. Please retry.`);
  }
  const transcript = allLines.map((line) => line.text).join(' ').trim();
  if (transcript) {
    plan.voiceover = transcript;
  } else if (voiceEnabled === false) {
    plan.voiceover = '';
  }
  if (templateId === 'productAd') {
    try {
      validateProductAdPlan(plan, adBrief, { voiceEnabled: voiceEnabled !== false });
    } catch (adValErr) {
      if (adValErr?.status === 422 || /prohibited/i.test(String(adValErr?.message || ''))) {
        throw adValErr;
      }
      console.warn('[PIPELINE-C] Non-fatal productAd rubric validation warning:', adValErr?.message || adValErr);
    }
  }
  plan.storyArc = String(plan.storyArc || '');
  plan.title = String(plan.title || 'Untitled story');
  const planningUsage = extractGeminiUsage(response, request.length, String(response?.text || '').length);
  const phase1Model = agentBrief?.modelUsed || 'gemini-4-hydrogen';
  const phase1Cost = knowledgeUsage
    ? calculateVertexShortsCost({
        model: phase1Model,
        inputTokens: knowledgeUsage.inputTokens,
        outputTokens: knowledgeUsage.outputTokens,
        marginMultiplier: 1.0,
        minShorts: 0,
      })
    : null;
  const phase2Cost = calculateVertexShortsCost({
    model: modelUsed,
    inputTokens: planningUsage.inputTokens,
    outputTokens: planningUsage.outputTokens,
    marginMultiplier: 1.0,
    minShorts: 0,
  });
  const tokenUsage = knowledgeUsage ? mergeTokenUsages([knowledgeUsage, planningUsage]) : planningUsage;
  const combinedWholesaleUsd = +((phase1Cost?.wholesaleUsd || 0) + phase2Cost.wholesaleUsd).toFixed(6);
  const combinedInr = +((phase1Cost?.totalInr || 0) + phase2Cost.totalInr).toFixed(2);
  const costBreakdown = {
    model: agentMode ? `${phase1Model} + ${modelUsed}` : modelUsed,
    inputTokens: tokenUsage.inputTokens,
    outputTokens: tokenUsage.outputTokens,
    totalTokens: tokenUsage.totalTokens,
    llmUsd: combinedWholesaleUsd,
    asrUsd: 0,
    infraUsd: 0,
    wholesaleUsd: combinedWholesaleUsd,
    marginPct: 0,
    totalWithMarginUsd: combinedWholesaleUsd,
    totalInr: combinedInr,
    shortsDeducted: tokenUsage.totalTokens > 0 ? Math.max(1, Math.ceil(combinedInr)) : 0,
    agentBreakdown: agentMode
      ? [
          ...(phase1Cost ? [{ agent: 'ZeroLens_AI_Showrunner', model: phase1Model, ...phase1Cost }] : []),
          { agent: 'zerolens_creative_director', model: modelUsed, ...phase2Cost },
        ]
      : [{ agent: 'planner', model: modelUsed, ...phase2Cost }],
  };
  if (agentMode) {
    plan.agentMode = true;
    plan.agentBrief = agentBrief;
    plan.clips = plan.clips.map((clip) => ({
      ...clip,
      omniFlashPrompt: formatOmniFlash12Prompt({
        clip,
        clipBeats: plan.beats.filter((beat) => Number(beat.clipIndex) === Number(clip.clipIndex)),
        plan,
        templateId,
        topic: input,
        agentBrief,
      }),
    }));
    if (agentTrace[0] && phase1Cost) {
      agentTrace[0] = {
        ...agentTrace[0],
        inputTokens: phase1Cost.inputTokens,
        outputTokens: phase1Cost.outputTokens,
        totalTokens: phase1Cost.totalTokens,
        wholesaleUsd: phase1Cost.wholesaleUsd,
        totalInr: phase1Cost.totalInr,
      };
    }
    const isCloudStep2 = agentBrief?.source === 'vertex-agent-engine';
    agentTrace.push({
      step: 2,
      agent: isCloudStep2
        ? (templateId === 'microDrama' ? 'Micro Drama Beat & Omni Flash Formatter' : 'Omni Flash 1.2 Beat Formatter')
        : 'zerolens_creative_director',
      model: modelUsed,
      status: 'completed',
      summary: `${plan.beats.length} ${templateId === 'microDrama' ? 'micro-drama' : 'commercial'} beats across ${plan.clips.length} Omni Flash 1.2 segment(s) (${agentBrief?.storyFramework || ''})`,
      inputTokens: phase2Cost.inputTokens,
      outputTokens: phase2Cost.outputTokens,
      totalTokens: phase2Cost.totalTokens,
      wholesaleUsd: phase2Cost.wholesaleUsd,
      totalInr: phase2Cost.totalInr,
    });
    plan.agentTrace = agentTrace;
  }
  // Existing Pipeline C UI consumes scenes as timed beats; keep this view derived.
  plan.scenes = plan.beats.map((beat) => ({ ...beat, sceneNumber: Number(String(beat.storySceneId).match(/\d+/)?.[0]) || beat.beatId, label: beat.label || `BEAT ${beat.beatId}`, narration: beat.spokenLines.filter((line) => line.speakerId === 'narrator').map((line) => line.text).join(' '), dialogue: beat.spokenLines.filter((line) => line.speakerId !== 'narrator').map((line) => `${plan.characters.find((character) => character.characterId === line.speakerId)?.name || line.speakerId}: ${line.text}`).join(' '), visual: beat.visual, cameraMove: beat.camera, audio: [beat.ambience, ...beat.sfxCues.map((cue) => cue.description)].filter(Boolean).join('; ') }));
  return { plan, modelUsed, schedule, tokenUsage, costBreakdown };
}
