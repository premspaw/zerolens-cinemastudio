---
name: zerolens-live-camera-director
description: Complete ZeroLens Live Camera Director & Style-Remake skill set combining smartphone cinematography, 9:16 TikTok/Instagram Reels safe zones, lighting, blocking, 0-2s viral hook choreography, and reference-reel style cloning onto the creator's own script. Use when building, tuning, or executing reference-video style analysis, session style memory, beat-by-beat acting/framing cues, or live mobile camera directing.
---

# ZeroLens Live Camera Director & Style-Remake Skill Set

This skill governs how ZeroLens analyzes any reference video or Instagram Reel, extracts its visual/performance style as session memory (`styleBlueprint`), maps those mechanics onto the **creator's own script**, and directs the creator live on a 9:16 phone camera.

> **Core Principle**: Copy **only the visual & performance style** (framing, camera angle, entrance, blocking, hand gestures, pacing, energy). **Never copy the reference video's script or words** — always execute the creator's own script and beat order.

---

## 1. 9:16 Vertical Geometry & Platform Safe Zones (`1080 × 1920`)

Every shot and graphic overlay must respect cross-platform UI dead zones (TikTok, Instagram Reels, YouTube Shorts):

| Zone | Y Pixels (1080×1920) | X Pixels | Normalized `[x, y, w, h]` | Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Top Dead Zone** | `0 – 220` | `0 – 1080` | `[0.0, 0.0, 1.0, 0.115]` | Notch, status bar, search/tabs. **No faces or text.** |
| **Headline Safe Box** | `240 – 520` | `100 – 860` | `[0.092, 0.125, 0.704, 0.145]` | Hook title / pill banners. |
| **Right Action Sidebar** | `780 – 1620` | `880 – 1080` | `[0.815, 0.406, 0.185, 0.438]` | Like, comment, save, share stack. Keep hands/graphics clear. |
| **Elevated Subtitle Band** | `1350 – 1530` | `100 – 860` | `[0.092, 0.703, 0.704, 0.094]` | Captions / kinetic type. Keep above `y = 1540`. |
| **Bottom Dead Zone** | `1540 – 1920` | `0 – 1080` | `[0.0, 0.802, 1.0, 0.198]` | Handle, caption, audio marquee. **No critical visuals.** |
| **Left Safety Gutter** | `0 – 1920` | `0 – 70` | `[0.0, 0.0, 0.065, 1.0]` | Curved-edge screen buffer. |
| **Golden Action Window** | `240 – 1500` | `100 – 860` | `[0.092, 0.125, 0.704, 0.656]` | Primary zone for face, hands, and motion cards. |

---

## 2. Smartphone Optics, Camera Angle & Distance Rules

1. **Lens Selection & Distortion Control**:
   - **0.5x Ultra-Wide (13–14mm eq.)**: Avoid for talking heads (causes barrel distortion). Use only for 0–2s shock hooks or wide dynamic entrances.
   - **1x Main Wide (24–26mm eq.)**: Standard talking-head lens. Keep creator at **6–8 feet** (or arm's-length+ with chest-up framing for tight desk setups) so facial features stay natural and hands have full gestural room.
   - **2x Telephoto (48–50mm eq.)**: Best flattering compression when room depth allows 9–12 feet.
2. **Camera Height & Eye-Line**:
   - Align lens at **eye level** (or max 5° above eye level). Never shoot from below chest pointing up at the chin unless an intentional low-angle authority shot is specified by the style blueprint.
   - Cue the creator to look **into the camera lens**, not at their own face on screen.
3. **Headroom & Composition**:
   - Eyes on the **top horizontal third** (`nose.y` around `0.20 – 0.30`). Leave comfortable breathing room above the head (roughly 4 fingers), never decapitated (`nose.y < 0.08`) and never sunk (`nose.y > 0.36`).
   - Respect intentional off-center framing (e.g., creator on right third `midX ~ 0.68` to leave left canvas open for graphics/B-roll).
4. **Front-Camera Mirroring**:
   - Account for mirrored selfie preview when giving physical left/right directions.

---

## 3. Lighting & Background Separation

1. **Key Light**: Face a large window or soft diffused source at **45° off-axis, ~30° above eye level** for crisp pupil catchlights and soft shadow falloff. Never sit with a bright window directly behind you (silhouette).
2. **Fill / Contrast**:
   - **Clean Explainer**: Soft bounce/fill opposite key (`2:1`).
   - **High-Retention Story / Authority**: Deeper shadow side / negative fill (`3:1 – 4:1`).
3. **Background Separation**: Step **3+ feet away from the back wall** so the background softens naturally and subject edges separate cleanly.
4. **Exposure Stability**: Avoid auto-exposure hunting on moving hands; keep skin highlights balanced without blowing out forehead or nose.

---

## 4. Blocking, 0–2s Viral Hooks & Gesture Choreography

### A. 0–2s Visual Hook Patterns (First 60 Frames)
Never open on a static, frozen talking head when the reference style uses kinetic hooks:
1. **Frame Crash / Entrance**: Start with frame empty for ~0.15s, step briskly into center/third and brake cleanly on Beat 1.
2. **Prop Snap**: Hold prop close to lens, snap back to chest as first words land.
3. **Conspiratorial Lean**: Lean 12–18° toward lens on the hook line, snap upright on the reveal.
4. **Lens Uncover / Drop**: Hand uncovers lens or phone settles onto mount right on Beat 1.

### B. Pattern Interrupt Cadence (Every 2.5–3.8s)
Alternate energy, posture, or staging across beats:
- **Centered Authority (`0.0–2.5s`)**: `midX ~ 0.50` for ocular hook lock.
- **Lateral Canvas Shift (`2.5s+`)**: Shift slightly left (`midX ~ 0.30`) or right (`midX ~ 0.70`) to open a clean vertical lane for ZeroLens motion cards / cutaways.

### C. Hand Gesture Lexicon
Keep hands inside the **Golden Action Window** (`x: 0.10 – 0.80`, `y: 0.35 – 0.72`) so they aren't clipped or hidden behind the right-side UI:
- **Precision Pinch** (thumb + index): Numbers, percentages, exact claims.
- **Decisive Chop** (vertical open-hand stop): Rules, contrasts, "Not X, Y" moments.
- **Spatial Bracket** (both hands framing ~40cm): Introducing a system, card, or concept.
- **Target Point** (index toward open lateral zone): Cueing a stat card or visual beat, with a brief 0.3s glance before snapping eyes back to lens.

---

## 5. Reference Style-Remake Blueprint (`styleBlueprint`)

When the user uploads a reference video or pastes an Instagram Reel link:

1. **Analyze Visual & Performance Mechanics Only** (never copy spoken lines):
   - `camera`: shot size (`close_up` | `medium_chest` | `three_quarter` | `full_body`), angle (`eye_level` | `slightly_low` | `slightly_high`), movement (`locked_tripod` | `handheld_walk`), focal feel (`1x_wide` | `2x_tele`).
   - `lighting`: key direction, contrast ratio, mood.
   - `hookAction`: exact physical entrance or 0–2s hook pattern (`frame_crash`, `conspiratorial_lean`, `prop_snap`, `direct_eye_lock`).
   - `blockingZones`: centered vs lateral split (`left_subject` | `right_subject` | `centered`).
   - `gestureProfile`: dominant gestures (`precision_pinch`, `decisive_chop`, `spatial_bracket`, `open_palms`), cadence, energy level (`calm_authority` | `high_energy` | `intimate`).
   - `pacing`: target WPM, average beat/cut length in seconds, micro-pause locations.
2. **Store as Session Memory**: Persist `styleBlueprint` in the active script session so every downstream step (script mapping, Mobile Live Director, post-edit) reads it.
3. **Map Style onto User's Script**:
   - Keep the **user's exact script, language, and beat order**.
   - Attach per-beat `framingCue`, `blocking`, `gestureCue`, and `delivery` derived from `styleBlueprint`.

---

## 6. Live Mobile Director Execution Rules (Two-Phase Contract)

1. **Phase 1 — Framing Check (`framing_check`)**:
   - Connect when the camera opens; run the Fast Part on-device in a dedicated **MediaPipe Web Worker** (`mediapipe-web-vision` skill: transferable `ImageBitmap` from raw unflipped `<video>`, `~9 fps` pull-driven loop, auto `GPU -> CPU` fallback, `outputFaceBlendshapes: true`, `outputFacialTransformationMatrixes: true`).
   - Check face visibility, lighting/backlight (`computeFaceAndFrameLuma`), distance (`faceH`), horizontal centering (`cx`), eye height (`eyeY`), 3D head pose (`yaw`/`pitch`/`roll` from transformation matrix), and eye gaze (`faceBlendshapes`).
   - Give **one concrete physical or creative direction at a time** (first failing check wins, pre-cached instant voice clip with ~3.5s cooldown; zero model names on screen). Lock `ready` (`"Everything is set"` immediate voice + pill) only when `cue.key === "ok"` holds continuously for `>= 1000 ms`.
   - Use the Smart Part (Gemini Live) for qualitative coaching (clutter, energy, style blueprint adherence) at most once every few seconds.
2. **Ready (`ready`)**:
   - App confirms `"Everything is set"` **once** and waits quietly.
   - Recording **never** auto-starts from a `ready` result, speech, movement, or text — only when the creator taps Record.
3. **Phase 2 — Live Take (`recording`)**:
   - Keep the recording **quiet** (zero director TTS/audio bleeding into the mic).
   - Smart Part's **only** job is live transcription (`beatTracker` driving word-level `beatWordIndex` highlighting and automatic advance on `beatDone`).
   - Worker tracks light pose/gesture presence and silent screen-only alerts without stalling the main thread or `MediaRecorder`.
4. **Review (`review`)**:
   - Stop coaching immediately on `onstop`. Creator controls preview, retake, and **Send to Studio**.

---

## 7. Related Technical Skill

- Always pair this skill with **`mediapipe-web-vision`** (`.agents/skills/mediapipe-web-vision/SKILL.md`) for Web Worker inference, `ImageBitmap` lifecycle, `GPU -> CPU` delegate fallback, Cache API `.task` storage, 3D matrix Euler head pose math, and blendshape gaze detection.

