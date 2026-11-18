# Stack and integration: what the app needs

## The short answer

| Question | Answer |
| :--- | :--- |
| Do I need 3D model files (GLB) for characters? | **No.** Characters, props and worlds are generated from code. Models are an optional upgrade. |
| Which skill? | `toon3d-story-director` (this folder). It tells the AI how to write a storyboard in the kit's vocabulary. |
| Which repo? | `mrdoob/three.js` (npm `three`). The kit in `scripts/` is the only other code. Everything else below is optional. |
| Which AI models? | The ones you already use for the Director and Motion Coder steps. They output **JSON**, not code, so any of them can do it (Argon, Spark 1.3, OpenAI, Claude). |
| What runs the render? | Headless Chromium (Playwright) + ffmpeg. Software WebGL is enough; no GPU needed. |
| Measured cost | The 15 s, 720x1280, 30 fps reference story renders in about 3 minutes on a CPU-only sandbox (450 frames, about 0.4 s each). Building and evaluating the whole story on the CPU takes under 1 second. |

## Install

```bash
npm i three@0.186.1                      # pin an exact version; the kit is tested on r186.1
pip install playwright && playwright install chromium
# ffmpeg must be on PATH
```
Three.js ships a release roughly monthly (r187 was out in early November 2026). The kit uses only long-stable APIs (`MeshToonMaterial` with `gradientMap`, `DataTexture`, `InstancedMesh`, `Sprite`, `ExtrudeGeometry`, `BufferGeometryUtils.mergeVertices`), so upgrading is usually safe: bump the version, run `smoke_test.mjs` and render the four reference stills, and compare.

Stay on `WebGLRenderer`. WebGPU is not available in headless server Chromium without a GPU, and nothing in this look needs it.

## Optional repos (only add what you need)

| Repo | Why | When |
| :--- | :--- | :--- |
| `mrdoob/three.js` | the renderer | always |
| `CloudAI-X/threejs-skills` | reference skills for three.js (fundamentals, materials, animation, loaders, shaders, post-processing) for the model to consult when it must write custom three.js | if you let a model write custom scene code. Written against r160+; verify API details against your pinned version |
| `microsoft/playwright` | deterministic headless capture | the render worker (already used by `render_video.py`) |
| `pmndrs/react-three-fiber` + `pmndrs/drei` | React-style scenes and helpers | only if your editor UI wants declarative 3D. The kit is framework-free and does not need it |
| `remotion-dev/remotion` (`@remotion/three`) | frame-accurate video composition | if your reel bundle is a Remotion composition: mount `createStory(spec)` in a `ThreeCanvas` and call `story.update(frame / fps)` |
| `theatre-js/theatre` | visual timeline editor for camera and keyframes | a human-in-the-loop tweak mode, later |
| `pmndrs/postprocessing` | bloom, depth of field, film grain | polish pass; the ink outline does not need it |
| `protectwise/troika` (`troika-three-text`) | crisp 3D text in the world | in-world signage and titles; use DOM captions for subtitles |
| `donmccurdy/glTF-Transform` | compress and optimise GLB files | only if you add GLB assets |
| `pixiv/three-vrm` | humanoid avatars with blend-shape faces | only if you need anime-style humanoids |

## Models and assets (optional upgrade path)

Free, commercial-friendly sources (always read the licence on each asset page):
- **Quaternius** and **Kenney**: large low-poly packs under CC0. Good for props, vehicles, animals, buildings.
- **Poly Pizza**: searchable low-poly models, licences vary per model (CC0 or CC-BY), so credit where required.
- **Mixamo** (Adobe account required): rigged characters and animations; check Adobe's terms for your use.
- **Sketchfab** and **OpenGameArt**: mixed licences; filter by CC0 / CC-BY.
Export or download as **glTF / GLB**, run through `glTF-Transform` (Draco or Meshopt compression, texture resize), and keep each file under about 2 MB.

### Using a GLB character with this kit

Keep the kit for world, camera, lighting, timing and captions; swap only the actor.
1. Load with `GLTFLoader`; add the scene to a `Group`.
2. Replace materials with `toonMat(color)` from `core.js` (traverse meshes, read the original colour).
3. Drive animation by time: `mixer.setTime(t)` inside your actor update. Never `mixer.update(dt)`, which is not deterministic.
4. Outlines: the kit's `addInk` is for non-skinned meshes. For skinned characters use three's `OutlineEffect` addon (check it exists in your version) or add a back-face shell bound to the same skeleton.
5. Add the actor as a new body type in `characters.js` that returns the same `{ root, j, update }` shape, then add its clips to `vocab.mjs`.

## App architecture (fits the Director / Motion Coder split)

```
script ──► Director (beats, colour script, shot list)
              │
              ▼
        Motion Coder ──► storyboard.json   (response schema = references/storyboard.schema.json)
              │
              ├─► validate_storyboard.mjs   HARD GATE (errors => failed state, show the error list)
              ├─► smoke_test.mjs            HARD GATE (builds + evaluates every frame, ~1 s)
              ▼
        live preview (assets/starter.html, scrubbable)  ──► user edits JSON or asks for changes
              ▼
        render job (queue worker): Playwright + ffmpeg ──► MP4 ──► object storage
              ▼
        audio: SFX planner reads clips, jumps, cuts and captions straight from the JSON timestamps
```

Why this is faster and more reliable than asking a model for three.js code:
- A storyboard is a few KB of JSON; code is hundreds of lines. Generation is shorter, so latency and cost drop.
- The vocabulary is closed and the validator checks it, so bad output is caught in milliseconds, before any rendering.
- The look is tuned once in the kit, so every story shares it. The model only decides what happens, not how it is drawn.
- Provider comparison becomes objective: run the same script through each provider and compare validator warnings, smoke-test pass, and the four stills.

Failure policy: **no silent fallback**. A failed validation or smoke test is a visible failed state with the error list. A single bounded repair attempt (send the error list back to the same model once, log it) is acceptable; substituting a canned scene or a static image is not.

Scaling the render: frames are independent, so a render can be split by frame range across several workers and joined with ffmpeg. This needs a small extension to `render_video.py` (a frame-range argument and a separate encode step). The same JSON always produces the same pixels on the same machine, so shards line up.

## Using the player inside your own React/Vite app

```js
import * as THREE from 'three';
import { createStory } from './toon3d/scripts/toonkit.js';

const story = createStory(storyboard, { width: 720, height: 1280 });
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(720, 1280, false);
function frame(tSeconds) { story.update(tSeconds); renderer.render(story.scene, story.camera); }
// story.captionsAt(t) returns the active captions with an opacity `a`, for your DOM overlay
```
Call `story.dispose()` when unmounting. `story.setSize(w, h)` handles resizes.

## Pre-flight checklist before you trust a pipeline run

1. `validate_storyboard.mjs`: 0 errors, and each warning understood.
2. `smoke_test.mjs`: OK.
3. Four stills (one per scene midpoint): subject readable, feet near 30%, captions clear, mood matches the colour script.
4. Determinism: render the same still twice and compare file hashes. They should match.
5. Full render: correct duration, 720x1280 (or 1080x1920), no black frames.
