export interface NormalizedPoint {
  x: number;
  y: number;
  z?: number;
}

export interface BlendshapeCategory {
  categoryName: string;
  score: number;
}

export interface LumaReading {
  face: number;
  frame: number;
}

export interface HeadPoseDegrees {
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
}

export interface FramingCueOptions {
  facialMatrix?: number[] | Float32Array | null;
  faceBlendshapes?: BlendshapeCategory[] | null;
}

export interface FramingCueResult {
  key: string;
  say: string;
  metrics?: {
    faceH: number;
    cx: number;
    eyeY: number;
    yawDeg: number;
    pitchDeg: number;
    rollDeg: number;
    faceLuma: number;
    frameLuma: number;
    lookingAway: boolean;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Extracts 3D head pose angles (in degrees) from MediaPipe's 4x4 facial
 * transformation matrix (column-major affine rotation block).
 */
export function extractHeadPoseDegrees(
  m?: number[] | Float32Array | null
): HeadPoseDegrees | null {
  if (!m || m.length < 11) return null;
  // Column-major 4x4: col0=[0,1,2], col1=[4,5,6], col2=[8,9,10]
  const r01 = m[4];
  const r11 = m[5];
  const r20 = m[2];
  const r21 = m[6];
  const r22 = m[10];

  const pitchDeg = (Math.asin(-clamp(r21, -1, 1)) * 180) / Math.PI;
  const yawDeg = (Math.atan2(r20, r22) * 180) / Math.PI;
  const rollDeg = (Math.atan2(r01, r11) * 180) / Math.PI;

  if (!Number.isFinite(yawDeg) || !Number.isFinite(pitchDeg) || !Number.isFinite(rollDeg)) {
    return null;
  }
  return { yawDeg, pitchDeg, rollDeg };
}

function isGazeOffLens(blendshapes?: BlendshapeCategory[] | null): boolean {
  if (!blendshapes || blendshapes.length === 0) return false;
  let lookLeft = 0;
  let lookRight = 0;
  let lookDown = 0;
  let lookUp = 0;
  let countLeft = 0;
  let countRight = 0;
  let countDown = 0;
  let countUp = 0;

  for (const b of blendshapes) {
    switch (b.categoryName) {
      case "eyeLookOutLeft":
      case "eyeLookInRight":
        lookLeft += b.score;
        countLeft++;
        break;
      case "eyeLookInLeft":
      case "eyeLookOutRight":
        lookRight += b.score;
        countRight++;
        break;
      case "eyeLookDownLeft":
      case "eyeLookDownRight":
        lookDown += b.score;
        countDown++;
        break;
      case "eyeLookUpLeft":
      case "eyeLookUpRight":
        lookUp += b.score;
        countUp++;
        break;
    }
  }

  const avgL = countLeft ? lookLeft / countLeft : 0;
  const avgR = countRight ? lookRight / countRight : 0;
  const avgD = countDown ? lookDown / countDown : 0;
  const avgU = countUp ? lookUp / countUp : 0;

  return avgL > 0.55 || avgR > 0.55 || avgD > 0.58 || avgU > 0.58;
}

/**
 * Fast local MediaPipe FaceLandmarker cue engine.
 * Landmarks MUST come from the raw (unflipped) video frame.
 * First failing check wins, so the director gives one concrete cue at a time.
 */
export function framingCue(
  lm: NormalizedPoint[] | null,
  luma: LumaReading,
  opts?: FramingCueOptions
): FramingCueResult {
  if (!lm || lm.length < 455) {
    return { key: "noface", say: "I can't see you. Hold the phone at eye level." };
  }

  const faceH = lm[152].y - lm[10].y; // forehead to chin, 0..1
  let minX = 1;
  let maxX = 0;
  for (let i = 0; i < lm.length; i++) {
    const px = lm[i].x;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
  }
  const cx = (minX + maxX) / 2;
  const eyeY = (lm[33].y + lm[263].y) / 2;
  const faceW = Math.max(0.01, lm[454].x - lm[234].x);
  const yaw2d = (lm[1].x - lm[234].x) / faceW - 0.5; // 0 = facing straight

  const pose3d = extractHeadPoseDegrees(opts?.facialMatrix);
  const yawDeg = pose3d ? pose3d.yawDeg : yaw2d * 90;
  const pitchDeg = pose3d ? pose3d.pitchDeg : 0;
  const rollDeg = pose3d ? pose3d.rollDeg : 0;
  const lookingAway = isGazeOffLens(opts?.faceBlendshapes);

  const metrics = {
    faceH,
    cx,
    eyeY,
    yawDeg,
    pitchDeg,
    rollDeg,
    faceLuma: luma.face,
    frameLuma: luma.frame,
    lookingAway,
  };

  if (luma.face < 70) {
    return { key: "dark", say: "Too dark. Face a window or a light.", metrics };
  }
  if (luma.face < luma.frame * 0.6) {
    return {
      key: "backlit",
      say: "The light is behind you. Turn so it falls on your face.",
      metrics,
    };
  }
  if (faceH < 0.18) {
    return { key: "far", say: "Come a little closer.", metrics };
  }
  if (faceH > 0.32) {
    return { key: "near", say: "Move back a little.", metrics };
  }
  if (Math.abs(cx - 0.5) > 0.07) {
    const side = cx > 0.5 ? "right" : "left"; // raw frame: face on image-right means move to YOUR right
    return { key: `move-${side}`, say: `Move a little to your ${side}.`, metrics };
  }
  if (eyeY > 0.45) {
    return { key: "lower", say: "Lower the phone a little.", metrics };
  }
  if (eyeY < 0.28) {
    return { key: "raise", say: "Raise the phone a little.", metrics };
  }
  if (pose3d ? Math.abs(yawDeg) > 12 || Math.abs(pitchDeg) > 14 : Math.abs(yaw2d) > 0.08) {
    return { key: "straight", say: "Look straight at the lens.", metrics };
  }
  if (lookingAway) {
    return { key: "gaze", say: "Look straight into the camera lens.", metrics };
  }
  return { key: "ok", say: "", metrics };
}

/**
 * Computes average luminance (0..255) for the full frame and for the face bounding box.
 */
export function computeFaceAndFrameLuma(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  lm: NormalizedPoint[] | null
): LumaReading {
  const data = ctx.getImageData(0, 0, w, h).data;
  let frameSum = 0;
  let frameCount = 0;

  // Sample every 4th pixel for speed on mobile
  for (let i = 0; i < data.length; i += 16) {
    frameSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    frameCount++;
  }
  const frameLuma = frameCount ? frameSum / frameCount : 128;

  if (!lm || lm.length < 455) {
    return { face: frameLuma, frame: frameLuma };
  }

  const x0 = Math.max(0, Math.floor(Math.min(lm[234].x, lm[454].x) * w));
  const x1 = Math.min(w - 1, Math.ceil(Math.max(lm[234].x, lm[454].x) * w));
  const y0 = Math.max(0, Math.floor(lm[10].y * h));
  const y1 = Math.min(h - 1, Math.ceil(lm[152].y * h));

  let faceSum = 0;
  let faceCount = 0;
  for (let y = y0; y <= y1; y += 2) {
    for (let x = x0; x <= x1; x += 2) {
      const idx = (y * w + x) * 4;
      faceSum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      faceCount++;
    }
  }
  const faceLuma = faceCount ? faceSum / faceCount : frameLuma;
  return { face: faceLuma, frame: frameLuma };
}
