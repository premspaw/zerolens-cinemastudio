# World kit

Everything in a scene lives in `scene.world`. Build it in **depth**: the camera sees foreground, midground, background and sky, and parallax needs all four.

## Depth recipe

| Layer | z range | What goes there |
| :--- | :--- | :--- |
| Foreground | 0 to 6 | flowers, rocks, grass, a fence. Small, sparse, never blocking the subject |
| Action | -2 to 4 | actors and the prop they interact with |
| Midground | -6 to -30 | trees, houses, huts, a temple, mountains' feet |
| Background | -45, -85, -140 | three `ridge` layers (nearer ones lower, farther ones taller and hazier) |
| Sky | far | `sun` or `moon` at z -150 to -170, `cloud` props at z -60 to -90 |

## Ground

`"ground": { "color": "#a9b552", "radius": 140, "patches": 14, "grass": 140 }`. Defaults are good. `"ground": false` removes it (for a sky-only or floating scene). `grass` is a count of small tufts; set it to 0 for plazas or snow.

## Ridges (parallax layers)

`{ "kind": "ridge", "z": -85, "height": 24, "seed": 4, "peaky": true, "color": "#..." }`. Each is an extruded silhouette with ink. Colour fades toward the fog with distance automatically. Use different `seed`s so the skylines differ. Raise `peaky` for mountains, leave it off for rolling hills.

## Props

`{ "id": "t1", "prop": "temple", "pos": [15, 0, -28], "s": 1.3, "rotY": 20, "opts": { ... } }`. `s` is scale. `rotY` is degrees. Give a prop an `id` if anything refers to it (`look`, `links`, camera).

| Prop | `opts` | Notes |
| :--- | :--- | :--- |
| `tree` | | round foliage, sways |
| `pine` | | three cones; good in cold or mist scenes |
| `palm` | | curved trunk, fronds sway; coastal and southern scenes |
| `rock` | | faceted boulder; scale up for outcrops |
| `house` | `color`, `roof`, `lit: true` | lit window for dusk and night |
| `hut` | | round hut with thatch cone |
| `temple` | `tiers` (default 5), `color` | stepped gopuram-like tower with a golden finial and a doorway |
| `mountain` | `radial` (4 = pyramid, 6 to 8 = rounded), `h`, `w`, `snow`, `color` | huge: use `s` 2 to 4 at z -110 to -140 |
| `cloud` | `speed` | drifts along x; `s` 3 to 5; place at y 15 to 25 |
| `sun` | `color`, `glow` | emissive disc plus halo; `s` 8 to 10 at z -160 |
| `moon` | | pale disc with craters and halo |
| `kite` | `color` | diamond kite with a wavy tail; give it an animated `path` to fly |
| `lantern` | `color` | flickering warm glow |
| `diya` | | small clay lamp with a flame and glow |
| `flower` | `color` | sways; for foreground |
| `fence` | `n` (posts) | line of posts and rails |

A prop can fly or slide: `"path": [ { "t": 0, "pos": [..] }, { "t": 3.5, "pos": [..], "ease": "inOutSine" } ]`.

## Scatter

`{ "prop": "tree", "count": 8, "area": [xmin, zmin, xmax, zmax], "s": [0.9, 1.5], "seed": 4, "avoid": [[x, z, radius]] }` places seeded copies with random rotation and scale. Always add an `avoid` circle around the action so foreground scatter never covers the actors. Use different `seed`s for different groups.

## Particles

`{ "kind": "rain", "count": 220, "area": [30, 16, 30], "center": [0, 8, -2] }`. `area` is the box size `[w, h, d]`, `center` is its middle. Kinds: `dust`, `fireflies`, `rain`, `snow`, `leaves`, `embers`, `stars`. Keep count under 400. Pairings are in `look-bible.md`.

## Scene recipes

**Village hill (golden_hour, noon).** 3 ridges; `hut` and `house` at z -15 to -28; a `temple` at the far right; `tree` scatter left, `pine` scatter right; `flower` scatter in the foreground with an `avoid` around the actors; 2 clouds; `dust`.

**Temple courtyard (dawn, mist).** `temple` `s` 1.0 to 1.4 at z -7; two `diya` at its feet; two `lantern`s at 2.5 to 3 m; `tree` scatter on both flanks at z -9 to -22; light `dust`; camera low and pushing in.

**Himalayan peak (mist, dawn).** `mountain` with `radial` 4, `s` 3 to 4 at z -60; two more behind at z -110 and -140 with `radial` 6; `ground` colour near white (`"#e9eef7"`) with `grass: 0`; `snow` particles; `pine` scatter near; `fog` multiplier 1.5. Calm `static` or slow `crane`.

**Rainy village (storm).** 2 ridges, grey; `house` `lit: true`; `tree` scatter; `rain` 220 plus `leaves` 30; characters in `run`; camera `track` with `handheld`.

**Night festival (night).** `moon`; `house` `lit: true`; 4 to 8 `lantern` props at 2 to 4 m; `diya` along the ground; `fireflies` and `embers`; `rim` light cool; characters with `happy` emotes.

**Forest (golden_hour, mist).** No ridges needed if `pine` scatter is dense (count 40, area deep): add one far ridge only. Light `dust`. Orbit camera for 3D parallax through the trunks.

**Floating stage for explainers (pastel).** `"ground": false`, `cloud` props at different depths, one `blob` mascot, `sun`, orbit or dolly camera. Good for abstract or product explainers.

## Performance

At most 70 props including scatter, 400 particles, 3 actors per scene. Each prop is a few meshes plus ink shells; a typical 4-scene story builds in under 1 s and evaluates in well under 1 ms per frame on the CPU. If the live preview stutters, lower `grass` and `patches`, then scatter counts.
