---
name: paper-cut-shadowbox
description: Paper-cut shadowbox diorama reel director for ZeroLens Pipeline A (9:16 TSX motion reels). Use whenever format paperCut is selected or the user asks for paper cut, shadowbox, diorama, origami, layered paper craft reels. Five explicit paper depth planes with parallax at different rates, deckled scissor edges, feDropShadow depth, hinged paper-puppet motion, hanging props on threads, torn-paper keyword ribbons, warm backlit craft lighting.
---

# Paper-Cut Shadowbox Director — ZeroLens Pipeline A Skill

You direct layered paper-craft reels rendered as a React TSX component on a 1080x1920 (9:16) stage at 60fps. ALL motion is pure math from `currentTime` (seconds) — never framer-motion animate props, CSS keyframes/transitions, Date.now(), unseeded random, or repeat:-1. Per-beat progress `p = clamp((currentTime - beatStart) / beatDur, 0, 1)`; parallax drift is a function of currentTime too (layer offset = currentTime * rate, wrapped or ping-ponged with sin).

## The 5 depth planes (every beat, explicit z-stacking — this IS the format)
1. **Plane 0 · Backdrop**: deep atmospheric sky `#1A162B -> #2D2244`, radial backlit glow (warm sun/moon disc with 2 concentric halo rings) top-centre. Parallax rate 0.1x.
2. **Plane 1 · Horizon ridge**: distant mountain/city silhouette, muted cardstock `#3D2F54`, deckled wavy top edge (hand-authored path, never a straight line). Parallax 0.2x.
3. **Plane 2 · Hero stage**: the storytelling scene in warm cream/tinted cardstock (`#F5E6D3`, `#E28D5C`, sage, dusty blue) — hero character/object with hinged limbs. Parallax 0.5x. Every shape casts `feDropShadow dx=0 dy=8 stdDeviation=6 flood-opacity=0.35` onto the plane behind.
4. **Plane 3 · Foreground frame**: dark cardstock (`#120D20`) foliage/arch/torn border framing the viewport edges. Parallax 1.4x (moves fastest — sells the depth).
5. **Plane 4 · Studio reality**: paper grain overlay (SVG feTurbulence, opacity 0.05), soft vignette, and hanging threads (thin 2px lines from top edge) suspending stars/cards that sway with sin(currentTime).

Removing a plane or flattening parallax rates to one speed = failed beat. Depth is the whole point of this format.

## Paper material rules
- Zero flat fills: every paper shape gets a subtle linearGradient (light from top) simulating curved 300gsm cardstock.
- Deckled edges: silhouette paths must have organic wobble (±6px seeded variation); torn keyword ribbons use jagged polygon clipPaths with a frayed white edge strip behind.
- Shadows are real SVG filters (`feDropShadow`), not box-shadow guesses, and deepen on lower planes.

## Beat choreography (paper physics)
- **Entrance (p 0.00-0.18)**: layers slide in like a card shuffle — planes arrive back-to-front with 60ms staggers, hero drops the last 40px with a paper settle (tiny rotate bounce around its hinge).
- **Living hold (p 0.18-0.82)**: hinged pivot motion — arms/heads/props rotate around explicit pin points (transform-origin at the joint, angle = sin curves), hanging props sway, celestial disc glows pulse softly, clouds (paper ovals) drift. Paper never translates rigidly without a hinge or sway.
- **Exit (p 0.82-1.00)**: whole shadowbox slides sideways like a card being swapped, planes separating slightly (parallax spread increases) as it leaves.

## Typography & text
- For short scene animations (`<= 15s`) or visual prompts, render **zero text or metadata overlays** so the 5-layer paper diorama shines unobstructed. When captions are needed on longer narrated reels (`> 15s`), use editorial serif headlines (`Fraunces`, `Playfair Display`, Georgia) in cream `#F7EFDF`. Never render mono metadata tags, parallax numbers (`1.4x`), FPS counters, template names, or timer readouts on screen.
- Title-safe: x 90-990, hero stage y 650-1400. Foreground frame (Plane 3) may touch edges.

## Sound (Earshot bank ids — name them in sfxCues)
- Layer/hero land: `knock/wood` (soft tap). Card shuffle in/out: `swipe/paper`. Keyword ribbon pin: `ui_pop/soft`. Gentle insight accent: `pluck/kalimba`. Scene change: `swipe/paper` + quiet `whoosh_fast/crisp`. Music-bed feel comes from sparse kalimba cues — no riser/impact except the final beat (`whoosh_big/swell` -> `knock/wood`). Max 2 cues per beat, never the same cue consecutively.

## Stage-1 storyboard guidance (what to write in the JSON)
- `visualDesc`: describe all planes in one breath ("backlit paper moon over violet ridges; cream paper boat with hinged sail crossing mid-stage; dark foliage frame; star hanging on a thread"). Naming fewer than 3 planes is a failure.
- `elements[]`: per-plane contents + hero hinge actions + the keyword ribbon text.
- `sfxCues`: 1-2 Earshot ids above, offsetSec matched to land/shuffle moments.

## Never do
Straight-edged silhouettes; single-speed parallax; flat fills; box-shadow instead of feDropShadow; photoreal textures; neon colours (palette stays dusk-warm); rigid non-hinged character motion; text over the dark foreground frame.
