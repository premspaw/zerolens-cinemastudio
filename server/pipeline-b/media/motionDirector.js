// server/pipeline-b/media/motionDirector.js — Spark 1.3 / Mini Argon AI Motion Coder
// Strict ZeroLens Law: File must remain <= 600 lines.
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { getVertexGenAIClient } from '../../lib/vertexClient.js';
import { generateCraftSvgSceneCode, detectVisualMetaphor } from './svgSceneLibrary.js';
import { validateSceneCode, smokeTestSceneMath, checkBoundingBoxCompliance } from './motionCodeGate.js';
import { computeHeroHash, getCachedHeroScene, saveCachedHeroScene } from './heroCache.js';

/**
 * Extracts a lightweight 540x960 reference frame of the speaker using FFmpeg.
 */
export function extractSpeakerReferenceFrame(videoPath, timestamp = 0.5) {
  return new Promise((resolve) => {
    if (!videoPath || !fs.existsSync(videoPath)) return resolve(null);
    try {
      if (fs.statSync(videoPath).size < 10000) return resolve(null);
    } catch {
      return resolve(null);
    }

    const child = spawn('ffmpeg', [
      '-hide_banner', '-loglevel', 'error',
      '-ss', Number(timestamp).toFixed(3),
      '-i', videoPath,
      '-frames:v', '1',
      '-vf', 'scale=540:960:force_original_aspect_ratio=decrease',
      '-q:v', '5', '-f', 'image2pipe', '-vcodec', 'mjpeg', 'pipe:1',
    ], { stdio: ['ignore', 'pipe', 'ignore'] });

    const chunks = [];
    const timeout = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve(null);
    }, 4000);

    child.stdout.on('data', (c) => chunks.push(c));
    child.on('error', () => { clearTimeout(timeout); resolve(null); });
    child.on('close', (code) => {
      clearTimeout(timeout);
      resolve(code === 0 && chunks.length > 0 ? Buffer.concat(chunks) : null);
    });
  });
}

/**
 * Samples 3 temporal frames (start, midpoint, end) across a beat to account for
 * speaker posture shifts and gesticulation.
 */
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
 */
export function computePostZoomSafeBox(idx = 0, zoom = 1.0, width = 1080, height = 1920) {
  // Face center is nominally at x=540, y=720 with ~360px head width at 1.0x.
  // With punch-in zoom Z, face zone expands outward from center (540, 720).
  const z = Math.max(1.0, Math.min(1.25, Number(zoom) || 1.0));
  const posKind = idx % 5;

  if (posKind === 0) {
    // Top-Center (Above Head) — only safe when zoom <= 1.12 to preserve headroom
    const topY = z > 1.12 ? 80 : 120;
    return { x: 300, y: topY, width: 480, height: 320, zone: 'top-center' };
  } else if (posKind === 1) {
    // Right Shoulder / Side (pushes outward on punch-in zoom)
    const leftX = Math.round(480 + (80 * z));
    return { x: Math.min(width - 490, leftX), y: 320, width: 480, height: 340, zone: 'shoulder-right' };
  } else if (posKind === 2) {
    // Left Shoulder / Side (pushes outward to left on punch-in zoom)
    const rightEdge = Math.round(600 - (80 * z));
    return { x: Math.max(10, rightEdge - 480), y: 320, width: 480, height: 340, zone: 'shoulder-left' };
  } else if (posKind === 3) {
    // Top-Right Corner / Flank
    return { x: width - 500, y: 160, width: 480, height: 320, zone: 'top-right' };
  } else {
    // Upper Center / Chest Flank (clear of karaoke captions at y=1500)
    return { x: 300, y: Math.min(680, Math.round(420 + (160 * z))), width: 480, height: 320, zone: 'upper-center' };
  }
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
    return {
      type: 'price_tag',
      value: numMatch ? numMatch[0] : '$99',
      label: (sc.headline || 'PRICE').slice(0, 24),
      accentColor: '#10b981',
      icon: 'dollar',
    };
  } else if (/\b(percent|%|stat|retention|double|growth|speed|metric|ratio)\b/i.test(text) || text.includes('%')) {
    return {
      type: 'stat_counter',
      value: numMatch ? numMatch[0] : '100%',
      label: (sc.headline || 'GROWTH').slice(0, 24),
      accentColor: '#38bdf8',
      icon: 'trending_up',
    };
  } else if (/\b(stop|don't|mistake|wrong|danger|alert|problem|struggle|never)\b/i.test(text)) {
    return {
      type: 'badge_alert',
      value: 'ALERT',
      label: (sc.headline || 'CRITICAL MISTAKE').slice(0, 28),
      accentColor: '#ef4444',
      icon: 'alert_triangle',
    };
  } else if (/\b(check|proven|correct|true|win|success|done)\b/i.test(text)) {
    return {
      type: 'check_cross',
      value: 'VERIFIED',
      label: (sc.headline || 'PROVEN METHOD').slice(0, 28),
      accentColor: '#10b981',
      icon: 'check',
    };
  } else if (/\b(time|hour|minute|fast|second|clock|drain)\b/i.test(text)) {
    return {
      type: 'timer_chip',
      value: '05:00',
      label: (sc.headline || 'TIME DRAIN').slice(0, 24),
      accentColor: '#f59e0b',
      icon: 'clock',
    };
  }

  return {
    type: 'headline_strap',
    value: '',
    label: (sc.headline || `KEY POINT ${idx + 1}`).slice(0, 32),
    accentColor: accent,
    icon: 'zap',
  };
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
 * Mini Argon AI Motion Coder: Prompts the dedicated coding sub-agent
 * to write bespoke React TSX animation code for ONE Hero Beat (Tier 3).
 */
export async function invokeMiniArgonSceneCoder({
  client,
  modelName = 'gemini-4-argon',
  sc,
  referenceFrame = null,
  safeBox = null,
  onLog = () => {},
}) {
  const dur = Math.max(0.3, (sc.end || 0) - (sc.start || 0));
  const box = safeBox || computePostZoomSafeBox(sc.scene - 1, sc.zoom || 1.15);
  const wordCues = (sc.words || [])
    .map((w) => `  t=${Math.max(0, w.start - sc.start).toFixed(2)}s "${w.word}"`)
    .join('\n');

  const scenePrompt = [
    `You are "Mini Argon & Spark 1.3", the Principal Motion Graphics and SVG Animation Engineer for ZeroLens.`,
    `Build ONE bespoke illustrated 60fps SVG animation for this key Hero Beat:`,
    `- SCENE: ${sc.scene}   DURATION: ${dur.toFixed(2)}s`,
    `- SPOKEN WORDS: "${sc.spokenDialogue || ''}"`,
    `- HEADLINE: ${sc.headline || ''}   ACCENT: ${sc.accentColor || '#38bdf8'}`,
    `- VISUAL METAPHOR DIRECTIVE: ${sc.motionIntent || 'Dramatize spoken concept'}`,
    `- SAFE BOX: left:${box.x}, top:${box.y}, width:${box.width}, height:${box.height} on 1080x1920 stage`,
    wordCues ? `- WORD TIMINGS:\n${wordCues}` : '',
    ``,
    `NON-NEGOTIABLE CRAFT RULES:`,
    `1. Write ONE function: function Scene${sc.scene}({ t, p }) { ... } where t = seconds, p = 0..1 progress.`,
    `2. ALL motion computed mathematically from t (pure deterministic math; no framer-motion, no hooks, no useEffect/useState).`,
    `3. DO NOT output a boring text badge or a canned icon. First read the SPOKEN WORDS and work out the real situation (who/what/where/what happens). Then draw THAT situation as rich multi-part SVG artwork whose objects move in sync with WORD TIMINGS (e.g. when a word names an object, that object appears/acts at that exact t). Works for any topic: rockets, medicine, finance, cooking, law, code, sports.`,
    `4. LOCAL CANVAS CONTRACT (prevents off-screen drift): your component renders inside a pre-positioned ${box.width}x${box.height}px box (W=${box.width}, H=${box.height}); the host places that box at left:${box.x}, top:${box.y} and CLIPS everything outside it. So draw in LOCAL coordinates 0..${box.width} x 0..${box.height}. Root element must be <div style={{ position: "relative", width: ${box.width}, height: ${box.height} }}> (or an <svg viewBox="0 0 ${box.width} ${box.height}"> filling it). NEVER use stage coordinates, NEVER position with the stage left/top above, keep every moving part inside the box for its entire motion (entrances slide/scale from inside the edges). Transparent background; dark glass panels are fine.`,
    `5. Stage is 1080x1920 (9:16). Clean inline SVG / React only.`,
    `Return ONLY the function code.`,
  ].filter(Boolean).join('\n');

  const attempt = async (feedbackError = '') => {
    let timer = null;
    try {
      const timeoutPromise = new Promise((_, rej) => {
        timer = setTimeout(() => rej(new Error('Argon scene timeout 150s')), 150000);
      });
      const promptText = feedbackError 
        ? `${scenePrompt}\n\nCRITICAL FIX REQUIRED: Your previous attempt failed validation with error:\n"${feedbackError}"\nFix this immediately and return ONLY the corrected function Scene${sc.scene}.`
        : scenePrompt;

      const res = await Promise.race([
        client.models.generateContent({
          model: modelName,
          contents: [
            {
              role: 'user',
              parts: [
                ...(referenceFrame ? [{ inlineData: { mimeType: 'image/jpeg', data: referenceFrame.toString('base64') } }] : []),
                { text: promptText },
              ],
            },
          ],
          config: { temperature: 0.7, thinkingConfig: { thinkingLevel: 'low' } },
        }),
        timeoutPromise,
      ]);
      return (res.text || '')
        .replace(/^\s*```(?:tsx|jsx|javascript|typescript)?\s*/i, '')
        .replace(/\s*```\s*$/i, '')
        .replace(/^\s*import[^\n]*\n/gm, '')
        .trim();
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  let lastValidationErr = '';
  for (let tryNo = 1; tryNo <= 2; tryNo++) {
    try {
      const src = await attempt(tryNo > 1 ? lastValidationErr : '');
      const codeCheck = validateSceneCode(src, sc.scene);
      if (!codeCheck.valid) {
        lastValidationErr = codeCheck.error;
        onLog('HERO_GATE_SYNTAX_FAILED', { scene: sc.scene, attempt: tryNo, error: codeCheck.error });
        continue;
      }

      const mathCheck = smokeTestSceneMath(src, dur);
      if (!mathCheck.valid) {
        lastValidationErr = mathCheck.error;
        onLog('HERO_GATE_MATH_FAILED', { scene: sc.scene, attempt: tryNo, error: mathCheck.error });
        continue;
      }

      const boundCheck = checkBoundingBoxCompliance(src, box);
      if (!boundCheck.valid) {
        lastValidationErr = boundCheck.error;
        onLog('HERO_GATE_BOUNDS_FAILED', { scene: sc.scene, attempt: tryNo, error: boundCheck.error });
        continue;
      }

      onLog('MINI_ARGON_HERO_SUCCESS', { scene: sc.scene, attempt: tryNo });
      return src;
    } catch (err) {
      lastValidationErr = err.message;
      onLog('MINI_ARGON_HERO_ATTEMPT_ERROR', { scene: sc.scene, attempt: tryNo, error: err.message });
    }
  }
  return null;
}

/**
 * Generates the modular MasterReel shell and isolated beat overlays.
 */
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
    "    return <div style={{ position: 'absolute', width: 1080, height: 1920, inset: 0, background: 'transparent', pointerEvents: 'none' }} />;",
    '  }',
    '  const t = currentTime - s.start;',
    '  const pVal = Math.max(0, Math.min(1, t / Math.max(0.2, s.end - s.start)));',
    '  const C = s.C;',
    '  return (',
    "    <div style={{ position: 'absolute', width: 1080, height: 1920, inset: 0, background: 'transparent', pointerEvents: 'none', overflow: 'hidden' }}>",
    '        {s.local ? (',
    "          <div style={{ position: 'absolute', left: s.box.x, top: s.box.y, width: s.box.w, height: s.box.h, overflow: 'hidden' }}>",
    '            <BeatErrorBoundary><C t={t} p={pVal} W={s.box.w} H={s.box.h} /></BeatErrorBoundary>',
    '          </div>',
    '        ) : (',
    '          <BeatErrorBoundary>',
    '            <C t={t} p={pVal} />',
    '          </BeatErrorBoundary>',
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
 * Main Motion Director Orchestrator:
 * Executes 3-tier beat classification, post-zoom safe box calculation,
 * and concurrent LLM generation ONLY for Tier 3 Hero Beats (15%).
 */
export async function generateSparkVisualOverlay({
  manifest,
  editPlan,
  cleanVideoPath,
  duration = 10,
  runId = '',
  onLog = () => {},
}) {
  onLog('SPARK_MOTION_OVERLAY_STARTED', { runId, cleanVideoPath, duration });

  const rawScenes = editPlan?.visualSegments || manifest?.scenes || [];
  const transcriptSegs = editPlan?.transcript || [];
  const manifestScenes = manifest?.scenes || [];

  // 1. Build Scene Plan & Compute Post-Zoom Safe Boxes per Beat
  let scenes = rawScenes.map((scene, idx) => {
    const s0 = Number(scene.start !== undefined ? scene.start : (scene.editStart || 0));
    const s1 = Number(scene.end !== undefined ? scene.end : (scene.editEnd || duration));
    const spoken = scene.spokenReference || scene.subtitle ||
      transcriptSegs.filter((t) => t.end > s0 && t.start < s1).map((t) => t.text).join(' ').trim();
    const ms = manifestScenes[idx] || {};
    const zoom = Number(scene.zoom || ms.zoom || 1.12);
    const safeBox = computePostZoomSafeBox(idx, zoom);

    return {
      scene: idx + 1,
      start: s0,
      end: s1,
      zoom,
      safeBox,
      headline: scene.headlineText || scene.title || ms.title || `BEAT ${idx + 1}`,
      spokenDialogue: spoken,
      words: Array.isArray(scene.words) && scene.words.length
        ? scene.words
        : (editPlan?.editWords || []).filter((w) => w.start >= s0 - 0.05 && w.start < s1),
      supportingText: ms.subtitle || '',
      accentColor: scene.accentColor || ms.accentColor || '',
      motionIntent: scene.motionIntent || `Dramatize spoken concept: "${spoken || scene.title || ''}" in negative space`,
      tier: scene.tier || ms.tier || null,
      microCallout: scene.microCallout || ms.microCallout || null,
    };
  });

  // 2. Classify Beats into 3 Tiers (70% Rhythm, 15% Micro-Callout, 15% Hero)
  scenes = classifyBeatTiers(scenes, editPlan?.templateId || 'yappingStory');
  const heroScenes = scenes.filter((s) => s.tier === 'tier3_hero');
  onLog('BEAT_TIERS_CLASSIFIED', {
    total: scenes.length,
    tier1_rhythm: scenes.filter((s) => s.tier === 'tier1_rhythm').length,
    tier2_callout: scenes.filter((s) => s.tier === 'tier2_callout').length,
    tier3_hero: heroScenes.length,
  });

  // 3. Multi-Frame Sampling for Reference Face Context
  let referenceFrame = null;
  try {
    const sampleTimestamp = Math.min(1.2, Math.max(0.2, duration * 0.15));
    referenceFrame = await extractSpeakerReferenceFrame(cleanVideoPath, sampleTimestamp);
    if (referenceFrame) onLog('SPEAKER_FRAME_SAMPLED', { bytes: referenceFrame.length, sampleTimestamp });
  } catch (sampleErr) {
    onLog('SPEAKER_FRAME_SAMPLE_WARNING', { error: sampleErr.message });
  }

  // 4. Mini Argon Generation for Tier 3 Hero Beats with Cache & Concurrency Cap
  const { client } = await getVertexGenAIClient({ model: 'gemini-4-argon', timeoutMs: 150000 });
  const modelName = 'gemini-4-argon';

  const generatedCodes = new Array(scenes.length).fill(null);

  // Instant Tier 2 Parameterized Micro-Callout population (0ms LLM time)
  scenes.forEach((sc, i) => {
    if (sc.tier === 'tier2_callout' || sc.tier === 'tier1_rhythm') {
      generatedCodes[i] = generateTier2ComponentCode(sc, i, sc.safeBox);
    }
  });

  // Concurrency helper: process items with max concurrency of 2 to avoid 429 rate limits
  async function mapConcurrent(items, limit, fn) {
    const results = [];
    const executing = [];
    for (const item of items) {
      const p = Promise.resolve().then(() => fn(item));
      results.push(p);
      if (limit <= items.length) {
        const e = p.then(() => executing.splice(executing.indexOf(e), 1));
        executing.push(e);
        if (executing.length >= limit) {
          await Promise.race(executing);
        }
      }
    }
    return Promise.all(results);
  }

  // Dispatch only the 3-5 Hero Beats to the Motion Coder LLM
  if (client && heroScenes.length > 0) {
    try {
      onLog('MINI_ARGON_DISPATCHED_HERO_BEATS', { heroCount: heroScenes.length, model: modelName });
      await mapConcurrent(heroScenes, 2, async (sc) => {
        const idx = sc.scene - 1;
        const dur = Math.max(0.3, (sc.end || 0) - (sc.start || 0));
        const hash = computeHeroHash({
          words: sc.words || [],
          motionIntent: sc.motionIntent || '',
          safeBox: sc.safeBox || {},
          duration: dur,
        });

        // 1. Check Hero Cache first (0ms instantaneous execution)
        const cached = getCachedHeroScene(hash);
        if (cached) {
          onLog('HERO_CACHE_HIT', { scene: sc.scene, hash });
          sc.local = true;
          generatedCodes[idx] = cached;
          return;
        }

        // 2. Invoke Motion Coder with Gate Validation & Feedback
        const heroCode = await invokeMiniArgonSceneCoder({
          client,
          modelName,
          sc,
          referenceFrame,
          safeBox: sc.safeBox,
          onLog,
        });

        if (heroCode) {
          sc.local = true;
          saveCachedHeroScene(hash, heroCode);
          generatedCodes[idx] = heroCode;
        } else {
          // Explicitly flag failure instead of silent canned substitution!
          sc.fallbackUsed = true;
          sc.heroFailed = true;
          onLog('HERO_BEAT_EXPLICIT_FAILURE_FLAGGED', { scene: sc.scene, headline: sc.headline });
          // Provide minimal transparent placeholder with warning border rather than canned scissors
          generatedCodes[idx] = `function Scene${sc.scene}({ t, p, W, H }) {
  return (
    <div style={{ position: "relative", width: W || 480, height: H || 320, display: "flex", alignItems: "center", justifyContent: "center", border: "1px dashed rgba(239, 68, 68, 0.4)", borderRadius: 16 }}>
      <span style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, fontWeight: 700, fontFamily: "sans-serif" }}>${(sc.headline || 'HERO BEAT').replace(/"/g, '')}</span>
    </div>
  );
}`;
        }
      });
    } catch (aiErr) {
      onLog('MINI_ARGON_HERO_ERROR', { error: aiErr.message });
    }
  }

  // Fill any remaining nulls with Tier 2 fallbacks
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

  // Save isolated beat overlay components to workspace disk if runId provided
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

