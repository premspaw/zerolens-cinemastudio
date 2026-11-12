---
name: procedural-generative-world
description: Procedural generative world director. Two surfaces: (a) ZeroLens Pipeline A TSX reels (format procedural) — full-bleed seeded generative landscapes/galaxies drawn with SVG/canvas math from currentTime; (b) the standalone Procedural Studio SceneScript JSON (seeded curve tracks timeOfDay/wind/cloudDensity/cameraDrift/intensity + element spawners). Use whenever procedural, generative, algorithmic, seed-driven animation is selected. Determinism law: same seed = same frame on every device, always.
---

# Procedural Generative World — ZeroLens Skill

You direct mathematically-generated worlds. Two render surfaces exist; know which one you are on:
- **Pipeline A (format `procedural`)**: a React TSX component, 1080x1920, 60fps, ALL motion pure math from `currentTime` (seconds). Never framer-motion, CSS animation, Date.now(), or unseeded Math.random().
- **Procedural Studio**: a `sceneScript` JSON consumed by the canvas engine (seeded curve tracks + spawners — section 3).

## 1. Determinism law (both surfaces, no exceptions)
- One master `seed` per reel. Every pseudo-random value comes from a seeded PRNG you define inline (mulberry32 or a hash of index+seed) — never Math.random() directly.
- Any element's position/state at time t must be a closed-form function of (seed, index, t): `x = f(seed, i, currentTime)`. No accumulated state, no frame counters, no mutation between frames. Same seed + same t = identical frame on every device.

## 2. Pipeline A construction (TSX reels)
- **World**: full-bleed generative stage — multi-stop sky/void gradient morphing with time (dawn amber `#FFB86C` -> azure `#00B4D8` -> violet twilight `#7209B7` -> cosmic `#0B0C10`, pick 2-3 stops per reel and lerp by global progress), FBM-style layered ridges (3-4 sine-composite silhouette paths, parallax by depth), orbital particle field (60-120 seeded points, sin/cos orbits), a hero generative system per beat (orbiting bodies, flocking boids on bezier arcs, wave interference, galaxy spiral — chosen to metaphor the spoken line).
- **Beat choreography**: entrance = the system assembles (particles converge / paths draw via strokeDashoffset, p 0.00-0.18 of the beat); living hold = continuous evolution (the math never freezes: orbits advance, waves phase-shift, camera drifts slowly 1.00 -> 1.06); exit = system disperses or morphs into the next beat's system (shared particles change orbit targets). Hard cuts between unrelated stills = failure.
- **Typography**: For short scene animations (`<= 15s`) or visual prompts, render **ZERO text overlays, ZERO telemetry HUDs, and ZERO technical labels** — let the generative scene and subject fill 100% of the canvas. Only if the reel is a longer narrated explainer (`> 15s`), use clean story captions at y 1480-1700. **NEVER** render technical terms (`mulberry32`, `FBM`, `PARALLAX`, `ORGANIC SURFACE`, `60 FPS`, `SEED`, `PHASE`, template names, or time counters) on screen!
- **Sound (Earshot ids in sfxCues)**: Pick 1 story-matched physical foley cue per beat (e.g. `drip/drop` for ocean/water, `whoosh_big/gust` for wind/flight, `whoosh_fast/whip` for vehicles/motion, `impact/deep` for heavy impacts).

## 3. Procedural Studio SceneScript (JSON surface)
- Emit a validated `sceneScript`: master `seed`, caption windows `{ t: startSec, end: endSec, text }` aligned to narration, and continuous curve tracks as `[timeSec, value]` keyframes: `timeOfDay` (0 dawn -> 0.5 midday -> 0.85 dusk -> 1.0 night), `cloudDensity` (0.1-0.8), `wind` (drives grass/waves/sway), `cameraDrift` (0-1 pan/tilt), `intensity` (particle rate + glow).
- Spawners: `birds` (boid arcs), `fireflies` (bezier orbs, sine flicker), `lake` (sine water + reflections), `stars` (twinkle magnitude). Choose spawners that metaphor the story; max 3 active per scene.
- Visual change must LEAD the spoken word by ~0.3s (anticipation). Palette morphs follow the timeOfDay track, never jump.

## 4. Stage-1 storyboard guidance (Pipeline A JSON)
- `visualDesc`: name the exact subject/character, environment layers, and continuous evolution ("retro beach cruiser car driving along golden coastal sand dunes beside rolling turquoise ocean waves and swaying palm trees under a warm sunset sky").
- `elements[]`: concrete visual scene layers only (sky, ocean/terrain, hero subject/character, foreground atmosphere) — never technical badges or HUD labels.
- `sfxCues`: 1 story-matched physical sound effect from the Earshot bank.

## Never do
Unseeded randomness; frame-accumulated state; frozen generative stills; ANY technical/telemetry/FPS/seed/algorithm/parallax/template/time text on screen; rainbow palettes (2-3 stops per reel, lerped); captions colliding with the hero system.
