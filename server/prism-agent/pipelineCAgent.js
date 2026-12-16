// server/prism-agent/pipelineCAgent.js — Isolated PRISM Story & Product Ad Director Agent for Pipeline C
// Runs Forensics -> Writers Room Plan -> Contract Self-Repair Loop -> Keyframe Identity Critic.

import { getPipelineCArgonSystemPrompt, PIPELINE_C_TEMPLATES } from '../pipeline-c/argonPlanner.js';
import { normalizeProductAdBrief, validateProductAdPlan } from '../pipeline-c/productAdContract.js';
import { callPrismBrain } from './brainAdapter.js';
import { buildMemoryPromptContext, recordPipelineCFeedback } from './memoryStore.js';
import {
  runAdkSubagentForensics,
  runAdkScriptWriter,
  runAdkSubagentQaRepair,
} from './googleAdkWorkflow.js';

const normalizeSpeech = (value) => String(value || '').trim().replace(/\s+/g, ' ');

/**
 * Non-throwing validator for Pipeline C plans.
 * Returns { valid, errors[] } so the PRISM repair loop can fix issues iteratively.
 */
export function validatePipelineCPlan(plan, { templateId = 'microDrama', voiceEnabled = true, adBrief = null, maxClipDurationSec = 45 } = {}) {
  const errors = [];
  if (!plan || typeof plan !== 'object') {
    return { valid: false, errors: ['Plan must be a JSON object'] };
  }
  if (!Array.isArray(plan.clips) || !plan.clips.length) errors.push('Missing non-empty clips[] array');
  if (!Array.isArray(plan.beats) || !plan.beats.length) errors.push('Missing non-empty beats[] array');
  if (plan.characters !== undefined && !Array.isArray(plan.characters)) errors.push('characters must be an array');
  if (plan.locations !== undefined && !Array.isArray(plan.locations)) errors.push('locations must be an array');
  if (plan.references !== undefined && !Array.isArray(plan.references)) errors.push('references must be an array');

  const charIds = new Set((Array.isArray(plan.characters) ? plan.characters : []).map((c) => c?.characterId).filter(Boolean));
  const locIds = new Set((Array.isArray(plan.locations) ? plan.locations : []).map((l) => l?.locationId).filter(Boolean));
  const refIds = new Set((Array.isArray(plan.references) ? plan.references : []).map((r) => r?.referenceId).filter(Boolean));
  const clipCapSec = Math.max(15, Number(maxClipDurationSec) || 45);

  for (const clip of (Array.isArray(plan.clips) ? plan.clips : [])) {
    const missing = (Array.isArray(clip?.referenceIds) ? clip.referenceIds : []).filter((id) => !refIds.has(id));
    if (missing.length) errors.push(`Clip ${clip?.clipIndex} references undeclared referenceIds: ${missing.join(', ')}`);
    if (Number(clip?.durationSec) > clipCapSec + 0.05) errors.push(`Clip ${clip?.clipIndex} durationSec (${clip?.durationSec}s) exceeds selected model max ${clipCapSec}s`);
  }

  const allLines = [];
  for (const beat of (Array.isArray(plan.beats) ? plan.beats : [])) {
    const badChars = (Array.isArray(beat?.characterIds) ? beat.characterIds : []).filter((id) => !charIds.has(id));
    if (badChars.length) errors.push(`Beat ${beat?.beatId} uses undeclared characterIds: ${badChars.join(', ')}`);
    const badLocs = (Array.isArray(beat?.locationIds) ? beat.locationIds : []).filter((id) => !locIds.has(id));
    if (badLocs.length) errors.push(`Beat ${beat?.beatId} uses undeclared locationIds: ${badLocs.join(', ')}`);

    for (const line of (Array.isArray(beat?.spokenLines) ? beat.spokenLines : [])) {
      if (!String(line?.text || '').trim()) errors.push(`Beat ${beat.beatId} has an empty spokenLine`);
      if (line.speakerId !== 'narrator' && !charIds.has(line.speakerId)) {
        errors.push(`Beat ${beat.beatId} spokenLine speakerId "${line.speakerId}" not in characters[]`);
      }
      if (Number(line.endSec) <= Number(line.startSec)) {
        errors.push(`Beat ${beat.beatId} spokenLine has endSec <= startSec`);
      }
      allLines.push(line);
    }
  }

  if (voiceEnabled && !allLines.length) errors.push('Speech is enabled but beats[].spokenLines are all empty');
  if (!voiceEnabled && allLines.length) errors.push('Speech is disabled but spokenLines were generated');

  if (voiceEnabled && allLines.length) {
    const transcript = normalizeSpeech(allLines.map((l) => l.text).join(' '));
    if (plan.voiceover && normalizeSpeech(plan.voiceover) !== transcript) {
      errors.push(`plan.voiceover does not exactly match concatenated spokenLines ("${transcript.slice(0, 80)}...")`);
    }
  }

  if (templateId === 'productAd' && adBrief) {
    try {
      validateProductAdPlan(plan, adBrief, { voiceEnabled });
    } catch (err) {
      errors.push(err.message);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Runs the self-correcting PRISM Story & Product Ad Director Agent.
 */
export async function runPrismPipelineCAgent({
  prompt = '',
  templateId = 'productAd',
  targetDurationSec = 16,
  aspectRatio = '9:16',
  voiceEnabled = true,
  brandId = 'default',
  referenceParts = [],
  brainConfig = {},
  memoryPath,
  brainTransport = null,
  maxRepairPasses = 2,
} = {}) {
  const safeTemplate = templateId === null || templateId === '' || templateId === 'none'
    ? null
    : PIPELINE_C_TEMPLATES[templateId]
      ? templateId
      : 'microDrama';
  const adBrief = safeTemplate === 'productAd'
    ? normalizeProductAdBrief({ input: prompt, duration: targetDurationSec, aspectRatio })
    : null;

  const baseSystemPrompt = getPipelineCArgonSystemPrompt(safeTemplate);
  const memoryBlock = buildMemoryPromptContext({ brandId, domain: 'pipelineC', memoryPath });
  const trace = [];
  const log = (stage, detail = {}) => trace.push({ at: new Date().toISOString(), stage, ...detail });

  log('OBSERVE_BRIEF', { templateId: safeTemplate, targetDurationSec, hasMemory: Boolean(memoryBlock) });

  const useAdk = !brainTransport && (!brainConfig?.provider || brainConfig.provider === 'gemini');
  let forensicsJson = null;
  if (useAdk) {
    const hasUrl = /https?:\/\/\S+/i.test(prompt);
    try {
      const fRes = await runAdkSubagentForensics({
        prompt,
        templateId: safeTemplate,
        referenceParts,
        useWebTools: hasUrl,
      });
      forensicsJson = fRes?.json || null;
      log('SUBAGENT_FORENSICS', { model: fRes?.model, usedWebTools: hasUrl, hasLock: Boolean(forensicsJson?.productLock) });
    } catch (fErr) {
      log('SUBAGENT_FORENSICS_SKIPPED', { error: fErr.message });
    }
  }

  let lastPlan = null;
  let lastErrors = [];
  let brainMeta = null;

  for (let attempt = 0; attempt <= maxRepairPasses; attempt++) {
    const isRepair = attempt > 0 && lastErrors.length > 0;
    let res = null;
    if (useAdk) {
      res = isRepair
        ? await runAdkSubagentQaRepair({ draftPlan: lastPlan, errors: lastErrors })
        : await runAdkScriptWriter({
            prompt,
            templateId: safeTemplate,
            targetDurationSec,
            aspectRatio,
            voiceEnabled,
            forensicsJson,
            adBrief,
            memoryBlock,
          });
      res = { ...res, provider: 'google-adk-vertex' };
    } else {
      const userPrompt = isRepair
        ? [
            `Your previous Pipeline C plan failed strict validation checks. Repair ONLY what failed while preserving strong creative direction.`,
            `VALIDATION ERRORS TO FIX:\n- ${lastErrors.join('\n- ')}`,
            `PREVIOUS JSON PLAN:\n${JSON.stringify(lastPlan)}`,
          ].join('\n\n')
        : [
            `USER BRIEF (${safeTemplate}, ${targetDurationSec}s, ${aspectRatio}, voiceEnabled=${voiceEnabled}):\n${prompt}`,
            adBrief ? `NORMALIZED PRODUCT AD BRIEF:\n${JSON.stringify(adBrief)}` : '',
            memoryBlock,
            `Output valid Pipeline C JSON with storyArc, hookSuggestions, voiceover (matching concatenated spokenLines verbatim), characters, locations, props, references, clips, and beats.`,
          ].filter(Boolean).join('\n\n');

      res = await callPrismBrain({
        brainConfig,
        transport: brainTransport,
        systemPrompt: baseSystemPrompt,
        userPrompt,
        parts: attempt === 0 ? referenceParts : [],
      });
    }

    lastPlan = res?.json || null;
    brainMeta = { provider: res?.provider, model: res?.model, attempt };
    const check = validatePipelineCPlan(lastPlan, { templateId: safeTemplate, voiceEnabled, adBrief });
    lastErrors = check.errors;
    log(check.valid ? 'PLAN_VALIDATED' : 'PLAN_VALIDATION_FAILED', { attempt, errors: check.errors });

    if (check.valid) {
      if (attempt > 0) {
        recordPipelineCFeedback({
          brandId,
          avoidPattern: `Auto-repaired: ${trace.find((t) => t.stage === 'PLAN_VALIDATION_FAILED')?.errors?.[0] || ''}`,
          memoryPath,
        });
      }
      return {
        agent: 'PRISM-C',
        status: 'ready',
        attempts: attempt + 1,
        repaired: attempt > 0,
        brainMeta,
        adBrief,
        plan: lastPlan,
        prismTrace: trace,
      };
    }
  }

  return {
    agent: 'PRISM-C',
    status: 'validation_failed',
    attempts: maxRepairPasses + 1,
    repaired: false,
    brainMeta,
    adBrief,
    errors: lastErrors,
    plan: lastPlan,
    prismTrace: trace,
  };
}

/**
 * Visual Identity Critic: compares a generated keyframe against the locked source
 * product photo / character sheet before spending credits on video rendering.
 */
export async function auditKeyframeIdentity({
  sourceImagePart,
  generatedImagePart,
  lockedIdentityPrompt = '',
  brainConfig = {},
  brainTransport = null,
} = {}) {
  const parts = [sourceImagePart, generatedImagePart].filter(Boolean);
  const res = await callPrismBrain({
    brainConfig,
    transport: brainTransport,
    systemPrompt: `You are a commercial QA director comparing Reference Image #1 (truth) against Generated Keyframe #2.
Return JSON: { "passed": boolean, "score": number (0-100), "driftIssues": string[], "correctivePrompt": string }.`,
    userPrompt: `Verify product geometry, label spelling, color palette, and character identity match Reference Image #1.\nLOCKED TOKENS: ${lockedIdentityPrompt || 'Preserve exact source identity.'}`,
    parts,
  });
  const out = res?.json || {};
  return {
    passed: Boolean(out.passed ?? (Number(out.score) >= 75)),
    score: Number(out.score) || 0,
    driftIssues: Array.isArray(out.driftIssues) ? out.driftIssues : [],
    correctivePrompt: String(out.correctivePrompt || '').trim(),
  };
}

