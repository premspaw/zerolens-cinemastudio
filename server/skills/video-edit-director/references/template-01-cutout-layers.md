# Template 01 — Studio Cutout + Layer Stack

> **Single-run note:** to combine this template with the others in ONE paid generation, use the combined master prompt in SKILL.md section 5b. The master prompt here is for running this template on its own. The styles below plug into either.

Talking person cut out onto a clean white (or solid) background, with animations both BEHIND and IN FRONT of them. For explainers, UGC ads, founder talks, carousel-to-video.

## Pick a route

| Route | How | Gets you | Use when |
|-------|-----|----------|----------|
| **A: True layers (recommended)** | Remove Background tool → person with alpha → build the stack in the editor | Graphics can go behind the person and in front | Any time you want "layered" |
| **B: One-shot white** | v2v prompt to pure white (below) | Fast, but no alpha | Graphics only on top; quick drafts |
| **C: Green then key** | v2v to chroma green (edit-menu B4) → key in editor → white plate | Alpha with better hair than a weak remover | The remover chews hair or fingers |

Export alpha as ProRes 4444, a PNG sequence, or WebM with alpha. CapCut users can apply its cutout directly on the timeline.

## Layer stack (bottom → top)

| Layer | Content | Spec |
|-------|---------|------|
| L0 Plate | Background | Warm white #F7F7F5 by default; pure #FFFFFF looks clinical and clips on phones |
| L1 Back graphics | Big kinetic words, brand shapes, icon cards, B-roll cards sliding behind the person | 60–100 % opacity; one beat every 2–3 s |
| L2 Contact shadow | Soft shadow so the person sits on the plate | Drop shadow 0 px x, 12 px y, 40 px blur, black 15–20 % |
| L3 Subject | The cutout | Optional 10–14 px white outline for a sticker look; 102 → 100 % scale settle on each cut |
| L4 Front graphics | Captions, arrows, highlight boxes, icon pops | Never cover the mouth |
| L5 Signature | Name lower-third, logo, handle | Spec in Template 3 Part C |
| L6 Global | Grain 3–5 %, vignette 0–10 % | Glues it together |

**Timing grid for a 9:16 talking ad**: hook word behind the head 0.0–1.2 s → captions on every phrase → one L1 or L4 graphic beat every 2–3 s → signature lower-third 1.0–4.5 s → CTA end card for the last 2 s.

## Master prompt: Pass A (Route B only; Route A uses the tool, no prompt)

```
EDIT: Remove the entire original background and replace it with a seamless, perfectly flat, evenly lit pure white studio background (#FFFFFF). No texture, no horizon line, no furniture, no shadows on the wall. Keep only a very faint soft contact shadow under the subject.
REFERENCES: @image1 = approved first frame of him on the white background.
KEEP EXACTLY: Same person with the exact same face, identity, skin tone, hairstyle and body shape. Every lip movement, expression, head turn and hand gesture exactly in sync with the original timing. Same camera framing, lens and movement, same duration, no added cuts. Keep every strand of hair and all fingers intact with clean natural edges.
MATCH: Soft frontal studio light on the subject, 5600K, low contrast, consistent with a bright white room. Preserve the source's natural skin texture.
AVOID: grey or gradient backgrounds, vignetting, white halo or fringe around the hair, edge shimmer, flicker, added text, logos or graphics.
```

## Behind-layer loops (L1) with AI

Words and numbers belong in the editor as real text. AI is good for the abstract moving shapes behind the person. Text-to-video prompt:

```
Flat 2D motion-graphics loop on a pure white background. [ELEMENTS]. Colours: [PALETTE]. Smooth ease-in-out motion, vector-clean edges, no text, no letters, no people, no camera movement. Seamless [6]-second loop, 9:16.
```

Or build L1 in code (Remotion, anime.js, three.js) for exact brand control and perfect loops.

---

## Styles

### S1 Clean White (default, D1)
- **Plate**: #F7F7F5
- **L1**: one bold word per key phrase, 220–300 pt, near-black, sliding in behind the head and leaving on the next beat; the keyword in the brand accent colour
- **Subject**: no outline, soft contact shadow
- **L4**: two-line captions in the lower third, 6–8 words per line, keyword highlighted in brand colour
- **Motion**: calm, 300 ms ease-out, no bounce
- **L1 loop prompt**: `ELEMENTS: two soft rounded brand-colour blobs drifting slowly and gently morphing. PALETTE: [brand accent] at 30 % opacity on white.`

### S2 Sticker Pop
- **Plate**: off-white with a faint paper texture
- **L1**: doodle stars, squiggles and arrows rotating slowly
- **Subject**: 14 px white outline + 6 px offset hard shadow at 25 % black (die-cut sticker look); scale punch 108 → 100 % on every cut
- **L4**: emoji and icon stickers bouncing in with 110 % overshoot, tilted −6° to +6°
- **Motion**: playful, snappy, 200 ms
- **L1 loop prompt**: `ELEMENTS: hand-drawn doodle stars, squiggles and small arrows in thick black marker strokes, slowly rotating and bobbing. PALETTE: black, yellow #FFD60A, pink #FF5DA2.`

### S3 Kinetic Type Wall
- **Plate**: white
- **L1**: giant 400–600 pt words filling the frame BEHIND the person, swapping on each key word, black with one accent word; the person occludes part of the letters (only possible on Route A or C)
- **Subject**: clean, soft shadow
- **L4**: minimal; the type wall does the work
- **Motion**: hard cuts on the beat, words snap in with a 2-frame scale overshoot
- **L1**: built in the editor or code only (it is text)

### S4 Neon Outline (dark variant)
- **Plate**: #0B0B0F
- **L1**: slow diagonal light streaks
- **Subject**: 6 px glowing outline traced around the cutout (stroke + outer glow 20 px) in cyan or magenta; the outline draws on over the first 0.8 s
- **L4**: white captions with a neon underline
- **Motion**: smooth, glow pulses gently on emphasis
- **L1 loop prompt** (on black instead of white): `ELEMENTS: thin glowing light streaks sliding diagonally and fading, soft bloom. PALETTE: cyan #00E5FF and magenta #FF2BD6 on deep black.`

### S5 Editorial Split
- **Plate**: 60 % white + 40 % brand-colour block, split vertically
- **L1**: serif headline set in the colour block; small numbered labels ("01", "02") change per point
- **Subject**: cutout overlapping the split line, soft shadow
- **L4**: captions in a narrow column, magazine pull-quote style
- **Global**: grain 5 %, faint paper texture
- **Motion**: slow and composed, 500 ms ease-in-out

---

## Troubleshooting

- **Halo around hair**: choke the matte 1–2 px and add a 0.5 px edge blur; or switch to Route C.
- **White shirt vanishes on the white plate**: use the #F7F7F5 plate, add the S2 outline, or strengthen the shadow.
- **Flyaway hair lost**: Route C, then add 3–5 % grain to hide edge softness.
- **Graphics overpower the speaker**: drop L1 to 60–80 % opacity and keep motion slower than the speaker's gestures.
- **Edge shimmer frame to frame**: export at the source fps and avoid upscaling after the matte.
