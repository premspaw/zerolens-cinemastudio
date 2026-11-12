#!/usr/bin/env python3
"""Derive a clay-reel palette from a script's hero colour + mood.

Usage:  python palette.py --hero "#f0a22c" --mood warm
        python palette.py --hero "#3a7bd5" --mood cool --accent "#e8644a"
Moods:  warm | cool | night | fresh | pastel
Prints JSON with every colour token the renderer needs (all hex).
The signature look stays constant (cream text, dark outline, coral accent, gold,
grain); only hero + environment change with the script.
"""
import argparse, colorsys, json

CREAM = "#fff6e8"; GOLD = "#ffcf63"; CORAL = "#e8644a"; HILITE = "#ff7a5c"

def h2r(h): h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def r2h(r): return "#%02x%02x%02x" % tuple(max(0, min(255, round(c))) for c in r)
def to_hls(hexc): r, g, b = [c / 255 for c in h2r(hexc)]; return colorsys.rgb_to_hls(r, g, b)
def hls(h, l, s):
    r, g, b = colorsys.hls_to_rgb(h % 1.0, max(0, min(1, l)), max(0, min(1, s)))
    return r2h((r * 255, g * 255, b * 255))
def lum(hexc):
    def f(c): c /= 255; return c / 12.92 if c <= .03928 else ((c + .055) / 1.055) ** 2.4
    r, g, b = h2r(hexc); return .2126 * f(r) + .7152 * f(g) + .0722 * f(b)
def contrast(a, b): la, lb = sorted((lum(a), lum(b)), reverse=True); return (la + .05) / (lb + .05)
def lerp_hue(a, b, t): d = ((b - a + .5) % 1.0) - .5; return (a + d * t) % 1.0

ENV = {  # base hue (0-1), sky-top lightness, sky-bottom lightness, saturation
    "warm": (30 / 360, .88, .76, .72), "cool": (205 / 360, .88, .78, .55),
    "night": (240 / 360, .20, .30, .38), "fresh": (95 / 360, .88, .78, .50),
    "pastel": (330 / 360, .92, .86, .60)}

def darken_until(color, against, ratio, step=.02):
    h, l, s = to_hls(color)
    while contrast(color, against) < ratio and l > .05:
        l -= step; color = hls(h, l, s)
    return color

def palette(hero, mood="warm", accent=None):
    h, l, s = to_hls(hero); eh, tl, bl, es = ENV[mood]; eh = lerp_hue(eh, h, .22)
    night = mood == "night"
    wt = 0.0 if mood in ("cool", "night") else .3   # warm shift only for warm-family moods (avoids muddy hue paths)
    p = {"mood": mood,
         "sky_top": hls(eh, tl, es), "sky_bottom": hls(lerp_hue(eh, 22 / 360, wt), bl, es + .05),
         "sun": hls(40 / 360, .93 if not night else .85, .9),
         "hills_far": hls(eh, .80 if not night else .26, .30), "hills_mid": hls(eh, .70 if not night else .22, .34),
         "hills_near": hls(eh, .62 if not night else .18, .36),
         "floor_light": hls(lerp_hue(eh, 32 / 360, wt * 1.3), .80 if not night else .34, .50),
         "floor_dark": hls(lerp_hue(eh, 30 / 360, wt * 1.3), .67 if not night else .26, .48),
         "hero_light": hls(h, min(.80, l + .16), s), "hero_mid": hero, "hero_dark": hls(h, max(.24, l - .24), min(1, s * 1.05)),
         "secondary_light": hls(lerp_hue(h, 28 / 360, .5), .66, .36), "secondary_dark": hls(lerp_hue(h, 28 / 360, .5), .45, .34),
         "block_light": hls(h, .86, .30), "block_dark": hls(h, .66, .28),
         "text": CREAM, "gold": GOLD}
    # signature accent (coral); avoid clashing with a red/orange-red hero
    acc = accent or (CORAL if min(abs(h - 10 / 360), 1 - abs(h - 10 / 360)) > .05 else "#2fa8a0")
    acc = darken_until(acc, CREAM, 3.0)
    ah, al, as_ = to_hls(acc)
    p["accent"] = acc; p["accent_stroke"] = hls(ah, max(.16, al - .26), as_)
    p["highlight_word"] = HILITE if acc == CORAL else hls(ah, min(.7, al + .12), as_)
    # outline: dark tint of the hero hue; must separate cream text strongly
    stroke = darken_until(hls(h, .17 if not night else .10, .45), CREAM, 9.0)
    p["stroke"] = stroke; p["shadow"] = hls(h, .26, .45)
    p["checks"] = {"text_vs_stroke": round(contrast(CREAM, stroke), 1), "text_vs_accent": round(contrast(CREAM, acc), 1),
                   "hero_vs_floor": round(contrast(p["hero_mid"], p["floor_light"]), 2),
                   "hero_vs_sky": round(contrast(p["hero_mid"], p["sky_bottom"]), 2)}
    warn = []
    if p["checks"]["hero_vs_floor"] < 1.25: warn.append("hero too close to floor: lighten/darken hero or change mood")
    if p["checks"]["hero_vs_sky"] < 1.25: warn.append("hero too close to sky: pick another mood")
    p["warnings"] = warn
    return p

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--hero", required=True); ap.add_argument("--mood", default="warm", choices=list(ENV)); ap.add_argument("--accent")
    a = ap.parse_args(); print(json.dumps(palette(a.hero, a.mood, a.accent), indent=2))
