---
name: zerolens-collage-broll
description: Generate editorial halftone paper-collage assemble-from-empty B-roll clips and multi-scene reels (9:16 or 16:9, 3-5s per beat, synced to uploaded voiceover audio, verbatim script, or situation brief) using a strict 3-gate workflow (Metaphor -> Completed Still Frame -> Empty-to-Full Video Assembly + QA) with Gemini Omni 1.2 Flash (360p draft / 720p / 1080p) and Nano Banana 2.1 stills. Use whenever templateId collageBroll is selected or the user asks for collage b-roll, paper-collage animation, halftone cutout b-roll, or visual-metaphor B-roll in ZeroLens AI Studio.
---
# ZeroLens Collage B-Roll (`collageBroll`)

Turn a 3–5 second voiceover phrase, verbatim script line, opinion hook, or abstract situation into a premium **editorial halftone paper-collage B-roll clip** where physical cutout pieces assemble piece-by-piece from an empty flat paper color field with crisp stop-motion timing.

## 1. Input Modes & Audio/Emotion Synchronization

Every `collageBroll` run adapts seamlessly to whichever input the creator provides in AI Studio:

1. **Uploaded Voiceover Audio (`audio.role === "voice"` / `contentSource === "audio"`)**:
   - The supplied voiceover track is authoritative. Pipeline C transcribes word-level timestamps and cuts at real inter-sentence silences (never mid-word; leave 0.4–0.75s breath tail before clip boundaries).
   - Leave `spokenLines: []` on every beat and set `generateAudio: false` (or `-an` audio strip) on individual B-roll video renders so the user's real voiceover mixes cleanly at ~`-14 LUFS` (`<= -1 dBTP`) over the assembled visuals without competing synthetic speech or background music.
   - Align each 3–5s visual assembly beat so the hero cutout snaps into place 0.1–0.3s *before* or right on the key spoken noun/punchline ("picture leads, voice names it").
2. **Verbatim Script (`contentSource === "script"`)**:
   - Preserve every spoken word in exact order across beats (~2.2–2.4 words/sec plus 0.3s pause between sentences).
   - Compress each spoken thought into one concrete physical collage metaphor whose emotional register selects the beat's Semantic Color Field.
3. **Situation / Topic Brief (`contentSource === "brief"`)**:
   - Write crisp, conversational narration (when `voiceEnabled !== false`) or pure silent B-roll (when `voiceEnabled === false`), staging a visual progression where each beat changes semantic background color to mark emotional turns.

---

## 2. Visual Style Signature (Locked Across Every Beat)

Every generated still frame and video clip must lock strictly to this tactile print-and-paper grammar:

- **Backdrop (The Ground)**: Perfectly flat, edge-to-edge uniform bold paper color field with subtle uncoated-paper fiber tooth (2–4% fiber noise, matte stock, zero digital airbrush gradients, zero 3D studio rooms).
- **Primary Subjects**: Black-and-white halftone photographic cut-outs with visible AM halftone dot screen (high-contrast newsprint/magazine cutout aesthetic; halftone dots stay fixed to the paper print aesthetic, never glossy skin or CGI).
- **Cardstock Accents**: Selective flat colored construction-paper / cardstock shapes (`#F5EBD6` warm cream, `#D9532F` burnt orange, `#E0A82E` mustard, `#7CC6C6` cyan/teal, `#C83E2B` red, `#3B265E` deep purple) used strictly for visual hierarchy, arrows/connectors (wordless), or focal contrast.
- **Physical Cut & Layer Craft**:
  - **Scissor / machine-cut edges** for calm, precise, or structural pieces (crisp silhouette with thin `#F5EBD6` warm-cream paper keyline rim).
  - **Torn paper edges** with pale exposed paper-core fringe reserved only for friction, chaos, tearing, or disruption beats.
  - **Real physical drop shadows**: One consistent global tabletop light direction per beat; every cutout floats 1–3 mm above the sheet below it, casting a soft warm-multiply offset shadow (`0.20–0.32` opacity, never harsh pure black). Without the shadow between paper layers, it flattens into vector clip-art.
- **Composition & Phone Readability Check**:
  - Frame central subject groups inside the **middle 70%** with generous clean color-field negative space around the perimeter (safe for 9:16 Reels captions/UI).
  - **3 to 6 separable paper groups maximum** per beat. More than 6 cutouts turns into illegible confetti and causes morphing during video assembly.
  - At `360p` mobile thumbnail scale, halftone dots average out—the silhouette and solid/knockout contrast alone must read in **under 1 second**.
- **Motion Grammar (Stop-Motion Paper Physics)**:
  - **Locked-off tabletop camera** (90° overhead poster plane, zero Ken Burns zoom, zero camera pan/orbit, zero 3D perspective tilt, zero crossfades, zero mid-clip scene cuts).
  - **Assemble-from-empty stop-motion timing**: Open at `00:00` on the **pure empty flat `#HEX` paper color field** (`Image 1` / `<START_FRAME>`). Slide, hinge-pivot, and snap the 3–6 cutout groups into place in causal sequence (`structure/ground piece first -> B&W halftone hero subject second -> cardstock connectors third -> decisive payoff/lift piece last`), then **hold the completed composition** (`Image 2` / `<END_FRAME>`) for the final 0.8–1.2s so the viewer registers the meaning.
  - **Rigid paper pieces**: Paper cutouts never deform, squash, melt, bend like rubber, or talk with lip-sync. Emphasis uses **the paper lift** (piece rises slightly, drop shadow offset/blur widens, then snaps crisp onto the board) or **hinge-and-pivot** around a pin joint.
- **Hard Negatives (Zero Tolerance)**:
  - **NO typography, NO readable letters, NO words, NO numerals/numbers, NO gibberish text on signs/papers, NO logos, NO watermarks, NO UI cards/buttons, NO subtitles, NO real human hands entering frame, NO glossy 3D, NO photorealistic room environments.**

---

## 3. Semantic Color Field System (Emotion -> Hex Mapping)

Select each beat's flat paper background hex strictly from the emotional register of that spoken line or situation. Across a multi-beat reel, maintain identical collage craft while **varying the semantic color field across emotional shifts** so beats feel deliberately art-directed rather than repetitive:

| Emotional Register / Beat Meaning | Color Field Name | Primary Hex | Recommended Cardstock Accents |
|---|---|---|---|
| Time burn, manual labor, urgency, bottleneck, friction, overwhelm | **Burnt Orange / Editorial Red** | `#D9532F` or `#C83E2B` | `#F5EBD6` (warm cream), `#1E7A7A` (teal), `#141414` (ink black) |
| Tools, warnings, leaked experience, mechanical repetition, busywork | **Mustard Yellow** | `#E0A82E` | `#F5EBD6` (warm cream), `#C83E2B` (crimson), `#1F1E24` (charcoal) |
| Cognition, taste, system reset, insight, clarity, calm mastery | **Deep Forest Green** | `#1F4E3D` | `#F5EBD6` (warm cream), `#E0A82E` (mustard), `#7CC6C6` (mint cyan) |
| Standards, rules, institutional memory, architecture, distillation | **Deep Purple** | `#3B265E` | `#F5EBD6` (warm cream), `#E0A82E` (mustard), `#F0508C` (riso pink) |
| Judgment, human-AI collaboration, automated execution, flow | **Teal / Blue-Green** | `#1E7A7A` | `#F5EBD6` (warm cream), `#D9532F` (burnt orange), `#E0A82E` (mustard) |

---

## 4. Anti-Slop Concept & "Picture, Never Page" Check

Before locking any beat in Gate 1 (or auto-planning), apply these editorial checks (distilled from studio craft principles; see `references/editorial-craft-and-timing.md`):

1. **Picture, Never Page (Anti-Slideshow Test)**:
   - Never lay out a beat like a slide deck or web page (header strip on top, three equal icons/cards underneath).
   - Every beat must be **one physical visual metaphor** with a clear focal point and an **event** (something connects, tips, unlocks, bridges, cuts free, or snaps into alignment)—never a static state list.
   - Never repeat the exact same centered-card layout three beats in a row; vary entry vectors (slide from left/top, diagonal scissor cut, radial convergence, counterbalance scale, domino snap).
2. **Words-Off Test**:
   - Because all text and numerals are strictly banned on collage pieces, the visual metaphor must communicate the line's meaning **100% silently with zero labels**. Replace "a chart showing 10x growth" or "a sticky note saying TODO" with concrete physical objects (e.g., a giant B&W halftone stopwatch snagged on barbed cardstock gears vs. a single clean brass key unlocking a paper dial).
3. **One Read at a Time**:
   - Sequence assembly steps cleanly (`0.0–0.4s` empty color field -> `0.4–2.8s` sequential 3–6 piece stop-motion snap-in -> `2.8–4.0s+` crisp final hold). Never dump all 6 pieces simultaneously in a blurry fade-in.

---

## 5. Mandatory 3-Gate Workflow & Execution Spec

In **Storyboard (`manual`) mode**, pause cleanly between gates so the creator approves metaphors and still frames before spending video credits. In **Auto / Agent mode**, execute all three gates automatically using the exact same deterministic prompts and frame anchors.

### Gate 1: Visual Metaphor & Color Field Plan
For every 3–5s beat (or audio segment), specify in the beat's structured plan:
1. **Core Meaning & Emotion**: What the viewer must grasp in <1s, mapped to one Semantic Color Field (`#D9532F`, `#C83E2B`, `#E0A82E`, `#1F4E3D`, `#3B265E`, or `#1E7A7A`).
2. **One-Sentence Visual Metaphor**: Concrete physical paper-cutout tableau (zero text/UI).
3. **3–6 Separable Paper Cutout Groups**: Explicit list of B&W halftone cutouts + 1–2 colored cardstock accents.
4. **Ordered Assembly Sequence**: Exact stop-motion entry order (`1. structure/base -> 2. halftone hero -> 3. cardstock connector -> 4. payoff snap + hold`).
5. **`openingState` & `endingState`**:
   - `openingState`: `"Pure flat uniform [COLOR NAME] ([HEX]) uncoated paper field, 100% empty frame."`
   - `endingState`: `"Completed [ASPECT_RATIO] editorial paper collage on flat [HEX] paper field holding steady with 3-6 crisp halftone and cardstock cutouts."`

### Gate 2: Completed Last-Frame Still Generation (`gemini-nano-banana-2.1`)
Generate the **completed final collage frame** (`Image 2` / `<END_FRAME>`) for each beat using this exact prompt structure:

```text
Use case: editorial-broll
Asset type: final still frame for a [ASPECT_RATIO] assemble-from-empty B-roll clip
Primary request: Create a finished editorial paper-collage image expressing [ONE-SENTENCE VISUAL METAPHOR].
Scene/backdrop: perfectly flat [COLOR NAME] paper field [HEX] with subtle uncoated paper fiber.
Style/medium: premium editorial stop-motion paper collage; black-and-white halftone photographic cut-outs mixed with selective [ACCENT COLORS] colored cardstock.
Composition/framing: [ASPECT_RATIO] locked poster frame; central subject within the middle 70 percent; generous clean color-field negative space; 3-6 large separable paper groups for later assemble-from-empty animation.
Materials/textures: visible printed halftone dots, crisp machine-cut edges, thin warm-cream paper keylines (#F5EBD6), soft low-opacity physical drop shadows from a single top-left tabletop light.
Constraints: [KEY VISUAL RELATIONSHIP READABLE AT A GLANCE].
Avoid: no typography, no readable letters, no numerals, no logos, no watermark, no UI, no subtitles, no real hands, no glossy 3D, no photoreal environment, no clutter.
```

### Gate 3: Empty-First-Frame -> Completed-Last-Frame Assembly (`gemini-omni-1.2-flash`)
Always target **`gemini-omni-1.2-flash`** (never retired `gemini-omni-flash-preview`). Support **`360p`** (fast draft at ~67% lower credit cost: `3⚡/s`), **`720p`** (`9⚡/s` default production), and **`1080p`** (`14⚡/s` master).

1. **Synthesize Exact Empty First Frame (`<START_FRAME>` / `Image 1`)**:
   - Generate a pure flat `#HEX` uncoated-paper color field PNG at exact target aspect ratio (`1080x1920` for `9:16` or `1920x1080` for `16:9`) matching the beat's exact `backgroundHex`.
2. **Supply Completed Gate 2 Collage Still as Exact Last Frame (`<END_FRAME>` / `Image 2`)**:
   - Pass `image: firstFrameHexPng` and `lastFrameImage: completedCollageStillUrl` into `/api/omni-i2v` so `gemini-omni-1.2-flash` interpolates deterministically from empty flat color field to the exact approved collage!
3. **Gemini Omni 1.2 Flash Assembly Prompt Template**:
   ```text
   Paper-collage stop-motion assembly, using <START_FRAME> as the exact empty first frame and <END_FRAME> as the exact completed last frame. In one continuous locked-off [ASPECT_RATIO] shot, open on the empty flat [COLOR NAME] ([HEX]) paper field. Assemble the scene piece by piece with crisp physical stop-motion timing: [ORDERED 3-6 ELEMENT SLIDE-IN, HINGE-PIVOT, SNAP-INTO-PLACE, AND LIFT SEQUENCE]. End by holding the supplied completed composition in <END_FRAME> cleanly for the final beat. Preserve the exact [ASPECT_RATIO] framing, [HEX] color field, colored cardstock accents, uncoated paper grain, B&W halftone dots, warm-cream keylines, crisp cut edges, and soft physical drop shadows. Restrained tactile 2D paper craft only. Single continuous shot, no scene cuts, no camera movement, no zoom, no morphing, no new objects, no text, no letters, no numbers, no logos, no watermark, no UI.
   ```
4. **Audio Handling on Clips & Final Compile**:
   - When an external voiceover audio track (`voiceReference`) is supplied—or when speech is disabled (`silent B-roll` mode)—render clips with `generateAudio: false` (server strips audio stream with `ffmpeg -an`) and mix the user's voiceover/music cleanly in `/api/ugc/compile-ad`.
   - When native narration or tactile paper foley is enabled without external voiceover, restrict foley strictly to crisp physical paper slides, cardstock snaps, scissor snips, and subtle matte thuds—**zero bells, chimes, sparkles, UI ticks, or background music**.

---

## 6. Repair & Quality Playbook

- **Fake Lettering or Numerals Appear**: Never try to hide garbled letters in the video prompt—regenerate the Gate 2 still frame with explicit object replacements (e.g., replace newspapers/documents/clocks-with-numbers with blank halftone geometric ruled lines or dial ticks without digits).
- **Global Fade-In Instead of Stop-Motion Assembly**: Keep object count strictly to **3–5 bold separable groups** and write directional entry verbs (`slides in crisp from left edge at 0.4s`, `hinges down from top pin at 1.2s`, `snaps onto center seam at 2.1s`, `holds steady 2.8s–4.0s`).
- **Multi-Beat Continuity**: Unlike 3D character explainers, multi-beat Collage B-Roll reels do **not** chain Clip N's ending frame into Clip N+1's start frame when changing metaphors—each new metaphor beat resets cleanly onto its own semantic `#HEX` empty color field (`<START_FRAME>`) and assembles to its own Gate 2 `<END_FRAME>`!

