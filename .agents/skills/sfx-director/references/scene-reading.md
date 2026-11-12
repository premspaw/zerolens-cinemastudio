# Reading a scene for sound

Contents: 1. From picture to sound · 2. Physics in five lines · 3. Perspective and distance · 4. Sync rules · 5. Emotion and exaggeration · 6. Reading AI-generated or silent clips · 7. Worked example

## 1. From picture to sound
Walk the frame like a sound recordist. For every element ask: does it make sound, is it audible from the camera's position, does it matter to the story?

| What you see | Ask | Typical sound decision |
|---|---|---|
| Empty room | How big, how hard? | Room tone with matching reverb; a small carpeted room is dry and dead, a tiled bathroom rings |
| Outdoor wide | What is far away? | Layered distance: wind bed + distant traffic / birds / voices |
| Person walking | Surface, shoes, pace? | Foley steps with surface and cadence; cloth rustle quieter than steps |
| Hand touches object | Material, weight? | Small foley: wood tap, metal clink, paper slide |
| Machine / vehicle | State (idle, start, pass-by)? | Loop plus transient events; Doppler on a pass-by |
| Light / fire / magic | Is it audible? | Fire crackles; magic is invented: shimmer, hum, rising tone |
| Face close-up | Is the mood internal? | Pull the world away: ambience lowered, heartbeat / breath / drone |
| Cut to new place | What carries over? | Overlap ambience across the cut (J/L cut) or hard cut for shock |

## 2. Physics in five lines
- **Size / mass**: bigger = lower pitch, longer decay, more sub.
- **Material**: hard (metal, glass, stone) = bright, short, ringing. Soft (cloth, grass, flesh) = dull, short, no ring. Wood = mid-bright knock with a hollow body.
- **Speed**: faster motion = brighter, shorter, higher.
- **Space**: big hard space = long reverb tail (1.5 to 4 s); small soft space = almost none; outdoors = very little reverb but echoes off far surfaces.
- **Distance**: far = quieter, duller, more reverb relative to the direct sound, less detail.

## 3. Perspective and distance
Sound follows the camera, not the subject (except in deliberate subjective moments).
- **Close-up / macro**: detailed, bright, intimate; small sounds louder than life (cloth, breath, a pen).
- **Medium**: balanced foley with ambience behind.
- **Wide**: foley small and distant, ambience large; individual footsteps may vanish.
- **POV / first person**: hear the camera-owner's own body (breath, steps, cloth) with the world slightly off. For an object's or idol's POV, keep the world's sound steady and body sounds minimal.
- **Inside a head / flashback / dream**: low-pass the world (about 1.2 kHz), add slow reverb, add one sustained tone or heartbeat.

## 4. Sync rules
- Tight sync on contact frames: foot-down, door-closed, hit, splash, click.
- **Anticipation**: whooshes, risers and breath-ins start before the event (whoosh peak on the frame of crossing; riser ends on the cut or the hit).
- **Cut points**: a sound that crosses a cut ties two shots together; a sound that stops dead on a cut makes the cut feel violent.
- **Frame math**: at 24 fps one frame is 41.7 ms. Sounds up to about 2 frames late still feel right for large objects (sound travels); never place them early.
- **Loops**: ambience loops need crossfades of 0.25 s or longer; avoid distinctive events (one bird chirp) inside a loop because the repeat gives it away.
- **Repetition**: the ear spots identical repeats within seconds. Use 3 to 4 variants for steps, knocks and drips (change `--seed`).

## 5. Emotion and exaggeration
Realism is a starting point. Decide what the audience should feel and push toward it.
- **Dread**: lower pitch, sparse events, wide quiet space, one sustained low tone, sudden dropouts.
- **Warmth / comfort**: soft mid-range ambience, gentle repeated rhythms (kitchen sounds, bells), no sharp transients.
- **Awe / divine**: slow swells, shimmer and bell partials, long reverb, space opening up (high-frequency air).
- **Comedy**: exaggerate and shorten; pops, boings, zips, and a beat of silence before the reaction sound.
- **Action**: fast, dense, punchy transients with a clear sub hit on every key beat; vary loudness so it breathes.
- **Sadness / loss**: remove sound; a distant, indistinct ambience and one small detail (clock, drip).

## 6. Reading AI-generated or silent clips
- AI video clips are often silent or carry generic generated audio. Treat the picture as the truth and design from it.
- Check for **moments the model invented** (a hand slap that was not in the prompt). Sound what you see.
- Check **motion speed**: slow-motion shots need stretched, lower-pitched sounds (use `speed` below 1 in the cue sheet) and a more designed feel.
- Short clips (4 to 10 s) have room for one ambience bed, 2 to 4 key sounds and one emotional layer. More than that feels busy.
- When stitching clips, keep ambience continuous across the join and let each shot's hard effects stay unique.

## 7. Worked example
Scene: 8 s, night, narrow lane, a child's slow walk toward a lit doorway, a bell rings once, the door opens, warm light spills.

Scene Sheet: exterior, night, narrow lane (reflective walls), light breeze, small figure, medium-wide shot, feeling = wonder with a hint of nerves.
Concept: "Hushed night, tiny footsteps, one clear bell that opens the space, warm sound when the light spills."

| Time | Layer | Cue |
|---|---|---|
| 0.0-8.0 | Ambience | Night air, crickets, faint distant traffic, -28 dB; brightens slightly at 6.0 s |
| 1.0-5.5 | Foley | Small bare feet on dry earth, 0.55 s cadence, -16 dB |
| 3.0 | Detail | Single temple bell, far, long tail, -22 dB (starts the emotional turn) |
| 5.6 | Hard | Wooden door opens with a soft creak, -12 dB |
| 5.6-8.0 | Design | Warm shimmer swell rising with the light; ambience low-pass opens up, -20 dB |
