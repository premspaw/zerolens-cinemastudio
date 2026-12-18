# Template 02 — Wardrobe Swap

> **Single-run note:** to combine this template with the others in ONE paid generation, use the combined master prompt in SKILL.md section 5b. The master prompt here is for running this template on its own. The styles below plug into either.

Change what the person is wearing while the performance stays exactly the same.

## Modes

- **Mode A, one new look**: the whole video in a new outfit.
- **Mode B, changes through the video**: a different outfit per chunk or per line ("transformation" edit). Each change lands on a cut timed to a gesture: clap, snap, spin, hand-swipe across the lens, a jump, or a hard beat in the music.

## Inputs

1. Source clip (cleaned in Pass 0 if soft).
2. Garment reference: a photo of the actual clothing, ideally a product shot on a plain background; or a precise text description.
3. Approved first frame wearing the new outfit (made in step 1 below).
4. If he turns sideways or shows his back: an approved side or back frame too.

## Pass plan

1. **Still first.** Freeze the cleanest frame and edit it in an image model:
   `Change only his [top] to the garment in @garment. Keep the face, hair, pose, hands, background and lighting identical.` Re-roll until the fit and colour are right. This becomes `@image1`.
2. **v2v per chunk** with the master prompt below. Same `@image1`, same text, same seed on every chunk.
3. **QC**: fabric crawl, hands crossing the chest, collar and lav mic.
4. **Mode B only**: edit each chunk with its own outfit, cut on the transition gesture, and add a whoosh plus a 2-frame white flash or a smear in the editor.

## Master prompt

```
EDIT: Change only his outfit to [GARMENT: type, fabric, colour, fit, collar or neckline, sleeves, closures, details]. The fabric drapes, folds and moves naturally with his breathing, shoulders and every hand gesture.
REFERENCES: @image1 = approved first frame wearing the new outfit. @image2 = garment reference; match its colour, fabric, cut and details exactly.
KEEP EXACTLY: Same person with the exact same face, identity, skin tone, hairstyle, beard and body shape. Every lip movement, expression, head turn and hand gesture exactly in sync with the original timing. Same background, same lighting, same camera framing and movement, same duration, no added cuts. Keep [the lav mic clipped at the collar / his watch / his glasses].
MATCH: The existing light direction and colour temperature on the new fabric, with correct shadows under the collar and inside the folds.
AVOID: changing the face or hair, flicker, fabric texture crawling, patterns swimming, melted or merged hands where they cross the body, added logos or text on the clothing.
```

## Fabric rules

- Solid colours and matte fabrics hold best: cotton, linen, wool, matte silk.
- Fine stripes, small checks and busy prints flicker; avoid them.
- Shiny satin, sequins and heavy embroidery shimmer frame to frame.
- No text or logos on generated clothing. Generate the garment plain and add the logo in the editor with planar tracking.

---

## Outfit styles

Paste the line into `[GARMENT]`.

### O1 Founder Formal
`a navy single-breasted wool blazer with notch lapels, worn over a crisp white cotton shirt with an open collar, no tie, tailored fit`

### O2 Smart Casual
`an olive cotton overshirt worn open over a plain white crew-neck tee, relaxed fit, sleeves rolled once`
Alt: `a heather-grey fine merino crew-neck sweater, slim fit, sleeves pushed slightly up`

### O3 Indian Festive
Men: `a deep maroon raw-silk kurta with a subtle self-weave texture, mandarin collar, gold-tone buttons, worn with an ivory Nehru jacket`
Women: `a handloom silk saree in emerald green with a narrow gold zari border, pleats neatly draped over the left shoulder, matching blouse`

### O4 Creator Street
`an oversized black heavyweight cotton hoodie with a dropped shoulder and no print`
Alt: `a boxy cream heavyweight tee with a thick ribbed collar, no print`

### O5 Brand Uniform
`a plain [brand colour] piqué polo with a two-button placket, no logo`
The logo goes on in the editor afterwards.

### O6 Clinic Professional
`a white knee-length lab coat worn over a light-blue cotton shirt`
Only for real clinicians filmed in their own clinic. Don't put medical clothing on someone who isn't one in an ad.

### Mode B example sequence (15 s talking reel, 3 chunks)
| Chunk | Line | Outfit | Transition into the next |
|-------|------|--------|--------------------------|
| 1 (0–5 s) | Hook | O4 Creator Street | hand-swipe across the lens |
| 2 (5–10 s) | Point | O2 Smart Casual | snap on the beat |
| 3 (10–15 s) | Payoff + CTA | O1 Founder Formal | — |

---

## Troubleshooting

- **Hands melt into the new jacket**: shorter chunk; add "hands stay fully separate from the clothing with all fingers visible" to KEEP; choose a chunk where hands don't cross.
- **Face drifts**: the still was not locked tightly enough; regenerate `@image1` with the face untouched, or use a masked tool (select mode) so only the clothing region changes.
- **Colour shifts between chunks**: same seed, same reference; correct small shifts in the editor with a colour match.
- **Lav mic disappears**: name it explicitly in KEEP, or paint it back from the source with a tracked mask.
- **Neckline jumps**: choose garments with a simple fixed collar for long takes.
