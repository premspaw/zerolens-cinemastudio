// server/pipeline-b/media/motionDirector.js — Gemini 4 Hydrogen AI Motion Coder (Argon -> Hydrogen Chain)
// Strict ZeroLens Law: File must remain <= 600 lines.
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { callUnifiedDirectorLLM } from '../../routes/edits/shared/llm.js';
import { generateCraftSvgSceneCode, detectVisualMetaphor } from './svgSceneLibrary.js';
import { validateSceneCode, smokeTestSceneMath, checkBoundingBoxCompliance } from './motionCodeGate.js';
import { computeHeroHash, getCachedHeroScene, saveCachedHeroScene } from './heroCache.js';
import { analyzeSpeakerFraming, resolveScenePlacement } from './framingAnalyzer.js';
import { extractGeminiUsage } from '../../lib/vertexTokenPricing.js';

export const HYDROGEN_MODEL = process.env.HYDROGEN_MODEL || 'gemini-4-hydrogen';

/** Extracts a lightweight 540x960 reference frame of the speaker using FFmpeg. */
export function extractSpeakerReferenceFrame(videoPath, timestamp = 0.5) {
  return new Promise((resolve) => {
    if (!videoPath || !fs.existsSync(videoPath)) return resolve(null);
    try { if (fs.statSync(videoPath).size < 10000) return resolve(null); } catch { return resolve(null); }

    const child = spawn('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-ss', Number(timestamp).toFixed(3), '-i', videoPath,
      '-frames:v', '1', '-vf', 'scale=540:960:force_original_aspect_ratio=decrease',
      '-q:v', '5', '-f', 'image2pipe', '-vcodec', 'mjpeg', 'pipe:1',
    ], { stdio: ['ignore', 'pipe', 'ignore'] });

    const chunks = [];
    const timeout = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} resolve(null); }, 4000);
    child.stdout.on('data', (c) => chunks.push(c));
    child.on('error', () => { clearTimeout(timeout); resolve(null); });
    child.on('close', (code) => {
      clearTimeout(timeout);
      resolve(code === 0 && chunks.length > 0 ? Buffer.concat(chunks) : null);
    });
  });
}

/** Samples 3 temporal frames (start, midpoint, end) across a beat. */
export async function extractThreeBeatSampleFrames(videoPath, start, end) {
  const t0 = Math.max(0, start + 0.08);
  const t1 = Math.max(t0 + 0.05, (start + end) / 2);
  const t2 = Math.max(t1 + 0.05, end - 0.08);
  const frames = await Promise.all([
    extractSpeakerReferenceFrame(videoPath, t0),
    extractSpeakerReferenceFrame(videoPath, t1),
    extractSpeakerReferenceFrame(videoPath, t2),
  ]);
  return frames.filter(Boolean);
}

/**
 * Computes a collision-free safe box in speaker negative space AFTER camera punch-in
 * zoom (1.0x to 1.20x) is applied, preventing overlays from overlapping the speaker's face.
 * Supports content-aware zones: above-head, below-chin, fullscreen, and shoulder offsets.
 */
export function computePostZoomSafeBox(idx = 0, zoom = 1.0, width = 1080, height = 1920, zone = null) {
  const z = Math.max(1.0, Math.min(1.25, Number(zoom) || 1.0));
  const marginX = 56;
  const clampX = (x, w) => Math.max(marginX, Math.min(width - w - marginX, Math.round(x)));
  const clampY = (y, h) => Math.max(100, Math.min(height - h - 380, Math.round(y)));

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
export function classifyBeatTiers(scenes = [], templateId = 'yappingStory') {
  const total = scenes.length;
  if (total <= 3) {
    return scenes.map((s, i) => ({
      ...s,
      tier: s.tier || (i === 0 ? 'tier3_hero' : (i === 1 ? 'tier2_callout' : 'tier1_rhythm')),
    }));
  }

  // Anchor 3-5 Hero Beats at high-retention narrative moments:
  // Hook (0), Climax/Turn (midpoint), and Pre-Finale Key Takeaway
  const heroSet = new Set([0, Math.floor(total * 0.45), Math.max(1, total - 2)]);

  return scenes.map((s, i) => {
    if (s.tier) return s;
    if (heroSet.has(i)) return { ...s, tier: 'tier3_hero' };
    if (i % 3 === 1) return { ...s, tier: 'tier2_callout' };
    return { ...s, tier: 'tier1_rhythm' };
  });
}

/**
 * Derives structured props for Tier 2 Micro-Callouts (PriceTag, StatCounter, BadgeAlert, etc.)
 * directly from spoken text without waiting for LLM code generation.
 */
export function deriveMicroCalloutData(sc, idx = 0) {
  const text = `${sc.headline || ''} ${sc.spokenDialogue || ''} ${sc.supportingText || ''}`;
  const accent = sc.accentColor || ['#8b2cf5', '#10b981', '#f59e0b', '#06b6d4', '#ec4899'][idx % 5];
  const numMatch = text.match(/\b\d+(\.\d+)?%?\b/);
  if (/\b(dollar|cost|price|\$|usd|inr|sale|spend)\b/i.test(text) || /\$\d+/.test(text)) {
    return { type: 'price_tag', value: numMatch ? numMatch[0] : '$99', label: (sc.headline || 'PRICE').slice(0, 24), accentColor: '#10b981', icon: 'dollar' };
  }
  if (/\b(percent|%|stat|retention|double|growth|speed|metric|ratio)\b/i.test(text) || text.includes('%')) {
    return { type: 'stat_counter', value: numMatch ? numMatch[0] : '100%', label: (sc.headline || 'GROWTH').slice(0, 24), accentColor: '#38bdf8', icon: 'trending_up' };
  }
  if (/\b(stop|don't|mistake|wrong|danger|alert|problem|struggle|never)\b/i.test(text)) {
    return { type: 'badge_alert', value: 'ALERT', label: (sc.headline || 'CRITICAL MISTAKE').slice(0, 28), accentColor: '#ef4444', icon: 'alert_triangle' };
  }
  if (/\b(check|proven|correct|true|win|success|done)\b/i.test(text)) {
    return { type: 'check_cross', value: 'VERIFIED', label: (sc.headline || 'PROVEN METHOD').slice(0, 28), accentColor: '#10b981', icon: 'check' };
  }
  if (/\b(time|hour|minute|fast|second|clock|drain)\b/i.test(text)) {
    return { type: 'timer_chip', value: '05:00', label: (sc.headline || 'TIME DRAIN').slice(0, 24), accentColor: '#f59e0b', icon: 'clock' };
  }
  return { type: 'headline_strap', value: '', label: (sc.headline || `KEY POINT ${idx + 1}`).slice(0, 32), accentColor: accent, icon: 'zap' };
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
  modelName = HYDROGEN_MODEL,
  sc,
  referenceFrame = null,
  safeBox = null,
  onLog = () => {},
}) {
  const dur = Math.max(0.3, (sc.end || 0) - (sc.start || 0));
  const box = safeBox || computePostZoomSafeBox((sc.scene || 1) - 1, sc.zoom || 1.15);
  const isFullScreen = sc.local === false || box.zone === 'fullscreen';
  const wordCues = (sc.words || [])
    .map((w) => `  t=${Math.max(0, w.start - sc.start).toFixed(2)}s "${w.word}"`)
    .join('\n');

  const sceneSystemPrompt = [
    `You are "Gemini 4 Hydrogen" (${modelName}), the Principal Motion Graphics and SVG Animation Engineer for ZeroLens.`,
    `Stage 1 (Gemini 4 Argon) has already analyzed the talking-head video and produced the timed beat specification.`,
    `Stage 2 (you, Gemini 4 Hydrogen) must write ONE bespoke, ultra-clean 60fps illustrated React/SVG animation component for that beat.`,
  ].join(' ');

  const canvasRule = isFullScreen
    ? `4. FULL-SCREEN CANVAS CONTRACT: Render ONE 1080x1920 full-stage animated visual scene tailored to the domain/concept (e.g., medical/biological cross-section, financial flow, software architecture, physical mechanism, or narrative metaphor — never a generic repeated card). Root: <div style={{ position: "relative", width: 1080, height: 1920, overflow: "hidden" }}>. Let the animation develop continuously and smoothly across the full ${dur.toFixed(2)}s duration with clean entrance & exit transitions (never freeze or cut off prematurely).`
    : `4. LOCAL CANVAS CONTRACT (prevents off-screen drift): Your component renders inside a ${box.width}x${box.height}px negative-space box (${box.zone}). Root: <div style={{ position: "relative", width: ${box.width}, height: ${box.height} }}>. Host places box at left:${box.x}, top:${box.y} and clips overflow. Choose a concept-appropriate visual language (avoid repeating the same widget/card style across scenes) and keep artwork strictly within local 0..${box.width} x 0..${box.height} to protect speaker face.`;

  const scenePrompt = [
    `Build ONE bespoke illustrated 60fps SVG animation for this Hero Beat:`,
    `- SCENE: ${sc.scene}   DURATION: ${dur.toFixed(2)}s   MODE: ${isFullScreen ? 'FULL-SCREEN' : `LOCAL (${box.zone})`}`,
    `- SPOKEN WORDS: "${sc.spokenDialogue || ''}"`,
    `- HEADLINE: ${sc.headline || ''}   ACCENT: ${sc.accentColor || '#38bdf8'}`,
    `- VISUAL METAPHOR DIRECTIVE (from Argon): ${sc.motionIntent || 'Dramatize spoken concept'}`,
    `- SAFE BOX: left:${box.x}, top:${box.y}, width:${box.width}, height:${box.height} on 1080x1920 stage`,
    wordCues ? `- WORD TIMINGS:\n${wordCues}` : '',
    ``,
    `NON-NEGOTIABLE HYDROGEN CRAFT RULES:`,
    `1. Write ONE pure deterministic function: function Scene${sc.scene}({ t, p, W, H }) { ... } where t = local seconds (0..${dur.toFixed(2)}), p = 0..1 progress.`,
    `2. ALL motion computed mathematically from t and p (easeOutBack entrances, word-synced reveals, smooth float/settle; NO framer-motion hooks, NO useEffect/useState/useRef, NO Math.random, NO timers).`,
    `3. DO NOT output a boring plain text badge or a canned icon. Read SPOKEN WORDS and work out the real visual situation (who/what/where/what happens), then draw rich multi-part layered SVG artwork whose elements animate in sync with WORD TIMINGS.`,
    canvasRule,
    `5. DWELL & NATURAL PACING: Never rush animations out early. Let the visual dwell, animate with word timings, and develop smoothly across the entire ${dur.toFixed(2)}s duration.`,
    `6. Stage is 1080x1920 (9:16). Clean JS/JSX inline SVG only (no TypeScript parameter type annotations).`,
    `Return ONLY the function code.`,
  ].filter(Boolean).join('\n');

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
          timer = setTimeout(() => rej(new Error('Hydrogen scene timeout 150s')), 150000);
        });
        const res = await Promise.race([
          client.models.generateContent({
            model: modelName,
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
              thinkingConfig: { thinkingLevel: tryNo === 1 ? 'MEDIUM' : 'LOW' },
            },
          }),
          timeoutPromise,
        ]);
        const usage = extractGeminiUsage(res, promptText.length + sceneSystemPrompt.length, (res?.text || '').length);
        onLog('HYDROGEN_TOKEN_USAGE', { scene: sc.scene, model: modelName, ...usage });
        return cleanReturnedCode(res.text || '');
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    const res = await callUnifiedDirectorLLM({
      role: 'hydrogen',
      engine: 'argon',
      preferGemini: true,
      hydrogenOnly: true,
      systemInstruction: sceneSystemPrompt,
      userPrompt: promptText,
      inlineMedia: referenceFrame
        ? [{ mimeType: 'image/jpeg', data: referenceFrame.toString('base64') }]
        : [],
      reasoningEffort: tryNo === 1 ? 'medium' : 'low',
      maxOutputTokens: 16384,
      temperature: tryNo === 1 ? 0.65 : 0.25,
      timeoutMs: 150000,
    });
    const usage = extractGeminiUsage(res, promptText.length + sceneSystemPrompt.length, (res?.text || '').length);
    onLog('HYDROGEN_TOKEN_USAGE', { scene: sc.scene, model: modelName, ...usage });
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

  const body = safeScenes.map((sc, i) => generatedCodes[i] || generateTier2ComponentCode(sc, i)).join('\n\n');
  const table = safeScenes.map((sc) => {
    const b = sc.safeBox || computePostZoomSafeBox((sc.scene || 1) - 1, sc.zoom || 1.12);
    return `  { start: ${sc.start}, end: ${sc.end}, tier: '${sc.tier || 'tier1_rhythm'}', local: ${sc.local ? 'true' : 'false'}, box: { x: ${b.x}, y: ${b.y}, w: ${b.width}, h: ${b.height} }, C: Scene${sc.scene} }`;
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
    '  const pVal = Math.max(0, Math.min(1, t / Math.max(0.2, s.end - s.start)));',
    '  const C = s.C;',
    '  return (',
    "    <div data-master-stage=\"1\" style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, background: 'transparent', pointerEvents: 'none', overflow: 'hidden' }}>",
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
  modelName = HYDROGEN_MODEL,
  coderClient = null,
  onLog = () => {},
}) {
  onLog('HYDROGEN_MOTION_OVERLAY_STARTED', { runId, cleanVideoPath, duration, model: modelName });

  const rawScenes = editPlan?.visualSegments || manifest?.scenes || [];
  const transcriptSegs = editPlan?.transcript || [];
  const manifestScenes = manifest?.scenes || [];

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
    const spoken = scene.spokenReference || scene.subtitle ||
      transcriptSegs.filter((t) => t.end > s0 && t.start < s1).map((t) => t.text).join(' ').trim();
    const ms = manifestScenes[idx] || {};
    const zoom = Number(scene.zoom || ms.zoom || 1.12);

    const baseScene = {
      scene: idx + 1,
      start: s0,
      end: s1,
      zoom,
      headline: scene.headlineText || scene.title || ms.title || `BEAT ${idx + 1}`,
      spokenDialogue: spoken,
      words: Array.isArray(scene.words) && scene.words.length
        ? scene.words
        : (editPlan?.editWords || []).filter((w) => w.start >= s0 - 0.05 && w.start < s1),
      supportingText: ms.subtitle || '',
      accentColor: scene.accentColor || ms.accentColor || '',
      motionIntent: scene.motionIntent || `Dramatize spoken concept: "${spoken || scene.title || ''}"`,
      tier: scene.tier || ms.tier || null,
      microCallout: scene.microCallout || ms.microCallout || null,
      layout: scene.layout || ms.layout || null,
      isFullScreen: Boolean(scene.isFullScreen || ms.isFullScreen),
    };

    const placement = resolveScenePlacement({ sc: baseScene, framing, idx, totalScenes: rawScenes.length });
    return {
      ...baseScene,
      safeBox: placement.box,
      local: placement.local,
      placement: placement.placement,
    };
  });

  // 4. Classify Beats into 3 Tiers (70% Rhythm, 15% Micro-Callout, 15% Hero)
  scenes = classifyBeatTiers(scenes, editPlan?.templateId || 'yappingStory');
  const heroScenes = scenes.filter((s) => s.tier === 'tier3_hero');
  onLog('BEAT_TIERS_CLASSIFIED', {
    total: scenes.length,
    tier1_rhythm: scenes.filter((s) => s.tier === 'tier1_rhythm').length,
    tier2_callout: scenes.filter((s) => s.tier === 'tier2_callout').length,
    tier3_hero: heroScenes.length,
    model: modelName,
  });

  // 5. Code Generation: Tier 2 (Instant SVG), Tier 3 (Gemini 4 Hydrogen LLM), Tier 1 (Clean speaker cadence)
  const generatedCodes = new Array(scenes.length).fill(null);

  scenes.forEach((sc, i) => {
    if (sc.tier === 'tier2_callout') {
      generatedCodes[i] = generateTier2ComponentCode(sc, i, sc.safeBox);
    } else if (sc.tier === 'tier1_rhythm') {
      if (sc.headline && !/^BEAT\s+\d+$/i.test(sc.headline)) {
        generatedCodes[i] = generateTier2ComponentCode(sc, i, sc.safeBox);
      } else {
        generatedCodes[i] = `function Scene${sc.scene}({ t, p }) { return null; }`;
      }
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
      await mapConcurrent(heroScenes, 2, async (sc) => {
        const idx = sc.scene - 1;
        const dur = Math.max(0.3, (sc.end || 0) - (sc.start || 0));
        const hash = computeHeroHash({
          words: sc.words || [],
          motionIntent: sc.motionIntent || '',
          safeBox: sc.safeBox || {},
          duration: dur,
        });

        const cached = coderClient ? null : getCachedHeroScene(hash);
        if (cached) {
          onLog('HERO_CACHE_HIT', { scene: sc.scene, hash });
          sc.local = sc.local !== false;
          generatedCodes[idx] = cached;
          return;
        }

        const heroCode = await invokeHydrogenSceneCoder({
          client: coderClient,
          modelName,
          sc,
          referenceFrame,
          safeBox: sc.safeBox,
          onLog,
        });

        if (heroCode) {
          sc.local = sc.local !== false;
          if (!coderClient) saveCachedHeroScene(hash, heroCode);
          generatedCodes[idx] = heroCode;
        } else {
          sc.fallbackUsed = true;
          sc.heroFailed = true;
          onLog('HERO_BEAT_TIER2_FALLBACK', { scene: sc.scene, headline: sc.headline });
          generatedCodes[idx] = generateTier2ComponentCode(sc, idx, sc.safeBox);
        }
      });
    } catch (aiErr) {
      onLog('HYDROGEN_HERO_ERROR', { error: aiErr.message, model: modelName });
    }
  }

  // Fill any remaining nulls cleanly with Tier 2 SVG fallbacks
  scenes.forEach((sc, i) => {
    if (!generatedCodes[i]) {
      generatedCodes[i] = generateTier2ComponentCode(sc, i, sc.safeBox);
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

