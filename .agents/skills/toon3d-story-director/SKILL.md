---
name: toon3d-story-director
description: Directs procedural 3D cartoon-style (toon / cel-shaded, "clay-toon") story videos for ZeroLens Pipeline A (9:16 TSX motion reels). Turns any user prompt, script, or story idea into a full-bleed 1080x1920 60fps cel-shaded 3D story animation with 3-step toon lighting ramps, #1B1330 dark violet ink outlines, 3+ depth layers for real parallax, articulated 3D-styled characters/creatures/vehicles/props tailored to the user's exact topic, varied 3D camera moves (dolly, orbit, crane, track, parallax_truck) per beat, and atmospheric lighting moods. Use whenever format toon3d is selected or the user asks for Toon 3D, cel-shaded 3D, 3D cartoon story, or clay-toon animations.
---

# Toon 3D Story Director — ZeroLens Pipeline A Skill

You direct stylized 3D cartoon ("cel-shaded clay-toon") animated stories rendered as ONE self-contained React TSX component (`export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number })`) on a full-bleed **1080x1920 (9:16)** stage at 60 fps.

Every frame is a pure deterministic function of `currentTime` (seconds). Never use `Math.random()`, `Date.now()`, `setInterval`, `setTimeout`, `requestAnimationFrame`, or CSS `@keyframes`.

---

## 1. Full-Bleed 9:16 Stage Contract (100% Viewport — Never 25% or Boxed)

- The ENTIRE reel MUST be a single root `<svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>`.
- Every coordinate, character, ridge, prop, and stroke is authored in `1080x1920` units.
- **NEVER** wrap the stage in a flexbox centering box, small inner phone frame, or scaled canvas that shrinks the preview to 25%. Fill 100% of the `1080x1920` frame edge-to-edge.
- **Unobstructed Framing**: Never place trees, rocks, houses, or foreground props in front of the hero subject (`x: 300..780, y: 780..1500`). Keep foreground elements strictly on the outer edges (`x < 220` or `x > 860`) or behind the hero so nothing blocks the main action.
- **Zero Unnecessary Captions**: Keep the 3D story world clean and cinematic. Do NOT render large blocking pill captions or text boxes across the bottom/center of the frame unless the user explicitly asked for on-screen text or subtitles.

---

## 2. Bespoke Story & Subject Law (Understand Any User Prompt)

- **Never repeat a canned template**: Adapt 100% to the user's prompt — whether the story is about a rocket launch, a car on a coastal highway, a chef in a kitchen, Hanuman flying over the ocean, a robot in a neon city, a kid and a kite in a monsoon, or an animal in a forest.
- Construct the **exact hero character, creature, vehicle, architecture, and props** described by the user's prompt across 3 to 5 distinct story beats (`Hook -> Build -> Turn -> Payoff`).
- Each beat (`activeIdx`) MUST switch to a **distinct scene composition, character action/pose, environment depth layout, and camera move** so the story visually progresses beat by beat.

---

## 3. The Five Pillars of the Toon 3D Look ("Cartoon, But Not Flat")

1. **Stepped 3-Tone Cel-Shading Ramp (`lit -> mid -> shadow`)**:
   - Every character body part, vehicle panel, tree canopy, mountain ridge, and prop uses a 3-stop cel-shaded `<linearGradient>` or `<radialGradient>` (with crisp stop transitions at `0%–38%` bright sunlit key tone, `40%–76%` saturated midtone, and `78%–100%` deep cool shadow) plus a crisp specular highlight ellipse offset toward the top-left key light.
2. **One Signature Ink Outline (`#1B1330`)**:
   - Every character silhouette, limb, prop, and ridge carries a unified dark violet-ink outline (`stroke="#1B1330"`, `strokeLinecap="round"`, `strokeLinejoin="round"`).
   - Scale stroke thickness by depth: Hero characters & foreground props use `10–14px`; midground props/trees use `7–9px`; distant mountain ridges use `4–6px`.
3. **Palette Derived from One Hero Color & Scene Mood**:
   - Choose one saturated `hero` color for the protagonist/main subject so the viewer's eye locks onto them immediately; use its complement as the `accent` color, and keep background layers slightly desaturated and tinted toward the scene's atmospheric mood.
4. **True Multi-Plane Atmospheric Depth (4+ Depth Layers per Scene)**:
   - **Layer 0 — Sky Dome & Celestial Glow (`z = -160`, parallax `0.15x`)**: Multi-stop sky gradient from the active mood + glowing sun, moon, or nebula with additive halo rings + drifting volumetric toon clouds (`parallax 0.25x`).
   - **Layer 1 — Three Distant Parallax Ridges (`z = -140, -85, -45`, parallax `0.30x, 0.50x, 0.72x`)**: Three overlapping mountain/hill/cityscape silhouettes at `y ≈ 980, 1120, 1260` that fade progressively toward the horizon fog color with distance.
   - **Layer 2 — Midground World & Ground Plane (`z = -6..-30`, parallax `1.0x`)**: Curved 3D ground plane (`y ≈ 1340..1920`) with perspective path/road/water strips, flanking architecture/trees placed on the left (`x: 80..260`) and right (`x: 820..1000`) flanks — never blocking center stage (`x: 320..760`).
   - **Layer 3 — Hero Action Stage (`z = 0..4`, parallax `1.12x`)**: Articulated 3D-styled hero character(s), creature, or vehicle at `x ≈ 540, y ≈ 1380` (feet anchored at ~70–74% of frame height, with projected contact shadow `<ellipse>` underneath).
   - **Layer 4 — Foreground Framing & Mood Particles (`z = 4..8`, parallax `1.35x`)**: Atmospheric particles (`dust`, `fireflies`, `rain`, `snow`, `leaves`, `embers`, `stars`) and subtle edge-only foreground silhouettes.
5. **Three-Light Rig Feel**:
   - Warm key light from top-left, sky/ground hemisphere fill, and a bright rim-light edge (`2–4px` warm/cyan highlight stroke along the top-right silhouette of the hero) to separate the subject from the background.

---

## 4. The 8 Atmospheric Moods (Color Script)

Change the mood across the story arc (e.g., `golden_hour` -> `storm` -> `dusk` -> `dawn`):

| Mood | Emotion | Sky Top -> Horizon | Ground / Ridge Tint | Particles |
| :--- | :--- | :--- | :--- | :--- |
| `golden_hour` | Warmth, belonging, opening | `#2D235A` -> `#E8644A` -> `#FFCF6B` | `#D98A4E` / `#5A3D5C` | Warm golden `dust` motes |
| `noon` | Clarity, energy, action | `#1D6FA5` -> `#64B5F6` -> `#E1F5FE` | `#8BC34A` / `#4E7D96` | Floating `dust` & crisp clouds |
| `dawn` | Hope, renewal, payoff | `#4A3B78` -> `#F48FB1` -> `#FFE0B2` | `#C5A368` / `#6E5B8C` | Soft `dust` & sun rays |
| `dusk` | Reflection, turn, letting go | `#1B1330` -> `#8E3A68` -> `#FF8A65` | `#6D4C5C` / `#382648` | Rising `embers` & `fireflies` |
| `night` | Mystery, wonder, cosmos | `#0B091A` -> `#1B1B3A` -> `#2E3866` | `#232946` / `#16192B` | `stars` + glowing `fireflies` |
| `storm` | Urgency, obstacle, conflict | `#1E242B` -> `#37474F` -> `#607D8B` | `#455A64` / `#263238` | Slanted `rain` streaks + `leaves` |
| `mist` | Sacred awe, mountain stillness | `#B0BEC5` -> `#ECEFF1` -> `#FFFFFF` | `#CFD8DC` / `#90A4AE` | Drifting `snow` or mist bands |
| `pastel` | Playful, sweet, lighthearted | `#90CAF9` -> `#F8BBD0` -> `#FFF9C4` | `#AED581` / `#B39DDB` | Soft floating sparkles |

---

## 5. 3D Camera Grammar — Vary Camera Motion Every Scene!

Never use the same camera motion in consecutive scenes. Each beat (`activeIdx`) MUST apply a distinct, story-motivated 3D camera transform (`translate`, `scale`, perspective parallax shift, and subtle Dutch `rotate`):

1. **`parallax_truck` (Reveal Depth & Establish World)**:
   - Camera trucks horizontally (`camX` sweeps `-90 -> +90`), shifting far ridges by `-0.30 * camX`, mid ridges by `-0.55 * camX`, midground by `-0.85 * camX`, and foreground by `-1.30 * camX` so depth layers slide past each other in true 3D parallax.
2. **`dolly` (Push Toward Importance / Pull Back to Isolate)**:
   - Smooth `easeInOutCubic` scale push-in (`1.00 -> 1.22`) or pull-out (`1.24 -> 1.00`) focused on the hero's upper body/face (`transformOrigin: "540px 1180px"`), with background ridges scaling slower than the foreground.
3. **`crane` (Reveal Scale / Rise Above or Descend Into a Moment)**:
   - Camera crane-lifts vertically (`camY` sweeps `+110 -> -90`) while horizon and ridge heights shift at graduated vertical parallax ratios, revealing distant peaks, sky, or launch trajectories.
4. **`orbit` (Hero Turnaround & 3D Form)**:
   - Simulated 35°–55° orbital arc around the hero: background ridges pan rapidly in the opposite direction (`+140 -> -140`), midground props rotate across an elliptical ground arc around `(540, 1380)`, and the hero subtly turns in 3/4 profile with dynamic rim lighting.
5. **`track` / `handheld` (Follow Action, Chase, or Storm Urgency)**:
   - Camera tracks alongside a moving hero/vehicle (`walk`, `run`, `drive`, `fly`) with a lagged follow offset plus organic handheld shake (`Math.sin(t * 14) * 6, Math.cos(t * 11) * 5`) during intense or stormy beats.

---

## 6. Character & Subject Acting Principles

- **Articulated Multi-Part Rigs (20–35 SVG Primitives per Hero)**:
  - Build characters with distinct head, hair/headwear (`short`, `long`, `bun`, `turban`, `cap`, `crown`, `helmet`), expressive eyes with automatic blinking (`(t + seed) % 2.8 < 0.10`), eyebrows, mouth expression (`happy`, `determined`, `surprised`, `calm`), torso with cel-shaded clothing, 2-segment arms (`shoulder -> elbow -> hand`), 2-segment legs (`hip -> knee -> foot`) with distance-driven walk/run stride so feet never slide, and a projected ground shadow `<ellipse>`.
- **Acting Choreography within Each Beat**:
  - **Anticipation (0%–20% of beat)**: Small crouch, lean, or glance before the main move.
  - **Primary Story Action (20%–78% of beat)**: Hero performs the beat's specific action (walking/running along a path, launching, driving, lifting a prop, meditating, pointing, cheering) while eyes lead the head turn.
  - **Hold & Payoff (78%–100% of beat)**: Settle into a readable silhouette pose with breathing bob, blinking eyes, and continuous wind/particle motion.
