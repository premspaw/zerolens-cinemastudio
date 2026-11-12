# Pipeline A — Create (script | audio | topic | link → reel)

One deterministic pipeline. AI proposes; code validates, times, renders and
verifies. No stage may pass unvalidated AI output to the next stage.

## 1. Flow

```
USER INPUT (script | audio | topic | link)
      │
 [A0] Normalize ──────── code: transcribe audio (word timestamps), fetch link, detect language
      │
 [A1] Analyzer (Wonder) ─ AI : AnalysisJSON  (facts, beats, number, keywords, hero idea, mood)
      │
 [A2] Fact check ──────── code+AI: every figure has a source; drop what has none
      │
 [A3] Planner ─────────── code: palette, template pick (5/10/15 s+), timing from word timestamps,
      │                          Storyboard JSON + cue sheet, strict schema validation
      │
 [A4] Code gen (Spark) ── code: fills the locked template for the format with storyboard
      │                          + hero choice (no free-form layout/code)
      │
 [A5] Static checks ───── code: lint code contract, headless dry-run, zero console
      │                          errors, zero network
      │
 [A6] Render ──────────── code: frame loop calls renderFrame(t) → frames → video
      │
 [A7] Sound ───────────── code: cue sheet → SFX + ambience + bed (+ VO ducking) → mix
      │
 [A8] Mux ─────────────── FFmpeg: video + mix → mp4 (loudness-normalized)
      │
 [A9] QA loop ─────────── code metrics + vision review → issues → patch (A4 or A3)
      │                          → back to A5. Max 3 rounds
      │
 [A10] Deliver ────────── mp4, storyboard.json, captions.srt, thumbnail;
                               store; charge credits once, on success
```

## 2. Contracts between stages

- **AnalysisJSON** `{facts[], beats[], keyNumber, keywords[], heroIdea, mood}` —
  the only output of A1. A2 annotates every fact/figure with a source or drops it.
- **Storyboard** `{title, duration, format, theme, beats[], analysis, claims[],
  timeline, cueSheet, captionsSrt}` — beats are contiguous, start at 0 and end
  at `duration`. `timeline` is the ONE clock shared by animation, voice and SFX:
  `{duration, fps: 30, beats: [{id, start, end}]}`. Voice re-timing must be
  written back into the timeline before A4/A7 run.
- **Cue sheet** `cueSheet[]` `{time, beatId, kind, soundId, query, gainDb, reason}`
  covers SFX, ambience and bed cues for every beat.
- **Template code** is produced only by the locked template engine
  (`buildPipelineATemplateCode`). It must be a pure function of `currentTime`:
  no `Math.random`, `Date.now`, `performance.now`, timers,
  `requestAnimationFrame`, `fetch`, CSS keyframe animation, placeholders or
  unsupported imports. `sparkCodeContractError` enforces this before render.

## 3. Validation gates (code, not prompts)

- A0: word timestamps must come from the transcriber (segment/word timings);
  evenly-spread words are labelled estimates and are never a timing source.
- A1→A3: unparseable Wonder JSON is an error, never silently fabricated.
- A2: numeric claims not present in the user input (or a cited source) are
  removed from on-screen text and recorded in `claims[]` as `unsupported`.
- A4/A5: generated code must pass `sparkCodeSyntaxError` +
  `sparkCodeContractError`; the QA gate (`runPipelineAQA`) must pass on
  timeline contiguity, cue coverage, captions, claims and template theme.

## 4. Sound

Cue sheet → Earshot SFX (seeded per cue, reproducible) + ambience/bed →
FFmpeg mix: voice at unity, SFX/bed side-chain ducked under voice,
two-stage loudness target −14 LUFS / −1 dBTP (`loudnorm`) in `/mux-export-audio`.

## 5. Determinism

Same storyboard → same frames → same mix. Template code is pure in
`currentTime`; export renders frame `f` at `t = f / fps` (30 fps everywhere);
Earshot cues use a seed derived from sound id + cue time; QA compares
storyboard hash across rounds.

## 6. QA & delivery

`runPipelineAQA` checks: timeline, beats, code contract, cue-sheet coverage,
captions, unsupported claims, theme lock. Failures patch A3 (timing/content)
or A4 (visuals) and re-run, max 3 rounds. Delivery bundle: MP4 (R2),
storyboard JSON (in the generation response), captions SRT, cue sheet.
Credits are charged exactly once — on successful export, never before render.
