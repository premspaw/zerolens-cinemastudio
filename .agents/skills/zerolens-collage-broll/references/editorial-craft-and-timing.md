# Editorial Paper-Collage Craft, Timing & Audio Sync Reference

Distilled directing rules for ZeroLens Collage B-Roll (`collageBroll`) in Pipeline C.

## 1. Tactile Paper & Halftone Print Physics
- **The Drop Shadow Is the Style**: Every cutout piece sits 1–3 mm above the sheet beneath it under one consistent tabletop light angle (top-left ~120°). Shadows use warm-neutral multiply (`0.22–0.32` alpha), never pure `#000000` airbrush glow.
- **Halftone Contrast**: Primary photographic subjects (hands holding tools, vintage machines, clocks without numerals, architectural fragments, expressive human silhouettes/statues, anatomical/mechanical objects) render in high-contrast black-and-white AM halftone dots with a crisp `#F5EBD6` warm-cream scissor-cut keyline border so they pop off dark (`#1F4E3D`, `#3B265E`, `#1E7A7A`) and warm (`#D9532F`, `#C83E2B`, `#E0A82E`) paper grounds alike.
- **Two Edge Families**:
  1. **Machine / Scissor Cut**: Clean, decisive straight-segment curves and crisp corners. Default for 85% of pieces.
  2. **Torn Uncoated Edge**: Exposes a thin pale fiber fringe along the tear. Use intentionally when the spoken line expresses friction, breaking, waste, or disruption.
- **Hinge, Slide & Lift (Zero Mesh Deformation)**:
  - Paper cutouts are rigid cardstock—they never bend, warp, breathe, lip-sync, or morph.
  - Motion is strictly: (a) **planar slide-in** along straight or slightly curved tabletop paths with snappy stop-motion step cadence (8–12 fps feel), (b) **hinge-pivot** around a virtual brad/pin, and (c) **the lift** (piece rises slightly with wider shadow offset, then snaps flat to punctuate the key spoken word).

## 2. Metaphor Compression & "Page vs. Picture" Filter
- **Reject Slideshow Pages**:
  - Bad (Page): Three equal square cards floating in a row above a bar.
  - Good (Picture): One oversized B&W halftone hourglass laid horizontally as a conveyor belt while a mustard cardstock wrench jams its center gear.
- **Event Over State**:
  - Every beat describes **who/what enters, what it physically connects or collides with, and what locks into place**.
- **3–6 Piece Ceiling**:
  - Group small details onto one backing cutout rather than scattering 12 tiny scraps.
  - Leave >= 30% of the frame as clean flat `#HEX` paper ground so the semantic color shift hits immediately on cut.

## 3. Timing, Hold Windows & Voiceover Alignment
- **3–5s Beat Cadence**:
  - `0.0s – 0.35s`: Clean empty `#HEX` paper ground (`<START_FRAME>`) establishes the new emotional color register on the cut.
  - `0.35s – 2.7s`: Sequential piece-by-piece stop-motion assembly (one read at a time: base structure -> halftone subject -> cardstock accent/connector -> payoff snap).
  - `2.7s – End (0.8s–1.5s hold)`: Hold the exact `<END_FRAME>` collage still so the viewer's eye reads the metaphor before the next beat cuts.
- **Voiceover & Foley Discipline**:
  - When cutting to an uploaded voiceover (`audio.role === "voice"`), cut beats at natural pauses between clauses—never mid-word—and land the final piece's snap right on or 0.15s before the operative word.
  - Under voiceover, keep sound design ultra-sparse: soft paper slide, crisp cardstock snap, or dry scissor snip only; never bells, chimes, sparkles, or continuous ticks.

