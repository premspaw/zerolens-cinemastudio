#!/usr/bin/env python3
"""
Story-Beat Illustrated Reel Renderer (1080x1920, 30 fps)
=======================================================
Renders beat-synced 1:1 illustrated frames into a 9:16 letterboxed reel with:
  - Jitter-free 2x-supersampled FFmpeg zoompan camera motion (zoom_out / zoom_in / pan_left / pan_right)
  - Persistent 2-line Top Hook Title (Yellow Line 1 + White Line 2) in top black bar (y=0..360)
  - 1080x1140 Center Artwork Window (y=360..1500)
  - Word-synced Yellow/White ASS Karaoke Subtitles in bottom black bar (y=1500..1920)
  - Normalized Voiceover + Sidechain-Ducked BGM mix

Usage:
  python3 render_story_reel.py --project workspace/reels/my-story [--bgm bgm.mp3] [--font /path/to/font.ttf]
  python3 render_story_reel.py --demo
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
import subprocess
import sys
from pathlib import Path
try:
    from PIL import Image, ImageDraw, ImageFont
    HAS_PIL = True
except ImportError:
    Image = ImageDraw = ImageFont = None
    HAS_PIL = False

FPS = 30
CANVAS_W = 1080
CANVAS_H = 1920
TOP_BAR_H = 360
ART_W = 1080
ART_H = 1140  # y = 360..1500 (matches reference 0.95 aspect ratio)


def run_cmd(cmd, label="cmd"):
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        print(f"[ERROR] {label} failed:\n{res.stderr}", file=sys.stderr)
        sys.exit(1)
    return res


def find_font(preferred=None):
    candidates = [
        preferred,
        "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
    ]
    for c in candidates:
        if c and os.path.exists(c):
            return c
    return None


def render_hook_banner_png(line1: str, line2: str, out_png: Path, font_path: str | None) -> bool:
    """Renders the persistent 2-line hook title on a transparent 1080x360 PNG if Pillow is installed."""
    if not HAS_PIL:
        return False
    img = Image.new("RGBA", (CANVAS_W, TOP_BAR_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    font_size = 64
    if font_path:
        font = ImageFont.truetype(font_path, font_size)
    else:
        font = ImageFont.load_default()

    # Auto-fit width with 90px side margins
    while font_path and font_size > 34:
        b1 = draw.textbbox((0, 0), line1, font=font)
        b2 = draw.textbbox((0, 0), line2, font=font)
        if max(b1[2] - b1[0], b2[2] - b2[0]) <= CANVAS_W - 140:
            break
        font_size -= 4
        font = ImageFont.truetype(font_path, font_size)

    def draw_centered(text, y_center, fill):
        if not text:
            return
        bbox = draw.textbbox((0, 0), text, font=font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        x = (CANVAS_W - tw) // 2
        y = y_center - th // 2
        draw.text((x + 3, y + 3), text, font=font, fill=(0, 0, 0, 210))
        draw.text((x, y), text, font=font, fill=fill)

    draw_centered(line1, 185, (250, 204, 21, 255))   # Yellow #FACC15
    draw_centered(line2, 268, (255, 255, 255, 255))  # White  #FFFFFF
    img.save(out_png)
    return True


def format_ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def generate_ass_subtitles(
    storyboard: dict,
    word_timestamps: list | None,
    out_ass: Path,
    font_name="Noto Sans",
    include_hook_in_ass: bool = False,
):
    """
    Generates ASS subtitles positioned cleanly inside the bottom black bar (y ~ 1580-1680).
    Uses exact word_timestamps if provided, otherwise distributes words evenly per beat.
    When include_hook_in_ass is True (Pillow fallback), also renders the 2-line top hook banner via ASS.
    """
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {CANVAS_W}
PlayResY: {CANVAS_H}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{font_name},56,&H00FFFFFF,&H0015CCFA,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,3,1,2,70,70,255,1
Style: HookTop,{font_name},60,&H0015CCFA,&H0015CCFA,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,3,2,8,70,70,130,1
Style: HookSub,{font_name},58,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,3,2,8,70,70,215,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    if include_hook_in_ass:
        hook = storyboard.get("hook_title", {}) or {}
        l1 = str(hook.get("line1_yellow", "")).strip()
        l2 = str(hook.get("line2_white", "")).strip()
        total_end = format_ass_time(
            max((float(b.get("end_sec", 0)) for b in storyboard.get("beats", [])), default=60.0) + 1.0
        )
        if l1:
            events.append(f"Dialogue: 1,0:00:00.00,{total_end},HookTop,,0,0,0,,{l1}")
        if l2:
            events.append(f"Dialogue: 1,0:00:00.00,{total_end},HookSub,,0,0,0,,{l2}")

    if word_timestamps:
        chunk_size = 3
        for i in range(0, len(word_timestamps), chunk_size):
            chunk = word_timestamps[i : i + chunk_size]
            for active_idx, active_w in enumerate(chunk):
                start = format_ass_time(active_w["start"])
                end = format_ass_time(active_w["end"])
                parts = []
                for j, w in enumerate(chunk):
                    word_txt = str(w.get("word", "")).strip()
                    if j == active_idx:
                        parts.append(r"{\c&H0015CCFA&}" + word_txt + r"{\c&H00FFFFFF&}")
                    else:
                        parts.append(word_txt)
                line = " ".join(parts)
                events.append(f"Dialogue: 0,{start},{end},Default,,0,0,0,,{line}")
    else:
        for beat in storyboard["beats"]:
            words = beat.get("narration", "").strip().split()
            if not words:
                continue
            b_start = float(beat["start_sec"])
            b_end = float(beat["end_sec"])
            w_dur = (b_end - b_start) / max(len(words), 1)
            chunk_size = 3
            for i in range(0, len(words), chunk_size):
                chunk = words[i : i + chunk_size]
                for active_idx in range(len(chunk)):
                    t0 = b_start + (i + active_idx) * w_dur
                    t1 = b_start + (i + active_idx + 1) * w_dur
                    parts = []
                    for j, w_txt in enumerate(chunk):
                        if j == active_idx:
                            parts.append(r"{\c&H0015CCFA&}" + w_txt + r"{\c&H00FFFFFF&}")
                        else:
                            parts.append(w_txt)
                    events.append(
                        f"Dialogue: 0,{format_ass_time(t0)},{format_ass_time(t1)},Default,,0,0,0,,{' '.join(parts)}"
                    )

    out_ass.write_text(header + "\n".join(events) + "\n", encoding="utf-8")


def build_zoompan_filter(motion: str, intensity: float, num_frames: int) -> str:
    """
    2x supersampled zoompan filter to eliminate FFmpeg integer-rounding jitter.
    """
    n = max(num_frames, 2)
    z_delta = max(0.03, min(intensity, 0.16))
    z_max = 1.0 + z_delta

    if motion == "zoom_in":
        zp = f"zoompan=z='1.0+{z_delta:.4f}*(on/{n})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s={ART_W}x{ART_H}:fps={FPS}"
    elif motion == "pan_right":
        zp = f"zoompan=z='{z_max:.4f}':x='(iw-iw/zoom)*(on/{n})':y='ih/2-(ih/zoom/2)':d={n}:s={ART_W}x{ART_H}:fps={FPS}"
    elif motion == "pan_left":
        zp = f"zoompan=z='{z_max:.4f}':x='(iw-iw/zoom)*(1-on/{n})':y='ih/2-(ih/zoom/2)':d={n}:s={ART_W}x{ART_H}:fps={FPS}"
    elif motion == "static_punch":
        zp = f"zoompan=z='1.02':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s={ART_W}x{ART_H}:fps={FPS}"
    else:  # Default signature "zoom_out"
        zp = f"zoompan=z='{z_max:.4f}-{z_delta:.4f}*(on/{n})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s={ART_W}x{ART_H}:fps={FPS}"

    return (
        f"scale={ART_W*2}:{ART_H*2}:force_original_aspect_ratio=increase:flags=lanczos,"
        f"crop={ART_W*2}:{ART_H*2},"
        f"{zp},"
        f"setsar=1"
    )


def render_project(project_dir: Path, bgm_path: Path | None, font_path: str | None):
    sb_path = project_dir / "storyboard.json"
    if not sb_path.exists():
        print(f"[ERROR] Missing {sb_path}", file=sys.stderr)
        sys.exit(1)

    storyboard = json.loads(sb_path.read_text(encoding="utf-8"))
    frames_dir = project_dir / "frames"
    clips_dir = project_dir / "_clips"
    clips_dir.mkdir(exist_ok=True)

    beats = storyboard["beats"]
    print(f"[1/4] Rendering {len(beats)} beat clips with 2x-supersampled camera motion...")

    def render_single_beat(item):
        idx, beat = item
        try:
            beat_id = int(beat.get("id", idx))
        except (TypeError, ValueError):
            beat_id = idx
        img_candidates = [
            frames_dir / f"beat_{beat_id:03d}.png",
            frames_dir / f"beat_{beat_id:02d}.png",
            frames_dir / f"beat_{beat_id}.png",
            frames_dir / f"beat_{idx:03d}.png",
            frames_dir / f"beat_{beat_id:03d}.jpg",
            frames_dir / f"beat_{beat_id:02d}.jpg",
        ]
        img_path = next((p for p in img_candidates if p.exists()), None)
        if not img_path:
            print(f"[ERROR] Missing frame for beat {beat_id} in {frames_dir}", file=sys.stderr)
            sys.exit(1)

        dur = max(0.35, float(beat["end_sec"]) - float(beat["start_sec"]))
        num_frames = max(10, round(dur * FPS))
        motion = beat.get("camera_motion", "zoom_out")
        intensity = float(beat.get("motion_intensity", 0.08))
        vf = build_zoompan_filter(motion, intensity, num_frames)

        out_clip = clips_dir / f"clip_{idx:03d}.mp4"
        run_cmd(
            [
                "ffmpeg", "-y", "-v", "error",
                "-loop", "1", "-i", str(img_path),
                "-vf", vf,
                "-frames:v", str(num_frames),
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "16",
                "-pix_fmt", "yuv420p", "-r", str(FPS),
                str(out_clip),
            ],
            label=f"beat {beat_id}",
        )
        return f"file '{out_clip.resolve()}'"

    max_workers = max(1, min(4, os.cpu_count() or 2))
    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        concat_lines = list(pool.map(render_single_beat, enumerate(beats, start=1)))

    concat_txt = clips_dir / "concat.txt"
    concat_txt.write_text("\n".join(concat_lines) + "\n", encoding="utf-8")

    print("[2/4] Generating top hook banner and karaoke ASS subtitles...")
    resolved_font = find_font(font_path)
    hook_png = clips_dir / "hook_banner.png"
    hook = storyboard.get("hook_title", {})
    has_hook_png = render_hook_banner_png(
        hook.get("line1_yellow", ""),
        hook.get("line2_white", ""),
        hook_png,
        resolved_font,
    )

    wt_path = project_dir / "word_timestamps.json"
    word_ts = json.loads(wt_path.read_text(encoding="utf-8")) if wt_path.exists() else None
    ass_path = clips_dir / "subtitles.ass"
    generate_ass_subtitles(storyboard, word_ts, ass_path, include_hook_in_ass=not has_hook_png)

    print("[3/4] Compositing 1080x1920 letterbox, hook, subtitles, and audio...")
    vo_candidates = [
        project_dir / "audio" / "voiceover.mp3",
        project_dir / "audio" / "voiceover.wav",
        project_dir / "audio" / "voiceover.m4a",
        project_dir / "audio" / "voiceover.aac",
        project_dir / "audio" / "voiceover.ogg",
        project_dir / "audio" / "voiceover.webm",
        project_dir / "voiceover.mp3",
        project_dir / "voiceover.wav",
    ]
    vo_path = next((p for p in vo_candidates if p.exists()), None)

    final_mp4 = project_dir / "final_reel.mp4"
    escaped_ass = str(ass_path.resolve()).replace("\\", "/").replace(":", "\\:")

    if has_hook_png:
        inputs = [
            "-f", "concat", "-safe", "0", "-i", str(concat_txt),
            "-i", str(hook_png),
        ]
        filter_parts = [
            f"[0:v]pad={CANVAS_W}:{CANVAS_H}:0:{TOP_BAR_H}:black[padded]",
            f"[padded][1:v]overlay=0:0[with_hook]",
            f"[with_hook]ass='{escaped_ass}'[vout]",
        ]
        audio_input_idx = 2
    else:
        inputs = [
            "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        ]
        filter_parts = [
            f"[0:v]pad={CANVAS_W}:{CANVAS_H}:0:{TOP_BAR_H}:black[padded]",
            f"[padded]ass='{escaped_ass}'[vout]",
        ]
        audio_input_idx = 1

    map_args = ["-map", "[vout]"]

    if vo_path and bgm_path and bgm_path.exists():
        inputs += ["-i", str(vo_path), "-stream_loop", "-1", "-i", str(bgm_path)]
        filter_parts += [
            f"[{audio_input_idx}:a]loudnorm=I=-14:TP=-1.5:LRA=11[vo]",
            f"[{audio_input_idx + 1}:a]volume=0.16[bgm_low]",
            "[bgm_low][vo]sidechaincompress=threshold=0.02:ratio=6:attack=15:release=250[bgm_ducked]",
            "[vo][bgm_ducked]amix=inputs=2:duration=first:dropout_transition=2[aout]",
        ]
        map_args += ["-map", "[aout]"]
    elif vo_path:
        inputs += ["-i", str(vo_path)]
        filter_parts += [f"[{audio_input_idx}:a]loudnorm=I=-14:TP=-1.5:LRA=11[aout]"]
        map_args += ["-map", "[aout]"]
    elif bgm_path and bgm_path.exists():
        inputs += ["-stream_loop", "-1", "-i", str(bgm_path)]
        map_args += ["-map", f"{audio_input_idx}:a", "-shortest"]

    cmd = (
        ["ffmpeg", "-y", "-v", "error"]
        + inputs
        + ["-filter_complex", ";".join(filter_parts)]
        + map_args
        + [
            "-c:v", "libx264", "-preset", "medium", "-crf", "18",
            "-pix_fmt", "yuv420p", "-r", str(FPS),
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100",
            "-movflags", "+faststart",
            str(final_mp4),
        ]
    )
    run_cmd(cmd, label="final composite")

    print(f"[4/4] Done! Saved -> {final_mp4.resolve()}")


def run_demo():
    """Creates a 6-beat local demo project and renders it to verify FFmpeg setup."""
    demo_dir = Path("demo_reel_output")
    frames_dir = demo_dir / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)

    colors = [
        ((30, 80, 140), "ACT 1: SOLO HERO"),
        ((180, 110, 40), "ACT 1: IMPOSSIBLE TASK"),
        ((140, 50, 70), "ACT 2: THE SKEPTIC"),
        ((40, 120, 90), "ACT 3: CROWD UNITES"),
        ((85, 55, 145), "ACT 4: GRAND CLIMAX"),
        ((175, 130, 45), "ACT 5: MODERN MORAL"),
    ]
    beats = []
    t = 0.0
    for i, (rgb, label) in enumerate(colors, start=1):
        img = Image.new("RGB", (1024, 1024), rgb)
        d = ImageDraw.Draw(img)
        d.rectangle([60, 60, 964, 964], outline=(255, 255, 255), width=8)
        d.text((160, 480), f"BEAT {i:02d} — {label}", fill=(255, 255, 255))
        img.save(frames_dir / f"beat_{i:03d}.png")
        dur = 1.1 if i % 2 else 0.85
        beats.append(
            {
                "id": i,
                "narration": f"Beat {i} matching the story flow",
                "start_sec": round(t, 2),
                "end_sec": round(t + dur, 2),
                "camera_motion": "zoom_out" if i != 3 else "zoom_in",
                "motion_intensity": 0.08,
            }
        )
        t += dur

    sb = {
        "project_title": "demo-story-reel",
        "hook_title": {
            "line1_yellow": "Salaah nahi",
            "line2_white": "saath chahiye",
        },
        "beats": beats,
    }
    (demo_dir / "storyboard.json").write_text(json.dumps(sb, indent=2), encoding="utf-8")
    render_project(demo_dir, bgm_path=None, font_path=None)


def main():
    parser = argparse.ArgumentParser(description="Story-Beat Illustrated Reel FFmpeg Renderer")
    parser.add_argument("--project", type=str, help="Path to reel project directory containing storyboard.json and frames/")
    parser.add_argument("--bgm", type=str, default=None, help="Optional path to background music .mp3/.wav")
    parser.add_argument("--font", type=str, default=None, help="Optional path to Bold .ttf/.otf font")
    parser.add_argument("--demo", action="store_true", help="Run a quick 6-beat local verification demo")
    args = parser.parse_args()

    if args.demo:
        run_demo()
    elif args.project:
        render_project(Path(args.project), Path(args.bgm) if args.bgm else None, args.font)
    else:
        parser.print_help()


if __name__ == "__main__":
    main()

