---
name: ffmpeg-video-editor
description: Server-side FFmpeg video editing, probing, trimming, speed ramping, camera zoom/pan motion, aspect-ratio conversion, audio muxing/ducking, and -14 LUFS loudness mastering via ZeroLens MCP tools `ffmpeg_edit_video` and `ffmpeg_probe_video`. Load this skill whenever any agent (including Rive or Video Edit workflows) needs to invoke FFmpeg on ZeroLens MCP.
---

# ZeroLens FFmpeg MCP Video Editor Skill

ZeroLens MCP provides **first-class, server-side FFmpeg tools** so you never need local FFmpeg installed and never need to tell the user an FFmpeg tool is missing.

## Available FFmpeg MCP Tools

### 1. `ffmpeg_probe_video` (Free — 0⚡, read-only)
Inspects any public HTTPS video or audio URL using server-side FFmpeg/FFprobe and returns:
- `duration_sec`, `width`, `height`, `fps`, `aspect_ratio`
- `video_codec`, `audio_codec`, `has_audio`, `bitrate_kbps`, `file_size_bytes`

**When to call:** Before trimming, syncing Rive/motion animations to audio, or verifying a rendered clip.

### 2. `ffmpeg_edit_video` (3⚡ flat, async — poll `check_generation`)
Applies one or more frame-accurate, zero-drift FFmpeg operations to a public HTTPS `video_url` in a single normalized H.264/AAC MP4 pass (`yuv420p`, `+faststart`, CFR 30fps):

| Parameter | Type | Description |
|---|---|---|
| `video_url` | `string` (required) | Public HTTPS URL of the source video (Rive export, AI clip, talking head, or `render_motion_video` output). |
| `title` | `string` | Output title saved to the user's ZeroLens project. |
| `start_sec` | `number` | Optional trim start time in seconds (`>= 0`). |
| `end_sec` | `number` | Optional trim end time in seconds (`> start_sec`). |
| `playback_rate` | `number` | Speed multiplier from `0.25` (4x slow-mo) to `4.0` (4x speed-up). Automatically chains `atempo` filters to keep audio pitch-clean and in sync. |
| `aspect_ratio` | `"keep" \| "9:16" \| "16:9" \| "1:1"` | Reframe/scale+crop output dimensions (`9:16` = 1080x1920, `16:9` = 1920x1080, `1:1` = 1080x1080, `"keep"` preserves source). |
| `camera_motion` | `"none" \| "zoom_in" \| "zoom_out" \| "beast_punch" \| "pan_left" \| "pan_right"` | Smooth sub-pixel FFmpeg `zoompan` camera movement. |
| `audio_url` | `string` | Optional public HTTPS audio URL (voiceover, SFX, or music) to mux onto the video. |
| `audio_mix_mode` | `"replace" \| "mix"` | `"replace"` swaps the video's audio with `audio_url`; `"mix"` blends `audio_url` under the existing audio track. |
| `audio_volume` | `number` | Volume multiplier (`0.05`–`2.0`) for `audio_url` when mixing (default `0.35` for `mix`, `1.0` for `replace`). |
| `normalize_audio` | `boolean` | Applies broadcast loudness normalization (`loudnorm=I=-14:TP=-1.5:LRA=11`). |
| `fade_in_sec` | `number` | Smooth video/audio fade-in duration in seconds (`0`–`5`). |
| `fade_out_sec` | `number` | Smooth video/audio fade-out duration in seconds (`0`–`5`). |
| `mute_audio` | `boolean` | Strips audio track completely (`-an`). |
| `project_id` | `string` | Target ZeroLens project ID (default `"default"`). |

## Zero-Drift Rules
1. Always re-encode trimmed/edited clips cleanly (`libx264` CFR 30fps + `aac` 48kHz) — never stream-copy cuts that snap to keyframes and cause lip desync.
2. When combining 2–12 separate clips into one sequence, use **`stitch_movie_clips`** after per-clip `ffmpeg_edit_video` trims/motion passes.
3. Always poll **`check_generation(generation_id)`** until `status === "completed"` to return the final downloadable MP4 URL.
