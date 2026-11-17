// server/prism-agent/pipelineBAgent.js — Isolated PRISM Editor Agent for Pipeline B
// Runs Observe (Deepgram + FFmpeg silence + Memory) -> Plan (Any LLM) -> Verify/Repair Seam -> Cut -> QA.

import fs from 'fs';
import path from 'path';
import { probeMediaExact } from '../pipeline-b/media/mediaProbe.js';
import {
  transcribeWords,
  formatWordsForPrompt,
  snapEdlToWords,
  remapWordsToEdit,
  buildCaptionSegments,
  buildWordDrivenCutEdl,
  tightenEdlInternalPausesAndFillers,
} from '../pipeline-b/media/wordTranscriber.js';
import { EDIT_MANIFEST_JSON_SCHEMA, validateAndSanitizeManifest } from '../pipeline-b/brain/manifestSchema.js';
import { buildCleanCutVideo } from '../pipeline-b/media/ffmpegCutter.js';
import { auditPipelineBRun } from '../pipeline-b/media/qaAuditor.js';
import { callPrismBrain } from './brainAdapter.js';
import { buildMemoryPromptContext, getCalibratedCutSettings } from './memoryStore.js';
import { detectAcousticSilences, auditCutSeams, repairClippedBoundaries } from './audioSeamCritic.js';

const PRISM_B_SYSTEM_PROMPT = `You are PRISM, an autonomous senior short-form video editor and visual director.
Using the exact word-level transcript, acoustic silence map, and creator memory, output a clean jump-cut EDL + visual direction JSON.
Rules:
1. Keep ONLY the cleanest, most confident take when sentences repeat or stumble.
2. Cut fillers (um, uh, ah), dead air, and false starts using exact transcript word edges.
3. Group kept speech into natural complete thoughts; never chop mid-clause unnecessarily.
4. Set accurate 1:1 rawStart/rawEnd and contiguous editStart/editEnd with matching scenes[].`;

export async function runPrismPipelineBAgent({
  runId = `prism-b-${Date.now()}`,
  videoPath,
  userScript = '',
  templateId = 'storyExplainer',
  cuttingPace = 'normal',
  creatorId = 'default',
  brainConfig = {},
  memoryPath,
  asrOverride = null,
  brainTransport = null,
  skipCut = false,
  maxRepairPasses = 2,
} = {}) {
  const runDir = path.join(process.cwd(), 'workspace', 'prism-agent', 'runs', runId);
  if (!fs.existsSync(runDir)) fs.mkdirSync(runDir, { recursive: true });
  const trace = [];
  const log = (stage, detail = {}) => trace.push({ at: new Date().toISOString(), stage, ...detail });

  // 1. OBSERVE: Probe media, transcribe (Deepgram Nova-3 primary), detect true acoustic silences, load memory
  const probe = videoPath && fs.existsSync(videoPath)
    ? await probeMediaExact(videoPath).catch(() => ({ duration: 30, fps: 30, hasAudio: true }))
    : { duration: 30, fps: 30, hasAudio: true };
  log('OBSERVE_PROBE', { duration: probe.duration, fps: probe.fps });

  const asr = asrOverride || (videoPath && fs.existsSync(videoPath) ? await transcribeWords({ videoPath, runDir }) : { words: [], text: '', source: 'none' });
  const rawWords = asr.words || [];
  log('OBSERVE_ASR', { source: asr.source, words: rawWords.length });

  const silences = videoPath && fs.existsSync(videoPath) && probe.hasAudio !== false
    ? await detectAcousticSilences(videoPath, { totalDuration: probe.duration })
    : [];
  log('OBSERVE_SILENCES', { windows: silences.length });

  const calibration = getCalibratedCutSettings(creatorId, cuttingPace, memoryPath);
  const memoryBlock = buildMemoryPromptContext({ creatorId, domain: 'pipelineB', memoryPath });
  log('OBSERVE_MEMORY', { calibration, hasMemory: Boolean(memoryBlock) });

  // 2. PLAN: Multi-provider Brain plans EDL + scenes, with deterministic word-driven fallback
  let manifest = null;
  let brainMeta = { provider: 'deterministic', model: 'word-driven' };
  const wordPrompt = rawWords.length ? formatWordsForPrompt(rawWords) : 'No speech transcript available.';
  const silenceSummary = silences.slice(0, 40).map((s) => `${s.start}-${s.end} (${s.duration}s)`).join(', ') || 'none';

  try {
    const brainRes = await callPrismBrain({
      brainConfig,
      transport: brainTransport,
      systemPrompt: PRISM_B_SYSTEM_PROMPT,
      responseSchema: EDIT_MANIFEST_JSON_SCHEMA,
      userPrompt: [
        `RAW DURATION: ${probe.duration}s | TEMPLATE: ${templateId} | PACE: ${cuttingPace}`,
        `CALIBRATED THRESHOLDS: minPause=${calibration.minPauseSec}s, pad=${calibration.cutPadMs}ms`,
        calibration.vocabHints.length ? `VOCAB HINTS: ${calibration.vocabHints.join(', ')}` : '',
        memoryBlock,
        userScript ? `GROUND TRUTH SCRIPT:\n${userScript}` : '',
        `ACOUSTIC SILENCE WINDOWS: ${silenceSummary}`,
        `WORD TRANSCRIPT:\n${wordPrompt}`,
      ].filter(Boolean).join('\n\n'),
    });
    if (brainRes?.json) {
      const checked = validateAndSanitizeManifest(brainRes.json, probe.duration);
      manifest = checked.manifest;
      brainMeta = { provider: brainRes.provider || 'custom', model: brainRes.model || 'custom', warnings: checked.errors };
    }
  } catch (err) {
    log('PLAN_BRAIN_FALLBACK', { error: err.message });
  }

  if (!manifest) {
    const edl = rawWords.length >= 2
      ? buildWordDrivenCutEdl(rawWords, probe.duration, undefined, cuttingPace)
      : [{ idx: 0, rawStart: 0, rawEnd: probe.duration, editStart: 0, editEnd: probe.duration, layout: 'TOP_BOTTOM_50', zoom: 1.08 }];
    manifest = validateAndSanitizeManifest({ totalDuration: probe.duration, edlSegments: edl, scenes: [], captions: [], sfxEvents: [] }, probe.duration).manifest;
  }
  log('PLAN_READY', { ...brainMeta, segments: manifest.edlSegments.length });

  // 3. REFINE + VERIFY + SELF-REPAIR AUDIO SEAMS
  if (rawWords.length) {
    manifest.edlSegments = tightenEdlInternalPausesAndFillers(manifest.edlSegments, rawWords, probe.duration, cuttingPace);
    manifest.edlSegments = snapEdlToWords(manifest.edlSegments, rawWords, probe.duration);
  }

  let seamRepairCount = 0;
  if (videoPath && fs.existsSync(videoPath) && probe.hasAudio !== false) {
    for (let pass = 0; pass < maxRepairPasses; pass++) {
      const seamIssues = await auditCutSeams(videoPath, manifest.edlSegments, { rawDuration: probe.duration });
      if (!seamIssues.length) {
        log('VERIFY_SEAMS_CLEAN', { pass });
        break;
      }
      manifest.edlSegments = repairClippedBoundaries(manifest.edlSegments, seamIssues, probe.duration);
      seamRepairCount += seamIssues.length;
      log('SELF_REPAIR_SEAMS', { pass, repairedEdges: seamIssues.length });
    }
  }

  // Remap real words & captions to final repaired EDL
  const fps = Number(probe.fps) || 30;
  if (rawWords.length) {
    const editWords = remapWordsToEdit(rawWords, manifest.edlSegments, fps);
    manifest.editWords = editWords;
    manifest.editedTranscript = buildCaptionSegments(editWords);
    manifest.captions = manifest.editedTranscript.map((s) => ({ start: s.start, end: s.end, text: s.text, words: s.words.map((w) => w.word) }));
  }

  const cleanVideoPath = path.join(runDir, 'clean_video.mp4');
  let cutResult = { skipped: true };
  if (!skipCut && videoPath && fs.existsSync(videoPath)) {
    cutResult = await buildCleanCutVideo({
      rawVideoPath: videoPath,
      edlSegments: manifest.edlSegments,
      outputPath: cleanVideoPath,
      rawDuration: probe.duration,
      hasAudio: probe.hasAudio !== false,
    });
  }

  const qaReport = (!skipCut && fs.existsSync(cleanVideoPath))
    ? await auditPipelineBRun({ cleanVideoPath, edlSegments: manifest.edlSegments, rawDuration: probe.duration })
    : { passed: true, skippedCut: true };

  log('COMPLETE', { seamRepairCount, qaPassed: qaReport.passed });

  return {
    agent: 'PRISM-B',
    runId,
    asrSource: asr.source,
    brainMeta,
    calibration,
    seamRepairCount,
    manifest,
    cleanVideoPath: fs.existsSync(cleanVideoPath) ? cleanVideoPath : null,
    cutResult,
    qaReport,
    prismTrace: trace,
  };
}

