#!/usr/bin/env python3
"""Lint a cinematic video prompt for Gemini Omni 1.2 Flash or Seedance 2.5.

Usage:
  python lint_prompt.py --model seedance --duration 30 prompt.txt
  python lint_prompt.py --model omni --duration 15 --mode generate prompt.txt
  cat prompt.txt | python lint_prompt.py --model omni --mode edit

Checks are heuristics. They flag likely problems; they do not prove a prompt is good.
Exit code 1 if any ERROR is found, otherwise 0.
"""
import argparse
import re
import sys

NUM = r"(\d+(?:\.\d+)?)"
RANGE_PATTERNS = [
    # 0-6 s / 0–6 seconds / 0 - 6s
    re.compile(NUM + r"\s*[-\u2013\u2014]\s*" + NUM + r"\s*(?:s\b|sec|seconds)", re.I),
    # [0-5s] / (0-5s)
    re.compile(r"[\[\(]\s*" + NUM + r"\s*[-\u2013\u2014]\s*" + NUM + r"\s*s?\s*[\]\)]", re.I),
    # 0s-6s
    re.compile(NUM + r"\s*s\s*[-\u2013\u2014]\s*" + NUM + r"\s*s\b", re.I),
]

CAMERA_MOVES = {
    "push-in": r"push[- ]?in|dolly[- ]?in|punch[- ]?in",
    "pull-out": r"pull[- ]?out|dolly[- ]?out|pulls? back",
    "pan": r"\bpan(s|ning)?\b",
    "whip pan": r"whip[- ]?pan",
    "tilt": r"\btilts?\b",
    "zoom": r"\bzoom",
    "roll": r"camera rolls?|barrel roll|rotates on its axis",
    "tracking": r"tracking|follow cam|follows",
    "orbit/arc": r"orbit|arcs? around|half orbit",
    "boom/crane": r"\bboom|crane",
    "shake": r"handheld|shake|shaky",
}

DEPRECATED_OMNI_TAGS = re.compile(
    r"<\s*(?:FIRST_FRAME|LAST_FRAME|IMAGE_REF[^>]*|VIDEO_REF[^>]*|STYLE_REF[^>]*|image|video|audio)\s*>",
    re.I,
)


def find_ranges(text):
    out = []
    for pat in RANGE_PATTERNS:
        for m in pat.finditer(text):
            a, b = float(m.group(1)), float(m.group(2))
            if b > a:
                out.append((a, b, m.start()))
    # de-duplicate on (a,b)
    seen, uniq = set(), []
    for a, b, pos in sorted(out, key=lambda t: (t[0], t[1], t[2])):
        if (a, b) not in seen:
            seen.add((a, b))
            uniq.append((a, b, pos))
    return uniq


def spoken_words(text):
    words = 0
    for q in re.findall(r"[\"\u201c]([^\"\u201d]{2,})[\"\u201d]", text):
        words += len(q.split())
    return words


def lint(text, model, duration, mode):
    errs, warns, infos = [], [], []
    low = text.lower()
    wc = len(text.split())
    infos.append(f"Word count: {wc}")

    # ---------- common ----------
    if mode == "edit" and re.search(r"more cinematic|moodier|feel (warmer|cooler|darker|more)|make the whole scene", low):
        warns.append("Vague style words in an edit. Name the one concrete change ('Change the light to low golden hour') and say what stays.")
    elif mode == "generate" and low.count("cinematic") >= 1 and not re.search(r"lens|\bmm\b|angle|close-up|wide|dolly|pan|tilt|static|handheld", low):
        warns.append("'cinematic' appears with no concrete camera, lens or framing language. Add shot size, angle, lens and movement.")

    neg_count = len(re.findall(r"\bno (?!one\b)[a-z]", low)) + len(re.findall(r"\bdo not\b|\bdon't\b|\bnever\b", low))
    if neg_count > 10:
        warns.append(f"{neg_count} negative phrases. Keep short local locks; describe the desired state positively instead of a long negative list.")

    audio_terms = r"sound|audio|ambien|room tone|music|sfx|foley|silence|dialogue|voice|score"
    if mode == "generate":
        if not re.search(audio_terms, low):
            warns.append(
                "No audio direction found. Both models generate audio; say what you want, or request silence ('no music, just room tone')."
            )
        elif not re.search(r"music|score|strings|swell|soundtrack|silence|silent|piano|\bsong\b", low):
            warns.append("Music not mentioned. Say 'no music' or describe the score, or the model may invent one.")

    # dialogue quoting without speaker
    quotes = re.findall(r"[\"\u201c][^\"\u201d]{3,}[\"\u201d]", text)
    if quotes and not re.search(r"dialogue\s*\(|says|said|replies|whispers|shouts|asks|speaks|voice", low):
        warns.append("Quoted lines found without a clear speaker. Label who speaks each line.")

    words = spoken_words(text)
    if words and duration:
        wps = words / float(duration)
        if wps > 3.0:
            warns.append(f"Dialogue is about {wps:.1f} words per second over the whole clip. Budget about 2 to 2.5 words per second.")

    cam_hits = [name for name, pat in CAMERA_MOVES.items() if re.search(pat, low)]
    if len(cam_hits) >= 4 and model == "omni":
        warns.append("Many camera-move terms (" + ", ".join(cam_hits) + "). Omni prefers one through-line per generation.")

    # ---------- model specific ----------
    if model == "omni":
        if duration and duration > 15:
            errs.append(f"Duration {duration:g}s exceeds Omni 1.2's 15 s per generation. Generate 15 s and extend (3-10 s per turn, 30 s total).")
        if duration and duration < 3:
            errs.append("Omni 1.2 clips are 3 to 15 seconds.")
        if DEPRECATED_OMNI_TAGS.search(text):
            warns.append("Angle-bracket reference tags are deprecated. Describe each file's role in plain words.")
        if re.search(r"@\s?(audio|voice)\s?\d", low):
            errs.append("Omni has no audio or voice upload. Direct voice in text, or use Seedance for audio references.")
        if re.search(r"@\s?(image|video)\s?\d", low):
            warns.append("@Image/@Video handles are Seedance-style. For Omni describe roles in words ('the woman from the first image').")
        if mode == "edit":
            if "keep everything else" not in low and "everything else the same" not in low and "keep the" not in low:
                warns.append("Edit prompt does not say what stays the same. Add 'Keep everything else the same.'")
            if wc > 45:
                warns.append("Edit prompt is long. Describe only the change; everything you describe may be re-rendered.")
            change_markers = len(re.findall(r"\b(change|add|remove|replace|make|swap|turn)\b", low))
            if change_markers >= 3:
                warns.append("Edit appears to request several changes. Use one change per turn.")
        if mode == "extend" and wc > 90:
            warns.append("Extension prompt is long. Describe only what happens in the new footage.")
        if mode == "generate":
            if not re.search(r"continuous|one shot|single shot|no cuts|cut to|\bat \w+ seconds\b|\[\d", low):
                warns.append("Structure not stated. Say 'single continuous shot, no scene cuts' or name where cuts land.")
        rngs = find_ranges(text)
        if rngs and duration:
            mx = max(b for _, b, _ in rngs)
            if mx > duration + 0.01:
                errs.append(f"A timecode ends at {mx:g}s but duration is {duration:g}s.")

    if model == "seedance":
        if duration and duration > 30:
            errs.append(f"Duration {duration:g}s exceeds Seedance 2.5's 30 s maximum.")
        if duration and duration < 4:
            warns.append("Seedance 2.5 durations start at 4 s on most hosts.")
        # reference binding
        used = {}
        for kind in ("image", "video", "audio"):
            used[kind] = sorted({int(n) for n in re.findall(r"@\s?" + kind + r"\s?(\d+)", low)})
        total = sum(len(v) for v in used.values())
        if total > 50:
            errs.append(f"{total} distinct references; Seedance 2.5 allows up to 50 total (30 images, 10 videos, 10 audio).")
        if len(used["image"]) > 30:
            errs.append("More than 30 image references.")
        if len(used["video"]) > 10 or len(used["audio"]) > 10:
            errs.append("More than 10 video or 10 audio references.")
        for kind, nums in used.items():
            for n in nums:
                pat = re.compile(r"@\s?" + kind + r"\s?" + str(n) + r"\s*[:\-]", re.I)
                if not pat.search(text) and not re.search(r"@\s?" + kind + r"\s?" + str(n) + r"\s+(controls|is|owns)", low):
                    warns.append(f"@{kind.title()}{n} is used but not clearly bound to a role. Bind each asset first: '@{kind.title()}{n}: [role]'.")
        mixed = bool(used["video"] or used["audio"]) and bool(used["image"])
        if (mixed or total > 3) and not re.search(r"controls only|do not copy|only the|exclusively", low):
            warns.append("Several or mixed-type references with no 'controls only' / 'do not copy' scope. Give each reference one job.")
        # four-symbol dialogue markup from 2.0
        if re.search(r"\{[^}]{3,}\}|\u300c[^\u300d]+\u300d|<[^>]{3,}>", text):
            warns.append("Looks like Seedance 2.0 four-symbol dialogue markup (braces, angle or corner brackets). 2.5 uses plain labeled lines: Dialogue (name): \"...\"")
        # timeline checks
        rngs = find_ranges(text)
        if duration and duration > 8 and len(rngs) < 2:
            warns.append("Long clip with no timestamped timeline. Cover the whole duration with continuous segments.")
        if rngs:
            # take the chain of ranges in order of appearance for continuity check
            ordered = sorted({(a, b) for a, b, _ in rngs})
            # keep top-level segments: drop ranges contained within a larger one
            segs = []
            for a, b in ordered:
                if any(a >= x and b <= y and (a, b) != (x, y) for x, y in ordered):
                    continue
                segs.append((a, b))
            segs.sort()
            if segs and segs[0][0] > 0.01:
                warns.append(f"Timeline starts at {segs[0][0]:g}s, not 0 s.")
            for (a1, b1), (a2, b2) in zip(segs, segs[1:]):
                if a2 > b1 + 0.51:
                    warns.append(f"Timeline gap between {b1:g}s and {a2:g}s. Gaps are left ungoverned.")
                elif a2 < b1 - 0.51:
                    warns.append(f"Timeline overlap: segment ending {b1:g}s and segment starting {a2:g}s.")
            if duration and segs and abs(segs[-1][1] - duration) > 1.01:
                warns.append(f"Timeline ends at {segs[-1][1]:g}s but duration is {duration:g}s.")
        if duration and duration >= 8 and not re.search(r"consisten|same |preserve|keep ", low):
            warns.append("No consistency notes. Close with what must not drift (light, camera feel, identity, props).")
        if duration and duration >= 8 and not re.search(r"summary|^[^\n]{20,200}\.", text.strip().split("\n", 1)[0].lower()):
            pass
        if re.search(r"@\s?audio\s?\d", low) and not re.search(r"only voice|no other voice|cue", low):
            infos.append("Audio reference found: consider listing its cues with timestamps and saying whether it is the only voice.")

    return errs, warns, infos


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("file", nargs="?", help="prompt text file (default: stdin)")
    ap.add_argument("--model", choices=["omni", "seedance"], required=True)
    ap.add_argument("--duration", type=float, default=None, help="intended clip length in seconds")
    ap.add_argument("--mode", choices=["generate", "edit", "extend"], default="generate")
    args = ap.parse_args()

    text = open(args.file, encoding="utf-8").read() if args.file else sys.stdin.read()
    errs, warns, infos = lint(text, args.model, args.duration, args.mode)

    for i in infos:
        print("INFO   ", i)
    for w in warns:
        print("WARN   ", w)
    for e in errs:
        print("ERROR  ", e)
    if not errs and not warns:
        print("OK      No issues found by the heuristics.")
    sys.exit(1 if errs else 0)


if __name__ == "__main__":
    main()
