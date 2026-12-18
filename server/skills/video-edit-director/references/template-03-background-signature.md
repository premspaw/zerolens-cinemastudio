# Template 03 — Set Swap + Signature

> **Single-run note:** to combine this template with the others in ONE paid generation, use the combined master prompt in SKILL.md section 5b. The master prompt here is for running this template on its own. The styles below plug into either.

Put the speaker in a new (optionally living) location, make the light match, then brand it with a signature package.

- **Part A**: background
- **Part B**: relight (only if the light doesn't match after Part A)
- **Part C**: signature, built in the editor or in code, never generated

## Part A: background

| Route | How | Use when |
|-------|-----|----------|
| **A1 v2v replace** | Master prompt below | Best realism: the model handles light spill and edges |
| **A2 Matte + plate** | Remove Background → place over a still or video plate (AI-generated, stock, or your own) | Exact control of the background, reusing one set across many videos; needs Part B |

### Master prompt (A1)

```
EDIT: Replace the background with [LOCATION: place, materials, 2–3 key props, depth], seen through a [50]mm lens at shallow depth of field; background softly out of focus, subject sharp.
REFERENCES: @image1 = approved first frame in the new location. @image2 = location reference (optional).
KEEP EXACTLY: Same person with the exact same face, identity, skin tone, hairstyle, clothing and body shape. Every lip movement, expression, head turn and hand gesture exactly in sync with the original timing. Same camera framing, lens and movement, same duration, no added cuts. Keep the subject's outline, hair and hands fully intact.
MATCH: Relight the subject so the key light, colour temperature and shadows come from the new location ([LIGHT]). Add subtle bounce colour from the environment onto skin and clothing. Match the horizon and perspective to the original camera height. Match the source's grain.
MOTION (background only): [MOTION]. The subject's motion stays exactly the original.
AVOID: pasted-on or floating subject, mismatched shadows, edge halo, background warping or breathing, flicker, readable text or signage, extra people near the subject.
```

MOTION levels: see edit-menu B2 (subtle / medium / busy). Default to subtle for talking heads.

## Part B: relight

Run the Relight tool, or:
```
EDIT: Relight the subject only so the light comes from the new background: [LIGHT]. Keep the background, face, identity, clothing, timing and framing exactly the same.
AVOID: changing skin tone or face shape, flicker, light popping between frames.
```

## Part C: signature package (editor / code)

| Element | Spec |
|---------|------|
| **Name lower-third** | Name in bold + title in regular. In at 1.0 s, hold 3–4 s, out over 0.4 s. Slide + mask reveal, 350 ms ease-out. |
| **Accent bar** | 4–6 px line in the brand colour, reused in the lower-third, caption highlights and end card. This is what makes it a "signature". |
| **Logo bug** | Top corner, 6–8 % of frame width, 80 % opacity. Whole video, or just the first and last 3 s. |
| **Captions** | 2 lines max, 6–8 words per line, keyword in the brand colour. |
| **End card** | Last 2–3 s: logo, one-line CTA, handle or website. Over a 20 px-blurred freeze frame or the plate. |
| **Sting (optional)** | 0.5 s logo animation with a soft tick or whoosh on the first frame of the end card. |

**Placement**
- 9:16 Reels/Shorts (1080×1920): keep all text roughly inside the middle band. Avoid about the top 250 px, the bottom 350–400 px and the right 120 px, where the app's UI sits. The lower-third goes just above the bottom safe line, left-aligned.
- 16:9 (1920×1080): lower-left, 8 % margins.

Build it once as a reusable template (CapCut template, After Effects MOGRT, or a Remotion component with props for name, title, colour, logo) and reuse it on every video.

---

## Styles (set + signature pairs)

Paste the lines into `[LOCATION]`, `[LIGHT]` and `[MOTION]`.

### B1 Founder Office (default, D3)
- **LOCATION**: `a modern glass-walled office with warm oak shelves, a few tall green plants and a soft view of a city skyline through the window`
- **LIGHT**: `soft window daylight from frame-left as the key, warm practical lamp glow behind at frame-right`
- **MOTION**: `distant traffic moving slowly far outside the window, out of focus`
- **Signature**: white lower-third card, near-black name, brand-accent bar on the left edge, clean sans-serif

### B2 Clinic Bright (D4)
- **LOCATION**: `a bright, clean clinic consultation room with white walls, a sage-green accent wall, a neat desk and a small potted plant`
- **LIGHT**: `high-key soft daylight from a large window at frame-right, 5000K, gentle fill`
- **MOTION**: `almost none; a faint leaf sway on the plant`
- **Signature**: soft white rounded card, sage accent bar; name, specialty and clinic name on three lines
- For real clinicians in their own clinic, or clearly for a clinic's staff.

### B3 Night City (D5)
- **LOCATION**: `a city rooftop at night with layered bokeh from street lights and building windows`
- **LIGHT**: `cool blue ambient fill with a warm practical key from frame-left, a soft cyan rim from behind`
- **MOTION**: `slow-moving bokeh from traffic far below, gentle drift in the city lights`
- **Signature**: no card; white text with a thin brand-colour underline and a slight glow; optional 2.39:1 letterbox for the hook only

### B4 Studio Sweep (D2)
- **LOCATION**: `a seamless charcoal studio backdrop with a smooth gradient from deep black at the edges to dark grey behind the subject`
- **LIGHT**: `key at 45° from camera-left, strong cool rim light from behind on hair and shoulders`
- **MOTION**: `a soft band of light sweeping slowly across the backdrop every few seconds`
- **Signature**: amber accent bar, condensed uppercase name, thin title line

### B5 Nature Calm
- **LOCATION**: `a quiet garden terrace with soft greenery, a stone wall and a wooden bench, morning atmosphere`
- **LIGHT**: `soft early-morning sunlight from behind at frame-right as a warm rim, open shade on the face`
- **MOTION**: `leaves gently swaying, dappled light shifting softly on the wall`
- **Signature**: serif name, earthy green accent, generous spacing (wellness feel)

### B6 Brand Pop (D6)
- **LOCATION**: `a flat, evenly painted wall in [brand colour HEX] with nothing on it`
- **LIGHT**: `hard frontal light with a crisp, short shadow falling slightly to frame-right`
- **MOTION**: `none from AI; add animated shapes in the editor`
- **Signature**: bold black block lower-third with white text, logo bug always on

---

## Troubleshooting

- **Subject looks pasted on**: run Part B; add a contact shadow if the floor is visible; match grain.
- **Background breathes or warps**: lower the motion level, or switch to A2 with a stable plate.
- **Signs or text appear in the background**: add "no readable signage" to AVOID; remove leftovers with edit-menu B7.
- **Edge halo after A2**: choke the matte 1–2 px; add light wrap (background colour bleeding 5–10 px onto the subject's edges) in the editor.
- **Light pops between chunks**: same `@image1` and seed; fix residual shifts with a colour match in the editor.
