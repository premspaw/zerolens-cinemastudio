---
name: toon3d-story-director
description: Directs procedural 3D cartoon-style (toon / cel-shaded, "clay-toon") story videos in three.js. Turns a script, story or idea into a validated storyboard JSON with characters (biped, animal, blob), 3D worlds built in depth layers for parallax, camera moves (dolly, orbit, crane, tracking, truck, dolly-zoom, handheld), lighting moods and captions, then renders it frame-exact to MP4. Use whenever the user wants a 3D animated story or explainer, procedural 3D characters or worlds, parallax, rotating or orbiting camera shots, a look that is cartoon-like but not flat 2D, "like the clay 3D template but fully 3D", or asks which skill, repo, files or models a three.js storytelling app needs, even if they never say "skill" or "three.js".
---

# Toon3D Story Director

You direct short animated stories in a procedural 3D toon world. You never write raw three.js. You write one **storyboard JSON** in a closed vocabulary; the kit in `scripts/` turns it into a deterministic scene (every frame is a pure function of time), and `render_video.py` captures it to MP4.

Why JSON and not code: it is 10x smaller to generate, it can be validated before anything renders, the camera/character/world vocabulary is already tuned to look good, and a bad storyboard fails loudly instead of producing a broken video.

## 0. What is in the kit

```
toon3d-story-director/
├── SKILL.md                         this file
├── scripts/
│   ├── toonkit.js                   barrel: import everything from here
│   ├── core.js                      easing, seeded RNG, palette, toon material, ink outline
│   ├── characters.js                biped / quad / blob rigs, emotes, 15 clips, look-at
│   ├── world.js                     sky, ground, ridges, 16 props, particles, ropes
│   ├── story.js                     storyboard -> scene; camera rig; actors; fades
│   ├── vocab.mjs                    the closed vocabulary (single source of truth)
│   ├── validate_storyboard.mjs      RUN BEFORE RENDERING (exit 1 = do not render)
│   ├── smoke_test.mjs               builds + evaluates every frame in Node, no GPU
│   ├── render_video.py              Playwright frame capture + ffmpeg -> MP4 (or one PNG)
│   └── gen_schema.mjs               regenerates references/storyboard.schema.json
├── assets/starter.html              live player: play, scrub, captions; ?t=2.5 for a still
└── references/
    ├── storyboard.schema.json       machine-readable schema (give this to the model)
    ├── storyboard.example.json      15 s, 4-scene reference story (kite and monsoon)
    ├── character_sheet.json         every clip, build and animal on one screen
    ├── camera-grammar.md            shot recipes, parallax rules, framing numbers
    ├── look-bible.md                the toon look, 8 moods, colour script
    ├── character-recipes.md         casting, acting, clip catalogue, archetypes
    ├── world-kit.md                 depth layering, props, particles, scene recipes
    └── stack-and-integration.md     repos, versions, models, app architecture
```

Read the references you need, not all of them: camera work -> `camera-grammar.md`; characters -> `character-recipes.md`; scenery -> `world-kit.md`; colour and light -> `look-bible.md`; app wiring or "what do I install" -> `stack-and-integration.md`.

## 1. Is this the right tool?

| The request needs | Use |
| :--- | :--- |
| A stylised 3D story, explainer or reel with characters, parallax and real camera moves, same look every time, fast and cheap to iterate | **This kit** |
| Photoreal people, complex acting, lip-sync to a specific face | An AI video model (Veo, Kling), not this kit |
| A specific branded 3D character or a modelled hero asset | Load a `.glb` (see `stack-and-integration.md`, "Upgrade path"), keep this kit for world, camera and timing |
| Flat 2D motion graphics | The 2D SVG motion library instead |

If the user asks for something the vocabulary cannot do (a character the rig cannot be, a prop that does not exist), say so in one sentence and pick the nearest option. Never invent vocabulary: the validator rejects it.

## 2. Workflow (follow in order)

1. **Story**. One-sentence logline. 3 to 5 beats: hook, build, turn, payoff, button. One emotional change. One recurring motif (a kite, a lamp, a pot) that returns in the last scene.
2. **Look**. Pick one `hero` colour that carries the emotion; every other colour derives from it. Give each scene a `mood`. See `look-bible.md` for the emotion-to-mood table.
3. **Cast**. At most 3 characters per scene, each with a distinct silhouette (build + hair + colour). Define them once in `characters`, reuse by `ref`.
4. **World per scene**. Build in depth: foreground (z 0 to 6), midground (z -6 to -30), at least 3 `ridge` layers behind (z -45, -85, -140), then sky props. See `world-kit.md`.
5. **Blocking**. For each actor: `path` (where), `clips` (what the body does), `emote` (what the face does), `look` (where the eyes go), `face` (which way the body points).
6. **Camera**. One shot label per scene, one kind of motion per scene, every move motivated (reveal, follow, emphasise). See `camera-grammar.md`.
7. **Captions and timing**. 5 to 9 words per caption, one per scene. Scenes 2.5 to 4.5 s each; total 12 to 20 s for a reel.
8. **Verify**. `validate_storyboard.mjs`, then `smoke_test.mjs`, then 3 to 4 stills (`render_video.py --still T`) at scene midpoints. Fix, then render the video.

## 3. The storyboard in one screen

```jsonc
{
  "meta":  { "title": "...", "duration": 15, "fps": 30, "aspect": "9:16" },
  "style": { "hero": "#e8644a", "mood": "golden_hour", "rampSteps": 3, "outline": { "enabled": true } },
  "characters": { "kid": { "type": "biped", "build": "kid", "skin": "tan", "hair": "short" } },
  "scenes": [{
    "id": "s1", "start": 0, "end": 3.5, "mood": "golden_hour", "in": { "type": "fade", "dur": 0.5 },
    "world":  { "layers": [ { "kind": "ridge", "z": -45, "height": 14 } ],
                "props":  [ { "id": "kite", "prop": "kite", "pos": [2, 4, 0], "s": 1 } ],
                "scatter":[ { "prop": "tree", "count": 7, "area": [-20, -30, -6, -4] } ],
                "particles": [ { "kind": "dust", "count": 70, "area": [24, 8, 24] } ] },
    "actors": [{ "id": "kid", "ref": "kid", "face": "camera",
                 "path":  [ { "t": 0, "pos": [0, 0, 2.5] } ],
                 "clips": [ { "t": 0, "clip": "point" } ],
                 "emote": [ { "t": 0, "emote": "happy" } ],
                 "look":  [ { "t": 0, "target": { "prop": "kite" }, "w": 0.5 } ] }],
    "links":  [ { "from": { "actor": "kid", "joint": "handR" }, "to": { "prop": "kite", "offset": [0, -0.7, 0] } } ],
    "camera": { "shot": "parallax_truck", "keys": [
                 { "t": 0,   "pos": [-4.5, 1.2, 10.5], "look": [0.4, 1.6, 0], "fov": 44 },
                 { "t": 3.5, "pos": [ 3.0, 1.9,  9.5], "look": [0.6, 2.0, -1], "fov": 42, "ease": "inOutCubic" } ] },
    "captions": [ { "t": 0.5, "dur": 2.8, "text": "Every evening, one kite." } ]
  }]
}
```

Conventions that prevent most bugs:
- All times inside a scene are **scene-local seconds**. `start` and `end` are absolute and must tile with no gaps.
- A key's `ease` shapes the segment that **ends** at that key. Missing fields carry forward from the previous key.
- Angles (`rotY`, `roll`, orbit `angle`) are **degrees**. Positions are metres: +x right, +y up, +z toward the viewer. A character faces +z at `rotY` 0.
- `face`: `"travel"` (body points where it walks), `"fixed"` (uses `rotY` on path keys), `"camera"`, `"actor:<id>"`, or a list `[{t, mode}]` to turn mid-scene.
- `walk` and `run` are driven by distance travelled along `path`, so feet never slide. They need a path with at least two keys. For a cycle without travel add `"inPlace": true`.
- Anything referenced by `look` or `links` needs an `id`. The validator checks this.
- `look.w` is the head-turn strength (0 to 1). Use 0.3 to 0.6 for natural glances; 1.0 looks like a stare.
- Full field list: `references/storyboard.schema.json`. Allowed names: `scripts/vocab.mjs`.

## 4. Hard rules

**Composition (9:16)**
- Subject feet at 28 to 34% of frame height. Top of the subject below 60%.
- Keep 18 to 28% from the bottom free of important detail: captions and app UI live there.
- Medium-wide: camera distance = subject height x 8 to 9 at fov 42 to 44. Close-up: x 3 to 4 at fov 34 to 38. The validator warns above 45% or below 6% of frame height.
- Horizon at 40 to 55% of frame height.

**Parallax**
- Needs at least 3 depth layers 25+ units apart AND camera travel: a truck of 4+ units, or an orbit of 25+ degrees, or a crane of 2+ units. A static camera has no parallax.

**Motion**
- First 1.5 s must already move: camera, character or both. No static title card.
- One kind of camera motion per scene. Vary the `shot` label between consecutive scenes.
- Hold the final beat still for at least 0.8 s before the fade.

**Budget** (smooth preview, reliable render)
- At most 3 actors, 70 props (including scatter), 400 particles per scene.
- Scenes shorter than 1.2 s are unreadable; longer than 6 s need a second move.

**Integrity**
- Only vocabulary from `vocab.mjs`. No `Math.random`, no wall-clock time anywhere: same JSON, same pixels.
- **No silent fallback.** If validation or the smoke test fails, report the failure and stop. Do not substitute a default scene or a static image.
- Depict real people, deities and sacred places respectfully and neutrally; use `meditate`, `namaste` and architecture rather than caricature, and mark such scenes for client review.

## 5. Commands

```bash
# one-time: npm i three@0.186.1 ; pip install playwright && playwright install chromium ; ffmpeg on PATH
cd scripts
node validate_storyboard.mjs ../references/storyboard.example.json      # structure, vocabulary, timing, framing
node smoke_test.mjs          ../references/storyboard.example.json 30   # builds + evaluates all frames, no GPU
python render_video.py --story references/storyboard.example.json --still 5.0 --out still.png
python render_video.py --story references/storyboard.example.json --out story.mp4          # 720x1280
python render_video.py --story my.json --long 1920 --out story_1080.mp4                    # 1080x1920
```
Live preview: serve the folder and open `assets/starter.html?story=../references/storyboard.example.json`. Space = play/pause, slider scrubs.

## 6. Look dials

| Dial | Where | Effect |
| :--- | :--- | :--- |
| `style.hero` | one hex | clothing, accent (complement), props tint |
| `style.mood` / `scene.mood` | 8 moods | sky, fog, ground, light colours, light strength |
| `style.rampSteps` | 2 to 5 | 3 = classic cel; 2 = graphic; 5 = soft clay-like |
| `style.outline.scale` | number | ink thickness (0.6 delicate, 1 default, 1.6 bold) |
| `style.outline.enabled` | bool | `false` for the soft "clay" look |
| `style.palette` / `scene.palette` | hex overrides | pin any colour (ground, foliage, roof, accent) |
| `world.fog` | multiplier | 0 clear, 1 mood default, 2 misty |

## 7. Failure modes

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| Looks flat, like a cut-out | fewer than 3 depth layers, or static camera | add ridges at z -45/-85/-140; add a truck or orbit |
| Looks like plastic | ink off, or ramp too soft, or no rim light | `rampSteps` 3, `outline.scale` 1, keep mood lighting |
| Subject cut off or tiny | camera distance wrong | apply the distance rule in Section 4 |
| Character shows the back of its head | `face` wrong, or `look.w` too high | `face: "camera"` or a `[{t, mode}]` turn; lower `look.w` |
| Feet slide | `walk` with a single path key, or `inPlace` with a moving path | give the path a second key; remove `inPlace` |
| Look-at or rope goes to the world origin | target prop or actor has no `id` | add the `id`; run the validator |
| Frozen picture | an exception in the build | smoke test shows it; fix the storyboard, never fall back |
| Caption collides with the subject | subject too low | raise camera `look.y` less, so feet sit near 30% |

## 8. Output contract

Return the storyboard JSON only (valid against `storyboard.schema.json`), plus a 3-line director's note: logline, colour script (hero colour and mood per scene), and the camera move per scene. Then run the validator and smoke test and report their result in one line each.
