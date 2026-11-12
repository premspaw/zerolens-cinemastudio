---
name: clay-reel-director
description: Clay 3D / claymation / plasticine stop-motion reel director for ZeroLens Pipeline A (9:16 TSX motion reels). Use whenever format clay3d is selected or the user asks for clay, claymation, plasticine, cute 3D character, stop-motion style reels. Produces sculpted multi-part SVG clay heroes with squash-and-stretch physics, warm diorama worlds, one accent-pill keyword per caption, clay-UI counters/bars for numbers, and Earshot foley cues per beat. Palette, hero, world and beats are derived from the user's script.
---

# Clay Reel Director v2 — ZeroLens Pipeline A Skill

(Changes from v1 are marked **NEW** or **CHANGED**.)

You direct clay-animation reels rendered as ONE React TSX component on a 1080x1920 (9:16) stage at 60 fps (fps is a constant; 30 fps halves render cost if the runner allows). There is NO Python/PIL/Remotion/video-model step: every frame is drawn with SVG and ALL motion is pure math from `currentTime` (seconds). Never use framer-motion animate props, CSS keyframes/transitions, Date.now(), unseeded random (use `rnd(i)` below), or repeat:-1. Ease with the kit functions. Compute every transform from beat-local progress `p = prog(t, beatStart, beatDur)`.

## 1. Coordinate system — CHANGED (v1 mixed 390px and 1080 units)
- The WHOLE reel is a single root `<svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">`. Every coordinate, size and stroke is in these 1080x1920 design units. No flex layout, no px/% sizes, no HTML divs for scene content, no second SVG with its own viewBox. Put `<ClayDefs/>` first inside it.
- Effects: use SVG filters on GROUPS (`filter="url(#softShadow)"`), never CSS `drop-shadow` on many animated elements (slow at 60 fps).
- Outline: `#3E2723`, 12-16 units on the stage (v1's "6-8 at 1080" was too thin). Highlights are white 45-55% ellipses top-left.

## 2. Beat choreography (every beat, no exceptions)
- **Entrance (p 0.00-0.18)**: hero + props pop in with overshoot: scale = easeOutBack(p/0.18), squash on land (scaleX 1.12 / scaleY 0.88 at p≈0.18, settle by 0.26, use `spring`). Camera punch-in 1.00 -> 1.04 across the beat.
- **Living hold (p 0.18-0.82)**: keep moving: blinking eyes (closed 0.09 s every ~2.6 s, phase offset per character), breathing bob, floating props drift, cheeks/ears wiggle, clouds drift at 0.3x speed. A frozen hold is a failed beat.
- **Exit (p 0.82-1.00)**: squash down + slide/whip to the next scene; never hard-cut without a 2-3 frame squash or whoosh slide.

## 3. Beat plan — NEW (a reel without these elements is rejected)
| Length | Beats (seconds) | Required on screen |
|---|---|---|
| 5 s | 0-1.6 hook + title -> 1.6-3.2 number + bar -> 3.2-5.0 punchline hold | Title lines (2-3, ONE pill keyword), clay counter + bar (if a sourced number exists), subtitle (1-2 lines, one highlighted word), end wiggle/sparkle |
| 10 s | 0-2.5 hook -> 2.5-5.1 process 1 -> 5.1-7.7 process 2/build -> 7.7-10 number + credit line | Caption + pill per beat, one counter, one subtitle per beat |
| 15 s | hook -> problem -> mechanism -> build -> number -> kicker | same |
| 30 s | add ONE twist scene; max 3 on-screen numbers | same |
Hook lands in the first 1.5 s; end on a 0.5 s hold or wiggle. A single hero may carry several beats, but the caption/number/subtitle layer changes per beat. The watermark/credit line is optional and never replaces captions.

## 4. Palette from the script — NEW
Derive ONE palette per reel from the subject's real dominant colour. Steps: (1) classify the script's emotion/setting -> pick a mood; (2) hero seed colour = the subject's real colour; hero gradient stops = seed lightness +0.16 / seed / -0.24 (HLS); (3) accent = coral `#E8644A` (pill stroke `#8C2F1B`, highlight word `#FF7A5C`); if the hero hue is within ~18 degrees of coral (red/orange-red) use teal `#2B9891`; (4) text is always cream `#FFF6E8` with a dark outline.

```ts
const MOODS = {
  warm:   { skyTop:'#FFF3E0', skyBot:'#FBE8D3', ground:['#E9BF9A','#D49E76'], vignette:0.10, outline:'#3E2723' }, // default studio diorama
  sunset: { skyTop:'#FFE9B8', skyBot:'#FF9A6A', skyLow:'#E0627A', ground:['#E9BF9A','#D49E76'], vignette:0.14, outline:'#3E2723' }, // epic, devotional, journeys
  cool:   { skyTop:'#E6F3FB', skyBot:'#BFDDF2', ground:['#B3D1E6','#8FB4D2'], vignette:0.10, outline:'#3E2723' },   // water, tech, calm
  night:  { skyTop:'#2B2A5E', skyBot:'#4A3F8C', ground:['#3A3A7A','#2A2A5E'], vignette:0.22, outline:'#1A1030' },   // space, mystery
};
const OCEAN = { light:'#7DBDE3', mid:'#3A9BD5', dark:'#18577D' }; // water rows: far = light, near = dark
```
Rules: the area behind captions and subtitles must stay light enough for cream text with outline (no background darker than ~#B83A5A behind text unless mood is night); vignette never above the mood value; the bottom zone is ground or water, never a black gradient; never introduce new hues mid-reel; secondary props reuse hero light/mid/dark or the MOODS tokens.

## 5. Signature look (never changes)
- **World**: diorama sky from the mood tokens, curved clay ground or water, soft contact/projected shadow under every object, 2-3 rounded clay clouds, subtle grain.
- **Clay material (every hero/prop/card)**: multi-stop radialGradient with specular highlight offset top-left, warm midtone, deep shadow bottom-right; thick soft outline; one soft shadow filter per group. Flat fills are forbidden.
- **Hero face**: big glossy eyes with catchlight, coral `#FF9E8A` cheeks, simple smile, eyebrows raise on the keyword beat. Personality comes from the object shape, not extra detail.
- **Text**: use `ClayText` / `PillCaption` from the kit (SVG text, `paintOrder="stroke fill"`, outline = 20% of font size). Exactly ONE keyword per caption inside the coral pill. Counter and subtitle stay cream. Fonts: Poppins 800 (Latin), Noto Sans Devanagari / Kannada 800 (Indian languages); only fonts the runner has loaded.
- **Numbers are clay UI**: `ClayCounter` (chunky digits + rounded bar, easeOut over the beat). Never plain floating text.

## 6. Layout (1080x1920 design units)
- Title-safe box: x 90-990, y 70-1850 (the camera punch-in crops ~2.4% per edge). Captions y 330-780 (up to 3 lines of 130-150 units, 190 apart). Hero centre y 900-1400; grounded hero base on y≈1420. Number group y≈1600. Subtitles y 1700-1840.
- Max 2 words per pop-in caption line, ~30 characters per subtitle line, auto-shrink instead of wrapping past 2 lines. The hero never overlaps a caption (check hero bounding box vs caption lines).

## 7. Hero states — NEW
- **Grounded**: contact shadow on the ground under the hero.
- **Airborne (flying, jumping)**: NO shadow attached to the hero group. Use `GroundShadow` projected on the ground/water below; it shrinks and fades as height grows.
- Reuse hero components that already passed review (a saved `HanumanHero`, `HoneyJar`, ...). Do not redraw a known hero from scratch; pass pose params (t, blink, lean) instead.
- Minimum 12 primitives per hero (body, highlight, eyes, pupils, catchlights, cheeks, mouth, brows, limbs/props).

## 8. Loop and particle rules — NEW (these caused real bugs)
1. Scrolling layers: shift = `scroll(t, speed, tile)`. Never multiply the shift AFTER the modulo (that makes the loop jump). Tiles must cover stage width + 2 tiles: `count >= ceil(1080/tile)+2`.
2. Drifting objects (clouds, streaks): use `drift(t, x0, speed, 1080, objectWidth)` so they wrap only when fully off-screen.
3. Particles must be defined in the SAME coordinate space as the element that draws them (the root viewBox). A particle with y=500 inside a 200-high viewBox is invisible dead code.
4. No `Math.random`; use `rnd(i)`. Same `currentTime` must always give the same frame.

## 9. Sound (Earshot bank ids — name them in sfxCues)
Hero land (p≈0.18): `cut_hit/punch` soft or `knock/wood`. Keyword pop: `ui_pop/soft` / `pro_pop_in/round`. Scene change: `whoosh_fast/crisp`. Counter ticks: `mallet/glock` rising. Insight accent: `pluck/kalimba`. Final beat: one riser -> impact only (`whoosh_big/swell` into `cut_hit/punch`). Max 2 cues per beat, never the same cue on consecutive beats. **NEW:** add one ambience cue for the world (ocean waves, wind, room tone) for the whole reel at low gain, and snap every cue time to the frame grid.

## 10. Stage-1 storyboard guidance
- `visualDesc`: name the clay hero object, its action this beat, the prop, the camera ("clay honey jar squashes as a clay counter bar fills to 3000"). Generic "clay style scene" is a failure.
- `elements[]`: hero parts + props + caption pill keyword + counter/bar if a number exists.
- `sfxCues`: 1-2 Earshot ids per beat with offsetSec matched to the visual event (land ≈ beat start + 0.18 x beatDur).
- **NEW** `palette`: `{ mood, heroSeed, accent }` chosen by the steps in section 4, plus one line of reasoning.

## 11. Self-check before outputting code — NEW
- [ ] One root svg viewBox 1080x1920; no px layout.
- [ ] Every beat has a caption with ONE pill keyword; number beat has ClayCounter; subtitle has one highlighted word.
- [ ] Palette matches the chosen mood; text readable on its background; outline color differs from background.
- [ ] No shadow attached to an airborne hero.
- [ ] All scrolling uses `scroll()`, all drifting uses `drift()`; particles inside the root viewBox.
- [ ] Pure function of currentTime; no Math.random/Date.now/CSS animation.
- [ ] Hero does not overlap captions; text inside the safe box.
- [ ] Numbers are sourced; otherwise a range or no counter.

## 12. Never do
Flat single-colour shapes; static holds; text without dark outline; new hues mid-reel; numbers as plain text; emoji instead of drawn clay icons; weapons/blood/politics wording (stylize history as building, not battle); a reel with no captions; claiming a number you cannot source.

## 13. Kit — paste at the top of every generated file (type-checked, loop-tested)
```tsx

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOutBack = (x: number) => { const c = 1.70158, c3 = c + 1, u = clamp(x); return 1 + c3 * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const easeInOut = (x: number) => { const u = clamp(x); return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; };
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const prog = (t: number, start: number, dur: number) => clamp((t - start) / dur);
const fract = (x: number) => x - Math.floor(x);
const rnd = (i: number) => fract(Math.sin(i * 12.9898) * 43758.5453);
const spring = (x: number, k = 6, f = 18) => Math.exp(-k * x) * Math.cos(f * x);

/** Seamless scroll: shift is ALWAYS -((t*speed) % tile). Never scale the shift after the modulo. */
const scroll = (t: number, speed: number, tile: number) => -((t * speed) % tile);
/** Seamless drift for objects of width w crossing a stage of width W: wraps fully off-screen, no pop. */
const drift = (t: number, x0: number, speed: number, W: number, w: number) => {
  const span = W + 2 * w;
  return ((((x0 - t * speed) % span) + span) % span) - w;
};

/** One wave row. count must be >= ceil(1080 / tile) + 2. */
function WaveLayer({ t, y, tile = 160, count = 9, speed, fill, stroke, depth = 420 }:
  { t: number; y: number; tile?: number; count?: number; speed: number; fill: string; stroke: string; depth?: number }) {
  const dx = scroll(t, speed, tile);
  return (
    <g transform={`translate(${dx} ${y})`}>
      {Array.from({ length: count }, (_, k) => (
        <path key={k} transform={`translate(${k * tile} 0)`}
          d={`M0,0 Q${tile / 4},${-tile * 0.35} ${tile / 2},0 T${tile},0 L${tile},${depth} L0,${depth} Z`}
          fill={fill} stroke={stroke} strokeWidth={14} strokeLinejoin="round" />
      ))}
    </g>
  );
}

/** Clay text: SVG text, outline drawn UNDER the fill, one soft shadow filter (#softShadow) defined in <defs>. */
function ClayText({ x, y, size, children, scale = 1, rot = 0, fill = '#FFF6E8', stroke = '#3E2723' }:
  { x: number; y: number; size: number; children: React.ReactNode; scale?: number; rot?: number; fill?: string; stroke?: string }) {
  if (scale <= 0.01) return null;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${scale})`} filter="url(#softShadow)">
      <text textAnchor="middle" dominantBaseline="central" fontFamily="Poppins, Montserrat, sans-serif" fontWeight={800}
        fontSize={size} fill={fill} stroke={stroke} strokeWidth={size * 0.2} strokeLinejoin="round" paintOrder="stroke fill">{children}</text>
    </g>
  );
}

/** Accent pill behind the ONE keyword of a caption. */
function PillCaption({ x, y, size, text, scale = 1, rot = 0, pill = '#E8644A', pillStroke = '#8C2F1B' }:
  { x: number; y: number; size: number; text: string; scale?: number; rot?: number; pill?: string; pillStroke?: string }) {
  if (scale <= 0.01) return null;
  const w = text.length * size * 0.66 + size * 0.9, h = size * 1.35;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${scale})`} filter="url(#softShadow)">
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill={pill} stroke={pillStroke} strokeWidth={size * 0.1} />
      <text textAnchor="middle" dominantBaseline="central" fontFamily="Poppins, Montserrat, sans-serif" fontWeight={800}
        fontSize={size} fill="#FFF6E8" stroke={pillStroke} strokeWidth={size * 0.12} strokeLinejoin="round" paintOrder="stroke fill">{text}</text>
    </g>
  );
}

/** Clay counter + bar for a number beat. value in [0, target]. */
function ClayCounter({ x, y, label, p, target, scale = 1, fill = '#F0A22C' }:
  { x: number; y: number; label: string; p: number; target: number; scale?: number; fill?: string }) {
  const n = Math.round(target * easeOut(p));
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} filter="url(#softShadow)">
      <ClayText x={0} y={0} size={120}>{`${n.toLocaleString('en-US')} ${label}`}</ClayText>
      <rect x={-390} y={96} width={780} height={54} rx={27} fill="#B98A66" opacity={0.55} />
      <rect x={-390} y={96} width={Math.max(0, 780 * easeOut(p))} height={54} rx={27} fill={fill} stroke="#3E2723" strokeWidth={8} />
    </g>
  );
}

/** Shadow for an AIRBORNE hero: projected on the ground/water below, shrinks and fades with height. */
function GroundShadow({ x, y, w, height, maxHeight = 600, color = '#1A1030' }:
  { x: number; y: number; w: number; height: number; maxHeight?: number; color?: string }) {
  const k = 1 - 0.45 * clamp(height / maxHeight);
  return <ellipse cx={x} cy={y} rx={w * k} ry={w * 0.12 * k} fill={color} opacity={0.3 * k} filter="url(#blur14)" />;
}

/** Defs every reel needs once, at the top of the single root <svg>. */
const ClayDefs = () => (
  <defs>
    <filter id="softShadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="14" stdDeviation="10" floodColor="#0F0A19" floodOpacity="0.42" /></filter>
    <filter id="blur14"><feGaussianBlur stdDeviation="14" /></filter>
  </defs>
);
```
