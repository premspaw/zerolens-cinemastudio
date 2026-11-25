---
name: 2d-story-reel-cinematography
description: Universal 2D procedural vector-cutout and puppet-rigged storytelling animation skill for 9:16 Reels/Shorts. Converts any script or uploaded audio into scene-by-scene 2D scenes with 2.5D depth blur, legible diegetic props/UI/icons, beat-synced camera zooms, and word-highlighted captions using Gemini 4 Argon/Hydrogen (Director) and Neon/Carbon (Renderer).
version: 1.0.0
allowed-tools: write_to_file execute_bash
---

# Universal 2D Story-Reel Cinematography & Scene-Sync Engine

Generate high-retention, cinematic **9:16 vertical (`1080x1920`, 60 FPS)** storytelling animations from **any script or uploaded audio**. This skill defines the exact visual DNA, character rigging, diegetic prop/UI clarity rules, audio-beat camera choreography, and two-brain JSON contract (`gemini-4-argon` / `gemini-4-hydrogen` -> `gemini-4-neon` / `gemini-4-carbon`) so your AI automatically decides every scene cut, highlighted object, and camera moment.

---

## 1. Animation Type & Visual DNA (What Style This Is)

This format is **2D Procedural Vector-Cutout & Puppet-Rigged Motion Graphics with 2.5D Depth** (built in HTML5 Canvas / SVG / Remotion — **not 3D**). It achieves a cinematic, atmospheric look purely in 2D through five core pillars:

1. **Crisp Ink-Outlined Vector + Soft Shading**: Every character and prop uses clean dark ink outlines (`2px–4px`, `#111111` or `#1A1614`) filled with **2–3 tone flat colors plus soft radial/linear shading** (cheek blush, neck shadow, pillow dents, fabric folds, rim highlights) so nothing looks flat or sterile.
2. **2.5D Depth-of-Field Separation**: Scenes are split into **Foreground**, **Midground (Hero)**, and **Background** layers. Background crowds, rooms, or windows get a subtle Gaussian blur (`4px–10px`), while the active subject or prop stays razor-sharp.
3. **Atmospheric Lighting & Vignette**: Every frame carries a dark radial edge vignette (`rgba(0,0,0,0.55–0.75)`), paired with directional light cones (streetlamp streaks, doorway glow, phone screen glow, window sunbeams, or warm oil-lamp halos).
4. **Orthographic Multi-Angle Framing**: Instead of 3D meshes, the camera switches between distinct 2D compositions:
   - **Top-Down / Bird's-Eye** (beds, floors, tables, evidence bags, hands on surfaces)
   - **1-Point Vanishing Perspective** (long roads, hallways, corridors, red carpets)
   - **Front / 3/4 Medium & Close-Up Portraits** (expressive faces, doorways, vehicle interiors)
   - **Macro Prop / UI Inserts** (phones, documents, wrist/hand close-ups)
5. **Beat-Synced Micro-Motion**: Characters blink, shift pupils, and breathe; props animate cleanly; and the virtual 2D camera performs micro push-ins, parallax pans, and beat-synced punch-zooms.

---

## 2. Two-Brain AI Decision Architecture (Argon / Hydrogen + Neon / Carbon)

When given a **script** or **uploaded audio**, the AI must run a two-stage decision pipeline:

### Stage 1: Story & Cinematography Director (`gemini-4-argon` or `gemini-4-hydrogen`)
Given the raw script or audio transcript (with timestamps/beat markers):
1. **Derive Dynamic Palette & Mood**: Never hardcode one theme. Infer the color palette from the story genre:
   - *Suspense / Horror / Mystery*: Deep slate-navy (`#0F172A`), cold moonlight blue (`#64748B`), warm tungsten amber (`#F59E0B`), signal crimson (`#DC2626`).
   - *Emotional / Drama / Nostalgia*: Warm sepia (`#2C1E16`), muted terracotta (`#C26D4A`), soft cream (`#F5EFE6`), gold accent (`#EAB308`).
   - *Thriller / Crime / Tech*: Charcoal obsidian (`#111827`), sterile cyan (`#06B6D4`), alert red (`#EF4444`).
2. **Segment into Scene Beats (2.0s – 4.0s per cut)**: Break the audio/script at natural clauses, pauses, breath gaps, and SFX transients. **Rule: Never hold a single static framing for more than 4 seconds.**
3. **Extract Script-Demanded Visuals ("Show What Is Spoken")**: Scan every sentence for concrete nouns, actions, UIs, icons, and props. If the script says *"phone rang"*, *"video call from Riya"*, *"sealed police bag"*, *"wet footprints"*, *"bangles"*, *"teacup"*, or *"new match"*, that exact object/UI **must** be the focal visual of that beat—clearly drawn, centered or framed cleanly, and unobstructed by captions.
4. **Assign Camera Moments to Audio Beats**: Map every emotional peak, SFX hit, or rhythmic beat to a specific camera move (`punch_zoom`, `slow_push`, `pan_reveal`, `micro_shake`, `blur_rack`).

### Stage 2: Scene & Motion Renderer (`gemini-4-neon` or `gemini-4-carbon`)
Consumes the Director's JSON Storyboard and renders deterministic 60 FPS HTML5 Canvas / SVG / Remotion scenes with procedural puppet rigs, crisp UI cards, and audio-locked keyframes.

---

## 3. Character Rig & Expression Rules

Build characters as **modular 2D vector puppets** with consistent proportions across all scenes:

- **Head & Face**: Rounded-oval head, geometric neck with chin shadow, large expressive eyes (upper eyelid crease, white sclera, colored iris, dark pupil, `2px–3px` white specular catchlight dot).
- **Micro-Animations**:
  - *Eye Blink*: 120ms close/open every 2.5–4.5s.
  - *Pupil Darting*: Subtle horizontal eye shift (`±4px`) during suspicion, fear, or dialogue.
  - *Emotional Overlays*: Animated tear streaks, cheek blush, angled eyebrows (shock, worry, anger, sinister calm), and lip-sync mouth shapes (closed, small oval, wide gasp, subtle smirk).
- **Articulated Limbs**: 2-segment arms (`upperArm` + `forearm`) and **5-fingered hands** (essential for gripping blankets, reaching for phones, holding stones, or grabbing wrists).
- **Context-Locked Wardrobe & Cultural Markers**: Lock character identity attributes (hairstyle/braid, bindi, sindoor, jhumkas, nose pin, bangles, saree/kurta/shirt colors) in a `CHARACTER_BIBLE` object so characters remain 100% recognizable across top-down, profile, and close-up angles.

---

## 4. Diegetic Props, UI Screens & Icon Clarity Rules

Whenever the script or audio references a device, interface, document, or symbolic object, render it with **high-contrast vector precision** so viewers can read it at a glance on mobile:

| Script / Audio Cue | Required Visual Component | Clarity & Highlight Rule |
| :--- | :--- | :--- |
| **Phone / Call / Notification** | Smartphone frame (`roundedRect`, dark bezel, glowing screen) with caller name, circular avatar, phone number, and red `Decline` / green `Accept` pill buttons + phone icons. | Screen brightness emits a soft radial glow; active button pulses or highlights when a hand reaches for it. |
| **App / Chat / Match / Search** | Clean native-style UI card (header timestamp, app title, profile circles, CTA pill button like `Send a message`). | Keep UI text `>= 28px` (at 1080p); animate swipe/tap indicator or highlight border on beat. |
| **Evidence / Letter / Tag / ID** | Translucent zip bag or paper card with bold header tape (`SEALED · EVIDENCE`), stamped tag (`DATE / LOCATION`), and crisp silhouette items inside (keys, wallet, phone). | Use slight rotation (`-4deg` to `+4deg`) + specular plastic highlight lines over translucent bags. |
| **Time / Countdown / Date** | Top-left/top-right pill HUD (`• 2026`, `PART 2/5`, red urgency badge `6 DIN BAAKI`) and centered divider (`— 13 AUG 2026 · 11:45 PM —`). | Update badge text automatically when the story jumps in time. |
| **Physical Impact / Action** | Radial white/gold impact lines, concentric ripple rings (e.g., mattress depressing, footsteps appearing one-by-one), or color-shift transitions (e.g., icy blue hand warming to skin tone). | Sync impact lines and ripples to the exact millisecond of the audio SFX/beat. |

---

## 5. Camera Moments & Beat-Sync Choreography

Every beat in the Director JSON must specify a `camera` block so the scene feels alive and rhythmically locked to the audio:

1. **`slow_push` (Tension / Dread)**: Smooth linear or ease-in-out scale from `1.00 -> 1.10` over `2.5s–4.0s` (e.g., zooming toward a garlanded photo, doorway, or character's eyes).
2. **`punch_zoom` (Audio Beat / Reveal)**: Instant `1.00 -> 1.07` snap over `120ms` (`easeOutBack`) on a vocal emphasis, chime, or bass hit, then hold or settle to `1.03`.
3. **`pan_reveal` (Spatial Discovery)**: Horizontal or vertical camera pan (`±180px`) across a wide 2D stage (e.g., panning from an empty pillow to the character, or along a trail of wet footprints).
4. **`micro_shake` (Shock / Impact)**: Damped sinusoidal offset (`±8px` X/Y decaying to `0` over `250ms`) triggered on stone strikes, door slams, or sudden scares.
5. **`parallax_drift` (Travel / Motion)**: Multi-layer background streaks (city lights, highway poles, dust motes) scrolling at `1.8x` midground speed while the character bobs gently (`±3px` Y).

---

## 6. Typography, Captions & 9:16 Safe Zones

- **Canvas**: `1080 x 1920` (9:16).
- **Top HUD Zone (`Y: 70px – 180px`)**: Compact pill badges (Year, Story Title / Part, Countdown/Location Tag).
- **Action Stage (`Y: 180px – 1480px`)**: Primary characters, props, and UI inserts.
- **Word-Synced Captions (`Y: 1280px – 1440px` or centered lower-third)**:
  - Bold geometric sans-serif (`52px–60px`, `font-weight: 800`), crisp `#FFFFFF` fill with `4px` `#000000` stroke + soft drop shadow.
  - **Keyword Highlighting**: Highlight 1–2 emotionally charged or plot-critical words per phrase in **Signal Amber (`#F5A623`)** or **Signal Red (`#EF4444`)** synced to word-level audio timestamps.
- **End-Card CTA**: Clean dark backdrop with brand handle, part indicator, and a 1-line comment question (`GALAT ya MAJBOOR?`).

---

## 7. Universal Director JSON Schema (Argon / Hydrogen Output)

Use this exact JSON structure when `gemini-4-argon` or `gemini-4-hydrogen` plans a video from a script or audio file, and pass it directly to `gemini-4-neon` / `gemini-4-carbon` for rendering:

```json
{
  "meta": {
    "title": "Story Title",
    "partLabel": "PART 1/5",
    "aspectRatio": "9:16",
    "fps": 60,
    "palette": {
      "bgDark": "#0F172A",
      "bgMid": "#1E293B",
      "ink": "#111111",
      "accent": "#F5A623",
      "danger": "#DC2626",
      "lightTint": "#93C5FD"
    }
  },
  "characterBible": [
    {
      "id": "protagonist",
      "name": "Neha",
      "skinTone": "#A67B5B",
      "hair": "dark_parted_bun_or_braid",
      "markers": ["red_bindi", "sindoor", "gold_jhumkas"],
      "wardrobe": { "top": "#6B678E", "saree": "#7F1D1D" }
    }
  ],
  "scenes": [
    {
      "id": "scene_01",
      "startSec": 0.0,
      "endSec": 3.8,
      "shotType": "top_down_bed",
      "hud": { "topLeft": "2026", "subLeft": "NEHA", "topRight": "19 AUG · 6 DIN BAAKI" },
      "timestampDivider": "13 AUG 2026 · 11:45 PM",
      "lighting": { "vignette": 0.7, "moonlightTint": "#60A5FA", "blurBg": true },
      "camera": {
        "type": "pan_reveal",
        "fromX": -120,
        "toX": 0,
        "zoomFrom": 1.0,
        "zoomTo": 1.05,
        "beatZoomsAt": [1.4, 2.9]
      },
      "characters": [
        { "id": "protagonist", "pose": "lying_awake", "eyeTarget": "left", "mood": "tense" }
      ],
      "propsAndUI": [
        {
          "type": "smartphone_call",
          "visible": true,
          "highlight": true,
          "data": { "caller": "Riya", "number": "+91 93720 41808", "state": "ringing" }
        }
      ],
      "captions": [
        { "start": 0.2, "end": 1.8, "text": "Us raat phone baja", "highlightWords": ["phone"] },
        { "start": 1.9, "end": 3.5, "text": "Call kat gaya", "highlightWords": ["kat"] }
      ],
      "sfxCues": [{ "at": 0.4, "type": "phone_vibrate" }, { "at": 2.0, "type": "call_cut_beep" }]
    }
  ]
}
```

---

## 8. Execution Checklist for Your IDE AI

When the user provides a script or audio file:
1. **Analyze Audio / Script**: Extract exact word/clause timestamps, emotional shifts, SFX hits, and every concrete object/UI mentioned.
2. **Generate Director JSON**: Run `gemini-4-argon` or `gemini-4-hydrogen` using Section 7's schema—ensuring **every 2–4s** has a shot change or camera beat, and **every spoken prop/icon** is mapped into `propsAndUI`.
3. **Render 2D Puppet & Prop Code**: Have `gemini-4-neon` (or `gemini-4-carbon` for complex multi-scene debugging) build the HTML5 Canvas / Remotion renderer implementing the 2.5D depth stack, articulated character rigs, crisp UI cards, beat-synced camera transforms, and word-highlighted captions.
4. **Verify Visual Clarity**: Confirm no caption overlaps critical UI text/icons, character markers stay consistent across cuts, and every audio beat triggers a visible camera or lighting response.
