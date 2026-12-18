# Speech-to-Edit Plan (Transcript-to-Timeline Decision Rules)

Turn a timestamped word transcript (`packedPhrases` / `words[]`) plus `framingAnalysis` into concrete, disciplined edit decisions. Never scatter effects randomly.

## 1. Word-Boundary Snapping (Hard Law)

- Every cut, chunk split, speed ramp, and visual entrance snaps to word boundaries (`start` - 0.05 s lead pad, `end` + 0.08 s tail pad).
- Never cut mid-word or mid-syllable.
- Dead pauses > 0.45 s and confirmed fillers/retakes are pruned first (`auto_clean_dead_air` / `pinpoint_cut`) so all visual beats lock to the final spoken rhythm.

## 2. Hold Times & Pacing Cadence

| Edit type | Minimum hold | Max frequency | Trigger rule |
| :--- | :--- | :--- | :--- |
| Background / location change | **>= 4.0 s** | At most 1 per topic shift | Only on a clear narrative/chapter turn ("Now let's look at…", "Meanwhile…", "Step 2…") or a distinct emotional pivot. Never change rooms mid-sentence. |
| Outfit / wardrobe change | **>= 4.0 s** | 1 per clip or 1 per chapter | **Only on a pause (>= 0.35 s) or hard cut** (e.g., beat transition or jump cut). Never morph clothing mid-word. |
| Behind-speaker kinetic text | **1.2 – 2.2 s** | At most 1 per 8–10 s | Trigger on 1–3 high-impact emphasis words (hook noun, big number, contrast punchline). Enter on the exact word onset. |
| Floating callout / diagram | **2.0 – 3.5 s** | Every 5–8 s | Trigger when the speaker states a metric, comparison, list item, or cause-and-effect relationship. |
| Full-screen visual cutaway | **2.0 – 3.5 s** | Only on explanation peaks | Trigger when a concept is easier to picture than explain on face (architecture, growth curve, story beat) OR when framing is too tight for floating graphics. |
| Camera punch-in (`1.0 -> 1.15x`) | **2.5 – 4.0 s** | Every 4–6 s | Alternate between neutral (`1.0x`) and punch-in (`1.12–1.18x`) on emphasis clauses to reset visual attention without paid v2v credits. |

## 3. Face-Aware Placement Priority

Always read `framingAnalysis` before choosing a layer:
1. **Never cover eyes, nose, mouth, or forehead.**
2. **`avgHeadroomPct >= 20%`**: safe for `above_head` callouts or `behind_hero` behind-speaker titles (if `cutoutRecommended: true`).
3. **`avgHeadroomPct < 14%` (tight close-up)**: skip `above_head`. Use `below_chin` only if `avgBelowChinPct >= 26%` (captions off) or `>= 42%` (captions on); otherwise use a brief `fullscreen` cutaway on explanation peaks.

## 4. Caption Studio Boundary

- Check `captionsOwner` in timeline context:
  - `captionsOwner === "caption_studio"`: Caption Studio owns all spoken subtitles. This director handles **only** behind-speaker kinetic hooks (1–3 words), floating callouts/cutaways, and brand signature lower-thirds—never duplicate spoken sentences.
  - `captionsOwner === "edit_table"`: This director may also configure caption style/size/position (`update_captions`), keeping the bottom safe rail clear of overlays.

## 5. Audio & SFX Boundary

- Do **not** invent SFX cue rules here. Delegate all sound-effects planning, ambience layers, and ducking to `server/skills/sfx-director/SKILL.md` (and only run paid SFX when explicitly requested).
