---
name: layered-story-lite
description: Layered Background + Foreground Cutout Image Storytelling skill using Nano Banana 2 Lite (gemini-3.1-flash-lite-image). Driven by story, narration, user prompt, and audio; generates separate background environment and transparent foreground subject cutouts per beat, then animates them with 2.5D parallax and ease-in/ease-out pop-up/pop-in keyframes.
---

# Layered Story Lite (Background + Foreground Cutout Storytelling)

Use this skill when building **layered 2.5D image-storytelling reels** where each beat separates the **world background** from the **foreground subject cutout** using **Nano Banana 2 Lite** (`gemini-3.1-flash-lite-image` / `nano-banana-2-lite`).

---

## 1. Core Pipeline

1. **Inputs**:
   - **Story / User Prompt**: Topic, style instructions, and narrative intent.
   - **Narration & Audio**: Uploaded voiceover audio (probed for exact duration and transcribed) or synthesized TTS narration.
2. **Beat Direction (Director LLM)**:
   - Divide the story into contiguous beats (`start_seconds` to `end_seconds`) matching narration clauses and story pacing (never blind equal splits when narration varies).
   - For every beat, output:
     - `backgroundPrompt`: Pure environment / setting with **zero foreground characters**, deep perspective, matching the `characterAndWorldBible.worldEnvironmentSheet` and `artStylePromptLock`.
     - `foregroundPrompt`: The isolated hero character or key object in action/pose, framed cleanly against a **flat, uniform studio backdrop** (`#00FF00` or pure white with zero cast shadow) so cutout matting is crisp.
     - `cameraMotion`: `push_in` | `pull_out` | `pan_left` | `pan_right` | `tilt_up` | `dramatic_zoom` | `slow_drift` (moves the background layer).
     - `foregroundMotion`: `pop_up` | `pop_in_left` | `pop_in_right` | `zoom_pop` | `float_parallax` (drives the cutout layer).
3. **Layer Generation (Nano Banana 2 Lite)**:
   - Call `generateSceneImageNanoBanana` with `imageModel: 'gemini-3.1-flash-lite-image'` (`IMAGE_STORYTELLER_2_IMAGE_MODEL`) for:
     - `scene_{i}_bg.png` (from `backgroundPrompt`)
     - `scene_{i}_fg_raw.png` (from `foregroundPrompt`, anchored to the Character Bible / reference image for identity consistency)
4. **Foreground Cutout Extraction (Alpha PNG)**:
   - Extract transparent PNG `scene_{i}_fg.png` using `npx hyperframes remove-background <fg_raw.png> -o <fg.png>` (u2net_human_seg), with chroma-key / edge-flood transparency fallback if offline.
5. **2.5D Parallax & Ease-In/Ease-Out Keyframe Animation**:
   - **Background Layer**: Slower camera drift (`zoompan` / canvas Ken Burns) to establish depth.
   - **Foreground Cutout Layer**:
     - **Entrance (`0% → 22%` of beat)**: Ease-out pop-up (`translateY` from `+18%` to `0%` with subtle overshoot) or ease-in/out slide-in / zoom-pop (`scale: 0.72 → 1.0`, `alpha: 0 → 1`).
     - **Hold (`22% → 85%` of beat)**: Gentle parallax counter-drift (`1.4x` background parallax speed) + subtle breathing float.
     - **Exit (`85% → 100%` of beat)**: Smooth ease-in settle / fade into the next beat.
   - Apply a soft drop shadow behind the foreground cutout so it separates cleanly from the background.

---

## 2. Example: "A College-Going Student"

- **Beat 1 (Morning Rush — 0.0s to 3.5s)**
  - `backgroundPrompt`: "Sunlit university campus pathway with brick buildings, tall oak trees, morning golden hour sunbeams, empty pathway, no people, wide depth of field."
  - `foregroundPrompt`: "College student wearing a denim jacket and backpack, excited expression, walking forward mid-stride, full upper-body framing, isolated on a flat solid #00FF00 chroma green studio background, no shadows."
  - `foregroundMotion`: `pop_up`
  - `cameraMotion`: `push_in`
- **Beat 2 (Lecture Hall Focus — 3.5s to 7.2s)**
  - `backgroundPrompt`: "Warm cinematic university lecture hall interior, wooden desks, glowing presentation screen in distance, shallow depth of field, empty foreground."
  - `foregroundPrompt`: "Same college student holding a notebook and pen, focused determined expression, isolated on a flat solid #00FF00 chroma green studio background, no shadows."
  - `foregroundMotion`: `pop_in_right`
  - `cameraMotion`: `pan_left`

---

## 3. ZeroLens Repo Integration Points

- **Model Constant**: `IMAGE_STORYTELLER_2_IMAGE_MODEL = 'gemini-3.1-flash-lite-image'` in `server/routes/edits/storyteller/storytellerPrompts.js`
- **Cutout Helper**: `server/routes/edits/storyteller/cutoutHelper.js` (`extractForegroundCutout`)
- **API Pipeline**: `handleAudioStory` in `server/routes/editsPipelineA.js` (`layeredMode` for `imageStory2`)
- **Canvas Preview**: `drawForegroundCutoutLayer` in `src/features/ZeroEdits/stages/cinematicStory/utils/cinematicCanvasUtils.ts` & `useCinematicStoryState.ts`
- **Server MP4 Export**: `renderServerSideStoryMp4` in `server/routes/edits/storyteller/storytellerRender.js`
