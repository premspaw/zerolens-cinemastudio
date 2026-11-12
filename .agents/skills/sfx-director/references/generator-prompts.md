# Generator prompts and sourcing

Contents: 1. The prompt formula · 2. One-shot examples · 3. Ambience and loop examples · 4. Video-model AUDIO blocks (Veo, Seedance, Kling) · 5. Library search terms · 6. Common mistakes

## 1. The prompt formula
`[sound source] + [action / material] + [space] + [distance / perspective] + [length / character] + [exclusions]`

- Name the **source and the action** first ("brass temple bell struck once").
- Add **material and weight** ("heavy", "thin", "wet", "wooden").
- Add **space** ("large stone hall", "small tiled room", "open field").
- Add **perspective** ("close-miked", "far away", "muffled behind a wall").
- Add **length and shape** ("single hit, 2 seconds", "seamless 10-second loop", "slow fade out").
- Finish with **exclusions**: "no music, no voices, no background noise" (for isolated one-shots).
- One sound per prompt. For layered results, generate layers separately and mix them.
- Generate 3 to 4 variants of any repeated sound; pick the best, or use different ones across repeats.
- Most SFX generators have a duration setting (commonly 0.5 to 22 s) and a "prompt influence" slider; use higher influence when the sound must match the words exactly.

## 2. One-shot examples
- Heavy teak wooden door slamming shut in a large stone hall, deep thud, long dark echo, close perspective, single hit, 2 seconds, no music.
- Brass temple bell struck once, bright metallic shimmer, long gentle decay, far away, quiet, 6 seconds.
- Small child's bare feet walking on dry earth, soft slaps, slow pace, 5 steps, close, no voices.
- Leather shoes on polished marble, slow confident steps, echo in a large hall, 6 steps.
- Hand sliding an old paper manuscript across a wooden desk, soft dry rustle, intimate close, 2 seconds.
- Stone sculpture crack and crumble, short, dusty, mid-distance.
- Large metal gate opening with a long rusty creak and a final clang, outdoors.
- Arrow flying past the camera, fast thin whoosh, left to right, 0.8 seconds.
- Sudden low cinematic impact with sub bass tail, dark, 3 seconds, no melody.
- Magical golden shimmer swelling upward, glassy chimes, bright, 3 seconds, no voices.
- Steel plate set down on a wooden table, bright clink, small room, close.
- Cat jumping onto a wooden table, soft thud, claws tick, quick, 1 second. (comedy scale-shift shots: "giant" version = slower, deeper, with long rumble tail)
- Water bottle cap twisting open, plastic crack, hiss, close, 1 second.
- Tiny toy motorcycle engine revving, high-pitched buzzy, accelerating away, 3 seconds.
- Conch shell blown once, deep resonant, rising slightly, hall echo, 4 seconds.
- Glass bottle clink and rolling on a tile floor, short, mid-distance.

## 3. Ambience and loop examples
Ask for loops explicitly and test the seam; crossfade in the mixer if needed.
- Quiet night in a south Indian small town, crickets, faint distant dog barks, light breeze, no voices, seamless 15-second loop.
- Busy Bengaluru street at midday, layered two-wheeler engines, distant horns, auto-rickshaw idle, shop murmur, seamless 20-second loop, no clear speech.
- Peaceful temple courtyard morning, birds, soft distant bell, faint chant murmur far away, no clear words, seamless loop.
- Metro station platform, echoing hall, distant announcement tone without speech, crowd murmur, air-brake hiss in the background, seamless loop.
- Dense Western Ghats forest at dawn, cicadas, birds, distant stream, mist hush, seamless loop.
- Heavy monsoon rain on tin roof with gutter water, steady, seamless 20-second loop.
- Dark empty room, low sub drone, faint air, occasional creak far away, unsettling, seamless loop.
- Quiet bedroom, ceiling fan hum, soft night air, faint distant traffic, seamless loop.

## 4. Video-model AUDIO blocks (Veo 3-class, Seedance, Kling, Omni-class models)
These models can generate sound together with the picture. Treat it as a draft layer. The block goes **after** the visual prompt:

```
AUDIO: [ambience in one line]. [0-2s: key sound]. [2-4s: key sound]. [end: closing sound or silence].
Mix: [what is prominent / what is far]. No background music. No dialogue unless specified.
```

Example:
```
AUDIO: Quiet night ambience with crickets and a light breeze. Slow bare footsteps on dry earth from 1s. A single distant temple bell at 3s. Soft wooden door creak at 5.5s as warm light spills out.
Mix: footsteps close, bell far with long tail, ambience low. No background music. No dialogue.
```

Tips:
- Spell out **what must not be heard** (music, speech, laugh tracks, crowd cheering); models add them by default.
- Give **timings** only for 2 to 4 important sounds; more will be ignored or scrambled.
- If the shot has spoken lines, put the exact line in the dialogue section of the prompt and keep SFX descriptions short so dialogue stays clear.
- Generated audio often drifts out of sync or repeats; keep a clean version of the clip so you can strip the audio and rebuild it with the mixer.
- When stitching clips, generate each clip's ambience with identical wording ("same night ambience") for continuity, or replace all ambience with one continuous bed.

## 5. Library search terms and sources
Searching works best with 2 to 4 concrete words and a perspective, e.g. `door wood heavy slam interior`, `footsteps gravel slow`, `temple bell india`, `auto rickshaw idle`, `metro door beep`, `rain tin roof`, `crowd murmur indoor`, `fire crackle campfire`.
- Free with account / filters: Freesound (check licence per file: CC0 and CC-BY are usable commercially, CC-BY needs credit; avoid NC for commercial work), Pixabay audio, Zapsplat (free tier needs credit), BBC Sound Effects (personal / educational terms only).
- Paid: Epidemic Sound, Artlist, Soundsnap, Pro Sound Effects, Boom Library.
- Always keep a note of the file's licence and source in the cue sheet's description field.

## 6. Common mistakes
- Asking for "a scene" ("busy market with a man shouting and a dog and music") in one prompt; split by layer.
- Forgetting "no music, no voices"; the generator adds them.
- Describing the image instead of the sound ("a beautiful sunset"); describe what you would hear.
- Ignoring space; a dry sample in a cave scene gives away that it was added later. Add reverb in the mixer (`reverb` for synth cues) or request the space in the prompt.
- Using the first result for repeated sounds; generate variants.
