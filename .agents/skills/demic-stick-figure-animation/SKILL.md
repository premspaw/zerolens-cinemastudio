---
name: demic-stick-figure-animation
description: Analyze and generate DEMIC-style minimalist 2D stick-figure contrast animations (split-screen comparisons and before/after rewind sequences) as programmatic HTML5 Canvas, SVG, or React TSX 9:16 video templates using Gemini 4 Argon, Gemini 4 Hydrogen, or Gemini 4 Carbon. Use whenever format stickman is selected or the user asks for stickman, stick-figure animations, DEMIC-style comparison reels, minimalist moral/productivity story animations, or before/after rewind explainers.
---

# DEMIC Stick-Figure Animation Template Engine (`stickman`)

Create high-retention 9:16 minimalist stick-figure animations inspired by the DEMIC visual storytelling format, compiled as a deterministic 60fps `GeneratedReel({ currentTime = 0 })` component for ZeroLens Pipeline A (`1080x1920` logical stage or full-bleed responsive container).

## 1. Visual Style & Aesthetic Specification

Every animation generated with this skill follows these strict visual invariants:

### Stage & Background
- **Aspect Ratio & Framing**: Full-bleed 9:16 vertical stage (`width: '100%', height: '100%'`).
- **Textured Parchment Backdrop**: Warm vintage paper gradient (`#E4DFD3` center to `#C8C1B2` vignette edges) overlaid with a subtle procedural noise texture (`4%` opacity) and faint diagonal paper-grain lines.
- **Horizon / Ground Line**: A crisp horizontal black line (`#161614`, `5px` stroke) positioned around `71%` height (`Y ≈ 1360` in 1920 coordinate space / `Y ≈ 680` in 960 viewBox).
- **Subtle Grass Tufts**: Minimalist 3-blade W-shaped black line tufts (`2.5px` stroke) spaced periodically along the ground line.
- **Below-Ground Band**: A clean, slightly lighter cream band (`#EDE9DF` fading into `#D6CFC0` with fine diagonal hatching) below the ground line where comparison labels sit.

### Color Palette (Strict 4-Color Ink Discipline)
- **Primary Ink Black (`#161614`)**: Character limbs, outlines, ground line, neutral typography, and clock/prop frames.
- **Pure Fill White (`#FFFFFF`)**: Stick-figure head fills, clock face fill, and thought bubbles.
- **Signal Crimson Red (`#D93829`)**: Highlighted contrast words, heart leaves, lightning bolts, VHS rewind arrows (`<<`), winning counters, and female dress fills.
- **Earthy Prop Tones**:
  - Terracotta / Wood (`#C86D44` to `#B85A32`): Flowerpots, workbenches, tree trunks.
  - Sage Botanical Green (`#6E9942`): Plant stems, leaves, and tree canopies with subtle 45-degree diagonal line hatching.
  - Storm Charcoal (`#4A4642`): Anger clouds with hand-drawn diagonal scribble lines inside.

### Typography Hierarchy (Strict Safe-Box & No-Subtitle-Box Law)
- **Font Family**: `'Inter'`, `'Montserrat'`, or `'Plus Jakarta Sans'`, geometric sans-serif, `fontWeight: 800`, all-caps, crisp tracking (`0.06em–0.08em`).
- **Top Header / Moral Hook**: Bold 2-line punchline strictly inside the top safe zone (`y: 120..260`, `x: 90..990` on `1080x1920`, max `22–26` characters per line wrapped via `<tspan>` so it NEVER overflows off-screen or outside a box) — Line 1 in `#161614`, Line 2 emphasis in `#D93829`. Typewriter reveal near the payoff beat (`~35ms` per character) derived strictly from `currentTime`.
- **Split-Screen Character Labels**: Short 1–3 word labels centered cleanly directly below each figure in the below-ground cream band (`y > 1400`, `#161614` left, `#D93829` right).
- **Live Counters (`#1` vs `#17`)**: Extra-bold tabular numerals anchored on props/workbenches when comparing output or habits.
- **ZERO Full-Script Caption Boxes**: Never draw a narration subtitle bar, floating caption box, or text card over the stickman characters or center animation stage.

## 2. Stick-Figure Character Rig Specification

Draw characters procedurally using SVG `<g>` paths or deterministic `<canvas>` driven strictly by `currentTime` with `strokeLinecap="round"` and `strokeLinejoin="round"`:
- **Head**: Crisp circle, `#FFFFFF` fill, `#161614` stroke (`5px–6px`).
- **Torso**: Slightly pitching ink stroke (`8px–9.5px`).
- **Articulated 2-Segment Arms & Legs**: Shoulder -> elbow -> hand, hip -> knee -> foot anchored to the ground line (bending when kneeling or leaning).
- **Character Differentiators**:
  - Optional flowing `#161614` hair silhouette + `#D93829` trapezoidal dress with `#161614` outline.
  - Minimalist stick torso for neutral/male figure.
- **Expressions**:
  - **Calm / Happy**: Crisp eye dot + curved smile arc.
  - **Angry / Shouting**: Angled `-25deg` brow slash, wide open oval mouth, jagged acoustic zig-zag shockwaves.
  - **Sad / Wilted**: Downward brow + inverted mouth arc + slight forward head pitch.

## 3. Core Narrative Archetypes (Adaptable to Any Prompt Duration & Uploaded Audio)

- **CRITICAL MULTI-BEAT & UPLOADED AUDIO RULE**: Never collapse a multi-sentence script or uploaded voiceover (e.g. 20s–60s audio) into just 2–3 static acts! When a storyboard has `N` beats (e.g. 8–20 phrase-synced beats) or `words[]` timestamps, render **every single beat** (`switch (activeIdx)`) with a fresh stickman pose, prop interaction, camera framing, and top 2-line punchline revealed progressively word-by-word via `activeBeat.words` (`currentTime >= w.start`), driving subtle stick-figure gesture/expression/head-tilt micro-pulses on every spoken word!
1. **Archetype A — Sequential Story / Rewind Progression**:
   - Early beats act out the setup/problem phrase-by-phrase with evolving props (wilted plant, storm cloud, ticking clock, desk clutter, lightning).
   - Pivot beat optionally inserts crisp horizontal scanlines + twin red rewind triangles (`<< REWIND`) or an insight spark.
   - Payoff beats act out each positive step and transformation phrase-by-phrase, culminating in the bold 2-line moral header.
2. **Archetype B — Simultaneous Split-Screen Race ("Perfectionist vs. Action Taker")**:
   - Top wall clock hands sweep continuously from `currentTime` while each beat escalates the visual contrast, prop stack, expressions, and red tabular counters (`#1 -> #17`).
3. **Archetype C — Multi-Beat Narrated Stickman Story (Uploaded Voiceover / Long Reels)**:
   - Each spoken beat (`BEATS[activeIdx]`) stages a distinct stickman vignette matching that exact spoken sentence, while `activeBeat.words` drives word-by-word arm gestures, speaking mouth/brow shifts, prop pops, and progressive 2-line top header word highlights (`#161614` + `#D93829`).

## 4. Pipeline A Determinism & Gotchas
- **Zero randomness or wall-clock timers**: Never call `Math.random()`, `Date.now()`, `setInterval`, or `requestAnimationFrame`. Compute every angle, path dashoffset, typewriter slice, particle, and counter from `currentTime`.
- **Zero unoutlined flat shapes**: Every prop (pots, clouds, hearts, benches, tree canopies) must carry a consistent `#161614` black ink outline and diagonal hatching where filled.
- **Zero Neon / Dark Mode / Technical HUD**: Stick strictly to the parchment cream, ink black, white, crimson red, sage green, and terracotta palette. Never render `"60 FPS"`, `"SEED"`, `"PHASE"`, or template names on screen.

