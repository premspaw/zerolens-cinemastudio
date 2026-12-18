# Tool Routing Reference (Dated Snapshot)

> **Last reviewed:** 2026-12-15. Provider limits, chunk durations, and exposed endpoints change monthly. **Always verify live provider limits and available tools in the current runtime before committing a multi-chunk plan.**

## 1. Runtime Verification Checklist

Before emitting any paid generation op:
1. Confirm the requested tool exists in the active application tool schema (e.g., `maya_video_edit`, `enable_speaker_cutout`, `generate_motion_overlays`, `plan_elevenlabs_sfx`).
2. Check current max clip duration and supported resolutions at runtime (in ZeroLens Edit Table, `maya_video_edit` clamps to **4–15 s** integers).
3. Never assume a third-party model or feature (relight, wardrobe swap, lip-sync) is enabled unless exposed by the active backend.

## 2. Current Routing Guide (Verify at Runtime)

| Job | Preferred Route | Notes |
| :--- | :--- | :--- |
| **Cuts, speed, zoom punch-ins, grade, grain** | Free Editor / FFmpeg (`pinpoint_cut`, `set_camera_preset`, `set_color_grade`) | Zero credit cost, zero face drift. Always prefer over generative v2v. |
| **Kinetic text, diagrams, cutaways, lower-thirds** | **HyperFrames** (`generate_motion_overlays`) | Sharp deterministic typography; AI video models warp letters and logos. |
| **Speaker cutout (no outfit/scene change)** | Remove Background / Alpha Matte (`enable_speaker_cutout`) | Non-generative, preserves exact face and lip sync. |
| **Background swap / camera move / multi-angle reshoot** | ZeroLens AI Video (`maya_video_edit` / Happy AI) — 4–15 s chunks | Explicit user request only. Keep `@image1` / source framing locked. |
| **External v2v suites (if running outside ZeroLens)** | Seedance 2.x Edit (time-ranged edits), Kling Omni / O3 Edit (scene/outfit swaps), Gemini Omni Flash (light/outfit), Beeble SwitchX (masked compositing) | Verify current API availability and per-second billing before quoting cost. |
| **Sound effects & foley** | `server/skills/sfx-director/SKILL.md` (`plan_elevenlabs_sfx`) | Explicit user request only; never auto-trigger. |

## 3. Single-Job Rule

When a dedicated single-job tool exists (Remove Background, Reframe, Color Grade, HyperFrames Overlay), always prefer it over a general video-to-video prompt. Fewer side effects, lower cost, zero identity drift.
