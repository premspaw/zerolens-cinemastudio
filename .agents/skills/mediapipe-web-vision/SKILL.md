---
name: mediapipe-web-vision
description: Official MediaPipe Tasks Vision Web engineering & ZeroLens real-time mobile vision skill, distilled from google-ai-edge/mediapipe-samples-web and Google AI Edge docs. Use whenever building or tuning browser/mobile FaceLandmarker, PoseLandmarker, or HolisticLandmarker pipelines, Web Workers, GPU-to-CPU fallbacks, Cache API model streaming, 3D head-pose matrix math, blendshape eye-gaze checks, or luma-based framing analysis.
---

# MediaPipe Web Vision & ZeroLens Director Skill

This skill captures the verified production patterns from `google-ai-edge/mediapipe-samples-web` and Google AI Edge Web documentation for running low-latency, mobile-safe vision inference in ZeroLens.

---

## 1. Core Architectural Rule: Offload Inference to a Web Worker

`detectForVideo()` and `detect()` block the JavaScript thread while running WASM/WebGL graphs. Running them on the main thread stutters camera preview, Web Audio playback, and React UI updates on phones.

### Official Worker Pattern (`mediapipe-samples-web` -> `base-worker.ts` & `face-landmarker.worker.ts`)
1. **Main Thread**:
   - Capture raw unflipped `<video>` (never a CSS-mirrored canvas) using `createImageBitmap(video)`:
     - Guard for headless/automation (`navigator.webdriver`): draw onto an offscreen canvas first, then call `createImageBitmap(tempCanvas)`.
   - Skip duplicate frames when paused or unchanged (`video.currentTime !== lastVideoTimeSeconds`).
   - Guarantee strictly monotonic timestamps (`const timestampMs = now > lastTs ? now : lastTs + 1`).
   - Transfer ownership with zero-copy `[bitmap]` transferables: `worker.postMessage({ type: 'DETECT_VIDEO', bitmap, timestampMs }, [bitmap])`.
   - **Pull-driven throttling (8–10 fps = ~110 ms)**: Schedule the next frame *only after* receiving `DETECT_RESULT` / `DETECT_ERROR` (respecting minimum interval `110ms`), so slow phones never build a frame backlog.
2. **Worker Thread**:
   - **Module Worker WASM Rule (`FilesetResolver.forVisionTasks(wasmUrl, true)`)**: Inside `{ type: 'module' }` workers, `importScripts()` throws `TypeError`, causing `vision_wasm_internal.js` to fail with `"ModuleFactory not set."`. Always pass `true` as the second argument so MediaPipe loads `vision_wasm_module_internal.js` (`globalThis.ModuleFactory = ModuleFactory`), AND append `?cb=${Date.now()}_${rand}` to `fileset.wasmLoaderPath` before EACH `createFromOptions()` call when loading multiple tasks (`FaceLandmarker` + `PoseLandmarker`) in the same worker (because MediaPipe resets `globalThis.ModuleFactory = undefined` after the first task and ES module URLs only execute once).
   - Serialize incoming messages with an `isProcessing` guard.
   - Always call `bitmap.close()` inside a `try/finally` after `detectForVideo` / `detect` so GPU textures and RAM never leak.
   - Support dynamic `runningMode` switching (`'IMAGE' | 'VIDEO'`) via `setOptions()`.

---

## 2. Automatic `GPU -> CPU` Delegate Fallback & Diagnostics

Mobile browsers (especially iOS Safari, in-app WebViews, or backgrounded tabs) frequently fail WebGL 2.0 or `OffscreenCanvas` context creation or lose the active GPU context.

1. Initialize with `delegate: 'GPU'` by default for low latency.
2. Catch initialization failures and inspect:
   - `typeof OffscreenCanvas === 'undefined'`
   - `new OffscreenCanvas(1, 1).getContext('webgl2')` (fallback check `webgl`)
   - `gl2.isContextLost()`
   - Software renderer (`WEBGL_debug_renderer_info` matching `swiftshader` / `software`)
3. Automatically dispose any half-created task (`taskInstance.close()`), flip `delegate` to `'CPU'`, emit `{ type: 'DELEGATE_FALLBACK', reason, advice }`, and retry initialization cleanly.

---

## 3. Local WASM & Cache API Model Loading (`mediapipe-models-v1`)

1. **Bundle Local Assets in `public/mediapipe/`**:
   - Keep `wasm/` (`vision_wasm_internal.*`, `vision_wasm_module_internal.*`) synchronized with `@mediapipe/tasks-vision` in `node_modules`.
   - Keep `face_landmarker.task` (~3.76 MB) and `pose_landmarker_lite.task` (~5.78 MB) locally in `public/mediapipe/` so mobile clients never wait on external GCS fetches.
   - **Vite 5 Dev Server Middleware Rule (`mediapipe-samples-web/vite.config.ts`)**: Vite rejects dynamic `import("/mediapipe/wasm/vision_wasm_internal.js")` inside a worker with `"This file is in /public ... should not be imported from source code"`. Add a `configureServer` middleware in `vite.config.js` to stream `/mediapipe/wasm/*` directly (`application/javascript` / `application/wasm`) before `viteTransformMiddleware` runs, and exclude `@mediapipe/tasks-vision` from `optimizeDeps`.
2. **Worker Cache API Stream Fallback (`model-cache.ts`)**:
   - Fetch `.task` binaries via `caches.open('mediapipe-models-v1')` (available in both Window and Worker scopes) so any fallback GCS download is stored once per origin and reused across reloads or `GPU -> CPU` delegate switches.
   - Pass `modelAssetBuffer: new Uint8Array(arrayBuffer)` to `createFromOptions` when loaded from cache or stream.

---

## 4. `FaceLandmarker` High-Value Outputs for Video Directors

Always enable both extra outputs on `FaceLandmarker` when building camera direction:

```ts
FaceLandmarker.createFromOptions(vision, {
  baseOptions: { modelAssetBuffer: new Uint8Array(modelBuffer), delegate },
  runningMode: 'VIDEO',
  numFaces: 1,
  minFaceDetectionConfidence: 0.5,
  minFacePresenceConfidence: 0.5,
  minTrackingConfidence: 0.5,
  outputFaceBlendshapes: true,
  outputFacialTransformationMatrixes: true,
});
```

### A. 3D Head Pose from `facialTransformationMatrixes[0].data`
Prefer the 4×4 affine transformation matrix over 2D landmark ratios (which distort under wide lenses or slight head tilt).
MediaPipe stores the 4×4 matrix in **column-major** or row-major 3×3 rotation upper-left block (`m[0..2], m[4..6], m[8..10]`):
- Given rotation matrix entries `r00=m[0], r01=m[4], r02=m[8]`, `r10=m[1], r11=m[5], r12=m[9]`, `r20=m[2], r21=m[6], r22=m[10]`:
  - `pitch = Math.asin(-clamp(r21, -1, 1)) * 180 / Math.PI` (nod up/down)
  - `yaw = Math.atan2(r20, r22) * 180 / Math.PI` (turn left/right relative to camera)
  - `roll = Math.atan2(r01, r11) * 180 / Math.PI` (head tilt)
- If a matrix is absent (e.g. legacy caller), gracefully fall back to 2D landmark yaw: `(lm[1].x - lm[234].x) / (lm[454].x - lm[234].x) - 0.5`.

### B. Eye Contact & Expression from `faceBlendshapes[0].categories`
Read blendshapes by `categoryName` into a lookup map:
- **Gaze off-lens**: average `(eyeLookInLeft + eyeLookOutRight)` vs `(eyeLookOutLeft + eyeLookInRight)`, and vertical `eyeLookDownLeft + eyeLookDownRight` vs `eyeLookUpLeft + eyeLookUpRight`.
- Thresholds (`score > 0.45`): detect when the creator is reading off-axis from the lens and cue `"Look straight at the lens."`
- **Delivery energy** (for beat review / coaching): combine `mouthSmileLeft/Right`, `browInnerUp`, `jawOpen`, and blink rate (`eyeBlinkLeft/Right`).

---

## 5. Two-Part Split Director Rulebook (ZeroLens Architecture)

| Responsibility | Fast Part (On-Phone MediaPipe Worker) | Smart Part (Server Gemini Live + Transcribe) |
| :--- | :--- | :--- |
| **When Active** | Phase 1 (`framing_check`), lightweight gesture watch in Phase 2 (`recording`) | Phase 1 (`framing_check` deep coaching/clutter) & Phase 2 (`recording` transcription only) |
| **Inputs** | Unflipped raw `<video>` (`ImageBitmap`) + 160px luma sample | Throttled keyframes (Setup only) + continuous 16kHz PCM audio |
| **Checks & Outputs** | `noface`, `dark`, `backlit`, `far`, `near`, `move-left/right`, `lower`, `raise`, `straight`, `ok` (`Everything is set`) | Style blueprint mapping, background clutter/energy feedback, live teleprompter word tracking (`beatWordIndex`, `beatDone`) |
| **Audio Channel** | Pre-cached instant voice clips + `SpeechSynthesis` fallback (`3.5s` cooldown; `"Everything is set"` immediate when `ok` holds >= 1s) | Completely silent during `recording` so no director audio bleeds into the take mic |

### Raw vs. Mirrored Coordinate Law
- Always extract MediaPipe landmarks and luma from the **raw unflipped `<video>` stream** (CSS `-scale-x-100` is purely visual mirror for selfie preview).
- In the raw unflipped camera frame:
  - Image-right (`cx > 0.57`) corresponds to the creator standing on **their right** (`Move a little to your right.`).
  - Image-left (`cx < 0.43`) corresponds to the creator standing on **their left** (`Move a little to your left.`).
- Stabilize transitions with a short dwell window (hold `ok` continuously `>= 1000 ms` before locking `ready`), and apply priority-ordered single cues ("first failing check wins") so the creator hears one clear instruction at a time.

