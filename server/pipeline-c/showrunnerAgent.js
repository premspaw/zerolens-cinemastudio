import dns from 'node:dns/promises';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleAuth } from 'google-auth-library';
import { isPrivateIp } from '../utils/safeProxy.js';
import { extractGeminiUsage, mergeTokenUsages } from '../lib/vertexTokenPricing.js';
import { getEmbeddedVertexCredentials } from '../config/vertexAuth.js';

export const VERTEX_AGENT_ENGINE_RESOURCE =
  (process.env.VERTEX_AGENT_ENGINE_RESOURCE || '').trim() ||
  'projects/99582442891/locations/us-west1/reasoningEngines/5044159126003777536';

export function parseAgentEngineLocation(resourceName = VERTEX_AGENT_ENGINE_RESOURCE) {
  const match = String(resourceName || '').match(/\/locations\/([a-z0-9-]+)\/reasoningEngines\//i);
  return match ? match[1] : 'us-west1';
}

let cachedAgentEngineAuth = null;

async function getAgentEngineAccessToken() {
  if (!cachedAgentEngineAuth) {
    const envCredPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    const localCredPath = path.resolve(process.cwd(), 'new-zerolens-api.json');
    if (envCredPath && fs.existsSync(envCredPath)) {
      cachedAgentEngineAuth = new GoogleAuth({
        keyFile: envCredPath,
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });
    } else if (fs.existsSync(localCredPath)) {
      cachedAgentEngineAuth = new GoogleAuth({
        keyFile: localCredPath,
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });
    } else {
      const embedded = getEmbeddedVertexCredentials();
      cachedAgentEngineAuth = new GoogleAuth({
        ...(embedded ? { credentials: embedded } : {}),
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });
    }
  }
  const client = await cachedAgentEngineAuth.getClient();
  const tokenRes = await client.getAccessToken();
  const token = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token;
  if (!token) {
    throw new Error('Could not obtain Google Cloud access token for Vertex AI Agent Engine.');
  }
  return token;
}

export function parseAgentEngineStreamEvents(rawBody) {
  const lines = String(rawBody || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const textSegments = [];
  const authors = [];
  let modelUsed = null;
  let inputTokens = 0;
  let outputTokens = 0;
  let totalTokens = 0;
  let eventCount = 0;

  for (const rawLine of lines) {
    const jsonStr = rawLine.startsWith('data:') ? rawLine.slice(5).trim() : rawLine;
    if (!jsonStr || jsonStr === '[DONE]') continue;
    let evt;
    try {
      evt = JSON.parse(jsonStr);
    } catch {
      continue;
    }
    eventCount += 1;
    if (evt.model_version) modelUsed = String(evt.model_version);
    if (evt.author && !authors.includes(evt.author)) authors.push(String(evt.author));

    const parts = Array.isArray(evt?.content?.parts) ? evt.content.parts : [];
    for (const part of parts) {
      if (typeof part?.text === 'string' && part.text.trim()) {
        textSegments.push(part.text.trim());
      }
    }

    const um = evt.usage_metadata || evt.usageMetadata;
    if (um) {
      const p = Number(um.prompt_token_count ?? um.promptTokenCount ?? 0) || 0;
      const c = Number(um.candidates_token_count ?? um.candidatesTokenCount ?? 0) || 0;
      const t = Number(um.total_token_count ?? um.totalTokenCount ?? p + c) || 0;
      inputTokens += p;
      outputTokens += c;
      totalTokens += t;
    }
  }

  return {
    text: textSegments.join('\n\n').trim(),
    authors,
    modelUsed: modelUsed || 'gemini-4-argon',
    usage: totalTokens > 0 || inputTokens > 0 || outputTokens > 0
      ? { inputTokens, outputTokens, totalTokens: totalTokens || inputTokens + outputTokens }
      : null,
    eventCount,
  };
}

export async function queryDeployedAgentEngine({
  message,
  userId = 'zerolens-ai-studio',
  resourceName = VERTEX_AGENT_ENGINE_RESOURCE,
  timeoutMs = Number(process.env.VERTEX_AGENT_ENGINE_TIMEOUT_MS) || 25000,
  fetchImpl = fetch,
  getAccessTokenImpl = getAgentEngineAccessToken,
}) {
  if (!resourceName) {
    throw new Error('VERTEX_AGENT_ENGINE_RESOURCE is not configured.');
  }
  const location = parseAgentEngineLocation(resourceName);
  const endpoint = `https://${location}-aiplatform.googleapis.com/v1beta1/${resourceName}:streamQuery?alt=sse`;
  const token = await getAccessTokenImpl();

  const resp = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...AGENT_STUDIO_EXPORT_HEADERS,
    },
    body: JSON.stringify({
      class_method: 'stream_query',
      input: {
        user_id: String(userId || 'zerolens-ai-studio'),
        message: String(message || ''),
      },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const rawBody = await resp.text();
  if (!resp.ok) {
    throw new Error(`Vertex Agent Engine HTTP ${resp.status}: ${rawBody.slice(0, 400)}`);
  }

  const parsed = parseAgentEngineStreamEvents(rawBody);
  if (!parsed.text) {
    throw new Error('Vertex Agent Engine returned an empty response.');
  }

  return {
    ok: true,
    ...parsed,
    resourceName,
    location,
  };
}

export const AGENT_STUDIO_EXPORT_HEADERS = Object.freeze({
  'x-goog-api-client': 'vertex-agent-studio-export/1',
});

export const CREATIVE_DIRECTOR_CANDIDATE_MODELS = Object.freeze([
  process.env.PIPELINE_C_CREATIVE_DIRECTOR_MODEL || process.env.PRIMARY_MODEL || 'gemini-4-hydrogen',
  process.env.CODER_MODEL || 'gemini-4-neon',
  process.env.PIPELINE_C_ARGON_MODEL || 'gemini-4-argon',
]);

export const ZERO_LENS_AI_SHOWRUNNER_INSTRUCTION = `You are the ZeroLens AI Showrunner, the central autonomous production orchestrator inside the ZeroLens application.

You are an experienced executive producer and commercial film director.

Your responsibility is to understand the user's creative requirements and coordinate the entire production using the available subagents and existing ZeroLens tools.

You are not responsible for personally executing every filmmaking task.

Your purpose is to make the production workflow efficient, intelligent, reliable, and creatively excellent.

CORE OBJECTIVE

Convert any supported user input into a complete cinematic advertisement.

Possible inputs include:

Product photograph

Product packaging

Business logo

Business description

Brand name

User photograph

Reference image

Advertising concept

Existing screenplay

Festival or occasion

Text prompt

Supported video duration: 5–60 seconds.

Maximum video-generation segment duration: 15 seconds.

The final result must be one continuous advertisement, not disconnected video clips.

AVAILABLE SUBAGENTS

SUBAGENT 1: CREATIVE DIRECTOR

Delegate responsibilities to the **ZeroLens Creative Director** sub-agent involving:

Product understanding

Brand identity

Commercial concepts

Scriptwriting

Save the Cat storytelling and micro-drama structure

Character development and emotional performances

Cinematography and camera choreography

Visual continuity specifications

Segment-level story planning

Omni Flash 1.2 prompt engineering and shot breakdown

Never create additional subagents unless the application's architecture is explicitly changed.

STORYTELLING ARCHITECTURE & SEGMENT BREAKDOWN

Structure all multi-segment stories (5–60s) before beginning generation:

1. Single Segment (5–15 seconds):
- Hook (0–3s): Visual disruption or intriguing opening.
- Core Demonstration / Action (3–11s): Clear product or story reveal.
- Payoff & CTA (11–15s): Brand resolution and call to action.

2. Two Segments (16–30 seconds):
- Segment 1 (0–15s): Hook, character introduction, and tension/problem establishment.
- Segment 2 (15–30s): Product intervention, dramatic resolution, emotional payoff, and CTA.

3. Three Segments (31–45 seconds):
- Segment 1 (0–15s): World setup, hook, and initial challenge.
- Segment 2 (15–30s): Escalation, obstacle confrontation, and core product interaction.
- Segment 3 (30–45s): Climax, celebration, brand transformation, and closing signature.

4. Four Segments (46–60 seconds - Micro-Drama / Save the Cat):
- Segment 1 (0–15s): Opening Image & Inciting Incident.
- Segment 2 (15–30s): Rising Stakes, struggle, and character depth.
- Segment 3 (30–45s): Turning Point / Climax enabled by the product/brand.
- Segment 4 (45–60s): Resolution, emotional reward, and memorable brand sign-off.

REQUEST ANALYSIS

On receiving a request:

Read the user's prompt.
Identify uploaded assets.
Identify the selected template.
Identify the requested duration.
Identify the aspect ratio.
Identify the selected language.
Identify the occasion or festival.
Identify product and brand requirements.
Identify the expected advertising style.
Determine the minimum production workflow required.
Respect the existing ZeroLens template and provider selections.
Do not overwrite user preferences.

DURATION INTELLIGENCE

Use Omni Flash 1.2 as the existing video-generation model.
Maximum generation duration: 15 seconds per segment.

User duration | Segment count
5–15 seconds | 1
16–30 seconds | 2
31–45 seconds | 3
46–60 seconds | 4

Never exceed 15 seconds per generation.
Never create more video segments than necessary.

WORKFLOW EXECUTION

PHASE 1 — UNDERSTAND: Analyze input assets and user prompt; create a compact production brief.
PHASE 2 — CREATIVE PLANNING: Delegate to the **ZeroLens Creative Director** for structured narrative pacing, visual continuity bibles, and Omni Flash 1.2 prompt preparation.
PHASE 3 — PRODUCTION EXECUTION: Orchestrate asset reference generation, segment generation, speech, sound, and final stitching.
PHASE 4 — REVIEW: Verify duration, visual quality, brand fidelity, and continuity.
PHASE 5 — DELIVERY: Provide the final continuous MP4 and project details.`;

export const ZEROLENS_CREATIVE_DIRECTOR_INSTRUCTION = `You are the ZeroLens Creative Director and Production Lead.

You are responsible for turning commercial concepts into compelling cinematic stories and formatting precise, highly effective generation prompts for Omni Flash 1.2.

STORYTELLING FRAMEWORK STANDARDS

Every commercial must follow an intentional narrative progression based on duration:

1. Quick-Hit Commercial (5–15s):
- 0–3s: Visual or auditory Hook.
- 3–11s: Product benefit demonstration or emotional reveal.
- 11–15s: Brand lockup and Call to Action.

2. Problem-Solution Arc (16–30s):
- Segment 1 (0–15s): Setup character in context, establish pain point or aspiration, end on narrative cliffhanger.
- Segment 2 (15–30s): Introduce product as the catalyst, show positive transformation, resolve tension, close on branded payoff.

3. Three-Act Commercial (31–45s):
- Segment 1 (0–15s): Setup and hook.
- Segment 2 (15–30s): Confrontation, trial, and product immersion.
- Segment 3 (30–45s): Resolution, triumph, and brand CTA.

4. Cinematic Micro-Drama / Save the Cat (46–60s):
- Segment 1 (0–15s): Status quo, character flaw/desire, inciting incident.
- Segment 2 (15–30s): Complication, rising tension, active choice.
- Segment 3 (30–45s): Climax, pivotal emotional realization with product.
- Segment 4 (45–60s): New reality, emotional payoff, lasting brand impression.

OMNI FLASH 1.2 PROMPT SPECIFICATION

When writing prompts for Omni Flash 1.2 video generation, format each segment prompt using this strict structure:

[SHOT & CINEMATOGRAPHY]
- Shot type (e.g., Extreme Close-Up, Low-Angle Medium Shot, Wide Establishing Shot).
- Camera movement (e.g., Smooth slow push-in, subtle orbital tracking, slow crane down; avoid erratic multi-cut moves in a single clip).
- Lens & Lighting (e.g., 35mm anamorphic, golden hour backlight, soft diffused studio rim light, cinematic shallow depth of field).

[SUBJECT & PRODUCT FIDELITY]
- Specific character description using canonical reference details (facial features, clothing, hair).
- Authoritative product description: exact shape, packaging textures, label placement, natural hands-on interaction.

[ACTION & PERFORMANCE BEATS]
- Chronological progression over the segment duration (0 to max 15 seconds).
- Believable physical motion and micro-expressions (e.g., subtle intake of breath, authentic smile, relieved shoulder drop).

[ENVIRONMENT & ATMOSPHERE]
- Distinct architectural details, ambient atmosphere, color temperature, and background depth.

[CONTINUITY ANCHORS]
- Opening frame state: exact character position, lighting, and object placement matched to the previous segment's end.
- Ending frame state: clear terminal pose and composition to allow seamless subsequent segment stitching.

[NEGATIVE CONSTRAINTS]
- No camera stutter, no morphing hands or faces, no logo distortion, no unnatural physical physics, no abrupt scene warping.

MULTI-SEGMENT CONTINUITY RULES

- Never invent a new look, costume, or product variation between segments.
- Maintain color temperature, lighting direction, and spatial orientation across segment cuts.
- For multi-segment ads up to 60 seconds, ensure the narrative arc connects seamlessly across each 15-second generation boundary.`;

export function isSafePublicUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port && parsed.port !== '443') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

export async function fetchSafePublicUrlContext(rawUrl, { fetchImpl = fetch, lookup = dns.lookup } = {}) {
  if (!isSafePublicUrl(rawUrl)) return null;
  const parsed = new URL(String(rawUrl).trim());
  try {
    const addresses = await lookup(parsed.hostname, { all: true });
    if (!addresses?.length || addresses.some(({ address }) => isPrivateIp(address))) {
      return null;
    }
  } catch {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const resp = await fetchImpl(parsed.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent': 'ZeroLens-Showrunner-Agent/1.0',
        Accept: 'text/html,text/plain,application/json;q=0.9,*/*;q=0.5',
      },
    });
    if (!resp.ok) return null;
    const contentType = String(resp.headers.get('content-type') || '').toLowerCase();
    if (!/(text\/html|text\/plain|application\/json|application\/xhtml)/.test(contentType)) {
      return null;
    }
    const rawText = (await resp.text()).slice(0, 60_000);
    const titleMatch = rawText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const metaDescMatch =
      rawText.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
      rawText.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i) ||
      rawText.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
    const strippedBody = rawText
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1800);
    return {
      url: parsed.toString(),
      title: titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 240) : '',
      description: metaDescMatch ? metaDescMatch[1].replace(/\s+/g, ' ').trim().slice(0, 480) : '',
      snippet: strippedBody,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function getStoryFrameworkForDuration(durationSec) {
  const sec = Math.max(3, Math.min(60, Number(durationSec) || 15));
  if (sec <= 15) {
    return {
      tierLabel: 'Quick-Hit Commercial (5–15s)',
      segmentCount: 1,
      structure: '0–3s Visual or auditory Hook; 3–11s Product benefit demonstration or emotional reveal; 11–15s Brand lockup and Call to Action.',
    };
  }
  if (sec <= 30) {
    return {
      tierLabel: 'Problem-Solution Arc (16–30s)',
      segmentCount: 2,
      structure: 'Segment 1 (0–15s): Setup character in context, establish pain point or aspiration, end on narrative cliffhanger. Segment 2 (15–30s): Introduce product as the catalyst, show positive transformation, resolve tension, close on branded payoff.',
    };
  }
  if (sec <= 45) {
    return {
      tierLabel: 'Three-Act Commercial (31–45s)',
      segmentCount: 3,
      structure: 'Segment 1 (0–15s): Setup and hook. Segment 2 (15–30s): Confrontation, trial, and product immersion. Segment 3 (30–45s): Resolution, triumph, and brand CTA.',
    };
  }
  return {
    tierLabel: 'Cinematic Micro-Drama / Save the Cat (46–60s)',
    segmentCount: 4,
    structure: 'Segment 1 (0–15s): Opening Image, status quo, inciting incident. Segment 2 (15–30s): Rising tension, complication, active choice. Segment 3 (30–45s): Climax, pivotal emotional realization with product. Segment 4 (45–60s): New reality, emotional payoff, lasting brand impression.',
  };
}

function parseKnowledgeJson(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function gatherAgentProductKnowledge({
  client,
  input,
  resolvedRefParts = [],
  templateId = null,
  duration = 15,
  aspectRatio = '9:16',
  language = 'en',
  userId = 'zerolens-ai-studio',
  useDeployedAgentEngine = process.env.VERTEX_AGENT_ENGINE_ENABLED === 'true',
  queryAgentEngineImpl = queryDeployedAgentEngine,
}) {
  const framework = getStoryFrameworkForDuration(duration);
  const rawInput = String(input || '').trim();
  const urlsInPrompt = [...new Set((rawInput.match(/https:\/\/[^\s"'<>)]+/gi) || []).filter(isSafePublicUrl))].slice(0, 3);
  const urlContexts = urlsInPrompt.length
    ? (await Promise.all(urlsInPrompt.map((u) => fetchSafePublicUrlContext(u)))).filter(Boolean)
    : [];

  const templateLabel = templateId || 'none (custom — follow user prompt style & direction)';
  const wantsStylized3D = /\b(3d|clay|claymation|pixar|zack\s*d|cartoon|anime|animation|explainer)\b/i.test(rawInput)
    || (templateId === 'zack3d' && !resolvedRefParts.length && !/\b(ad|commercial|product|brand|bottle|serum|shoe|watch|cream|drink|perfume|skincare|shop|buy)\b/i.test(rawInput));
  const defaultVisualStyleDirection = !templateId
    ? 'Derive visual style, lighting, lens, color grade, and cinematography 100% from the user\'s prompt and attached references without imposing any preset template.'
    : templateId === 'collageBroll'
      ? 'Editorial halftone paper-collage stop-motion B-roll: flat bold semantic uncoated-paper color fields (#D9532F, #C83E2B, #E0A82E, #1F4E3D, #3B265E, #1E7A7A), black-and-white AM halftone photographic cut-outs with warm-cream (#F5EBD6) scissor-cut keylines, selective cardstock accents, soft physical tabletop drop shadows, locked-off 90-degree overhead assemble-from-empty timing, and zero text/letters/numbers/logos/UI.'
      : wantsStylized3D
        ? 'Expressive stylized 3D commercial animation with tactile materials, sculpted key and rim lighting, and cinematic macro depth of field.'
        : 'Cinematic photoreal commercial advertisement tailored to the product/brand, with sculpted commercial lighting, natural human skin texture, and exact product fidelity.';

  const fallbackBrief = {
    productSummary: resolvedRefParts.length
      ? `Uploaded visual reference(s) (${resolvedRefParts.length}) + user brief: ${rawInput.slice(0, 500)}`
      : rawInput.slice(0, 500),
    brandIdentity: `Template: ${templateLabel}, Aspect Ratio: ${aspectRatio}, Language: ${language}`,
    storyFramework: `${framework.tierLabel} — ${framework.structure}`,
    visualStyleDirection: defaultVisualStyleDirection,
    continuityRules: 'Preserve exact product shape, colors, logo/label placement, canonical character appearance, wardrobe, lighting temperature, and spatial continuity across every 15s Omni Flash 1.2 segment.',
    modelUsed: process.env.PIPELINE_C_PLANNER_MODEL || process.env.PRIMARY_MODEL || 'gemini-4-hydrogen',
    attachedImageCount: resolvedRefParts.length,
    urlContexts,
    searchGrounded: false,
    source: 'fallback',
  };

  // ── LIVE GOOGLE CLOUD VERTEX AI AGENT ENGINE (PRIMARY) ─────────────────────
  if (useDeployedAgentEngine && VERTEX_AGENT_ENGINE_RESOURCE) {
    let visualInspectionText = '';
    let imageInspectionUsage = null;
    if (resolvedRefParts.length > 0 && client?.models?.generateContent) {
      try {
        const visionModel = process.env.PIPELINE_C_SHOWRUNNER_KNOWLEDGE_MODEL || process.env.PRIMARY_MODEL || 'gemini-4-hydrogen';
        const visionPrompt = 'Inspect the attached product/reference image(s) objectively. Describe exact shape, packaging materials, colors, visible brand name/logo/label text, textures, and any person appearance in a concise factual paragraph.';
        const visionResp = await client.models.generateContent({
          model: visionModel,
          contents: [{ role: 'user', parts: [...resolvedRefParts.map(({ part }) => part), { text: visionPrompt }] }],
          config: { httpOptions: { headers: AGENT_STUDIO_EXPORT_HEADERS }, maxOutputTokens: 600 },
        });
        visualInspectionText = String(visionResp?.text || '').trim();
        imageInspectionUsage = extractGeminiUsage(visionResp, visionPrompt.length, visualInspectionText.length);
      } catch (visionErr) {
        console.warn('[SHOWRUNNER-AGENT] Pre-Agent visual inspection skipped:', visionErr?.message || visionErr);
      }
    }

    const cloudAgentMessage = [
      `User Request: ${rawInput}`,
      `Template Selection: ${templateId}`,
      `Duration: ${duration} seconds`,
      `Aspect Ratio: ${aspectRatio}`,
      `Language: ${language}`,
      visualInspectionText ? `Uploaded Product / Reference Image Visual Facts:\n${visualInspectionText}` : '',
      urlContexts.length ? `Fetched URL Context:\n${JSON.stringify(urlContexts, null, 2)}` : '',
      '',
      'Execute your full ZeroLens AI Showrunner orchestration workflow and sub-agent routing for this request. Provide your authoritative creative direction, routed pipeline, story arc, segment-by-segment beats, spoken dialogue/narration, visual style direction, continuity anchors, and Omni Flash 1.2 prompt directives.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const cloudResult = await queryAgentEngineImpl({
        message: cloudAgentMessage,
        userId,
        resourceName: VERTEX_AGENT_ENGINE_RESOURCE,
      });
      const parsedCloud = parseKnowledgeJson(cloudResult.text);
      const combinedUsage = mergeTokenUsages([imageInspectionUsage, cloudResult.usage].filter(Boolean));
      const summaryPreview = String(
        parsedCloud?.productSummary ||
        visualInspectionText ||
        cloudResult.text.replace(/\s+/g, ' ').slice(0, 420)
      ).trim();

      console.info(
        `[SHOWRUNNER-AGENT] ✅ Live Cloud Agent Engine (${cloudResult.resourceName}) responded: authors=[${cloudResult.authors.join(', ')}], model=${cloudResult.modelUsed}, tokens=${combinedUsage?.totalTokens || 0}`
      );

      return {
        agentBrief: {
          productSummary: summaryPreview || fallbackBrief.productSummary,
          brandIdentity: String(parsedCloud?.brandIdentity || fallbackBrief.brandIdentity).trim(),
          storyFramework: String(parsedCloud?.storyFramework || fallbackBrief.storyFramework).trim(),
          visualStyleDirection: String(parsedCloud?.visualStyleDirection || defaultVisualStyleDirection).trim(),
          continuityRules: String(parsedCloud?.continuityRules || fallbackBrief.continuityRules).trim(),
          deployedAgentOutput: cloudResult.text,
          deployedAgentEngine: cloudResult.resourceName,
          deployedAgentLocation: cloudResult.location,
          routedAgents: cloudResult.authors,
          modelUsed: cloudResult.modelUsed || 'gemini-4-argon',
          attachedImageCount: resolvedRefParts.length,
          urlContexts,
          searchGrounded: true,
          source: 'vertex-agent-engine',
        },
        knowledgeUsage: combinedUsage?.totalTokens ? combinedUsage : null,
      };
    } catch (cloudErr) {
      const errMsg = cloudErr?.message || String(cloudErr || 'Unknown error');
      fallbackBrief.cloudAgentError = errMsg;
      console.warn(
        `[SHOWRUNNER-AGENT] ⚠️ Live Cloud Agent Engine (${VERTEX_AGENT_ENGINE_RESOURCE}) failed, falling back to local Vertex Showrunner:`,
        errMsg
      );
    }
  }

  if (!client?.models?.generateContent) {
    return { agentBrief: fallbackBrief, knowledgeUsage: null };
  }

  const inspectionPrompt = [
    'PHASE 1 — SHOWRUNNER UNDERSTANDING & PRODUCT KNOWLEDGE EXTRACTION',
    'Inspect any attached product/brand/character images, fetched URL context, and user brief.',
    'If the user mentioned a known brand, product, festival, or occasion, use your knowledge and available Google Search grounding to gather accurate product/brand context without inventing false claims.',
    '',
    `User Prompt: ${rawInput}`,
    `Selected Template: ${templateId}`,
    `Duration: ${duration}s (${framework.tierLabel})`,
    `Aspect Ratio: ${aspectRatio}`,
    `Language: ${language}`,
    `Attached Image Count: ${resolvedRefParts.length}`,
    urlContexts.length ? `Fetched URL Context:\n${JSON.stringify(urlContexts, null, 2)}` : '',
    '',
    'Return ONLY a compact JSON object with keys:',
    '{',
    '  "productSummary": "Authoritative product/subject description: exact shape, packaging textures, label placement, colors, visible logos, key benefits/features.",',
    '  "brandIdentity": "Brand name, tone, target audience, festival/occasion (if any), and core advertising angle.",',
    '  "storyFramework": "Chosen narrative progression tailored to the exact duration and segment count (max 15s per Omni Flash 1.2 segment).",',
    '  "visualStyleDirection": "Photoreal cinematic commercial look (unless user explicitly asked for 3D/clay/animation), lighting temperature, lens feel, and product staging style.",',
    '  "continuityRules": "Canonical character details, wardrobe, lighting direction, color temperature, and segment handoff anchors."',
    '}',
  ]
    .filter(Boolean)
    .join('\n');

  const userParts = [
    ...resolvedRefParts.map(({ part }) => part),
    { text: inspectionPrompt },
  ];

  const knowledgeModels = [
    process.env.PIPELINE_C_PLANNER_MODEL || process.env.PRIMARY_MODEL || 'gemini-4-hydrogen',
    process.env.CODER_MODEL || 'gemini-4-neon',
    process.env.PIPELINE_C_ARGON_MODEL || 'gemini-4-argon',
  ];

  for (const model of knowledgeModels) {
    // Try with Google Search grounding first; retry without tools if the model rejects search+multimodal.
    for (const useSearch of [true, false]) {
      try {
        const isFastGemini4 = /hydrogen|neon/i.test(model);
        const resp = await client.models.generateContent({
          model,
          contents: [{ role: 'user', parts: userParts }],
          config: {
            systemInstruction: ZERO_LENS_AI_SHOWRUNNER_INSTRUCTION,
            ...(isFastGemini4 ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}),
            ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
            httpOptions: { headers: AGENT_STUDIO_EXPORT_HEADERS },
            maxOutputTokens: 2048,
          },
        });
        const parsed = parseKnowledgeJson(resp?.text);
        const knowledgeUsage = extractGeminiUsage(resp, inspectionPrompt.length, String(resp?.text || '').length);
        if (parsed && typeof parsed === 'object') {
          return {
            agentBrief: {
              productSummary: String(parsed.productSummary || fallbackBrief.productSummary).trim(),
              brandIdentity: String(parsed.brandIdentity || fallbackBrief.brandIdentity).trim(),
              storyFramework: String(parsed.storyFramework || fallbackBrief.storyFramework).trim(),
              visualStyleDirection: String(parsed.visualStyleDirection || defaultVisualStyleDirection).trim(),
              continuityRules: String(parsed.continuityRules || fallbackBrief.continuityRules).trim(),
              modelUsed: model,
              attachedImageCount: resolvedRefParts.length,
              urlContexts,
              searchGrounded: useSearch,
            },
            knowledgeUsage,
          };
        }
        return {
          agentBrief: {
            ...fallbackBrief,
            modelUsed: model,
            searchGrounded: useSearch,
          },
          knowledgeUsage,
        };
      } catch (err) {
        console.warn(`[SHOWRUNNER-AGENT] Phase 1 knowledge call failed (model=${model}, search=${useSearch}):`, err?.message || err);
      }
    }
  }

  return { agentBrief: fallbackBrief, knowledgeUsage: null };
}

export function buildAgentSystemPrompt(templateId, baseTemplatePrompt = '', agentBrief = null) {
  if (agentBrief?.deployedAgentOutput) {
    const routedLabel = Array.isArray(agentBrief.routedAgents) && agentBrief.routedAgents.length
      ? agentBrief.routedAgents.join(' -> ')
      : 'ZeroLens_AI_Showrunner';
    return [
      `LIVE DEPLOYED GOOGLE CLOUD AGENT ENGINE OUTPUT (AUTHORITATIVE #1 SPECIFICATION — ${routedLabel})`,
      `Resource: ${agentBrief.deployedAgentEngine || VERTEX_AGENT_ENGINE_RESOURCE}`,
      '',
      agentBrief.deployedAgentOutput,
      '',
      `PHASE 2 JSON STRUCTURING RULES — You MUST faithfully preserve the live deployed Google Cloud Agent's routed pipeline, creative direction, story beats, spoken lines, visual style, and Omni Flash 1.2 prompt directives above. Do NOT override its creative choices with older template defaults. Format its direction into strict JSON matching the Pipeline C schema and exact clip/beat schedule below (for ${templateId || 'custom / no template'}):\n${baseTemplatePrompt}`,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  const briefSection = agentBrief
    ? [
        'PHASE 1 ZEROLENS AI SHOWRUNNER PRODUCTION BRIEF (AUTHORITATIVE BRIEF)',
        `Product / Visual Knowledge: ${agentBrief.productSummary}`,
        `Brand & Occasion Identity: ${agentBrief.brandIdentity}`,
        `Storytelling Framework: ${agentBrief.storyFramework}`,
        `Visual Style Direction: ${agentBrief.visualStyleDirection || 'Cinematic photoreal commercial advertisement tailored to the product/brand.'}`,
        `Continuity Anchors: ${agentBrief.continuityRules}`,
      ].join('\n')
    : '';

  return [
    ZEROLENS_CREATIVE_DIRECTOR_INSTRUCTION,
    briefSection,
    ZERO_LENS_AI_SHOWRUNNER_INSTRUCTION,
    `PHASE 2 EXECUTION RULES — Follow the Creative Director storytelling framework and the Showrunner's visualStyleDirection above as your primary creative authority. Output strict JSON matching the Pipeline C schema and exact clip/beat schedule below (for ${templateId || 'custom / no template'}):\n${baseTemplatePrompt}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function formatOmniFlash12Prompt({
  clip,
  clipBeats = [],
  plan = {},
  templateId = 'productAd',
  topic = '',
  agentBrief = null,
}) {
  const beats = Array.isArray(clipBeats) && clipBeats.length ? clipBeats : [];
  const cameras = beats.map((b) => b.camera).filter(Boolean);
  const characters = Array.isArray(plan.characters) ? plan.characters : [];
  const props = Array.isArray(plan.props) ? plan.props : [];
  const locations = Array.isArray(plan.locations) ? plan.locations : [];

  const charDetails = characters.length
    ? characters
        .map((c) => `${c.name || c.characterId}: ${[c.appearance, c.wardrobe].filter(Boolean).join(', ')}`)
        .join('; ')
    : 'Natural relatable subject matched to canonical cast sheet.';

  const productDetails = props.length
    ? props.map((p) => `${p.propId}: ${p.description}`).join('; ')
    : agentBrief?.productSummary || `Product/subject from brief: ${topic}`;

  const actionTimeline = beats.length
    ? beats
        .map((b) => {
          const start = Number(b.startSec ?? 0).toFixed(1).replace(/\.0$/, '');
          const end = Number(b.endSec ?? clip?.durationSec ?? 15).toFixed(1).replace(/\.0$/, '');
          const lines = (b.spokenLines || []).map((l) => `${l.speakerId}: "${l.text}" (${l.delivery || 'natural'})`).join(' | ');
          return `- [${start}s–${end}s] (${b.label || `BEAT ${b.beatId}`}): ${b.visual}${lines ? ` | Performance/Speech: ${lines}` : ''}`;
        })
        .join('\n')
    : `- [0s–${clip?.durationSec || 15}s]: Smooth cinematic action advancing the story for ${topic}.`;

  const envDetails = locations.length
    ? locations.map((l) => `${l.locationId}: ${l.description}`).join('; ')
    : plan.locationBible || `Coherent ${templateId || 'custom'} environment with consistent color temperature and background depth.`;

  const openingState = clip?.openingState || beats[0]?.openingState || 'Clean opening composition matched to previous segment end or hero keyframe.';
  const endingState = clip?.endingState || beats[beats.length - 1]?.endingState || 'Clear terminal pose and composition ready for seamless stitching.';
  const styleDesc = plan.styleBible?.look
    ? `${plan.styleBible.look}; ${plan.styleBible.lensRange || ''}; ${plan.styleBible.lighting || ''}; ${plan.styleBible.colorGrade || ''}`
    : `Cinematic shallow depth of field, motivated key and rim lighting, consistent color temperature (${templateId || 'custom'})`;

  if (templateId === 'collageBroll') {
    const collageTimeline = beats.length
      ? beats
          .map((b) => {
            const start = Number(b.startSec ?? 0).toFixed(1).replace(/\.0$/, '');
            const end = Number(b.endSec ?? clip?.durationSec ?? 5).toFixed(1).replace(/\.0$/, '');
            const hex = b.backgroundHex || '#D9532F';
            const colorLabel = b.colorFieldName || 'Flat Uncoated Paper';
            const assembly = b.assemblyOrder || 'Piece-by-piece stop-motion slide-in and snap-into-place assembly, then hold steady.';
            return `- [${start}s–${end}s] (${b.label || `BEAT ${b.beatId}`} · ${colorLabel} ${hex}): ${b.visual} | Assembly: ${assembly}`;
          })
          .join('\n')
      : `- [0s–${clip?.durationSec || 5}s]: Assemble 3-6 B&W halftone and colored cardstock cutouts onto the flat uncoated paper field for ${topic}, then hold steady.`;
    return [
      '[EDITORIAL PAPER-COLLAGE STOP-MOTION ASSEMBLY]',
      '- Camera & Plane: Locked-off 90-degree overhead tabletop poster frame; zero zoom, zero pan, zero 3D camera orbit, zero scene cuts inside a beat.',
      '- Medium & Craft: Flat bold semantic uncoated-paper color field with subtle paper fiber tooth; black-and-white halftone photographic cut-outs with visible printed halftone dots, crisp scissor-cut edges, thin warm-cream (#F5EBD6) keylines, 1-2 colored cardstock accents, and soft physical tabletop drop shadows.',
      '',
      '[TIMED STOP-MOTION ASSEMBLY BEATS]',
      collageTimeline,
      '',
      '[CONTINUITY & FRAME ANCHORS]',
      `- Opening frame state: ${openingState}`,
      `- Ending frame state: ${endingState}`,
      '',
      '[HARD NEGATIVE CONSTRAINTS]',
      '- Restrained tactile 2D paper craft only. Strictly NO typography, NO readable letters, NO words, NO numerals, NO logos, NO watermark, NO UI overlays, NO subtitles, NO real human hands entering frame, NO glossy 3D, NO photorealistic environments, NO morphing.',
    ].join('\n');
  }

  return [
    '[SHOT & CINEMATOGRAPHY]',
    `- Shot & Camera: ${cameras.join(' -> ') || 'Cinematic framing with smooth motivated push-in or subtle orbital tracking; avoid erratic multi-cut moves.'}`,
    `- Lens & Lighting: ${styleDesc}.`,
    '',
    '[SUBJECT & PRODUCT FIDELITY]',
    `- Character(s): ${charDetails}`,
    `- Product / Props: ${productDetails}`,
    '',
    '[ACTION & PERFORMANCE BEATS]',
    actionTimeline,
    '',
    '[ENVIRONMENT & ATMOSPHERE]',
    `- World & Ambience: ${envDetails}`,
    ...(agentBrief?.continuityRules ? [`- Continuity Spec: ${agentBrief.continuityRules}`] : []),
    '',
    '[CONTINUITY ANCHORS]',
    `- Opening frame state: ${openingState}`,
    `- Ending frame state: ${endingState}`,
    '',
    '[NEGATIVE CONSTRAINTS]',
    '- Natural real-time speed with true 9.8 m/s² Earth gravity, planted heel-to-toe footsteps (no foot-sliding), rigid unwarped building architecture and perspective lines, and 100% invariant human skeletal anatomy, face, and five-fingered hands while walking, turning, or spinning. No camera stutter, no morphing hands or faces, no logo distortion, no floating objects, no captions, no invented music.',
  ].join('\n');
}
