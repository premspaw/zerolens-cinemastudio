# Pipeline B — Talking-Head Reel Architecture & Incident Record

Last updated: 2026-11-11

## 1. How it works now

```
raw video
  │
  ├─ 1. mediaProbe            duration / fps / audio
  ├─ 2. wordTranscriber       Whisper word timestamps on RAW audio
  ├─ 3. Argon Director        gemini-4-argon (Vertex, location=global)
  │      → EDL (keep/cut takes), scenes, motionIntent per beat, sfx
  ├─ 4. snapEdlToWords        cuts snapped to real word edges
  ├─ 5. remapWordsToEdit      frame-exact timestamp remap onto the cut timeline
  ├─ 6. ffmpegCutter          frame-exact cut → clean_video.mp4
  ├─ 7. qaAuditor
  ├─ 8. motionDirector        beats → 3 tiers
  │      tier1 rhythm / tier2 callout : deterministic SVG (svgSceneLibrary.js)
  │      tier3 HERO (3–5 per reel)    : Argon Motion Coder (gemini-4-argon)
  │         input : spoken words + word timings + motionIntent + safe box
  │         output: function SceneN({t,p,W,H}) — pure math from t, SVG/React
  ├─ 9. generateModularReelBundle  MasterReel.tsx (+ isolated BeatOverlay_XX)
  └─ 10. sfxPlanner           Earshot SFX track
```

Two-agent split (user requirement): **Agent 1 = Argon Director** decides what
each beat means; **Agent 2 = Argon Motion Coder** turns that into animation
code for the exact situation (not a fixed icon set). Both are `gemini-4-argon`
on Vertex AI only. No Gemini 2.5 Flash, no Google AI Studio / API-key fallback.

## 2. What was lacking (root causes)

| Symptom | Root cause | Fix |
|---|---|---|
| Animations small / generic (scissors, code window) every time | Motion Coder calls to Argon always failed, so the canned `svgSceneLibrary` fallback ran | see rows below |
| Argon 404 | Code asked `us-central1`; `gemini-4-argon` exists only in `global` | `location: 'global'` in `argonDirector.js`, `motionDirector.js`, and `routes/edits/shared/llm.js` (host `aiplatform.googleapis.com`) |
| Argon 400 | `thinkingBudget` is unsupported by Argon | use `thinkingLevel: 'low'` (or omit) |
| Hero scene timeout | Argon is slow (~11 s trivial, up to ~90 s for animation code); scene timeout was 35 s | scene timeout 150 s, heroes run in parallel |
| `/api/code` 500 | us-central1 404, then fell through to an AI Studio key that is invalid | Vertex-only, global for Argon, AI Studio fallback deleted |
| Model fell back to Gemini 2.5 Flash | candidate list contained it | list is `['gemini-4-argon']` only |
| Animations drifting off-screen | Coder was told to position with stage `left/top`, so it drew at arbitrary stage coordinates | **Local canvas contract** (below) |
| Earlier: captions/animation off by 0.3–0.8 s | Whisper ran on raw video, timestamps invalid after cuts | EDL snap + `remapWordsToEdit` |
| Earlier: 390px vs 1080px clipping | preview treated stage as 390 wide | `MasterReel` declares a 1080x1920 stage |

## 3. Out-of-screen fix: Local Canvas Contract

Hero scenes (`sc.local = true`) are now drawn in **local coordinates**
`0..W × 0..H` (the safe box size). `MasterReel` places that box at the beat's
safe-box `x,y` and clips with `overflow:hidden`, so nothing the model draws can
leave its box. Canned scenes keep the old absolute positioning (`local:false`).
Safe boxes come from `computePostZoomSafeBox` (above head / shoulders / below chin,
adjusted for punch-in zoom). Code: `motionDirector.js`
(`invokeMiniArgonSceneCoder` prompt rule 4, `generateModularReelBundle`).

## 4. Validated Roadmap & Missing Guardrails (Action Plan)

Your feedback accurately targets the 5 failure modes in the current architecture:

1. **Flagged Failed Hero Beats (Eliminate Silent Fallback)**:
   - When Argon Coder fails or times out on Tier 3 Hero Beats, do **NOT** silently substitute canned `svgSceneLibrary` scissors/code boxes.
   - Tag the scene with `fallbackUsed: true, error: err.message, status: 'hero_failed'` in the manifest, bundle, QA auditor report, and frontend preview inspector.
   - Retain a minimal placeholder or subtle brand card while displaying a visible warning badge in CC/Studio.

2. **The Verification & Code Sandbox Gate**:
   - Add a gate function between Argon Coder and `MasterReel.tsx`:
     - **AST/Pattern Check**: Forbid `useEffect`, `useState`, `whileInView`, `setInterval`, non-deterministic `Math.random()`.
     - **Compile Check**: Run compilation check (via Babel / esbuild-wasm parser).
     - **Smoke-Render Math Evaluation**: Evaluate math across test values `t = [0, dur*0.25, dur*0.5, dur*0.75, dur]` checking for `NaN`, `Infinity`, or division by zero.
     - **Self-Healing Retry Loop**: If validation fails, feed the exact error string back to Argon Coder for one targeted correction attempt before marking as `fallbackUsed`.

3. **Bounding Box Validation (No Blind Clipping)**:
   - Clipping (`overflow: hidden`) prevents visual bleed, but can cut off graphics mid-animation.
   - Enforce local canvas coordinates `0..W × 0..H`.
   - Add bounds checks (using headless SVG `getBBox` or bounding calculation) to verify elements remain within `[0, 0, W, H]`. If out of bounds, retry with explicit offset feedback (`"Exceeded right edge by X px"`).

4. **Unified Vertex AI Client (`vertexClient.js`)**:
   - Consolidate all Vertex AI models, auth token handling, and location routing (`gemini-4-argon` -> `global`, others -> regional) into a single module (`server/lib/vertexClient.js`).
   - Remove scattered ad-hoc `new GoogleGenAI` calls.
   - Add an automated test/linter check preventing `generativelanguage.googleapis.com` from creeping into production paths.

## 5. Production Multi-User Architecture (Railway Redis & BullMQ Scaling)

When deploying to Railway with concurrent users:

1. **Distributed Queue via Railway Redis**:
   - [`jobQueue.js`](file:///C:/Users/Hemanth/Documents/zerolens/SANDBOX-AI-STUDIO/server/pipeline-b/queue/jobQueue.js) detects `REDIS_URL` or Railway's environment variables (`REDISHOST`, `REDISPORT`, `REDISPASSWORD`).
   - Syncs active job state (`pipeline-b:job:<runId>`) to Redis with a 24-hour TTL, allowing multi-instance scaling and persistence across container redeploys.
   - Gracefully falls back to atomic local `state.json` persistence if running locally without Redis.

2. **Concurrency Caps**:
   - Concurrency is throttled to 4 concurrent heavy video render jobs per instance.
   - Within each job, Vertex AI calls to `gemini-4-argon` are throttled to a maximum of 2 concurrent hero generation requests using an async semaphore, preventing Vertex API 429 quota exhaustion.

3. **Disk & Cloud Asset Storage**:
   - Raw video and cut media stream to Cloudflare R2 (`zerolensbucket-cdn`) with signed URLs, preventing server disk exhaustion during high-volume production traffic.

6. **Structured `situationalMotionDirective`**:
   - Upgrade Argon Director to emit a structured directive per beat:
     `{ subject, metaphor, composition: { x, y, w, h }, wordTriggers: [{ word, t, action }], paletteRole, mustAvoid: ['scissors', 'generic_code_window'] }`.
   - Pass this strict contract directly to the Motion Coder Agent to prevent generic interpretations.

