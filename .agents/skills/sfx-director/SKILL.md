---
name: sfx-director
description: Plans and generates context-aware, layered sound effects for talking-head videos, reels, UGC and motion-graphics edits (Pipeline B) AND for story/environment animations up to 30 s (with or without voiceover), using ElevenLabs SFX. Reads the script, word timestamps, scene list, cuts and real animation events, then decides which sounds to make, how many layers (environment bed + action sounds + accents), where they land and how loud, so effects hit the animation, fit the place and never fight the voice. Includes a sound catalog, an environment-bed library and a lint + align + mix tool. Use whenever the user mentions sound effects, SFX, sound design, ambience, foley, layers of sound, whoosh, riser, tick, ElevenLabs sound generation, sfxPlanner, sfxDirector, cue sheet, "sounds not matching the animation", "only one sound effect", "sound lacks context", "overlapping the speaker", or asks to add or improve audio for any animation, story reel or edited video, even if they never say "skill".
---

# SFX Director

Sound design for two kinds of video. **Talking-head edits:** the speaker is the star and sound effects punctuate the *edit* (cuts, animations, reveals). **Story / environment animations:** the place and the actions carry the sound, built as a few simple layers. In both, nothing is placed randomly.

**Division of labour (Pipeline B and the animation pipelines)**
- The Director decides what each beat or scene *means*.
- The motion / animation stage decides what *moves* and when (the events).
- **This skill decides what each scene and movement *sounds* like, where it lands, and how loud.**

## Pick the mode first

| mode | video | what carries the sound | read |
|---|---|---|---|
| **Talking head** (`"mode":"talking-head"`, default) | a person speaks to camera, edited with cuts and motion graphics | the voice; SFX only punctuate cuts and animations | this file |
| **Animation** (`"mode":"animation"`) | story / environment animation, up to 30 s, with or without voiceover | **three layers**: environment bed + action sounds + accents | this file for the laws, then **`references/animation-layers.md`** for the whole method |

Not sure? A person on camera = talking head. Characters, places, objects moving = animation. If both (a talking head with a long animated hero scene), use talking-head mode and treat the hero scene with the animation-mode rules for its duration only.

## The laws (never break these)

1. **No anchor, no sound.** Every cue is tied to one real event: a cut, an animation start/peak, a text/graphic reveal, or an emphasis word. Cue time comes from the event, never from guesswork or from "it feels like a good spot".
2. **Hit on the frame.** The *transient* of the sound (not the start of the audio file) lands on the visual hit. ElevenLabs files often begin with silence or a slow lead-in, so align by detected onset/peak (see Alignment).
3. **The voice is protected.** Cues go in gaps, on cuts and between phrases first. If a cue must overlap speech it must be short, quiet and ducked. Risers and impacts never sit on top of speech.
4. **Fresh, not stock.** Never prompt with bare words like "whoosh", "swoosh", "cinematic riser". Describe a physical source + gesture + texture (see references/sfx-catalog.md). One palette per video so everything sounds like one kit.
5. **Silence is a sound.** Sparse beats busy. Talking head: 0.15–0.35 cues per second, emotional and punchline moments mostly bare.
6. **Animation = layers, not one sound.** Every scene gets one environment **bed** underneath, 2–4 **action** sounds on visible actions, and at most 1–2 **accents** at scene changes and the hero beat. Never more than 3 sounds at once. Each layer must be clearly audible and its absence noticed; if not, cut it.

## Workflow

### Step 1. Read the inputs
**Animation mode:** required = scene list with an environment per scene, animation events with times (or at least scene boundaries and the hero beat), duration (≤ 30 s). Optional = voiceover words, template style. Then follow `references/animation-layers.md` section 3 instead of Steps 2–5 and continue at Step 6.
**Talking-head mode:** required = word timestamps on the **final edit timeline** (after cuts/remap), cut list, motion/animation events with `tIn`/`tPeak`/`tOut`. Optional: Director beat plan (`motionIntent`, `sfx` hints), template/style, voice track.
Missing animation events? Stop and ask for them, or say the cues will be cut-and-word-anchored only. Do not invent animation times.

### Step 2. Understand the scene (write this down in 5 lines before planning)
- **Genre**: educational / motivational / storytelling / product / finance-news / humour / lifestyle / anime-style.
- **Energy 1–5** and **pace** (words per minute, average gap length).
- **Emotional arc**: hook → build → turn → payoff → CTA. Mark the turn and the payoff.
- **Hook window**: first 3 seconds. Decide the opener (Step 4).
- **Palette**: pick ONE from the catalog (Glass & Air, Analog Tape & Paper, Digital Glitch, Organic Foley, Cinematic Low, Liquid & Rubber, Kinetic Synth, Anime Impact). Lock it.

### Step 3. Build the event inventory
List every candidate event with time and importance:

| tier | meaning | examples |
|---|---|---|
| **S** signature (max 3 per video) | opener, the single biggest reveal, the ending | cold-open hit, hero 3D scene, logo/CTA end |
| **A** structural | scene/topic change | cuts between sections, big wipes |
| **B** element | meaningful on-screen thing appears | headline pop, icon, stat, chart, highlight |
| **C** micro | tiny rhythmic detail | list ticks, counter digits, caption emphasis |

Then **thin it**: drop most C events, merge fast sequences (5 bullets = one stepping tick pattern, not 5 whooshes), skip any event that lands inside a fast stretch of speech unless it is tier S/A.

### Step 4. Choose sounds by function and meaning
Look up the function in `references/sfx-catalog.md`. Rules of thumb:
- Choose by **what the viewer should feel**, then by object. A number reveal feels like *precision* (tick/lock), a contrast feels like *flip* (reverse tick/swap), a warning feels like *dry low thump*, a payoff feels like *bright resolve*.
- **Opener**: if the first word starts at ≥ 0.8 s, a short riser that resolves just before the first word is fine. If the speaker starts sooner (typical after silence trimming), use a **hit with a fast decay** or a very short inhale-swell that *ends* before the first word; never run a riser under speech.
- **Transitions**: sound travels *into* the cut, peaks on the cut frame. Match direction to motion (left swipe → pan or pitch moves the same way).
- **Repeated functions** need ≥ 3 variants and never the same file twice in a row; step pitch for lists (+2 semitones per item).
- **Sources**: do not reuse the same physical source (e.g. "silk ribbon") twice in one video for whooshes.
- **Meaning-bearing words** (numbers, "but", "never", "stop", the answer) get at most a tier C/B tick *in the micro-gap right before* the word or a stat sting from the graphic, not a sound on top of the vowel.
- Personal, vulnerable or serious lines: no hits, no whooshes. Air, a single soft sound, or nothing.

### Step 5. Place every cue (speech-safety pass)
Compute speech windows from the words (pad 40 ms). For each cue:
1. Put it on the event time (`tSec`). Anchor type: `onset` for ticks/pops/clicks, `peak` for whooshes/hits/risers (the climax lands on the event).
2. If the sound window overlaps speech:
   - tier S/A: shift the *event audio* by at most 1 frame, otherwise accept ducking but keep it under 350 ms and move the body into the nearest gap if the animation allows a lead-in;
   - tier B/C: shorten (`maxLenSec` ≤ 0.35), lower `gainDb` (−18 to −24), or delete.
3. Risers, impacts, braams, drops: **zero overlap** with speech beyond 15 % of their length. Choose a different function if the gap is too short.
4. Check the 5-second density window (≤ 4 cues) and the whole-video rate (≤ 0.35 cues/s).

### Step 6. Write prompts for ElevenLabs
Use the recipe in the catalog: `[source] + [gesture] + [texture] + [pitch/shape] + [space]` plus the safety suffix `isolated sound effect, no music, no voice, no background noise, dry, starts immediately`.
- Model: `eleven_text_to_sound_v3` (SFX v3). v2 is deprecated; make the model id configurable. `loop` is only a v2 parameter, so make beds by generating once and looping in ffmpeg.
- `duration_seconds`: request about **1.5× the length you need** (min 0.5 per the API reference), then trim. Ticks 0.5, text pops 0.5–0.8, whooshes 1.0–1.6, risers 1.5–3, impacts 1.5–2.5, ending tails 2–3.
- `prompt_influence`: 0.5–0.6 for functional sounds you want repeatable (ticks, pops), 0.3–0.4 for textured whooshes and risers.
- Cost is per second of requested duration, so **cache by hash(prompt, duration, model, influence)** and build a reusable *kit* per palette (3–6 variants per function). Generate bespoke sounds only for tier S moments.

### Step 7. Emit the cue sheet (JSON) and lint it
Output exactly the schema in `references/pipeline-b-integration.md`. Then run:

```
python scripts/sfx_tool.py lint cuesheet.json --events events.json [--words words.json]
```
Fix every ERROR (retry up to 2 times), read every WARN. Only then generate audio.

### Step 8. Align + mix
```
python scripts/sfx_tool.py mix cuesheet.json --clips ./clips --out sfx.wav [--voice voice.wav] [--words words.json] [--preview preview.wav]
```
The tool trims each file's leading silence, anchors the detected onset/peak to `tSec`, sets level, loops and crossfades beds to their scene length, ducks each layer under the voice (bed 6 dB slow, action 10 dB, accent 14 dB; no ducking without a voice track), keeps ≥ 1 dB headroom, and writes `sfx.report.json` with the real hit time, speech overlap and a summary (`maxSpotOverVoiceDb`, `bedOverVoiceDb`, verdict). Compare `hitAtSec` with `tSec` (should match to the millisecond) and read any warning.

### Step 9. Self-check before returning
- Every cue has `eventId` (or is a free opener/ending), `reason`, `anchor`, `tier`, `gainDb`.
- No riser/impact over speech. Opener resolves before the first word.
- No two adjacent identical sounds, no repeated whoosh source, one palette throughout.
- At least 40 % of the video has no SFX at all.
- Voice stays intelligible in `preview.wav` (report: `maxSpotOverVoiceDb` ≤ −10).

## Level starting points, talking-head mode (relative to speech peaks; the final export does loudnorm to about −14 LUFS). Animation levels are in `references/animation-layers.md` section 9.

| class | in a gap / on a cut | overlapping speech |
|---|---|---|
| tier S hit / opener | −8 to −12 dB | not allowed (move) |
| transition whoosh | −12 to −16 dB | −20 dB, ≤ 350 ms |
| text pop / UI tap | −16 to −20 dB | −22 to −26 dB, ≤ 250 ms |
| tick / micro | −18 to −24 dB | −24 dB, ≤ 150 ms |
| riser | −14 to −18 dB | not allowed |
| ambience bed (B-roll/hero only) | −30 dB | −34 dB |

Speech lane is about 150 Hz–4 kHz. When a cue overlaps speech prefer sounds that live below 120 Hz (soft thud) or above 5 kHz (glass tick, sparkle, air) and avoid mid-range noise, which masks consonants. High-pass non-impact cues at 100–150 Hz (`hpfHz` in the cue).

## Alignment rules (the fix for "effects don't match the animation")
- Use the **same event timeline the renderer uses** (timeline.json / the motion plan after remap), not the Director's rough beat time.
- Align by **transient**: ticks, pops, clicks → first transient on the event frame. Whooshes → loudest point on the cut frame (body leads in, tail trails out). Risers → climax on the hit/reveal frame. Impacts → onset on the hit frame.
- Whoosh for an element moving in: peak at the settle frame minus about 2 frames, and optionally a soft tick at the settle itself.
- Never shift a hit later than 2 frames or earlier than 1 frame from the visual; if it doesn't fit, move the *cue family*, not the timing.
- When the user moves an animation in the preview, recompute cue time from `eventId + offsetSec`, never store absolute times only.

## When the user only wants a list or a quick plan
Give the palette decision, the thinned event table, and the cue list (time, event, function, prompt, level). Do not generate audio or code unless asked.

## Reference files
- `references/animation-layers.md` : **animation mode**: the 3-layer model, scene sound sheet, 28 environment beds, action sound library, 30 s arc, levels, cue-sheet fields, template flavours. Read it before planning any animation.
- `references/sfx-catalog.md` : complete list of sound effect types by function (openers, transitions, risers, impacts, text, UI, data, emphasis, ticks, foley, ambience, endings), fresh prompt recipes per palette, banned stock phrases, variation rules. **Read before writing any prompt.**
- `references/pipeline-b-integration.md` : cue-sheet JSON schema, planner flow, ElevenLabs call, caching, failure policy, kit layout, edit-sync by eventId, QA gates. **Read when wiring or reviewing code.**
- `scripts/sfx_tool.py` : `lint` (anchoring, overlap, density, variety, layer budget, scene beds) and `mix` (onset/peak alignment, looped beds, per-layer ducking, report). Needs python3, numpy, ffmpeg.
