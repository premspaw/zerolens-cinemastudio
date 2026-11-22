// server/pipeline-b/media/framingAnalyzer.js — AI Speaker Framing & Negative-Space Placement Engine
// Analyzes the talking-head framing to position animations above the head, below the chin, or full-screen.
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import { spawn } from 'child_process';
import { callUnifiedDirectorLLM } from '../../routes/edits/shared/llm.js';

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
 * Fixed bottom no-go band reserved for Caption Studio text overlays (1080x1920 canvas).
 * Pipeline B overlays must never intrude into y >= 1460 so Caption Studio can add captions cleanly later.
 */
export const CAPTION_STUDIO_NO_GO_BAND = Object.freeze({
  x: 0,
  y: 1460,
  width: 1080,
  height: 460,
});

/**
 * Standard calibrated framing fallback for 9:16 vertical talking-head reels.
 */
export const DEFAULT_SPEAKER_FRAMING = Object.freeze({
  headTopY: 300,
  chinY: 740,
  faceCenterX: 540,
  dominantFreeZone: 'above_head',
  allowedPlacements: ['above_head', 'below_chin', 'fullscreen', 'shoulder_right', 'shoulder_left'],
  speakerFraming: 'medium_shot',
});

/**
 * Derives a conservative speaker face bounding box on the 1080x1920 stage from framing coordinates.
 */
export function getFaceBoxFromFraming(framing = DEFAULT_SPEAKER_FRAMING, padPx = 28) {
  const headTopY = Number(framing?.headTopY) || DEFAULT_SPEAKER_FRAMING.headTopY;
  const chinY = Number(framing?.chinY) || DEFAULT_SPEAKER_FRAMING.chinY;
  const faceCenterX = Number(framing?.faceCenterX) || DEFAULT_SPEAKER_FRAMING.faceCenterX;
  const faceH = Math.max(220, chinY - headTopY);
  const halfW = Math.max(150, Math.round(faceH * 0.42));
  const x = Math.max(0, Math.round(faceCenterX - halfW - padPx));
  const y = Math.max(0, Math.round(headTopY - padPx));
  const right = Math.min(1080, Math.round(faceCenterX + halfW + padPx));
  const bottom = Math.min(1920, Math.round(chinY + padPx));
  return { x, y, width: Math.max(100, right - x), height: Math.max(140, bottom - y) };
}

/**
 * Computes the union bounding box across multiple face boxes (covers speaker head movement across a beat window).
 */
export function computeFaceUnionBox(boxes = []) {
  const valid = (Array.isArray(boxes) ? boxes : []).filter(
    (b) => b && Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.width) && Number.isFinite(b.height)
  );
  if (!valid.length) return getFaceBoxFromFraming(DEFAULT_SPEAKER_FRAMING, 48);
  const minX = Math.min(...valid.map((b) => b.x));
  const minY = Math.min(...valid.map((b) => b.y));
  const maxR = Math.max(...valid.map((b) => b.x + b.width));
  const maxB = Math.max(...valid.map((b) => b.y + b.height));
  return {
    x: Math.max(0, Math.round(minX)),
    y: Math.max(0, Math.round(minY)),
    width: Math.min(1080, Math.round(maxR - minX)),
    height: Math.min(1920, Math.round(maxB - minY)),
  };
}

/**
 * Samples the face track across [start, end] on the already-framed clean video and returns the union box.
 * Uses 3 sampled frames when AI vision is available, otherwise pads the primary framing box for natural head sway.
 */
export async function analyzeFaceTrackUnionForWindow({
  cleanVideoPath,
  start = 0,
  end = 3,
  baseFraming = DEFAULT_SPEAKER_FRAMING,
  onLog = () => {},
} = {}) {
  const baseBox = getFaceBoxFromFraming(baseFraming, 48);
  if (!cleanVideoPath || process.env.PIPELINE_B_OFFLINE_TEST === '1' || (end - start) < 0.8) {
    return baseBox;
  }
  try {
    const sampleFrames = await extractThreeBeatSampleFrames(cleanVideoPath, start, end);
    if (!sampleFrames.length) return baseBox;
    // Analyze up to 2 edge frames (start + end) in parallel with the base mid-frame to capture head movement
    const edgeFrames = sampleFrames.length >= 3 ? [sampleFrames[0], sampleFrames[2]] : [sampleFrames[0]];
    const analyses = await Promise.all(
      edgeFrames.map((frame) =>
        analyzeSpeakerFraming({ referenceFrame: frame, duration: end - start, onLog: () => {} }).catch(() => null)
      )
    );
    const boxes = [baseBox];
    for (const a of analyses) {
      if (a && Number.isFinite(a.headTopY) && Number.isFinite(a.chinY)) {
        boxes.push(getFaceBoxFromFraming(a, 24));
      }
    }
    const union = computeFaceUnionBox(boxes);
    onLog('FACE_TRACK_UNION_COMPUTED', { start, end, samples: boxes.length, union });
    return union;
  } catch {
    return baseBox;
  }
}

/**
 * Generates calibrated 1080x1920 safe boxes based on speaker head & chin coordinates.
 */
export function buildFramingSafeBoxes({
  headTopY = 300,
  chinY = 740,
  faceCenterX = 540,
  zoom = 1.0,
} = {}) {
  const z = Math.max(1.0, Math.min(1.25, Number(zoom) || 1.0));
  const marginX = 56;
  const clampX = (x, w) => Math.max(marginX, Math.min(1080 - w - marginX, Math.round(x)));
  // Reserve y >= CAPTION_STUDIO_NO_GO_BAND.y (1460) strictly for Caption Studio
  const clampY = (y, h) => Math.max(100, Math.min(CAPTION_STUDIO_NO_GO_BAND.y - h - 20, Math.round(y)));

  // Above Head Box: sits cleanly in negative space above speaker's hair
  const aboveHeadW = 480;
  const aboveHeadH = 310;
  const aboveHeadY = clampY(z > 1.12 ? 110 : Math.max(110, Math.min(180, headTopY - aboveHeadH - 20)), aboveHeadH);
  const aboveHeadX = clampX(faceCenterX - aboveHeadW / 2, aboveHeadW);

  // Below Chin Box: sits below speaker's chin/neck, above bottom caption zone (y < 1420)
  const belowChinW = 620;
  const belowChinH = 330;
  const belowChinY = clampY(Math.max(880, Math.min(1120, chinY + 60 * z)), belowChinH);
  const belowChinX = clampX((1080 - belowChinW) / 2, belowChinW);

  // Full Screen Box: 1080x1920 canvas for full visual cutaways, analogies & diagrams
  const fullscreen = { x: 0, y: 0, width: 1080, height: 1920, zone: 'fullscreen' };

  // Shoulder Boxes: pushed outward when camera punches in
  const shoulderRight = {
    x: clampX(520 + 48 * z, 440),
    y: clampY(320, 320),
    width: 440,
    height: 320,
    zone: 'shoulder-right',
  };
  const shoulderLeft = {
    x: clampX(580 - 60 * z - 440, 440),
    y: clampY(320, 320),
    width: 440,
    height: 320,
    zone: 'shoulder-left',
  };

  return {
    above_head: { x: aboveHeadX, y: aboveHeadY, width: aboveHeadW, height: aboveHeadH, zone: 'above-head' },
    below_chin: { x: belowChinX, y: belowChinY, width: belowChinW, height: belowChinH, zone: 'below-chin' },
    fullscreen,
    shoulder_right: shoulderRight,
    shoulder_left: shoulderLeft,
  };
}

/**
 * Analyzes the talking-head frame using Gemini Multimodal Vision,
 * identifying head top, chin, face center, and optimal negative space.
 */
export async function analyzeSpeakerFraming({
  referenceFrame = null,
  duration = 30,
  onLog = () => {},
}) {
  if (!referenceFrame || process.env.PIPELINE_B_OFFLINE_TEST === '1') {
    onLog('FRAMING_ANALYSIS_DEFAULT', { reason: referenceFrame ? 'offline_mode' : 'no_frame' });
    const boxes = buildFramingSafeBoxes(DEFAULT_SPEAKER_FRAMING);
    return { ...DEFAULT_SPEAKER_FRAMING, safeBoxes: boxes };
  }

  const prompt = [
    'You are Gemini 4 Vision Director for ZeroLens.',
    'Analyze this 9:16 vertical talking-head camera frame (1080x1920 canvas).',
    'Examine the speaker\'s face, head, and framing to position animated motion graphics in genuine negative space.',
    '',
    'Estimate:',
    '1. headTopY: pixel Y coordinate (0..1920) of the top of the speaker\'s hair/head.',
    '2. chinY: pixel Y coordinate (0..1920) of the speaker\'s chin.',
    '3. faceCenterX: pixel X coordinate (0..1080) of the center of the speaker\'s face.',
    '4. dominantFreeZone: where is the cleanest negative space? Choose "above_head", "below_chin", or "fullscreen".',
    '5. speakerFraming: "close_up" | "medium_shot" | "wide_shot".',
    '',
    'Return ONLY valid JSON matching this schema:',
    '{',
    '  "headTopY": 320,',
    '  "chinY": 750,',
    '  "faceCenterX": 540,',
    '  "dominantFreeZone": "above_head",',
    '  "speakerFraming": "medium_shot"',
    '}',
  ].join('\n');

  try {
    // Route fast framing vision through PRIMARY_MODEL (gemini-4-hydrogen)
    const res = await callUnifiedDirectorLLM({
      role: 'router',
      engine: 'hydrogen',
      preferGemini: true,
      systemInstruction: 'You are a precise computer-vision film director that returns strict JSON coordinates.',
      userPrompt: prompt,
      inlineMedia: [{ mimeType: 'image/jpeg', data: referenceFrame.toString('base64') }],
      timeoutMs: 30000,
      temperature: 0.1,
    });

    const text = String(res?.text || '').trim();
    const cleanJson = text.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleanJson);

    const headTopY = Number(parsed.headTopY) || DEFAULT_SPEAKER_FRAMING.headTopY;
    const chinY = Number(parsed.chinY) || DEFAULT_SPEAKER_FRAMING.chinY;
    const faceCenterX = Number(parsed.faceCenterX) || DEFAULT_SPEAKER_FRAMING.faceCenterX;
    const dominantFreeZone = ['above_head', 'below_chin', 'fullscreen'].includes(parsed.dominantFreeZone)
      ? parsed.dominantFreeZone
      : (headTopY > 360 ? 'above_head' : 'below_chin');

    const result = {
      headTopY: Math.max(120, Math.min(600, headTopY)),
      chinY: Math.max(500, Math.min(1100, chinY)),
      faceCenterX: Math.max(200, Math.min(880, faceCenterX)),
      dominantFreeZone,
      speakerFraming: parsed.speakerFraming || 'medium_shot',
    };

    result.safeBoxes = buildFramingSafeBoxes(result);
    onLog('FRAMING_ANALYSIS_SUCCESS', result);
    return result;
  } catch (err) {
    onLog('FRAMING_ANALYSIS_FALLBACK', { error: err.message });
    const boxes = buildFramingSafeBoxes(DEFAULT_SPEAKER_FRAMING);
    return { ...DEFAULT_SPEAKER_FRAMING, safeBoxes: boxes };
  }
}

/**
 * Intelligently resolves placement (fullscreen, above_head, below_chin, or shoulder)
 * for a scene based on the narrative topic, metaphor, and speaker framing.
 * Eliminates static modulo template defaults!
 */
export function resolveScenePlacement({
  sc = {},
  framing = null,
  idx = 0,
  totalScenes = 1,
} = {}) {
  const f = framing || { ...DEFAULT_SPEAKER_FRAMING, safeBoxes: buildFramingSafeBoxes(DEFAULT_SPEAKER_FRAMING) };
  const text = `${sc.headline || ''} ${sc.spokenDialogue || ''} ${sc.motionIntent || ''}`.toLowerCase();

  // 0. Explicit Clean Speaker (no overlay animation)
  if (sc.placement === 'none' || sc.shouldAnimate === false || sc.layout === 'jump_cut_only') {
    return {
      placement: 'none',
      local: true,
      animate: false,
      box: f.safeBoxes.above_head,
    };
  }

  // 1. Explicit Fullscreen Intent or Layout
  if (
    sc.layout === 'full_broll_cutaway' ||
    sc.layout === 'APPENDED_FULL_ANIMATION' ||
    sc.isFullScreen === true ||
    sc.placement === 'fullscreen' ||
    sc.layoutType === 'fullscreen' ||
    sc.layoutType === 'broll_takeover'
  ) {
    return {
      placement: 'fullscreen',
      local: false,
      animate: true,
      box: f.safeBoxes.fullscreen,
    };
  }

  // 1b. Explicit AI-chosen negative-space placement
  if (sc.placement && f.safeBoxes[sc.placement]) {
    return {
      placement: sc.placement,
      local: true,
      animate: true,
      box: f.safeBoxes[sc.placement],
    };
  }

  // 2. High-Impact Semantic Full-Screen Beats (Diagrams, Comparisons, Climax, Metaphors)
  // Give high-retention topics full-screen power when appropriate!
  const isHighImpactClimax = (idx === Math.floor(totalScenes * 0.45) || idx === totalScenes - 1);
  const isExpansiveConcept = /\b(matrix|vs|compare|difference|breakdown|architecture|timeline|world|universe|system|flowchart|all-in-one)\b/.test(text);

  if (isHighImpactClimax && isExpansiveConcept) {
    return {
      placement: 'fullscreen',
      local: false,
      box: f.safeBoxes.fullscreen,
    };
  }

  // 3. Lower Third / Below Chin: Stat counters, price tags, tickers, alerts
  const isLowerCard = /\b(price|cost|\$|stat|retention|ticker|progress|growth|metric|counter|alert|warning)\b/.test(text);
  if (isLowerCard || f.dominantFreeZone === 'below_chin') {
    return {
      placement: 'below_chin',
      local: true,
      box: f.safeBoxes.below_chin,
    };
  }

  // 4. Above Head: Clean negative space above speaker's hair for floating insights & thought badges
  return {
    placement: 'above_head',
    local: true,
    box: f.safeBoxes.above_head,
  };
}

/**
 * Clusters rapid adjacent cuts into sustained narrative visual windows (min 3.0s).
 * Prevents animations from flashing off in 1.2s while preserving camera punch cuts!
 */
export function clusterVisualBeatWindows(scenes = [], minDuration = 3.0) {
  if (!Array.isArray(scenes) || scenes.length <= 1) return scenes;

  const clustered = [];
  let current = null;

  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const dur = Math.max(0.1, (sc.end || 0) - (sc.start || 0));

    if (!current) {
      current = { ...sc };
      continue;
    }

    const currentDur = Math.max(0.1, (current.end || 0) - (current.start || 0));
    // If current scene is too short (< minDuration) and next scene is a fast continuation, extend current
    if (currentDur < minDuration && (sc.tier === 'tier1_rhythm' || !sc.headline || sc.headline === current.headline)) {
      current.end = sc.end;
      current.words = [...(current.words || []), ...(sc.words || [])];
      current.spokenDialogue = `${current.spokenDialogue || ''} ${sc.spokenDialogue || ''}`.trim();
    } else {
      clustered.push(current);
      current = { ...sc };
    }
  }

  if (current) clustered.push(current);
  return clustered;
}

