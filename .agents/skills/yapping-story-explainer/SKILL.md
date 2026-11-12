---
name: yapping-story-explainer
description: AI-Directed Story Explainer & "Yapping Video" Visual Engine. Analyzes spoken dialogue timestamps and Wonder AI motionIntent to trigger story-specific pop-up motion graphics on A-roll (e.g., animated smartphone pop-up, spinning clock, draining battery, social feed vs. dreams) and 100% full-screen animated visual cutaways on key story beats — while keeping Subtitle Studio (CC) as the single caption source with zero duplicate or word-repeating text boxes.
---

# Yapping & Story Explainer Visual Director Skill

## Core Principles

1. **Single Caption Source (Subtitle Studio `CC` Only)**:
   - Never burn or render duplicate background captions from Remotion, canvas quote cards, or lower-third text repeaters (`LIVE CONTEXT`, `KEY POINT / <WORD>`, `LIVE DIALOGUE SYNC`).
   - The user's chosen **Subtitle Studio (`CC`)** preset (`Hormozi`, `MrBeast`, `Pill`, `Neon`, `Pinterest`, etc.) is the **only** word-by-word caption layer.

2. **Story-Driven Visual Recognition (Never Generic Text Repeaters)**:
   - Every scene in a talking-head / yapping / story explainer video must inspect **what the speaker is actually talking about** at that timestamp (`spokenReference`, `motionIntent`, `technique`, `headlineText`) and render **visual graphics & animated illustrations**, not boxes that repeat the spoken words.

3. **Genius Yapping-Style Reel Editor Pacing (Face Value First)**:
   - **80–85% Speaker Face Value (`fullscreen_speaker`)**:
     - In Yapping Style, viewers connect with the speaker's face. Keep the camera on the speaker's face for 80–85% of the reel with dynamic camera punch-ins (`1.0x`–`1.12x`).
     - As the speaker talks, break each scene into snappy **2.0s–2.8s word-synced pop-up beats** (`buildYappingPopupsForScene`) and spawn bespoke visual widgets across **5 spatial zones around the face** (`top-right`, `top-left`, `mid-right`, `mid-left`, `top-center`) so pop-ups never sit statically in one corner:
       - `stealing_radar`: Sweeping red radar lock + `"TIME THIEF"` scanner pop-up.
       - `diamond_value`: Faceted glowing diamond + `"MOST VALUABLE"` card.
       - `phone_timer`: 3D-tilted smartphone pop-up with scrolling feed & ticking `05:00` timer chip.
       - `time_drain`: High-speed chronograph clock with draining arc & `"1 HOUR GONE"` pill.
       - `social_feed`: Floating 3D social reel card stack (`"OTHERS' FEED"`).
       - `dream_target` / `future_rocket`: Glowing target / launch trajectory (`"YOUR DREAMS"` / `"YOUR FUTURE"`).
       - `battery_alert`: Animated draining battery (`⚡ %`).
       - `build_blocks`: Rising 3D building blocks (`"START BUILDING"`).
       - `money_ticker` / `metric_counter` / `code_terminal` / `script_glass_card`: Script-derived charts, live code terminals, and glassmorphic UI cards built directly from the spoken words.
   - **Short 3.2-Second Full-Screen Visual Bursts (`cutawayWindow`)**:
     - Never hide the speaker's face behind a long, slow full-screen animation (`>3.5s`) or viewers get bored.
     - Full-screen animations (`fullscreen_animation`) only trigger on **1–2 climax beats** after at least `6.0s` of face value, and each cutaway is strictly capped to a **3.2-second burst** (`cutawayWindow`) before cutting right back to the speaker's face!
