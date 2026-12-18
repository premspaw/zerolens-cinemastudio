# Scriptable Automated QC & Failure Policy

Visual eyeball checks are never enough on their own. Run these automated gates before delivering any edited or exported clip.

## 1. Automated QC Checks

| Gate | Command / Metric | Pass Threshold |
| :--- | :--- | :--- |
| **Duration, FPS & Resolution Match** | `ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,duration -of json final.mp4` | Exact target resolution (`1080x1920` or `1920x1080`), constant `30/1` fps, `|actualDuration - plannedDuration| <= 0.35 s` (and `<= 0.05 s` segment drift in `qaAuditor.js`). |
| **Frozen Frame Detection (`freezedetect`)** | `ffmpeg -i final.mp4 -vf "freezedetect=n=-60dB:d=0.5" -f null -` | Zero unexpected frozen spans `>= 0.5 s` on talking-head segments (prevents stuck first/last frames from VFR or failed render). |
| **Black / Blank Frame Detection (`blackdetect`)** | `ffmpeg -i final.mp4 -vf "blackdetect=d=0.15:pix_th=0.10" -f null -` | Zero unintended black gaps `>= 0.15 s` at chunk joins or export tail. |
| **Audio Loudness (EBU R128)** | `ffmpeg -i final.mp4 -af "ebur128=framelog=quiet" -f null -` | Integrated loudness `-14 LUFS +/- 1.5 LU`, true peak `<= -1.0 dBTP`, no silent drop-outs on active speech segments. |
| **Face-Embedding Similarity (v2v edits)** | Extract frames at `10%`, `50%`, `90%` of each edited chunk and compare face embedding cosine similarity against the source frame at the same timestamps | Cosine similarity `>= 0.72` on all 3 checkpoints. Immediate reject on identity drift or missing face. |
| **Overlay & Cutout Visibility** | Preview frames at `15%`, `50%`, `85%` of each overlay beat | Behind-speaker text `>= 60%` legible; zero front overlay covering the face-safe box; zero collision with Caption Studio rail. |

## 2. Re-Roll Budget Cap

- **Maximum 1 automated re-roll per failed chunk** (total budget cap `<= 1.5x` planned v2v duration).
- Never loop endlessly retrying a failing v2v chunk or broken HyperFrames composition.
- Follow the cheapest-fix ladder first: editor fix (grade/crop/move overlay to front) -> 1 targeted re-roll with simplified prompt and stronger `@image1` -> stop and surface error.

## 3. Strict Failure Policy (No Silent Fallback)

- **NEVER silently substitute a placeholder card, frozen frame, raw unedited clip, or broken cutout and report success.**
- If automated QC fails after the single allowed retry, **halt the export/step, surface a clear failed state in plain creator language** (no FFmpeg/HTML/model jargon), and offer a manual retry or simpler alternative.
