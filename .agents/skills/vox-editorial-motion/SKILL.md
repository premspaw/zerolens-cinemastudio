---
name: vox-editorial-motion
description: High-craft Vox / Johnny Harris / NYT broadcast documentary motion-graphics director for ZeroLens Pipeline A (9:16 60fps TSX). Use whenever Vox style, documentary explainer, data journalism, annotated maps, archival press clippings, or reference-video style cloning is requested. Provides copy-ready SVG craft primitives: archival paper grain, halftone dot textures, animated yellow/crimson highlighter sweeps, elbow callout leader lines, animated data-viz charts, angled press clipping cutouts with masking tape, and editorial map/route graphics.
---

# Vox Editorial & Documentary Motion Design Skill (ZeroLens Pipeline A)

When generating a **Vox-style**, **documentary explainer**, **data journalism**, or **cloned editorial video** in ZeroLens Z Animator (`GeneratedReel({ currentTime })`), NEVER output basic flat text cards or plain rectangles. Build genuine broadcast-grade editorial motion graphics using these exact visual & motion laws.

---

## 1. Signature Vox Color & Surface System
Unless overridden by a cloned reference video/image `customStyle.palette`, use the authentic Vox newsroom documentary palette:
- **Archival Newsprint Canvas**: `#F4EFE4` (warm paper base) with subtle vertical gradient to `#EAE3D2` + faint SVG `<feTurbulence>` paper fiber grain (`opacity="0.06"`) and micro editorial grid (`rgba(24, 24, 22, 0.055)` every `36px`).
- **Editorial Ink**: Deep charcoal `#181816` (primary typography & 2.5px structural rules), muted slate `#5A574F` (secondary captions & axis labels).
- **Signature Vox Yellow Highlighter**: `#FFE600` / `#FFF033` (animated marker sweep behind key headlines, words, and map pins).
- **Documentary Accent Red / Signal Teal**: `#D93829` (alert markers, route arrows, peak data points) and `#1F6E6C` (map contours, secondary data bars).
- **Cutout Paper Surface**: `#FFFDF8` with crisp `2px solid #181816` or `rgba(24,24,22,0.22)` borders, subtle rotation (`-1.5deg` to `+1.5deg`), translucent kraft masking-tape strips (`rgba(226, 205, 162, 0.72)`), and tactile offset shadows (`0 18px 34px rgba(20, 18, 14, 0.16)`).

---

## 2. Mandatory Broadcast Craft Primitives (Include >= 4 Per Reel)

1. **Animated Marker Highlighter Sweep** (never static highlight):
   - Draw a `<rect>` behind the headline or keyword whose `width` animates smoothly via `easeOutCubic(clamp((localT - 0.12) / 0.45, 0, 1)) * targetWidth`, slightly skewed (`skewX(-6)`) with `#FFE600` fill.
2. **Elbow Callout Leader Lines**:
   - Anchor circle (`r="7"` filled `#D93829` with pulsing outer ring) -> 45-degree diagonal stroke -> horizontal shelf stroke (`strokeDasharray` / `strokeDashoffset` animated draw-on) -> uppercase monospace data label (`JetBrains Mono`, `fontWeight="700"`).
3. **Annotated Geographic / City Map Layer**:
   - Layered topographical contour curves (`<path>` rings), arterial highway/metro corridors drawn via animated `strokeDashoffset`, city zone pins with expanding radar rings, and grid lat/lon coordinates (`12.97° N · 77.59° E`).
4. **Live Data-Journalism Chart (Bars / Line / Counter)**:
   - Y-axis dashed reference hairlines, tabular monospace tick labels, rising animated bars or `strokeDashoffset` trend curves, and a live interpolated hero counter (`Math.round(startVal + (endVal - startVal) * easeOutCubic(p))`).
5. **Archival Press Clipping / Torn-Edge Cutout**:
   - Slightly tilted (`rotate(-1.8deg)`) newspaper/article cutout card with multi-column print rule lines, translucent masking tape strips at top corners, and a smooth camera push-in (`scale(1 -> 1.09)`).
6. **Zero Generic Slop**:
   - NEVER draw cartoon blobs, floating neon orbs, fantasy mountain skies, or debug HUD text (`60 FPS`, `BEAT 1`, `SEED`, etc.). Every single graphic element must carry real journalism/data meaning!

---

## 3. Vox Motion Choreography & Pacing
- **Crisp Stepped-Editorial Feel**: Combine smooth `easeOutCubic` camera pans (`translateX/Y` + `scale 1.0 -> 1.08`) with snappy `0.32s` graphic reveals and **2–3 progressive `motionBeats` inside every shot** so the screen constantly builds layers (Map -> Route Draw -> Data Pin -> Chart Overlay -> Yellow Highlight).
- **Typography Hierarchy**:
  - **Display Serif**: `'Playfair Display', 'Instrument Serif', Georgia, serif` (bold, tight leading `1.08`, editorial gravitas).
  - **Clean Sans Body**: `'Inter', 'Plus Jakarta Sans', sans-serif` (high legibility, short punchy phrases).
  - **Data / Map Labels**: `'JetBrains Mono', monospace` (uppercase, `letterSpacing: 2px`, tabular numerals).

