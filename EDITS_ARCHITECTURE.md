# ZeroLens — Edits & Pipeline A Architecture

> **The Single Source of Truth for ZeroLens Video Pipelines.**
> Every template in Edits (and Auto Edit) maps to its own small, decoupled pipeline files in workflow order.
> Strict Architectural Law: **No file may exceed ~600 lines.** When a file grows beyond that, split it before adding more logic.

Live API Endpoint:
- `GET /api/edits/pipelines` — Lists all registered pipelines and their respective source files.
- `GET /api/edits/pipelines?format=clay3d` — Pinpoints a single template's file dependency graph without monolith scans.

Source of Truth Registry: [`server/routes/edits/pipelineRegistry.js`](file:///c:/Users/Hemanth/Documents/zerolens/SANDBOX-AI-STUDIO/server/routes/edits/pipelineRegistry.js)

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    subgraph Client["Frontend Client (src/features/ZeroEdits)"]
        UI["ZeroEditsStudio.ts"]
        Preview["spark-preview-document.ts (Live 60fps Player)"]
        ClayKit["clay-kit.tsx (Clay SVG Component Kit)"]
        ProcEngine["procedural-engine.ts (Math World Engine)"]
    end

    subgraph API["HTTP Router Layer"]
        Routes["editsRoutes.js (Endpoint Registration & Multer)"]
        Registry["edits/pipelineRegistry.js (Single Source of Truth)"]
    end

    subgraph Orchestrator["Pipeline Orchestrator & Barrel"]
        Monolith["editsPipelineA.js (1,881 lines - HTTP Handlers & Re-exports)"]
    end

    subgraph Spark["Spark Engine (server/routes/edits/spark/)"]
        AIDecide["aiDecide.js (Router: decides optimal template)"]
        DeepRes["deepResearch.js (Character & World Bible)"]
        Stage1P["wonderPrompts.js (Stage 1 Prompt & Schema)"]
        Stage1V["wonderStoryboard.js (Stage 1 Validation & SFX)"]
        Stage2P["sparkPrompts.js (Stage 2 Spark 1.3 Master Prompt)"]
        Fallback["templateFallback.js (Fallback TSX Generator)"]
        Contract["sparkCodeContract.js (Syntax & Determinism Rules)"]
        QA["pipelineQA.js (Timeline & Quality Gates)"]
        Defs["templateDefinitions.js (Theme & Directions for 10 Templates)"]
    end

    subgraph Templates["Template Modules (server/routes/edits/templates/)"]
        ClayHeroes["clay3d/clayHeroes.js (Hero Resolution & Props)"]
        ClayGate["clay3d/clayGate.js (Blob Rejection Quality Gate)"]
        ClayFall["clay3d/clayFallback.js (Clay Animation TSX Engine)"]
        ClayRender["clayPipelineRenderer.js (8-Layer SVG & MP4 VM)"]
    end

    subgraph Storyteller["Storyteller Engine (server/routes/edits/storyteller/)"]
        StoryPrompts["storytellerPrompts.js (Universal Director Prompt)"]
        StoryTiming["storytellerTiming.js (Story-Driven 5-Scene Timing)"]
        StoryCamera["storytellerCamera.js (Zoompan Expressions)"]
        StoryRender["storytellerRender.js (FFmpeg Multi-Scene Compositor)"]
    end

    subgraph Shared["Shared Core Engines (server/routes/edits/shared/)"]
        LLM["llm.js (Provider Callers: Gemini / Claude / OpenAI / Muse)"]
        ImageEng["imageEngine.js (Nano Banana Image Gen)"]
        MediaEng["media.js (Edge-TTS / Gemini TTS / Whisper)"]
        TimelineEng["timeline.js (30fps Snap / SRT / Cue Sheet / Fact Check)"]
        Parsers["llmParsers.js (JSON / Markdown / Fence Extraction)"]
        Tokens["tokenUsage.js (Token & Cost Tracking)"]
    end

    UI --> Routes
    Routes --> Registry
    Routes --> Monolith
    Monolith --> AIDecide
    Monolith --> DeepRes
    Monolith --> Stage1P & Stage1V
    Monolith --> Stage2P & Fallback & Contract & QA
    Monolith --> StoryPrompts & StoryTiming & StoryCamera & StoryRender
    Stage1V --> ClayHeroes
    Fallback --> ClayFall
    Fallback --> Defs
    Stage1V --> TimelineEng
    Monolith --> LLM & ImageEng & MediaEng
```

---

## 2. File Map & Line Counts

All modular files under `server/routes/edits/` strictly conform to the **$\le$ 600 line limit**:

```
server/routes/
├── editsRoutes.js                                  [Express Route Registration & Multer]
├── editsPipelineA.js               (1,881 lines)   [HTTP Handlers + Public Contract Re-exports]
├── clayPipelineRenderer.js                         [Clay SVG 8-Layer Renderer & MP4 VM]
│
└── edits/
    ├── pipelineRegistry.js         (241 lines)     [Single Map: Template → Files]
    │
    ├── spark/                      ── Stage 1 & 2 Spark-Code Engine ──
    │   ├── aiDecide.js             (176 lines)     [AI Decides Template Router]
    │   ├── deepResearch.js         (136 lines)     [Character & World Deep Research Bible]
    │   ├── wonderPrompts.js        (213 lines)     [Stage 1: Master Prompt & JSON Schema]
    │   ├── wonderStoryboard.js     (545 lines)     [Stage 1: Validation, Elements, Contextual SFX]
    │   ├── sparkPrompts.js         (58 lines)      [Stage 2: Spark 1.3 Master System Prompt]
    │   ├── templateDefinitions.js  (254 lines)     [Design System & Themes for all 10 Templates]
    │   ├── templateFallback.js     (593 lines)     [Deterministic TSX Generator for all Templates]
    │   ├── sparkCodeContract.js    (104 lines)     [AST Repair, HUD Stripper, Determinism Check]
    │   └── pipelineQA.js           (62 lines)      [QA Gate: Timeline Continuity & Contract]
    │
    ├── templates/                  ── Per-Template Bespoke Logic ──
    │   └── clay3d/
    │       ├── clayHeroes.js       (74 lines)      [Per-beat Hero Key Resolution & Props]
    │       ├── clayGate.js         (47 lines)      [Blob Rejection Richness Gate]
    │       └── clayFallback.js     (260 lines)     [Deterministic Clay Stop-Motion TSX]
    │
    ├── storyteller/                ── Image Storyteller (v1 & v2) ──
    │   ├── storytellerPrompts.js   (109 lines)     [Universal Director Prompts + Pinned Model]
    │   ├── storytellerTiming.js    (91 lines)      [Story-driven Dynamic 5-Scene Timing]
    │   ├── storytellerCamera.js    (35 lines)      [Camera Movements → FFmpeg Zoompan]
    │   └── storytellerRender.js    (90 lines)      [FFmpeg Multi-layer Video Compositor]
    │
    └── shared/                     ── Template-Agnostic Core Engines ──
        ├── llm.js                  (610 lines)     [Gemini 4 / Claude / Codex / Muse Callers]
        ├── imageEngine.js          (250 lines)     [Nano Banana 2 Lite Generation]
        ├── media.js                (448 lines)     [TTS Engine, Whisper Transcription, Probe]
        ├── timeline.js             (242 lines)     [30fps Timeline, Cue Sheet, SRT, Fact Check]
        ├── llmParsers.js           (112 lines)     [Robust JSON & Code Fences Parsers]
        └── tokenUsage.js           (37 lines)      [Token Usage Accounting & Reporting]
```

---

## 3. End-to-End Execution Flows

### A. Spark-Code Templates (Clay 3D, Paper Cut, Paper Card, Anime, Black Neon, Minimal, Cutout, Glass, Procedural)

```
1. Frontend Request:
   src/features/ZeroEdits/hooks/useZeroEditsStudio.ts
         │  POST /api/ai-decide (Optional: Auto-routes prompt/script to best template)
         ▼
2. Template Router & Research:
   server/routes/edits/spark/aiDecide.js
   server/routes/edits/spark/deepResearch.js (Character & World Bible)
         │  POST /api/generate
         ▼
3. Stage 1: Wonder Storyboard Director:
   server/routes/edits/spark/wonderPrompts.js      (System Prompt & JSON Schema)
   server/routes/edits/spark/wonderStoryboard.js   (Validation, 30fps Timeline Snap, Elements, Contextual SFX)
   server/routes/edits/templates/clay3d/clayHeroes.js (Clay-only per-beat Hero Resolution)
         │  POST /api/code
         ▼
4. Stage 2: Spark 1.3 TSX Codegen & Fallback:
   server/routes/edits/spark/sparkPrompts.js       (Spark 1.3 React/TSX Master Prompt)
   server/routes/edits/spark/sparkCodeContract.js  (AST Repair, HUD Stripping, Strict Syntax)
   server/routes/edits/spark/pipelineQA.js         (Timeline Continuity & Contract QA Gate)
   server/routes/edits/spark/templateFallback.js   (Deterministic 60fps TSX Generator for all templates)
   server/routes/edits/templates/clay3d/clayFallback.js (Clay Stop-Motion Generator)
   server/routes/edits/templates/clay3d/clayGate.js     (Clay Richness Gate)
         │
         ▼
5. Client Preview & Render:
   src/features/ZeroEdits/components/spark-preview-document.ts (Live 60fps currentTime Player)
   src/features/ZeroEdits/components/clay-kit.tsx             (Clay SVG Defs & Components)
   server/routes/clayPipelineRenderer.js                      (Optional server-side MP4 render)
```

### B. Image Storyteller & Image Storyteller 2

```
1. Frontend Trigger:
   POST /api/audio-story (pipeline=imageStory2 for v2)
         │
         ▼
2. Director Prompt & Scene Planning:
   server/routes/edits/storyteller/storytellerPrompts.js (Universal Master Director Prompt)
         │
         ▼
3. Dynamic Timing & Frame Prompts:
   server/routes/edits/storyteller/storytellerTiming.js (Story-driven 5-scene timing, never equal split)
         │
         ▼
4. Visual Generation:
   server/routes/edits/shared/imageEngine.js (Nano Banana 2 Lite pinned model)
         │
         ▼
5. Camera Mapping & MP4 Composition:
   server/routes/edits/storyteller/storytellerCamera.js (Camera moves → FFmpeg zoompan filter)
   server/routes/edits/storyteller/storytellerRender.js (Multi-scene transitions + audio track mix)
```

---

## 4. Template Registry Matrix (`EDITS_PIPELINES`)

All 12 templates are mapped in [`server/routes/edits/pipelineRegistry.js`](file:///c:/Users/Hemanth/Documents/zerolens/SANDBOX-AI-STUDIO/server/routes/edits/pipelineRegistry.js):

| Template ID | Label | Kind | Dedicated Files & Skills | Fallback Engine | Status |
|---|---|---|---|---|---|
| `clay3d` | Clay 3D | `spark-code` | `templates/clay3d/clayHeroes.js`, `clayGate.js`, `clayFallback.js`, `clayPipelineRenderer.js`, `.agents/skills/clay-reel-director/` | `clayFallback.js` | 🟢 Extracted |
| `paperCut` | Paper Cut Diorama | `spark-code` | Skill: `.agents/skills/paper-cut-shadowbox/` | `templateFallback.js` | 🟢 Extracted |
| `paperCard` | Paper Card Editorial | `spark-code` | Skill: `.agents/skills/universal-reel-skill/` | `templateFallback.js` | 🟢 Extracted |
| `anime` | Anime Blitz | `spark-code` | Skill: `.agents/skills/anime-blitz-director/` | `templateFallback.js` | 🟢 Extracted |
| `blackNeon` | Black Neon Cyber | `spark-code` | Skill: `.agents/skills/zerolens-motion-as-code/` | `templateFallback.js` | 🟢 Extracted |
| `minimal` | Minimal Monochrome | `spark-code` | Swiss typographic grid system & clean black/white contrasts | `templateFallback.js` | 🟢 Extracted |
| `cutout` | Neo-Brutalist Cutout | `spark-code` | Skill: `.agents/skills/kinetic-typography-pop/` | `templateFallback.js` | 🟢 Extracted |
| `glass` | VisionOS Spatial Glass | `spark-code` | Frosted backdrop filters, specular rims & aurora mesh | `templateFallback.js` | 🟢 Extracted |
| `procedural` | Procedural World | `spark-code` | `src/features/ZeroEdits/lib/procedural-engine.ts`, Skill: `.agents/skills/procedural-generative-world/` | `templateFallback.js` | 🟡 Partially extracted |
| `imageStory` | Image Storyteller | `image-story` | `storyteller/storytellerPrompts.js`, `storytellerRender.js`, `shared/imageEngine.js` | `imageEngine.js` | 🟡 Partially extracted |
| `imageStory2` | Image Storyteller 2 | `image-story` | `storyteller/storytellerPrompts.js`, `storytellerTiming.js`, `storytellerCamera.js`, `storytellerRender.js` | `imageEngine.js` | 🟡 Partially extracted |
| `autoEdit` | Auto Edit / Pipeline B | `pipeline-b` | `server/pipeline-b/` (Argon Director, Job Queue, FFmpeg Cutter, QA Gate) | `manifestSchema.js` | 🟢 Extracted (Gemini 4 Argon) |

---

## 5. Pipeline B — Gemini 4 Argon Autonomous Talking-Head Editor

Pipeline B transforms raw talking-head footage into high-retention vertical reels (1080x1920) through a 100-user concurrency-managed architecture:

```
server/pipeline-b/
├── brain/
│   ├── argonPrompts.js         (55 lines)   [Argon 4 Master System Instructions & Editorial Laws]
│   ├── manifestSchema.js       (217 lines)  [Strict EditManifest Schema, 1:1 Invariant Validator & Fallbacks]
│   └── argonDirector.js        (206 lines)  [Gemini 4 Argon Caller (Vertex AI / Studio API Key) + Thinking]
├── queue/
│   └── jobQueue.js             (177 lines)  [Concurrency Worker Queue (Max Concurrent Throttling)]
├── media/
│   ├── mediaProbe.js           (82 lines)   [ffprobe Exact Duration, Aspect Ratio & VFR Detection]
│   ├── ffmpegCutter.js         (98 lines)   [Frame-Accurate Cut Builder with Concat Filter]
│   └── qaAuditor.js            (68 lines)   [QA Gates: Contiguous Timeline, 1:1 Math, Drift Audit]
├── pipelineBOrchestrator.js    (116 lines)  [Orchestrates Probe -> Argon -> Cut -> QA -> State]
└── pipelineBRouter.js          (212 lines)  [REST Endpoints: /upload, /status/:runId, /preview, /media, /export]
```

### Key Editorial Invariants:
1. **1:1 Duration Invariant**: `(editEnd - editStart) === (rawEnd - rawStart)` on all source video slices.
2. **Strictly Contiguous Timeline**: `segment[i].editStart === segment[i-1].editEnd` with zero time gaps.
3. **Appended Cosmic Finale**: 5.0s to 6.0s full-bleed takeaway summary with layout `APPENDED_FULL_ANIMATION`.
4. **100-User Protection**: Job Queue leases tasks to workers up to `maxConcurrent` without blocking the main event loop.

---

## 6. Architectural Laws & Invariants

1. **Strict File Budget Law**: Every sub-module must remain $\le 600$ lines. If a feature or template requires expansion, split it into targeted helper modules.
2. **Deterministic Time Law**: All visual components in Spark React/TSX must be pure mathematical functions of `{ currentTime = 0 }`. Non-deterministic operations (`Math.random()`, `Date.now()`, `setInterval`, uncontrolled CSS animations) are prohibited by the contract gate.
3. **Template Independence**: Modifying or testing one template (e.g. `clay3d` or `paperCut`) touches only that template's folder or definition.
4. **Public Barrel Re-Exports**: [`server/routes/editsPipelineA.js`](file:///c:/Users/Hemanth/Documents/zerolens/SANDBOX-AI-STUDIO/server/routes/editsPipelineA.js) re-exports all public symbols, preserving backward compatibility across all tests and route handlers.

---

## 7. Verification Suite

Run contract and integrity tests:
```bash
npm run test:pipeline-a     # Pipeline A test suite (22 contract tests across all templates)
npm run test:pipeline-b     # Pipeline B test suite (Schema, 100-user queue, QA gates, E2E orchestrator)
```
Live pipeline query:
```bash
curl http://localhost:3002/api/edits/pipelines?format=clay3d
curl http://localhost:3002/api/edits/pipelines?format=anime
```
