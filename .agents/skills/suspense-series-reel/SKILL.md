---
name: suspense-series-reel
description: Create multi-part Hindi/Hinglish suspense-horror short series in a flat 2D "night-noir" animated style (9:16, 60-90 s per part, slow push-ins, top-down bed shots, evidence-bag / shrine inserts, karaoke captions, date + countdown HUD, comment-for-next-part end card). Use whenever the user wants a story reel, horror/thriller/mystery short, "baayin taraf" style series, part 1/2/3 cliffhanger episodes, a countdown-driven story, or says "like this video" for dark narrated 2D animation. Covers story engine, visual language, motion recipes, caption/HUD overlay, sound plan, storyboard JSON schema.
---

# Suspense Series Reel

One part = one 60-90 s vertical episode of a 3-6 part series. The feel: quiet, intimate, slow camera, one strong image per beat, short spoken lines, a ticking clock, a cliffhanger that makes people comment for the next part.

## Pipeline (follow in order)

1. **Series bible** (once per series) -> `references/story-engine.md` §1. Fixes cast, secret, clock, locations, part count.
2. **Part beat sheet** -> story-engine §2-4. Hook in 3 s, one reveal per ~10 s, cliffhanger last 5 s.
3. **Script** -> short spoken lines (Hindi in Devanagari, natural spoken Hinglish only where people really say it). 2-6 words per caption phrase.
4. **Storyboard JSON** -> `references/storyboard.schema.json`. One shot = one image + one motion + one line of speech.
5. **Scene code** -> `references/visual-language.md` + `motion-recipes.md`. Deterministic `seek(t)`.
6. **Overlay** (captions, HUD chips, end card) -> `references/caption-hud.md`.
7. **Sound** -> `references/sound-plan.md` (hand to sfx-director if present).
8. **QA** -> checklist at the bottom.

## Non-negotiables

- 9:16. Author at 720x1280 logical units, export 1080x1920, 30 fps.
- Every frame is a pure function of time `t`. No `Date.now()`, no unseeded `Math.random()`, no CSS animations that run on wall-clock. Expose `window.__seek(t)` and `window.__duration`.
- One image per shot. No cuts inside a shot. Shots run 3-6 s; push-in or drift always on, even in "still" shots.
- Calm camera. Never shake except one deliberate scare hit per part (max 1).
- Silence is a tool: at least two 1-2 s beats with no speech and no caption.
- Always show the clock (date chip + countdown pill) once the story has one. It must tick down at least once per part.
- No gore, no on-screen violence, no real people, no real police/organisation logos. Suggest, never show. Props may carry fictional text only.
- Never end a part on resolution. End on a question the viewer can answer in the comments.
- Text on screen is a subset of what is spoken, except HUD chips and the end card.

## Output contract

Return in this order: (1) `series` bible block (first part only), (2) beat sheet table, (3) storyboard JSON validated against the schema, (4) scene/overlay code if requested. No commentary between blocks.

## QA checklist

- Hook line spoken or shown before 3.0 s?
- Each shot has exactly one focal subject and one motion?
- Countdown/date logic consistent with previous parts?
- Caption phrases <= 4 words, active word highlighted, never overlapping face or the HUD?
- At least two silent beats and one reveal that changes what the viewer believes?
- Final 5 s = cliffhanger line + end card with part number and comment keyword?
- Total duration within 60-90 s; shot count 14-24?
