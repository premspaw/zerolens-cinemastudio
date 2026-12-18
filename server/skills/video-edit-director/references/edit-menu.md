# Edit Menu — prompt modules

Each module is the `EDIT` (and where needed `MATCH` / `MOTION`) part of the formula in SKILL.md. Always add the KEEP block and the AVOID line. Replace everything in [brackets].

Contents: A Person · B Background · C Light · D Colour · E Camera · F Style · G Quality · H Audio-linked

---

## A. Person

**A1 Outfit (single look)** → full version in Template 2
`EDIT: Change only his [top] to a [colour] [fabric] [garment], [fit], [collar/neckline], [sleeves]. The fabric folds and moves naturally with his breathing and every gesture.`

**A2 Hair**
`EDIT: Change only the hair to [colour/style, e.g. short textured crop, natural black with soft volume on top]. Hairline, face shape and beard stay exactly the same.`

**A3 Accessories**
`EDIT: Add [thin matte-black rectangular glasses / a silver round-dial watch on the left wrist]. It stays fixed to him and moves with every head turn and gesture.`
Remove: `EDIT: Remove the [cap / earphones / glasses]; restore the natural [hair / ears / eyes] underneath.`

**A4 Grooming (light touch)**
`EDIT: Subtly even out skin tone and reduce shine on the forehead and nose. Keep pores, stubble and natural texture. No beauty filter, no smoothing, no face reshaping.`

**A5 Eye contact**
Generative edits handle eyes poorly. Use a dedicated eye-contact correction tool on the original clip in Pass 0, before any other edit.

---

## B. Background

**B1 Static replace** → full version in Template 3
`EDIT: Replace the background with [place, materials, 2–3 key props], seen through a [50]mm lens at shallow depth of field; background softly out of focus, subject sharp.`

**B2 Living background**: add one MOTION line
- Subtle: `MOTION: Only faint ambient life in the background: leaves stirring, a soft flicker in a practical lamp. The subject's motion stays the original.`
- Medium: `MOTION: Slow background life: distant traffic passing, one or two people walking far behind, fully out of focus.`
- Busy: `MOTION: Lively background: steady traffic, moving crowd and neon signs pulsing, all deep in bokeh.`
Busy backgrounds steal attention from a talking head and raise flicker risk; use them only for short hooks.

**B3 Pure white (one-shot, no alpha)**
`EDIT: Remove the entire background and replace it with a seamless, perfectly flat, evenly lit pure white studio background (#FFFFFF). No texture, no horizon line, no furniture, no shadows on the wall; only a very faint soft contact shadow under the subject.`

**B4 Chroma green for keying**
`EDIT: Replace the entire background with flat, evenly lit chroma green (#00FF00). No shadows on the backdrop, no green spill on skin, hair or clothing.`
Use when the Remove Background tool chews hair; key it in the editor afterwards.

**B5 Time of day**
`EDIT: Change the time of day to [golden hour / blue hour / night]. Light outside the windows becomes [low warm sun from frame-left / deep blue dusk / dark with city lights], and the subject's light shifts to match.`

**B6 Weather / season**
`EDIT: Make it [lightly raining outside the window, droplets on the glass / monsoon overcast / festive Diwali evening with string lights and diyas in the background].`

**B7 Remove objects**
`EDIT: Remove the [water bottle on the desk / person walking behind at frame right / cable on the wall]. Fill the area with the matching [desk surface / wall / background] so nothing looks patched.`

**B8 Add objects**
`EDIT: Add [a tall fiddle-leaf plant in a white pot] in the background at [frame right, behind his shoulder], lit by the same light as the room, slightly out of focus.`
Products in hand: use a clean product photo as `@image2` and say which hand holds it.

---

## C. Light

Prefer a dedicated Relight tool. As a prompt:
`EDIT: Relight the subject only. [preset]. Keep the background exactly as it is.`
or, after a background swap:
`EDIT: Relight the subject so the key light, colour temperature and shadows come from the new background ([window at frame left / neon sign behind / sunset at his back]).`

Presets:
- **C1 Soft Beauty**: large soft key straight on, slightly high, gentle fill, minimal shadows, 5600K.
- **C2 Rembrandt**: key at 45° from camera-left, slightly high, small triangle of light on the far cheek, dark fill side.
- **C3 Rim / Backlight**: strong cool rim tracing hair and shoulders from behind, soft frontal fill.
- **C4 Warm Practical**: warm 3000K lamp glow from frame-right as key, cooler ambient room.
- **C5 Window Daylight**: soft directional daylight from frame-left window, natural falloff across the face.
- **C6 Neon Split**: magenta from frame-left, cyan from frame-right, low ambient.
- **C7 Moonlight**: cool blue top-side key, deep shadows, faint warm practical in the background.

---

## D. Colour

Grade in the editor with a LUT whenever possible: cheaper, reversible, zero face risk. As a prompt (last resort):
`EDIT: Colour grade only: [look]. Do not change anything else.`

- **D-a Clean Commercial**: neutral whites, gentle contrast, true skin tones.
- **D-b Teal & Orange**: cool shadows, warm skin, moderate contrast.
- **D-c Warm Film**: lifted blacks, warm highlights, soft roll-off, fine grain.
- **D-d Indian Feature Film**: rich warm saturation, deep contrast, golden skin, slight bloom.
- **D-e Muted Documentary**: lower saturation, soft contrast, natural greens.

---

## E. Camera

**E1 Reframe 16:9 → 9:16**: use the Reframe tool or crop in the editor. Prompt fallback:
`EDIT: Reframe to vertical 9:16, keeping his face in the upper third and his gestures in frame; extend the background naturally where needed. No stretching.`

**E2 Fake two-camera**: no AI needed. Crop 115–130 % from a 4K source on punchlines and cut back wide on the next sentence.

**E3 New angle (high risk)**
`EDIT: Show the same moment from [30° camera-left / a low angle / a high three-quarter angle] at [the same eye height]; same person, same action, same timing.`
Lip sync often breaks. Use it on non-speaking beats (reaction, a gesture, a walk) or B-roll, not on dialogue.

**E4 Extend a shot**
`EDIT: Continue the shot for [3] seconds: he finishes the gesture, settles and holds a confident half-smile to the lens. Same light, same framing.`

**E5 Slow motion**: frame interpolation tool, not a prompt. Shoot 50/60 fps when possible.

---

## F. Style

**F1 Full restyle**
`EDIT: Restyle the entire video as [hand-painted 2D anime with clean line art and painted backgrounds / clay stop-motion with fingerprint texture / stylised 3D animated feature look]. Same characters, same motion, same timing, same composition.`
Add a style frame as `@image2`: the restyled first frame made in an image model.

**F2 Partial restyle**
`EDIT: Turn only the background into [a painterly anime city at dusk]. Keep the person fully photoreal and unchanged.`
More reliable done as matte + a separately generated stylised background plate.

---

## G. Quality

Upscale, denoise, sharpen and frame-rate tools are single-job tools; run them in Pass 0 if the source is soft, or at the very end on the finished edit. No prompt needed.

---

## H. Audio-linked

**H1 Dub / lip-sync to another language**: run last, after every visual pass, using a lip-sync tool on the finished picture.
**H2 Keep the original audio**: edit models may drop or degrade audio. Always relay the original WAV under the edited picture in the editor.
