---
name: rive-animation
description: Rive vector-rigged animation, interactive state-machine motion, and MP4 post-production skill for ZeroLens MCP. Use whenever creating Rive-style vector character/UI animations, state-machine motion reels, or post-processing Rive / motion renders with FFmpeg (trim, speed, zoom/pan camera motion, aspect-ratio reframing, audio muxing, loudnorm mastering) via the ZeroLens MCP `ffmpeg_edit_video` and `ffmpeg_probe_video` tools.
---

# Rive Animation & FFmpeg MCP Production Skill

Use this skill whenever the user asks for **Rive-style animations**, vector-rigged characters, interactive state-machine motion, UI micro-interactions, or converting/polishing Rive animations into finished social MP4 reels on ZeroLens.

> **IMPORTANT — FFmpeg MCP Tools ARE Available!**
> Never tell the user there is no FFmpeg tool. ZeroLens MCP exposes two native FFmpeg tools directly:
> - **`ffmpeg_probe_video`** (0 credits, read-only): Inspects duration, resolution, FPS, video/audio codecs, and bitrate of any public HTTPS video URL.
> - **`ffmpeg_edit_video`** (3⚡ flat): Runs server-side FFmpeg operations on any public HTTPS video URL — **trim** (`start_sec` / `end_sec`), **speed** (`playback_rate` 0.25x–4.0x with pitch-clean `atempo`), **camera motion** (`zoom_in`, `zoom_out`, `beast_punch`, `pan_left`, `pan_right`), **aspect ratio / resize** (`9:16`, `16:9`, `1:1`), **audio mux / ducking** (`audio_url` + `audio_mix_mode`: `replace` | `mix`), **broadcast loudness normalization** (`normalize_audio: true` → `-14 LUFS`), and **fade in/out**.

---

## 1. End-to-End Rive Production Pipeline on ZeroLens MCP

1. **Audio & Timing First (if voiced or music-synced):**
   - Call `generate_voiceover` (Google Gemini TTS or ElevenLabs) and/or `generate_sfx` (ElevenLabs SFX) to get public HTTPS `audio_url`s.
   - If the user supplied an audio URL, call `transcribe_audio` (free) to get exact word timestamps.
2. **Author the Rive-Style Motion Composition (`render_motion_video`):**
   - Build a self-contained deterministic HyperFrames HTML composition (`data-composition-id="main"`, `data-start="0"`, `data-duration="<sec>"`, `data-width`/`data-height`).
   - Follow the **Rive Vector & State-Machine Craft Rules** below so the motion feels like a handcrafted Rive `.riv` rig (spring physics, anticipation, follow-through, layered vector bones, clean flat/cel shading, state transitions).
   - If the user provides a public `.riv` URL to preview/render, embed `@rive-app/canvas` only when the `.riv` URL is reachable, OR author a deterministic inline SVG/Canvas2D hierarchical rig driven by `window.__hf` / CSS `@keyframes` so every frame renders with 100% lockstep determinism in headless Chrome.
   - Call **`render_motion_video`** (10⚡) to render the base animation to MP4, then poll `check_generation`.
3. **Post-Process with FFmpeg (`ffmpeg_edit_video` & `ffmpeg_probe_video`):**
   - Call **`ffmpeg_probe_video({ video_url })`** if you need exact duration/FPS/dimensions before cutting or syncing.
   - Call **`ffmpeg_edit_video`** to polish the rendered Rive MP4 or any user-supplied Rive export MP4:
     - **Trim** dead lead/tail frames (`start_sec`, `end_sec`)
     - **Camera Motion** (`camera_motion: "zoom_in" | "zoom_out" | "beast_punch" | "pan_left" | "pan_right"`)
     - **Speed Ramp / Timing Fit** (`playback_rate: 0.25` to `4.0`)
     - **Aspect Ratio Reframing** (`aspect_ratio: "9:16" | "16:9" | "1:1"`)
     - **Audio Muxing & Mastering** (`audio_url`, `audio_mix_mode: "replace" | "mix"`, `audio_volume`, `normalize_audio: true`)
   - Poll `check_generation` until `status === "completed"` to retrieve the final downloadable MP4 URL.
4. **Multi-Clip Assembly (optional):**
   - If combining multiple Rive animation beats or mixing Rive scenes with AI video clips (`generate_video`), call **`stitch_movie_clips`** (5⚡).

---

## 2. Rive Vector Rigging & State-Machine Craft Rules

When authoring Rive-style animations for `render_motion_video`:
- **Hierarchical Bone Rigging:** Group SVG/Canvas parts in nested transforms (`root -> torso -> head -> eyes/brows`, `torso -> armL -> handL`) with explicit `transform-origin` at each joint pivot so limbs rotate naturally around shoulders/elbows/hips.
- **Spring & Squash-and-Stretch Curves:** Never use linear easing for characters or UI cards. Use snappy spring overshoot (`cubic-bezier(0.34, 1.56, 0.64, 1)`) for entrances and smooth ease-out (`cubic-bezier(0.22, 1, 0.36, 1)`) for settles. Pair vertical jumps with volume-preserving `scaleX(0.92) scaleY(1.08)` on launch and `scaleX(1.10) scaleY(0.90)` on landing.
- **State-Machine Beat Structure:** Structure every animation as named visual states across `class="clip"` scenes or deterministic time phases:
  1. `idle_hook` (0–2s): Breathing rig + eye blink + crisp headline reveal.
  2. `active_trigger` (2–5s): State transition (button press, character gesture, morphing icon, kinetic metric counter).
  3. `payoff_settle` (5–8s): Victory pose / badge lockup / clean CTA settle.
- **Zero-Drift Determinism:** Drive all transforms strictly from CSS `@keyframes` or the HyperFrames frame clock (`t` in seconds). Never use `setInterval`, `Date.now()`, or unseeded `Math.random()`.
- **Clean Palette & Contrast:** Use rich studio backdrops (`#0B0E17`, `#F6F2EA`, `#111827`) with 1 primary accent + 1 highlight accent, crisp 2–3px vector strokes or flat cel shadows, and generous safe-zone margins (keep key subjects inside the center 80% for 9:16 reels).

---

## 3. Quick FFmpeg MCP Tool Examples for Rive Outputs

### Inspect a Rive MP4 export
```json
{
  "tool": "ffmpeg_probe_video",
  "arguments": {
    "video_url": "https://example.com/rive-export.mp4"
  }
}
```

### Trim, reframe to 9:16, add subtle punch-in zoom, mux voiceover, and normalize audio
```json
{
  "tool": "ffmpeg_edit_video",
  "arguments": {
    "video_url": "https://example.com/rive-export.mp4",
    "title": "Rive Character Launch Reel",
    "start_sec": 0.2,
    "end_sec": 8.0,
    "aspect_ratio": "9:16",
    "camera_motion": "zoom_in",
    "audio_url": "https://example.com/voiceover.mp3",
    "audio_mix_mode": "replace",
    "normalize_audio": true,
    "fade_in_sec": 0.2,
    "fade_out_sec": 0.3
  }
}
```
