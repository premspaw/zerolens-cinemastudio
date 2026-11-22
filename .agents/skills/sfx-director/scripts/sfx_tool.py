#!/usr/bin/env python3
"""
sfx_tool.py - lint and mix a cue sheet (talking-head reels AND story animations).

  python sfx_tool.py lint cuesheet.json --events events.json [--words words.json]
  python sfx_tool.py mix  cuesheet.json --clips ./clips --out sfx.wav [--voice voice.wav] [--words words.json] [--preview mix.wav]

Requires: python3, numpy, ffmpeg on PATH. All times are seconds on the FINAL timeline.
--voice / --words are optional (animations without a voiceover).

Cue layers
  bed     continuous environment sound for a scene (startSec/endSec, looped + crossfaded, RMS level)
  action  spot sound for something visibly happening (foley, object, movement)
  accent  punctuation: transitions, hits, risers, reveals, stingers, openers, endings
Cues without a "layer" are treated as "accent" (talking-head default).

words.json   [{"w":"hello","s":0.12,"e":0.40}, ...]
events.json  [{"id":"s1","type":"scene","tIn":0,"tOut":9.5,"env":"forest-day"},
              {"id":"a1","type":"action","tIn":2.0,"tPeak":2.2,"tOut":3.0,"label":"hero steps"},
              {"id":"cut3","type":"cut","t":8.40}, ...]
"""
import argparse, json, os, subprocess, sys, wave
import numpy as np

SR = 48000

# categories that may legitimately overlap speech (very short / very quiet by rule)
OVERLAP_OK = {"tick", "micro_tick", "text_pop", "list_tick", "ui_tap", "sparkle", "air_breath"}
LONG_TAIL_BANNED_OVER_SPEECH = {"riser", "opener_riser", "impact", "drop", "braam", "ending_button"}
RISER_ONLY = {"riser", "opener_riser"}
FREE_CUES = ("opener_hit", "opener_riser", "ending_button", "ending_tail")

# layer -> (sheet key, default depth dB, attack ms, release ms)
LAYER_DUCK = {
    "bed": ("duckBedDb", 6.0, 60, 450),
    "action": ("duckActionDb", 10.0, 12, 200),
    "accent": ("duckDb", 14.0, 8, 180),
}


# ----------------------------------------------------------------- helpers
def load_json(p):
    with open(p, "r", encoding="utf-8") as f:
        return json.load(f)


def decode(path, hpf_hz=None):
    """Decode any audio file to mono float32 @48k via ffmpeg."""
    cmd = ["ffmpeg", "-v", "error", "-i", path]
    if hpf_hz:
        cmd += ["-af", f"highpass=f={int(hpf_hz)}"]
    cmd += ["-f", "f32le", "-ac", "1", "-ar", str(SR), "-"]
    out = subprocess.run(cmd, capture_output=True)
    if out.returncode != 0:
        raise RuntimeError(f"ffmpeg decode failed for {path}: {out.stderr.decode()[:300]}")
    return np.frombuffer(out.stdout, dtype=np.float32).copy()


def smooth_env(x, win_ms=10):
    w = max(1, int(SR * win_ms / 1000))
    a = np.abs(x)
    k = np.ones(w, dtype=np.float32) / w
    return np.convolve(a, k, mode="same")


def db(x):
    return 20 * np.log10(np.maximum(x, 1e-9))


def layer_of(c):
    return c.get("layer", "accent")


def event_time(ev, anchor):
    if ev.get("type") == "cut":
        return ev["t"]
    if anchor == "peak" and "tPeak" in ev:
        return ev["tPeak"]
    return ev.get("tIn", ev.get("t"))


def speech_overlap(words, a, b, pad=0.0):
    """seconds of [a,b] covered by speech (word intervals, padded)."""
    tot = 0.0
    for w in words:
        s, e = w["s"] - pad, w["e"] + pad
        tot += max(0.0, min(b, e) - max(a, s))
    return tot


def spot_window(c):
    """Approximate audible window of a spot cue (lint only; mix measures the real one)."""
    dur = min(float(c.get("durationSec", 0.6)), float(c.get("maxLenSec", 99)))
    pre = dur * 0.7 if c.get("anchor", "onset") == "peak" else 0.0
    return c["tSec"] - pre, c["tSec"] - pre + dur


# ----------------------------------------------------------------- lint
def lint(sheet, words, events, fps=30):
    errs, warns = [], []
    mode = sheet.get("mode", "talking-head")
    anim = mode == "animation"
    frame = 1.0 / sheet.get("fps", fps)
    ev_by_id = {e["id"]: e for e in events}
    all_cues = sheet["cues"]
    beds = [c for c in all_cues if layer_of(c) == "bed"]
    spots = sorted([c for c in all_cues if layer_of(c) != "bed"], key=lambda c: c["tSec"])
    first_word = words[0]["s"] if words else 0.0
    dur_total = sheet.get("durationSec") or (words[-1]["e"] if words else 0)

    if anim:
        for c in all_cues:
            if "layer" not in c:
                errs.append(f"{c.get('id','?')}: animation mode needs a 'layer' (bed | action | accent)")
        if dur_total and dur_total > 30.5:
            warns.append(f"duration {dur_total:.1f}s is over the 30 s animation limit")

    tierS = sum(1 for c in spots if c.get("tier") == "S")
    if tierS > 3:
        warns.append(f"{tierS} tier-S (signature) cues; max recommended is 3")

    prev_file = None
    for c in spots:
        cid = c.get("id", "?")
        cat = c.get("category", "")
        anchor = c.get("anchor", "onset")
        if not c.get("reason"):
            errs.append(f"{cid}: missing 'reason' (every cue must say why it exists)")
        eid = c.get("eventId")
        if not eid:
            if cat not in FREE_CUES:
                errs.append(f"{cid}: no eventId - cue is not tied to an animation/cut/emphasis word")
        elif eid not in ev_by_id:
            errs.append(f"{cid}: eventId '{eid}' not found in events.json")
        else:
            exp = event_time(ev_by_id[eid], anchor) + c.get("offsetSec", 0.0)
            if abs(c["tSec"] - exp) > 1.5 * frame:
                errs.append(f"{cid}: tSec {c['tSec']:.3f} is {abs(c['tSec']-exp)*1000:.0f} ms away from event '{eid}' ({exp:.3f}); must be within 1.5 frames")
        a, b = spot_window(c)
        dur = max(b - a, 1e-6)
        ov = speech_overlap(words, a, b) if words else 0.0
        if ov > 0:
            frac = ov / dur
            banned = RISER_ONLY if anim else LONG_TAIL_BANNED_OVER_SPEECH
            if cat in banned and frac > 0.15:
                errs.append(f"{cid}: '{cat}' overlaps speech by {ov*1000:.0f} ms ({frac:.0%}); move it into a gap/cut or shorten it")
            elif anim:
                if c.get("gainDb", -18) > -14:
                    warns.append(f"{cid}: sits on the voiceover but gainDb {c.get('gainDb')} is hotter than -14 dB")
            elif cat not in OVERLAP_OK and frac > 0.35:
                warns.append(f"{cid}: '{cat}' overlaps speech {frac:.0%} of its length; check ducking/gain")
            if not anim and cat in OVERLAP_OK and c.get("gainDb", -18) > -14:
                warns.append(f"{cid}: overlaps speech but gainDb {c.get('gainDb')} is hotter than -14 dB")
        if cat == "opener_riser" and b > first_word + 0.08 and words:
            errs.append(f"{cid}: opener riser runs past first word onset ({first_word:.2f}s); it must resolve before the speaker starts")
        f = c.get("file") or c.get("prompt")
        if f == prev_file:
            warns.append(f"{cid}: same sound as the previous cue; use a variant")
        prev_file = f

    # density
    ts = [c["tSec"] for c in spots]
    win_max = 6 if anim else 4
    for i, t in enumerate(ts):
        n = sum(1 for u in ts[i:] if u - t <= 5.0)
        if n > win_max:
            warns.append(f"dense: {n} spot cues within 5 s starting {t:.2f}s; thin them out or group into one gesture")
            break
    if dur_total:
        rate = len(spots) / dur_total
        lim = 0.6 if anim else 0.45
        if rate > lim:
            warns.append(f"spot-cue density {rate:.2f}/s is high (target <= {0.5 if anim else 0.35})")
        spans = sorted(spot_window(c) for c in spots)
        covered, cs, ce = 0.0, None, None
        for a, b in spans:
            if ce is None or a > ce:
                if ce is not None: covered += ce - cs
                cs, ce = a, b
            else:
                ce = max(ce, b)
        if ce is not None: covered += ce - cs
        cap = 0.7 if anim else 0.6
        if covered / dur_total > cap:
            warns.append(f"spot SFX covers {covered/dur_total:.0%} of the video; leave more bare")

    # ---- animation / layer rules
    if beds or anim:
        for c in beds:
            cid = c.get("id", "?")
            if "startSec" not in c or "endSec" not in c:
                errs.append(f"{cid}: bed needs startSec and endSec")
                continue
            if c["endSec"] <= c["startSec"]:
                errs.append(f"{cid}: bed endSec must be after startSec")
            g = c.get("gainDb", -28)
            if g > -22 or g < -42:
                warns.append(f"{cid}: bed gainDb {g} is outside the usual -42..-22 range (RMS level)")
            if not c.get("reason"):
                errs.append(f"{cid}: missing 'reason'")
        # at most 2 beds at once (only during a crossfade)
        grid = np.arange(0, max(dur_total, 1), 0.02)
        nb = np.zeros(len(grid), dtype=int)
        for c in beds:
            if "startSec" in c and "endSec" in c:
                nb += ((grid >= c["startSec"]) & (grid < c["endSec"])).astype(int)
        if (nb > 2).any():
            errs.append(f"more than 2 beds play at {grid[np.argmax(nb>2)]:.2f}s; keep one bed per scene with a short crossfade")
        elif (nb == 2).sum() * 0.02 > 2.0:
            warns.append("two beds overlap for more than 2 s in total; use short crossfades (0.3-0.8 s)")
        # layer budget: at most 3 sounds at once (1 bed + 2 spots)
        ns = np.zeros(len(grid), dtype=int)
        for c in spots:
            a, b = spot_window(c)
            ns += ((grid >= a) & (grid < b)).astype(int)
        total = ns + (nb > 0).astype(int)
        if (total > 3).any():
            t0 = grid[np.argmax(total > 3)]
            errs.append(f"more than 3 layers sounding at once near {t0:.2f}s (max: 1 bed + 2 spot sounds)")
        # per-scene coverage and budget
        for e in events:
            if e.get("type") != "scene":
                continue
            a0, a1 = e["tIn"], e["tOut"]
            L = max(a1 - a0, 1e-6)
            cov = np.zeros(len(grid), dtype=bool)
            for c in beds:
                if "startSec" in c and "endSec" in c:
                    cov |= (grid >= c["startSec"]) & (grid < c["endSec"])
            inside = (grid >= a0) & (grid < a1)
            frac = (cov & inside).sum() / max(inside.sum(), 1)
            if frac < 0.9:
                errs.append(f"scene '{e['id']}' ({e.get('env','?')}): bed covers only {frac:.0%}; every scene needs an environment bed")
            in_scene = [c for c in spots if a0 - 0.05 <= c["tSec"] < a1 + 0.05]
            n_act = sum(1 for c in in_scene if layer_of(c) == "action")
            n_acc = sum(1 for c in in_scene if layer_of(c) == "accent")
            if L >= 3 and n_act == 0:
                warns.append(f"scene '{e['id']}': no action sounds; visible movement will feel silent")
            if n_act > 6:
                warns.append(f"scene '{e['id']}': {n_act} action sounds; keep to 2-4 meaningful ones")
            if n_acc > 2:
                warns.append(f"scene '{e['id']}': {n_acc} accents; max 1-2 per scene")
    return errs, warns


# ----------------------------------------------------------------- mix
def trim_and_anchor(x, anchor):
    """Return (clip, anchor_sample) with leading silence removed. Anchor = first transient (onset) or loudest point (peak)."""
    env = smooth_env(x, 4)
    pk = float(env.max())
    if pk < 1e-5:
        return None, 0
    thr = pk * 0.12  # about -18 dB under peak
    on = int(np.argmax(env >= thr))
    tail_thr = pk * 0.0032  # -50 dB under peak
    idx = np.where(env >= tail_thr)[0]
    end = int(idx[-1]) + 1 if len(idx) else len(x)
    start = max(0, on - int(0.004 * SR))  # 4 ms pre-pad keeps the attack
    clip = x[start:end].copy()
    env2 = smooth_env(clip, 20)
    a = int(np.argmax(env2)) if anchor == "peak" else on - start
    return clip, a


def loop_to_length(x, need, xf_sec=1.0):
    """Seamless loop: equal-power crossfade between copies."""
    if len(x) >= need:
        return x[:need].copy()
    xf = int(min(xf_sec * SR, len(x) // 3))
    if xf < 16:
        return np.tile(x, need // len(x) + 1)[:need]
    t = np.linspace(0, np.pi / 2, xf, dtype=np.float32)
    fin, fout = np.sin(t), np.cos(t)
    out = x.copy()
    while len(out) < need:
        out[-xf:] = out[-xf:] * fout + x[:xf] * fin
        out = np.concatenate([out, x[xf:]])
    return out[:need]


def voice_activity(voice, hop_ms=10):
    hop = int(SR * hop_ms / 1000)
    n = len(voice) // hop
    if n == 0:
        return np.zeros(1), hop
    rms = np.sqrt(np.mean(voice[: n * hop].reshape(n, hop) ** 2, axis=1))
    if rms.max() <= 1e-6:
        return np.zeros(n, dtype=np.float32), hop
    ref = np.percentile(rms, 95)
    act = (db(rms) > db(ref) - 28).astype(np.float32)
    return act, hop


def duck_envelope(act, hop, n_samples, depth_db, attack_ms=8, release_ms=180):
    """Linear gain curve: voice activity -> fast attack / slow release smoothing -> -depth_db while speaking."""
    if not act.any():
        return np.ones(n_samples, dtype=np.float32)
    step = int(SR * 0.002)
    per = np.repeat(act, hop)
    if len(per) < n_samples:
        per = np.pad(per, (0, n_samples - len(per)))
    tgt = per[:n_samples:step]
    a = 1 - np.exp(-step / (SR * attack_ms / 1000))
    r = 1 - np.exp(-step / (SR * release_ms / 1000))
    out = np.zeros(len(tgt), dtype=np.float32)
    cur = 0.0
    for i, t in enumerate(tgt):
        cur += (t - cur) * (a if t > cur else r)
        out[i] = cur
    g = np.repeat(out, step)[:n_samples]
    if len(g) < n_samples:
        g = np.pad(g, (0, n_samples - len(g)), mode="edge")
    return 10 ** (-depth_db * g / 20.0)


def fades(clip, anchor, fin_ms=3, fout_ms=None):
    """3 ms fade-in; fade-out only on the part AFTER the anchor so a riser keeps its climax / a tick keeps its attack."""
    n = len(clip)
    fi = min(n, int(SR * fin_ms / 1000))
    if fi > 1:
        clip[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)
    tail = max(0, n - anchor)
    want = int(SR * fout_ms / 1000) if fout_ms else int(min(SR * 0.25, tail * 0.5))
    fo = min(tail, max(int(SR * 0.005), want))
    fo = min(fo, n)
    if fo > 1:
        clip[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)
    return clip


def write_wav(path, x, sr=SR):
    x = np.clip(x, -1, 1)
    pcm = (x * 32767).astype("<i2")
    st = np.repeat(pcm[:, None], 2, axis=1)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(st.tobytes())


def place(bus, clip, start):
    if start < 0:
        clip = clip[-start:]
        start = 0
    end = min(len(bus), start + len(clip))
    if end > start:
        bus[start:end] += clip[: end - start]
    return start, end


def mix(sheet, voice_path, clips_dir, out_path, preview=None, words=None):
    voice = decode(voice_path) if voice_path else np.zeros(0, dtype=np.float32)
    total = int(max(sheet.get("durationSec", 0) * SR, len(voice)))
    if total <= 0:
        raise SystemExit("durationSec missing and no voice track to measure")
    pad = SR * 4
    buses = {k: np.zeros(total + pad, dtype=np.float32) for k in LAYER_DUCK}
    words = words or []
    voice_full = np.pad(voice, (0, max(0, total + pad - len(voice))))[: total + pad]
    act, hop = voice_activity(voice_full)
    report, counts = [], {k: 0 for k in LAYER_DUCK}

    def resolve(c):
        p = c["file"] if os.path.isabs(c["file"]) else os.path.join(clips_dir, c["file"])
        return p if os.path.exists(p) else None

    for c in sheet["cues"]:
        cid, layer = c["id"], layer_of(c)
        if layer not in LAYER_DUCK:
            report.append({"id": cid, "status": "skipped", "why": f"unknown layer {layer}"}); continue
        path = resolve(c)
        if not path:
            report.append({"id": cid, "status": "skipped", "why": "clip missing"}); continue
        raw = decode(path, c.get("hpfHz"))
        if len(raw) == 0 or float(np.abs(raw).max()) < 1e-5:
            report.append({"id": cid, "status": "skipped", "why": "clip silent"}); continue

        if layer == "bed":
            s0, s1 = float(c["startSec"]), float(c["endSec"])
            start = int(round(max(0.0, s0) * SR))
            need = int(round(s1 * SR)) - start
            if need <= 0:
                report.append({"id": cid, "status": "skipped", "why": "empty bed range"}); continue
            clip = loop_to_length(raw, need, c.get("loopXfadeSec", 1.0))
            fi = min(len(clip), int(SR * c.get("fadeInSec", 0.5)))
            fo = min(len(clip), int(SR * c.get("fadeOutSec", 0.8)))
            if fi > 1: clip[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)
            if fo > 1: clip[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)
            rms = float(np.sqrt(np.mean(clip ** 2))) + 1e-9
            clip = clip / rms * 10 ** (c.get("gainDb", -28) / 20.0)      # bed level = RMS
            pk = float(np.abs(clip).max())
            if pk > 0.5: clip *= 0.5 / pk
            a, b = place(buses["bed"], clip, start)
            counts["bed"] += 1
            report.append({"id": cid, "status": "placed", "layer": "bed", "startSec": round(a / SR, 3), "endSec": round(b / SR, 3)})
            continue

        clip, a = trim_and_anchor(raw, c.get("anchor", "onset"))
        if clip is None:
            report.append({"id": cid, "status": "skipped", "why": "clip silent"}); continue
        if c.get("maxLenSec"):
            clip = clip[: int(c["maxLenSec"] * SR)]
        clip = fades(clip, a, fout_ms=(c.get("fadeOutSec") or 0) * 1000 or None)
        pk = float(np.abs(clip).max())
        clip = clip / max(pk, 1e-9) * 10 ** (c.get("gainDb", -16) / 20.0)     # spot level = peak
        start = int(round((c["tSec"] + c.get("leadSec", 0.0)) * SR)) - a
        if start < 0:
            clip = clip[-start:]
            a = a + start
            start = 0
        s, e = place(buses[layer], clip, start)
        counts[layer] += 1
        ov = speech_overlap(words, s / SR, e / SR) if words else None
        report.append({"id": cid, "status": "placed", "layer": layer, "category": c.get("category"),
                       "hitAtSec": round((s + a) / SR, 4), "clipStartSec": round(s / SR, 4), "clipEndSec": round(e / SR, 4),
                       "speechOverlapMs": None if ov is None else round(ov * 1000)})

    n_total = total + pad
    bus = np.zeros(n_total, dtype=np.float32)
    ducked = {}
    for layer, (key, default_db, att, rel) in LAYER_DUCK.items():
        depth = float(sheet.get(key, default_db))
        ducked[layer] = buses[layer] * duck_envelope(act, hop, n_total, depth, att, rel)
        bus += ducked[layer]
    peak = float(np.abs(bus).max())
    if peak > 0.89:
        bus *= 0.89 / peak
    bus = bus[:total]
    write_wav(out_path, bus)
    if preview and len(voice):
        v = np.pad(voice, (0, max(0, total - len(voice))))[:total]
        write_wav(preview, np.clip(v * 0.8 + bus, -1, 1))

    summary = {"layers": counts, "maxSpotOverVoiceDb": None, "bedOverVoiceDb": None, "verdict": "no voiceover"}
    # level checks in 50 ms windows (10 ms frames are too twitchy for low-frequency beds)
    w50 = 5
    n = min(len(voice), len(bus)) // (hop * w50)
    if n and len(voice) and float(np.abs(voice).max()) > 1e-6:
        span = n * hop * w50
        def win_rms(x): return np.sqrt(np.mean(x[:span].reshape(n, -1) ** 2, axis=1))
        v = win_rms(voice)
        spot = win_rms(ducked["action"] + ducked["accent"])
        bedw = win_rms(ducked["bed"])
        strong = db(v) > db(np.percentile(v, 95)) - 12          # clear speech windows only
        verdict = []
        m = strong & (spot > 1e-5)
        if m.any():
            worst = float(np.max(db(spot[m]) - db(v[m])))
            summary["maxSpotOverVoiceDb"] = round(worst, 1)
            if worst > -10: verdict.append("spot sounds within 10 dB of the voice during speech")
        m = strong & (bedw > 1e-5)
        if m.any():
            med = float(np.median(db(bedw[m]) - db(v[m])))
            summary["bedOverVoiceDb"] = round(med, 1)
            if med > -10: verdict.append("bed too loud under the voice (median within 10 dB)")
            if med < -30: verdict.append("bed inaudible under the voice (median more than 30 dB below)")
        summary["verdict"] = "ok" if not verdict else "WARNING: " + "; ".join(verdict)
    result = {"cues": report, "summary": summary}
    with open(os.path.splitext(out_path)[0] + ".report.json", "w") as f:
        json.dump(result, f, indent=2)
    return result


# ----------------------------------------------------------------- cli
def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    l = sub.add_parser("lint")
    l.add_argument("cuesheet"); l.add_argument("--events", required=True); l.add_argument("--words")
    m = sub.add_parser("mix")
    m.add_argument("cuesheet"); m.add_argument("--voice"); m.add_argument("--clips", default=".")
    m.add_argument("--out", default="sfx.wav"); m.add_argument("--preview"); m.add_argument("--words")
    a = ap.parse_args()
    sheet = load_json(a.cuesheet)
    words = load_json(a.words) if a.words else []
    if a.cmd == "lint":
        errs, warns = lint(sheet, words, load_json(a.events))
        for e in errs: print("ERROR  ", e)
        for w in warns: print("WARN   ", w)
        print(f"{len(errs)} errors, {len(warns)} warnings")
        sys.exit(1 if errs else 0)
    rep = mix(sheet, a.voice, a.clips, a.out, a.preview, words)
    for r in rep["cues"]: print(r)
    print("SUMMARY", rep["summary"])


if __name__ == "__main__":
    main()
