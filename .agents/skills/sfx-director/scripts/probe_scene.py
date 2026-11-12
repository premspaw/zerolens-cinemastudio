#!/usr/bin/env python3
"""
probe_scene.py - quick facts + frames from a video so you can READ the scene before designing sound.

Usage:
  python probe_scene.py scene.mp4                    # prints facts, writes frames to ./scene_frames/
  python probe_scene.py scene.mp4 --frames 12 --cut-threshold 0.3 --outdir frames/

Prints: duration, fps, resolution, whether it already has an audio track (and its loudness),
detected cuts (timestamps), and writes N evenly spaced JPEG frames named by timestamp
(f_003.20s.jpg). Then LOOK at the frames (view tool) and fill in the Scene Sheet.
"""
import argparse
import json
import os
import re
import subprocess


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("video")
    p.add_argument("--frames", type=int, default=10)
    p.add_argument("--cut-threshold", type=float, default=0.3)
    p.add_argument("--outdir", default=None)
    a = p.parse_args()

    info = json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format",
                           "-of", "json", a.video]).stdout)
    v = next((s for s in info["streams"] if s["codec_type"] == "video"), {})
    au = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    dur = float(info["format"].get("duration", 0))
    num, den = (v.get("r_frame_rate", "0/1").split("/") + ["1"])[:2]
    fps = float(num) / float(den or 1)
    print(f"duration  : {dur:.2f}s")
    print(f"video     : {v.get('width')}x{v.get('height')} @ {fps:.2f} fps")
    print(f"audio     : {'yes (' + au.get('codec_name', '?') + ')' if au else 'none - silent clip, sound must be added'}")

    if au:
        r = run(["ffmpeg", "-i", a.video, "-af", "volumedetect", "-vn", "-f", "null", "-"])
        m = re.search(r"mean_volume: (-?[\d.]+) dB", r.stderr)
        mx = re.search(r"max_volume: (-?[\d.]+) dB", r.stderr)
        if m and mx:
            print(f"loudness  : mean {m.group(1)} dB, max {mx.group(1)} dB")

    r = run(["ffmpeg", "-i", a.video, "-vf", f"select='gt(scene,{a.cut_threshold})',showinfo",
             "-an", "-f", "null", "-"])
    cuts = [float(x) for x in re.findall(r"pts_time:([\d.]+)", r.stderr)]
    print("cuts      :", ", ".join(f"{c:.2f}s" for c in cuts) if cuts else "none detected (single continuous shot)")

    outdir = a.outdir or os.path.splitext(os.path.basename(a.video))[0] + "_frames"
    os.makedirs(outdir, exist_ok=True)
    n = max(1, a.frames)
    for i in range(n):
        ts = dur * (i + 0.5) / n
        out = os.path.join(outdir, f"f_{ts:05.2f}s.jpg")
        run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{ts:.3f}", "-i", a.video,
             "-frames:v", "1", "-vf", "scale=768:-2", out])
    print(f"frames    : {n} written to {outdir}/")


if __name__ == "__main__":
    main()
