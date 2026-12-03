// server/pipeline-b/media/motionDirector.js — Gemini 4 Hydrogen AI Motion Coder (Argon -> Hydrogen Chain)
// Strict ZeroLens Law: File must remain <= 600 lines.
import fs from 'fs';
import path from 'path';
import { callUnifiedDirectorLLM, selectSmartGeminiModels, normalizeBrainKey } from '../../routes/edits/shared/llm.js';
import {
  PIPELINE_B_CODER_FUNCTION_DECLARATIONS,
  createPipelineBCoderToolHandlers,
} from '../../routes/edits/spark/neonTools.js';
import { generateCraftSvgSceneCode, deriveMicroCalloutData } from './svgSceneLibrary.js';
import {
  validateSceneCode,
  compileCheckSceneTsx,
  smokeTestSceneMath,
  checkBoundingBoxCompliance,
  runMultiFrameCollisionGate,
} from './motionCodeGate.js';
import { computeHeroHash, getCachedHeroScene, saveCachedHeroScene } from './heroCache.js';
import {
  analyzeSpeakerFraming,
  analyzeFaceTrackUnionForWindow,
  CAPTION_STUDIO_NO_GO_BAND,
  resolveScenePlacement,
  extractSpeakerReferenceFrame,
  extractThreeBeatSampleFrames,
} from './framingAnalyzer.js';
import { extractGeminiUsage } from '../../lib/vertexTokenPricing.js';
import { inferVisualDirection, getPaceProfile, buildHydrogenScenePrompts } from './motionStyleProfiles.js';
import { generateImageStoryOverlayScenes } from './imageStoryOverlayGenerator.js';

export const CODER_MODEL = process.env.CODER_MODEL || 'gemini-4-neon';
export const HYDROGEN_MODEL = process.env.HYDROGEN_MODEL || 'gemini-4-hydrogen';
export { extractSpeakerReferenceFrame, extractThreeBeatSampleFrames, deriveMicroCalloutData };

/**
 * Computes a collision-free safe box in speaker negative space AFTER camera punch-in
 * zoom (1.0x to 1.20x) is applied, preventing overlays from overlapping the speaker's face.
 * Supports content-aware zones: above-head, below-chin, fullscreen, and shoulder offsets.
 */
export function computePostZoomSafeBox(idx = 0, zoom = 1.0, width = 1080, height = 1920, zone = null) {
  const z = Math.max(1.0, Math.min(1.25, Number(zoom) || 1.0));
  const marginX = 56;
  const clampX = (x, w) => Math.max(marginX, Math.min(width - w - marginX, Math.round(x)));
  // Reserve fixed bottom band y >= CAPTION_STUDIO_NO_GO_BAND.y (1460) for Caption Studio
  const clampY = (y, h) => Math.max(100, Math.min(Math.min(height, CAPTION_STUDIO_NO_GO_BAND.y) - h - 20, Math.round(y)));

  if (zone === 'above-head' || zone === 'above_head') {
    return { x: clampX((width - 480) / 2, 480), y: clampY(z > 1.12 ? 110 : 140, 310), width: 480, height: 310, zone: 'above-head' };
  }
  if (zone === 'below-chin' || zone === 'below_chin') {
    return { x: clampX((width - 620) / 2, 620), y: clampY(920, 330), width: 620, height: 330, zone: 'below-chin' };
  }
  if (zone === 'fullscreen') {
    return { x: 0, y: 0, width, height, zone: 'fullscreen' };
  }

  const posKind = idx % 5;
  if (posKind === 0) return { x: clampX((width - 460) / 2, 460), y: clampY(z > 1.12 ? 120 : 140, 310), width: 460, height: 310, zone: 'top-center' };
  if (posKind === 1) return { x: clampX(520 + 48 * z, 440), y: clampY(320, 320), width: 440, height: 320, zone: 'shoulder-right' };
  if (posKind === 2) return { x: clampX(580 - 60 * z - 440, 440), y: clampY(320, 320), width: 440, height: 320, zone: 'shoulder-left' };
  if (posKind === 3) return { x: clampX(width - 440 - marginX, 440), y: clampY(160, 310), width: 440, height: 310, zone: 'top-right' };
  return { x: clampX((width - 460) / 2, 460), y: clampY(420 + 120 * z, 310), width: 460, height: 310, zone: 'upper-center' };
}

/**
 * Classifies reel beats into 3 tiers for the Yapping architecture:
 * - Tier 1: Fast Rhythm Cuts (70%) — No LLM call, deterministic punch cuts & captions
 * - Tier 2: Micro-Callouts (15%) — Parameterized UI components populated directly from JSON
 * - Tier 3: Bespoke Hero Beats (15%, 3-5 per reel) — Dispatched to Motion Coder LLM
 */
export function classifyBeatTiers(scenes = [], templateId = 'yappingStory', cuttingPace = 'normal') {
  const paceProfile = getPaceProfile(cuttingPace);
  const total = scenes.length;
  if (total <= 3) {
    return scenes.map((s, i) => {
      if (s.shouldAnimate === false || s.placement === 'none') return { ...s, tier: 'tier1_rhythm' };
      if (s.tier) return s;
      return {
        ...s,
        tier: i === 0 ? 'tier3_hero' : (i === 1 ? 'tier2_callout' : 'tier1_rhythm'),
      };
    });
  }

  // Anchor Hero Beats at high-retention narrative moments when AI did not explicitly assign tiers
  const heroSet = new Set([0, Math.floor(total * 0.45), Math.max(1, total - 2)]);
  let heroCount = 0;

  return scenes.map((s, i) => {
    if (s.shouldAnimate === false || s.placement === 'none') {
      return { ...s, tier: 'tier1_rhythm' };
    }
    if (s.tier) {
      if (s.tier === 'tier3_hero') {
        if (heroCount >= paceProfile.maxHeroes && s.placement !== 'fullscreen') {
          return { ...s, tier: 'tier2_callout' };
        }
        heroCount += 1;
      }
      return s;
    }
    if (heroSet.has(i)) return { ...s, tier: 'tier3_hero' };
    if (i % 3 === 1) return { ...s, tier: 'tier2_callout' };
    return { ...s, tier: 'tier1_rhythm' };
  });
}

/**
 * Generates instant, high-craft SVG JSX for Micro-Callouts and rhythm beats.
 * Powered by svgSceneLibrary.js (cutting scissors, code editor, growth charts, timers).
 */
export function generateTier2ComponentCode(sc, idx = 0, safeBox = null) {
  const box = safeBox || computePostZoomSafeBox(idx, sc.zoom || 1.12);
  return generateCraftSvgSceneCode(sc, idx, box);
}

/**
 * Generates dynamic, content-aware React animation code for a single scene (Fallback synthesizer).
 */
export function generateDynamicSceneCode(sc, idx = 0) {
  return generateTier2ComponentCode(sc, idx);
}

/**
 * Gemini 4 Hydrogen AI Motion Coder (Stage 2 of Argon -> Hydrogen chain):
 * Translates Gemini 4 Argon's editorial beat plan into bespoke deterministic
 * 60fps React/SVG TSX animation code for ONE Hero Beat (or recreated beat).
 */
export async function invokeHydrogenSceneCoder({
  client = null,
  modelName = CODER_MODEL,
  engine = '',
  sc,
  referenceFrame = null,
  safeBox = null,
  faceUnionBox = null,
  onLog = () => {},
}) {
  const normalizedEngine = normalizeBrainKey(engine);
  const explicitCustomModel = modelName && modelName !== CODER_MODEL ? modelName : null;
  const resolvedModelName =
    explicitCustomModel ||
    selectSmartGeminiModels({ role: 'coder', engine: normalizedEngine || 'gemini' })[0] ||
    CODER_MODEL;
  const dur = Math.max(0.3, (sc.end || 0) - (sc.start || 0));
  const box = safeBox || computePostZoomSafeBox((sc.scene || 1) - 1, sc.zoom || 1.15);
  const isFullScreen = sc.local === false || box.zone === 'fullscreen';
  const { sceneSystemPrompt, scenePrompt } = buildHydrogenScenePrompts({
    sc,
    box,
    dur,
    isFullScreen,
    modelName: resolvedModelName,
  });

  const cleanReturnedCode = (rawText = '') =>
    String(rawText || '')
      .replace(/^\s*```(?:tsx|ts|jsx|js|javascript|typescript)?\s*/i, '')
      .replace(/\s*```\s*$/i, '')
      .replace(/^\s*import[^\n]*\n/gm, '')
      .replace(/\bexport\s+default\s+function\s+/g, 'function ')
      .replace(/\bexport\s+function\s+/g, 'function ')
      .replace(/^\s*export\s+default\s+Scene\w+\s*;?\s*$/gm, '')
      .trim();

  const attempt = async (tryNo, feedbackError = '') => {
    const promptText = feedbackError
      ? `${scenePrompt}\n\nPREVIOUS ATTEMPT FAILED VALIDATION WITH ERROR:\n"${feedbackError}"\nFix ONLY the reported error while preserving full visual richness and deterministic timing. Return ONLY the corrected function Scene${sc.scene}.`
      : scenePrompt;

    if (client && typeof client?.models?.generateContent === 'function') {
      let timer = null;
      try {
        const timeoutPromise = new Promise((_, rej) => {
          timer = setTimeout(() => rej(new Error('Coder scene timeout 150s')), 150000);
        });
        const res = await Promise.race([
          client.models.generateContent({
            model: resolvedModelName,
            contents: [
              {
                role: 'user',
                parts: [
                  ...(referenceFrame ? [{ inlineData: { mimeType: 'image/jpeg', data: referenceFrame.toString('base64') } }] : []),
                  { text: `${sceneSystemPrompt}\n\n${promptText}` },
                ],
              },
            ],
            config: {
              temperature: tryNo === 1 ? 0.65 : 0.25,
              thinkingConfig: { thinkingLevel: tryNo === 1 ? 'MEDIUM' : 'HIGH' },
            },
          }),
          timeoutPromise,
        ]);
        const usage = extractGeminiUsage(res, promptText.length + sceneSystemPrompt.length, (res?.text || '').length);
        onLog('HYDROGEN_TOKEN_USAGE', { scene: sc.scene, model: resolvedModelName, ...usage });
        return cleanReturnedCode(res.text || '');
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    const sceneToolHandlers = createPipelineBCoderToolHandlers({
      sceneNumber: sc.scene,
      duration: dur,
      safeBox: box,
    });
    const res = await callUnifiedDirectorLLM({
      role: 'coder',
      engine: normalizedEngine || 'gemini',
      modelOverride: explicitCustomModel,
      allowEngineOverride: true,
      preferGemini: true,
      hydrogenOnly: false,
      systemInstruction: sceneSystemPrompt,
      userPrompt: promptText,
      inlineMedia: referenceFrame
        ? [{ mimeType: 'image/jpeg', data: referenceFrame.toString('base64') }]
        : [],
      reasoningEffort: tryNo === 1 ? 'medium' : 'high',
      maxOutputTokens: 16384,
      temperature: tryNo === 1 ? 0.65 : 0.25,
      enableContextCache: true,
      functionDeclarations: PIPELINE_B_CODER_FUNCTION_DECLARATIONS,
      toolHandlers: sceneToolHandlers,
      maxToolRounds: 2,
      timeoutMs: 150000,
    });
    const usage = extractGeminiUsage(res, promptText.length + sceneSystemPrompt.length, (res?.text || '').length);
    onLog('HYDROGEN_TOKEN_USAGE', { scene: sc.scene, model: res?.modelUsed || resolvedModelName, ...usage });
    return cleanReturnedCode(res?.text || '');
  };

  let lastValidationErr = '';
  for (let tryNo = 1; tryNo <= 2; tryNo++) {
    try {
      const src = await attempt(tryNo, tryNo > 1 ? lastValidationErr : '');
      const codeCheck = validateSceneCode(src, sc.scene);
      if (!codeCheck.valid) {
        lastValidationErr = codeCheck.error;
        onLog('HERO_GATE_SYNTAX_FAILED', { scene: sc.scene, attempt: tryNo, error: codeCheck.error, model: modelName });
        continue;
      }

      const compileCheck = await compileCheckSceneTsx(src);
      if (!compileCheck.valid) {
        lastValidationErr = compileCheck.error;
        onLog('HERO_GATE_SYNTAX_FAILED', { scene: sc.scene, attempt: tryNo, error: compileCheck.error, model: modelName });
        continue;
      }

      const mathCheck = smokeTestSceneMath(src, dur);
      if (!mathCheck.valid) {
        lastValidationErr = mathCheck.error;
        onLog('HERO_GATE_MATH_FAILED', { scene: sc.scene, attempt: tryNo, error: mathCheck.error, model: modelName });
        continue;
      }

      const boundCheck = checkBoundingBoxCompliance(src, box);
      if (!boundCheck.valid) {
        lastValidationErr = boundCheck.error;
        onLog('HERO_GATE_BOUNDS_FAILED', { scene: sc.scene, attempt: tryNo, error: boundCheck.error, model: modelName });
        continue;
      }

      const collisionCheck = await runMultiFrameCollisionGate({
        code: src,
        sceneNumber: sc.scene,
        duration: dur,
        safeBox: box,
        faceUnionBox,
        captionNoGoY: CAPTION_STUDIO_NO_GO_BAND.y,
        local: !isFullScreen,
      });
      if (!collisionCheck.valid) {
        lastValidationErr = collisionCheck.error;
        onLog('HERO_GATE_BOUNDS_FAILED', { scene: sc.scene, attempt: tryNo, error: collisionCheck.error, model: modelName });
        continue;
      }

      onLog('HYDROGEN_HERO_SUCCESS', { scene: sc.scene, attempt: tryNo, model: modelName });
      return src;
    } catch (err) {
      lastValidationErr = err.message;
      onLog('HYDROGEN_HERO_ATTEMPT_ERROR', { scene: sc.scene, attempt: tryNo, error: err.message, model: modelName });
    }
  }
  onLog('HYDROGEN_HERO_FAILED', {
    scene: sc.scene,
    headline: sc.headline,
    error: lastValidationErr || 'Hydrogen returned empty or invalid scene code',
    model: modelName,
  });
  return null;
}

// Backward-compatible aliases for Pipeline B callers
export const invokeMiniArgonSceneCoder = invokeHydrogenSceneCoder;
export function generateModularReelBundle({
  scenes = [],
  generatedCodes = [],
  duration = 10,
  templateId = 'yappingStory',
}) {
  const safeScenes = scenes.length > 0 ? scenes : [{ scene: 1, start: 0, end: duration, headline: 'KEY INSIGHT' }];
  const beatOverlays = {};

  safeScenes.forEach((sc, i) => {
    const code = generatedCodes[i] || generateTier2ComponentCode(sc, i);
    beatOverlays[`BeatOverlay_${String(sc.scene).padStart(2, '0')}.tsx`] = [
      "import React from 'react';",
      '',
      code,
      '',
      `export default Scene${sc.scene};`,
    ].join('\n');
  });

  const resolvedCodes = safeScenes.map((sc, i) => generatedCodes[i] || generateTier2ComponentCode(sc, i));
  const body = resolvedCodes.join('\n\n');
  const table = safeScenes.map((sc, i) => {
    const b = sc.safeBox || computePostZoomSafeBox((sc.scene || 1) - 1, sc.zoom || 1.12);
    const code = resolvedCodes[i] || '';
    const isNoop = /\breturn\s+null\s*;/.test(code) && !/<svg|<div/.test(code);
    const effectiveTier = isNoop ? 'tier1_rhythm' : (sc.tier || 'tier1_rhythm');
    const eventId = sc.eventId || `ov-${sc.scene || i + 1}`;
    return `  { eventId: '${eventId}', start: ${sc.start}, end: ${sc.end}, tier: '${effectiveTier}', local: ${sc.local ? 'true' : 'false'}, box: { x: ${b.x}, y: ${b.y}, w: ${b.width}, h: ${b.height} }, C: Scene${sc.scene} }`;
  }).join(',\n');

  const masterReelTsx = [
    "import React from 'react';",
    "import { motion } from 'framer-motion';",
    '',
    '// Standalone ErrorBoundary to prevent any single beat syntax/render issue from breaking the video',
    'class BeatErrorBoundary extends React.Component {',
    '  constructor(props) { super(props); this.state = { hasError: false }; }',
    '  static getDerivedStateFromError() { return { hasError: true }; }',
    '  componentDidCatch(err) { console.warn("[BEAT-OVERLAY-ERROR]", err); }',
    '  render() { return this.state.hasError ? null : this.props.children; }',
    '}',
    '',
    body,
    '',
    'export const BEAT_SCENES = [',
    table,
    '];',
    '',
    '// 1080x1920 Master Stage for ZeroLens Spark Preview Runner',
    'export default function MasterReel({ currentTime = 0, edl = [] }) {',
    '  const s = BEAT_SCENES.find((x) => currentTime >= x.start && currentTime < x.end) || null;',
    '  if (!s) {',
    "    return <div data-master-stage=\"1\" style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, background: 'transparent', pointerEvents: 'none' }} />;",
    '  }',
    '  const t = currentTime - s.start;',
    '  const dur = Math.max(0.2, s.end - s.start);',
    '  const pVal = Math.max(0, Math.min(1, t / dur));',
    '  const beatOpacity = dur >= 1.1',
    '    ? Math.min(1, (t + 0.04) / 0.16) * (t > dur - 0.18 ? Math.max(0, (dur - t) / 0.18) : 1)',
    '    : 1;',
    '  const C = s.C;',
    '  return (',
    "    <div data-master-stage=\"1\" style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, background: 'transparent', pointerEvents: 'none', overflow: 'hidden', opacity: beatOpacity }}>",
    '        {s.local ? (',
    "          <div style={{ position: 'absolute', left: s.box.x, top: s.box.y, width: s.box.w, height: s.box.h, overflow: 'visible' }}>",
    '            <BeatErrorBoundary><C t={t} p={pVal} W={s.box.w} H={s.box.h} /></BeatErrorBoundary>',
    '          </div>',
    '        ) : (',
    "          <div style={{ position: 'relative', width: 1080, height: 1920, overflow: 'hidden' }}>",
    '            <BeatErrorBoundary><C t={t} p={pVal} W={1080} H={1920} /></BeatErrorBoundary>',
    '          </div>',
    '        )}',
    '    </div>',
    '  );',
    '}',
    '',
    '// Backward-compatible alias for legacy preview pipelines',
    'export const SparkStoryVisuals = MasterReel;',
  ].join('\n');

  return {
    masterReelTsx,
    beatOverlays,
    monolithicTsx: masterReelTsx,
  };
}

/**
 * Fallback synthesizer that produces a complete SparkStoryVisuals component.
 */
export function generateProceduralMotionOverlay({ scenes = [], duration = 10, templateId = 'yappingStory' }) {
  const bundle = generateModularReelBundle({ scenes, duration, templateId });
  return bundle.monolithicTsx;
}

/**
 * Wraps a single Hydrogen-generated (or Tier-2) beat function in a standalone
 * transparent 1080x1920 MasterReel overlay for /api/recreate-scene.
 */
export function buildStandaloneSceneOverlayTsx({
  sceneNumber = 1,
  start = 0,
  end = 3,
  duration = 3,
  box = { x: 300, y: 120, width: 480, height: 320 },
  sceneCode = '',
  local = true,
}) {
  const dur = Math.max(0.3, Number(duration) || Number(end - start) || 3);
  return generateModularReelBundle({
    scenes: [{ scene: sceneNumber, start: 0, end: dur, tier: 'tier3_hero', local, safeBox: box }],
    generatedCodes: [sceneCode],
    duration: dur,
  }).masterReelTsx;
}

/**
 * Main Motion Director Orchestrator (Argon -> Hydrogen Chain):
 * Executes 3-tier beat classification, post-zoom safe box calculation,
 * and concurrent Gemini 4 Hydrogen LLM generation ONLY for Tier 3 Hero Beats (15%).
 */
export async function generateHydrogenVisualOverlay({
  manifest,
  editPlan,
  cleanVideoPath,
  duration = 10,
  runId = '',
  modelName = CODER_MODEL,
  engine = '',
  coderClient = null,
  onLog = () => {},
}) {
  const normalizedEngine = normalizeBrainKey(engine);
  const resolvedCoderModel =
    modelName && modelName !== CODER_MODEL
      ? modelName
      : selectSmartGeminiModels({ role: 'coder', engine: normalizedEngine || 'gemini' })[0] || CODER_MODEL;
  onLog('HYDROGEN_MOTION_OVERLAY_STARTED', { runId, cleanVideoPath, duration, model: resolvedCoderModel, engine: normalizedEngine || 'default' });

  const rawScenes = editPlan?.visualSegments || manifest?.scenes || [];
  const transcriptSegs = editPlan?.transcript || [];
  const manifestScenes = manifest?.scenes || [];
  const cuttingPace = editPlan?.cuttingPace || 'normal';
  const paceProfile = getPaceProfile(cuttingPace);
  const storyContext = rawScenes
    .map((s) => s.spokenReference || s.subtitle || '')
    .filter(Boolean)
    .join(' ')
    .trim();
  const activeTemplateId = editPlan?.templateId || 'storyExplainer';
  const visualDirection = inferVisualDirection({
    templateId: activeTemplateId,
    text: storyContext,
    existing: editPlan?.visualDirection || manifest?.visualDirection || null,
  });

  // 1. Reference Speaker Frame for Negative-Space & Framing Awareness
  let referenceFrame = null;
  try {
    const sampleTimestamp = Math.min(1.2, Math.max(0.2, duration * 0.15));
    referenceFrame = await extractSpeakerReferenceFrame(cleanVideoPath, sampleTimestamp);
    if (referenceFrame) onLog('SPEAKER_FRAME_SAMPLED', { bytes: referenceFrame.length, sampleTimestamp });
  } catch (sampleErr) {
    onLog('SPEAKER_FRAME_SAMPLE_WARNING', { error: sampleErr.message });
  }

  // 2. Multimodal AI Framing Analysis (Face, Chin, Head Top, Free Space)
  const framing = await analyzeSpeakerFraming({ referenceFrame, duration, onLog });

  // 3. Build Scene Plan & Compute Content-Aware Placements per Beat (No Static Modulo Default!)
  let scenes = rawScenes.map((scene, idx) => {
    const s0 = Number(scene.start !== undefined ? scene.start : (scene.editStart || 0));
    const s1 = Number(scene.end !== undefined ? scene.end : (scene.editEnd || duration));
    const beatDur = Math.max(0.2, s1 - s0);
    const spoken = scene.spokenReference || scene.subtitle ||
      transcriptSegs.filter((t) => t.end > s0 && t.start < s1).map((t) => t.text).join(' ').trim();
    const ms = manifestScenes.find((m) => m.segIdx === idx) || manifestScenes[idx] || {};
    const zoom = Number(scene.zoom || ms.zoom || 1.12);
    const resolvedStyle =
      activeTemplateId === 'motion3d'
        ? 'motion_3d'
        : activeTemplateId === 'imageStory'
        ? 'image_story'
        : (scene.visualStyle || ms.visualStyle || visualDirection.designStyle);
    const isTinyBridge = beatDur < paceProfile.minAnimatedBeatSec && scene.tier !== 'tier3_hero' && !scene.isFullScreen;

    const baseScene = {
      scene: idx + 1,
      start: s0,
      end: s1,
      zoom,
      templateId: activeTemplateId,
      headline: scene.headlineText || scene.title || ms.title || `BEAT ${idx + 1}`,
      spokenDialogue: spoken,
      words: Array.isArray(scene.words) && scene.words.length
        ? scene.words
        : (editPlan?.editWords || []).filter((w) => w.start >= s0 - 0.05 && w.start < s1),
      supportingText: ms.subtitle || '',
      accentColor: scene.accentColor || ms.accentColor || visualDirection.primaryAccent || '',
      motionIntent: scene.motionIntent || ms.motionIntent || `Dramatize spoken concept: "${spoken || scene.title || ''}"`,
      tier: isTinyBridge ? 'tier1_rhythm' : (scene.tier || ms.tier || null),
      microCallout: scene.microCallout || ms.microCallout || null,
      layout: scene.layout || ms.layout || null,
      layoutType: scene.layoutType || null,
      placement: isTinyBridge ? 'none' : (scene.placement || ms.placement || null),
      shouldAnimate: isTinyBridge
        ? false
        : typeof scene.shouldAnimate === 'boolean'
          ? scene.shouldAnimate
          : (typeof ms.shouldAnimate === 'boolean' ? ms.shouldAnimate : undefined),
      visualStyle: resolvedStyle,
      beatRole: scene.beatRole || ms.beatRole || null,
      cuttingPace,
      storyContext,
      isFullScreen: Boolean(scene.isFullScreen || ms.isFullScreen),
    };

    const placement = resolveScenePlacement({ sc: baseScene, framing, idx, totalScenes: rawScenes.length });
    return {
      ...baseScene,
      safeBox: placement.box,
      local: placement.local,
      placement: placement.placement,
      shouldAnimate: placement.animate === false ? false : baseScene.shouldAnimate,
    };
  });

  // 4. Classify Beats into 3 Tiers (Respecting AI editorial breathing room & pace)
  scenes = classifyBeatTiers(scenes, activeTemplateId || 'yappingStory', cuttingPace);

  // Image Story template: same talking-head cuts, framing, safe boxes & Tier-1 clean speaker beats,
  // but animated beats render Nano Banana 2 Lite illustrated images & floating cutouts instead of code animations.
  if (activeTemplateId === 'imageStory') {
    const imageStoryCodes = await generateImageStoryOverlayScenes({
      scenes,
      runId,
      storyContext,
      paceProfile,
      onLog,
    });
    const imgBundle = generateModularReelBundle({
      scenes,
      generatedCodes: imageStoryCodes,
      duration,
      templateId: activeTemplateId,
    });
    if (runId) {
      const runDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', runId);
      if (fs.existsSync(runDir)) {
        const overlaysDir = path.join(runDir, 'overlays');
        if (!fs.existsSync(overlaysDir)) fs.mkdirSync(overlaysDir, { recursive: true });
        for (const [filename, content] of Object.entries(imgBundle.beatOverlays)) {
          try { fs.writeFileSync(path.join(overlaysDir, filename), content, 'utf8'); } catch {}
        }
        try { fs.writeFileSync(path.join(runDir, 'MasterReel.tsx'), imgBundle.masterReelTsx, 'utf8'); } catch {}
      }
    }
    return imgBundle.monolithicTsx;
  }

  // Promote key animated Tier-2 callouts to bespoke AI coder when hero budget allows so speaker-side visuals feel custom-crafted
  let extraPromoted = 0;
  const maxPromotions = activeTemplateId === 'motion3d' ? 3 : 2;
  scenes = scenes.map((s) => {
    if (
      s.tier === 'tier2_callout' &&
      s.placement !== 'none' &&
      s.shouldAnimate !== false &&
      extraPromoted < maxPromotions
    ) {
      extraPromoted += 1;
      return {
        ...s,
        tier: 'tier3_hero',
        ...(activeTemplateId === 'motion3d' ? { visualStyle: 'motion_3d', templateId: 'motion3d' } : {}),
      };
    }
    return s;
  });

  const heroScenes = scenes.filter((s) => s.tier === 'tier3_hero' && s.placement !== 'none' && s.shouldAnimate !== false);
  onLog('BEAT_TIERS_CLASSIFIED', {
    total: scenes.length,
    tier1_rhythm: scenes.filter((s) => s.tier === 'tier1_rhythm').length,
    tier2_callout: scenes.filter((s) => s.tier === 'tier2_callout').length,
    tier3_hero: heroScenes.length,
    designStyle: visualDirection.designStyle,
    cuttingPace,
    model: modelName,
  });

  // 5. Code Generation: Tier 2 (Floating Vector Pill), Tier 3 (Gemini 4 Hydrogen LLM), Tier 1 (Clean speaker face)
  const generatedCodes = new Array(scenes.length).fill(null);

  scenes.forEach((sc, i) => {
    if (sc.tier === 'tier1_rhythm' || sc.shouldAnimate === false || sc.placement === 'none') {
      generatedCodes[i] = `function Scene${sc.scene}({ t, p }) { return null; }`;
    } else if (sc.tier === 'tier2_callout') {
      generatedCodes[i] = generateTier2ComponentCode({ ...sc, allowTextOnlyFallback: false }, i, sc.safeBox);
    }
  });

  async function mapConcurrent(items, limit, fn) {
    const results = [];
    const executing = [];
    for (const item of items) {
      const p = Promise.resolve().then(() => fn(item));
      results.push(p);
      if (limit <= items.length) {
        const e = p.then(() => executing.splice(executing.indexOf(e), 1));
        executing.push(e);
        if (executing.length >= limit) await Promise.race(executing);
      }
    }
    return Promise.all(results);
  }

  if (heroScenes.length > 0 && process.env.PIPELINE_B_OFFLINE_TEST !== '1') {
    try {
      onLog('HYDROGEN_DISPATCHED_HERO_BEATS', { heroCount: heroScenes.length, model: modelName });
      await mapConcurrent(heroScenes, 4, async (sc) => {
        const idx = sc.scene - 1;
        const dur = Math.max(0.3, (sc.end || 0) - (sc.start || 0));
        const hash = computeHeroHash({
          words: sc.words || [],
          motionIntent: sc.motionIntent || '',
          safeBox: sc.safeBox || {},
          duration: dur,
          visualStyle: sc.visualStyle || visualDirection.designStyle,
          cuttingPace,
          isFullScreen: sc.placement === 'fullscreen' || sc.local === false,
        });

        const cached = coderClient ? null : getCachedHeroScene(hash);
        if (cached) {
          onLog('HERO_CACHE_HIT', { scene: sc.scene, hash });
          sc.local = sc.local !== false;
          generatedCodes[idx] = cached;
          return;
        }

        const faceUnionBox = sc.local !== false
          ? await analyzeFaceTrackUnionForWindow({
              cleanVideoPath,
              start: sc.start,
              end: sc.end,
              baseFraming: framing,
              onLog,
            })
          : null;

        const heroCode = await invokeHydrogenSceneCoder({
          client: coderClient,
          modelName: resolvedCoderModel,
          engine,
          sc,
          referenceFrame,
          safeBox: sc.safeBox,
          faceUnionBox,
          onLog,
        });

        if (heroCode) {
          sc.local = sc.local !== false;
          if (!coderClient) saveCachedHeroScene(hash, heroCode);
          generatedCodes[idx] = heroCode;
        } else {
          // Honest failure: do NOT substitute canned animation for a failed Tier-3 hero overlay.
          // Skip the overlay cleanly and record it in the job audit.
          sc.skipped = true;
          sc.heroFailed = true;
          sc.shouldAnimate = false;
          onLog('HERO_BEAT_SKIPPED', { scene: sc.scene, eventId: sc.eventId || `ov-${sc.scene}`, headline: sc.headline });
          generatedCodes[idx] = `function Scene${sc.scene}({ t, p }) { return null; }`;
        }
      });
    } catch (aiErr) {
      onLog('HYDROGEN_HERO_ERROR', { error: aiErr.message, model: modelName });
    }
  }

  // Keep any skipped/empty scene slots cleanly silent (never inject surprise canned cards)
  scenes.forEach((sc, i) => {
    if (!generatedCodes[i]) {
      generatedCodes[i] = sc.tier === 'tier2_callout'
        ? generateTier2ComponentCode({ ...sc, allowTextOnlyFallback: false }, i, sc.safeBox)
        : `function Scene${sc.scene}({ t, p }) { return null; }`;
    }
  });

  // 5. Generate Modular Bundle (<MasterReel /> + Beat Overlays)
  const bundle = generateModularReelBundle({
    scenes,
    generatedCodes,
    duration,
    templateId: editPlan?.templateId || 'yappingStory',
  });

  if (runId) {
    const runDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', runId);
    if (fs.existsSync(runDir)) {
      const overlaysDir = path.join(runDir, 'overlays');
      if (!fs.existsSync(overlaysDir)) fs.mkdirSync(overlaysDir, { recursive: true });
      for (const [filename, content] of Object.entries(bundle.beatOverlays)) {
        try { fs.writeFileSync(path.join(overlaysDir, filename), content, 'utf8'); } catch {}
      }
      try { fs.writeFileSync(path.join(runDir, 'MasterReel.tsx'), bundle.masterReelTsx, 'utf8'); } catch {}
    }
  }

  return bundle.monolithicTsx;
}

// Backward-compatible alias for Pipeline B callers
export const generateSparkVisualOverlay = generateHydrogenVisualOverlay;

