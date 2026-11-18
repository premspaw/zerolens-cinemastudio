# Character recipes

All characters are built from primitives, so they are tiny to generate, recolour instantly and animate from pure functions of time. A character faces +z; its left is +x. Open `references/character_sheet.json` in the player to see every clip, build and animal on one screen.

## Bodies

| `type` | Options | Looks like | Best for |
| :--- | :--- | :--- | :--- |
| `biped` | `build`: `kid` (1.0 m, big head), `adult` (1.7 m), `elder` (1.6 m, slight stoop), `chibi` (1.1 m, huge head) | stylised person | heroes, family, villagers, sages |
| `quad` | `kind`: `dog`, `bull`, `deer`, `cat` | simple four-legged animal | companions, village life, forest |
| `blob` | `size`, `antenna` | round clay creature with a face | mascots, abstract explainers, product characters |

Common options: `scale`, `height` (metres, biped only), `seed` (changes blink timing so two actors never blink together), `colors`.

### Biped options
- `skin`: `fair`, `wheat`, `tan`, `brown`, `deep` or any `#hex`. Use the full range; avoid defaulting every character to one tone.
- `hair`: `none`, `short`, `bun`, `turban`, `cap`, `long`. `turban` and `cap` use the `accent` colour.
- `accessories`: `beard`, `glasses`, `scarf`, `backpack`, `skirt` (a flared lower garment in `accent2`, or `accent` if unset). Combine up to 3.
- `colors`: `top`, `bottom`, `shoe`, `hair`, `accent`, `accent2`, `cheek`. `top` defaults to the story's hero colour.
- `shorts: true` shows bare shins.

## Casting rules

- Every character gets a **distinct silhouette** first (build, hair, accessory), colour second. If you squint and two characters merge, change one.
- The protagonist wears the hero colour. Others wear desaturated or complementary colours.
- At most 3 characters per scene. A dog or blob counts as one.
- Give secondary characters a role-readable accessory: `glasses` plus `beard` for a teacher or elder, `backpack` for a student, `turban` for a farmer or elder, `scarf` for cold weather.

### Archetype starters (copy, then adjust)

```json
"child":  { "type": "biped", "build": "kid",   "skin": "tan",   "hair": "short" },
"girl":   { "type": "biped", "build": "kid",   "skin": "wheat", "hair": "long",  "colors": { "top": "#7a5cff" } },
"elder":  { "type": "biped", "build": "elder", "skin": "wheat", "hair": "turban", "accessories": ["beard", "glasses"], "colors": { "top": "#f4efe3", "bottom": "#f4efe3", "accent": "#e8a53b" } },
"mother": { "type": "biped", "build": "adult", "skin": "brown", "hair": "long",  "accessories": ["skirt"], "colors": { "top": "#e8644a", "accent": "#2c7a5a" } },
"farmer": { "type": "biped", "build": "adult", "skin": "deep",  "hair": "turban", "colors": { "top": "#2fa3a3", "accent": "#f2efe6" } },
"sage":   { "type": "biped", "build": "elder", "skin": "tan",   "hair": "none",  "accessories": ["beard"], "colors": { "top": "#e8a53b", "bottom": "#e8a53b" } },
"student":{ "type": "biped", "build": "chibi", "skin": "fair",  "hair": "bun",   "accessories": ["backpack"] },
"pal":    { "type": "quad",  "kind": "dog" },
"mascot": { "type": "blob",  "size": 0.5, "antenna": true }
```

## Clip catalogue (biped)

Each `clips` key is `{ "t": seconds, "clip": "...", ...params }`. Changing clip cross-fades over 0.18 s.

| Clip | Does | Params | Use for |
| :--- | :--- | :--- | :--- |
| `idle` | breathing, tiny head drift, blinking | | any hold |
| `walk` | distance-driven walk cycle, arm swing, body bob | `amp` | travel |
| `run` | longer stride, lean, bent arms | `amp` | chase, urgency |
| `jump` | crouch, stretch, air, land (one shot) | `dur` (1 s default), `h` (height) | joy, surprise |
| `wave` | left arm raised, forearm waving | | greeting |
| `cheer` | both arms up, bouncing | | victory |
| `point` | right arm forward | | showing, guiding, holding a string |
| `scared` | trembling, hands at chin, knees bent | | fear |
| `shrug` | shoulders, arms out, head tilt | | doubt, comedy |
| `talk` | gesturing arms, head nods | | speaking (add `talk` keys for the mouth) |
| `sit` | seated on the ground, legs forward | | resting, listening |
| `meditate` | cross-legged, upright, eyes closed, breathing | | calm, devotion |
| `namaste` | palms together, slight bow | | greeting, reverence |
| `sleep` | seated, head drooping, eyes closed | | rest |
| `fall` | topple over (one shot) | `dur` | comedy, accident |

Quads and blobs support `idle`, `walk`, `run`, `jump`, `sit`.

## Face

`emote` keys: `neutral`, `happy`, `laugh`, `sad`, `angry`, `surprised`, `scared`, `sleepy`, `determined`. Expressions blend over 0.2 s. Blinking is automatic and per-character.

Speaking: add `"talk": [ { "t0": 1.0, "t1": 2.6, "amt": 1 } ]` for mouth movement (0 to 1 strength) and pair it with the `talk` clip for body gesture.

Eye line: `look` aims the head. A character that never looks at anything feels dead. Give every important character at least one look target per scene: the thing they care about, then the camera at the payoff (`"target": "camera"`).

## Acting principles that make procedural characters feel alive

1. **Anticipation**: precede a big action with a small opposite one. Use `idle` 0.3 s before a `jump` or `run`.
2. **Hold**: after a gesture (`wave`, `namaste`) stay in it for at least 0.6 s.
3. **Emotion changes on the beat**: switch `emote` exactly when the story turns, not before.
4. **Eyes lead**: change `look` 0.2 s before the body turns.
5. **Contrast**: a scared character next to a calm one reads stronger than two scared ones.
6. **Turn to camera** at emotional peaks: `face: [ { "t": 0, "mode": "travel" }, { "t": 2.3, "mode": "camera" } ]`.

## Staging movement

- Walking toward the camera is friendly; away from the camera reads as leaving or yearning. Use the second deliberately.
- Walk speed: about 1.3 m/s for adults, 1.0 m/s for kids. `run`: 2.5 to 3.5 m/s. A path of 8 m in 3.5 s is a run.
- Let paths ease (`inOutSine`) so characters accelerate and settle; the walk cycle follows the distance, so the stride stays honest.
- A `jump` has no path travel of its own: add a path key for forward motion if it should leap across something.

## Held objects and ropes

- `props[].attach`: `{ "actor": "kid", "joint": "handR", "offset": [0,0,0] }` puts a prop in a hand. Joints: `handL`, `handR`, `head`, `torso`.
- `links`: draws a rope with a sag between two live points, e.g. kite string from `handR` to the kite. Keep `sag` 0.2 (taut) to 0.8 (slack).

## Known limits

Characters have no fingers, and faces are simple by design. Do not ask for lip-sync to specific phonemes, extreme close-ups of hands, or fabric simulation. For those, load a glTF character (see `stack-and-integration.md`).
