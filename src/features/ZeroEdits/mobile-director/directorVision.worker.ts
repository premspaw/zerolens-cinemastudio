/**
 * Dedicated Web Worker for ZeroLens Mobile Director vision inference.
 * Modeled on google-ai-edge/mediapipe-samples-web (`base-worker.ts`,
 * `face-landmarker.worker.ts`, `pose-landmarker.worker.ts`, `model-cache.ts`):
 * - Offloads FaceLandmarker + PoseLandmarker from the UI thread
 * - Auto-falls back GPU -> CPU on WebGL2 / OffscreenCanvas errors
 * - Uses Cache API ('mediapipe-models-v1') for .task assets
 * - Always closes transferred ImageBitmaps in finally blocks
 */
import {
  FilesetResolver,
  FaceLandmarker,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";

const MODEL_CACHE_NAME = "mediapipe-models-v1";
const FACE_LOCAL = "/mediapipe/face_landmarker.task";
const FACE_REMOTE =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const POSE_LOCAL = "/mediapipe/pose_landmarker_lite.task";
const POSE_REMOTE =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

let faceLandmarker: FaceLandmarker | null = null;
let poseLandmarker: PoseLandmarker | null = null;
let isInitializing = false;
let isProcessing = false;
let lastTs = -1;
let activeDelegate: "GPU" | "CPU" = "GPU";
let consecutiveDetectErrors = 0;

async function fetchModelBytes(localUrl: string, remoteUrl: string): Promise<Uint8Array> {
  // 1. Prefer same-origin local asset
  try {
    const res = await fetch(localUrl);
    if (res.ok) {
      const buf = await res.arrayBuffer();
      if (buf.byteLength > 1024) return new Uint8Array(buf);
    }
  } catch {
    // fallback to cache / remote
  }

  // 2. Cache API + GCS fallback (same strategy as mediapipe-samples-web/model-cache.ts)
  try {
    if (typeof caches !== "undefined") {
      const cache = await caches.open(MODEL_CACHE_NAME);
      const cached = await cache.match(remoteUrl);
      if (cached && cached.ok) {
        return new Uint8Array(await cached.arrayBuffer());
      }
      const remoteRes = await fetch(remoteUrl);
      if (remoteRes.ok) {
        await cache.put(remoteUrl, remoteRes.clone()).catch(() => {});
        return new Uint8Array(await remoteRes.arrayBuffer());
      }
    }
  } catch {
    // ignore cache failure and fetch directly
  }

  const direct = await fetch(remoteUrl);
  if (!direct.ok) {
    throw new Error(`Failed to load MediaPipe model: ${remoteUrl}`);
  }
  return new Uint8Array(await direct.arrayBuffer());
}

function canUseWorkerWebGL2(): boolean {
  try {
    if (typeof OffscreenCanvas === "undefined") return false;
    const c = new OffscreenCanvas(1, 1);
    const gl = c.getContext("webgl2") as WebGL2RenderingContext | null;
    if (!gl || gl.isContextLost()) return false;
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) {
      const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "").toLowerCase();
      if (renderer.includes("swiftshader") || renderer.includes("software")) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function getVisionFileset() {
  const localWasm = new URL("/mediapipe/wasm", self.location.origin).href;
  let fileset: any;
  try {
    // 2nd argument `true` selects vision_wasm_module_internal.js for ESM module Web Workers
    fileset = await (FilesetResolver.forVisionTasks as any)(localWasm, true);
  } catch {
    fileset = await (FilesetResolver.forVisionTasks as any)(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm",
      true
    );
  }
  // Cache-bust wasmLoaderPath per task because MediaPipe clears globalThis.ModuleFactory
  // after instantiating once and ES module imports only execute once per distinct URL.
  if (fileset?.wasmLoaderPath) {
    fileset.wasmLoaderPath = `${fileset.wasmLoaderPath}?cb=${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }
  return fileset;
}

function disposeTasks() {
  try {
    faceLandmarker?.close();
  } catch {}
  faceLandmarker = null;
  try {
    poseLandmarker?.close();
  } catch {}
  poseLandmarker = null;
}

async function initModels(preferGpu = true) {
  if (isInitializing) return;
  isInitializing = true;
  try {
    const delegate: "GPU" | "CPU" = preferGpu && canUseWorkerWebGL2() ? "GPU" : "CPU";
    activeDelegate = delegate;

    const [faceBytes, poseBytes] = await Promise.all([
      fetchModelBytes(FACE_LOCAL, FACE_REMOTE),
      fetchModelBytes(POSE_LOCAL, POSE_REMOTE).catch(() => null),
    ]);

    const tryCreate = async (del: "GPU" | "CPU") => {
      disposeTasks();
      const faceVision = await getVisionFileset();
      const faceOpts = {
        baseOptions: {
          modelAssetBuffer: new Uint8Array(faceBytes),
          delegate: del,
        },
        runningMode: "VIDEO" as const,
        numFaces: 1,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      };
      faceLandmarker = await FaceLandmarker.createFromOptions(faceVision, faceOpts);

      if (poseBytes) {
        try {
          const poseVision = await getVisionFileset();
          poseLandmarker = await PoseLandmarker.createFromOptions(poseVision, {
            baseOptions: {
              modelAssetBuffer: new Uint8Array(poseBytes),
              delegate: del,
            },
            runningMode: "VIDEO" as const,
            numPoses: 1,
            minPoseDetectionConfidence: 0.5,
            minPosePresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });
        } catch {
          poseLandmarker = null;
        }
      }
      activeDelegate = del;
    };

    try {
      await tryCreate(delegate);
    } catch (gpuErr) {
      if (delegate === "GPU") {
        await tryCreate("CPU");
        self.postMessage({
          type: "DELEGATE_FALLBACK",
          delegate: "CPU",
          reason: gpuErr instanceof Error ? gpuErr.message : String(gpuErr),
        });
      } else {
        throw gpuErr;
      }
    }

    self.postMessage({
      type: "INIT_DONE",
      delegate: activeDelegate,
      hasFace: Boolean(faceLandmarker),
      hasPose: Boolean(poseLandmarker),
    });
  } finally {
    isInitializing = false;
  }
}

self.onmessage = async (event: MessageEvent) => {
  const data = event.data || {};
  const { type } = data;

  if (type === "INIT") {
    try {
      await initModels(data.delegate !== "CPU");
    } catch (err: any) {
      self.postMessage({
        type: "ERROR",
        error: err?.message || "MediaPipe worker initialization failed",
      });
    }
    return;
  }

  if (type === "CLEANUP") {
    disposeTasks();
    self.postMessage({ type: "CLEANUP_DONE" });
    return;
  }

  if (type === "DETECT_VIDEO") {
    const bitmap: ImageBitmap | undefined = data.bitmap;
    if (!bitmap) return;

    // Prevent queued frames from piling up if worker is busy
    if (isProcessing || (!faceLandmarker && !poseLandmarker)) {
      bitmap.close();
      self.postMessage({ type: "DETECT_SKIPPED" });
      return;
    }

    isProcessing = true;
    const t0 = performance.now();
    try {
      const rawTs = Number(data.timestampMs) || t0;
      const ts = rawTs > lastTs ? rawTs : lastTs + 1;
      lastTs = ts;

      let faceLandmarks: Array<{ x: number; y: number; z?: number }> | null = null;
      let faceBlendshapes: Array<{ categoryName: string; score: number }> | null = null;
      let facialMatrix: number[] | null = null;
      let poseLandmarks: Array<{ x: number; y: number; z?: number; visibility?: number }> | null = null;

      if (data.runFace !== false && faceLandmarker) {
        const faceRes = faceLandmarker.detectForVideo(bitmap, ts);
        faceLandmarks = faceRes.faceLandmarks?.[0] ?? null;
        faceBlendshapes = faceRes.faceBlendshapes?.[0]?.categories ?? null;
        const matData = faceRes.facialTransformationMatrixes?.[0]?.data;
        facialMatrix = matData ? Array.from(matData) : null;
      }

      if (data.runPose && poseLandmarker) {
        const poseRes = poseLandmarker.detectForVideo(bitmap, ts);
        poseLandmarks = poseRes.landmarks?.[0] ?? null;
      }

      consecutiveDetectErrors = 0;
      self.postMessage({
        type: "DETECT_RESULT",
        inferenceTime: performance.now() - t0,
        faceLandmarks,
        faceBlendshapes,
        facialMatrix,
        poseLandmarks,
      });
    } catch (err: any) {
      consecutiveDetectErrors += 1;
      const errMsg = err?.message || "Detection failed";
      if (activeDelegate === "GPU" && consecutiveDetectErrors >= 3) {
        consecutiveDetectErrors = 0;
        try {
          await initModels(false);
          self.postMessage({
            type: "DELEGATE_FALLBACK",
            delegate: "CPU",
            reason: errMsg,
          });
        } catch (cpuErr: any) {
          self.postMessage({
            type: "DETECT_ERROR",
            error: cpuErr?.message || errMsg,
          });
        }
      } else {
        self.postMessage({
          type: "DETECT_ERROR",
          error: errMsg,
        });
      }
    } finally {
      bitmap.close();
      isProcessing = false;
    }
  }
};

