// server/pipeline-b/pipelineBOrchestrator.js — Unified Pipeline B Orchestrator
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import { probeMediaExact } from './media/mediaProbe.js';
import { analyzeVideoWithArgon } from './brain/argonDirector.js';
import { buildCleanCutVideo } from './media/ffmpegCutter.js';
import { auditPipelineBRun } from './media/qaAuditor.js';
import { generateSparkVisualOverlay } from './media/motionDirector.js';
import { generatePipelineBSoundEffects, mixVideoWithSfx } from './media/sfxPlanner.js';
import {
  transcribeWords,
  formatWordsForPrompt,
  snapEdlToWords,
  remapWordsToEdit,
  buildCaptionSegments,
} from './media/wordTranscriber.js';

export async function executePipelineBRun({
  runId,
  videoPath,
  cloudVideoUrl = '',
  userScript = '',
  templateId = 'storyExplainer',
  onProgress = () => {},
}) {
  const runDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', runId);
  if (!fs.existsSync(runDir)) fs.mkdirSync(runDir, { recursive: true });

  const logEntries = [];
  const logEvent = (event, meta = {}) => {
    logEntries.push({ timestamp: new Date().toISOString(), event, meta });
  };

  // Stage 1: Probe Media Metadata
  onProgress('MEDIA_PROBING', 15);
  logEvent('MEDIA_PROBE_STARTED', { videoPath, cloudVideoUrl });
  const probe = await probeMediaExact(videoPath);
  logEvent('MEDIA_PROBED', probe);

  // Stage 1b: Real word-level ASR (Wonder contract — captions/cuts come from real words)
  onProgress('TRANSCRIBING', 25);
  const asr = await transcribeWords({ videoPath, runDir, onLog: (ev, meta) => logEvent(ev, meta) });
  const rawWords = asr.words || [];

  // Stage 2: Gemini 4 Argon Video Analysis & EDL Planning
  onProgress('ARGON_ANALYZING', 40);
  logEvent('ARGON_DISPATCHED', { model: 'gemini-4-argon', rawDuration: probe.duration, cloudVideoUrl, asrWords: rawWords.length });
  const manifest = await analyzeVideoWithArgon({
    videoPath,
    cloudVideoUrl,
    userScript,
    rawDuration: probe.duration,
    wordTranscript: rawWords.length ? formatWordsForPrompt(rawWords) : '',
    onLog: (ev, meta) => logEvent(ev, meta),
  });

  // Stage 2b: Snap Argon's cuts to real word edges, rebuild captions from REAL words
  if (rawWords.length) {
    manifest.edlSegments = snapEdlToWords(manifest.edlSegments, rawWords, probe.duration);
    const fps = Number(probe?.fps) || 30;
    const editWords = remapWordsToEdit(rawWords, manifest.edlSegments, fps);
    manifest.editWords = editWords;
    manifest.editedTranscript = buildCaptionSegments(editWords);
    manifest.captions = manifest.editedTranscript.map((s) => ({ start: s.start, end: s.end, text: s.text, words: s.words.map((w) => w.word) }));
    manifest.rawWords = rawWords;
    const last = manifest.edlSegments.filter((s) => s.layout !== 'APPENDED_FULL_ANIMATION').pop();
    if (last) manifest.totalDuration = +Math.max(last.editEnd, ...manifest.edlSegments.map((s) => s.editEnd || 0)).toFixed(3);
    logEvent('CAPTIONS_ALIGNED_TO_REAL_WORDS', { rawWords: rawWords.length, keptWords: editWords.length, phrases: manifest.captions.length, fps });
  }

  // Attach deterministic SFX cues to Beat EDL at exact frame p = 0 of visual entrances
  if (!Array.isArray(manifest.sfxEvents) || manifest.sfxEvents.length === 0) {
    const sfxEvents = [];
    (manifest.edlSegments || []).forEach((seg, i) => {
      const t = seg.editStart;
      if (seg.layout === 'APPENDED_FULL_ANIMATION') {
        sfxEvents.push({ time: Math.max(0, +(t - 0.5).toFixed(2)), type: 'RISER', intensity: 0.85 });
        sfxEvents.push({ time: +t.toFixed(2), type: 'SUCCESS_CHORD', intensity: 0.95 });
      } else {
        if (i > 0) sfxEvents.push({ time: +t.toFixed(2), type: 'WHOOSH', intensity: 0.85 });
        sfxEvents.push({ time: +(t + 0.05).toFixed(2), type: 'POP', intensity: 0.8 });
      }
    });
    manifest.sfxEvents = sfxEvents;
  }

  // Stage 3: Frame-Accurate Fast Cutting
  onProgress('CUTTING_CLEAN_VIDEO', 75);
  const cleanVideoPath = path.join(runDir, 'clean_video.mp4');
  await buildCleanCutVideo({
    rawVideoPath: videoPath,
    edlSegments: manifest.edlSegments,
    outputPath: cleanVideoPath,
    onProgress,
    rawDuration: probe.duration,
    hasAudio: probe.hasAudio,
  });
  logEvent('CLEAN_VIDEO_CUT', { cleanVideoPath });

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
    logEntries,
    qaReport,
  });

  // Stage 6: AI Motion Graphics Generation (Spark 1.3 / Argon Visual Director)
  onProgress('GENERATING_MOTION_GRAPHICS', 92);
  let motionCode = '';
  try {
    motionCode = await generateSparkVisualOverlay({
      manifest,
      editPlan,
      cleanVideoPath,
      duration: probe.duration,
      runId,
      onLog: (ev, meta) => logEvent(ev, meta),
    });
    logEvent('MOTION_OVERLAY_GENERATED', { length: motionCode.length });
  } catch (motionErr) {
    console.warn('[PIPELINE-B] Motion overlay error:', motionErr.message);
    logEvent('MOTION_OVERLAY_FAILED', { error: motionErr.message });
  }

  if (motionCode) {
    try {
      fs.writeFileSync(path.join(runDir, 'TalkingHeadReel.tsx'), motionCode, 'utf8');
    } catch {}
  }

  // Stage 7: AI Sound Effects Generation (wyzowl CC0 SFX + Earshot)
  onProgress('GENERATING_SOUND_EFFECTS', 96);
  let soundEffectsTrack = null;
  try {
    const sfxResult = await generatePipelineBSoundEffects({
      runDir,
      manifest,
      editPlan,
      duration: probe.duration,
      runId,
      topic: manifest?.scenes?.[0]?.title || '',
      onLog: (ev, meta) => logEvent(ev, meta),
    });
    if (sfxResult?.success) {
      soundEffectsTrack = {
        url: sfxResult.soundEffectsUrl,
        cues: sfxResult.cues || [],
        count: sfxResult.cueCount || 0,
      };
      logEvent('SFX_GENERATION_SUCCESS', { cueCount: sfxResult.cueCount });
    }
  } catch (sfxErr) {
    console.warn('[PIPELINE-B] SFX generation error:', sfxErr.message);
    logEvent('SFX_GENERATION_FAILED', { error: sfxErr.message });
  }

  // Stage 8: Final Packaging & State Assembly
  const finalState = {
    runId,
    status: 'completed',
    currentStage: 'PREVIEW_READY',
    progress: 100,
    rawVideoPath: videoPath,
    cleanVideoPath,
    cleanVideoUrl: `/api/pipeline-b/media/${runId}/clean`,
    soundEffectsUrl: soundEffectsTrack ? soundEffectsTrack.url : `/api/pipeline-b/media/${runId}/sfx`,
    soundEffectsTrack,
    motionCode,
    sparkCode: motionCode,
    manifest,
    editPlan,
    metadata: probe,
    updatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(path.join(runDir, 'state.json'), JSON.stringify(finalState, null, 2), 'utf8');
  onProgress('PREVIEW_READY', 100, { cleanVideoUrl: finalState.cleanVideoUrl });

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

  // 7. Visual Segments
  const visualSegments = (manifest?.scenes || []).map((sc, i) => {
    const edl = (manifest?.edlSegments && manifest.edlSegments[i]) || manifest?.edlSegments?.[0] || {
      editStart: 0,
      editEnd: 5,
      layout: 'TOP_BOTTOM_50',
    };
    const editWordsAll = manifest?.editWords || [];
    const spokenWords = editWordsAll.filter((w) => w.start >= edl.editStart - 0.05 && w.start < edl.editEnd);
    return {
      id: `sc_${i}`,
      start: edl.editStart,
      end: edl.editEnd,
      spokenReference: spokenWords.length ? spokenWords.map((w) => w.word).join(' ') : (sc.subtitle || ''),
      words: spokenWords.map((w) => ({ word: w.word, start: w.start, end: w.end })),
      motionIntent: sc.motionIntent || sc.visualIdea || '',
      layoutType: edl.layout === 'TOP_BOTTOM_50' ? 'stacked_layout' : edl.layout === 'SIDE_BY_SIDE_50' ? 'split_screen' : 'fullscreen_speaker',
      headlineText: sc.title,
      template: sc.template,
      items: sc.items,
      accentColor: sc.accentColor,
    };
  });

  return {
    runId,
    templateId,
    title: manifest?.scenes?.[0]?.title || 'ZeroLens Reel',
    hookLine: manifest?.scenes?.[0]?.subtitle || 'Instant Clarity',
    cleanDuration: cleanDuration || manifest?.totalDuration || 30.0,
    totalDuration: manifest?.totalDuration || 30.0,
    cutDuration: totalCutDuration,
    cutSilenceDuration,
    cutFillerDuration,
    cutRepetitionDuration,
    cutSilenceSegmentsCount,
    cutFillersCount,
    cutRepetitionsCount,
    cuts,
    candidateCuts,
    protectedRanges,
    transcript,
    editedTranscript: manifest?.editedTranscript || [],
    editWords: manifest?.editWords || [],
    keepSegments,
    edlSegments: manifest?.edlSegments || [],
    scenes: manifest?.scenes || [],
    visualSegments,
    captions: manifest?.captions || [],
    sfxEvents: manifest?.sfxEvents || [],
    notes: 'Gemini 4 Argon & Zee Editorial Director analyzed candidate speech boundaries, preserved key rhetorical delivery, and removed dead-air silences and hesitations.',
    qaReport,
    logs: logEntries,
  };
}

/**
 * Renders final exported video on demand.
 */
export async function exportPipelineBFinalVideo({ runId }) {
  const runDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', runId);
  const cleanPath = path.join(runDir, 'clean_video.mp4');
  const sfxPath = path.join(runDir, 'sfx.wav');
  const finalPath = path.join(runDir, 'final.mp4');

  if (fs.existsSync(cleanPath)) {
    if (fs.existsSync(sfxPath)) {
      await mixVideoWithSfx({ cleanPath, sfxPath, outputPath: finalPath });
    } else if (!fs.existsSync(finalPath)) {
      fs.copyFileSync(cleanPath, finalPath);
    }
  }

  return {
    runId,
    finalVideoPath: finalPath,
    downloadUrl: `/api/pipeline-b/media/${runId}/final?download=1`,
  };
}

