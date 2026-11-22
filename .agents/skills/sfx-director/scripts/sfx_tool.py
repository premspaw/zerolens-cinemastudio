#!/usr/bin/env python3
"""
sfx_tool.py - lint and mix a cue sheet for talking-head SFX (Pipeline B).

  python sfx_tool.py lint cuesheet.json --words words.json --events events.json
  python sfx_tool.py mix  cuesheet.json --voice voice.wav --clips ./clips --out sfx.wav [--preview mix.wav]

Requires: python3, numpy, ffmpeg on PATH. All times are seconds on the FINAL edit timeline.

words.json   [{"w":"hello","s":0.12,"e":0.40}, ...]
events.json  [{"id":"m1","type":"textPop","tIn":1.20,"tPeak":1.35,"tOut":2.6},
              {"id":"cut3","type":"cut","t":8.40}, ...]
cuesheet.json see references/pipeline-b-integration.md
"""
import argparse, json, os, subprocess, sys, wave
import numpy as np

SR = 48000

# categories that may legitimately overlap speech (very short / very quiet by rule)
OVERLAP_OK = {"tick", "micro_tick", "text_pop", "list_tick", "ui_tap", "sparkle", "air_breath"}
LONG_TAIL_BANNED_OVER_SPEECH = {"riser", "opener_riser", "impact", "drop", "braam", "ending_button"}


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


# ----------------------------------------------------------------- lint
def lint(sheet, words, events, fps=30):
    errs, warns = [], []
    frame = 1.0 / sheet.get("fps", fps)
    ev_by_id = {e["id"]: e for e in events}
    cues = sorted(sheet["cues"], key=lambda c: c["tSec"])
    first_word = words[0]["s"] if words else 0.0

    tierS = sum(1 for c in cues if c.get("tier") == "S")
    if tierS > 3:
        warns.append(f"{tierS} tier-S (signature) cues; max recommended is 3")

    prev_file, run = None, 0
    for c in cues:
        cid = c.get("id", "?")
        cat = c.get("category", "")
        anchor = c.get("anchor", "onset")
        if not c.get("reason"):
            errs.append(f"{cid}: missing 'reason' (every cue must say why it exists)")
        # anchor to a real event
        eid = c.get("eventId")
        free_ok = cat in ("opener_hit", "opener_riser", "ending_button", "ending_tail")
        if not eid:
            if not free_ok:
                errs.append(f"{cid}: no eventId - cue is not tied to an animation/cut/emphasis word")
        elif eid not in ev_by_id:
            errs.append(f"{cid}: eventId '{eid}' not found in events.json")
        else:
            exp = event_time(ev_by_id[eid], anchor) + c.get("offsetSec", 0.0)
            if abs(c["tSec"] - exp) > 1.5 * frame:
                errs.append(f"{cid}: tSec {c['tSec']:.3f} is {abs(c['tSec']-exp)*1000:.0f} ms away from event '{eid}' ({exp:.3f}); must be within 1.5 frames")
        # speech overlap estimate
        dur = float(c.get("durationSec", 0.6))
        pre = dur * 0.7 if anchor == "peak" else 0.0
        a, b = c["tSec"] - pre, c["tSec"] - pre + dur
        ov = speech_overlap(words, a, b)
        if ov > 0:
            frac = ov / max(dur, 1e-6)
            if cat in LONG_TAIL_BANNED_OVER_SPEECH and frac > 0.15:
                errs.append(f"{cid}: '{cat}' overlaps speech by {ov*1000:.0f} ms ({frac:.0%}); move it into a gap/cut or shorten it")
            elif cat not in OVERLAP_OK and frac > 0.35:
                warns.append(f"{cid}: '{cat}' overlaps speech {frac:.0%} of its length; check ducking/gain")
            if cat in OVERLAP_OK and c.get("gainDb", -18) > -14:
                warns.append(f"{cid}: overlaps speech but gainDb {c.get('gainDb')} is hotter than -14 dB")
        if cat.startswith("opener") and cat.endswith("riser") and b > first_word + 0.08:
            errs.append(f"{cid}: opener riser runs past first word onset ({first_word:.2f}s); it must resolve before the speaker starts")
        # variety
        f = c.get("file") or c.get("prompt")
        if f == prev_file:
            run += 1
            warns.append(f"{cid}: same sound as the previous cue; use a variant")
        else:
            prev_file, run = f, 0

    # density: >3 cues inside any 5 s window
    ts = [c["tSec"] for c in cues]
    for i, t in enumerate(ts):
        n = sum(1 for u in ts[i:] if u - t <= 5.0)
        if n > 4:
            warns.append(f"dense: {n} cues within 5 s starting {t:.2f}s; thin them out or group into one gesture")
            break
    dur = sheet.get("durationSec") or (words[-1]["e"] if words else 0)
    if dur:
        # share of the video that has some SFX playing (union of cue windows)
        spans = sorted((c["tSec"], c["tSec"] + min(float(c.get("durationSec", 0.6)), float(c.get("maxLenSec", 99)))) for c in cues)
        covered, cur_s, cur_e = 0.0, None, None
        for a, b in spans:
            if cur_e is None or a > cur_e:
                if cur_e is not None: covered += cur_e - cur_s
                cur_s, cur_e = a, b
            else:
                cur_e = max(cur_e, b)
        if cur_e is not None: covered += cur_e - cur_s
        if covered / dur > 0.6:
            warns.append(f"SFX covers {covered/dur:.0%} of the video; leave at least 40% bare")
        rate = len(cues) / dur
        if rate > 0.45:
            warns.append(f"overall density {rate:.2f} cues/s is high (target <= 0.35)")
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
    # trailing trim at -50 dB under peak
    tail_thr = pk * 0.0032
    idx = np.where(env >= tail_thr)[0]
    end = int(idx[-1]) + 1 if len(idx) else len(x)
    start = max(0, on - int(0.004 * SR))  # 4 ms pre-pad keeps the attack
    clip = x[start:end].copy()
    env2 = smooth_env(clip, 20)
    if anchor == "peak":
        a = int(np.argmax(env2))
    else:
        a = on - start
    return clip, a


def voice_activity(voice, hop_ms=10):
    hop = int(SR * hop_ms / 1000)
    n = len(voice) // hop
    if n == 0:
        return np.zeros(1), hop
    rms = np.sqrt(np.mean(voice[: n * hop].reshape(n, hop) ** 2, axis=1))
    ref = np.percentile(rms, 95) if rms.max() > 0 else 1.0
    act = (db(rms) > db(ref) - 28).astype(np.float32)
    return act, hop


def duck_envelope(act, hop, n_samples, depth_db, attack_ms=8, release_ms=180):
    """Linear gain curve: voice activity -> fast attack / slow release smoothing -> -depth_db while speaking."""
    step = int(SR * 0.002)                      # 2 ms control rate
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
    fo = min(tail, max(int(SR * 0.005), want))      # never less than 5 ms (no click)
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


def mix(sheet, voice_path, clips_dir, out_path, preview=None, duck_db=14.0):
    voice = decode(voice_path)
    total = int(max(sheet.get("durationSec", 0) * SR, len(voice)))
    bus = np.zeros(total + SR * 4, dtype=np.float32)
    words = []
    if sheet.get("wordsFile"):
        words = load_json(sheet["wordsFile"])
    act, hop = voice_activity(voice)
    report = []
    for c in sorted(sheet["cues"], key=lambda c: c["tSec"]):
        cid = c["id"]
        path = c["file"] if os.path.isabs(c["file"]) else os.path.join(clips_dir, c["file"])
        if not os.path.exists(path):
            report.append({"id": cid, "status": "skipped", "why": "clip missing"})
            continue
        raw = decode(path, c.get("hpfHz"))
        clip, a = trim_and_anchor(raw, c.get("anchor", "onset"))
        if clip is None:
            report.append({"id": cid, "status": "skipped", "why": "clip silent"})
            continue
        if c.get("maxLenSec"):
            clip = clip[: int(c["maxLenSec"] * SR)]
        clip = fades(clip, a, fout_ms=(c.get("fadeOutSec") or 0) * 1000 or None)
        # level: normalise the clip peak, then apply gainDb (relative to full scale)
        pk = float(np.abs(clip).max())
        clip = clip / max(pk, 1e-9) * 10 ** (c.get("gainDb", -16) / 20.0)
        start = int(round((c["tSec"] + c.get("leadSec", 0.0)) * SR)) - a
        # never start before 0: cut the head instead of shifting the hit
        if start < 0:
            clip = clip[-start:]
            a = a + start          # anchor index moves with the cut
            start = 0
        end = min(len(bus), start + len(clip))
        bus[start:end] += clip[: end - start]
        s0, s1 = start / SR, end / SR
        ov = speech_overlap(words, s0, s1) if words else None
        report.append({
            "id": cid, "status": "placed", "category": c.get("category"),
            "hitAtSec": round((start + a) / SR, 4), "clipStartSec": round(s0, 4), "clipEndSec": round(s1, 4),
            "speechOverlapMs": None if ov is None else round(ov * 1000),
        })
    sidechain = duck_envelope(act, hop, len(bus), sheet.get("duckDb", duck_db))
    bus *= sidechain
    peak = float(np.abs(bus).max())
    if peak > 0.89:  # keep >= 1 dB headroom
        bus *= 0.89 / peak
    bus = bus[:total]
    write_wav(out_path, bus)
    if preview:
        v = np.pad(voice, (0, max(0, total - len(voice))))[:total]
        write_wav(preview, np.clip(v * 0.8 + bus, -1, 1))
    # intelligibility check: during speech, how loud is the SFX bus compared with the voice?
    n = min(len(voice), len(bus)) // hop
    summary = {"maxSfxOverVoiceDb": None, "verdict": "no speech frames"}
    if n:
        v = np.sqrt(np.mean(voice[: n * hop].reshape(n, hop) ** 2, axis=1))
        b = np.sqrt(np.mean(bus[: n * hop].reshape(n, hop) ** 2, axis=1))
        ref = np.percentile(v, 95)
        m = (db(v) > db(ref) - 12) & (b > 1e-5)      # clear speech only; word edges ramp and would skew the ratio
        if m.any():
            worst = float(np.max(db(b[m]) - db(v[m])))
            summary = {"maxSfxOverVoiceDb": round(worst, 1),
                       "verdict": "ok" if worst <= -10 else "WARNING: SFX within 10 dB of the voice during speech"}
        else:
            summary = {"maxSfxOverVoiceDb": None, "verdict": "ok (no SFX energy during speech)"}
    result = {"cues": report, "summary": summary}
    rep_path = os.path.splitext(out_path)[0] + ".report.json"
    with open(rep_path, "w") as f:
        json.dump(result, f, indent=2)
    return result


# ----------------------------------------------------------------- cli
def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    l = sub.add_parser("lint")
    l.add_argument("cuesheet"); l.add_argument("--words", required=True); l.add_argument("--events", required=True)
    m = sub.add_parser("mix")
    m.add_argument("cuesheet"); m.add_argument("--voice", required=True); m.add_argument("--clips", default=".")
    m.add_argument("--out", default="sfx.wav"); m.add_argument("--preview"); m.add_argument("--duck-db", type=float, default=14.0)
    m.add_argument("--words")
    a = ap.parse_args()
    sheet = load_json(a.cuesheet)
    if a.cmd == "lint":
        errs, warns = lint(sheet, load_json(a.words), load_json(a.events))
        for e in errs: print("ERROR  ", e)
        for w in warns: print("WARN   ", w)
        print(f"{len(errs)} errors, {len(warns)} warnings")
        sys.exit(1 if errs else 0)
    else:
        if a.words: sheet["wordsFile"] = a.words
        rep = mix(sheet, a.voice, a.clips, a.out, a.preview, a.duck_db)
        for r in rep["cues"]: print(r)
        print("SUMMARY", rep["summary"])


if __name__ == "__main__":
    main()
