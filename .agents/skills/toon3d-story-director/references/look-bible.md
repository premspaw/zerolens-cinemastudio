# Look bible: "cartoon, but not flat"

The target is a stylised 3D world that reads as hand-made: cel-shaded surfaces, one ink colour, soft atmospheric depth, warm lights. Closer to a clay-toon picture book than to a 2D cartoon or a game.

## The five pillars (all are on by default; change them deliberately)

1. **Stepped light (the ramp).** `MeshToonMaterial` with a 3-step gradient: lit, mid, shadow. 3 steps is the classic cel look. 2 is graphic and bold; 5 is soft, clay-like.
2. **One ink colour.** An inverted-hull outline around every object, in a single deep colour (`#1b1330`, a dark violet, not black). Thickness scales with object size, so a hero reads bolder than a distant tree. `outline.scale` 0.6 is delicate, 1.6 is bold.
3. **A palette from one hero colour.** `style.hero` sets clothing; its complement becomes the accent (flowers, kites, scarves). Ground, foliage, stone and roofs are tinted by the mood so everything shares a light.
4. **Atmospheric depth.** Exponential fog in the horizon colour plus ridges that fade toward the fog with distance. This is what makes 2D-style layers feel like 3D air.
5. **A three-light rig.** Warm key from front-left, hemisphere fill (sky colour above, ground colour below), cool or warm rim from behind-right to separate characters from the background.

## Moods

| Mood | Emotion it carries | Sky | Use for |
| :--- | :--- | :--- | :--- |
| `golden_hour` | warmth, nostalgia, belonging | indigo to peach | openings, home, memory |
| `noon` | clarity, energy, honesty | clear blue | explainers, daily life, comedy |
| `dawn` | hope, renewal, return | lilac to apricot | endings, new beginnings, devotion |
| `dusk` | loss, letting go, quiet | violet to rose | turns, partings, reflection |
| `night` | mystery, intimacy, wonder | navy, moon, stars | secrets, lanterns, festivals |
| `storm` | threat, urgency, struggle | slate grey | conflict, chase, the obstacle |
| `mist` | stillness, awe, the sacred | milk white | mountains, temples, meditation |
| `pastel` | play, sweetness, kids | pink and sky | children's content, light comedy |

## Colour script (decide before writing the storyboard)

One line per scene: emotion, mood, and what the hero colour does. A story should change mood at the turn, not on every scene.

Example (reference story): s1 `golden_hour` (belonging) -> s2 `storm` (threat) -> s3 `dusk` (letting go) -> s4 `dawn` (return). The hero colour `#e8644a` stays on the child throughout, so the eye always finds him.

Rules of thumb:
- The hero colour should be the most saturated colour in frame. Keep backgrounds less saturated than the character.
- Warm light on the subject, cooler or darker background gives instant depth.
- Do not repeat a mood in two consecutive scenes unless the time of day is the same.
- Emotional high point: raise rim light (use `dusk` or `dawn`) and add a glow source (sun, lantern, diya).

## Light sources that glow

`sun`, `moon`, `lantern` and `diya` carry an additive halo and ignore fog, so they stay bright inside mist and storm. Put one in every scene that needs a focal warm spot. Lanterns and diyas flicker deterministically.

## Particles by mood

| Particle | Pairs with | Notes |
| :--- | :--- | :--- |
| `dust` | golden_hour, dawn, noon | gentle motes; keep count 40 to 80 |
| `fireflies` | night, dusk | warm glows wandering at 0.5 to 5 m height |
| `rain` | storm | 150 to 250 streaks; add `handheld` |
| `snow` | mist, night | slow fall with sway |
| `leaves` | storm, golden_hour | accent-coloured, drifting sideways |
| `embers` | dusk, night | rising orange sparks; good near fires and diyas |
| `stars` | night | place once per scene; static dome |

## What to avoid

- Pure black or pure white fills. Use `ink` and `cloud` colours.
- More than one `sun` or `moon` in a scene.
- Fog 0 with ridges: the layers will look like paper cut-outs. Keep the mood fog unless you want that look.
- Overusing `outline.scale` above 2: the world turns into a colouring book.
- Neon hero colours on a `storm` mood: desaturate the hero by 15 to 20% for grim scenes via `scene.palette.hero`.

## Regional palettes (suggestions, not stereotypes)

Pick palettes from the story's real setting, not from a cliche. Warm terracotta and marigold for village and temple courtyards; indigo and teal for monsoon and night; whites and pale stone for mountains and mist. For festival scenes combine `night` with lanterns, diyas and embers. For sacred subjects keep the treatment dignified and mark the storyboard for client review.
