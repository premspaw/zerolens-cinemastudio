// Client-side MediaPipe FaceLandmarker framing sampler for ZeroEdits Edit Table.
// Samples evenly spaced frames across the active timeline inside a Web Worker
// so the Edit Assistant and Animation Director know exact headroom, chin clearance,
// and cutout suitability without ever sending raw video frames to an LLM.

export type FramingPlacement = "above_head" | "below_chin" | "behind_hero" | "fullscreen";
export type FramingType = "close_up" | "medium_closeup" | "wide" | "no_face";

export interface FramingSample {
  editSec: number;
  rawSec: number;
  faceDetected: boolean;
  faceTopPct: number | null;
  faceBottomPct: number | null;
  faceLeftPct: number | null;
  faceRightPct: number | null;
  faceCenterXPct: number | null;
  faceHeightPct: number | null;
  headroomPct: number | null;
  belowChinPct: number | null;
  recommendedPlacement: FramingPlacement;
}

export interface VideoFramingAnalysis {
  sampledCount: number;
  faceDetectedRatio: number;
  framingType: FramingType;
  avgHeadroomPct: number;
  avgBelowChinPct: number;
  avgFaceTopPct: number;
  avgFaceBottomPct: number;
  avgFaceCenterXPct: number;
  avgFaceHeightPct: number;
  recommendedPlacement: FramingPlacement;
  cutoutRecommended: boolean;
  safeZones: {
    aboveHead: boolean;
    belowChin: boolean;
    behindSpeaker: boolean;
    captionOverlapRisk: boolean;
  };
  summaryNote: string;
  samples: FramingSample[];
}

export interface ActiveClipTiming {
  editStart: number;
  editEnd: number;
  rawStart: number;
  rawEnd: number;
  playbackRate?: number;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function pickPlacementForFrame(
  headroomPct: number | null,
  belowChinPct: number | null,
  faceCenterXPct: number | null,
  faceHeightPct: number | null,
  captionsEnabled: boolean
): FramingPlacement {
  if (headroomPct === null || belowChinPct === null || faceHeightPct === null) {
    return "fullscreen";
  }
  if (headroomPct >= 20) {
    return "above_head";
  }
  const minBelowChin = captionsEnabled ? 42 : 26;
  if (belowChinPct >= minBelowChin) {
    return "below_chin";
  }
  const centered = faceCenterXPct !== null && faceCenterXPct >= 30 && faceCenterXPct <= 70;
  if (headroomPct >= 13 && centered && faceHeightPct <= 42) {
    return "behind_hero";
  }
  return "fullscreen";
}

export function computeFramingSampleFromLandmarks(
  landmarks: Array<{ x: number; y: number }> | null | undefined,
  editSec: number,
  rawSec: number,
  captionsEnabled: boolean
): FramingSample {
  if (!Array.isArray(landmarks) || landmarks.length < 10) {
    return {
      editSec: +editSec.toFixed(2),
      rawSec: +rawSec.toFixed(2),
      faceDetected: false,
      faceTopPct: null,
      faceBottomPct: null,
      faceLeftPct: null,
      faceRightPct: null,
      faceCenterXPct: null,
      faceHeightPct: null,
      headroomPct: null,
      belowChinPct: null,
      recommendedPlacement: "fullscreen",
    };
  }

  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;
  for (const pt of landmarks) {
    const x = clamp(Number(pt.x) || 0, 0, 1);
    const y = clamp(Number(pt.y) || 0, 0, 1);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const faceHeight = Math.max(0.02, maxY - minY);
  // MediaPipe face mesh ends at the forehead hairline; add ~22% for hair crown.
  const headTop = clamp(minY - faceHeight * 0.22, 0, 1);
  const faceTopPct = Math.round(headTop * 100);
  const faceBottomPct = Math.round(maxY * 100);
  const faceLeftPct = Math.round(minX * 100);
  const faceRightPct = Math.round(maxX * 100);
  const faceCenterXPct = Math.round(((minX + maxX) / 2) * 100);
  const faceHeightPct = Math.round(faceHeight * 100);
  const headroomPct = faceTopPct;
  const belowChinPct = Math.round(clamp(1 - maxY, 0, 1) * 100);

  return {
    editSec: +editSec.toFixed(2),
    rawSec: +rawSec.toFixed(2),
    faceDetected: true,
    faceTopPct,
    faceBottomPct,
    faceLeftPct,
    faceRightPct,
    faceCenterXPct,
    faceHeightPct,
    headroomPct,
    belowChinPct,
    recommendedPlacement: pickPlacementForFrame(
      headroomPct,
      belowChinPct,
      faceCenterXPct,
      faceHeightPct,
      captionsEnabled
    ),
  };
}

export function summarizeFramingSamples(
  samples: FramingSample[],
  captionsEnabled: boolean
): VideoFramingAnalysis {
  const detected = samples.filter((s) => s.faceDetected);
  const sampledCount = samples.length;
  const faceDetectedRatio = sampledCount > 0 ? +(detected.length / sampledCount).toFixed(2) : 0;

  if (detected.length === 0) {
    return {
      sampledCount,
      faceDetectedRatio: 0,
      framingType: "no_face",
      avgHeadroomPct: 0,
      avgBelowChinPct: 0,
      avgFaceTopPct: 0,
      avgFaceBottomPct: 0,
      avgFaceCenterXPct: 50,
      avgFaceHeightPct: 0,
      recommendedPlacement: "fullscreen",
      cutoutRecommended: false,
      safeZones: {
        aboveHead: true,
        belowChin: !captionsEnabled,
        behindSpeaker: false,
        captionOverlapRisk: false,
      },
      summaryNote: "No talking-head face detected in sampled frames; full-screen visuals and clean top callouts work best.",
      samples,
    };
  }

  const avg = (getter: (s: FramingSample) => number | null) =>
    Math.round(detected.reduce((sum, s) => sum + (getter(s) ?? 0), 0) / detected.length);

  const avgHeadroomPct = avg((s) => s.headroomPct);
  const avgBelowChinPct = avg((s) => s.belowChinPct);
  const avgFaceTopPct = avg((s) => s.faceTopPct);
  const avgFaceBottomPct = avg((s) => s.faceBottomPct);
  const avgFaceCenterXPct = avg((s) => s.faceCenterXPct);
  const avgFaceHeightPct = avg((s) => s.faceHeightPct);

  const framingType: FramingType =
    avgFaceHeightPct >= 34 || avgHeadroomPct < 12
      ? "close_up"
      : avgFaceHeightPct < 16
      ? "wide"
      : "medium_closeup";

  const aboveHead = avgHeadroomPct >= 20;
  const belowChin = avgBelowChinPct >= (captionsEnabled ? 42 : 26);
  const captionOverlapRisk = captionsEnabled && avgFaceBottomPct >= 68;
  const centered = avgFaceCenterXPct >= 28 && avgFaceCenterXPct <= 72;
  const cutoutRecommended =
    faceDetectedRatio >= 0.6 && centered && (avgHeadroomPct >= 12 || avgFaceHeightPct <= 38);

  const recommendedPlacement = pickPlacementForFrame(
    avgHeadroomPct,
    avgBelowChinPct,
    avgFaceCenterXPct,
    avgFaceHeightPct,
    captionsEnabled
  );

  let summaryNote = "";
  if (aboveHead) {
    summaryNote = `Generous headroom (${avgHeadroomPct}% clear above head, face ${avgFaceTopPct}%-${avgFaceBottomPct}%). Safe for above-head callouts${cutoutRecommended ? " or behind-speaker cutout titles" : ""}.`;
  } else if (belowChin) {
    summaryNote = `Tight headroom (${avgHeadroomPct}% above head) with ${avgBelowChinPct}% clear below chin. Place compact graphics below the chin and never over the face.`;
  } else if (recommendedPlacement === "behind_hero") {
    summaryNote = `Eye-level medium framing (${avgHeadroomPct}% headroom, ${avgBelowChinPct}% below chin). Use speaker cutout for behind-head titles or full-screen cutaways on key beats so the face stays clear.`;
  } else {
    summaryNote = `Close-up eye-to-eye framing (${avgHeadroomPct}% headroom, ${avgBelowChinPct}% below chin). Avoid floating cards over the face; use brief full-screen visual cutaways on explanation peaks.`;
  }

  return {
    sampledCount,
    faceDetectedRatio,
    framingType,
    avgHeadroomPct,
    avgBelowChinPct,
    avgFaceTopPct,
    avgFaceBottomPct,
    avgFaceCenterXPct,
    avgFaceHeightPct,
    recommendedPlacement,
    cutoutRecommended,
    safeZones: {
      aboveHead,
      belowChin,
      behindSpeaker: cutoutRecommended,
      captionOverlapRisk,
    },
    summaryNote,
    samples,
  };
}

function mapEditToRaw(editSec: number, activeClips: ActiveClipTiming[]): number {
  if (!activeClips.length) return editSec;
  for (const clip of activeClips) {
    if (editSec >= clip.editStart - 0.01 && editSec <= clip.editEnd + 0.01) {
      const rate = clip.playbackRate && clip.playbackRate > 0 ? clip.playbackRate : 1;
      const offset = Math.max(0, editSec - clip.editStart) * rate;
      return Math.min(clip.rawEnd, clip.rawStart + offset);
    }
  }
  const last = activeClips[activeClips.length - 1];
  return last ? last.rawStart : editSec;
}

async function waitForEvent(
  target: HTMLVideoElement,
  eventName: string,
  timeoutMs = 6000
): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const onDone = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };
    const onErr = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Video ${eventName} failed`));
    };
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Video ${eventName} timed out`));
    }, timeoutMs);
    const cleanup = () => {
      window.clearTimeout(timer);
      target.removeEventListener(eventName, onDone);
      target.removeEventListener("error", onErr);
    };
    target.addEventListener(eventName, onDone, { once: true });
    target.addEventListener("error", onErr, { once: true });
  });
}

async function captureVideoBitmap(video: HTMLVideoElement): Promise<ImageBitmap> {
  const vw = video.videoWidth || 360;
  const vh = video.videoHeight || 640;
  // Scale down to <= 360px wide for fast MediaPipe inference and low memory use.
  const scale = vw > 360 ? 360 / vw : 1;
  const w = Math.max(64, Math.round(vw * scale));
  const h = Math.max(64, Math.round(vh * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return createImageBitmap(video);
  }
  ctx.drawImage(video, 0, 0, w, h);
  return createImageBitmap(canvas);
}

/**
 * Samples 5-6 evenly spaced frames of the active Edit Table video using the local
 * MediaPipe FaceLandmarker Web Worker and returns compact framing measurements.
 */
export async function analyzeEditTableVideoFraming({
  videoUrl,
  totalEditDuration,
  activeClips,
  captionsEnabled,
  sampleCount = 6,
  signal,
}: {
  videoUrl: string;
  totalEditDuration: number;
  activeClips: ActiveClipTiming[];
  captionsEnabled: boolean;
  sampleCount?: number;
  signal?: AbortSignal;
}): Promise<VideoFramingAnalysis | null> {
  if (typeof window === "undefined" || typeof Worker === "undefined" || !videoUrl) {
    return null;
  }

  let worker: Worker | null = null;
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";
  video.src = videoUrl;

  try {
    if (signal?.aborted) return null;

    worker = new Worker(
      new URL("../../mobile-director/directorVision.worker.ts", import.meta.url),
      { type: "module" }
    );

    const initWorker = new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("MediaPipe init timeout")), 15000);
      const handler = (ev: MessageEvent) => {
        const msg = ev.data || {};
        if (msg.type === "INIT_DONE") {
          window.clearTimeout(timer);
          worker?.removeEventListener("message", handler);
          resolve();
        } else if (msg.type === "ERROR") {
          window.clearTimeout(timer);
          worker?.removeEventListener("message", handler);
          reject(new Error(msg.error || "MediaPipe init failed"));
        }
      };
      worker?.addEventListener("message", handler);
      worker?.postMessage({ type: "INIT", delegate: "GPU" });
    });

    const loadVideo =
      video.readyState >= 1 ? Promise.resolve() : waitForEvent(video, "loadedmetadata", 8000);

    await Promise.all([initWorker, loadVideo]);
    if (signal?.aborted) return null;

    const dur = Math.max(0.5, totalEditDuration || video.duration || 1);
    const count = Math.max(3, Math.min(8, sampleCount));
    const points: number[] = [];
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0.5 : 0.08 + (0.84 * i) / (count - 1);
      points.push(+(dur * frac).toFixed(2));
    }

    const samples: FramingSample[] = [];
    let lastTs = 0;

    for (const editSec of points) {
      if (signal?.aborted) return null;
      const rawSec = clamp(
        mapEditToRaw(editSec, activeClips),
        0,
        Math.max(0.05, (video.duration || dur) - 0.05)
      );

      if (Math.abs(video.currentTime - rawSec) > 0.04) {
        const seeked = waitForEvent(video, "seeked", 5000);
        video.currentTime = rawSec;
        await seeked.catch(() => {});
      }
      if (signal?.aborted) return null;

      let bitmap: ImageBitmap;
      try {
        bitmap = await captureVideoBitmap(video);
      } catch {
        continue;
      }

      const timestampMs = Math.max(lastTs + 33, Math.round(rawSec * 1000) + 1);
      lastTs = timestampMs;

      const landmarks = await new Promise<Array<{ x: number; y: number }> | null>((resolve) => {
        const timer = window.setTimeout(() => {
          worker?.removeEventListener("message", onMsg);
          resolve(null);
        }, 4000);
        const onMsg = (ev: MessageEvent) => {
          const msg = ev.data || {};
          if (msg.type === "DETECT_RESULT") {
            window.clearTimeout(timer);
            worker?.removeEventListener("message", onMsg);
            resolve(Array.isArray(msg.faceLandmarks) ? msg.faceLandmarks : null);
          } else if (msg.type === "DETECT_ERROR" || msg.type === "DETECT_SKIPPED") {
            window.clearTimeout(timer);
            worker?.removeEventListener("message", onMsg);
            resolve(null);
          }
        };
        worker?.addEventListener("message", onMsg);
        worker?.postMessage(
          { type: "DETECT_VIDEO", bitmap, timestampMs, runFace: true, runPose: false },
          [bitmap]
        );
      });

      samples.push(computeFramingSampleFromLandmarks(landmarks, editSec, rawSec, captionsEnabled));
    }

    if (samples.length === 0) return null;
    return summarizeFramingSamples(samples, captionsEnabled);
  } catch (err) {
    console.warn("[EditTableFraming] Framing analysis skipped:", err);
    return null;
  } finally {
    try {
      worker?.postMessage({ type: "CLEANUP" });
    } catch {}
    try {
      worker?.terminate();
    } catch {}
    try {
      video.pause();
      video.removeAttribute("src");
      video.load();
    } catch {}
  }
}
