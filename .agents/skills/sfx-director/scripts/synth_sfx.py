#!/usr/bin/env python3
"""
synth_sfx.py - procedural sound-effect generator (numpy only, no samples needed).

Usage:
  python synth_sfx.py --list
  python synth_sfx.py whoosh --dur 1.2 --out whoosh.wav
  python synth_sfx.py impact --dur 2.5 --reverb 0.4 --out hit.wav
  python synth_sfx.py footsteps --surface gravel --steps 6 --bpm 100 --out steps.wav
  python synth_sfx.py wind --dur 10 --intensity 0.7 --out wind.wav

Common flags: --dur seconds, --freq Hz (meaning depends on type), --intensity 0..1,
--reverb 0..1, --seed N, --sr 48000, --out file.wav
Output: 16-bit stereo WAV at --sr.

These are "good enough to sketch and often good enough to ship" sounds for generic
needs. For hero sounds (specific voices, animals, real machines) generate with an AI
SFX model or a recorded library, then use mix_cue_sheet.py to place them.
"""
import argparse
import sys
import wave

import numpy as np

SR = 48000


# ----------------------------------------------------------------- helpers
def rng_for(seed):
    return np.random.default_rng(seed)


def t_axis(dur, sr=None):
    sr = sr or SR
    return np.arange(int(dur * sr)) / sr


def white(n, rng):
    return rng.standard_normal(n)


def fft_filter(x, sr, lo=None, hi=None, order=2):
    """Zero-phase band filter via FFT. lo = highpass corner, hi = lowpass corner."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1.0 / sr)
    g = np.ones_like(f)
    if hi:
        g *= 1.0 / (1.0 + (f / hi) ** (2 * order))
    if lo:
        g *= 1.0 - 1.0 / (1.0 + (f / lo) ** (2 * order))
    return np.fft.irfft(X * g, n=len(x))


def pink(n, rng):
    x = white(n, rng)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1.0)
    f[0] = f[1]
    return np.fft.irfft(X / np.sqrt(f), n=n)


def brown(n, rng):
    x = white(n, rng)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1.0)
    f[0] = f[1]
    return np.fft.irfft(X / f, n=n)


def norm(x, peak=0.9):
    m = np.max(np.abs(x)) or 1.0
    return x / m * peak


def tv_bandpass(x, sr, centers, width_oct=1.0, frame=2048):
    """Time-varying band-pass. centers = array (len(x)) of centre freq in Hz."""
    hop = frame // 4
    win = np.hanning(frame)
    out = np.zeros(len(x) + frame)
    f = np.fft.rfftfreq(frame, 1.0 / sr)
    f[0] = 1.0
    for s in range(0, len(x), hop):
        seg = x[s:s + frame]
        if len(seg) < frame:
            seg = np.pad(seg, (0, frame - len(seg)))
        fc = centers[min(s + frame // 2, len(centers) - 1)]
        g = np.exp(-0.5 * (np.log2(f / fc) / width_oct) ** 2)
        y = np.fft.irfft(np.fft.rfft(seg * win) * g, n=frame)
        out[s:s + frame] += y * win
    return out[:len(x)] / 1.5


def smooth_random(n, sr, rate_hz, rng):
    """Slowly varying 0..1 curve (for wind gusts, flicker, etc.)."""
    pts = max(2, int(n / sr * rate_hz) + 2)
    ctrl = rng.random(pts)
    return np.interp(np.linspace(0, pts - 1, n), np.arange(pts), ctrl)


def exp_env(t, decay):
    return np.exp(-t / decay)


def attack(x, sr, ms=3):
    n = max(1, int(sr * ms / 1000))
    x = x.copy()
    x[:n] *= np.linspace(0, 1, n)
    return x


def fade(x, sr, fi=0.01, fo=0.02):
    x = x.copy()
    a, b = int(fi * sr), int(fo * sr)
    if a:
        x[:a] *= np.linspace(0, 1, a)
    if b:
        x[-b:] *= np.linspace(1, 0, b)
    return x


def reverb(x, sr, amount, rng, rt60=1.6):
    """Cheap convolution reverb with a synthetic decaying-noise impulse response."""
    if amount <= 0:
        return x
    n_ir = int(sr * rt60)
    t = np.arange(n_ir) / sr
    ir = rng.standard_normal(n_ir) * np.exp(-6.9 * t / rt60)
    ir = fft_filter(ir, sr, lo=150, hi=7000)
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    n = len(x) + n_ir
    wet = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)
    x = np.pad(x, (0, n_ir))
    return x * (1 - 0.5 * amount) + wet * amount * 0.8


def pad_to(x, n):
    return np.pad(x, (0, max(0, n - len(x))))[:n] if n else x


def place(canvas, clip, start_s, sr):
    i = int(start_s * sr)
    if i < 0:
        clip = clip[-i:]
        i = 0
    if i >= len(canvas) or len(clip) == 0:
        return
    j = min(len(canvas), i + len(clip))
    canvas[i:j] += clip[:j - i]


# ----------------------------------------------------------------- sounds
def whoosh(a, rng):
    sr, dur = a.sr, a.dur or 1.0
    t = t_axis(dur, sr)
    n = len(t)
    lo, hi = (a.freq or 300), (a.freq or 300) * 12
    centers = np.geomspace(lo, hi, n)
    if a.reverse:
        centers = centers[::-1]
    x = tv_bandpass(white(n, rng), sr, centers, width_oct=1.2)
    peak = 0.6
    env = np.where(t < dur * peak, (t / (dur * peak)) ** 2, ((dur - t) / (dur * (1 - peak))) ** 1.5)
    return fade(norm(x * env), sr, 0.005, 0.03)


def impact(a, rng):
    sr, dur = a.sr, a.dur or 1.5
    t = t_axis(dur, sr)
    f = 45 + 90 * np.exp(-t / 0.05)
    body = np.sin(2 * np.pi * np.cumsum(f) / sr) * exp_env(t, 0.35 + 0.1 * a.intensity)
    crack = fft_filter(white(len(t), rng), sr, lo=200, hi=5000) * exp_env(t, 0.04)
    sub = np.sin(2 * np.pi * 30 * t) * exp_env(t, 0.6)
    x = attack(body * 0.9 + crack * 0.6 * (0.4 + a.intensity) + sub * 0.4, sr, 1)
    return norm(reverb(x, sr, a.reverb, rng))


def boom(a, rng):
    a.dur = a.dur or 4.0
    a.intensity = max(a.intensity, 0.8)
    x = impact(a, rng)
    t = t_axis(len(x) / a.sr, a.sr)
    tail = fft_filter(brown(len(t), rng), a.sr, hi=120) * exp_env(t, 1.2)
    return norm(x + norm(tail, 0.6))


def riser(a, rng):
    sr, dur = a.sr, a.dur or 4.0
    t = t_axis(dur, sr)
    n = len(t)
    centers = np.geomspace(200, 9000, n)
    nz = tv_bandpass(white(n, rng), sr, centers, width_oct=1.5)
    f = 110 * 2 ** (3 * t / dur)
    tone = np.sin(2 * np.pi * np.cumsum(f) / sr) * 0.35
    env = (t / dur) ** 2.2
    x = (nz + tone) * env
    return fade(norm(x), sr, 0.02, 0.005)


def drone(a, rng):
    sr, dur = a.sr, a.dur or 8.0
    t = t_axis(dur, sr)
    base = a.freq or 55
    x = np.zeros(len(t))
    for k, det in enumerate([1.0, 1.004, 0.996, 1.5, 2.01]):
        ph = rng.random() * 2 * np.pi
        saw = 2 * ((t * base * det + ph / (2 * np.pi)) % 1) - 1
        x += saw * (0.5 if k < 3 else 0.2)
    x = fft_filter(x, sr, hi=300 + 900 * smooth_random(1, sr, 1, rng)[0])
    lfo = 0.7 + 0.3 * np.sin(2 * np.pi * 0.13 * t + rng.random() * 6)
    return fade(norm(x * lfo, 0.7), sr, 1.0, 1.5)


def rumble(a, rng):
    sr, dur = a.sr, a.dur or 6.0
    t = t_axis(dur, sr)
    x = fft_filter(brown(len(t), rng), sr, lo=20, hi=90 + 100 * a.intensity)
    mod = 0.6 + 0.4 * smooth_random(len(t), sr, 3, rng)
    return fade(norm(x * mod), sr, 0.5, 0.8)


def wind(a, rng):
    sr, dur = a.sr, a.dur or 10.0
    t = t_axis(dur, sr)
    n = len(t)
    gust = smooth_random(n, sr, 0.25 + 0.4 * a.intensity, rng)
    centers = 250 + 900 * gust * (0.5 + a.intensity)
    x = tv_bandpass(pink(n, rng), sr, centers, width_oct=1.3)
    x *= 0.25 + 0.75 * gust ** 1.5
    return fade(norm(x, 0.6), sr, 1.0, 1.0)


def rain(a, rng):
    sr, dur = a.sr, a.dur or 10.0
    t = t_axis(dur, sr)
    n = len(t)
    bed = fft_filter(white(n, rng), sr, lo=1500, hi=9000) * (0.25 + 0.3 * a.intensity)
    drops = np.zeros(n)
    rate = 40 + 260 * a.intensity
    for s in rng.random(int(rate * dur)) * dur:
        c = np.sin(2 * np.pi * rng.uniform(2500, 7000) * t_axis(0.01, sr)) * np.exp(-t_axis(0.01, sr) / 0.002)
        place(drops, c * rng.uniform(0.1, 0.6), s, sr)
    x = norm(bed + drops * 0.5, 0.6)
    return fade(x, sr, 0.8, 0.8)


def fire(a, rng):
    sr, dur = a.sr, a.dur or 8.0
    t = t_axis(dur, sr)
    n = len(t)
    bed = fft_filter(brown(n, rng), sr, lo=40, hi=500) * (0.5 + 0.5 * smooth_random(n, sr, 4, rng))
    crack = np.zeros(n)
    for s in rng.random(int((10 + 30 * a.intensity) * dur)) * dur:
        d = rng.uniform(0.004, 0.03)
        m = int(d * sr) + 8
        c = fft_filter(white(m, rng), sr, lo=1200, hi=8000) * np.exp(-np.arange(m) / sr / (d / 3))
        place(crack, c * rng.uniform(0.2, 1.0), s, sr)
    x = norm(norm(bed, 0.5) + norm(crack, 0.7), 0.7)
    return fade(x, sr, 0.5, 0.8)


def heartbeat(a, rng):
    sr, dur = a.sr, a.dur or 8.0
    bpm = a.freq or 70
    period = 60.0 / bpm
    out = np.zeros(int(dur * sr))
    for k in range(int(dur / period) + 1):
        for off, amp in [(0.0, 1.0), (0.28 * period, 0.7)]:
            m = int(0.25 * sr)
            tt = np.arange(m) / sr
            f = 48 + 30 * np.exp(-tt / 0.03)
            th = np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-tt / 0.07) * amp
            place(out, attack(th, sr, 2), k * period + off, sr)
    return norm(fade(out, sr, 0.01, 0.1), 0.85)


def bell(a, rng):
    sr, dur = a.sr, a.dur or 6.0
    t = t_axis(dur, sr)
    f0 = a.freq or 420
    partials = [(1.0, 1.0, 3.5), (2.0, 0.6, 2.6), (2.76, 0.5, 2.0), (4.07, 0.35, 1.4),
                (5.4, 0.25, 1.0), (6.8, 0.15, 0.8), (8.93, 0.1, 0.5)]
    x = np.zeros(len(t))
    for r, amp, dec in partials:
        x += amp * np.sin(2 * np.pi * f0 * r * t + rng.random() * 6) * np.exp(-t / (dec * dur / 6))
    strike = fft_filter(white(len(t), rng), sr, lo=800, hi=6000) * exp_env(t, 0.01) * 0.5
    x = attack(x + strike, sr, 1)
    return norm(reverb(x, sr, a.reverb or 0.25, rng))


def drip(a, rng):
    sr, dur = a.sr, a.dur or 1.5
    t = t_axis(dur, sr)
    f = (a.freq or 900) * (1 + 1.5 * (1 - np.exp(-t / 0.02)))
    x = np.sin(2 * np.pi * np.cumsum(f) / sr) * exp_env(t, 0.05)
    return norm(reverb(attack(x, sr, 1), sr, a.reverb or 0.5, rng))


def click(a, rng):
    sr, dur = a.sr, a.dur or 0.15
    t = t_axis(dur, sr)
    x = fft_filter(white(len(t), rng), sr, lo=a.freq or 2500) * exp_env(t, 0.004)
    return norm(attack(x, sr, 0.3))


def pop(a, rng):
    sr, dur = a.sr, a.dur or 0.25
    t = t_axis(dur, sr)
    f = (a.freq or 600) * np.exp(-t / 0.03) + 150
    x = np.sin(2 * np.pi * np.cumsum(f) / sr) * exp_env(t, 0.05)
    return norm(attack(x, sr, 0.5))


def sparkle(a, rng):
    sr, dur = a.sr, a.dur or 2.5
    out = np.zeros(int(dur * sr))
    scale = np.array([1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3, 10 / 3]) * (a.freq or 1318)
    for s in rng.random(int((12 + 30 * a.intensity) * dur)) * dur:
        f = rng.choice(scale)
        m = int(0.6 * sr)
        tt = np.arange(m) / sr
        c = np.sin(2 * np.pi * f * tt) * np.exp(-tt / rng.uniform(0.08, 0.25))
        place(out, attack(c, sr, 1) * rng.uniform(0.1, 0.5), s * (1 - 0.15), sr)
    return norm(reverb(fade(out, sr, 0.02, 0.3), sr, a.reverb or 0.35, rng), 0.7)


def glitch(a, rng):
    sr, dur = a.sr, a.dur or 1.0
    out = np.zeros(int(dur * sr))
    pos = 0.0
    while pos < dur:
        d = rng.uniform(0.01, 0.08)
        m = int(d * sr)
        kind = rng.integers(0, 3)
        tt = np.arange(m) / sr
        if kind == 0:
            c = np.sign(np.sin(2 * np.pi * rng.uniform(200, 4000) * tt))
        elif kind == 1:
            c = white(m, rng)
        else:
            c = np.sin(2 * np.pi * rng.uniform(800, 8000) * tt)
        c = np.round(c * 4) / 4
        place(out, c * rng.uniform(0.2, 0.8), pos, sr)
        pos += d + rng.uniform(0.0, 0.1)
    return norm(out, 0.7)


FOOT = {  # surface: (lowpass Hz, grit Hz, thump Hz, grit amount, decay s)
    "concrete": (3500, 3000, 90, 0.25, 0.05),
    "wood": (2200, 1800, 120, 0.15, 0.07),
    "gravel": (6000, 2500, 80, 0.9, 0.12),
    "grass": (1600, 1200, 70, 0.3, 0.09),
    "stone": (4000, 3500, 100, 0.2, 0.06),
    "metal": (7000, 4000, 140, 0.35, 0.10),
    "water": (2500, 1500, 60, 0.5, 0.15),
}


def footsteps(a, rng):
    sr = a.sr
    steps = a.steps
    bpm = a.freq or 100
    period = 60.0 / bpm
    lp, gr, th, grit, dec = FOOT.get(a.surface, FOOT["concrete"])
    out = np.zeros(int((steps * period + 1.0) * sr))
    for k in range(steps):
        m = int(0.4 * sr)
        tt = np.arange(m) / sr
        thump = np.sin(2 * np.pi * (th * (1 + 0.3 * rng.random())) * tt) * np.exp(-tt / 0.04)
        sc = fft_filter(white(m, rng), sr, lo=gr * 0.3, hi=lp) * np.exp(-tt / dec) * grit
        c = attack(thump * 0.9 + sc, sr, 1) * (0.7 + 0.3 * rng.random()) * (0.85 if k % 2 else 1.0)
        place(out, c, k * period + rng.normal(0, 0.012), sr)
    return norm(reverb(out, sr, a.reverb, rng), 0.7)


def boing(a, rng):
    sr, dur = a.sr, a.dur or 0.9
    t = t_axis(dur, sr)
    f = (a.freq or 300) * (1 + 1.2 * np.exp(-t / 0.35)) * (1 + 0.08 * np.sin(2 * np.pi * 14 * t))
    x = np.sin(2 * np.pi * np.cumsum(f) / sr) * exp_env(t, 0.3)
    x += 0.3 * np.sin(2 * np.pi * np.cumsum(f * 2) / sr) * exp_env(t, 0.2)
    return norm(attack(x, sr, 2))


def zap(a, rng):
    sr, dur = a.sr, a.dur or 0.6
    t = t_axis(dur, sr)
    f = (a.freq or 2400) * np.exp(-t / 0.12) + 120
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / sr)) * 0.4 + np.sin(2 * np.pi * np.cumsum(f) / sr)
    x *= exp_env(t, 0.25)
    return norm(reverb(attack(x, sr, 1), sr, a.reverb, rng))


def room(a, rng):
    sr, dur = a.sr, a.dur or 10.0
    t = t_axis(dur, sr)
    x = fft_filter(pink(len(t), rng), sr, lo=60, hi=4000) * 0.5
    x += fft_filter(brown(len(t), rng), sr, hi=120) * 0.8
    return fade(norm(x, 0.35), sr, 1.0, 1.0)


SOUNDS = {
    "whoosh": whoosh, "impact": impact, "boom": boom, "riser": riser, "drone": drone,
    "rumble": rumble, "wind": wind, "rain": rain, "fire": fire, "heartbeat": heartbeat,
    "bell": bell, "drip": drip, "click": click, "pop": pop, "sparkle": sparkle,
    "glitch": glitch, "footsteps": footsteps, "boing": boing, "zap": zap, "room": room,
}


# ----------------------------------------------------------------- API
def synth(kind, **kw):
    """Return a stereo float array (n, 2) in -1..1. Used by mix_cue_sheet.py."""
    a = argparse.Namespace(dur=None, freq=None, intensity=0.5, reverb=0.0, seed=1,
                           sr=SR, surface="concrete", steps=6, reverse=False)
    for k, v in kw.items():
        setattr(a, k, v)
    if kind not in SOUNDS:
        raise ValueError(f"unknown sound '{kind}'. Options: {', '.join(SOUNDS)}")
    rng = rng_for(a.seed)
    mono = SOUNDS[kind](a, rng)
    mono = np.asarray(mono, dtype=np.float64)
    return np.stack([mono, mono], axis=1)


def write_wav(path, data, sr):
    data = np.clip(data, -1, 1)
    pcm = (data * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(pcm.shape[1])
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("kind", nargs="?")
    p.add_argument("--list", action="store_true")
    p.add_argument("--dur", type=float, default=None)
    p.add_argument("--freq", type=float, default=None)
    p.add_argument("--intensity", type=float, default=0.5)
    p.add_argument("--reverb", type=float, default=0.0)
    p.add_argument("--seed", type=int, default=1)
    p.add_argument("--sr", type=int, default=SR)
    p.add_argument("--surface", default="concrete", help="footsteps: " + ", ".join(FOOT))
    p.add_argument("--steps", type=int, default=6)
    p.add_argument("--reverse", action="store_true", help="whoosh: sweep high to low")
    p.add_argument("--out", default="sfx.wav")
    a = p.parse_args()
    if a.list or not a.kind:
        print("Sounds:", ", ".join(SOUNDS))
        sys.exit(0)
    data = synth(a.kind, dur=a.dur, freq=a.freq, intensity=a.intensity, reverb=a.reverb,
                 seed=a.seed, sr=a.sr, surface=a.surface, steps=a.steps, reverse=a.reverse)
    write_wav(a.out, data, a.sr)
    print(f"wrote {a.out}  ({len(data) / a.sr:.2f}s, {a.sr} Hz)")


if __name__ == "__main__":
    main()
