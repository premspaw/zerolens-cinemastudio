# Animation mode: layered sound for story / environment animations (up to 30 s)

Contents: 1 Why it sounds flat · 2 The three layers · 3 Workflow · 4 Scene sound sheet · 5 Environment beds · 6 Action sounds · 7 Accents · 8 Generating beds with ElevenLabs · 9 Levels · 10 Cue sheet and events · 11 Template flavours · 12 Self-check

## 1. Why it sounds flat today

| symptom | cause | fix |
|---|---|---|
| "only one sound effect" | one sound per event, nothing underneath | add a **bed** under every scene, spot sounds on top |
| doesn't understand the context | sounds picked from the event name, not from the *place* and *mood* | write a scene sound sheet first (section 4) |
| sounds don't feel connected to the picture | no ambience, so every effect floats in silence | bed + pre-lap at cuts |
| random or generic sounds | generic prompts, no space or perspective in the prompt | environment + perspective + material in every prompt |
| busy and messy | too many layers | hard limit: 3 sounds at once |

## 2. The three layers (simple, basic, clearly audible)

| layer | job | how many | level (no VO / with VO) |
|---|---|---|---|
| **BED** | the place: continuous environment sound | exactly 1 per scene (crossfaded at cuts) | −24 / −28 dB RMS (VO ducks it 6 dB) |
| **ACTION** | what visibly happens: steps, cloth, object, water, wind gust, creature | 2–4 per scene, only on clear actions | −12 / −18 dB peak (VO ducks 10 dB) |
| **ACCENT** | punctuation: scene transition, reveal, hero moment, ending | 0–2 per scene, ≤ 4 per 30 s | −8 / −14 dB peak (VO ducks 14 dB) |

Rules
1. **At most 3 sounds at once**: 1 bed + 2 spot sounds. Lint enforces it.
2. **Noticeable test**: each layer must be clearly audible on its own, and removing it must be noticed. If it wouldn't be missed, delete it.
3. **One leader at a time**: at the main story beat, one layer is 4–6 dB above the rest (usually the action or the accent). The others stay under it.
4. **Only what we see or clearly feel.** Action sounds follow things visible on screen. Off-screen sound belongs in the bed.
5. **Beds carry continuity**, spot sounds carry causality. A bed never contains one-off events (a bird call every 4 s would repeat obviously when the bed loops).
6. **Simple beats rich**: one good bed and three well-timed actions beat ten layers.

Budget for a 30 s animation with 3–4 scenes: 3–4 beds, 8–14 action cues, 2–4 accents. Spot density ≤ 0.5 per second.

## 3. Workflow

1. **Read** the scene list (storyboard), environment per scene, voiceover words (if any), animation events with times, template style.
2. **Sound sheet** per scene (section 4): place, time of day, weather, space size, mood, main subject and action, camera.
3. **Choose layers** per scene: one bed from section 5, 2–4 actions from section 6 attached to real events, accents from the main catalog (transitions, risers, impacts, endings) only at scene changes and the hero beat.
4. **Shape the 30 s arc**: quiet open (bed only for the first 0.5–1 s), build toward the payoff (slightly more actions, bed +2 dB), clear payoff accent, then a tail (bed fades out over 1–1.5 s). Don't spend the loudest accent early.
5. **Scene changes with pre-lap**: the next bed starts **0.3 s before** the cut and fades in over 0.5 s; the old bed runs **0.4 s after** the cut and fades out over 0.6 s. One accent (whoosh, hit or swell) on the cut frame, never both a big whoosh and a big hit.
6. **Voiceover present**: keep actions and accents off key words where possible, nothing but the bed under emotional lines, no risers over speech. **No voiceover**: the sound carries the story, so use the no-VO levels and let accents breathe.
7. **Write the cue sheet**, `lint`, generate, `mix` (see integration reference).

## 4. Scene sound sheet (write it before any prompt)

```
scene s2 | 10.0–20.0 s | env: cave | time: n/a | weather: none
space: large stone cavern, long damp reverb | mood: tense, curious | camera: slow push-in
subject: small fox walking; main action: paw steps, water drip, stone echo
perspective: medium shot -> bed present, steps close but soft
bed: cave-dripping | actions: paw steps on wet stone x3, one distinct drip, tiny rock skitter | accent: none (transition in only)
```
Perspective rules: wide establishing shot → bed louder, actions few and "distant"; close-up → bed lower, actions "close-mic, detailed". Scale: big things low-pitched with long decay, small things high with short decay. Material: hard surfaces bright and short, soft surfaces dull and quiet.
Mood → bed density: tense = low drone + sparse; joyful = open air + light movement; sad = rain/wind, very sparse; epic = wide wind + deep rumble; cozy = warm room tone + small domestic details.
Camera: fast pan/whip → soft matched sweep; slow push-in → +2 dB bed swell or no sound; gentle moves get nothing.

## 5. Environment beds

Bed prompt = `continuous [environment] ambience, [2–3 steady elements], steady texture, no distinct one-off sounds, no music, no speech, [space/perspective], seamless` (the generic suffix still applies). Use the slug in `events.env` and in the kit path.

| slug | bed prompt core | typical action cues |
|---|---|---|
| forest-day | gentle forest ambience, leaves rustling in a light breeze, distant soft birdsong texture | footsteps on leaves, twig snap, branch brush |
| forest-night | night forest, crickets, faint wind in trees, deep calm | owl hoot (single), footsteps, rustle |
| mountain-wind | wide mountain wind, thin high air, empty distance | gust, loose stones, cloth flap |
| snow-field | quiet snowy landscape, soft low wind, muffled stillness | boots crunching snow, snow shaking off, breath |
| desert | dry desert wind, fine sand hiss, wide emptiness | sand footsteps, cloth flap, small rock tumble |
| beach-shore | steady ocean waves washing on sand, distant gulls texture | splash, wet footsteps, wave crash accent |
| river-stream | clear river flowing over stones, gentle water texture | pebble toss, splash, paddle |
| rain-light | soft steady rain on leaves and ground | raindrops on umbrella, puddle splash, thunder far |
| storm | heavy rain, rolling distant thunder bed, gusting wind | thunder crack, door slam, wind gust |
| city-street | busy city street, distant traffic hum, soft crowd murmur | car pass, horn (distant, single), footsteps on pavement |
| night-city | quiet city at night, far traffic hum, faint electric buzz | footsteps, neon buzz flicker, car pass |
| village-morning | quiet village morning, distant roosters texture, soft breeze, faint activity | cart wheels, door latch, water bucket |
| market | busy open market murmur, indistinct crowd, soft clatter | coin clink, cloth rustle, basket set down |
| cafe | cozy cafe room tone, low murmur, faint cups | cup on saucer, spoon stir, door bell |
| home-living | quiet living room tone, faint fridge hum, soft clock | door latch, sofa sit, page turn |
| kitchen | warm kitchen room tone, faint stove hum | knife chop, pan sizzle, tap water |
| office | quiet office, air conditioning hush, faint keyboard far away | keyboard burst, chair roll, phone buzz |
| classroom | quiet classroom, faint murmur, ceiling fan | chalk, page turn, chair scrape |
| temple-hall | large stone temple hall, soft low air, faint distant bell resonance | footsteps echo, incense, bell tap |
| cave-dripping | damp cavern, slow distant drips, low stone air | paw/boot steps on wet stone, rock skitter, echo |
| library | hushed library, soft air, faint paper | page turn, book set, footsteps on wood |
| space-ship | low spaceship interior hum, soft electronic pulse, air vents | door hiss, console blip, thruster |
| space-void | near-silence with a very faint deep drone | suit breath, tiny metal tick, comm blip |
| underwater | muffled underwater ambience, gentle bubbles, low pressure hum | bubble stream, swimmer stroke, whale low call |
| battlefield-distant | wide windy field, far-off muffled drums texture | armor clink, horse snort, banner flap |
| fantasy-glow | soft magical air, faint shimmering tone, gentle breeze | spell sparkle, energy hum, crystal ping |
| sunrise-ridge | calm dawn ridge, light wind, tiny early birds texture | footstep on rock, cloth flap, sun-glint shimmer |
| sunset-calm | warm evening air, low breeze, faint insects | footsteps, gentle wave, crickets begin |

Time-of-day and weather modifiers: dawn = birds start, wind light; noon = insects, bright air; dusk = crickets, lower density; night = sparse, wider space, low frequency. Rain/wind/snow can be layered **inside the bed prompt** (one generation), not as extra layers.
Indoor/outdoor: outdoors = wide and open; indoors = close, room tone first, and match reverb (small dry room vs large stone hall).

## 6. Action sounds (prompt cores; add the suffix)

- **Footsteps** by surface: soft leaves / wet stone / wooden floor / snow crunch / gravel / sand / tile / metal grating. Say the count and spacing: "three slow footsteps on wet stone, close". Vary each step (2 variants, alternate).
- **Cloth and body**: robe flapping in wind, cloak whip, backpack strap rustle, quick inhale, soft sigh, hand brushing fabric.
- **Hands and objects**: door latch, wooden door creak, key in lock, book set on table, coins in palm, cup set down, pebble toss, rope pull, match strike, lantern click.
- **Water**: splash small / large, droplet into a pool, pour, paddle stroke, wet cloth wring, wave slap.
- **Fire and light**: match flare, torch whoosh (soft), campfire crackle burst, spark fizz, lantern glow hum.
- **Wind and weather spot**: single gust through trees, sudden thunder crack (far), snow slide, ice crack.
- **Creatures** (match scale): small bird flap and chirp, fox yip, wolf howl (single, far), horse snort, large creature low rumble-growl, insect wing buzz, cat paw steps.
- **Movement through space**: bird fly-by, arrow pass, leaf flutter fall, rock tumble, avalanche rumble short, cart wheels.
- **Fantasy and magic**: spell cast sparkle, energy charge hum, crystal ping, portal swirl, glowing orb pulse, transformation shimmer.
- **Sci-fi and tech**: door hiss open, console blip, holographic flicker, thruster burn, scanner sweep, servo whirr.
- **Vehicles**: car pass (distant), engine start, train pass with rail clack, boat creak, bike bell.
- **Emotion beats**: heartbeat pair (fear), soft inhale (surprise), single warm chime (hope), low drone swell (dread). Keep them very quiet.

## 7. Accents in animation

Take them from `sfx-catalog.md` (B transitions, C risers, D impacts, L endings) but use fewer and softer: one per scene change, one hero beat (the reveal or climax), one ending. The ending: bed fades out over 1–1.5 s; optional soft resolve tail on the last visual beat. Prefer source-based whoosh replacements that match the scene (cloth whip for fabric stories, air gust for nature, tape slide for retro).

## 8. Generating beds with ElevenLabs

- SFX v3 returns up to 30 s per generation. `loop` is a v2-only parameter and v2 is deprecated, so **generate 8–12 s and let the mixer loop it** with a 1 s equal-power crossfade (`loopXfadeSec`). A scene longer than the clip just repeats it seamlessly. Beds with one-off events reveal the loop, so keep the prompt steady.
- Beds are the expensive part (billed per second). Build a **bed kit** once per environment: `kit/beds/<slug>_01.mp3` (+ `_02` variant), then reuse. Only generate a custom bed for an environment not in the kit.
- Duration for a bed: 10 s, `prompt_influence` 0.4. For action cues: 0.5–1.5 s, 0.5. For accents: see main catalog.
- Spot sounds use the same trimming and anchoring as in talking-head mode.

## 9. Levels and ducking (mixer defaults)

| | no voiceover | with voiceover |
|---|---|---|
| bed (RMS) | −24 dB | −28 dB, ducked 6 dB while speaking (slow 60 ms / 450 ms) |
| action (peak) | −12 dB | −18 dB, ducked 10 dB |
| accent (peak) | −8 dB | −14 dB (hero hit −16), ducked 14 dB |
| leader boost | +4 to +6 dB for the one layer leading at the main beat | same, but keep ≤ −12 relative to voice |

Override in the sheet with `duckBedDb`, `duckActionDb`, `duckDb`. The report's `bedOverVoiceDb` should land between −10 and −30 (audible but not masking); `maxSpotOverVoiceDb` must stay ≤ −10.

## 10. Cue sheet and events (animation mode)

events.json adds scenes and uses real animation events:
```json
[
  {"id":"s1","type":"scene","tIn":0,"tOut":10,"env":"forest-day"},
  {"id":"a1","type":"action","tIn":2.0,"tPeak":2.2,"tOut":3.0,"label":"fox steps"},
  {"id":"cut1","type":"cut","t":10.0},
  {"id":"hero","type":"heroScene","tIn":27.0,"tPeak":27.4,"tOut":29.5}
]
```
cuesheet.json:
```json
{"mode":"animation","fps":30,"durationSec":30,"palette":"Organic Foley","cues":[
 {"id":"b1","layer":"bed","sceneId":"s1","file":"kit/beds/forest-day_01.mp3","startSec":0,"endSec":10.4,
  "gainDb":-28,"fadeInSec":0.5,"fadeOutSec":0.6,"loopXfadeSec":1.0,"reason":"forest scene bed"},
 {"id":"f1","layer":"action","eventId":"a1","tSec":2.0,"tier":"B","category":"foley","anchor":"onset",
  "file":"kit/foley/step-leaves_02.mp3","gainDb":-18,"durationSec":0.5,"reason":"fox's first step"},
 {"id":"x1","layer":"accent","eventId":"cut1","tSec":10.0,"tier":"A","category":"transition_whoosh","anchor":"peak",
  "file":"kit/glass-air/cloth-whip_01.mp3","gainDb":-14,"durationSec":1.0,"maxLenSec":0.7,"reason":"forest to cave"}
]}
```
Bed fields: `layer:"bed"`, `startSec`, `endSec` (include pre-lap and tail), `gainDb` is **RMS**; spot `gainDb` is **peak**.

**Make the animation emit its events.** For code-generated animations (React/three.js) and storyboard animations, add one requirement to the generation contract: the animation must export a manifest `events = [{id,type,tIn,tPeak,tOut,label}]` for every visible action (character moves, object appears, camera move, scene enter/exit). The planner reads that manifest, so action sounds hit the real frames instead of guessed times. Without it, only scene boundaries and voiceover words are reliable, and action sounds should be limited to scene starts and the hero beat.

## 11. Template flavours

| template look | palette | layer character |
|---|---|---|
| clay / claymation | Organic Foley | tactile, soft: squishes, wood and ceramic taps; warm room beds |
| toon / cartoon 3D | Liquid & Rubber | bouncy pops and boings, bright light beds, playful accents |
| anime | Anime Impact | sharper accents, wind and speed lines, strong hero hit, quiet beds |
| cinematic / realistic | Cinematic Low | deep wide beds, very few actions, one big accent |
| storybook / flat motion graphics | Glass & Air or Analog Tape & Paper | gentle beds, paper and glass details, soft transitions |
| sci-fi / futuristic | Digital Glitch or Kinetic Synth | machine hum beds, UI blips, scanner sweeps |

## 12. Self-check
- Every scene has a bed; beds cross at cuts with pre-lap.
- Never more than 3 sounds at once; every spot cue has an `eventId` and a `reason`.
- 2–4 actions per scene, ≤ 2 accents per scene, ≤ 4 per 30 s.
- Prompts include environment, space and perspective; no stock phrases.
- Hero beat has a clear leader sound; ending fades out over 1–1.5 s.
- `lint` passes, `mix` report: `hitAtSec` = `tSec`, `maxSpotOverVoiceDb` ≤ −10, `bedOverVoiceDb` in −10..−30.
