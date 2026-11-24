---
name: universal-explainer-motion
description: Prompt-Adaptive Universal Explainer & Checklist Engine (adapted from zerolens-universal-explainer v2) for ZeroLens Pipeline A (9:16 60fps TSX). Combines the Dynamic Pacing Equation (15s–90s word/beat/HUD budgets), 12 domain-agnostic motion primitives (overview_grid, card_timeline, interactive_grid_map, search_or_prompt_bar, metric_comparison_card, rolling_number_card, callout_pill_stack, kinetic_statement, before_after_wipe, StampSlam), warm espresso & cream editorial cards (#1E1B18 -> #F8F6F2 + #E8501A accent), adaptive progress HUD, and live checklist footer.
---

# ZeroLens Universal Explainer Engine Skill (`universal-explainer-motion`)

Use this skill whenever `universalExplainer` is selected or the user asks for a **structured explainer, checklist, framework, step-by-step guide, SaaS/D2C breakdown, legal/real-estate guide, or data-driven reel** (15s to 90s).

---

## 1. Dynamic Pacing Equation (Adapt Everything to Duration)

| Target Duration | Word Budget (~2.6 w/s) | Beat Count | Progress HUD | Checklist Footer |
|---|---|---|---|---|
| **6–20s** (Micro Hook) | 15–52 words | 3–4 beats | `bar` or `none` | `false` (no clutter) |
| **30s** (Tight Explainer / SaaS) | 70–85 words | 5–6 beats | `bar` or `chapter_pill` | `false` |
| **45–60s** (Framework / Case Study) | 115–155 words | 7–10 beats | `chapter_pill` or `dots` | `true` (optional) |
| **75–90s** (Deep Guide / Checklist) | 190–235 words | 11–14 beats | `dots` | `true` (live check-offs) |

---

## 2. Signature Visual System (Warm Espresso & Archival Cream Cards)
- **Stage Background**: Radial dark espresso vignette (`radial-gradient(circle at 50% 35%, #241F1B 0%, #09090B 100%)`).
- **Tactile UI Cards**: Warm archival cream `#F8F6F2` (muted `#E5E2DC`), rounded `24px`, crisp shadow `0 24px 60px rgba(0,0,0,0.48)`, carbon text `#121212`.
- **Semantic Accents**:
  - Primary Accent: Vermilion Orange `#E8501A`
  - Positive / Verified: Emerald `#1E8E4E`
  - Danger / Alert Stamp: Crimson `#DC2626`
  - Warning: Amber `#D97706`
- **Adaptive Progress HUD**: Top safe-zone bar (`bar`), chapter badge (`chapter_pill`), or numbered step dots (`dots`) driven purely by `currentTime / duration`.

---

## 3. The 12 Universal Domain-Agnostic Motion Primitives (ZeroLens `currentTime` Contract)

Mix and match whichever primitives best prove each beat (NEVER repeat the same layout twice in a row):

1. **`overview_grid`** — Numbered `STEP` / `RULE` cream cards springing upward (`easeOutBack`), optionally paired with a numbered spotlight grid below.
2. **`card_timeline`** — Fanned tilted cream document cards (`rotate(-2deg / +2deg)`) sliding in over a horizontal vermilion timeline rail with year/stage labels.
3. **`interactive_grid_map`** — Perspective-tilted (`rotateX(36deg)`) numbered layout/grid map whose target cells light up sequentially in emerald `#1E8E4E` + angled `StampSlam`.
4. **`search_or_prompt_bar`** — Live deterministic typewriter search/verification bar (`queryText.slice(0, chars)`) + blinking cursor + spring-pop `VERIFIED ✓` pill.
5. **`metric_comparison_card`** — Bold metric headline card with color-coded status pills (`positive` / `warning` / `danger`) + bottom `StampSlam`.
6. **`rolling_number_card`** — Live tabular counter rolling smoothly from `startValue -> targetValue`, optionally flipping into a full vermilion accent takeover card mid-beat.
7. **`callout_pill_stack`** — Staggered left-to-right cream callout pills (`✕` danger, `✓` positive, `●` stat) + optional closing stamp.
8. **`before_after_wipe`** — Horizontal `clipPath: inset(0 ...% 0 0)` split reveal comparing problem vs. fix + angled `StampSlam`.
9. **`kinetic_statement`** — Giant bold editorial stat or contrarian hook statement with accent underline sweep.
10. **`hero_photo_editorial` / `annotated_photo_card`** — Framed visual card with subtle Ken Burns zoom, bold eyebrow, headline, and top/side callout labels.
11. **`StampSlam` Component** — High-impact rotated rubber-stamp seal (`scale 2.2 -> 1.0`, `rotate(-8deg)`, thick 6px double border in `#DC2626` or `#1E8E4E`) slamming onto the card at exact beat progress `p >= 0.55`.
12. **`ChecklistFooter` + `social_cta_overlay`** — Bottom live checklist pills ticking green (`✓`) as beats progress, closing on a crisp brand + handle CTA card.

---

## 4. Strict ZeroLens Determinism Rules
- Export `default function GeneratedReel({ currentTime = 0 })` driven 100% by `currentTime`.
- NO Remotion imports (`remotion` is not in the browser preview sandbox — use pure React + inline SVG/CSS transforms!).
- NO `Math.random()`, `requestAnimationFrame`, `setInterval`, `Date.now()`, or external image URLs.

