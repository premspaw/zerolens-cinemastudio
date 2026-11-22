# Pipeline integration (sfxPlanner): Pipeline B talking head and animation pipelines

Contents: 1 Why effects drift off the animation · 2 Data flow · 3 Cue sheet schema · 4 Planner prompt · 5 ElevenLabs call · 6 Kit, cache, failure policy · 7 Align + mix · 8 Editing sync · 9 QA gates

## 1. Why effects drift off the animation (and the fix)

| cause | fix in this skill |
|---|---|
| Cues planned from the transcript or the Director's rough beat times, not from the real animation timeline | Plan from `events.json` built out of timeline.json (the same times MasterReel.tsx renders) |
| Generated clips begin with silence or a slow lead-in, so the "hit" lands 100–400 ms late | Mixer detects onset/peak and anchors that to the event frame |
| Generic prompts return generic stock sounds | Source + gesture + texture prompts, one palette per video, cached kit |
| Cues placed on top of speech | Gap-first placement, lint rules, bus ducking, intelligibility check |
| Everything gets a sound | Tiering, thinning, density limits, "no anchor, no sound" |
| User edits animations in preview but sounds stay put | Cues store `eventId + offsetSec`, times are recomputed |

## 2. Data flow

```
voice.wav + words.json (edit timeline) + cuts + motion events (timeline.json) + Director beat plan
   -> sfxPlanner: LLM call with SKILL.md (+ the chosen palette rows of the catalog)  -> cuesheet.json
   -> sfx_tool lint (retry the LLM with the error list, max 2)                       -> clean cuesheet
   -> resolve clips: kit hit (cache) or ElevenLabs generate                          -> clips/*.mp3
   -> sfx_tool mix  (trim, anchor onset/peak, level, duck, headroom)                 -> sfx.wav + sfx.report.json
   -> overlayCompositor / renderExportRouter: mux voice + sfx.wav, -14 LUFS loudnorm
```
The Director's `sfx` field is a **hint**. The planner may drop or change it; the animation events decide timing.

### events.json (build it from timeline.json)
```json
[
  {"id":"m_hl01","type":"textPop","tIn":1.20,"tPeak":1.35,"tOut":2.60,"label":"headline"},
  {"id":"m_stat02","type":"statReveal","tIn":6.00,"tPeak":6.40,"tOut":8.00},
  {"id":"cut_03","type":"cut","t":8.40},
  {"id":"w_17","type":"emphasisWord","t":10.12,"label":"never"}
]
```
Types the planner should expect: `cut`, `sceneEnter`, `sceneExit`, `textPop`, `highlight`, `iconPop`, `statReveal`, `counter`, `chartDraw`, `listItem`, `heroScene`, `logo`, `emphasisWord`. Times are seconds on the **final** edit timeline.

### words.json
```json
[{"w":"stop","s":0.31,"e":0.58},{"w":"scrolling","s":0.62,"e":1.20}]
```

## 2b. Animation pipelines (story / environment animations up to 30 s)

Same flow, three differences: (1) `mode:"animation"`, (2) the planner gets a **scene list with an environment per scene** and a **layer** for every cue (`bed`, `action`, `accent`), (3) the voice track is optional.
```
storyboard scenes + animation events manifest + (voiceover words) + template style
   -> planner (SKILL.md + references/animation-layers.md) -> cuesheet.json (beds + actions + accents)
   -> lint -> resolve clips (bed kit / foley kit / generate) -> mix -> sfx.wav -> mux
```
Wire it into `sfxDirector.js` (Edits/Motion code reels, Image Story reels, Product Ad and micro-drama clips): replace "one sound per event" with this planner, keep your 25 s per-cue timeout, 90 s job cap and skip-on-fail per cue. **Beds first**: they are cached per environment, so most of the cost and latency disappears after the first few videos. For generated code animations, require the animation to export an `events` manifest (see animation-layers.md section 10) and feed it to the planner as `events.json`.

## 3. Cue sheet schema

```json
{
  "fps": 30,
  "durationSec": 42.5,
  "palette": "Glass & Air",
  "scene": {"genre":"educational","energy":3,"hook":"cold-open hit before first word","notes":"one line"},
  "duckDb": 14,
  "cues": [
    {
      "id": "c01",
      "eventId": "m_hl01",
      "offsetSec": 0,
      "tSec": 1.20,
      "tier": "B",
      "category": "text_pop",
      "anchor": "onset",
      "sourceTag": "glass-bubble",
      "prompt": "a tiny soap bubble popping on glass, no reverb tail, isolated sound effect, no music, no speech, no background noise, dry, starts immediately",
      "model": "eleven_text_to_sound_v3",
      "durationSec": 0.5,
      "promptInfluence": 0.55,
      "file": "kit/glass-air/text_pop_02.mp3",
      "gainDb": -20,
      "hpfHz": 120,
      "maxLenSec": 0.25,
      "fadeOutSec": 0.05,
      "leadSec": 0,
      "reason": "headline appears right as the hook sentence lands"
    }
  ]
}
```
- `tSec` = event time (+ `offsetSec`). It is derived, never invented. For `anchor: "peak"` use the event's `tPeak` (or the cut time).
- `anchor`: `onset` (first transient lands on `tSec`) or `peak` (loudest point lands on `tSec`).
- `category` values the lint knows: `opener_hit`, `opener_riser`, `riser`, `impact`, `drop`, `braam`, `transition_whoosh`, `tick`, `micro_tick`, `text_pop`, `list_tick`, `ui_tap`, `sparkle`, `air_breath`, `ending_button`, `ending_tail`. Any other category is allowed and treated as "normal".
- Free cues (no `eventId`) are allowed only for `opener_hit`, `opener_riser`, `ending_button`, `ending_tail`.
- `leadSec` nudges the hit relative to the visual (default 0). Keep within −0.04 to +0.04.
- Every cue needs a one-line `reason`. If the planner can't write one, delete the cue.
- Animation mode adds `layer` (`bed` | `action` | `accent`) to every cue; beds use `startSec`/`endSec`/`sceneId`/`loopXfadeSec` instead of `tSec`/`anchor`. Full fields and an example are in `animation-layers.md` section 10. Talking-head cues without a `layer` are treated as `accent`.

Gemini/Argon `responseSchema`: make `cues` an array of objects with the fields above (`id`, `tSec`, `tier`, `category`, `anchor`, `prompt`, `durationSec`, `gainDb`, `reason` required; `eventId` required unless the category is free). Strict JSON output also covers the build-list item "strict responseSchema for EDL + beat plan".

## 4. Planner prompt (what to send the LLM)

System: the body of SKILL.md plus only the catalog rows of the chosen palette and the functions needed (keeps tokens low).
User message:
```
Palette hint (optional): <template/style>
Voice words: <words.json>
Events:      <events.json>
Director beats (hints only): <beat plan>
Return ONLY the cue sheet JSON. Run the Step 9 self-check mentally before answering.
```
Two-stage option if quality matters more than speed: call 1 = scene understanding + palette + thinned event table; call 2 = cues. Both fit inside the existing Argon latency budget since the planner runs in parallel with preview rendering.

## 5. ElevenLabs call (Node)

```js
// POST https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128
export async function generateSfx({ text, durationSec, promptInfluence = 0.5,
                                   model = process.env.ELEVEN_SFX_MODEL || 'eleven_text_to_sound_v3' }) {
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      duration_seconds: Math.max(0.5, Math.min(30, durationSec)),
      prompt_influence: promptInfluence,
      model_id: model,
    }),
    signal: AbortSignal.timeout(25_000),   // keeps your 25 s/cue cap
  });
  if (!res.ok) throw new Error(`sfx ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return Buffer.from(await res.arrayBuffer());   // mp3
}
```
Notes from the API reference: default model is `eleven_text_to_sound_v2` and it is deprecated (removal announced for 1 March 2027), so pass the v3 id explicitly and keep it in an env var; `loop` is only supported on v2; `prompt_influence` defaults to 0.3 (higher = closer to the prompt, less variation); duration is billed per second when you set it, so ask for what you need (+50 % for trimming), not 30 s. The docs list a 0.5 s minimum on the endpoint reference and 0.1 s in the overview, so request ≥ 0.5 s and let the mixer trim.

## 6. Kit, cache, failure policy

- **Cache key** = sha1(`model|durationSec|promptInfluence|prompt`). Store as `clips/<hash>.mp3` or in R2 under `sfx-cache/`. Cache hit = zero cost, zero latency.
- **Kit first**: look for `kit/<palette>/<function>_<nn>.mp3` before generating. Generate missing kit items in the background after the video is delivered so the next one is instant.
- **Parallelism**: generate cues concurrently (3–5 at a time), per-cue timeout 25 s, job cap 90 s (your current numbers are fine).
- **Failure policy**: on a failed or silent clip, retry once with `promptInfluence + 0.15`; if it still fails, use a **same-category** clip from the kit or the Earshot CC0 fallback; if there is none, **drop the cue**. Never substitute a different category and never place a random sound.
- **Silent or broken output**: the mixer marks it `skipped` in the report. Treat that as a normal outcome, not a job failure.

## 7. Align + mix

```
python scripts/sfx_tool.py lint cuesheet.json --words words.json --events events.json
python scripts/sfx_tool.py mix  cuesheet.json --voice voice.wav --clips ./clips --out sfx.wav --words words.json --preview preview.wav
```
What `mix` does per cue: decode (+ optional high-pass) → find first transient (≈ −18 dB under the clip's peak) → trim silence before it → anchor `onset` or `peak` → fades (3 ms in; out only *after* the anchor so risers keep their climax) → set level to `gainDb` → place so the anchor sits on `tSec + leadSec`. If a cue would start before 0 the head is cut and the anchor is kept (the hit never moves). The bus is ducked from the voice envelope (−`duckDb` while speaking, 8 ms attack, 180 ms release), peak-limited to ≥ 1 dB headroom, and written as stereo 48 kHz 16-bit.

Outputs: `sfx.wav`, `sfx.report.json` (`cues[]` with `layer`, `hitAtSec`, `clipStartSec`, `clipEndSec`, `speechOverlapMs`, and a `summary` with `layers` counts, `maxSpotOverVoiceDb`, `bedOverVoiceDb` and a verdict). `--voice` and `--words` are optional; without a voice track nothing is ducked. `hitAtSec` must equal `tSec + leadSec` to the millisecond; if not, something upstream is wrong.

This replaces the "SFX first-transient alignment" item on the Pipeline B build list. If you port it to JS inside sfxPlanner.js, keep the same rules (threshold 12 % of peak for onset, 20 ms smoothing for peak, fade-out after the anchor only).

Export: mux `voice` + `sfx.wav` in ffmpeg with the voice untouched, SFX bus already ducked, then `loudnorm=I=-14:TP=-1.5:LRA=11` on the final mix, as already planned.

## 8. Editing sync (preview → timeline.json)

- Store `eventId` and `offsetSec` for every cue. When the user drags an overlay in the preview, update the event's times, then recompute `tSec = eventTime(anchor) + offsetSec` for each dependent cue and re-run lint + mix with the cached clips (no new generation).
- When an overlay is deleted, delete its cues. When a cue is moved by hand, store the new `offsetSec` against the same `eventId`.
- Emit `eventId` in the preview so a moved SFX cue maps back to its event.

## 9. QA gates (fail the SFX stage softly, never the whole job)

1. Lint: zero errors.
2. Report: every `hitAtSec` within 1 ms of `tSec + leadSec`.
3. `summary.maxSpotOverVoiceDb` ≤ −10 and `summary.bedOverVoiceDb` between −10 and −30 (they measure level only; the lint rules handle masking policy).
4. Density: ≤ 0.35 cues/s overall, ≤ 4 cues in any 5 s window, ≤ 3 tier-S cues.
5. At least 40 % of the video duration has no SFX playing.
6. If any gate fails after two repair attempts, ship the video with the cues that did pass and log which were dropped.

Animation mode adds: every scene covered ≥ 90 % by one bed, never more than 3 layers sounding at once (1 bed + 2 spots), ≤ 2 beds overlapping (only during a crossfade), 2–4 actions and ≤ 2 accents per scene, spot density ≤ 0.5/s, duration ≤ 30 s.

Test it once end-to-end with a 20-second talking-head sample (1 opener, 2 cuts, 3 text pops, 1 stat reveal, 1 ending) and a 30-second 3-scene animation (3 beds, 6 actions, 3 accents). Listen to `preview.wav`; if the voice ever feels crowded, lower `gainDb` by 4 dB on that class before touching anything else.
