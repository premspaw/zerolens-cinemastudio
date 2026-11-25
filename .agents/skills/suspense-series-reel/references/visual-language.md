# Visual language: flat night-noir 2D

## Look
- Flat vector fills + 2-3 tone shading, medium-thick dark outline (about 3 px at 720 wide), no gradients on outlines.
- Soft vignette (radial, 55-70% black at corners), light bloom around lamps/phones, faint film grain optional (<= 4% opacity, seeded).
- Backgrounds slightly blurred (4-8 px) when a figure is behind the subject for depth.
- Faces: simple, large eyes, small mouth, visible fear via eyebrow + eyelid only. Eyes are the main animation.
- Cultural detail matters: bindi, sindoor, bangles, white kurta for mourning, marigold garland, diya, incense, steel plates, wooden furniture.

## Palettes (approximate, tune by eye)

| Location | Mood | Base | Light | Accent |
|---|---|---|---|---|
| Bedroom night | cold, intimate | `#070B1E` | moon/phone `#6F8FE0` | skin shadow `#5B4A66` |
| Evidence / police table | warm, dirty | wood `#5A3A22` | amber lamp `#E8A857` | tag blue `#3B4FA0`, tape red `#C8283C` |
| Shrine / daytime | washed, quiet | wall `#E9E4DA` | window white `#FFFFFF` | marigold `#F29A1F`, frame brown `#4A3426` |
| Outdoor / lake | green-grey | `#0C1A1A` | fog `#9FB8B0` | none |

Rule: palette is per location. Switching location = switching palette. Never mix warm and cold in one shot except one light source (phone glow, diya).

## Compositions that work
1. **Top-down bed**: bed fills frame, subject head at 30% height, caption zone below at 62-72%. Pillow beside her stays empty (or has a dent).
2. **Object table**: top-down, object centered, slightly rotated (-4 deg), props around edges, one hand can enter from right.
3. **Floor shot**: wide empty floor with a pale light shaft, footprints appear one by one toward the bed.
4. **Frontal shrine**: framed photo with garland at 38% height, diya + incense lower third, figure walks in from side, window city blur behind.
5. **Close face**: eyes + brow only, push-in slowly, pupil darts once.

## Safe zones (720x1280)
- HUD top: y 24-110 (left chip, right pill).
- Caption: baseline center at y ~ 830 (65% height), width <= 620.
- Keep faces above y 640 so captions never sit on them.
- End card: all content within x 60-660, y 300-980.

## Asset construction (SVG)
Build each character as separate groups: `head`, `eyes`, `lids`, `torso`, `arm_near`, `hand_near`, `blanket`. Animate groups by transform only (translate/rotate/scale), never morph paths. Props are single `<g>` with their own `data-id`.
