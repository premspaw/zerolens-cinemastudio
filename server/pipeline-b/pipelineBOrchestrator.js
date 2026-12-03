// server/pipeline-b/pipelineBOrchestrator.js — Unified Pipeline B Orchestrator
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import { probeMediaExact } from './media/mediaProbe.js';
import { warmGpuWorker } from '../lib/gpuAcceleration.js';
import { analyzeVideoWithArgon } from './brain/argonDirector.js';
import { buildCleanCutVideo, normalizeIngestMedia } from './media/ffmpegCutter.js';
import { auditPipelineBRun } from './media/qaAuditor.js';
import { generateHydrogenVisualOverlay, CODER_MODEL, HYDROGEN_MODEL } from './media/motionDirector.js';
import { generatePipelineBSoundEffects } from './media/sfxPlanner.js';
import { compositeHydrogenFinalMp4 } from './media/overlayCompositor.js';
import { recordCortexRun } from '../cortex/cortexBrain.js';
import {
  transcribeWords,
  formatWordsForPrompt,
  detectRetakeCandidates,
  validateEdlConstraints,
  snapEdlToWords,
  remapWordsToEdit,
  buildCaptionSegments,
  buildWordDrivenCutEdl,
  tightenEdlInternalPausesAndFillers,
} from './media/wordTranscriber.js';
import {
  mergeTokenUsages,
  calculateVertexShortsCost,
  calculateMultiStageVertexShortsCost,
  Z_STUDIO_MARGIN_MULTIPLIER,
} from '../lib/vertexTokenPricing.js';
import { selectSmartGeminiModels } from '../routes/edits/shared/llm.js';
import { buildVisualSegmentsFromManifest } from './brain/visualSegmentPlanner.js';

export async function executePipelineBRun({
  runId,
  videoPath,
  cloudVideoUrl = '',
  userScript = '',
  templateId = 'storyExplainer',
  cuttingPace = 'normal',
  engine = '',
  modelOverride = '',
  soundEffectsEnabled = true,
  ownerUserId = '',
  onProgress = () => {},
  uploadToCloud = null,
  uploadFileToR2 = null,
}) {
  const runDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', runId);
  if (!fs.existsSync(runDir)) fs.mkdirSync(runDir, { recursive: true });

  // Streaming-first cloud upload helper (O(1) RAM for 3-minute MP4s, guaranteed ContentLength on R2)
  const uploadLocalFileToCloud = async (filePath, key, mime) => {
    if (!filePath || !fs.existsSync(filePath)) return null;
    if (typeof uploadFileToR2 === 'function') {
      const url = await uploadFileToR2(filePath, key, mime).catch(() => null);
      if (url) return url;
    }
    try {
      const storage = await import('../../services/storageService.js');
      if (storage?.isR2Configured?.() && typeof storage?.uploadFileToR2 === 'function') {
        const url = await storage.uploadFileToR2(filePath, key, mime).catch(() => null);
        if (url) return url;
      }
    } catch (_) {}
    if (typeof uploadToCloud === 'function') {
      return uploadToCloud(fs.readFileSync(filePath), key, mime).catch(() => null);
    }
    return null;
  };

  const logEntries = [];
  const logEvent = (event, meta = {}) => {
    logEntries.push({ timestamp: new Date().toISOString(), event, meta });
  };

  // Pre-warm scale-to-zero GPU worker while ingest + ASR + Argon director run (~12–20s head start)
  warmGpuWorker();

  // Stage 0: Ingest Probe, Server-Side Length Cap & CFR 30 fps + 16 kHz WAV Normalization
  onProgress('ANALYZING_MEDIA', 15);
  logEvent('MEDIA_PROBE_STARTED', { videoPath, cloudVideoUrl });
  const initialProbe = await probeMediaExact(videoPath);
  const maxDurationSec = Number(process.env.PIPELINE_B_MAX_DURATION_SEC) || 180;
  if (Number.isFinite(initialProbe?.duration) && initialProbe.duration > maxDurationSec + 0.5) {
    throw new Error(`Video duration (${initialProbe.duration.toFixed(1)}s) exceeds server limit (${maxDurationSec}s).`);
  }

  const normalizedVideoPath = path.join(runDir, 'normalized_cfr.mp4');
  const rawWav16kPath = path.join(runDir, 'raw_16k.wav');
  const ingest = await normalizeIngestMedia({
    inputPath: videoPath,
    normalizedVideoPath,
    wav16kPath: rawWav16kPath,
    hasAudio: initialProbe?.hasAudio !== false,
    targetFps: 30,
    timeoutMs: Math.max(300000, Math.round((Number(initialProbe?.duration) || 60) * 3000)),
  });
  const workingVideoPath = ingest.videoPath || videoPath;
  logEvent('INGEST_NORMALIZED', {
    normalized: ingest.normalized,
    fps: ingest.fps || 30,
    hasWav16k: Boolean(ingest.wav16kPath),
    ...(ingest.error ? { error: ingest.error } : {}),
  });

  // Stage 1: Parallel Normalized Media Probe + Original-Audio Word-Level ASR (Deepgram primary w/ fillers, Whisper fallback)
  onProgress('ANALYZING_MEDIA', 25);
  const [probe, asr] = await Promise.all([
    ingest.normalized ? probeMediaExact(workingVideoPath) : Promise.resolve(initialProbe),
    transcribeWords({
      videoPath: workingVideoPath,
      preExtractedWavPath: ingest.wav16kPath,
      runDir,
      onLog: (ev, meta) => logEvent(ev, meta),
    }),
  ]);
  logEvent('MEDIA_PROBED', probe);
  const rawWords = asr.words || [];
  const retakeCandidates = detectRetakeCandidates(rawWords);
  if (retakeCandidates.length > 0) {
    logEvent('RETAKE_CANDIDATES_DETECTED', { count: retakeCandidates.length });
  }

  // Stage 2: Video Analysis & EDL Planning (Dual-Brain Gemini 4 Adapter: Hydrogen / Carbon / Neon)
  const resolvedDirectorModel =
    modelOverride ||
    selectSmartGeminiModels({ role: 'wonder', engine: engine || 'gemini', hasMultimodalMedia: true })[0] ||
    'gemini-4-hydrogen';
  onProgress('ARGON_ANALYZING', 40);
  logEvent('ARGON_DISPATCHED', { model: resolvedDirectorModel, engine: engine || 'default', rawDuration: probe.duration, cloudVideoUrl, asrWords: rawWords.length, retakeCandidates: retakeCandidates.length });
  const manifest = await analyzeVideoWithArgon({
    videoPath: workingVideoPath,
    cloudVideoUrl,
    userScript,
    rawDuration: probe.duration,
    wordTranscript: rawWords.length ? formatWordsForPrompt(rawWords) : '',
    rawWords,
    retakeCandidates,
    cuttingPace,
    templateId,
    engine,
    modelOverride,
    onLog: (ev, meta) => logEvent(ev, meta),
  });

  // Stage 2b: Tighten pauses (preserving 120–200ms rhythm), snap to word boundaries, validate no overlaps & removal cap
  if (rawWords.length) {
    const cuttableNow = (manifest.edlSegments || []).filter(
      (s) => s.layout !== 'APPENDED_FULL_ANIMATION' && s.rawEnd > s.rawStart
    );
    if (cuttableNow.length <= 1 && rawWords.length >= 6) {
      const wordEdl = buildWordDrivenCutEdl(rawWords, probe.duration, undefined, cuttingPace);
      if (wordEdl.length > 1) {
        const tail = (manifest.edlSegments || []).filter((s) => s.layout === 'APPENDED_FULL_ANIMATION');
        manifest.edlSegments = [...wordEdl, ...tail];
        logEvent('WORD_DRIVEN_CUTS_APPLIED', { segments: wordEdl.length });
      }
    }
    manifest.edlSegments = tightenEdlInternalPausesAndFillers(manifest.edlSegments, rawWords, probe.duration, cuttingPace);
    manifest.edlSegments = snapEdlToWords(manifest.edlSegments, rawWords, probe.duration);
    manifest.edlSegments = validateEdlConstraints(manifest.edlSegments, rawWords, probe.duration, {
      hasExplicitScript: Boolean(String(userScript || '').trim()),
    });
    const fps = Number(probe?.fps) || 30;
    const editWords = remapWordsToEdit(rawWords, manifest.edlSegments, fps);
    manifest.editWords = editWords;
    manifest.editedTranscript = buildCaptionSegments(editWords);
    manifest.captions = manifest.editedTranscript.map((s) => ({ start: s.start, end: s.end, text: s.text, words: s.words.map((w) => w.word) }));
    manifest.rawWords = rawWords;
    const last = manifest.edlSegments.filter((s) => s.layout !== 'APPENDED_FULL_ANIMATION').pop();
    if (last) manifest.totalDuration = +Math.max(last.editEnd, ...manifest.edlSegments.map((s) => s.editEnd || 0)).toFixed(3);
    logEvent('CAPTIONS_ALIGNED_TO_REAL_WORDS', { rawWords: rawWords.length, keptWords: editWords.length, phrases: manifest.captions.length, fps });
  } else {
    manifest.edlSegments = validateEdlConstraints(manifest.edlSegments || [], [], probe.duration);
  }

  // Stamp stable overlay eventIds onto scenes and bind SFX events directly to each overlay eventId
  (manifest.scenes || []).forEach((sc, idx) => {
    const seg = manifest.edlSegments?.[Number.isFinite(sc?.segIdx) ? sc.segIdx : idx] || manifest.edlSegments?.[idx];
    if (seg) sc.eventId = seg.eventId || `ov-${idx + 1}`;
  });

  // Attach or re-align SFX cues to final snapped Beat EDL & bind every cue to its overlay eventId
  if (!Array.isArray(manifest.sfxEvents) || manifest.sfxEvents.length === 0) {
    const sfxEvents = [];
    (manifest.edlSegments || []).forEach((seg, i) => {
      const t = seg.editStart;
      const eventId = seg.eventId || `ov-${i + 1}`;
      const isAnimated = seg.placement !== 'none' && seg.layout !== 'jump_cut_only';
      if (seg.layout === 'APPENDED_FULL_ANIMATION') {
        sfxEvents.push({
          eventId,
          time: Math.max(0, +(t - 0.5).toFixed(2)),
          segIdx: i,
          type: 'RISER',
          prompt: 'Subtle smooth modern cinematic riser swell leading into finale, no music, no voices',
          durationSeconds: 0.9,
          intensity: 0.85,
        });
        sfxEvents.push({
          eventId,
          time: +t.toFixed(2),
          segIdx: i,
          type: 'SUCCESS_CHORD',
          prompt: 'Warm soft clean completion chime shimmer, subtle studio, no music, no voices',
          durationSeconds: 1.2,
          intensity: 0.95,
        });
      } else {
        if (i > 0 && (isAnimated || seg.layout === 'full_broll_cutaway')) {
          sfxEvents.push({
            eventId,
            time: +t.toFixed(2),
            segIdx: i,
            type: 'WHOOSH',
            prompt: 'Smooth silky airy UI whoosh transition swish, dry studio, no music, no voices',
            durationSeconds: 0.75,
            intensity: 0.80,
          });
        }
        if (isAnimated || i === 0) {
          sfxEvents.push({
            eventId,
            time: +(t + 0.05).toFixed(2),
            segIdx: i,
            type: 'POP',
            prompt: 'Clean crisp subtle UI pop click on graphic reveal, dry studio, no music, no voices',
            durationSeconds: 0.65,
            intensity: 0.78,
          });
        }
      }
    });
    manifest.sfxEvents = sfxEvents;
  } else {
    manifest.sfxEvents = manifest.sfxEvents.map((ev, evIdx) => {
      if (typeof ev?.segIdx === 'number' && manifest.edlSegments?.[ev.segIdx]) {
        const seg = manifest.edlSegments[ev.segIdx];
        const minT = Number(seg.editStart) || 0;
        const maxT = Math.max(minT, (Number(seg.editEnd) || minT) - 0.12);
        return {
          ...ev,
          eventId: ev.eventId || seg.eventId || `ov-${ev.segIdx + 1}`,
          time: +Math.min(maxT, Math.max(minT, Number(ev.time) || minT)).toFixed(2),
        };
      }
      return { ...ev, eventId: ev.eventId || `ov-${evIdx + 1}` };
    });
  }

  // Stage 3: Frame-Accurate Fast Cutting
  onProgress('CUTTING_CLEAN_VIDEO', 75);
  const cleanVideoPath = path.join(runDir, 'clean_video.mp4');
  const cutResult = await buildCleanCutVideo({
    rawVideoPath: workingVideoPath,
    edlSegments: manifest.edlSegments,
    outputPath: cleanVideoPath,
    onProgress,
    rawDuration: probe.duration,
    hasAudio: probe.hasAudio,
    fps: 30,
    width: probe.width,
    height: probe.height,
  });
  logEvent('CLEAN_VIDEO_CUT', {
    cleanVideoPath,
    cutCount: cutResult?.cutCount ?? 0,
    fallbackUsed: Boolean(cutResult?.fallbackUsed),
    ...(cutResult?.stderrTail ? { stderrTail: cutResult.stderrTail } : {}),
  });

  // Stage 4: QA Gate Audit
  onProgress('QA_AUDITING', 85);
  const qaReport = await auditPipelineBRun({
    cleanVideoPath,
    edlSegments: manifest.edlSegments,
    rawDuration: probe.duration,
  });
  logEvent('QA_COMPLETED', qaReport);

  // Stage 5: Editorial Plan Derivation
  const editPlan = deriveFullEditorialPlan({
    manifest,
    probe,
    runId,
    templateId,
    cuttingPace,
    logEntries,
    qaReport,
  });

  // Upload clean_video.mp4 to Cloudflare R2 BEFORE emitting CLEAN_CUT_READY so /api/pipeline-b/media/:runId/clean
  // NEVER returns 404 across Cloud Run multi-instance switches or revision rollouts.
  const earlyCleanCloudUrl = await uploadLocalFileToCloud(
    cleanVideoPath,
    `pipeline-b/${runId}/clean_video.mp4`,
    'video/mp4'
  );
  if (earlyCleanCloudUrl) {
    logEvent('CLEAN_VIDEO_PERSISTED_R2', { url: earlyCleanCloudUrl });
  }

  // Emit early CLEAN_CUT_READY so preview can show the polished cut while overlays & SFX generate in parallel
  onProgress('CLEAN_CUT_READY', 86, {
    cleanVideoUrl: `/api/pipeline-b/media/${runId}/clean`,
    ...(earlyCleanCloudUrl ? { cloudCleanUrl: earlyCleanCloudUrl } : {}),
  });

  // Stage 6 & Stage 7 IN PARALLEL:
  // - Motion Overlays analyze framing on the ALREADY-CUT & PUNCHED-IN clean_video.mp4
  // - SFX plans from the beat plan & overlay eventIds simultaneously (saves 15–30s!)
  const resolvedCoderModel = modelOverride || (String(engine || '').toLowerCase() === 'hydrogen' ? HYDROGEN_MODEL : CODER_MODEL);
  onProgress('GENERATING_MOTION_AND_SFX', 92);

  const motionPromise = (async () => {
    try {
      const code = await generateHydrogenVisualOverlay({
        manifest,
        editPlan,
        cleanVideoPath,
        duration: probe.duration,
        runId,
        modelName: resolvedCoderModel,
        engine,
        onLog: (ev, meta) => logEvent(ev, meta),
      });
      logEvent('MOTION_OVERLAY_GENERATED', { length: code.length, model: resolvedCoderModel, engine: engine || 'default' });
      return code;
    } catch (motionErr) {
      console.warn('[PIPELINE-B] Motion overlay error:', motionErr.message);
      logEvent('MOTION_OVERLAY_FAILED', { error: motionErr.message, model: resolvedCoderModel, engine: engine || 'default' });
      return '';
    }
  })();

  const sfxPromise = (async () => {
    if (!soundEffectsEnabled) {
      logEvent('SFX_SKIPPED_BY_TOGGLE', { soundEffectsEnabled: false });
      return null;
    }
    const editedTimelineDuration = Number(editPlan?.cleanDuration || manifest?.totalDuration || probe.duration) || 10;
    try {
      const sfxResult = await generatePipelineBSoundEffects({
        runDir,
        manifest,
        editPlan,
        duration: editedTimelineDuration,
        runId,
        topic: manifest?.scenes?.[0]?.title || '',
        onLog: (ev, meta) => logEvent(ev, meta),
      });
      if (sfxResult?.success) {
        logEvent('SFX_GENERATION_SUCCESS', { cueCount: sfxResult.cueCount });
        return {
          url: sfxResult.soundEffectsUrl,
          cues: sfxResult.cues || [],
          count: sfxResult.cueCount || 0,
        };
      }
    } catch (sfxErr) {
      console.warn('[PIPELINE-B] SFX generation error:', sfxErr.message);
      logEvent('SFX_GENERATION_FAILED', { error: sfxErr.message });
    }
    return null;
  })();

  const [motionCode, soundEffectsTrack] = await Promise.all([motionPromise, sfxPromise]);

  if (motionCode) {
    try {
      fs.writeFileSync(path.join(runDir, 'TalkingHeadReel.tsx'), motionCode, 'utf8');
    } catch {}
  }

  // Stage 8: Final Packaging, Per-Stage Official Google Token Accounting & +70% Margin Shorts Calculation
  const hydrogenTokenEntries = logEntries.filter((l) => l.event === 'HYDROGEN_TOKEN_USAGE').map((l) => l.meta);
  const tokenUsage = mergeTokenUsages([manifest?.tokenUsage, ...hydrogenTokenEntries]);
  const stageCostInputs = [
    ...(manifest?.tokenUsage
      ? [{ model: manifest?.modelUsed || resolvedDirectorModel, ...manifest.tokenUsage }]
      : []),
    ...hydrogenTokenEntries.map((entry) => ({
      model: entry?.model || selectSmartGeminiModels({ role: 'coder', engine: engine || 'gemini' })[0] || CODER_MODEL,
      ...entry,
    })),
  ];
  const costBreakdown = calculateMultiStageVertexShortsCost({
    stages: stageCostInputs,
    asrSeconds: Number(probe?.duration) || 0,
    asrProvider: asr?.source === 'whisper' ? 'whisper' : 'deepgram',
    infraSeconds: Number(probe?.duration) || 0,
    marginMultiplier: Z_STUDIO_MARGIN_MULTIPLIER,
    minShorts: 2,
  });

  editPlan.modelUsed = costBreakdown.model;
  editPlan.tokenUsage = {
    promptTokens: tokenUsage.inputTokens,
    cachedTokens: tokenUsage.cachedTokens || 0,
    completionTokens: tokenUsage.outputTokens,
    totalTokens: tokenUsage.totalTokens,
    estimated: tokenUsage.estimated,
  };
  editPlan.costBreakdown = costBreakdown;
  editPlan.shortsCharged = costBreakdown.shortsDeducted;
  const asrFailLog = logEntries.find((l) => l.event === 'ASR_FAILED' || l.event === 'ASR_UNCONFIGURED');
  const argonFailLog = logEntries.find((l) => l.event === 'ARGON_DIRECTOR_FAILED');
  const hydrogenFailLogs = logEntries.filter((l) =>
    l.event === 'HYDROGEN_HERO_FAILED' ||
    l.event === 'HYDROGEN_HERO_ERROR' ||
    l.event === 'HYDROGEN_HERO_ATTEMPT_ERROR' ||
    l.event === 'HERO_GATE_SYNTAX_FAILED' ||
    l.event === 'HERO_GATE_MATH_FAILED' ||
    l.event === 'HERO_GATE_BOUNDS_FAILED'
  );
  const motionOverlayFailLog = logEntries.find((l) => l.event === 'MOTION_OVERLAY_FAILED');
  const framingFailLog = logEntries.find((l) => l.event === 'FRAMING_ANALYSIS_FAILED' || l.event === 'FRAMING_ANALYSIS_DEFAULT');
  const sfxFailLog = logEntries.find((l) => l.event === 'SFX_GENERATION_FAILED');
  const argonFallback = Boolean(manifest?.fallbackUsed);
  const hydrogenFallbacksCount = logEntries.filter((l) => l.event === 'HERO_BEAT_TIER2_FALLBACK').length;
  const framingFallback = !logEntries.some((l) => l.event === 'FRAMING_ANALYSIS_SUCCESS');
  const ffmpegFallback = Boolean(cutResult?.fallbackUsed);
  const sfxFallback = soundEffectsEnabled && (Boolean(sfxFailLog) || !soundEffectsTrack);
  const asrFailed = (Boolean(asrFailLog) && rawWords.length === 0) || (!['deepgram', 'whisper'].includes(asr?.source) && rawWords.length === 0);
  editPlan.executionAudit = {
    asrMode: asrFailed ? 'fallback' : (asr?.source || 'deepgram'),
    ...(asrFailLog?.meta?.error || asrFailLog?.meta?.reason
      ? { asrError: asrFailLog.meta.error || asrFailLog.meta.reason }
      : {}),
    argonMode: argonFallback ? 'fallback' : 'ai',
    ...(argonFallback
      ? { argonError: manifest?.fallbackError || argonFailLog?.meta?.error || 'Argon director fell back to default manifest' }
      : {}),
    hydrogenHeroes: logEntries.filter((l) => l.event === 'HYDROGEN_HERO_SUCCESS').length,
    hydrogenFallbacks: hydrogenFallbacksCount,
    ...(motionOverlayFailLog?.meta?.error ? { motionOverlayError: motionOverlayFailLog.meta.error } : {}),
    ...(hydrogenFailLogs.length > 0
      ? {
          hydrogenErrors: hydrogenFailLogs.map((l) => ({
            scene: l.meta?.scene ?? null,
            event: l.event,
            error: l.meta?.error || 'Hydrogen validation/generation failed',
          })),
        }
      : {}),
    framingMode: framingFallback ? 'fallback' : 'ai',
    ...(framingFailLog?.meta?.error || framingFailLog?.meta?.reason
      ? { framingError: framingFailLog.meta.error || framingFailLog.meta.reason }
      : {}),
    ffmpegFallback,
    ...(ffmpegFallback && cutResult?.stderrTail ? { ffmpegError: cutResult.stderrTail } : {}),
    sfxFallback,
    ...(sfxFailLog?.meta?.error ? { sfxError: sfxFailLog.meta.error } : {}),
    hasFallbacks: Boolean(
      asrFailed ||
      argonFallback ||
      hydrogenFallbacksCount > 0 ||
      motionOverlayFailLog ||
      !motionCode ||
      ffmpegFallback
    ),
  };

  const sfxPath = path.join(runDir, 'sfx.wav');
  const sfxExists = fs.existsSync(sfxPath);
  let resolvedCleanUrl = earlyCleanCloudUrl || `/api/pipeline-b/media/${runId}/clean`;
  const resolvedSfxUrl = sfxExists ? `/api/pipeline-b/media/${runId}/sfx` : soundEffectsTrack?.url;
  let cloudCleanUrl = earlyCleanCloudUrl || '';
  let cloudSfxUrl = '';

  const [cleanCloud, sfxCloud] = await Promise.all([
    earlyCleanCloudUrl
      ? Promise.resolve(earlyCleanCloudUrl)
      : uploadLocalFileToCloud(cleanVideoPath, `pipeline-b/${runId}/clean_video.mp4`, 'video/mp4'),
    sfxExists
      ? uploadLocalFileToCloud(sfxPath, `pipeline-b/${runId}/sfx.wav`, 'audio/wav')
      : Promise.resolve(null),
  ]);
  if (cleanCloud) {
    cloudCleanUrl = cleanCloud;
    resolvedCleanUrl = cleanCloud;
  }
  if (sfxCloud) {
    cloudSfxUrl = sfxCloud;
    if (soundEffectsTrack) soundEffectsTrack.url = `/api/pipeline-b/media/${runId}/sfx`;
  }
  editPlan.cleanVideoUrl = resolvedCleanUrl;
  if (resolvedSfxUrl) editPlan.soundEffectsUrl = resolvedSfxUrl;
  if (ownerUserId) editPlan.ownerUserId = ownerUserId;

  const skippedOverlays = logEntries
    .filter((l) => l.event === 'HERO_BEAT_SKIPPED')
    .map((l) => ({ scene: l.meta?.scene, eventId: l.meta?.eventId, headline: l.meta?.headline }));
  editPlan.executionAudit.skippedOverlays = skippedOverlays;

  // Export words.json with word timestamps remapped to the edited timeline for Caption Studio
  // (lets Caption Studio import exact synced words without re-transcribing)
  const editedWordsList = Array.isArray(editPlan?.editWords) && editPlan.editWords.length > 0
    ? editPlan.editWords
    : Array.isArray(manifest?.editWords)
    ? manifest.editWords
    : [];
  const wordsDoc = {
    version: 1,
    runId,
    fps: 30,
    duration: Number(editPlan?.cleanDuration || manifest?.totalDuration || probe?.duration) || 10,
    source: asr?.source || 'deepgram',
    words: editedWordsList.map((w) => ({
      word: String(w.word || w.text || '').trim(),
      start: Number(w.start) || 0,
      end: Number(w.end) || 0,
    })).filter((w) => w.word),
    phrases: Array.isArray(editPlan?.editedTranscript) ? editPlan.editedTranscript : [],
    updatedAt: new Date().toISOString(),
  };
  const wordsPath = path.join(runDir, 'words.json');
  try {
    fs.writeFileSync(wordsPath, JSON.stringify(wordsDoc, null, 2), 'utf8');
  } catch (_) {}
  if (typeof uploadToCloud === 'function' && fs.existsSync(wordsPath)) {
    uploadToCloud(fs.readFileSync(wordsPath), `pipeline-b/${runId}/words.json`, 'application/json').catch(() => {});
  }
  editPlan.wordsUrl = `/api/pipeline-b/media/${runId}/words`;

  // Standalone title card element (kept separate from Caption Studio captions; no burned-in captions by default)
  const firstScene = manifest?.scenes?.[0] || editPlan?.visualSegments?.[0] || {};
  const titleCard = manifest?.titleCard && typeof manifest.titleCard === 'object'
    ? {
        enabled: manifest.titleCard.enabled !== false,
        text: String(manifest.titleCard.text || firstScene.title || editPlan.title || '').trim(),
        subtitle: String(manifest.titleCard.subtitle || firstScene.badgeText || '').trim(),
        start: Number.isFinite(Number(manifest.titleCard.start)) ? Number(manifest.titleCard.start) : 0,
        end: Number.isFinite(Number(manifest.titleCard.end)) ? Number(manifest.titleCard.end) : Math.min(2.4, wordsDoc.duration),
        accentColor: manifest.titleCard.accentColor || firstScene.accentColor || '#00F5D4',
      }
    : {
        enabled: Boolean(firstScene.title),
        text: String(firstScene.title || editPlan.title || '').trim(),
        subtitle: String(firstScene.badgeText || '').trim(),
        start: 0,
        end: Math.min(2.4, wordsDoc.duration),
        accentColor: firstScene.accentColor || '#00F5D4',
      };
  editPlan.titleCard = titleCard;

  // Single Source of Truth timeline.json shared by Preview and Export
  // (No caption edits in timeline schema — Caption Studio owns captions via words.json)
  const timelineDoc = {
    version: 1,
    runId,
    fps: 30,
    resolution: { width: 1080, height: 1920 },
    duration: wordsDoc.duration,
    burnCaptionsDefault: false,
    captionSafeZoneY: { start: 1460, end: 1920 },
    cleanVideoUrl: resolvedCleanUrl,
    soundEffectsUrl: resolvedSfxUrl || null,
    wordsUrl: `/api/pipeline-b/media/${runId}/words`,
    titleCard,
    edl: manifest.edlSegments || [],
    overlays: (editPlan.visualSegments || []).map((seg, idx) => ({
      eventId: seg.eventId || manifest.edlSegments?.[idx]?.eventId || `ov-${idx + 1}`,
      start: seg.start,
      end: seg.end,
      placement: seg.placement || 'none',
      layout: seg.layout || 'jump_cut_only',
      enabled: !seg.skipped && seg.placement !== 'none',
      skipped: Boolean(seg.skipped),
    })),
    sfxCues: (soundEffectsTrack?.cues || manifest.sfxEvents || []).map((c, idx) => ({
      id: `sfx-${idx + 1}`,
      eventId: c.eventId || `ov-${(Number(c.segIdx ?? c.beatIndex) || idx) + 1}`,
      time: Number(c.time ?? c.moment_s) || 0,
      transientOffsetSec: Number(c.transientOffsetSec) || 0,
      kind: c.kind || c.type || c.role || 'pop',
      description: c.description || c.prompt || c.sound || '',
      enabled: true,
    })),
    skippedOverlays,
    audit: editPlan.executionAudit,
    updatedAt: new Date().toISOString(),
  };
  const timelinePath = path.join(runDir, 'timeline.json');
  try {
    fs.writeFileSync(timelinePath, JSON.stringify(timelineDoc, null, 2), 'utf8');
  } catch (_) {}
  if (typeof uploadToCloud === 'function' && fs.existsSync(timelinePath)) {
    uploadToCloud(fs.readFileSync(timelinePath), `pipeline-b/${runId}/timeline.json`, 'application/json').catch(() => {});
  }
  editPlan.timeline = timelineDoc;
  editPlan.timelineUrl = `/api/pipeline-b/media/${runId}/timeline`;

  // Fire-and-forget ZeroLens Cortex capture for Pipeline B video editing runs
  void recordCortexRun({
    pipeline: 'pipeline-b',
    runId,
    templateId: String(templateId || 'talking-head-auto-edit'),
    language: String(asr?.language || 'en'),
    durationSec: Number(editPlan?.cleanDuration || probe?.duration) || 0,
    contentSource: 'video_edit',
    styleSource: 'preset',
    audioRole: 'voice',
    modelUsed: String(manifest?.modelUsed || resolvedDirectorModel || 'gemini-4-neon'),
    inputSummary: String(userScript || '').slice(0, 600),
    outputSnapshot: {
      keepSegments: Array.isArray(manifest?.keepSegments) ? manifest.keepSegments : [],
      visualOverlaysCount: Array.isArray(manifest?.visualOverlays) ? manifest.visualOverlays.length : 0,
      executionAudit: editPlan.executionAudit,
    },
    craft: {
      summary: `Talking-head auto-edit (${Number(probe?.duration || 0).toFixed(1)}s -> ${Number(editPlan?.duration || 0).toFixed(1)}s)`,
      editStats: {
        sourceDurationSec: Number(probe?.duration) || 0,
        finalDurationSec: Number(editPlan?.duration) || 0,
        cutsCount: Array.isArray(manifest?.keepSegments) ? manifest.keepSegments.length : 0,
        heroesCount: editPlan.executionAudit?.hydrogenHeroes || 0,
        hasFallbacks: Boolean(editPlan.executionAudit?.hasFallbacks),
      },
    },
    signals: {
      validationPassedFirstTry: !editPlan.executionAudit?.hasFallbacks,
      exportCompleted: true,
    },
    antiSlopIssues: [
      editPlan.executionAudit?.argonError,
      editPlan.executionAudit?.motionOverlayError,
      editPlan.executionAudit?.ffmpegError,
    ].filter(Boolean),
  }).catch(() => {});

  const finalState = {
    runId, status: 'completed', currentStage: 'PREVIEW_READY', progress: 100,
    ...(ownerUserId ? { ownerUserId } : {}),
    rawVideoPath: videoPath, cleanVideoPath, cleanVideoUrl: resolvedCleanUrl, videoUrl: resolvedCleanUrl,
    ...(cloudCleanUrl ? { cloudCleanUrl } : {}),
    soundEffectsEnabled: Boolean(soundEffectsEnabled),
    ...(resolvedSfxUrl ? { soundEffectsUrl: resolvedSfxUrl } : {}),
    ...(cloudSfxUrl ? { cloudSfxUrl } : {}),
    soundEffectsTrack: soundEffectsTrack || (resolvedSfxUrl ? { url: resolvedSfxUrl } : null),
    motionCode, sparkCode: motionCode, tokenUsage: editPlan.tokenUsage,
    costBreakdown, shortsCharged: costBreakdown.shortsDeducted,
    manifest, editPlan, metadata: probe, updatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(path.join(runDir, 'state.json'), JSON.stringify(finalState, null, 2), 'utf8');
  onProgress('PREVIEW_READY', 100, {
    cleanVideoUrl: finalState.cleanVideoUrl,
    ...(cloudCleanUrl ? { cloudCleanUrl } : {}),
    soundEffectsUrl: finalState.soundEffectsUrl,
  });

  return finalState;
}

/**
 * Derives the complete, rich Editorial Plan from manifest and media metadata.
 * Populates real removed cuts, protected rhetorical ranges, word-level transcript,
 * candidate cuts, and metrics for the ZeroLens Editorial Decision Board.
 */
export function deriveFullEditorialPlan({
  manifest,
  probe,
  runId,
  templateId = 'storyExplainer',
  cuttingPace = 'normal',
  logEntries = [],
  qaReport = null,
}) {
  const rawDuration = probe?.duration || manifest?.totalDuration || 30.0;
  const cuttableSegments = (manifest?.edlSegments || [])
    .filter((s) => s.layout !== 'APPENDED_FULL_ANIMATION' && s.rawEnd > s.rawStart)
    .sort((a, b) => a.rawStart - b.rawStart);

  // 1. Calculate removed cuts (silences, fillers, stutters) between spoken takes
  const cuts = [];

  // Cut before first segment:
  if (cuttableSegments.length > 0 && cuttableSegments[0].rawStart > 0.05) {
    cuts.push({
      id: 'cut_0',
      start: 0.0,
      end: +cuttableSegments[0].rawStart.toFixed(2),
      type: 'silence',
      cutWord: 'Intro Silence / Throat Clearing',
      affectedText: '[Intro Pause]',
      reason: 'Trimmed pre-speech settling and dead air before hook delivery',
    });
  }

  // Cuts between segments:
  for (let i = 0; i < cuttableSegments.length - 1; i++) {
    const segA = cuttableSegments[i];
    const segB = cuttableSegments[i + 1];
    if (segB.rawStart > segA.rawEnd + 0.05) {
      const s = +segA.rawEnd.toFixed(2);
      const e = +segB.rawStart.toFixed(2);
      const dur = +(e - s).toFixed(2);
      
      let type = 'filler';
      let cutWord = 'Vocal Filler / Breath';
      let affectedText = 'Hesitation Pause';
      let reason = `Tightened ${dur}s breath pause for punchy rhythm`;

      if (dur >= 2.5) {
        type = 'silence';
        cutWord = 'Extended Dead Air / Retake';
        affectedText = '[Dead Air / Retake]';
        reason = `Trimmed ${dur}s dead air between thoughts`;
      } else if (dur >= 1.0) {
        type = 'stutter';
        cutWord = 'Stutter / Rephrase';
        affectedText = 'Stumble / Pause';
        reason = `Cut ${dur}s stumble for smooth take continuity`;
      }

      cuts.push({
        id: `cut_${i + 1}`,
        start: s,
        end: e,
        type,
        cutWord,
        affectedText,
        reason,
      });
    }
  }

  // Cut after last segment:
  if (cuttableSegments.length > 0) {
    const lastSeg = cuttableSegments[cuttableSegments.length - 1];
    if (rawDuration > lastSeg.rawEnd + 0.1) {
      cuts.push({
        id: 'cut_outro',
        start: +lastSeg.rawEnd.toFixed(2),
        end: +rawDuration.toFixed(2),
        type: 'silence',
        cutWord: 'Trailing Room Tone',
        affectedText: '[Outro Silence]',
        reason: 'Trimmed dead air after spoken speech completion',
      });
    }
  }

  // 2. Metrics
  const totalCutDuration = +(cuts.reduce((sum, c) => sum + Math.max(0, c.end - c.start), 0)).toFixed(2);
  const cutSilenceDuration = +(cuts.filter((c) => c.type === 'silence').reduce((sum, c) => sum + Math.max(0, c.end - c.start), 0)).toFixed(2);
  const cutFillerDuration = +(cuts.filter((c) => c.type === 'filler').reduce((sum, c) => sum + Math.max(0, c.end - c.start), 0)).toFixed(2);
  const cutRepetitionDuration = +(cuts.filter((c) => c.type === 'stutter' || c.type === 'repetition').reduce((sum, c) => sum + Math.max(0, c.end - c.start), 0)).toFixed(2);
  const cutSilenceSegmentsCount = cuts.filter((c) => c.type === 'silence').length;
  const cutFillersCount = cuts.filter((c) => c.type === 'filler').length;
  const cutRepetitionsCount = cuts.filter((c) => c.type === 'stutter' || c.type === 'repetition').length;

  // 3. Protected Ranges (Shielded Rhetorical Speech)
  const protectedRanges = cuttableSegments.map((seg, idx) => {
    const sc = (manifest?.scenes && manifest.scenes[idx]) || manifest?.scenes?.[0] || {};
    return {
      id: `prot_${idx}`,
      start: +seg.rawStart.toFixed(2),
      end: +seg.rawEnd.toFixed(2),
      reason: `Shielded rhetorical delivery for "${sc.title || `Scene ${idx + 1}`}"`,
      protectedWords: sc.subtitle || sc.title || 'Core spoken delivery',
    };
  });

  // 4. Candidate Cuts (All detected pauses & candidate edits)
  const candidateCuts = cuts.map((c) => ({
    id: `cand_${c.id}`,
    start: c.start,
    end: c.end,
    type: c.type,
    classification: c.type === 'silence' ? 'dead_air' : 'filler_pause',
    confidence: 0.95,
    affectedText: c.affectedText,
    reason: c.reason,
  }));

  // 5. Transcript Segments (Word-Aligned Subtitle Blocks)
  const realRawWords = Array.isArray(manifest?.rawWords) ? manifest.rawWords : [];
  if (realRawWords.length) {
    // Show the REAL removed words on each cut card (Wonder-style "Cut Clip").
    for (const c of cuts) {
      const removed = realRawWords.filter((w) => (w.start + w.end) / 2 > c.start && (w.start + w.end) / 2 < c.end);
      if (removed.length) {
        c.affectedText = removed.map((w) => w.word).join(' ').slice(0, 140);
        if (c.type !== 'silence' || removed.length > 2) {
          c.type = removed.length > 3 ? 'retake' : (/^(um+|uh+|erm|like|so)[,.]?$/i.test(removed[0].word) ? 'filler' : c.type);
          c.reason = removed.length > 3 ? `Removed repeated / aborted take: "${c.affectedText.slice(0, 60)}"` : `Removed "${c.affectedText}"`;
        }
      }
    }
  }
  const transcript = realRawWords.length
    ? buildCaptionSegments(realRawWords, 8)
    : (Array.isArray(manifest?.captions) && manifest.captions.length > 0)
    ? manifest.captions.map((cap, cIdx) => {
        const words = Array.isArray(cap.words)
          ? cap.words
          : String(cap.text || '').split(/\s+/).filter(Boolean);
        const wordCount = Math.max(1, words.length);
        const capDur = Math.max(0.1, cap.end - cap.start);
        const wordDur = capDur / wordCount;
        return {
          id: cIdx + 1,
          start: +cap.start.toFixed(2),
          end: +cap.end.toFixed(2),
          text: words.join(' '),
          words: words.map((w, wIdx) => ({
            word: w,
            start: +(cap.start + wIdx * wordDur).toFixed(2),
            end: +(cap.start + (wIdx + 1) * wordDur).toFixed(2),
          })),
        };
      })
    : cuttableSegments.map((seg, sIdx) => {
        const sc = (manifest?.scenes && manifest.scenes[sIdx]) || manifest?.scenes?.[0] || {};
        const text = sc.subtitle || sc.title || `Spoken Take ${sIdx + 1}`;
        const words = text.split(/\s+/).filter(Boolean);
        const wordCount = Math.max(1, words.length);
        const dur = Math.max(0.1, seg.rawEnd - seg.rawStart);
        const wordDur = dur / wordCount;
        return {
          id: sIdx + 1,
          start: +seg.rawStart.toFixed(2),
          end: +seg.rawEnd.toFixed(2),
          text,
          words: words.map((w, wIdx) => ({
            word: w,
            start: +(seg.rawStart + wIdx * wordDur).toFixed(2),
            end: +(seg.rawStart + (wIdx + 1) * wordDur).toFixed(2),
          })),
        };
      });

  // 6. Keep Segments
  const keepSegments = cuttableSegments.map((s, idx) => ({
    start: s.rawStart,
    end: s.rawEnd,
    duration: +(s.rawEnd - s.rawStart).toFixed(2),
    layout: s.layout,
    zoomScale: s.zoom || (idx % 2 === 0 ? 1.08 : 1.15),
  }));

  const cleanDuration = +(keepSegments.reduce((sum, s) => sum + s.duration, 0)).toFixed(2);
  const effectiveDuration = cleanDuration || manifest?.totalDuration || rawDuration;

  // Ensure editedTranscript & editWords are ALWAYS populated on the clean timeline
  let resolvedEditWords = Array.isArray(manifest?.editWords) && manifest.editWords.length > 0
    ? manifest.editWords
    : [];
  let resolvedEditedTranscript = Array.isArray(manifest?.editedTranscript) && manifest.editedTranscript.length > 0
    ? manifest.editedTranscript
    : [];

  if (resolvedEditWords.length === 0) {
    const captionWordsPool = Array.isArray(manifest?.captions) && manifest.captions.length > 0
      ? manifest.captions.flatMap((c) => {
          const toks = Array.isArray(c.words)
            ? c.words
            : String(c.text || '').split(/\s+/).filter(Boolean);
          return toks;
        })
      : transcript.flatMap((t) => (t.words || []).map((w) => w.word));

    if (captionWordsPool.length > 0) {
      const targetSegs = cuttableSegments.length > 0
        ? cuttableSegments
        : [{ editStart: 0, editEnd: Math.max(0.5, effectiveDuration) }];
      const totalSpan = Math.max(0.5, targetSegs.reduce((acc, s) => acc + Math.max(0.1, (s.editEnd ?? s.rawEnd) - (s.editStart ?? s.rawStart)), 0));
      let wordIdx = 0;
      resolvedEditWords = [];
      targetSegs.forEach((seg, sIdx) => {
        const s0 = Number(seg.editStart ?? 0);
        const s1 = Number(seg.editEnd ?? effectiveDuration);
        const segDur = Math.max(0.1, s1 - s0);
        const count = sIdx === targetSegs.length - 1
          ? captionWordsPool.length - wordIdx
          : Math.max(1, Math.round((segDur / totalSpan) * captionWordsPool.length));
        const slice = captionWordsPool.slice(wordIdx, Math.min(captionWordsPool.length, wordIdx + count));
        wordIdx += slice.length;
        const step = slice.length > 0 ? segDur / slice.length : segDur;
        slice.forEach((tok, i) => {
          resolvedEditWords.push({
            word: String(tok),
            start: +(s0 + i * step).toFixed(3),
            end: +(s0 + (i + 1) * step).toFixed(3),
          });
        });
      });
      resolvedEditedTranscript = buildCaptionSegments(resolvedEditWords);
    }
  }

  // 7. Visual Segments (thought-aligned, pace-aware, zero mechanical chopping or modulo cycling)
  const rawEdlList = Array.isArray(manifest?.edlSegments) && manifest.edlSegments.length > 0
    ? manifest.edlSegments
    : [{ editStart: 0, editEnd: Math.max(3.0, effectiveDuration), layout: 'jump_cut_only', zoom: 1.0 }];
  const { visualSegments, visualDirection } = buildVisualSegmentsFromManifest({
    manifest,
    rawEdlList,
    resolvedEditWords,
    templateId,
    cuttingPace,
  });

  return {
    runId, templateId, cuttingPace, visualDirection,
    title: manifest?.scenes?.[0]?.title || 'ZeroLens Reel',
    hookLine: manifest?.scenes?.[0]?.subtitle || 'Instant Clarity',
    cleanDuration: cleanDuration || manifest?.totalDuration || 30.0,
    totalDuration: manifest?.totalDuration || 30.0,
    cutDuration: totalCutDuration, cutSilenceDuration, cutFillerDuration, cutRepetitionDuration,
    cutSilenceSegmentsCount, cutFillersCount, cutRepetitionsCount,
    cuts, candidateCuts, protectedRanges, transcript,
    editedTranscript: resolvedEditedTranscript, editWords: resolvedEditWords,
    keepSegments, edlSegments: manifest?.edlSegments || [],
    scenes: manifest?.scenes || [], visualSegments,
    captions: manifest?.captions || [], sfxEvents: manifest?.sfxEvents || [],
    notes: 'Zee Editorial Director analyzed candidate speech boundaries, preserved key rhetorical delivery, and removed dead-air silences and hesitations.',
    qaReport, logs: logEntries,
  };
}

/**
 * Renders final exported video on demand.
 */
export async function exportPipelineBFinalVideo({ runId, captionOverrides = null }) {
  const runDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', runId);
  const rawPath = path.join(runDir, 'raw_video.mp4');
  const cleanPath = path.join(runDir, 'clean_video.mp4');
  const sfxPath = path.join(runDir, 'sfx.wav');
  const finalPath = path.join(runDir, 'final.mp4');
  const timelinePath = path.join(runDir, 'timeline.json');

  // Only reuse cached final.mp4 if no caption burn overrides AND timeline.json hasn't been modified since final.mp4
  let timelineNewerThanFinal = false;
  if (fs.existsSync(finalPath) && fs.existsSync(timelinePath)) {
    try {
      const tlStat = fs.statSync(timelinePath);
      const finStat = fs.statSync(finalPath);
      const tlObj = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));
      timelineNewerThanFinal = Boolean(tlObj?.sfxDirty) || tlStat.mtimeMs > finStat.mtimeMs + 50;
    } catch {}
  }

  if (!captionOverrides && !timelineNewerThanFinal && fs.existsSync(finalPath) && fs.statSync(finalPath).size > 1000) {
    const existingProbe = await probeMediaExact(finalPath).catch(() => null);
    if (existingProbe?.width === 1080 && existingProbe?.height === 1920 && existingProbe?.hasAudio) {
      return {
        runId,
        finalVideoPath: finalPath,
        downloadUrl: `/api/pipeline-b/media/${runId}/final?download=1`,
        wordsUrl: `/api/pipeline-b/media/${runId}/words`,
        timelineUrl: `/api/pipeline-b/media/${runId}/timeline`,
      };
    }
  }

  if (!fs.existsSync(cleanPath) && fs.existsSync(rawPath)) {
    try { fs.copyFileSync(rawPath, cleanPath); } catch {}
  }

  // Multi-instance Cloud Run resilience: if export hits a container without local disk files, hydrate from R2
  if (!fs.existsSync(cleanPath)) {
    try {
      const storage = await import('../../services/storageService.js');
      if (storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
        if (!fs.existsSync(runDir)) fs.mkdirSync(runDir, { recursive: true });
        const pullFromR2 = async (key, dest) => {
          const url = storage.getPublicUrl(key);
          if (!url) return false;
          const resp = await fetch(url, { signal: AbortSignal.timeout(120000) }).catch(() => null);
          if (!resp?.ok) return false;
          fs.writeFileSync(dest, Buffer.from(await resp.arrayBuffer()));
          return fs.existsSync(dest) && fs.statSync(dest).size > 256;
        };
        await pullFromR2(`pipeline-b/${runId}/clean_video.mp4`, cleanPath);
        if (!fs.existsSync(sfxPath)) await pullFromR2(`pipeline-b/${runId}/sfx.wav`, sfxPath);
        if (!fs.existsSync(timelinePath)) await pullFromR2(`pipeline-b/${runId}/timeline.json`, timelinePath);
      }
    } catch (_) {}
  }

  if (fs.existsSync(cleanPath)) {
    await compositeHydrogenFinalMp4({
      runDir,
      cleanPath,
      sfxPath,
      outputPath: finalPath,
      captionOverrides,
    });
    if (!fs.existsSync(finalPath) || fs.statSync(finalPath).size < 4096) {
      throw new Error('Final bundled MP4 was not produced.');
    }
  } else {
    throw new Error('Clean cut video is missing for this run.');
  }

  // Persist final.mp4 to R2 so downloads work reliably across multi-instance Cloud Run containers
  let finalR2Url = null;
  try {
    const storage = await import('../../services/storageService.js');
    if (storage?.isR2Configured?.()) {
      finalR2Url =
        typeof storage.uploadToR2 === 'function'
          ? await storage.uploadToR2(fs.createReadStream(finalPath), `pipeline-b/${runId}/final.mp4`, 'video/mp4').catch(() => null)
          : typeof storage.uploadToGCS === 'function'
          ? await storage.uploadToGCS(fs.readFileSync(finalPath), `pipeline-b/${runId}/final.mp4`, 'video/mp4').catch(() => null)
          : null;
      if (finalR2Url) {
        const statePath = path.join(runDir, 'state.json');
        if (fs.existsSync(statePath)) {
          try {
            const st = JSON.parse(fs.readFileSync(statePath, 'utf8'));
            st.finalVideoUrl = finalR2Url;
            st.updatedAt = new Date().toISOString();
            fs.writeFileSync(statePath, JSON.stringify(st, null, 2), 'utf8');
          } catch {}
        }
      }
    }
  } catch (_) {}

  return {
    runId,
    finalVideoPath: finalPath,
    ...(finalR2Url ? { r2Url: finalR2Url } : {}),
    downloadUrl: `/api/pipeline-b/media/${runId}/final?download=1`,
    wordsUrl: `/api/pipeline-b/media/${runId}/words`,
    timelineUrl: `/api/pipeline-b/media/${runId}/timeline`,
  };
}

