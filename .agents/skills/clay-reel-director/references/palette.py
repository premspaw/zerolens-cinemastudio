#!/usr/bin/env python3
"""
Deterministic Clay Palette Generator (Pipeline A — Stage A3)
=============================================================
Derives cohesive clay diorama CSS variables from a subject hex seed and mood:
  --sky-top, --sky-bot, --ground-top, --ground-bot,
  --hero-light, --hero-mid, --hero-dark,
  --accent, --accent-dark, --stroke, --cream, --cheek

Rule: Coral accent (#E8644A) automatically switches to Teal (#0E7C86)
whenever the hero's dominant hue is in the red / orange-red band
(hue <= 32 deg or hue >= 335 deg) so the accent pill never clashes with the hero.
"""

import colorsys
import json
import sys


def hex_to_hls(hex_str: str):
    h = hex_str.lstrip("#")
    if len(h) != 6:
        h = "F4A23A"
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    hue, light, sat = colorsys.rgb_to_hls(r, g, b)
    return hue * 360.0, max(0.25, min(0.72, light)), max(0.35, min(0.92, sat))


def hls_to_hex(h_deg: float, l: float, s: float) -> str:
    h = (h_deg % 360.0) / 360.0
    l_clamped = max(0.0, min(1.0, l))
    s_clamped = max(0.0, min(1.0, s))
    r, g, b = colorsys.hls_to_rgb(h, l_clamped, s_clamped)
    return "#{:02X}{:02X}{:02X}".format(int(round(r * 255)), int(round(g * 255)), int(round(b * 255)))


MOOD_BACKDROPS = {
    "warm": ("#FFF3E0", "#FBE8D3", "#EED2B5", "#D7B38E"),
    "cool": ("#ECF6FF", "#D8ECFF", "#BBD9F5", "#94BCE2"),
    "night": ("#1D2747", "#141B34", "#28355E", "#192240"),
    "fresh": ("#F1FBEF", "#DCF3D7", "#BFE4B8", "#97C98F"),
    "pastel": ("#FFF5F8", "#F8E6F0", "#E8D0DF", "#CFAFC3"),
}


def build_palette(seed_hex: str = "#F4A23A", mood: str = "warm") -> dict:
    h, l, s = hex_to_hls(seed_hex)
    hero_mid = hls_to_hex(h, max(0.46, min(0.62, l)), max(0.58, s))
    hero_light = hls_to_hex(h, min(0.84, max(0.46, l) + 0.22), max(0.48, s - 0.08))
    hero_dark = hls_to_hex((h - 8) % 360.0, max(0.24, min(0.62, l) - 0.22), min(0.95, s + 0.08))

    is_red_hero = (h <= 32.0) or (h >= 335.0)
    accent = "#0E7C86" if is_red_hero else "#E8644A"
    accent_dark = "#09545B" if is_red_hero else "#B9432C"

    sky_top, sky_bot, ground_top, ground_bot = MOOD_BACKDROPS.get(mood, MOOD_BACKDROPS["warm"])

    return {
        "--sky-top": sky_top,
        "--sky-bot": sky_bot,
        "--ground-top": ground_top,
        "--ground-bot": ground_bot,
        "--hero-light": hero_light,
        "--hero-mid": hero_mid,
        "--hero-dark": hero_dark,
        "--accent": accent,
        "--accent-dark": accent_dark,
        "--stroke": "#3E2723",
        "--cream": "#FFF6E8",
        "--cheek": "#FF9E8A",
    }


if __name__ == "__main__":
    raw = sys.stdin.read().strip()
    data = json.loads(raw) if raw else {}
    out = build_palette(data.get("palette_seed", "#F4A23A"), data.get("mood", "warm"))
    print(json.dumps(out))

