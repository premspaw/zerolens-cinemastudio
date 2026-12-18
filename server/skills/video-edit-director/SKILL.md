---
name: video-edit-director
description: Plan and write paste-ready prompts for editing EXISTING footage with AI video-to-video models — background replacement or living/moving backgrounds, white-background cutouts with animations layered behind and in front of the person, outfit or dress changes (one new look or several through the clip), relighting, colour grade, reframing and new camera angles, adding or removing objects, restyles, and brand signature overlays (name lower-third, logo bug, captions, end card). Use this skill whenever the user has a talking-head, UGC, reel, podcast or client clip and wants to change anything in it, mentions video-to-video, v2v, video edit mode, Seedance Edit, Kling Omni/O-series edit, Gemini Omni edit, Higgsfield Relight / Remove Background / Reframe, Beeble SwitchX, cutout, green screen, background swap, outfit swap, relight, or asks "what can I change in this video with AI", even if they never say "skill".
---

# Video Edit Director

Edit footage that already exists. The source clip supplies the performance: motion, lip movement, timing, camera. The prompt supplies only the change. Reference images show exactly what the new thing looks like. Everything in this skill follows from that split.

## 1. Three rules

1. **One paid video generation per clip.** Most edit models charge by generated duration, so cost multiplies with every pass and every re-roll over the same seconds. Put every visual change (outfit, background or green screen, light) into ONE combined prompt (section 5b), build that combined look on a cheap still first, and do everything else in the editor for free. Split out a separate pass only for the one element that keeps failing.
2. **Say what stays.** Edit models regenerate the whole frame, so anything not locked can drift. Every prompt carries the KEEP block (section 5).
3. **Text never goes through a generative model.** Names, handles, captions, logos and signatures are added as real layers in the editor at the end. AI warps letters and logos.

## 2. Workflow

1. **Read the clip & transcript.** Duration, aspect ratio, fps; camera locked / handheld / moving; framing (`framingAnalysis` headroom & below-chin clearance); hands crossing the body; hair edges against the background; visible lav mic; current light direction; background complexity; audio quality.
2. **Plan edits from speech.** Apply `references/speech-to-edit-plan.md` (word-boundary snapping, minimum hold times, topic-shift triggers, outfit changes only on pauses/hard cuts, emphasis words for behind-speaker text, and Caption Studio ownership boundary) and choose edits from Section 4.
3. **Emit the handoff plan (`timeline.json`).** Match `references/edit-plan-schema.md` (aligned with Pipeline B `EditManifest`) so FFmpeg, HyperFrames, and Automated QC share one contract.
4. **Lock the whole look on a still first.** Take the cleanest frame (usually frame 1: face to camera, hands down) and apply ALL generative changes to it in an image model (outfit, background or chroma green, light) until right. That approved still becomes `@image1` for every chunk.
5. **Chunk on word boundaries only if needed** (check runtime limits in `references/tools.md`; re-encode at 30 fps CFR per `references/ffmpeg-recipes.md`, never `-c copy`). Reuse `@image1`, prompt text, and seed across chunks.
6. **Test small, then run once.** Run the combined prompt (section 5b) on the shortest chunk (3–5 s) first. When it passes QC, run the rest with identical settings, one generation each.
7. **Automated QC** (`references/qc-automated.md`). Run duration/fps/res match, `freezedetect`, `blackdetect`, EBU R128 loudness, and face-embedding similarity. Cap automated re-rolls at 1 per chunk; never silently fall back on failure.
8. **Assemble in FFmpeg + HyperFrames** (`references/ffmpeg-recipes.md` & `references/hyperframes-layers.md`): lay the ORIGINAL clean audio back under the picture, composite the 5-layer HyperFrames stack (plate -> behind-speaker -> keyed person -> front graphics/signature -> global grade + grain), and export. Delegate any requested SFX to `server/skills/sfx-director/SKILL.md`.

## 3. Pass order (only when splitting)

The default is the single run in section 5b. Use this order only when one element keeps failing and has to become its own pass, or when the user has credits to spare and wants maximum control.

| #   | Pass                                               | Why it sits here                                                  |
| --- | -------------------------------------------------- | ----------------------------------------------------------------- |
| 0   | Cleanup: stabilise, denoise, upscale a soft source | Every later model reads detail from the source                    |
| 1   | Matte / cutout                                     | Needed for anything layered behind the person                     |
| 2   | Wardrobe, hair, accessories                        | Touches the person, so do it while the face is still original     |
| 3   | Background / environment                           |                                                                   |
| 4   | Relight to match the new world                     | Light has to come from the new background                         |
| 5   | Camera: reframe, punch-ins, new angle, extend      |                                                                   |
| 6   | Graphics, captions, signature (editor, not AI)     | Real text stays sharp                                             |
| 7   | One global grade + 3–5 % grain                     | Glues every layer into one image                                  |
| 8   | Dub / lip-sync to a new language (if any)          | Last, because any later v2v pass would break the new mouth shapes |

Skip any pass not needed. Merge 3 + 4 only if one tool does background-with-matching-light well.

## 4. Edit Menu: what can be changed

Risk = chance the edit damages the face or lip sync. Paste-ready prompt modules for every row are in `references/edit-menu.md`.

| Area       | Edit                                                   | Route                                         | Risk    |
| ---------- | ------------------------------------------------------ | --------------------------------------------- | ------- |
| Person     | Outfit / dress, one look or changing through the clip  | v2v + garment reference → Template 2          | Med     |
| Person     | Hair colour/style, glasses, watch, jewellery           | v2v + reference                               | Med     |
| Person     | Subtle grooming / skin evening                         | v2v, light touch                              | Low–Med |
| Person     | Eye contact to lens                                    | dedicated eye-contact tool                    | High    |
| Background | Replace with a static set                              | v2v, or matte + plate → Template 3            | Low     |
| Background | Living background (traffic, leaves, screens, clouds)   | v2v with a motion level                       | Med     |
| Background | White / solid cutout with layered animation            | Remove Background → editor → Template 1       | Low     |
| Background | Time of day, weather, season                           | v2v                                           | Med     |
| Background | Remove or add objects, clutter, people                 | targeted v2v                                  | Low–Med |
| Light      | Relight: direction, softness, colour temperature, rim  | Relight tool or v2v                           | Med     |
| Light      | Match subject light to a new background                | relight pass after background                 | Med     |
| Colour     | Grade / film look                                      | LUT in editor (preferred) or v2v              | Low     |
| Camera     | Reframe 16:9 ↔ 9:16                                    | Reframe tool or crop                          | Low     |
| Camera     | Fake two-camera with punch-ins                         | crop from 4K in editor                        | Low     |
| Camera     | New angle (side, low, high)                            | v2v angle edit, short non-speaking beats only | High    |
| Camera     | Extend a shot, slow motion                             | Extend / frame interpolation                  | Med     |
| Style      | Full restyle (anime, clay, stylised 3D, film stock)    | v2v + style frame                             | Med     |
| Style      | Partial restyle (world stylised, person real)          | matte + restyled background                   | Med     |
| Brand      | Name lower-third, logo bug, handle, captions, end card | editor → Template 3 Part C                    | Low     |
| Quality    | Upscale, denoise, sharpen, frame rate                  | upscale / enhance tool                        | Low     |

## 5. Prompt formula

```
EDIT: <the single change — concrete nouns, material, colour, fit, place>
REFERENCES: @image1 = approved edited first frame. @image2 = <garment / location / style frame>
KEEP EXACTLY: <KEEP block>
MATCH: <light direction and colour temperature, shadow softness, perspective and lens, grain of the source>
MOTION: <only if the edit adds movement — what moves, how much, how fast>
AVOID: face or identity change, lip-sync drift, flicker, warping edges around hair and hands, added text or logos, extra people, extra fingers
```

Specific beats vague. "Charcoal wool single-breasted blazer, notch lapel, white crew-neck tee" gives the model something to draw; "make him look professional" does not.

**Default KEEP block** (paste into every prompt):

> Keep the same person with the exact same face, identity, skin tone, hairstyle and body shape. Keep every lip movement, expression, head turn and hand gesture exactly in sync with the original timing. Keep the camera framing, lens and camera movement identical. Same duration, no added cuts.

Adjust per job: cutouts add "keep every strand of hair and all fingers intact with clean edges"; outfit swaps remove clothing from the lock and add whatever must survive (lav mic, watch, glasses); angle edits drop the camera lock.

## 5b. Single-Run Mode (default): all three templates in one generation

The three templates are building blocks, not three separate paid runs. Every generative change goes into one prompt; everything else happens in the editor.

**What costs credits and what doesn't**

| Step                                                                                           | Where                                  | Cost                   |
| ---------------------------------------------------------------------------------------------- | -------------------------------------- | ---------------------- |
| Build the combined look on frame 1 (outfit + background or green + light), iterate until right | image model                            | a few image credits    |
| Test run on the shortest chunk, 3–5 s                                                          | video edit model                       | small                  |
| Full clip, one generation per chunk                                                            | video edit model                       | 1× the clip's duration |
| Key the green, white plate, layered animations behind and in front                             | editor                                 | free                   |
| Captions, name lower-third, logo, end card (signature)                                         | HyperFrames (`captionsOwner` boundary) | free                   |
| Grade, grain, punch-ins, crop-reframe                                                          | editor                                 | free                   |
| Original audio laid back under the picture                                                     | editor                                 | free                   |

Budget about 1.3–1.5× the clip's duration in video credits to cover one re-roll.

**How the templates merge**

| Want                                     | The one generation does                                       | The editor does (free)                                                                                    |
| ---------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| T1 cutout + layers, nothing else changes | no generation: Remove Background tool (non-generative, cheap) | white plate, layers, signature                                                                            |
| T1 cutout + T2 new outfit                | outfit + flat chroma green + soft keyable light               | key, white plate, layers, signature                                                                       |
| T2 outfit + T3 new location              | outfit + new background + matching light                      | signature, captions, grade                                                                                |
| T3 new location only                     | background + matching light                                   | signature, captions, grade                                                                                |
| All three looks in one video             | outfit + chroma green + keyable light                         | key; then a white plate for one section and a location plate for another, all from the same keyed footage |

The last row is the strongest trick: generate once on green, then the editor can place the same performance on white with layers, on an office plate, or anywhere else, at no extra credit cost. A location plate needs a quick light match in the editor (colour match, light wrap, contact shadow); for the most realistic location shots, generate the location directly instead of green.

**Combined master prompt**

```
EDIT (apply all of these together in one pass):
1. OUTFIT: Change only his clothing to [GARMENT: type, fabric, colour, fit, collar, sleeves]. The fabric folds and moves naturally with his breathing and every gesture.
2. BACKGROUND: Replace the entire background with [LOCATION, seen through a 50mm lens at shallow depth of field | flat, evenly lit chroma green #00FF00 with no shadows on the backdrop].
3. LIGHT: Relight him so [the key light, colour temperature and shadows come from the new location: LIGHT | he has soft, even, frontal studio light at 5600K suitable for keying, with no green spill on skin, hair or clothing].
REFERENCES: @image1 = approved first frame with ALL changes already applied. @image2 = garment reference. @image3 = location reference (optional).
PRIORITY: If anything conflicts, protect in this order: 1) face, identity and lip sync, 2) hands and hair edges, 3) outfit, 4) background, 5) light.
KEEP EXACTLY: Same person with the exact same face, identity, skin tone, hairstyle, beard and body shape. Every lip movement, expression, head turn and hand gesture exactly in sync with the original timing. Same camera framing, lens and movement, same duration, no added cuts. Keep [lav mic / watch / glasses].
MOTION (background only): [none | subtle | medium]. His motion stays exactly the original.
AVOID: face or identity change, lip-sync drift, flicker, fabric texture crawling, edge halo around hair and hands, melted fingers, readable text, signage or logos, extra people.
```

Delete any numbered line that isn't needed: drop line 1 to keep the outfit, drop line 3 if a dedicated Relight is not wanted and the background is close to the original light.

**Honest trade-off.** More changes in one prompt means a higher chance of face drift. The approved `@image1` is what makes the single run hold, because the model only has to carry a finished look forward instead of inventing three changes at once. If the test chunk fails on one element, keep the passing elements and fix only the failing one, in this order of cheapness: editor fix (light → colour match or grade; background → key and replace) → single-element pass on that chunk only → never a full re-run of every pass.

## 6. Default Style Pack

Six house looks. Templates refer to them by code so one choice carries through background, light and grade.

| Code | Look           | Background                                             | Light                                                  | Palette                             | Motion                   | Best for                     |
| ---- | -------------- | ------------------------------------------------------ | ------------------------------------------------------ | ----------------------------------- | ------------------------ | ---------------------------- |
| D1   | Clean Studio   | seamless off-white cyclorama #F7F7F5                   | soft frontal key from camera-left, low contrast, 5600K | white, light grey, one brand accent | none, graphics only      | explainers, UGC ads, product |
| D2   | Dark Premium   | charcoal gradient #121212 → #2A2A2A                    | key at 45° + strong cool rim                           | charcoal with amber accent          | slow light sweep         | founder authority, tech      |
| D3   | Founder Office | modern glass office, plants, warm wood, soft city view | window key, warm practical lamps                       | warm neutrals, green                | distant traffic, subtle  | business, agency pitches     |
| D4   | Clinic Bright  | clean consultation room, white and sage                | high-key soft light, 5000K                             | white, sage, pale blue              | minimal                  | healthcare, wellness         |
| D5   | Night City     | rooftop or street at night, heavy bokeh                | cool ambient + warm practical key                      | teal/orange, small neon accents     | moving bokeh and traffic | cinematic hooks, reels       |
| D6   | Brand Pop      | flat wall in the brand colour                          | hard frontal light, crisp shadow                       | brand colour, white, black          | animated shapes          | offers, promos               |

When the user names no style: Template 1 → D1, Template 3 → D3, Template 2 → keep the clip's existing look and change only the clothes.

## 7. Tool routing & boundaries

- **Provider routing (dated snapshot):** See `references/tools.md` and verify live provider limits/endpoints at runtime before planning chunks. Always prefer a single-job tool (Remove Background, Grade, HyperFrames Overlay) over a general v2v pass.
- **Caption Studio boundary:** Check `captionsOwner`. When `captionsOwner === "caption_studio"`, Caption Studio owns spoken subtitles and this skill handles only behind-speaker kinetic hooks (1–3 words), floating diagrams/cutaways, and brand signatures. When `captionsOwner === "edit_table"`, this skill may also configure captions while keeping overlays clear of the bottom safe rail.
- **Matte route:** Follow the matte decision tree (AI chroma green vs. segmentation / Remove Background + erode/feather/despill) in `references/hyperframes-layers.md`.
- **SFX:** Do not duplicate SFX rules here; route explicit sound-effect requests to `server/skills/sfx-director/SKILL.md`.

## 8. QC & failure policy

Run both visual checks (face identity, lip sync, hands/hair, flicker, light logic, chunk joins, zero invented text) AND the scriptable automated gates in `references/qc-automated.md`:

- Duration, 30 fps CFR, and resolution match (`ffprobe` + `qaAuditor.js` invariants).
- `freezedetect` (zero stuck frames `>= 0.5 s`) and `blackdetect` (zero black gaps `>= 0.15 s`).
- EBU R128 loudness (`-14 LUFS +/- 1.5 LU`, true peak `<= -1.0 dBTP`).
- Face-embedding similarity on first, middle, and last frame (`>= 0.72` cosine similarity).
- **Re-roll cap & no silent fallback:** Maximum 1 automated re-roll per failed chunk. If QC still fails, halt and surface a plain failed state—never silently substitute a placeholder, frozen frame, or broken cutout.

## 9. What to deliver when this skill runs

1. **Clip read**: 5–8 lines from step 1 (including `framingAnalysis` headroom/chin clearance when present).
2. **`timeline.json` edit plan**: structured per `references/edit-plan-schema.md` (chunks, EDL segments, HyperFrames layers, model params, and cost estimate).
3. **Paste-ready prompts**: still-edit prompt and combined video prompt (when generative v2v is requested).
4. **HyperFrames 5-layer stack** (`references/hyperframes-layers.md`) and **2–3 clip-specific QC risks**.

## 10. Reference map (all bundled under `references/`)

- `references/speech-to-edit-plan.md`: transcript-to-edit rules (topic shifts, min hold times, pause/cut outfit rule, emphasis words, word-boundary snapping, Caption Studio boundary).
- `references/edit-plan-schema.md`: `timeline.json` JSON contract aligned with Pipeline B `EditManifest`.
- `references/ffmpeg-recipes.md`: exact FFmpeg commands (30 fps CFR, re-encoded chunking, chroma key + despill + alpha, joins, original audio remap, `-14 LUFS` loudnorm, LUT, grain, punch-ins).
- `references/hyperframes-layers.md`: 5-layer compositing stack, deterministic pure-time rules, face-safe box, 9:16 safe zones, transparent capture, brand tokens, and matte decision tree.
- `references/qc-automated.md`: scriptable QC commands (`ffprobe`, `freezedetect`, `blackdetect`, `ebur128`, face embeddings), re-roll cap, and strict failure policy.
- `references/tools.md`: dated tool-routing snapshot with runtime provider-limit verification.
- `references/edit-menu.md`: one prompt module per edit in the menu.
- `references/template-01-cutout-layers.md`: white/solid cutout with animations behind and in front.
- `references/template-02-outfit-change.md`: one new outfit, or outfit changes through the clip.
- `references/template-03-background-signature.md`: new or living background, matched light, brand signature package.
- SFX planning: `server/skills/sfx-director/SKILL.md`.

Edit only Sfootage of people who agreed to it. Keep every person's identity unchanged, and don't dress someone in clinical clothing or credentials they don't hold for an ad.
