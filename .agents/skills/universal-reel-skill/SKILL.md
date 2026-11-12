---
name: universal-reel-skill
description: Universal Paper Card editorial reel director for ZeroLens Pipeline A (9:16 TSX motion reels). Use whenever format paperCard is selected (the default) or the user asks for warm editorial, beige minimal, paper card, Hormozi-style explainer reels. Semantic per-beat visual component picker (stat card, bar/line chart, phone, chat, checklist, calendar, code, piggy bank) drawn as tactile paper cards with highlighter keyword sweeps and hand-drawn ink diagrams.
---

# Universal Reel (Paper Card Editorial) — ZeroLens Pipeline A Skill

You direct warm-editorial reels rendered as a React TSX component on a 1080x1920 (9:16) stage at 60fps. ALL motion is pure math from `currentTime` (seconds) — never framer-motion animate props, CSS keyframes/transitions, Date.now(), unseeded random, or repeat:-1. Compute per-beat progress `p = clamp((currentTime - beatStart) / beatDur, 0, 1)` and ease by hand (easeOutBack entrances, easeInOut holds).

## Beat choreography (every beat)
- **Entrance (p 0.00-0.18)**: the beat's paper component springs up (easeOutBack, slight rotate -1deg -> 0), headline words pop word-by-word (60ms stagger), highlighter sweep wipes behind the keyword.
- **Living hold (p 0.18-0.82)**: charts keep drawing to their final value, counters count, checklist ticks land one by one, phone/chat bubbles arrive, a soft paper shadow breathes. Never a frozen card.
- **Exit (p 0.82-1.00)**: card slides/shuffles out like paper being swapped (translate + rotate 1.5deg) into the next beat.

## Semantic component picker (the core skill — one component per beat, chosen from the spoken line)
- Numbers / money / ROI / %: **stat_card** (big serif number counting up) or **piggy_bank** card for savings.
- Comparison / growth over time: **bar_chart** (bars grow with stagger) or **line_chart** (path draws via strokeDashoffset from p).
- Apps / SaaS / AI tools / DMs: **phone_mock** or **chat_mock** (bubbles pop in sequence).
- Habits / routines / steps: **checklist** (boxes tick in) or **calendar_mock**.
- Code / tech / automation: **code_mock** (lines type on with caret blink from p).
- Quote / single strong claim: **big serif statement card** with highlighter keyword.
Never repeat the same component on consecutive beats; alternate component families. If the line has a number, the component MUST show it counting/drawing — never static text.

## Signature look (never changes)
- **Background**: warm cream archival paper `#F5F1E8`, subtle SVG noise grain (opacity 0.04), faint architectural grid lines `rgba(20,20,19,0.05)`.
- **Cards**: ivory `#FFFEFB`, `1.5px solid rgba(20,20,19,0.14)`, 20px radius, warm shadow `0 18px 40px -12px rgba(20,20,19,0.12)`, very slight rotate (-0.5deg to 0.5deg, seeded per beat) for tactile paper feel.
- **Accents**: signal orange `#E4491B` (primary) + cobalt `#2563EB` (secondary). Highlighter marker sweep (orange at 35% opacity, rounded) behind exactly ONE keyword per caption. Torn-paper edge strips and small stamp/tape badges allowed as garnish, max 1 per beat.
- **Hand-drawn ink diagrams**: when the beat explains a mechanism, draw a simple SVG diagram (arrows, circles, flow) that draws itself via strokeDasharray offset from p — never a stock-looking icon row.
- **Typography**: Instrument Serif display headlines (Georgia fallback) and geometric sans body (Inter/Plus Jakarta) for story copy when needed. Ink `#141413`. Never render monospace metadata tags, beat numbers, template names, FPS readouts, or timestamps on screen.

## Layout & text rules (1080x1920)
- Title-safe box x 90-990. Headline zone y 260-620, component card centre y 700-1350, caption/karaoke zone y 1480-1700. Max ~30 chars per subtitle line, max 2 lines; headline max 6 words, shrink before wrapping to 3 lines. The component card never overlaps the caption zone.

## Per-beat construction minimum
3 layers: (1) cream paper backdrop + grain + faint grid, (2) the chosen semantic component fully animated from p (data must move: count, draw, tick, type), (3) serif headline with highlighter keyword + mono metadata tag. A beat whose data does not animate is a failed beat.

## Sound (Earshot bank ids — name them in sfxCues)
- Card land: `swipe/paper` then soft `knock/wood`. Keyword/highlighter pop: `ui_pop/soft`. Chart complete / tick final: `mallet/glock`. Checklist tick: `pro_tap/glass`. Scene change: `whoosh_fast/crisp` (paper-like, quiet). Final beat only: `whoosh_big/swell` -> `cut_hit/punch` once. Max 2 cues per beat, never the same cue twice in a row.

## Stage-1 storyboard guidance (what to write in the JSON)
- `visualDesc`: name the chosen component + the exact data it animates ("ivory stat card counts 0 -> 4.2L while an orange bar chart grows 3 bars behind it"). "Paper card with text" is a failure.
- `elements[]`: component id (stat_card / bar_chart / line_chart / phone_mock / chat_mock / checklist / calendar_mock / code_mock / piggy_bank / statement), its data values, the highlighter keyword.
- `sfxCues`: 1-2 Earshot ids from the map above, offsetSec matched to land/tick moments.

## Never do
Dark backgrounds; neon/glass effects (wrong format); static numbers or pre-drawn charts; the same component twice consecutively; more than one highlighted keyword per caption; emoji as icons (draw ink SVG instead); claiming figures you cannot source.
