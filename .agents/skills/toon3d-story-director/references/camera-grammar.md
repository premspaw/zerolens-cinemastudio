# Camera grammar

The camera is the main storyteller in 3D. It is keyed in `scene.camera` with the same easing and forward-fill rules as everything else. Positions are metres (+x right, +y up, +z toward the viewer). `look` is the point the camera aims at. Angles are degrees.

A camera key can be:
- `pos` / `look`: `[x,y,z]`, or `{ "actor": "kid", "offset": [0,1.3,0], "lag": 0.3 }`, or `{ "prop": "kite", "offset": [...] }`. `lag` samples the actor's path that many seconds in the past, which gives a soft, human follow.
- `fov` (vertical, degrees), `roll` (Dutch tilt), `ease` (shapes the move that ends at this key).

Or the camera can be an **orbit**: `{ "center": ..., "radius": [r0,r1], "angle": [a0,a1], "height": [h0,h1], "lookOffset": [0,0.7,0] }`. Angle 0 puts the camera on +z looking toward -z; positive angles swing toward +x.

## Framing numbers (vertical 9:16, fov about 42)

| Shot | Distance from subject | fov | Subject height in frame |
| :--- | :--- | :--- | :--- |
| Establishing | height x 14 to 20 | 44 to 50 | 5 to 8% |
| Medium-wide (default) | height x 8 to 9 | 42 to 44 | 12 to 16% |
| Medium | height x 5 to 6 | 38 to 42 | 20 to 25% |
| Close-up | height x 3 to 4 | 34 to 38 | 35 to 45% |
| Extreme close-up (face, object) | height x 1.8 to 2.5 | 30 to 34 | 60%+ |

Visible frame height at distance `d` = `2 * d * tan(fov / 2)`. Put the `look` point **above** the subject's feet by about 0.15 x frame height so feet land at 28 to 34% from the bottom and captions stay clear.

## Shot recipes

| `shot` | Use it to | Recipe |
| :--- | :--- | :--- |
| `static` | hold a beat, let acting read | one key; add `shake: { "amp": 0.01 }` for a living frame |
| `dolly` | push toward importance, pull away to isolate | two keys: pos z decreases (push) or increases (pull), `look` steady, `ease: "inOutCubic"` |
| `parallax_truck` | reveal depth, establish a place | two keys: pos x moves 5 to 7 units, `look` moves about 1 unit the same way; needs 3+ ridges |
| `crane` | reveal scale, rise out of a moment | two keys: pos y rises 2 to 4 units while `look` stays on the subject |
| `track` | follow a runner or walker | one key with `pos: { actor, offset: [-3.5,1.5,8], lag: 0.3 }` and `look: { actor, offset: [0,1.25,0] }`; add `shake` and `roll: 3` for urgency |
| `orbit` | show 3D form, make a hero moment | `orbit` block; 40 to 70 degrees over 3 to 4 s; radius easing slightly smaller for a push |
| `dolly_zoom` | dread, realisation | push pos toward the subject while fov widens (or the reverse); keep subject width constant: `fov = 2 * atan(w / (2 * d))` |
| `handheld` | tension, chaos, rain | `shake: { "amp": 0.03 to 0.06, "freq": 1.6 to 2.2 }` on a `track` or `static` |
| `whip` | cut between scenes | very fast pan (0.25 s) at the end of one scene and the start of the next, `ease: "inQuad"` then `"outQuad"` |

Orbit example (over-the-shoulder reveal, from the reference story):
```json
"camera": { "shot": "orbit", "keys": [ { "t": 0, "fov": 38 } ],
  "orbit": { "center": { "actor": "kid", "offset": [0, 0.9, 0] }, "radius": [9.5, 8], "angle": [14, -38],
             "height": [1.7, 1.3], "lookOffset": [0, 0.7, 0], "ease": "inOutSine" } }
```

## Parallax, properly

Parallax is the difference in apparent speed between near and far things when the camera moves sideways. Three conditions, all required:
1. **Depth layers**: foreground props (z 0 to 6), midground (z -6 to -30), ridges at z -45, -85, -140.
2. **Camera travel**: a truck of 4+ units, or an orbit of 25+ degrees. A zoom or a static shot gives none.
3. **Overlap**: something in front must cross something behind (a tree across the temple). Place foreground scatter with an `avoid` zone so it never blocks the subject.

## Coverage patterns for a 15 s reel

| Beats | Scenes (s) | Shots |
| :--- | :--- | :--- |
| Hook, build, turn, payoff | 3.5 / 3.5 / 4 / 4 | parallax_truck, track (handheld), orbit, dolly |
| Problem, attempt, solution | 4 / 5 / 6 | dolly, crane, orbit |
| Reveal, explain, call to action | 3 / 8 / 4 | crane, 2 x dolly with a cut, static hold |

## Timing and easing

- Moves that start and end at rest: `inOutCubic` (confident) or `inOutSine` (gentle).
- Moves that should feel like they were already moving: `outCubic`. Arrivals: `outQuad`.
- Never `linear` for a camera unless it is a slow constant drift under 1 unit/s.
- A camera move should span the whole scene or start at 0.3 s and end 0.5 s before the cut, never stop dead in the middle.

## Transitions

`in` / `out` accept `{ "type": "fade", "dur": 0.5, "color": "#000000" }`. Use a fade only at the start and end of the film, or for a time jump. Between scenes use a hard cut, ideally on a match (same screen position, same direction of motion) or a `whip`. Avoid fading between every scene: it reads as a slideshow.

## Common mistakes

- Camera inside a prop (clipping a tree): move the camera or add an `avoid` zone to the scatter.
- `look` aimed at the actor's feet: use `offset: [0, 0.8 x height, 0]`.
- Parallax requested with a static camera.
- Two motion types in one scene (orbit plus crane): pick one.
- Starting every scene with the camera at the same height: vary low (0.4 m), eye level (1.2 m), high (3 m+).
