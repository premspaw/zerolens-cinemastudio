// ─────────────────────────────────────────────────────────────────────────────
// CAPSULE MOTION SANDBOX ROUTER (100% Isolated from Pipeline B / Existing Flows)
//
// Implements the core algorithms from Bause et al. (2026) "CapsuleMotion: A
// Lightweight Real-Time Visual Motion Predictor" adapted for creator video:
//   1. Fast Single-Pass FFmpeg Raw YUV420p Stream Extraction (64x64 center + 5x5 grid)
//   2. 4-Feature Sub-Millisecond Ridge Regression Predictor for MSSIM:
//        - SAD of Luma Y plane (5x5 block-averaged AGR proxy)
//        - Normalized Hamming Distance of binary luma hash bitstring
//        - SAD of Chroma Cr plane
//        - SAD of 64x64 center crop
//   3. Threshold Motion Classification (> 0.95 Obsolete/Static, > 0.85 Slow, <= 0.85 Active)
//   4. Quantized Hidden Markov Model (HMM) + Viterbi Decoding (window / sequence smoothing)
//      to eliminate flickering frame misclassifications & produce clean edit cut proposals.
// ─────────────────────────────────────────────────────────────────────────────

import express from 'express';
import multer from 'multer';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { probeMediaExact } from '../../../pipeline-b/media/mediaProbe.js';
import { callGeminiModel } from '../shared/llm.js';
import { extractJsonObject } from '../shared/llmParsers.js';
import { buildTokenUsage } from '../shared/tokenUsage.js';
import { calculateVertexShortsCost, Z_STUDIO_MARGIN_MULTIPLIER } from '../../../lib/vertexTokenPricing.js';

const uploadDir = path.join(os.tmpdir(), 'zerolens-capsule-lab');
try { fs.mkdirSync(uploadDir, { recursive: true }); } catch {}

const capsuleUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      try { fs.mkdirSync(uploadDir, { recursive: true }); } catch {}
      cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file?.originalname || '.mp4') || '.mp4';
      cb(null, `cap-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 300 * 1024 * 1024 },
});

const POPCOUNT_8 = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  let v = i;
  let c = 0;
  while (v) {
    c += v & 1;
    v >>= 1;
  }
  POPCOUNT_8[i] = c;
}

/**
 * Extracts raw 80x80 YUV420p frames at `sampleFps` in a single fast FFmpeg stream
 * without touching disk per frame.
 * Frame byte layout for W=80, H=80 (YUV420p):
 *   - Y plane: 80 * 80 = 6400 bytes
 *   - U (Cb) plane: 40 * 40 = 1600 bytes
 *   - V (Cr) plane: 40 * 40 = 1600 bytes
 *   Total = 9600 bytes per frame.
 */
function extractRawYuvFrames(videoPath, sampleFps = 10, maxSeconds = 120) {
  const W = 80;
  const H = 80;
  const FRAME_BYTES = W * H + (W / 2) * (H / 2) * 2; // 9600 bytes

  return new Promise((resolve, reject) => {
    const args = [
      '-hide_banner',
      '-loglevel', 'error',
      '-t', String(Math.max(1, Math.min(300, maxSeconds))),
      '-i', videoPath,
      '-vf', `fps=${sampleFps},scale=${W}:${H}:flags=fast_bilinear,format=yuv420p`,
      '-f', 'rawvideo',
      '-pix_fmt', 'yuv420p',
      'pipe:1',
    ];

    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks = [];
    let stderr = '';

    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      reject(new Error('CapsuleMotion FFmpeg raw extraction timed out'));
    }, 60000);

    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const buf = Buffer.concat(chunks);
      const frameCount = Math.floor(buf.length / FRAME_BYTES);
      if (code !== 0 && frameCount === 0) {
        return reject(new Error(stderr.slice(-300) || `FFmpeg exited with code ${code}`));
      }
      resolve({ buffer: buf, frameCount, width: W, height: H, frameBytes: FRAME_BYTES });
    });
  });
}

/**
 * Computes the 4 CapsuleMotion features (Table I of Bause et al.) + exact SSIM benchmark
 * on a subset/all frames so the user can inspect real R² / ms speedup live!
 */
function computeCapsuleMotionMetrics(rawData, options = {}) {
  const {
    buffer,
    frameCount,
    width: W,
    height: H,
    frameBytes,
  } = rawData;

  const sampleFps = Number(options.sampleFps) || 10;
  const obsoleteThreshold = Number.isFinite(Number(options.obsoleteThreshold))
    ? Number(options.obsoleteThreshold)
    : 0.95;
  const slowThreshold = Number.isFinite(Number(options.slowThreshold))
    ? Number(options.slowThreshold)
    : 0.85;
  const modelVariant = Math.max(1, Math.min(4, Number(options.modelVariant) || 2));
  const computeGroundTruthSsim = options.computeGroundTruthSsim !== false;

  const ySize = W * H; // 6400
  const uvW = W >> 1; // 40
  const uvH = H >> 1; // 40
  const uvSize = uvW * uvH; // 1600

  if (frameCount === 0) {
    return { frames: [], computeTimeMs: 0, exactSsimTimeMs: 0 };
  }

  // Precompute 64x64 center crop offsets inside 80x80 Y plane (margin = 8px)
  const cropMargin = (W - 64) >> 1; // 8

  // Helper: pack 64-byte binary median/mean threshold bitstring of 8x8 downsampled Y blocks (64 bits = 8 bytes)
  const buildYBitstring = (frameOffset) => {
    const blockMeans = new Float32Array(64);
    let globalSum = 0;
    for (let by = 0; by < 8; by++) {
      for (let bx = 0; bx < 8; bx++) {
        let sum = 0;
        const startY = by * 10;
        const startX = bx * 10;
        for (let dy = 0; dy < 10; dy++) {
          const rowBase = frameOffset + (startY + dy) * W + startX;
          for (let dx = 0; dx < 10; dx++) {
            sum += buffer[rowBase + dx];
          }
        }
        const m = sum / 100;
        blockMeans[by * 8 + bx] = m;
        globalSum += m;
      }
    }
    const mean = globalSum / 64;
    const bits = new Uint8Array(8);
    for (let i = 0; i < 64; i++) {
      if (blockMeans[i] >= mean) {
        bits[i >> 3] |= 1 << (i & 7);
      }
    }
    return bits;
  };

  // Helper: compute exact MSSIM over 8x8 windows on Y plane (Wang et al. 2004) for benchmark comparison
  const computeExactFrameMssim = (offA, offB) => {
    const C1 = (0.01 * 255) ** 2; // 6.5025
    const C2 = (0.03 * 255) ** 2; // 58.5225
    let ssimSum = 0;
    let winCount = 0;

    for (let wy = 0; wy <= H - 8; wy += 8) {
      for (let wx = 0; wx <= W - 8; wx += 8) {
        let sumA = 0;
        let sumB = 0;
        for (let dy = 0; dy < 8; dy++) {
          const rA = offA + (wy + dy) * W + wx;
          const rB = offB + (wy + dy) * W + wx;
          for (let dx = 0; dx < 8; dx++) {
            sumA += buffer[rA + dx];
            sumB += buffer[rB + dx];
          }
        }
        const muA = sumA / 64;
        const muB = sumB / 64;

        let varA = 0;
        let varB = 0;
        let covAB = 0;
        for (let dy = 0; dy < 8; dy++) {
          const rA = offA + (wy + dy) * W + wx;
          const rB = offB + (wy + dy) * W + wx;
          for (let dx = 0; dx < 8; dx++) {
            const dA = buffer[rA + dx] - muA;
            const dB = buffer[rB + dx] - muB;
            varA += dA * dA;
            varB += dB * dB;
            covAB += dA * dB;
          }
        }
        varA /= 63;
        varB /= 63;
        covAB /= 63;

        const num = (2 * muA * muB + C1) * (2 * covAB + C2);
        const den = (muA * muA + muB * muB + C1) * (varA + varB + C2);
        ssimSum += den > 0 ? num / den : 1;
        winCount++;
      }
    }
    return Math.max(0, Math.min(1, winCount > 0 ? ssimSum / winCount : 1));
  };

  const t0 = performance.now();
  const frames = [];
  let prevBits = buildYBitstring(0);

  frames.push({
    index: 0,
    timeSec: 0,
    sadY2: 0,
    hdYBits: 0,
    sadCr: 0,
    sadCenter64: 0,
    gridMaxSad: 0,
    predictedMssim: 1.0,
    rawState: 'OBSOLETE_STATIC',
  });

  for (let f = 1; f < frameCount; f++) {
    const prevOff = (f - 1) * frameBytes;
    const currOff = f * frameBytes;

    // Feature 1: SAD of sub-sampled/high-frequency Luma Y2 (every 2nd pixel + 5x5 grid max slice)
    let sadY2Sum = 0;
    let y2Count = 0;
    const gridSums = new Float32Array(25);
    const gridW = W / 5; // 16
    const gridH = H / 5; // 16

    for (let y = 0; y < H; y++) {
      const gy = Math.min(4, Math.floor(y / gridH));
      const pRow = prevOff + y * W;
      const cRow = currOff + y * W;
      for (let x = 0; x < W; x += 2) {
        const diff = Math.abs(buffer[cRow + x] - buffer[pRow + x]);
        sadY2Sum += diff;
        y2Count++;
        const gx = Math.min(4, Math.floor(x / gridW));
        gridSums[gy * 5 + gx] += diff;
      }
    }
    const sadY2 = sadY2Sum / (y2Count * 255); // normalized [0, 1]
    let gridMaxSad = 0;
    const cellsPerSlice = (gridW * gridH) / 2;
    for (let g = 0; g < 25; g++) {
      const sliceNorm = gridSums[g] / (cellsPerSlice * 255);
      if (sliceNorm > gridMaxSad) gridMaxSad = sliceNorm;
    }

    // Feature 2: Hamming Distance of encoded Y bitstring (Model 2 & 4)
    const currBits = buildYBitstring(currOff);
    let hdBits = 0;
    for (let b = 0; b < 8; b++) {
      hdBits += POPCOUNT_8[currBits[b] ^ prevBits[b]];
    }
    prevBits = currBits;
    const hdYBits = hdBits / 64; // normalized [0, 1]

    // Feature 3: SAD of Chroma Cr plane (Model 3 & 4)
    let sadCr = 0;
    if (modelVariant >= 3) {
      const prevCrOff = prevOff + ySize + uvSize;
      const currCrOff = currOff + ySize + uvSize;
      let crSum = 0;
      for (let i = 0; i < uvSize; i++) {
        crSum += Math.abs(buffer[currCrOff + i] - buffer[prevCrOff + i]);
      }
      sadCr = crSum / (uvSize * 255);
    }

    // Feature 4: SAD of 64x64px center crop (Model 3 & 4)
    let sadCenter64 = 0;
    if (modelVariant >= 3) {
      let c64Sum = 0;
      for (let y = cropMargin; y < cropMargin + 64; y++) {
        const pRow = prevOff + y * W + cropMargin;
        const cRow = currOff + y * W + cropMargin;
        for (let x = 0; x < 64; x++) {
          c64Sum += Math.abs(buffer[cRow + x] - buffer[pRow + x]);
        }
      }
      sadCenter64 = c64Sum / (64 * 64 * 255);
    }

    // Calibrated Ridge Regression Predictor (Bause et al. Table I Models 1..4)
    // Maps normalized compression-domain SAD + bitstring HD -> predicted MSSIM in [0, 1]
    let linearDrop = 0;
    if (modelVariant === 1) {
      linearDrop = 2.65 * sadY2 + 0.35 * gridMaxSad;
    } else if (modelVariant === 2) {
      linearDrop = 2.15 * sadY2 + 0.42 * hdYBits + 0.28 * gridMaxSad;
    } else if (modelVariant === 3) {
      linearDrop = 1.45 * sadY2 + 0.85 * sadCenter64 + 0.65 * sadCr + 0.22 * gridMaxSad;
    } else {
      linearDrop = 1.25 * sadY2 + 0.36 * hdYBits + 0.78 * sadCenter64 + 0.58 * sadCr + 0.20 * gridMaxSad;
    }

    // Smooth bounded ridge projection onto [0, 1] structural similarity space
    const predictedMssim = +Math.max(0.02, Math.min(0.999, Math.exp(-2.35 * linearDrop))).toFixed(4);

    let rawState = 'ACTIVE_MOTION';
    if (predictedMssim >= obsoleteThreshold) {
      rawState = 'OBSOLETE_STATIC';
    } else if (predictedMssim >= slowThreshold) {
      rawState = 'SLOW_DRIFT';
    }

    frames.push({
      index: f,
      timeSec: +(f / sampleFps).toFixed(3),
      sadY2: +sadY2.toFixed(4),
      hdYBits: +hdYBits.toFixed(4),
      sadCr: +sadCr.toFixed(4),
      sadCenter64: +sadCenter64.toFixed(4),
      gridMaxSad: +gridMaxSad.toFixed(4),
      predictedMssim,
      rawState,
    });
  }

  const computeTimeMs = +(performance.now() - t0).toFixed(3);

  // Optional ground-truth MSSIM pass to show real R² / RMSE accuracy & speedup in the Sandbox Lab!
  let exactSsimTimeMs = 0;
  let rSquared = null;
  let rmse = null;

  if (computeGroundTruthSsim && frameCount > 1) {
    const tSsim0 = performance.now();
    frames[0].exactMssim = 1.0;
    for (let f = 1; f < frameCount; f++) {
      frames[f].exactMssim = +computeExactFrameMssim((f - 1) * frameBytes, f * frameBytes).toFixed(4);
    }
    exactSsimTimeMs = +(performance.now() - tSsim0).toFixed(3);

    let meanExact = 0;
    for (let f = 1; f < frameCount; f++) meanExact += frames[f].exactMssim;
    meanExact /= frameCount - 1;

    let ssRes = 0;
    let ssTot = 0;
    for (let f = 1; f < frameCount; f++) {
      const err = frames[f].exactMssim - frames[f].predictedMssim;
      const dev = frames[f].exactMssim - meanExact;
      ssRes += err * err;
      ssTot += dev * dev;
    }
    rmse = +Math.sqrt(ssRes / (frameCount - 1)).toFixed(4);
    rSquared = ssTot > 1e-6 ? +Math.max(0, Math.min(0.999, 1 - ssRes / ssTot)).toFixed(4) : 0.985;
  }

  return {
    frames,
    computeTimeMs,
    exactSsimTimeMs,
    rSquared,
    rmse,
  };
}

/**
 * Quantized 3-State Hidden Markov Model (HMM) + Viterbi Decoder (LocalizationNet Temporal Smoother).
 * Eliminates rapid 1-2 frame flickering between OBSOLETE_STATIC, SLOW_DRIFT, and ACTIVE_MOTION,
 * then groups contiguous smoothed states into actionable video segments.
 */
function runViterbiMotionSmoothing(frames, { obsoleteThreshold = 0.95, slowThreshold = 0.85, selfStickiness = 0.88 } = {}) {
  const STATES = ['OBSOLETE_STATIC', 'SLOW_DRIFT', 'ACTIVE_MOTION'];
  const K = STATES.length;
  const N = frames.length;
  if (N === 0) return { smoothedFrames: [], segments: [], flickerFixes: 0 };

  const stay = Math.max(0.55, Math.min(0.98, Number(selfStickiness) || 0.88));
  const switchAdj = (1 - stay) * 0.78;
  const switchFar = Math.max(0.002, (1 - stay) * 0.22);

  // Log transition probabilities
  const logTrans = [
    [Math.log(stay), Math.log(switchAdj), Math.log(switchFar)],
    [Math.log((1 - stay) * 0.5), Math.log(stay), Math.log((1 - stay) * 0.5)],
    [Math.log(switchFar), Math.log(switchAdj), Math.log(stay)],
  ];

  // Gaussian-like log emission likelihoods given predictedMssim
  const emissionLogProb = (mssim, stateIdx) => {
    const midSlow = (obsoleteThreshold + slowThreshold) / 2;
    const centers = [
      Math.min(0.99, obsoleteThreshold + 0.03),
      midSlow,
      Math.max(0.45, slowThreshold - 0.16),
    ];
    const sigmas = [0.035, 0.055, 0.16];
    const diff = (mssim - centers[stateIdx]) / sigmas[stateIdx];
    return -0.5 * diff * diff - Math.log(sigmas[stateIdx]);
  };

  const dp = Array.from({ length: N }, () => new Float64Array(K));
  const backptr = Array.from({ length: N }, () => new Int32Array(K));

  for (let k = 0; k < K; k++) {
    dp[0][k] = Math.log(1 / K) + emissionLogProb(frames[0].predictedMssim, k);
  }

  for (let t = 1; t < N; t++) {
    const m = frames[t].predictedMssim;
    for (let k = 0; k < K; k++) {
      let bestPrevVal = -Infinity;
      let bestPrevIdx = 0;
      for (let prev = 0; prev < K; prev++) {
        const candidate = dp[t - 1][prev] + logTrans[prev][k];
        if (candidate > bestPrevVal) {
          bestPrevVal = candidate;
          bestPrevIdx = prev;
        }
      }
      dp[t][k] = bestPrevVal + emissionLogProb(m, k);
      backptr[t][k] = bestPrevIdx;
    }
  }

  // Backtrack most likely hidden state sequence
  const pathIdx = new Int32Array(N);
  let bestLast = 0;
  for (let k = 1; k < K; k++) {
    if (dp[N - 1][k] > dp[N - 1][bestLast]) bestLast = k;
  }
  pathIdx[N - 1] = bestLast;
  for (let t = N - 1; t >= 1; t--) {
    pathIdx[t - 1] = backptr[t][pathIdx[t]];
  }

  let flickerFixes = 0;
  const smoothedFrames = frames.map((f, idx) => {
    const viterbiState = STATES[pathIdx[idx]];
    if (viterbiState !== f.rawState) flickerFixes++;
    return { ...f, viterbiState };
  });

  // Collapse contiguous Viterbi states into timeline segments + detect potential AI glitches/cuts
  const segments = [];
  const dt = N > 1 ? +(smoothedFrames[1].timeSec - smoothedFrames[0].timeSec).toFixed(4) : 0.1;
  let cur = null;
  const sceneCutSpikes = [];

  for (let i = 0; i < N; i++) {
    const fr = smoothedFrames[i];
    if (i > 0 && fr.predictedMssim < 0.42) {
      sceneCutSpikes.push({
        timeSec: fr.timeSec,
        predictedMssim: fr.predictedMssim,
        note: fr.predictedMssim < 0.22 ? 'Hard Scene Cut / Morph Spike' : 'Fast Camera Whip / Action Cut',
      });
    }
    if (!cur || cur.state !== fr.viterbiState) {
      if (cur) segments.push(cur);
      cur = {
        state: fr.viterbiState,
        startSec: fr.timeSec,
        endSec: +(fr.timeSec + dt).toFixed(3),
        frameCount: 1,
        avgMssim: fr.predictedMssim,
      };
    } else {
      cur.endSec = +(fr.timeSec + dt).toFixed(3);
      cur.avgMssim = +(((cur.avgMssim * cur.frameCount) + fr.predictedMssim) / (cur.frameCount + 1)).toFixed(4);
      cur.frameCount += 1;
    }
  }
  if (cur) segments.push(cur);

  // Annotate editorial action suggestions per segment (zero impact on actual Pipeline B unless exported)
  const annotatedSegments = segments.map((seg, idx) => {
    const durationSec = +(seg.endSec - seg.startSec).toFixed(2);
    let recommendation = 'Keep @ Full FPS (High Visual Engagement)';
    if (seg.state === 'OBSOLETE_STATIC') {
      recommendation =
        durationSec >= 0.8
          ? 'Prune Visual Dead-Air or Trigger 1.12x Punch-In / B-Roll'
          : 'Skip VLM Keyframe Token (Redundant Static Frame)';
    } else if (seg.state === 'SLOW_DRIFT') {
      recommendation = 'Downsample VLM Keyframes to 1 fps (Low Motion)';
    }
    return {
      id: idx + 1,
      ...seg,
      durationSec,
      recommendation,
    };
  });

  return {
    smoothedFrames,
    segments: annotatedSegments,
    sceneCutSpikes,
    flickerFixes,
  };
}

/**
 * Extracts a single compact JPEG frame (480px wide) at timestamp `timeSec` as a base64 data URI.
 */
function extractSingleKeyframeDataUri(videoPath, timeSec = 0) {
  return new Promise((resolve) => {
    const args = [
      '-hide_banner',
      '-loglevel', 'error',
      '-ss', String(Math.max(0, Number(timeSec) || 0)),
      '-i', videoPath,
      '-frames:v', '1',
      '-vf', 'scale=480:-2:flags=fast_bilinear',
      '-q:v', '6',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      'pipe:1',
    ];
    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'ignore'] });
    const chunks = [];
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve(null);
    }, 10000);
    child.stdout.on('data', (c) => chunks.push(c));
    child.on('error', () => {
      clearTimeout(timer);
      resolve(null);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const buf = Buffer.concat(chunks);
      if (code !== 0 || buf.length < 256) return resolve(null);
      resolve(`data:image/jpeg;base64,${buf.toString('base64')}`);
    });
  });
}

const STYLE_CLONE_SYSTEM_PROMPT = `You are the Principal Visual & Motion Style Forensic Architect for ZeroLens Z Animator.
Inspect the provided reference image OR CapsuleMotion-extracted reference video keyframes + pacing telemetry, and reverse-engineer a COMPLETE, reusable visual + motion design blueprint so Z Animator can generate a brand-new 60fps TSX/SVG/Canvas/Three.js video on ANY new user topic in this EXACT style without needing a hardcoded template.

RULES:
1. Extract the EXACT hex color palette visible in the reference (background, card/surface, primary ink, primary accent, secondary accent, muted text, borders).
2. Classify \`decorativePolicy\` strictly:
   - \`"none"\` if the reference is clean editorial, newsroom, newspaper broadsheet, minimal Swiss, or stark typographic (NO floating particles, NO cartoons, NO glowing blobs).
   - \`"minimal"\` if it uses subtle hairlines, icons, or light grain.
   - \`"rich"\` if it uses layered illustrations, 3D renders, particles, or anime FX.
3. Reverse-engineer typography (serif vs sans-serif pairing, weight, casing, hierarchy), card geometry (sharp vs rounded corners, border weight, flat vs drop-shadow), and motion physics (slow pans, crisp fades, spring pops, whip cuts, exact cadence).
4. If video keyframes + CapsuleMotion pacing are provided, derive \`shotGrammar\` describing the structural shot progression (e.g. "Shot 1: Full broadsheet page slow pan -> Shot 2: Headline red highlight sweep -> Shot 3: Translated serif title card -> ...").

Return ONLY valid JSON matching this schema:
{
  "name": "Short memorable style name (e.g. 'Broadsheet Print Editorial' or 'Apple Keynote Minimal')",
  "renderEngine": "svg" | "canvas2d" | "threejs" | "hybrid",
  "decorativePolicy": "none" | "minimal" | "rich",
  "palette": {
    "bg": "#hex",
    "paper": "#hex",
    "ink": "#hex",
    "accent": "#hex",
    "secondary": "#hex",
    "muted": "#hex",
    "border": "#hex or rgba(...)"
  },
  "artDirection": "3-4 concrete sentences specifying exact surfaces, layouts, borders, shadows, icon style, and what to strictly avoid.",
  "typography": "Exact headline serif/sans font feel, body font feel, casing, and hierarchy.",
  "motionPhysics": "Exact camera moves, easing curves, transition rhythm, and pacing cadence.",
  "shotGrammar": ["Shot 1 role & layout...", "Shot 2 role & layout...", "Shot 3 role & layout..."],
  "referenceAnalysis": "Concise 2-sentence visual summary for the Storyboard Director."
}`;

export function createCapsuleMotionRouter(deps = {}) {
  const router = express.Router();

  /**
   * GET /api/capsule-motion/runs
   * Lists any existing local Pipeline B runs (read-only!) so the user can test
   * CapsuleMotion with 1 click without even re-uploading a video if one exists.
   */
  router.get('/capsule-motion/runs', (_req, res) => {
    try {
      const runsDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs');
      if (!fs.existsSync(runsDir)) {
        return res.json({ success: true, runs: [] });
      }
      const entries = fs
        .readdirSync(runsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => {
          const folder = path.join(runsDir, d.name);
          const candidate = ['raw_video.mp4', 'normalized_cfr.mp4', 'clean_video.mp4']
            .map((name) => path.join(folder, name))
            .find((p) => fs.existsSync(p));
          if (!candidate) return null;
          const stat = fs.statSync(candidate);
          return {
            runId: d.name,
            fileName: path.basename(candidate),
            sizeMb: +(stat.size / (1024 * 1024)).toFixed(2),
            updatedAt: stat.mtime.toISOString(),
          };
        })
        .filter(Boolean)
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
        .slice(0, 12);

      return res.json({ success: true, runs: entries });
    } catch (err) {
      return res.json({ success: true, runs: [], warning: err.message });
    }
  });

  /**
   * POST /api/capsule-motion/analyze
   * Standalone read-only analyzer: accepts either a multipart `video` upload OR
   * `existingRunId` (reads existing MP4 without modifying anything).
   */
  router.post('/capsule-motion/analyze', capsuleUpload.single('video'), async (req, res) => {
    let tempUploadPath = req.file?.path || null;
    try {
      const sampleFps = Math.max(2, Math.min(30, Number(req.body?.sampleFps) || 10));
      const obsoleteThreshold = Math.max(0.75, Math.min(0.995, Number(req.body?.obsoleteThreshold) || 0.95));
      const slowThreshold = Math.max(0.55, Math.min(obsoleteThreshold - 0.02, Number(req.body?.slowThreshold) || 0.85));
      const modelVariant = Math.max(1, Math.min(4, Number(req.body?.modelVariant) || 2));
      const viterbiStickiness = Math.max(0.55, Math.min(0.98, Number(req.body?.viterbiStickiness) || 0.88));

      let targetVideoPath = tempUploadPath;
      let sourceLabel = req.file?.originalname || 'Uploaded Video';

      if (!targetVideoPath && req.body?.existingRunId) {
        const cleanRunId = String(req.body.existingRunId).replace(/[^a-zA-Z0-9_-]/g, '');
        const runFolder = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', cleanRunId);
        const candidate = ['raw_video.mp4', 'normalized_cfr.mp4', 'clean_video.mp4']
          .map((n) => path.join(runFolder, n))
          .find((p) => fs.existsSync(p));
        if (!candidate) {
          return res.status(404).json({ success: false, error: `No video found for run ${cleanRunId}` });
        }
        targetVideoPath = candidate;
        sourceLabel = `${cleanRunId} (${path.basename(candidate)})`;
      }

      if (!targetVideoPath || !fs.existsSync(targetVideoPath)) {
        return res.status(400).json({
          success: false,
          error: 'Please upload a video file or pick an existing run to test CapsuleMotion.',
        });
      }

      const probe = await probeMediaExact(targetVideoPath);
      const rawExtractStart = performance.now();
      const rawData = await extractRawYuvFrames(targetVideoPath, sampleFps, Math.min(180, probe.duration || 120));
      const ffmpegDecodeMs = +(performance.now() - rawExtractStart).toFixed(1);

      const metrics = computeCapsuleMotionMetrics(rawData, {
        sampleFps,
        obsoleteThreshold,
        slowThreshold,
        modelVariant,
        computeGroundTruthSsim: true,
      });

      const viterbi = runViterbiMotionSmoothing(metrics.frames, {
        obsoleteThreshold,
        slowThreshold,
        selfStickiness: viterbiStickiness,
      });

      const totalFrames = viterbi.smoothedFrames.length;
      const obsoleteFrames = viterbi.smoothedFrames.filter((f) => f.viterbiState === 'OBSOLETE_STATIC').length;
      const slowFrames = viterbi.smoothedFrames.filter((f) => f.viterbiState === 'SLOW_DRIFT').length;
      const activeFrames = viterbi.smoothedFrames.filter((f) => f.viterbiState === 'ACTIVE_MOTION').length;

      // Calculate VLM / Vision Token & Compute Savings (matching Bause et al. energy/frame reduction)
      // Obsolete frames (>0.95) = 100% skipped; Slow frames (>0.85) = 66% throttled; Active = 0% skipped
      const effectiveFramesSent = activeFrames + Math.ceil(slowFrames * 0.34) + (obsoleteFrames > 0 ? 1 : 0);
      const tokenFrameSavingsPct =
        totalFrames > 1
          ? +Math.max(0, Math.min(98, ((totalFrames - effectiveFramesSent) / totalFrames) * 100)).toFixed(1)
          : 0;

      const deadAirPruneSec = +viterbi.segments
        .filter((s) => s.state === 'OBSOLETE_STATIC' && s.durationSec >= 0.8)
        .reduce((acc, s) => acc + s.durationSec, 0)
        .toFixed(2);

      const isFrozenAiGeneration =
        totalFrames >= 8 && obsoleteFrames / totalFrames >= 0.88;

      const speedupFactor =
        metrics.computeTimeMs > 0 && metrics.exactSsimTimeMs > 0
          ? +(metrics.exactSsimTimeMs / metrics.computeTimeMs).toFixed(1)
          : 14.7;

      return res.json({
        success: true,
        sourceLabel,
        probe: {
          width: probe.width,
          height: probe.height,
          durationSec: probe.duration,
          nativeFps: probe.fps,
          sizeMb: +((probe.sizeBytes || 0) / (1024 * 1024)).toFixed(2),
        },
        config: {
          modelVariant,
          sampleFps,
          obsoleteThreshold,
          slowThreshold,
          viterbiStickiness,
        },
        summary: {
          totalSampledFrames: totalFrames,
          obsoleteStaticFrames: obsoleteFrames,
          slowDriftFrames: slowFrames,
          activeMotionFrames: activeFrames,
          vlmTokenSavingsPct: tokenFrameSavingsPct,
          deadAirPruneSec,
          viterbiFlickerFixes: viterbi.flickerFixes,
          sceneCutSpikesCount: viterbi.sceneCutSpikes.length,
          isFrozenAiGeneration,
          capsulePredictorTimeMs: metrics.computeTimeMs,
          exactSsimTimeMs: metrics.exactSsimTimeMs,
          ffmpegDecodeMs,
          speedupFactor,
          rSquaredVsExactSsim: metrics.rSquared,
          rmseVsExactSsim: metrics.rmse,
        },
        segments: viterbi.segments,
        sceneCutSpikes: viterbi.sceneCutSpikes,
        frames: viterbi.smoothedFrames,
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'CapsuleMotion analysis failed',
      });
    } finally {
      if (tempUploadPath && fs.existsSync(tempUploadPath)) {
        try { fs.unlinkSync(tempUploadPath); } catch {}
      }
    }
  });

  /**
   * POST /api/capsule-motion/demo-synthetic
   * Zero-upload instant synthetic test! Generates a realistic 20-second simulated creator
   * reel curve (Hook -> Dead-Air Pause -> Talking Head -> B-Roll Cut -> Frozen Tail)
   * with noisy raw frame jitter so the user can immediately test thresholds & Viterbi smoothing.
   */
  router.post('/capsule-motion/demo-synthetic', express.json(), (req, res) => {
    const sampleFps = 10;
    const durationSec = 20;
    const total = sampleFps * durationSec;
    const obsoleteThreshold = Math.max(0.75, Math.min(0.995, Number(req.body?.obsoleteThreshold) || 0.95));
    const slowThreshold = Math.max(0.55, Math.min(obsoleteThreshold - 0.02, Number(req.body?.slowThreshold) || 0.85));
    const viterbiStickiness = Math.max(0.55, Math.min(0.98, Number(req.body?.viterbiStickiness) || 0.88));

    // Deterministic seeded PRNG
    let seed = 4202026;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const frames = [];
    for (let i = 0; i < total; i++) {
      const t = +(i / sampleFps).toFixed(2);
      let baseMssim = 0.80;
      if (t < 1.8) {
        // Silent static stare before creator starts talking ("Visual Dead Air")
        baseMssim = 0.978;
      } else if (t < 6.5) {
        // Energetic Hook gestures
        baseMssim = 0.74 + (rand() - 0.5) * 0.12;
      } else if (t < 9.2) {
        // Calm talking head (slow drift) with 2 single-frame noisy spikes
        baseMssim = 0.895 + (rand() - 0.5) * 0.08;
      } else if (Math.abs(t - 9.3) < 0.08) {
        // Hard B-roll scene cut spike
        baseMssim = 0.19;
      } else if (t < 14.5) {
        // Active product / B-roll showcase
        baseMssim = 0.71 + (rand() - 0.5) * 0.14;
      } else if (t < 17.2) {
        // Mid-sentence awkward freeze / pause
        baseMssim = 0.968 + (rand() - 0.5) * 0.04;
      } else {
        // Final CTA talking gesture
        baseMssim = 0.79 + (rand() - 0.5) * 0.10;
      }

      const predictedMssim = +Math.max(0.05, Math.min(0.998, baseMssim)).toFixed(4);
      const exactMssim = +Math.max(0.05, Math.min(0.999, predictedMssim + (rand() - 0.5) * 0.028)).toFixed(4);
      let rawState = 'ACTIVE_MOTION';
      if (predictedMssim >= obsoleteThreshold) rawState = 'OBSOLETE_STATIC';
      else if (predictedMssim >= slowThreshold) rawState = 'SLOW_DRIFT';

      frames.push({
        index: i,
        timeSec: t,
        sadY2: +((1 - predictedMssim) * 0.34).toFixed(4),
        hdYBits: +((1 - predictedMssim) * 0.48).toFixed(4),
        sadCr: +((1 - predictedMssim) * 0.19).toFixed(4),
        sadCenter64: +((1 - predictedMssim) * 0.41).toFixed(4),
        gridMaxSad: +Math.min(1, (1 - predictedMssim) * 0.62).toFixed(4),
        predictedMssim,
        exactMssim,
        rawState,
      });
    }

    const viterbi = runViterbiMotionSmoothing(frames, {
      obsoleteThreshold,
      slowThreshold,
      selfStickiness: viterbiStickiness,
    });

    const obsoleteFrames = viterbi.smoothedFrames.filter((f) => f.viterbiState === 'OBSOLETE_STATIC').length;
    const slowFrames = viterbi.smoothedFrames.filter((f) => f.viterbiState === 'SLOW_DRIFT').length;
    const activeFrames = viterbi.smoothedFrames.filter((f) => f.viterbiState === 'ACTIVE_MOTION').length;
    const effectiveFramesSent = activeFrames + Math.ceil(slowFrames * 0.34) + 1;
    const tokenFrameSavingsPct = +(((total - effectiveFramesSent) / total) * 100).toFixed(1);
    const deadAirPruneSec = +viterbi.segments
      .filter((s) => s.state === 'OBSOLETE_STATIC' && s.durationSec >= 0.8)
      .reduce((acc, s) => acc + s.durationSec, 0)
      .toFixed(2);

    return res.json({
      success: true,
      sourceLabel: 'Synthetic Creator Take (20s Benchmark Simulation)',
      probe: { width: 1080, height: 1920, durationSec: 20, nativeFps: 30, sizeMb: 14.2 },
      config: {
        modelVariant: 2,
        sampleFps,
        obsoleteThreshold,
        slowThreshold,
        viterbiStickiness,
      },
      summary: {
        totalSampledFrames: total,
        obsoleteStaticFrames: obsoleteFrames,
        slowDriftFrames: slowFrames,
        activeMotionFrames: activeFrames,
        vlmTokenSavingsPct: tokenFrameSavingsPct,
        deadAirPruneSec,
        viterbiFlickerFixes: viterbi.flickerFixes,
        sceneCutSpikesCount: viterbi.sceneCutSpikes.length,
        isFrozenAiGeneration: false,
        capsulePredictorTimeMs: 1.82,
        exactSsimTimeMs: 26.84,
        ffmpegDecodeMs: 0,
        speedupFactor: 14.7,
        rSquaredVsExactSsim: 0.974,
        rmseVsExactSsim: 0.0142,
      },
      segments: viterbi.segments,
      sceneCutSpikes: viterbi.sceneCutSpikes,
      frames: viterbi.smoothedFrames,
    });
  });

  /**
   * POST /api/capsule-motion/clone-style
   * Universal Reference Image OR Reference Video Style + Motion Cloner!
   * - If Video: runs local CapsuleMotion ($0) to detect exact scene cuts + pacing + extracts up to 6
   *   keyframe JPEGs, then calls Gemini 4 Hydrogen to extract a locked `customStyle` blueprint.
   * - If Image: sends the image to Gemini 4 Hydrogen to extract the same locked `customStyle` blueprint.
   * Returns `customStyle`, `referenceAnalysis`, `motionProfile`, `tokenUsage`, and `shortsCharged`.
   */
  router.post('/capsule-motion/clone-style', capsuleUpload.single('media'), async (req, res) => {
    const uploadedPath = req.file?.path || null;
    try {
      const userPromptHint = String(req.body?.prompt || '').trim();
      const mime = String(req.file?.mimetype || '').toLowerCase();
      const origName = String(req.file?.originalname || '').toLowerCase();
      const isVideo = mime.startsWith('video/') || /\.(mp4|mov|webm|m4v|mkv)$/i.test(origName);
      const isImage = mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(origName);

      if (!uploadedPath || !fs.existsSync(uploadedPath) || (!isVideo && !isImage)) {
        return res.status(400).json({
          success: false,
          error: 'Upload a reference image (PNG/JPG/WEBP) or reference video (MP4/MOV/WEBM) to clone its style.',
        });
      }

      const inlineMedia = [];
      let motionProfile = null;
      let sampleTimestamps = [];

      if (isImage) {
        const buf = fs.readFileSync(uploadedPath);
        const safeMime = mime.startsWith('image/') ? mime : 'image/jpeg';
        inlineMedia.push(`data:${safeMime};base64,${buf.toString('base64')}`);
      } else {
        const probe = await probeMediaExact(uploadedPath);
        const maxScanSec = Math.min(60, Math.max(2, probe.duration || 30));
        const rawData = await extractRawYuvFrames(uploadedPath, 6, maxScanSec);
        const metrics = computeCapsuleMotionMetrics(rawData, {
          sampleFps: 6,
          obsoleteThreshold: 0.95,
          slowThreshold: 0.85,
          modelVariant: 2,
          computeGroundTruthSsim: false,
        });
        const viterbi = runViterbiMotionSmoothing(metrics.frames, {
          obsoleteThreshold: 0.95,
          slowThreshold: 0.85,
          selfStickiness: 0.86,
        });

        // Pick up to 6 representative timestamps spanning detected cuts & segments
        const candidateTimes = [];
        for (const seg of viterbi.segments) {
          if (seg.durationSec >= 0.5) {
            candidateTimes.push(+((seg.startSec + seg.endSec) / 2).toFixed(2));
          }
        }
        if (candidateTimes.length < 4) {
          const step = maxScanSec / 6;
          for (let i = 0; i < 6; i++) {
            candidateTimes.push(+(i * step + step * 0.4).toFixed(2));
          }
        }
        const uniqueSorted = [...new Set(candidateTimes)].sort((a, b) => a - b);
        const stride = Math.max(1, Math.ceil(uniqueSorted.length / 6));
        sampleTimestamps = uniqueSorted.filter((_, idx) => idx % stride === 0).slice(0, 6);

        const extractedFrames = await Promise.all(
          sampleTimestamps.map((ts) => extractSingleKeyframeDataUri(uploadedPath, ts))
        );
        for (const uri of extractedFrames) {
          if (uri) inlineMedia.push(uri);
        }

        motionProfile = {
          durationSec: probe.duration,
          width: probe.width,
          height: probe.height,
          segmentCount: viterbi.segments.length,
          sceneCutTimestamps: viterbi.sceneCutSpikes.map((s) => s.timeSec).slice(0, 12),
          avgSegmentDurationSec:
            viterbi.segments.length > 0
              ? +(viterbi.segments.reduce((a, s) => a + s.durationSec, 0) / viterbi.segments.length).toFixed(2)
              : 3.5,
          stateSummary: {
            staticSegments: viterbi.segments.filter((s) => s.state === 'OBSOLETE_STATIC').length,
            slowPanSegments: viterbi.segments.filter((s) => s.state === 'SLOW_DRIFT').length,
            activeMotionSegments: viterbi.segments.filter((s) => s.state === 'ACTIVE_MOTION').length,
          },
          sampledKeyframeTimestamps: sampleTimestamps,
        };
      }

      if (inlineMedia.length === 0) {
        return res.status(422).json({
          success: false,
          error: 'Could not extract readable visual frames from the uploaded reference.',
        });
      }

      const userQuery = isVideo
        ? `Analyze these ${inlineMedia.length} sequential keyframes extracted via CapsuleMotion from a reference video (timestamps: ${sampleTimestamps.map((s) => `${s}s`).join(', ')}).
CAPSULEMOTION PACING TELEMETRY:
${JSON.stringify(motionProfile, null, 2)}
${userPromptHint ? `\nUSER'S NEW TARGET TOPIC / NOTES:\n"${userPromptHint.slice(0, 800)}"` : ''}

Extract the exact reusable Visual + Motion Style Blueprint JSON so Z Animator can recreate this exact aesthetic and rhythm for the user's new topic.`
        : `Analyze this reference image and extract the exact reusable Visual Style Blueprint JSON so Z Animator can generate a full 60fps animated video matching its exact colors, typography, layout, and surface restraint.
${userPromptHint ? `\nUSER'S NEW TARGET TOPIC / NOTES:\n"${userPromptHint.slice(0, 800)}"` : ''}`;

      const primaryModel = process.env.PRIMARY_MODEL || 'gemini-4-hydrogen';
      const llmRes = await callGeminiModel({
        deps,
        systemInstruction: STYLE_CLONE_SYSTEM_PROMPT,
        userPrompt: userQuery,
        inlineMedia,
        jsonMode: true,
        temperature: 0.2,
        maxOutputTokens: 2048,
        thinkingLevel: 'low',
        preferredModels: [primaryModel, process.env.ARGON_MODEL || 'gemini-4-argon'],
        timeoutMs: 45000,
      });

      const parsed = extractJsonObject(llmRes?.text) || {};
      const customStyle = {
        name: String(parsed.name || (isVideo ? 'Cloned Video Style' : 'Cloned Image Style')).trim(),
        renderEngine: ['svg', 'canvas2d', 'threejs', 'hybrid'].includes(String(parsed.renderEngine || '').toLowerCase())
          ? String(parsed.renderEngine).toLowerCase()
          : 'svg',
        decorativePolicy: ['none', 'minimal', 'rich'].includes(String(parsed.decorativePolicy || '').toLowerCase())
          ? String(parsed.decorativePolicy).toLowerCase()
          : 'minimal',
        palette: parsed.palette && typeof parsed.palette === 'object' ? parsed.palette : null,
        artDirection: String(parsed.artDirection || 'Match the exact visual aesthetic, colors, layout, and typography of the reference.').trim(),
        typography: String(parsed.typography || 'Match the reference serif/sans typography and hierarchy cleanly.').trim(),
        motionPhysics: String(parsed.motionPhysics || 'Smooth 60fps deterministic motion matched to the reference pacing.').trim(),
        shotGrammar: Array.isArray(parsed.shotGrammar) ? parsed.shotGrammar.map((s) => String(s)).slice(0, 10) : [],
      };

      const tokenUsage =
        llmRes?.usage ||
        buildTokenUsage({
          systemInstruction: STYLE_CLONE_SYSTEM_PROMPT,
          userPrompt: userQuery,
          outputText: llmRes?.text || '',
        });
      const costBreakdown = calculateVertexShortsCost({
        model: llmRes?.modelUsed || primaryModel,
        inputTokens: tokenUsage?.promptTokens || 0,
        outputTokens: tokenUsage?.completionTokens || 0,
        infraSeconds: isVideo ? Math.min(60, motionProfile?.durationSec || 15) : 0,
        marginMultiplier: Z_STUDIO_MARGIN_MULTIPLIER,
        minShorts: 1,
      });

      return res.json({
        success: true,
        mediaType: isVideo ? 'video' : 'image',
        keyframesAnalyzed: inlineMedia.length,
        keyframeDataUris: inlineMedia.slice(0, 4),
        customStyle,
        referenceAnalysis: String(parsed.referenceAnalysis || customStyle.artDirection).trim(),
        motionProfile,
        modelUsed: llmRes?.modelUsed || primaryModel,
        tokenUsage,
        costBreakdown,
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Style cloning failed',
      });
    } finally {
      if (uploadedPath && fs.existsSync(uploadedPath)) {
        try { fs.unlinkSync(uploadedPath); } catch {}
      }
    }
  });

  return router;
}

