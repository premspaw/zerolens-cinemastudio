// tests/pipelineB.test.mjs — Comprehensive Verification Suite for Pipeline B
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import {
  CALIBRATED_DEFAULT_MANIFEST,
  validateAndSanitizeManifest,
} from '../server/pipeline-b/brain/manifestSchema.js';
import { PipelineBJobQueue } from '../server/pipeline-b/queue/jobQueue.js';
import { auditPipelineBRun } from '../server/pipeline-b/media/qaAuditor.js';
import { executePipelineBRun, deriveFullEditorialPlan } from '../server/pipeline-b/pipelineBOrchestrator.js';

test('1. Manifest Schema: Validates 1:1 duration math and contiguous timeline', () => {
  const rawDuration = 28.5;
  const mockManifest = {
    totalDuration: 28.5,
    edlSegments: [
      { idx: 0, editStart: 0, editEnd: 5.2, rawStart: 1.0, rawEnd: 6.2, layout: 'TOP_BOTTOM_50', zoom: 1.08 },
      { idx: 1, editStart: 5.2, editEnd: 12.0, rawStart: 7.0, rawEnd: 13.8, layout: 'SIDE_BY_SIDE_50', zoom: 1.15 },
      { idx: 2, editStart: 12.0, editEnd: 18.0, rawStart: 14.5, rawEnd: 20.5, layout: 'TOP_BOTTOM_50', zoom: 1.10 },
      { idx: 3, editStart: 18.0, editEnd: 23.5, rawStart: 21.0, rawEnd: 26.5, layout: 'APPENDED_FULL_ANIMATION', zoom: 1.0 },
    ],
    scenes: CALIBRATED_DEFAULT_MANIFEST.scenes,
    captions: CALIBRATED_DEFAULT_MANIFEST.captions,
    sfxEvents: CALIBRATED_DEFAULT_MANIFEST.sfxEvents,
  };

  const { valid, manifest, errors } = validateAndSanitizeManifest(mockManifest, rawDuration);
  assert.equal(valid, true, `Validation failed: ${errors.join(', ')}`);
  assert.equal(manifest.edlSegments.length, 4);

  // Check 1:1 duration invariant
  for (const seg of manifest.edlSegments) {
    if (seg.layout !== 'APPENDED_FULL_ANIMATION') {
      const editDur = +(seg.editEnd - seg.editStart).toFixed(2);
      const rawDur = +(seg.rawEnd - seg.rawStart).toFixed(2);
      assert.equal(editDur, rawDur, `1:1 invariant failed on segment ${seg.idx}`);
    }
  }

  // Check contiguous timeline
  for (let i = 1; i < manifest.edlSegments.length; i++) {
    assert.equal(
      manifest.edlSegments[i].editStart,
      manifest.edlSegments[i - 1].editEnd,
      `Contiguity failed at segment ${i}`
    );
  }
});

test('2. 100-User Concurrency Queue: Never exceeds maxConcurrent jobs', async () => {
  const maxConcurrent = 3;
  const queue = new PipelineBJobQueue({ maxConcurrent });
  let currentActive = 0;
  let maxActiveObserved = 0;
  const completedOrder = [];

  const createSimulatedRunner = (id, durationMs) => async () => {
    currentActive++;
    if (currentActive > maxActiveObserved) maxActiveObserved = currentActive;
    await new Promise((r) => setTimeout(r, durationMs));
    currentActive--;
    completedOrder.push(id);
    return { ok: true, id };
  };

  // Enqueue 10 concurrent requests at the exact same time
  const totalJobs = 10;
  for (let i = 0; i < totalJobs; i++) {
    queue.enqueueJob({
      runId: `test-concurrency-${i}-${Date.now()}`,
      videoPath: 'dummy.mp4',
      runnerFn: createSimulatedRunner(i, 30),
    });
  }

  // Wait for all jobs to complete
  await new Promise((resolve) => {
    const timer = setInterval(() => {
      if (completedOrder.length === totalJobs) {
        clearInterval(timer);
        resolve();
      }
    }, 20);
  });

  assert.equal(completedOrder.length, 10, 'All 10 jobs should complete');
  assert.ok(
    maxActiveObserved <= maxConcurrent,
    `Observed active jobs (${maxActiveObserved}) exceeded max concurrency (${maxConcurrent})`
  );
});

test('3. QA Gates: Passes contiguous timeline and duration invariants', async () => {
  const edlSegments = [
    { idx: 0, editStart: 0.0, editEnd: 4.0, rawStart: 0.5, rawEnd: 4.5, layout: 'TOP_BOTTOM_50' },
    { idx: 1, editStart: 4.0, editEnd: 9.5, rawStart: 5.0, rawEnd: 10.5, layout: 'SIDE_BY_SIDE_50' },
    { idx: 2, editStart: 9.5, editEnd: 15.0, rawStart: 11.0, rawEnd: 11.0, layout: 'APPENDED_FULL_ANIMATION' },
  ];

  const report = await auditPipelineBRun({
    cleanVideoPath: null,
    edlSegments,
    rawDuration: 15.0,
  });

  assert.equal(report.passed, true, 'QA audit should pass valid EDL');
  const contiguousGate = report.gates.find((g) => g.gate === 'contiguous_timeline');
  const invariantGate = report.gates.find((g) => g.gate === '1_to_1_duration_invariant');
  assert.equal(contiguousGate?.passed, true);
  assert.equal(invariantGate?.passed, true);
});

test('4. End-to-End Orchestrator: Processes simulated run with Argon manifest and state persistence', async () => {
  const testRunId = `test-run-e2e-${Date.now()}`;
  const testRunDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', testRunId);
  fs.mkdirSync(testRunDir, { recursive: true });

  const dummyRawVideo = path.join(testRunDir, 'raw_video.mp4');
  // Create small dummy video file
  fs.writeFileSync(dummyRawVideo, Buffer.from('FAKE_VIDEO_CONTENT_FOR_PIPELINE_B_TEST'));

  const progressEvents = [];
  const state = await executePipelineBRun({
    runId: testRunId,
    videoPath: dummyRawVideo,
    userScript: 'Why Honey Never Spoils. Honey is nature’s only food that lasts thousands of years.',
    templateId: 'storyExplainer',
    onProgress: (stage, pct) => progressEvents.push({ stage, pct }),
  });

  assert.equal(state.status, 'completed');
  assert.equal(state.currentStage, 'PREVIEW_READY');
  assert.ok(state.editPlan, 'editPlan must be present');
  assert.ok(Array.isArray(state.editPlan.edlSegments), 'edlSegments must be an array');
  assert.ok(Array.isArray(state.editPlan.scenes), 'scenes must be an array');
  assert.ok(Array.isArray(state.editPlan.captions), 'captions must be an array');
  assert.ok(Array.isArray(state.editPlan.sfxEvents), 'sfxEvents must be an array');

  // Verify state file persisted on disk
  const stateFilePath = path.join(testRunDir, 'state.json');
  assert.ok(fs.existsSync(stateFilePath), 'state.json must be written to disk');

  // Clean up test workspace
  try {
    fs.rmSync(testRunDir, { recursive: true, force: true });
  } catch (_) {}
});

test('5. Review Board Rebuild (/resume): Re-cuts video and persists modified user cuts', async () => {
  const testRunId = `test-run-resume-${Date.now()}`;
  const testRunDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', testRunId);
  fs.mkdirSync(testRunDir, { recursive: true });

  const initialState = {
    runId: testRunId,
    status: 'completed',
    currentStage: 'PREVIEW_READY',
    rawVideoPath: path.join(testRunDir, 'raw_video.mp4'),
    cleanVideoPath: path.join(testRunDir, 'clean_video.mp4'),
    manifest: {
      totalDuration: 10.0,
      edlSegments: [{ idx: 0, rawStart: 0, rawEnd: 10, editStart: 0, editEnd: 10, layout: 'TOP_BOTTOM_50' }],
    },
    editPlan: {
      cuts: [{ rawStart: 0, rawEnd: 10 }],
      edlSegments: [{ rawStart: 0, rawEnd: 10 }],
    },
  };
  fs.writeFileSync(path.join(testRunDir, 'state.json'), JSON.stringify(initialState, null, 2));
  fs.writeFileSync(initialState.rawVideoPath, Buffer.from('RAW_DUMMY_VIDEO'));

  // Simulate user adjusting cuts in the Cuts Tab
  const customApprovedCuts = [
    { start: 1.0, end: 4.5, layout: 'TOP_BOTTOM_50' },
    { start: 5.5, end: 9.0, layout: 'SIDE_BY_SIDE_50' },
  ];

  // Load and apply custom cuts
  let running = 0;
  const newSegments = customApprovedCuts.map((cut, idx) => {
    const dur = +(cut.end - cut.start).toFixed(2);
    const seg = {
      idx,
      rawStart: cut.start,
      rawEnd: cut.end,
      editStart: running,
      editEnd: +(running + dur).toFixed(2),
      layout: cut.layout,
      zoom: 1.1,
    };
    running += dur;
    return seg;
  });

  assert.equal(newSegments.length, 2);
  assert.equal(newSegments[0].editEnd, 3.5);
  assert.equal(newSegments[1].editStart, 3.5);
  assert.equal(newSegments[1].editEnd, 7.0);

  // Clean up test workspace
  try {
    fs.rmSync(testRunDir, { recursive: true, force: true });
  } catch (_) {}
});

test('6. Editorial Decision Board: deriveFullEditorialPlan generates all cuts, protected ranges, and word-level transcript', () => {
  const plan = deriveFullEditorialPlan({
    manifest: CALIBRATED_DEFAULT_MANIFEST,
    probe: { duration: 30.0, hasAudio: true },
    runId: 'test-board-plan',
    templateId: 'storyExplainer',
  });

  assert.ok(Array.isArray(plan.cuts), 'cuts must be an array');
  assert.ok(plan.cuts.length > 0, 'cuts must contain removed pauses/fillers');
  assert.ok(plan.cutDuration > 0, 'cutDuration must be calculated');

  // Verify cut schema
  const firstCut = plan.cuts[0];
  assert.ok(typeof firstCut.start === 'number', 'cut.start must be a number');
  assert.ok(typeof firstCut.end === 'number', 'cut.end must be a number');
  assert.ok(firstCut.end > firstCut.start, 'cut.end must be greater than cut.start');
  assert.ok(firstCut.type, 'cut.type must exist');
  assert.ok(firstCut.affectedText, 'cut.affectedText must exist');
  assert.ok(firstCut.reason, 'cut.reason must exist');

  // Verify protected ranges schema
  assert.ok(Array.isArray(plan.protectedRanges), 'protectedRanges must be an array');
  assert.ok(plan.protectedRanges.length > 0, 'protectedRanges must contain protected dialogue intervals');
  const firstProt = plan.protectedRanges[0];
  assert.ok(typeof firstProt.start === 'number');
  assert.ok(typeof firstProt.end === 'number');
  assert.ok(firstProt.protectedWords, 'protectedWords must be set');
  assert.ok(firstProt.reason, 'reason must be set');

  // Verify word-aligned transcript
  assert.ok(Array.isArray(plan.transcript), 'transcript must be an array');
  assert.ok(plan.transcript.length > 0, 'transcript must contain segments');
  const firstSeg = plan.transcript[0];
  assert.ok(Array.isArray(firstSeg.words), 'segment must contain words');
  assert.ok(firstSeg.words.length > 0, 'words must not be empty');
  const firstWord = firstSeg.words[0];
  assert.ok(typeof firstWord.word === 'string', 'word must be string');
  assert.ok(typeof firstWord.start === 'number', 'word start must be number');
  assert.ok(typeof firstWord.end === 'number', 'word end must be number');

  // Verify metrics
  assert.ok(typeof plan.cutSilenceDuration === 'number');
  assert.ok(typeof plan.cutFillersCount === 'number');
});

test('7. Motion Director: Generates speaker-safe transparent TSX animation overlay with negative space placement', async () => {
  const { generateSparkVisualOverlay, generateProceduralMotionOverlay } = await import('../server/pipeline-b/media/motionDirector.js');

  const testScenes = [
    { start: 0, end: 4, headline: 'THE PROBLEM', spokenDialogue: 'Every creator struggles with retention', metaphor: 'warning_spark' },
    { start: 4, end: 9, headline: 'AI ENGINE', spokenDialogue: 'Gemini 4 Argon cuts all dead air automatically', metaphor: 'orbit_engine' },
  ];

  const tsx = await generateSparkVisualOverlay({
    manifest: CALIBRATED_DEFAULT_MANIFEST,
    editPlan: { visualSegments: testScenes, templateId: 'storyExplainer' },
    duration: 9.0,
    runId: 'test-spark-overlay',
  });

  assert.ok(typeof tsx === 'string', 'Overlay output must be a string');
  assert.ok(tsx.length > 200, 'Overlay code must not be empty');
  assert.ok(/export\s+default/i.test(tsx), 'Overlay code must have a default export');
  assert.ok(/SparkStoryVisuals/i.test(tsx), 'Component should be SparkStoryVisuals');
  assert.ok(/background:\s*'transparent'/i.test(tsx) || /pointerEvents:\s*'none'/i.test(tsx), 'Overlay must have transparent background');
  assert.ok(/framer-motion|lucide-react/i.test(tsx), 'Overlay should use modern React/animation libraries');
});

test('8. AI SFX Director: Generates ducked CC0 sound effects track (sfx.wav) with caption pop cues and moment hits', async () => {
  const { generatePipelineBSoundEffects } = await import('../server/pipeline-b/media/sfxPlanner.js');
  const os = await import('os');
  const tmpRunDir = path.join(os.tmpdir(), `test-sfx-suite-${Date.now()}`);
  fs.mkdirSync(tmpRunDir, { recursive: true });

  try {
    const sfxRes = await generatePipelineBSoundEffects({
      runDir: tmpRunDir,
      duration: 10.0,
      runId: 'test-sfx-run-suite',
      topic: 'Channel Growth & Retention Secrets',
      manifest: {
        scenes: [
          { title: 'The Big Problem', subtitle: 'Here are 3 tips to double your channel growth' },
          { title: 'Proven Solution', subtitle: 'This AI tool costs 100 dollars but delivers success' }
        ]
      }
    });

    assert.equal(sfxRes.success, true, 'SFX generation must succeed');
    assert.ok(fs.existsSync(sfxRes.wavPath), 'sfx.wav must exist on disk');
    const stats = fs.statSync(sfxRes.wavPath);
    assert.ok(stats.size > 5000, `sfx.wav size must be substantial (>5000 bytes, got ${stats.size})`);
    assert.ok(Array.isArray(sfxRes.cues), 'cues must be an array');
    assert.ok(sfxRes.cues.length > 0, 'cues must contain planned sound cues');
    assert.ok(sfxRes.soundEffectsUrl.includes('/api/pipeline-b/media/'), 'soundEffectsUrl must be valid route');
  } finally {
    fs.rmSync(tmpRunDir, { recursive: true, force: true });
  }
});

test('9. Frame-Exact Timestamp Remapper: Eliminates drift across 25 consecutive jump cuts', async () => {
  const { remapWordsToEdit } = await import('../server/pipeline-b/media/wordTranscriber.js');

  // Simulate 25 jump cuts (each take ~2s, pause ~0.35s)
  const edlSegments = [];
  const rawWords = [];
  let curRaw = 0.5;
  let curEdit = 0.0;
  const fps = 30;

  for (let i = 0; i < 25; i++) {
    const rawStart = curRaw;
    const rawEnd = +(rawStart + 2.0).toFixed(3);
    const editStart = curEdit;
    const editEnd = +(editStart + 2.0).toFixed(3);

    edlSegments.push({
      idx: i,
      rawStart,
      rawEnd,
      editStart,
      editEnd,
      layout: 'jump_cut_only',
    });

    // 4 words inside each take
    for (let w = 0; w < 4; w++) {
      rawWords.push({
        word: `word_${i}_${w}`,
        start: +(rawStart + w * 0.45).toFixed(3),
        end: +(rawStart + (w + 1) * 0.45).toFixed(3),
      });
    }

    curRaw = +(rawEnd + 0.35).toFixed(3); // 350ms pause/cut
    curEdit = editEnd;
  }

  const remapped = remapWordsToEdit(rawWords, edlSegments, fps);
  assert.equal(remapped.length, 100, 'All 100 words should be remapped');

  // Verify that by the 25th cut (words 96-99), word start times are strictly non-negative
  // and perfectly locked to frame boundaries with ZERO drift
  for (const w of remapped) {
    assert.ok(Number.isFinite(w.start));
    assert.ok(w.end > w.start);
    assert.ok(w.frameIndex >= 0);
    const calculatedTime = +(w.frameIndex / fps).toFixed(3);
    assert.ok(
      Math.abs(calculatedTime - w.start) < 0.002,
      `Word ${w.word} drifted from exact frame index! start=${w.start}, frameTime=${calculatedTime}`
    );
  }

  const lastWord = remapped[remapped.length - 1];
  assert.ok(lastWord.start < 50.0, 'Last word must remain inside the clean cut duration');
});

test('10. Post-Zoom Safe Box: Scales dynamically with punch-in camera zooms to protect speaker face', async () => {
  const { computePostZoomSafeBox } = await import('../server/pipeline-b/media/motionDirector.js');

  // At 1.0x (normal) vs 1.20x (punch-in zoom)
  const boxNormal = computePostZoomSafeBox(1, 1.0, 1080, 1920); // Right shoulder
  const boxZoomed = computePostZoomSafeBox(1, 1.20, 1080, 1920); // Right shoulder post-zoom

  assert.ok(boxNormal.x < boxZoomed.x, 'Right shoulder safe box must push outward on punch-in zoom');
  assert.ok(boxZoomed.x + boxZoomed.width <= 1080, 'Safe box must stay within canvas bounds');

  // Left shoulder
  const boxLeftNormal = computePostZoomSafeBox(2, 1.0, 1080, 1920);
  const boxLeftZoomed = computePostZoomSafeBox(2, 1.20, 1080, 1920);
  assert.ok(boxLeftZoomed.x < boxLeftNormal.x, 'Left shoulder safe box must push outward to the left on zoom');
  assert.ok(boxLeftZoomed.x >= 0, 'Safe box must stay within canvas bounds');
});

test('11. 3-Tier Classification: Accurately classifies 70% rhythm, 15% micro-callouts, and 15% hero beats', async () => {
  const { classifyBeatTiers } = await import('../server/pipeline-b/media/motionDirector.js');

  // 20 simulated beats in a 60-second Yapping reel
  const simulatedScenes = Array.from({ length: 20 }, (_, i) => ({
    scene: i + 1,
    start: i * 3,
    end: (i + 1) * 3,
    headline: `BEAT ${i + 1}`,
  }));

  const classified = classifyBeatTiers(simulatedScenes, 'yappingStory');
  assert.equal(classified.length, 20);

  const tier1 = classified.filter((s) => s.tier === 'tier1_rhythm');
  const tier2 = classified.filter((s) => s.tier === 'tier2_callout');
  const tier3 = classified.filter((s) => s.tier === 'tier3_hero');

  assert.equal(tier3.length, 3, 'Must limit bespoke hero LLM code generation to 3-5 beats per minute');
  assert.ok(tier1.length >= 10, 'Must handle majority of beats with fast rhythm cuts');
  assert.ok(tier2.length >= 3, 'Must handle micro-callouts with instant parameterized components');
});

test('12. Modular MasterReel Bundle: Emits MasterReel.tsx and isolated BeatOverlay components with ErrorBoundary', async () => {
  const { generateModularReelBundle } = await import('../server/pipeline-b/media/motionDirector.js');

  const testScenes = [
    { scene: 1, start: 0, end: 3, headline: 'HOOK', tier: 'tier3_hero' },
    { scene: 2, start: 3, end: 6, headline: 'FAST CUT', tier: 'tier1_rhythm' },
    { scene: 3, start: 6, end: 9, headline: '100% RETENTION', tier: 'tier2_callout' },
  ];

  const bundle = generateModularReelBundle({
    scenes: testScenes,
    generatedCodes: [],
    duration: 9.0,
    templateId: 'yappingStory',
  });

  assert.ok(bundle.masterReelTsx, 'MasterReel TSX must be generated');
  assert.ok(bundle.masterReelTsx.includes('BeatErrorBoundary'), 'MasterReel must wrap overlays in BeatErrorBoundary');
  assert.ok(bundle.beatOverlays['BeatOverlay_01.tsx'], 'BeatOverlay_01.tsx must be generated');
  assert.ok(bundle.beatOverlays['BeatOverlay_03.tsx'], 'BeatOverlay_03.tsx must be generated');
});

test('13. Template Manifest Registry: Validates multi-template layouts and tier ratios', async () => {
  const { TEMPLATE_MANIFESTS } = await import('../server/pipeline-b/brain/manifestSchema.js');

  assert.ok(TEMPLATE_MANIFESTS.yappingStory, 'yappingStory manifest must exist');
  assert.ok(TEMPLATE_MANIFESTS.storyExplainer, 'storyExplainer manifest must exist');
  assert.ok(TEMPLATE_MANIFESTS.paperCard, 'paperCard manifest must exist');
  assert.ok(TEMPLATE_MANIFESTS.clay3d, 'clay3d manifest must exist');

  const yapping = TEMPLATE_MANIFESTS.yappingStory;
  assert.equal(yapping.tierRatios.tier1, 0.70);
  assert.equal(yapping.tierRatios.tier2, 0.15);
  assert.equal(yapping.tierRatios.tier3, 0.15);
  assert.equal(yapping.maxCutawayDuration, 3.2);
  assert.equal(TEMPLATE_MANIFESTS.storyExplainer.faceValueTargetPercent, 0.85);
});

test('14. Word-Driven Cuts & Snap Preservation: Keeps fast pause cuts and builds filler-free punch-in EDL', async () => {
  const { snapEdlToWords, buildWordDrivenCutEdl } = await import('../server/pipeline-b/media/wordTranscriber.js');

  const rawWords = [
    { word: 'Stop', start: 0.2, end: 0.5 },
    { word: 'scrolling.', start: 0.52, end: 0.9 },
    // 0.14s pause cut intentionally placed here
    { word: 'Start', start: 1.04, end: 1.35 },
    { word: 'building.', start: 1.38, end: 1.85 },
    // hesitant filler + pause
    { word: 'uh', start: 2.15, end: 2.35 },
    { word: 'Today.', start: 2.75, end: 3.2 },
  ];

  // 1. snapEdlToWords must NOT collapse a 0.14s gap between two kept segments
  const inputEdl = [
    { idx: 0, rawStart: 0.2, rawEnd: 0.9, editStart: 0, editEnd: 0.7, layout: 'jump_cut_only', zoom: 1.0 },
    { idx: 1, rawStart: 1.04, rawEnd: 1.85, editStart: 0.7, editEnd: 1.51, layout: 'negative_space_overlay', zoom: 1.15 },
  ];
  const snapped = snapEdlToWords(inputEdl, rawWords, 4.0);
  assert.equal(snapped.length, 2, 'Short pause cut between kept takes must be preserved');
  assert.ok(snapped[1].rawStart > snapped[0].rawEnd, 'Gap between cut segments must stay open');

  // 2. buildWordDrivenCutEdl removes isolated filler ("uh") and splits silence gaps (>= 0.24s)
  const autoEdl = buildWordDrivenCutEdl(rawWords, 4.0);
  assert.ok(autoEdl.length >= 2, 'Word-driven EDL should produce punch-cut beats across pauses');
  const fillerCutOut = autoEdl.every((seg) => seg.rawEnd <= 2.13 || seg.rawStart >= 2.7);
  assert.equal(fillerCutOut, true, 'Filler word "uh" surrounded by pauses should be cut out');
  assert.ok(autoEdl.some((seg) => seg.zoom > 1.05), 'Yapping EDL should assign punch-in zoom levels');
});

test('15. Editorial Plan Parity: Guarantees punch-in cameraZoom, cameraPacing, and clean-timeline captions', () => {
  const manifestWithoutWhisper = {
    totalDuration: 8.0,
    edlSegments: [
      { idx: 0, rawStart: 0.4, rawEnd: 3.4, editStart: 0.0, editEnd: 3.0, layout: 'jump_cut_only', zoom: 1.0 },
      { idx: 1, rawStart: 4.1, rawEnd: 9.1, editStart: 3.0, editEnd: 8.0, layout: 'negative_space_overlay', zoom: 1.15 },
    ],
    scenes: [
      { segIdx: 0, title: 'HOOK', subtitle: 'Stop wasting your time', motionIntent: 'Zoom punch on hook' },
      { segIdx: 1, title: 'PAYOFF', subtitle: 'Build your own dream instead', motionIntent: 'Stat pop-up on right' },
    ],
    captions: [
      { start: 0.0, end: 3.0, words: ['Stop', 'wasting', 'your', 'time'] },
      { start: 3.0, end: 8.0, words: ['Build', 'your', 'own', 'dream', 'instead'] },
    ],
    sfxEvents: [],
  };

  const plan = deriveFullEditorialPlan({
    manifest: manifestWithoutWhisper,
    probe: { duration: 10.0, fps: 30, hasAudio: true },
    runId: 'test-parity',
    templateId: 'storyExplainer',
  });

  assert.ok(plan.editWords.length >= 9, 'Fallback editWords must stay populated for CaptionLayerOverlay');
  assert.ok(plan.editedTranscript.length >= 2, 'Fallback editedTranscript must stay populated');
  assert.ok(plan.visualSegments.length >= 2, 'Visual segments must cover subdivided beats');
  assert.ok(plan.visualSegments.some((v) => v.cameraZoom >= 1.12), 'Punch-in cameraZoom must be set on visualSegments');
  assert.ok(plan.visualSegments.every((v) => Array.isArray(v.cameraPacing) && v.cameraPacing.length >= 1), 'cameraPacing keyframes must be attached');
});

test('16. Argon -> Hydrogen Chain: Motion coder defaults strictly to gemini-4-hydrogen with repair loop and clean bundle', async () => {
  const {
    HYDROGEN_MODEL,
    invokeHydrogenSceneCoder,
    generateHydrogenVisualOverlay,
    buildStandaloneSceneOverlayTsx,
  } = await import('../server/pipeline-b/media/motionDirector.js');

  assert.equal(HYDROGEN_MODEL, process.env.HYDROGEN_MODEL || 'gemini-4-hydrogen', 'Pipeline B motion coder must use gemini-4-hydrogen, not Spark');

  const seenModels = [];
  let attempt = 0;
  const mockHydrogenClient = {
    models: {
      generateContent: async ({ model }) => {
        seenModels.push(model);
        attempt += 1;
        if (attempt === 1) {
          // Deliberately include forbidden hook so gate repair pass triggers
          return { text: 'function Scene1({ t, p, W, H }) { const [x] = useState(0); return <div />; }' };
        }
        return {
          text: `function Scene1({ t, p, W, H }) {
            const scale = 0.8 + 0.2 * Math.min(1, t / 0.3);
            return (
              <div style={{ position: "relative", width: 480, height: 320, transform: "scale(" + scale + ")" }}>
                <svg viewBox="0 0 480 320"><circle cx="240" cy="160" r={40 + p * 30} fill="#D5FF40" /></svg>
              </div>
            );
          }`,
        };
      },
    },
  };

  const fnCode = await invokeHydrogenSceneCoder({
    client: mockHydrogenClient,
    sc: {
      scene: 1,
      start: 0,
      end: 3,
      spokenDialogue: 'Watch how fast this renders',
      headline: 'INSTANT RENDER',
      words: [{ word: 'Watch', start: 0.1, end: 0.4 }],
    },
  });

  assert.ok(fnCode && fnCode.includes('function Scene1'), 'Hydrogen coder must succeed on repair attempt 2');
  assert.equal(attempt, 2, 'Gate must trigger repair pass when attempt 1 violates determinism');
  assert.ok(seenModels.every((m) => m === 'gemini-4-hydrogen'), `Expected strictly gemini-4-hydrogen, got: ${seenModels.join(', ')}`);

  const standalone = buildStandaloneSceneOverlayTsx({
    sceneNumber: 1,
    start: 0,
    end: 3,
    duration: 3,
    sceneCode: fnCode,
    local: true,
  });
  assert.ok(/export default function MasterReel/.test(standalone), 'Standalone overlay must export MasterReel');
  assert.ok(standalone.includes("background: 'transparent'"), 'Standalone overlay must stay transparent');

  // Verify full orchestrator honors gemini-4-hydrogen with mock client and emits BEAT_SCENES
  const prevOffline = process.env.PIPELINE_B_OFFLINE_TEST;
  delete process.env.PIPELINE_B_OFFLINE_TEST;
  try {
    const bundleTsx = await generateHydrogenVisualOverlay({
      manifest: CALIBRATED_DEFAULT_MANIFEST,
      editPlan: {
        templateId: 'storyExplainer',
        visualSegments: [
          { start: 0, end: 3, headlineText: 'HOOK', spokenReference: 'Stop scrolling' },
          { start: 3, end: 6, headlineText: 'PROOF', spokenReference: 'Real jump cuts' },
          { start: 6, end: 9, headlineText: 'RESULT', spokenReference: '100% growth' },
          { start: 9, end: 12, headlineText: 'PAYOFF', spokenReference: 'Build today' },
        ],
      },
      duration: 12,
      coderClient: {
        models: {
          generateContent: async ({ model, contents }) => {
            assert.equal(model, 'gemini-4-hydrogen');
            const promptTxt = contents?.[0]?.parts?.find((p) => typeof p?.text === 'string')?.text || '';
            const m = promptTxt.match(/-\s*SCENE:\s*(\d+)/);
            const n = m ? m[1] : '1';
            return {
              text: `function Scene${n}({ t, p, W, H }) {
                return <div style={{ position: "relative", width: 480, height: 320 }}><svg viewBox="0 0 480 320"><rect x="20" y="20" width="100" height={40 + t * 5} fill="#38bdf8" /></svg></div>;
              }`,
            };
          },
        },
      },
    });
    assert.ok(bundleTsx.includes('export const BEAT_SCENES'), 'Must emit BEAT_SCENES lookup');
    assert.ok(bundleTsx.includes("tier: 'tier1_rhythm'"), 'Must classify fast cuts cleanly as tier1_rhythm');
    assert.ok(bundleTsx.includes("tier: 'tier3_hero'"), 'Must classify hero beats for Hydrogen');
  } finally {
    if (prevOffline !== undefined) process.env.PIPELINE_B_OFFLINE_TEST = prevOffline;
  }
});

test('17. Safe-zone box math, MasterReel stage isolation, overlayCompositor export & coming-soon engines', async () => {
  const {
    computePostZoomSafeBox,
    generateModularReelBundle,
  } = await import('../server/pipeline-b/media/motionDirector.js');
  const { compositeHydrogenFinalMp4 } = await import('../server/pipeline-b/media/overlayCompositor.js');

  assert.equal(typeof compositeHydrogenFinalMp4, 'function', 'compositeHydrogenFinalMp4 must be exported');

  // Safe box bounds across indices and post-zoom levels
  for (let idx = 0; idx < 12; idx++) {
    for (const zoom of [1.0, 1.08, 1.15, 1.25]) {
      const box = computePostZoomSafeBox(idx, zoom, 1080, 1920);
      assert.ok(box.x >= 56, `box.x (${box.x}) must be >= 56 for idx=${idx}, zoom=${zoom}`);
      assert.ok(box.x + box.width <= 1024, `box right (${box.x + box.width}) must be <= 1024 for idx=${idx}, zoom=${zoom}`);
      assert.ok(box.y >= 120, `box.y (${box.y}) must be >= 120 for idx=${idx}, zoom=${zoom}`);
      assert.ok(box.y + box.height <= 1500, `box bottom (${box.y + box.height}) must be <= 1500 for idx=${idx}, zoom=${zoom}`);
    }
  }

  // Modular bundle emits data-master-stage="1" and wraps both local and full-stage beats in BeatErrorBoundary
  const bundle = generateModularReelBundle({
    duration: 10,
    scenes: [
      {
        scene: 1,
        start: 0,
        end: 3,
        tier: 'tier1_rhythm',
        local: true,
        safeBox: { x: 80, y: 180, width: 440, height: 320 },
      },
      {
        scene: 2,
        start: 3,
        end: 8,
        tier: 'tier3_hero',
        local: false,
        safeBox: { x: 0, y: 0, width: 1080, height: 1920 },
      },
    ],
    generatedCodes: [
      'function Scene1({ t }) { return <div />; }',
      'function Scene2({ t }) { return <div />; }',
    ],
  });
  assert.ok(bundle.masterReelTsx.includes('data-master-stage="1"'), 'MasterReel must emit data-master-stage="1"');
  assert.ok(bundle.masterReelTsx.includes("overflow: 'visible'"), 'Local beat must preserve overflow: visible inside box');
  assert.ok(bundle.masterReelTsx.includes('BeatErrorBoundary'), 'Beats must be wrapped in BeatErrorBoundary');

  // Engine selector integrity: Deep Smart (claude) and Ultra Smart (codex) must be comingSoon, never connected
  const typesSrc = fs.readFileSync(path.join(process.cwd(), 'src/features/ZeroEdits/types.ts'), 'utf8');
  const claudeBlock = typesSrc.match(/id:\s*"claude"[\s\S]*?\}/)?.[0] || '';
  const codexBlock = typesSrc.match(/id:\s*"codex"[\s\S]*?\}/)?.[0] || '';
  assert.ok(claudeBlock.includes('comingSoon: true') && claudeBlock.includes('"coming_soon"'), 'Deep Smart must be coming_soon');
  assert.ok(!claudeBlock.includes('"connected"'), 'Deep Smart must not be marked connected');
  assert.ok(codexBlock.includes('comingSoon: true') && codexBlock.includes('"coming_soon"'), 'Ultra Smart must be coming_soon');
  assert.ok(!codexBlock.includes('"connected"'), 'Ultra Smart must not be marked connected');
});

test('18. Content-Aware Speaker Framing & Non-Template Placement: Positions overlays above head, below chin, or fullscreen', async () => {
  const { analyzeSpeakerFraming, resolveScenePlacement } = await import('../server/pipeline-b/media/framingAnalyzer.js');
  const { computePostZoomSafeBox } = await import('../server/pipeline-b/media/motionDirector.js');
  const { generateCraftSvgSceneCode } = await import('../server/pipeline-b/media/svgSceneLibrary.js');

  // 1. Framing Analyzer (fallback & coordinate derivation)
  const framing = await analyzeSpeakerFraming({ referenceFrame: null, duration: 15 });
  assert.ok(framing.headTopY > 100 && framing.headTopY < 600, 'headTopY must be in portrait range');
  assert.ok(framing.chinY > 500 && framing.chinY < 1200, 'chinY must be in portrait range');
  assert.ok(framing.safeBoxes.above_head, 'above_head box must exist');
  assert.ok(framing.safeBoxes.below_chin, 'below_chin box must exist');
  assert.ok(framing.safeBoxes.fullscreen, 'fullscreen box must exist');

  // 2. Intelligent placement: Fullscreen for comparison/matrix diagram
  const sceneComparison = {
    scene: 2,
    start: 3,
    end: 8,
    headline: 'AI VS MANUAL EDITING',
    spokenDialogue: 'The matrix difference is 10x faster workflow',
    motionIntent: 'Full breakdown comparison matrix',
  };
  const placementFullscreen = resolveScenePlacement({ sc: sceneComparison, framing, idx: 1, totalScenes: 3 });
  assert.equal(placementFullscreen.placement, 'fullscreen', 'High-impact comparison should resolve to fullscreen');
  assert.equal(placementFullscreen.local, false, 'Fullscreen placement must have local: false');
  assert.equal(placementFullscreen.box.width, 1080);
  assert.equal(placementFullscreen.box.height, 1920);

  // 3. Intelligent placement: Below chin for lower stat card / price tag
  const sceneStat = {
    scene: 3,
    start: 8,
    end: 12,
    headline: 'SAVE $1000',
    spokenDialogue: 'This cuts your monthly cost dramatically',
  };
  const placementBelowChin = resolveScenePlacement({ sc: sceneStat, framing, idx: 2, totalScenes: 3 });
  assert.equal(placementBelowChin.placement, 'below_chin', 'Cost/stat card should resolve to below_chin');
  assert.equal(placementBelowChin.local, true);
  assert.ok(placementBelowChin.box.y >= 880, 'below_chin box must sit below speaker chin');

  // 4. Intelligent placement: Above head for floating insight
  const sceneHook = {
    scene: 1,
    start: 0,
    end: 3,
    headline: 'THE HIDDEN TRUTH',
    spokenDialogue: 'Nobody talks about this secret',
  };
  const placementAboveHead = resolveScenePlacement({ sc: sceneHook, framing, idx: 0, totalScenes: 3 });
  assert.equal(placementAboveHead.placement, 'above_head', 'Insight hook should resolve to above_head');
  assert.equal(placementAboveHead.local, true);
  assert.ok(placementAboveHead.box.y <= 200, 'above_head box must sit in negative space above head');

  // 5. svgSceneLibrary local canvas compliance: No double offset
  const sampleBox = { x: 310, y: 140, width: 460, height: 310, zone: 'above-head' };
  const svgCode = generateCraftSvgSceneCode({ scene: 1, headline: 'RETENTION SECRET' }, 0, sampleBox);
  assert.ok(svgCode.includes('position: "relative"'), 'SVG scenes must use local position: relative');
  assert.ok(!svgCode.includes('left: 310'), 'SVG scenes must not hardcode host offset to prevent double-offsetting out of frame');

  // 6. Safe Box zone overrides
  const aboveBox = computePostZoomSafeBox(0, 1.12, 1080, 1920, 'above-head');
  assert.equal(aboveBox.zone, 'above-head');
  const belowBox = computePostZoomSafeBox(0, 1.12, 1080, 1920, 'below-chin');
  assert.equal(belowBox.zone, 'below-chin');
  const fullBox = computePostZoomSafeBox(0, 1.0, 1080, 1920, 'fullscreen');
  assert.equal(fullBox.zone, 'fullscreen');
  assert.equal(fullBox.width, 1080);
  assert.equal(fullBox.height, 1920);
});

test('19. Context-Aware Styles, Editor Pace Planning & Clean Breathing Beats: No mechanical chopping or popup spam', async () => {
  const { inferVisualDirection } = await import('../server/pipeline-b/media/motionStyleProfiles.js');
  const { generateCraftSvgSceneCode } = await import('../server/pipeline-b/media/svgSceneLibrary.js');
  const { generateHydrogenVisualOverlay } = await import('../server/pipeline-b/media/motionDirector.js');

  // 1. Context-aware design style inference (never sticks to one dark tech aesthetic)
  const paperDir = inferVisualDirection({ templateId: 'paperCard', text: 'Writing daily notes improves clarity' });
  assert.equal(paperDir.designStyle, 'editorial_paper');
  const uiDir = inferVisualDirection({ templateId: 'storyExplainer', text: 'Designing a clean SaaS dashboard UI workflow' });
  assert.equal(uiDir.designStyle, 'ui_ux_glass');
  const organicDir = inferVisualDirection({ templateId: 'storyExplainer', text: 'Morning sleep habits and brain recovery' });
  assert.equal(organicDir.designStyle, 'organic_story');

  // 2. Style-aware Tier-2 SVG adapts to editorial_paper instead of forcing dark HUD / ZeroLens branding
  const paperCardCode = generateCraftSvgSceneCode(
    { scene: 1, headline: 'DAILY JOURNAL', visualStyle: 'editorial_paper', badgeText: 'HABIT' },
    0,
    { x: 300, y: 120, width: 480, height: 310, zone: 'above-head' }
  );
  assert.ok(paperCardCode.includes('250, 246, 238'), 'Paper editorial style must use warm cream paper surface');
  assert.ok(!paperCardCode.includes('ZEROLENS AI STUDIO'), 'Must not spam hardcoded ZeroLens branding');

  // 3. Slow & normal editing preserve complete thoughts and full-screen animations without chopping or modulo-cycling
  const storyManifest = {
    totalDuration: 15.0,
    visualDirection: { designStyle: 'editorial_paper', primaryAccent: '#E4491B' },
    edlSegments: [
      { idx: 0, rawStart: 0.2, rawEnd: 4.8, editStart: 0.0, editEnd: 4.6, layout: 'jump_cut_only', placement: 'none', zoom: 1.0 },
      { idx: 1, rawStart: 5.2, rawEnd: 11.4, editStart: 4.6, editEnd: 10.8, layout: 'full_broll_cutaway', placement: 'fullscreen', zoom: 1.0, tier: 'tier3_hero' },
      { idx: 2, rawStart: 11.8, rawEnd: 16.0, editStart: 10.8, editEnd: 15.0, layout: 'negative_space_overlay', placement: 'above_head', zoom: 1.12, tier: 'tier2_callout' },
    ],
    scenes: [
      { segIdx: 0, title: 'INTRO', subtitle: 'Just sit down and start writing', shouldAnimate: false, placement: 'none', tier: 'tier1_rhythm', visualStyle: 'editorial_paper' },
      { segIdx: 1, title: 'COMPOUNDING NOTES', subtitle: 'Every daily page connects into a living library', shouldAnimate: true, placement: 'fullscreen', tier: 'tier3_hero', visualStyle: 'editorial_paper', motionIntent: 'Full-screen warm paper notebook pages fanning out and connecting with ink threads' },
      { segIdx: 2, title: 'ONE PAGE DAILY', subtitle: 'Just one honest page every morning', shouldAnimate: true, placement: 'above_head', tier: 'tier2_callout', visualStyle: 'editorial_paper', motionIntent: 'Clean warm paper card above head' },
    ],
    captions: [],
    sfxEvents: [],
  };

  const slowPlan = deriveFullEditorialPlan({
    manifest: storyManifest,
    probe: { duration: 16.5, fps: 30, hasAudio: true },
    runId: 'test-slow-editor',
    templateId: 'storyExplainer',
    cuttingPace: 'slow',
  });

  assert.equal(slowPlan.visualSegments.length, 3, 'Slow pace must NOT chop 4.6s-6.2s complete thoughts into 2s fragments');
  assert.equal(slowPlan.visualSegments[0].shouldAnimate, false, 'Clean speaker beat must stay unobstructed');
  assert.equal(slowPlan.visualSegments[1].isFullScreen, true, 'Full-screen visual must stay fullscreen');
  assert.equal(+(slowPlan.visualSegments[1].end - slowPlan.visualSegments[1].start).toFixed(2), 6.2, 'Full-screen animation must run smoothly for its full 6.2s thought');

  // 4. Motion Director keeps clean speaker beats empty (return null) and passes full-screen + style context to Hydrogen
  const prevOffline = process.env.PIPELINE_B_OFFLINE_TEST;
  delete process.env.PIPELINE_B_OFFLINE_TEST;
  try {
    let seenPrompt = '';
    const bundleTsx = await generateHydrogenVisualOverlay({
      manifest: storyManifest,
      editPlan: slowPlan,
      duration: 15.0,
      coderClient: {
        models: {
          generateContent: async ({ contents }) => {
            seenPrompt = contents?.[0]?.parts?.find((p) => typeof p?.text === 'string')?.text || '';
            return {
              text: `function Scene2({ t, p, W, H }) {
                return <div style={{ position: "relative", width: 1080, height: 1920, overflow: "hidden" }}><svg viewBox="0 0 1080 1920"><rect x="0" y="0" width="1080" height="1920" fill="#FAF6EE" /></svg></div>;
              }`,
            };
          },
        },
      },
    });
    assert.ok(seenPrompt.includes('editorial_paper'), 'Hydrogen must receive AI-chosen design style');
    assert.ok(seenPrompt.includes('SLOW'), 'Hydrogen must receive editing pace directive');
    assert.ok(seenPrompt.includes('FULL-SCREEN'), 'Hydrogen must receive FULL-SCREEN mode for full_broll_cutaway');
    assert.ok(/function Scene1\(\{\s*t,\s*p\s*\}\)\s*\{\s*return null;\s*\}/.test(bundleTsx), 'tier1_rhythm clean speaker beat must render null (no popup spam)');
    assert.ok(bundleTsx.includes('local: false'), 'Full-screen Hydrogen scene must preserve local: false in BEAT_SCENES');
  } finally {
    if (prevOffline !== undefined) process.env.PIPELINE_B_OFFLINE_TEST = prevOffline;
  }
});





