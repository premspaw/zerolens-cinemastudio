# Character, motion and prompt recipes

Contents: 1 Face rules - 2 Body recipe - 3 Hero library - 4 Motion recipes - 5 Text and number clay UI - 6 Video-model prompt template

All sizes are design units (360x640 canvas). Multiply by 4 for supersampled pixels.

## 1. Face rules (identical for every hero)
- Eyes: two white ellipses 24 wide x 28-30 tall (`#fffaf0`), centred +-26..28 units from the hero's vertical axis, at 45-55 % of body height from the top. Pupils `#2b1a10` radius 6-6.5 with a 4 unit white highlight at (+2, -2). Pupils shift up 3 units while the viewer reads the title, down 3 units while the number counts.
- Cheeks: coral ellipses 20x12 at alpha .5, 20-24 units outside each eye, lower.
- Mouth: quadratic smile (width 28, drop 16, stroke 5, round caps). "Ow" state: filled dark ellipse 14x18. No teeth, no eyebrows.
- Blink: eyes scale Y to 10 % and back over 0.14-0.16 s, twice per 5 s; squint (35 %) during effort.
- Small characters (caps, icons): scale the same rules down, eyes 16x19, pupils 4.5.

## 2. Body recipe
1. Silhouette: rounded rectangle, corner radius 30-45 % of the shorter side (blob), or ellipse.
2. Gradient: radial, centre (.35, .30), radius .9, stops 0 `hero_light`, .55 `hero_mid`, 1 `hero_dark`.
3. Highlight: white ellipse about 40x60, rotated 16-18 degrees, blurred 5 units, alpha .32-.35, upper-left.
4. Shadow: alpha of the silhouette blurred 3 units, shifted down 4 units, `shadow` tint at .45, baked under the sprite.
5. Surface detail (optional): speckles 0.8-2.2 units (stone), drips (honey, quadratic strokes width 9), seams (blocks), a 3-unit darker strip at the base, a 4-unit lighter strip at the top.
6. Contact shadow on the floor: blurred ellipse, rx = 0.55 x hero width, ry 12, alpha .35, shrinks to 50 % and fades when the hero is airborne.

## 3. Hero library
| Hero | Primitives |
|---|---|
| Jar | rounded body + lid rounded rect (`secondary_*`) + 2 drips |
| Boulder | wide blob (150x130), speckles, crack polyline (6 segments, width 3.2 dark) |
| Tower / stack | N tiers, widths 230/190/150/110/80, height 42, doorway arch on the bottom, gold finial on the cap, cap carries the face |
| Mug | cylinder blob + handle torus (ellipse ring) + steam as 3 small cloud puffs |
| Coin | circle, rim ring darker, embossed centre as a lighter inner circle |
| Lightbulb | circle + neck rect + base stripes + gold glow |
| Planet | circle + tilted ring ellipse (front half over, back half under) |
| Heart | two circles + rotated square, merged silhouette |
| Tooth | rounded square top + two rounded roots |
| Book | rounded rect + page stripe + spine highlight |
| Rocket | capsule + nose cone + two fins + flame puff |
| Fish / wave | ellipse body + triangle tail, or stacked arcs with foam puffs |

Props: wedge (triangle `#8496a5`, lighter left half), mallet (handle `secondary`, head steel `#7d8c98`), flag, sparkle (4-point star in `gold`).

## 4. Motion recipes (all functions of time, so the render is deterministic)
- Pop-in: `back(u)` with c1 = 1.70158, u = (t - tin) / 0.35; word rotation starts at +-2 degrees and eases to 0 over 0.5 s; staggered 0.25 s per word.
- Pop-out: scale `1 - cubic((t - tout) / 0.22)`.
- Drop: y = -430 x (1 - u^2) over 0.4 s with stretch (sx .92, sy 1.14). Impact spring from t0 + 0.4: s = exp(-5v) cos(16v); sx = 1 + .2 s, sy = 1 - .28 s. Smaller props use amplitude 0.7.
- Stack drop: 0.28 s fall from bottom_y + 70 above, spring `exp(-6v) cos(18v)`, amplitude .14 / .2; tier delay 0.32 s; cap amplitude x1.4.
- Hit reaction: sy -6 %, sx +3 % for 0.12 s on each mallet hit; mouth "ow" while being hit.
- Anticipation then burst: swell +10 % with 2 unit horizontal jitter (sin(90 t)) for 0.25 s, then scale to 0 in 0.12 s with 6 puff circles (radius 8 -> 42) and 10 chunks (speed 110-190, gravity 500).
- Hop: up 17-26 units over 0.55 s (sin), squash on lift, cascade 0.07 s per tier.
- Wiggle: rotation 5-6 degrees x sin(24-26 t) x exp(-2.2 t) from the last 0.6 s.
- Counter: `cubic((t - tstart) / 1.3)` x target, bar width follows the same easing.
- Camera: scale 1 -> 1.05 across the whole reel around the centre.

## 5. Text and number clay UI
- Text sprite = text with outline (stroke/2 x 4 px outside), shadow blurred 3 units, offset 4 units down.
- Pill: rounded rect (radius 40 units) behind the text, padded 18 x 7 units, accent fill.
- Number group: label 40 units + 260 x 18 unit track (`#b98a66` at 55 %) + fill (`hero_mid`), shadowed, popped in as one group.
- Subtitle: two lines, up to two colours (keyword in `highlight_word`), auto-shrink to 300-310 units width.

## 6. Video-model prompt template (for hero shots only)
```
Handmade claymation, 9:16, {seconds} s, locked camera / slow push-in.
Subject: a {hero} character with big glossy eyes, coral cheeks, simple smile, {action}.
World: {world}, soft golden light, shallow depth of field.
Material: plasticine with visible fingerprints, subtle grain, soft rounded edges.
Palette: sky {sky_top} to {sky_bottom}, floor {floor_light}, hero {hero_mid} with {hero_light} highlights, accents {accent}.
Motion: squash and stretch on landing, slight stop-motion stutter at 12 fps.
No text, no numbers, no logos, no watermark.
```
Feed the previous frame or a character sheet as the reference image so the hero stays identical across scenes. Re-time the clip to the audio in the engine; do not trust the model's clip length.
