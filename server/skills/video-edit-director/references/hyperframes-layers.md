# HyperFrames Layer Spec & Matte Decision Tree

ZeroLens renders all motion graphics, behind-speaker titles, and brand signatures as **HyperFrames** compositions (HTML/CSS/SVG/GSAP/Three.js rendered deterministically to transparent PNG/WebM/MP4). Never target Remotion.

## 1. Fixed 5-Layer Compositing Stack (Bottom to Top)

| Z-Order | Layer | Contents | Camera Transform Coupling |
| :--- | :--- | :--- | :--- |
| 1 | **Plate / Footage** | Original cleaned video, AI location plate, or solid studio backdrop (`#F7F7F5` / `#121212`) | Moves with camera punch-in / pan |
| 2 | **Behind-Speaker Animation** | Giant 1–3 word kinetic hooks (`placement: "behind_hero"`), subtle glow/atmosphere | Moves with Layer 1 & Layer 3 so depth stays locked |
| 3 | **Keyed Person (Matte)** | Alpha cutout of the speaker (`enable_speaker_cutout` / chroma key / Remove Background) | Moves with Layer 1 & Layer 2 |
| 4 | **Front Graphics & Signature** | Compact diagrams/badges (`above_head` / `below_chin`), brand lower-third, logo bug, Caption Studio rail | Fixed to frame safe zones |
| 5 | **Global Grade + Grain** | Single unified LUT/grade + 3–4% film grain gluing all layers into one camera image | Applied last over composite |

*(Full-screen visual cutaways (`placement: "fullscreen"`) temporarily replace Layers 1–3 during explanation peaks while keeping the bottom caption safe zone clear.)*

## 2. Deterministic Render & Transparent Capture Contract

- **Pure function of time:** Every animation is registered on one paused timeline driven by `currentTime`. Zero `Date.now()`, `Math.random()`, `requestAnimationFrame` drift, or runtime network fetches.
- **Preloaded fonts:** Embed or preload all fonts before frame 0 so frame-exact captures never suffer late font swaps.
- **Transparent capture:** Non-fullscreen overlays render with `background: transparent` (`omitBackground: true` / alpha channel preserved) so FFmpeg/HyperFrames composites them cleanly over Layers 1–3.

## 3. Face-Safe Box & 9:16 Safe Zones (1080 × 1920)

- **Platform UI exclusion zones (9:16 Reels/Shorts/TikTok):**
  - Top margin: keep critical text below `y = 10%` (`192 px`) unless purely decorative.
  - Right edge: keep clear of `x > 84%` (`907 px`) in the lower half (like/comment/share rail).
  - Bottom rail: when `captionsOwner === "caption_studio"` or captions are ON, reserve `y >= 72%` (`1382 px`) for captions and platform description UI.
- **Face-safe box (from `framingAnalysis`):**
  - Treat `[faceLeftPct - 4%, faceRightPct + 4%] × [faceTopPct - 4%, faceBottomPct + 4%]` as a strict **no-fly zone** for front graphics.
  - Place `above_head` only when `avgHeadroomPct >= 20%`; place `below_chin` only when `avgBelowChinPct >= 26%` (captions off) or `>= 42%` (captions on); otherwise use `behind_hero` (if `cutoutRecommended: true`) or a brief `fullscreen` cutaway.

## 4. Brand Tokens (Lower-Thirds & Signature)

Keep brand overlays crisp, minimal, and consistent across a series:
- **Typography:** 1 display font (bold geometric sans or serif per Style Pack D1–D6) + 1 tabular mono/body font for metrics and roles.
- **Lower-third:** `name` (<= 24 chars) + `role` (<= 28 chars), anchored left-safe (`x = 6%`), sitting above the caption rail (`y = 66%` if captions on, `y = 78%` if off), held 3.0–3.5 s once near the intro.
- **Logo bug:** Top-right safe (`top: 5%`, `right: 6%`), max width `14%`, `opacity: 0.85`.

## 5. Matte Decision Tree (AI Green vs. Segmentation / Remove Background)

Choose the cleanest matte route before generating:

1. **No outfit/location change needed (cutout + layered text only):**
   - Use **Segmentation / Remove Background matte** (`enable_speaker_cutout`) directly on the original footage. Zero v2v generation cost, zero face drift.
2. **Outfit change + multi-backdrop / white-studio layers in one video:**
   - Generate once onto **flat, evenly lit chroma green `#00FF00`** (5600K frontal light, no backdrop shadow) and key with `colorkey` + `despill` (see `references/ffmpeg-recipes.md`).
3. **Complex hair, glasses, or rapid hand gestures crossing the body:**
   - Prefer **Remove Background / alpha matte** over chroma key to avoid green spill on fine hair strands.
   - Apply post-matte cleanup: **erode 1 px** (removes bright edge halo), **feather 0.6–1.5 px** (softens stair-stepping), and **despill** (only for green-screen sources).
4. **Matte failure fallback:**
   - Check 3 frames (15%, 50%, 85% of the beat). If hair flickers, hands clip, or holes appear, **do not ship a broken cutout**—move the kinetic text to Layer 4 (in front, outside the face-safe box) or mark the cutout step failed so the creator can retry.
