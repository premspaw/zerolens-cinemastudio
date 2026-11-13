import { FilesetResolver, PoseLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";

export interface FullBodyAnalysis {
  detected: boolean;
  isFullBody: boolean;
  isUpperBody: boolean;
  isCentered: boolean;
  isReadyToRecord: boolean; // TRUE when user is centered, standing in frame at 6-8ft, stable
  isHandWave: boolean; // Open hand raised above shoulder for hands-free action trigger
  shoulderSpan: number;
  bodyZone: "full_body" | "standing_3_4" | "upper_body" | "close_up" | "out_of_frame";
  headRoom: "good" | "too_high" | "too_low";
  horizontal: "center" | "step_left" | "step_right";
  distance: "good" | "step_back" | "step_closer";
  posture: "good" | "unlevel_shoulders";
  gesture: "hands_raised" | "left_raised" | "right_raised" | "neutral";
  summary: string;
  voiceCue: string;
  confidence: number;
}

// MediaPipe 33 Landmark Connections for Full Body
export const POSE_CONNECTIONS: [number, number][] = [
  // Head
  [0, 1], [1, 2], [2, 3], [3, 7],
  [0, 4], [4, 5], [5, 6], [6, 8],
  [9, 10],
  // Torso
  [11, 12], [11, 23], [12, 24], [23, 24],
  // Left Arm
  [11, 13], [13, 15], [15, 17], [15, 19], [15, 21],
  // Right Arm
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22],
  // Left Leg
  [23, 25], [25, 27], [27, 29], [29, 31], [27, 31],
  // Right Leg
  [24, 26], [26, 28], [28, 30], [30, 32], [28, 32],
];

let landmarkerPromise: Promise<PoseLandmarker | null> | null = null;

export async function getPoseLandmarker(): Promise<PoseLandmarker | null> {
  if (landmarkerPromise) return landmarkerPromise;

  landmarkerPromise = (async () => {
    try {
      // 1. Try local bundled WASM, fallback to CDN
      let vision;
      try {
        vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      } catch {
        vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm"
        );
      }

      // 2. Try local model, fallback to Google Cloud Storage model
      let landmarker: PoseLandmarker;
      try {
        landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "/mediapipe/pose_landmarker_lite.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      } catch {
        landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
          },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      }
      return landmarker;
    } catch (err) {
      console.warn("[PoseTracker] MediaPipe failed to initialize:", err);
      return null;
    }
  })();

  return landmarkerPromise;
}

export function analyzeFullBody(landmarks: NormalizedLandmark[], isMirrored = true): FullBodyAnalysis {
  if (!landmarks || landmarks.length < 33) {
    return {
      detected: false,
      isFullBody: false,
      isUpperBody: false,
      isCentered: false,
      isReadyToRecord: false,
      isHandWave: false,
      shoulderSpan: 0,
      bodyZone: "out_of_frame",
      headRoom: "good",
      horizontal: "center",
      distance: "step_back",
      posture: "good",
      gesture: "neutral",
      summary: "Step into the camera frame",
      voiceCue: "Step into frame so I can direct you.",
      confidence: 0,
    };
  }

  const nose = landmarks[0];
  const lShoulder = landmarks[11];
  const rShoulder = landmarks[12];
  const lWrist = landmarks[15];
  const rWrist = landmarks[16];
  const lHip = landmarks[23];
  const rHip = landmarks[24];
  const lKnee = landmarks[25];
  const rKnee = landmarks[26];
  const lAnkle = landmarks[27];
  const rAnkle = landmarks[28];
  const lFoot = landmarks[31];
  const rFoot = landmarks[32];

  const vis = (lm?: NormalizedLandmark) => (lm?.visibility ?? 1);
  const headVis = vis(nose) > 0.45;
  const shouldersVis = vis(lShoulder) > 0.45 && vis(rShoulder) > 0.45;
  const hipsVis = vis(lHip) > 0.35 && vis(rHip) > 0.35;
  const kneesVis = vis(lKnee) > 0.35 || vis(rKnee) > 0.35;
  const anklesVis =
    (vis(lAnkle) > 0.35 && lAnkle.y < 0.99) ||
    (vis(rAnkle) > 0.35 && rAnkle.y < 0.99) ||
    vis(lFoot) > 0.35 ||
    vis(rFoot) > 0.35;

  // Shoulder span in normalized 9:16 coordinates
  // At 6-8 feet away in portrait: shoulderSpan is between ~0.14 and ~0.34
  // If user is too close (< 3 feet): shoulderSpan > 0.40
  // If user is too far (> 14 feet): shoulderSpan < 0.10
  const shoulderSpan = Math.abs(lShoulder.x - rShoulder.x);

  // Horizontal Centering
  const midX = (lShoulder.x + rShoulder.x) / 2;
  let horizontal: "center" | "step_left" | "step_right" = "center";
  if (midX < 0.36) {
    horizontal = isMirrored ? "step_right" : "step_left";
  } else if (midX > 0.64) {
    horizontal = isMirrored ? "step_left" : "step_right";
  }
  const isCentered = horizontal === "center";

  // Standing Distance at 6-8 feet
  let distance: "good" | "step_back" | "step_closer" = "good";
  if (shoulderSpan > 0.42) {
    // Only tell user to step back if they are actually standing right in front of the lens!
    distance = "step_back";
  } else if (shoulderSpan < 0.09) {
    distance = "step_closer";
  } else {
    // Shoulder span between 0.09 and 0.42 is the gold standard 6-8 foot range
    distance = "good";
  }

  // Determine Body Zone
  let bodyZone: FullBodyAnalysis["bodyZone"] = "out_of_frame";
  let isFullBody = false;
  let isUpperBody = false;

  if (headVis && shouldersVis) {
    if (anklesVis && kneesVis && hipsVis) {
      bodyZone = "full_body";
      isFullBody = true;
      isUpperBody = true;
    } else if (kneesVis && hipsVis) {
      // 3/4 standing: user is 6-8 feet away, phone camera cropped ankles or tilted
      bodyZone = "standing_3_4";
      isFullBody = true;
      isUpperBody = true;
    } else if (hipsVis) {
      bodyZone = "upper_body";
      isFullBody = false;
      isUpperBody = true;
    } else {
      bodyZone = "close_up";
      isFullBody = false;
      isUpperBody = false;
    }
  }

  // Headroom
  let headRoom: "good" | "too_high" | "too_low" = "good";
  if (nose.y < 0.04) headRoom = "too_high";
  else if (nose.y > 0.38) headRoom = "too_low";

  // Posture: Shoulder level check
  let posture: "good" | "unlevel_shoulders" = "good";
  if (Math.abs(lShoulder.y - rShoulder.y) > 0.09) {
    posture = "unlevel_shoulders";
  }

  // Gestures: Hands raised / Wave (Hands-free trigger from 8 feet)
  let gesture: "hands_raised" | "left_raised" | "right_raised" | "neutral" = "neutral";
  const leftHandUp = vis(lWrist) > 0.35 && lWrist.y < lShoulder.y;
  const rightHandUp = vis(rWrist) > 0.35 && rWrist.y < rShoulder.y;
  const isHandWave = leftHandUp || rightHandUp;

  if (leftHandUp && rightHandUp) gesture = "hands_raised";
  else if (leftHandUp) gesture = isMirrored ? "right_raised" : "left_raised";
  else if (rightHandUp) gesture = isMirrored ? "left_raised" : "right_raised";

  // Ready To Record: User is framed, centered, at good distance, upright
  const isReadyToRecord =
    headVis &&
    shouldersVis &&
    isCentered &&
    distance === "good" &&
    headRoom === "good" &&
    posture === "good" &&
    (isFullBody || bodyZone === "standing_3_4" || (bodyZone === "upper_body" && shoulderSpan <= 0.32));

  // Build Voice Cue and Summary
  let summary = "Framing Locked · Ready";
  let voiceCue = "Framing locked! Stand by.";

  if (!isCentered) {
    const dir = horizontal === "step_left" ? "left" : "right";
    summary = `Step slightly ${dir}`;
    voiceCue = `Take half a step to your ${dir}.`;
  } else if (distance === "step_back") {
    summary = "Step back 2 steps";
    voiceCue = "Step back two steps into your 6 to 8 foot spot.";
  } else if (distance === "step_closer") {
    summary = "Step slightly closer";
    voiceCue = "Step one step closer to the camera.";
  } else if (headRoom === "too_high") {
    summary = "Tilt camera up slightly";
    voiceCue = "Tilt the camera up slightly for more headroom.";
  } else if (headRoom === "too_low") {
    summary = "Tilt camera down";
    voiceCue = "Tilt the camera down slightly.";
  } else if (posture === "unlevel_shoulders") {
    summary = "Level your shoulders";
    voiceCue = "Straighten your shoulders and stand tall.";
  } else if (isReadyToRecord) {
    summary = "Framing Locked · Ready";
    voiceCue = "Framing locked. Looking great.";
  } else if (isHandWave) {
    summary = "Gesture detected";
    voiceCue = "Hand raised. Stand by for action.";
  }

  return {
    detected: true,
    isFullBody,
    isUpperBody,
    isCentered,
    isReadyToRecord,
    isHandWave,
    shoulderSpan,
    bodyZone,
    headRoom,
    horizontal,
    distance,
    posture,
    gesture,
    summary,
    voiceCue,
    confidence: isFullBody ? 0.95 : isUpperBody ? 0.8 : 0.5,
  };
}

export function drawFullBodySkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  width: number,
  height: number,
  analysis: FullBodyAnalysis
) {
  ctx.clearRect(0, 0, width, height);
  if (!landmarks || landmarks.length < 33) return;

  const colorPrimary = analysis.isReadyToRecord ? "#D5FF40" : "#00E5FF";
  const colorJoint = "#FFFFFF";

  ctx.save();

  // Subtle Center Guideline (Top and Bottom Ticks)
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.beginPath();
  ctx.moveTo(width / 2, 8);
  ctx.lineTo(width / 2, 28);
  ctx.moveTo(width / 2, height - 28);
  ctx.lineTo(width / 2, height - 8);
  ctx.stroke();

  // 1. Draw glowing connections
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = colorPrimary;
  ctx.shadowBlur = analysis.isReadyToRecord ? 12 : 6;
  ctx.strokeStyle = colorPrimary;

  for (const [startIdx, endIdx] of POSE_CONNECTIONS) {
    const p1 = landmarks[startIdx];
    const p2 = landmarks[endIdx];
    if (!p1 || !p2) continue;
    if ((p1.visibility ?? 1) < 0.35 || (p2.visibility ?? 1) < 0.35) continue;

    ctx.beginPath();
    ctx.moveTo(p1.x * width, p1.y * height);
    ctx.lineTo(p2.x * width, p2.y * height);
    ctx.stroke();
  }

  // 2. Draw key joints
  for (let i = 0; i < landmarks.length; i++) {
    const p = landmarks[i];
    if (!p || (p.visibility ?? 1) < 0.35) continue;
    const isMajorJoint = [0, 11, 12, 15, 16, 23, 24, 25, 26, 27, 28].includes(i);
    const radius = isMajorJoint ? 4.5 : 2.5;

    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, radius, 0, 2 * Math.PI);
    ctx.fillStyle = isMajorJoint ? colorJoint : colorPrimary;
    ctx.shadowBlur = isMajorJoint ? 10 : 4;
    ctx.fill();
  }

  // 3. Draw Full Body Bounding Bracket Box
  let minX = 1, minY = 1, maxX = 0, maxY = 0;
  for (const p of landmarks) {
    if ((p.visibility ?? 1) < 0.35) continue;
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }

  if (maxX > minX && maxY > minY) {
    const padX = 20;
    const padY = 24;
    const left = Math.max(12, minX * width - padX);
    const top = Math.max(12, minY * height - padY);
    const right = Math.min(width - 12, maxX * width + padX);
    const bottom = Math.min(height - 12, maxY * height + padY);
    const bracketLen = 24;

    ctx.lineWidth = analysis.isReadyToRecord ? 3 : 2;
    ctx.strokeStyle = analysis.isReadyToRecord ? "#D5FF40" : "#00E5FF";
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = analysis.isReadyToRecord ? 10 : 5;

    // Top-Left bracket
    ctx.beginPath();
    ctx.moveTo(left, top + bracketLen);
    ctx.lineTo(left, top);
    ctx.lineTo(left + bracketLen, top);
    ctx.stroke();

    // Top-Right bracket
    ctx.beginPath();
    ctx.moveTo(right - bracketLen, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, top + bracketLen);
    ctx.stroke();

    // Bottom-Left bracket
    ctx.beginPath();
    ctx.moveTo(left, bottom - bracketLen);
    ctx.lineTo(left, bottom);
    ctx.lineTo(left + bracketLen, bottom);
    ctx.stroke();

    // Bottom-Right bracket
    ctx.beginPath();
    ctx.moveTo(right - bracketLen, bottom);
    ctx.lineTo(right, bottom);
    ctx.lineTo(right, bottom - bracketLen);
    ctx.stroke();
  }

  ctx.restore();
}
