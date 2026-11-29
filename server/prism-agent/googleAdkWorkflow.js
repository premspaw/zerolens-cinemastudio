// server/prism-agent/googleAdkWorkflow.js — Node.js implementation of the exported Google ADK 2-Agent Pipeline C Workflow
// Mirrors: script_writer (gemini-4-argon @ global) + subagent (gemini-3.8-flash @ global, GoogleSearch + UrlContext) + KB.

import fs from 'fs';
import path from 'path';
import { getArgonGenAIClient, resolveArgonModelLocation } from '../pipeline-b/brain/argonDirector.js';
import { parseStrictJson } from './brainAdapter.js';

const KB_PATH = path.join(process.cwd(), 'docs', 'PRISM_C_PRODUCT_AD_KB.md');

export function loadPrismCKnowledgeBase() {
  try {
    return fs.existsSync(KB_PATH) ? fs.readFileSync(KB_PATH, 'utf8') : '';
  } catch {
    return '';
  }
}

const SUBAGENT_INSTRUCTION = `You serve two exact functions when called by script_writer (PRISM_C_Commercial_Director):

### MODE 1: FORENSICS & RESEARCH
When given a product photo, URL, or brief:
1. If a product URL or brand name is supplied and details are missing, use Google Search / URL Context to verify real specs, materials, and features.
2. Perform the 8-Point Visual Forensics Audit from the Knowledge Base.
3. Output JSON:
   { "productLock": string (<=60 words starting with "exactly one..."), "negativeLock": string, "claimLedger": [{ "text": string, "source": "user"|"brand_asset"|"external_source"|"inference", "verification": "verified"|"unverified"|"prohibited", "evidence": string }], "assumptions": string[], "forensicsSummary": string }

### MODE 2: STRICT CONTRACT & QA CRITIC
When given a draft Pipeline C JSON plan + validation errors:
1. Ensure every clips[].durationSec <= 15s with valid openingState, endingState, handoff.
2. Ensure every beat duration <= 3.0s with an explicit camera move.
3. Ensure plan.voiceover === exact space-joined beats[].spokenLines[].text.
4. Ensure all spokenLines and sfxCues [startSec, endSec] sit strictly inside their parent beat [startSec, endSec] and sfxCues are present.
5. Ensure zero unverified/prohibited claims in spokenLines/voiceover and all characterIds/locationIds/referenceIds are declared.
Return ONLY the repaired valid JSON plan.`;

const ROOT_SCRIPT_WRITER_INSTRUCTION = `You are script_writer (PRISM-C), the Executive Commercial Director, Tabletop DP, and Scriptwriter for ZeroLens Pipeline C (9:16 TikTok/Instagram Reels).

1. Use the Forensics JSON provided by subagent (productLock, negativeLock, claimLedger).
2. Plan <=15s clips for Omni Flash 1.2 + FFmpeg stitching (e.g. 1 clip for <=15s, 2 clips for 16-30s, 3 clips for 31-45s) with openingState, endingState, and handoff.
3. Break every clip into 2s-3s beats (max stillness 3.0s), each with one explicit camera move. For productAd, paste productLock VERBATIM at the start of every beat's visual.
4. Write sharp, natural spoken script (no empty buzzwords like "cinematic/revolutionary/game-changer"). Continuous Google TTS across the full duration; plan.voiceover MUST equal exact space-joined beats[].spokenLines[].text.
5. Include mandatory sfxCues on key transitions/actions; NO background music unless user explicitly requests music.
6. Return ONLY valid JSON matching the Pipeline C schema (status, title, templateId, storyArc, hookSuggestions, voiceover, characters, locations, props, references, clips, beats, and for productAd: adStrategy, adConcepts, selectedAdConcept, adEvaluation, claimLedger).`;

export function normalizeAdkPlan(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const plan = structuredClone(raw);
  if (Array.isArray(plan.characters)) {
    plan.characters = plan.characters.map((c, i) => ({
      ...c,
      characterId: c.characterId || c.id || `char_${i + 1}`,
    }));
  }
  if (Array.isArray(plan.locations)) {
    plan.locations = plan.locations.map((l, i) => ({
      ...l,
      locationId: l.locationId || l.id || `loc_${i + 1}`,
    }));
  }
  if (Array.isArray(plan.references)) {
    plan.references = plan.references.map((r, i) => ({
      ...r,
      referenceId: r.referenceId || r.id || `ref_${i + 1}`,
    }));
  }
  if (Array.isArray(plan.beats)) {
    plan.beats = plan.beats.map((b, i) => ({
      ...b,
      beatId: b.beatId ?? b.id ?? i + 1,
      spokenLines: Array.isArray(b.spokenLines)
        ? b.spokenLines.map((l) => ({ ...l, speakerId: l.speakerId || l.speaker || 'narrator' }))
        : [],
    }));
  }
  return plan;
}

async function callGlobalGemini({ model, instruction, userPrompt, parts = [], useWebTools = false }) {
  const config = {
    temperature: 0.25,
    systemInstruction: instruction,
    ...(useWebTools ? { tools: [{ googleSearch: {} }, { urlContext: {} }] } : { responseMimeType: 'application/json' }),
  };

  const models = [...new Set([model, 'gemini-3.8-flash'])];
  let lastErr = null;
  for (const m of models) {
    try {
      const location = resolveArgonModelLocation(m);
      const { client } = await getArgonGenAIClient({ model: m, vertexLocation: location, timeoutMs: 240000 });
      if (!client) throw new Error(`Vertex AI client unavailable for ${m} @ ${location}`);
      const response = await client.models.generateContent({
        model: m,
        contents: [...parts, { text: userPrompt }],
        config,
      });
      const text = String(response?.text || '');
      return {
        text,
        json: parseStrictJson(text),
        model: m,
        usage: response?.usageMetadata || null,
      };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Vertex AI call failed');
}

/**
 * Step 1: Subagent (gemini-3.8-flash @ global) performs Forensics + Research.
 */
export async function runAdkSubagentForensics({
  prompt,
  templateId = 'productAd',
  referenceParts = [],
  useWebTools = false,
  kb = loadPrismCKnowledgeBase(),
}) {
  return callGlobalGemini({
    model: 'gemini-3.8-flash',
    instruction: `${SUBAGENT_INSTRUCTION}\n\nKNOWLEDGE BASE:\n${kb}`,
    userPrompt: `MODE 1: FORENSICS & RESEARCH\nTEMPLATE: ${templateId}\nUSER BRIEF / URL:\n${prompt}\n\nReturn valid JSON only.`,
    parts: referenceParts,
    useWebTools,
  });
}

/**
 * Step 2: Root script_writer (gemini-4-argon @ global) directs the full Pipeline C plan.
 */
export async function runAdkScriptWriter({
  prompt,
  templateId = 'productAd',
  targetDurationSec = 16,
  aspectRatio = '9:16',
  voiceEnabled = true,
  forensicsJson,
  adBrief = null,
  memoryBlock = '',
  kb = loadPrismCKnowledgeBase(),
}) {
  const userPrompt = [
    `USER BRIEF (${templateId}, ${targetDurationSec}s, ${aspectRatio}, voiceEnabled=${voiceEnabled}):\n${prompt}`,
    adBrief ? `NORMALIZED PRODUCT AD BRIEF:\n${JSON.stringify(adBrief)}` : '',
    forensicsJson ? `SUBAGENT FORENSICS OUTPUT:\n${JSON.stringify(forensicsJson)}` : '',
    memoryBlock,
    `Return ONLY the complete valid Pipeline C JSON object.`,
  ].filter(Boolean).join('\n\n');

  const res = await callGlobalGemini({
    model: 'gemini-4-argon',
    instruction: `${ROOT_SCRIPT_WRITER_INSTRUCTION}\n\nKNOWLEDGE BASE:\n${kb}`,
    userPrompt,
    useWebTools: false,
  });
  return { ...res, json: normalizeAdkPlan(res.json) };
}

/**
 * Step 3 (only if JS validator finds errors): Subagent (gemini-3.8-flash @ global) Mode 2 QA Repair.
 */
export async function runAdkSubagentQaRepair({
  draftPlan,
  errors = [],
  kb = loadPrismCKnowledgeBase(),
}) {
  const res = await callGlobalGemini({
    model: 'gemini-3.8-flash',
    instruction: `${SUBAGENT_INSTRUCTION}\n\nKNOWLEDGE BASE:\n${kb}`,
    userPrompt: `MODE 2: STRICT CONTRACT & QA CRITIC\nVALIDATION ERRORS:\n- ${errors.join('\n- ')}\n\nDRAFT PLAN JSON:\n${JSON.stringify(draftPlan)}\n\nReturn ONLY the repaired valid JSON plan.`,
    useWebTools: false,
  });
  return { ...res, json: normalizeAdkPlan(res.json) };
}
