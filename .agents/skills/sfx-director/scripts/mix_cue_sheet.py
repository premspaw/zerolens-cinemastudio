#!/usr/bin/env python3
"""
mix_cue_sheet.py - turn a cue sheet (JSON) into a mixed soundtrack, optionally muxed onto a video.

Usage:
  python mix_cue_sheet.py cues.json --out mix.wav
  python mix_cue_sheet.py cues.json --out mix.wav --video scene.mp4 --mux scene_sfx.mp4
  python mix_cue_sheet.py cues.json --out mix.wav --loudnorm -14      # social-ready loudness
  python mix_cue_sheet.py cues.json --video scene.mp4 --mux out.mp4 --keep-original 0.5

Cue sheet format (see assets/example_cue_sheet.json):
{
  "duration": 10.0,                      # seconds (defaults to the video length or last cue end)
  "sr": 48000,
  "cues": [
    {"id": "room", "layer": "ambience", "synth": "room", "start": 0, "end": 10,
     "gain_db": -26, "fade_in": 1.0, "fade_out": 1.0, "loop": true},
    {"id": "step", "layer": "foley", "synth": "footsteps",
     "params": {"surface": "gravel", "steps": 4, "freq": 90}, "start": 2.0, "gain_db": -14, "pan": -0.3},
    {"id": "hit",  "layer": "hard", "file": "door_slam.wav", "start": 5.2, "gain_db": -8,
     "lowpass": 6000, "highpass": 40, "offset": 0.0, "duck": false}
  ],
  "duck": {"triggers": ["dialogue", "music"], "amount_db": 8, "attack": 0.05, "release": 0.4}
}

Per-cue fields:
  id, layer          free labels (layer "dialogue"/"music" cues can trigger ducking of others)
  synth + params     generate with synth_sfx.py (params = its flags: dur, freq, intensity, reverb, seed, surface, steps)
  file               audio file (wav/mp3/flac/m4a/...; non-wav is converted through ffmpeg)
  start              seconds on the timeline
  end                optional; trims or (with loop) fills until this time
  offset             skip this many seconds from the start of the clip
  gain_db            level of this cue (default 0)
  pan                -1 (left) .. +1 (right), equal-power
  fade_in/fade_out   seconds
  loop               repeat clip to fill start..end (crossfaded)
  lowpass/highpass   Hz, to push a sound farther away or thin it out
  duck               true = lower this cue while trigger layers are active
  speed              playback-rate multiplier (changes pitch), e.g. 0.8 = slower/lower
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from synth_sfx import fft_filter, synth, write_wav  # noqa: E402


def read_audio(path, sr):
    """Return float stereo array at sr. Uses ffmpeg for anything that isn't a plain wav at sr."""
    tmp = None
    src = path
    try:
        if not path.lower().endswith(".wav"):
            raise ValueError
        with wave.open(path, "rb") as w:
            if w.getframerate() != sr or w.getsampwidth() != 2:
                raise ValueError
            ch = w.getnchannels()
            raw = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float64) / 32768
    except Exception:
        tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False).name
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-ar", str(sr),
                        "-ac", "2", "-sample_fmt", "s16", tmp], check=True)
        with wave.open(tmp, "rb") as w:
            ch = w.getnchannels()
            raw = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float64) / 32768
        os.remove(tmp)
    data = raw.reshape(-1, ch)
    if ch == 1:
        data = np.repeat(data, 2, axis=1)
    return data[:, :2]


def resample_speed(x, speed):
    if abs(speed - 1.0) < 1e-6:
        return x
    n = int(len(x) / speed)
    idx = np.linspace(0, len(x) - 1, n)
    return np.stack([np.interp(idx, np.arange(len(x)), x[:, c]) for c in range(x.shape[1])], axis=1)


def loop_fill(x, n, sr, xfade=0.25):
    """Repeat x to length n with equal-power crossfades at the seams."""
    if len(x) >= n:
        return x[:n]
    xf = min(int(xfade * sr), len(x) // 3)
    out = np.zeros((n, 2))
    out[:len(x)] = x
    pos = len(x) - xf
    while pos < n:
        seg = x.copy()
        if xf > 0:
            ramp = np.linspace(0, 1, xf)[:, None]
            seg[:xf] *= np.sqrt(ramp)
            end = min(pos + xf, n)
            out[pos:end] *= np.sqrt(1 - ramp)[:end - pos]
        end = min(pos + len(seg), n)
        out[pos:end] += seg[:end - pos]
        pos += len(seg) - xf
    return out


def apply_pan(x, pan):
    ang = (pan + 1) * np.pi / 4
    left, right = np.cos(ang) * np.sqrt(2), np.sin(ang) * np.sqrt(2)
    mono = x.mean(axis=1) if pan != 0 else None
    if mono is None:
        return x
    return np.stack([mono * left, mono * right], axis=1)


def render_cue(cue, sr, total_n):
    if "synth" in cue:
        params = dict(cue.get("params", {}))
        params["sr"] = sr
        clip = synth(cue["synth"], **params)
    elif "file" in cue:
        clip = read_audio(cue["file"], sr)
    else:
        raise ValueError(f"cue {cue.get('id')} needs 'synth' or 'file'")

    clip = resample_speed(clip, cue.get("speed", 1.0))
    off = int(cue.get("offset", 0) * sr)
    clip = clip[off:]
    start = int(cue.get("start", 0) * sr)
    end = cue.get("end")
    if cue.get("loop") and end is not None:
        clip = loop_fill(clip, max(0, int(end * sr) - start), sr)
    elif end is not None:
        clip = clip[:max(0, int(end * sr) - start)]

    if cue.get("highpass") or cue.get("lowpass"):
        clip = np.stack([fft_filter(clip[:, c], sr, lo=cue.get("highpass"), hi=cue.get("lowpass"))
                         for c in range(2)], axis=1)

    fi, fo = int(cue.get("fade_in", 0) * sr), int(cue.get("fade_out", 0) * sr)
    if fi:
        clip[:fi] *= np.linspace(0, 1, min(fi, len(clip)))[:, None][:len(clip[:fi])]
    if fo:
        clip[-fo:] *= np.linspace(1, 0, min(fo, len(clip)))[:, None][:len(clip[-fo:])]

    clip = apply_pan(clip, cue.get("pan", 0.0))
    clip = clip * 10 ** (cue.get("gain_db", 0.0) / 20)

    track = np.zeros((total_n, 2))
    if start < total_n:
        j = min(total_n, start + len(clip))
        track[start:j] = clip[:j - start]
    return track


def activity_envelope(sig, sr, attack, release):
    mono = np.abs(sig).mean(axis=1)
    win = max(1, int(0.03 * sr))
    level = np.convolve(mono, np.ones(win) / win, mode="same")
    active = (level > 0.01).astype(float)
    a = np.exp(-1.0 / (attack * sr)) if attack > 0 else 0
    r = np.exp(-1.0 / (release * sr)) if release > 0 else 0
    env = np.zeros_like(active)
    prev = 0.0
    for i in range(len(active)):          # simple one-pole follower
        c = a if active[i] > prev else r
        prev = c * prev + (1 - c) * active[i]
        env[i] = prev
    return env


def probe_duration(video):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "default=nw=1:nk=1", video], capture_output=True, text=True)
    try:
        return float(out.stdout.strip())
    except ValueError:
        return None


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("cues")
    p.add_argument("--out", default="mix.wav")
    p.add_argument("--video")
    p.add_argument("--mux", help="write video with the new soundtrack to this path")
    p.add_argument("--keep-original", type=float, default=None,
                   help="keep the video's own audio at this volume (0..1) under the new mix")
    p.add_argument("--loudnorm", type=float, default=None, help="target LUFS, e.g. -14 for social")
    p.add_argument("--peak-db", type=float, default=-1.0, help="peak ceiling in dBFS (default -1)")
    a = p.parse_args()

    sheet = json.load(open(a.cues))
    sr = int(sheet.get("sr", 48000))
    dur = sheet.get("duration") or (probe_duration(a.video) if a.video else None)
    if not dur:
        dur = max((c.get("end", c.get("start", 0) + 3) for c in sheet["cues"]), default=5) + 0.5
    n = int(dur * sr)

    tracks, layers = [], []
    for cue in sheet["cues"]:
        tr = render_cue(cue, sr, n)
        tracks.append(tr)
        layers.append(cue.get("layer", ""))
        print(f"  placed {cue.get('id', '?'):12s} {cue.get('layer', ''):10s} @ {cue.get('start', 0):6.2f}s")

    duck = sheet.get("duck")
    if duck:
        trig = [t for t, l in zip(tracks, layers) if l in duck.get("triggers", ["dialogue", "music"])]
        if trig:
            env = activity_envelope(sum(trig), sr, duck.get("attack", 0.05), duck.get("release", 0.4))
            gain = 10 ** (-duck.get("amount_db", 8) * env / 20)[:, None]
            for i, cue in enumerate(sheet["cues"]):
                if cue.get("duck") and layers[i] not in duck.get("triggers", ["dialogue", "music"]):
                    tracks[i] = tracks[i] * gain

    mix = sum(tracks) if tracks else np.zeros((n, 2))
    peak = np.max(np.abs(mix)) or 1.0
    ceiling = 10 ** (a.peak_db / 20)
    if peak > ceiling:
        mix = mix * (ceiling / peak)
    write_wav(a.out, mix, sr)
    print(f"mix written: {a.out}  ({dur:.2f}s, peak {20 * np.log10(np.max(np.abs(mix)) + 1e-9):.1f} dBFS)")

    if a.loudnorm is not None:
        tmp = a.out + ".tmp.wav"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", a.out, "-af",
                        f"loudnorm=I={a.loudnorm}:TP=-1.0:LRA=11", "-ar", str(sr), tmp], check=True)
        os.replace(tmp, a.out)
        print(f"loudness normalised to {a.loudnorm} LUFS")

    if a.video and a.mux:
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", a.video, "-i", a.out]
        if a.keep_original is not None:
            cmd += ["-filter_complex",
                    f"[0:a]volume={a.keep_original}[o];[o][1:a]amix=inputs=2:duration=first:normalize=0[a]",
                    "-map", "0:v", "-map", "[a]"]
        else:
            cmd += ["-map", "0:v", "-map", "1:a"]
        cmd += ["-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", a.mux]
        subprocess.run(cmd, check=True)
        print(f"video with new soundtrack: {a.mux}")


if __name__ == "__main__":
    main()
