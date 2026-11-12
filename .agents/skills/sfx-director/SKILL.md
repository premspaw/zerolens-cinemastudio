---
name: sfx-director
description: Understand a scene, then design and create its sound effects. Reads a video, script, image or prompt, builds a Scene Sheet and a layered cue sheet (ambience, foley, hard effects, designed/emotional sound), then produces the sounds as AI-generator prompts (ElevenLabs SFX, Veo / Seedance / Kling audio blocks), procedural synthesized WAVs, or library search terms, and mixes them onto the timeline or the video. Use whenever the user mentions sound effects, SFX, foley, ambience, room tone, sound design, "add sound to this scene/video/reel", cue sheet, whoosh/impact/riser, audio prompts for an AI video model, "what would this scene sound like", or wants a silent AI-generated clip to feel real, even if they never say "skill" or "sound design".
---

# SFX Director: scene to sound

Sound design is four decisions made in order. Skipping the first one is the most common reason SFX feel generic.

1. **Read the scene**: what is physically here, what moves, how close is the camera, how should it feel.
2. **Plan the layers**: what the audience should hear, and when. Fewer, better-placed sounds beat a wall of noise.
3. **Create each sound**: AI prompt, synthesis, or library, whichever fits the cue.
4. **Place and mix**: sync to picture, set levels and space, leave room for voice and music.

Always deliver in this order unless the user asks for only one part (for example "just give me the prompts").

---

## Phase 1: Read the scene (Scene Sheet)

**If a video is provided**: run `python scripts/probe_scene.py <video> --frames 10`. It prints duration, fps, cuts and whether audio already exists, and writes frames. View several frames. Never design for a scene you have not looked at.
**If only text/script/prompt**: extract the same facts from the words, and state your assumptions in one line.

Fill this sheet (keep each line short; details in `references/scene-reading.md`):

| Field | What to capture |
|---|---|
| Length / cuts | seconds, shot changes (sound can bridge cuts) |
| Space | indoor / outdoor, room size, hard or soft surfaces (decides reverb and echo) |
| Time and weather | night, dawn, rain, wind, season (decides the ambience bed) |
| Place and culture | city, village, temple, metro, forest; region-specific sounds make a scene believable |
| Actors and actions | who moves, what they touch, what makes noise |
| Surfaces and materials | gravel, wood, cloth, metal, water, stone |
| Camera perspective | POV, wide, close, macro (decides distance and level of every sound) |
| Emotion and genre | tension, warmth, comedy, awe, dread; the feeling beats the realism |
| Beat timeline | timestamp + visible event, e.g. `0:03.2 door opens` |
| Voice and music | present? Reserve space for them |
| Silence | where should it go quiet on purpose |

Then write the **one-line sound concept**: "Quiet, wind-swept, close-miked footsteps; everything else far away until the reveal." This sentence guides every later choice.

### Five questions that give you 90% of the answer
1. **Where are we?** (space and reverb) 2. **When is it?** (time, weather) 3. **What moves or touches something?** (foley and hard effects) 4. **How close is the camera?** (level, brightness, reverb) 5. **How should the audience feel?** (what to exaggerate, what to hide)

---

## Phase 2: Plan the layers

Build every scene from these layers, bottom to top. Not every scene needs all five.

1. **Ambience bed**: continuous room tone or outdoor air. Never leave a scene in dead silence unless that is the point. Loops, quiet, wide.
2. **Spot ambience / details**: sparse random events that make the bed feel alive (distant crow, passing bike, temple bell far away, dripping tap).
3. **Foley**: sounds of bodies and small props synced to action: steps, cloth, hands, cups, keys, paper. Sync-critical.
4. **Hard effects**: sounds of things: doors, engines, impacts, machines, weapons, splashes. Sync-critical, usually louder.
5. **Designed / emotional**: whooshes, risers, hits, drones, heartbeats, shimmer, stingers, transitions. They tell the audience how to feel and often replace realism.

### Rules that keep it professional
- **Sync-critical first.** Anything with a visible contact or motion edge lands on that frame (impacts exactly on frame; whooshes start 3 to 6 frames before the visual peak).
- **Distance = level + dullness + wetness.** Far sounds are quieter, lose high frequencies (low-pass 3 to 6 kHz) and have more reverb.
- **Size = pitch and length.** Big, heavy things are low and ring longer; small, light things are high and short.
- **Max 3 to 4 foreground sounds at once.** The ear cannot follow more; the rest must sit in the background.
- **Contrast makes impact.** A hit lands harder after 1 to 2 seconds of lowered ambience (a "suck-out").
- **Stylised worlds follow their own rules.** Painterly or anime scenes, clay animation and mythological shots can be slightly exaggerated and musical; photoreal scenes need restraint and true surface sounds.
- **Leave frequency room for voice** (1 to 4 kHz) and for music (see `references/mixing-guide.md`).

### Output: the cue sheet
Always present a table, then (if the user wants audio) the JSON version for the mixer:

| ID | Layer | Start | Length | Sound description | Level (dB) | Pan | Source |
|---|---|---|---|---|---|---|---|
| A1 | Ambience | 0.0 | full | Night air, faint crickets, distant traffic hush | -28 | wide | AI / synth |
| F1 | Foley | 1.2 | 4.0 | Slow footsteps on gravel, one person, close | -14 | -0.2 | synth / AI |
| H1 | Hard | 7.4 | 2.5 | Heavy wooden door slam, big hall tail | -6 | 0 | AI |
| D1 | Design | 4.4 | 3.0 | Rising tension riser into the hit | -18 | 0 | synth |

Level guide: ambience -30 to -24, details -28 to -18, foley -18 to -10, hard effects -10 to -4, hero hits -8 to -3 (all relative to a final peak ceiling of -1 dBFS). Full guidance in `references/mixing-guide.md`.

JSON format and a working example: `assets/example_cue_sheet.json`.

---

## Phase 3: Create the sounds

Choose per cue. Mix methods freely in one scene.

### A. AI sound-effect generators (best for specific, realistic, hero sounds)
Write one prompt per cue with this formula (templates and 40+ examples in `references/generator-prompts.md`):

`[sound source] + [action / material] + [space / environment] + [distance / perspective] + [duration / character]`

Example: `Heavy teak wooden temple door slamming shut, large stone hall, long dark echo tail, close perspective, single hit, 2 seconds, no music, no voices.`

Keep one sound per prompt. Ask for ambience and loops separately from one-shots. Always add "no music, no voices" unless wanted.

### B. AI video models with built-in audio (Veo, Seedance, Kling, Omni)
Add an **AUDIO** block to the video prompt in addition to the visual description: ambience, 2 to 4 key foley/hard sounds in time order, and what must stay silent. Format and cautions in `references/generator-prompts.md`. Treat generated audio as a draft: it often misses sync, so plan to replace or layer.

### C. Procedural synthesis (offline, instant, good for generic and designed sounds)
```bash
python scripts/synth_sfx.py --list
python scripts/synth_sfx.py whoosh --dur 1.2 --out whoosh.wav
python scripts/synth_sfx.py footsteps --surface gravel --steps 6 --freq 100 --out steps.wav
python scripts/synth_sfx.py impact --dur 2.5 --reverb 0.4 --intensity 0.9 --out hit.wav
```
Available: whoosh, impact, boom, riser, drone, rumble, wind, rain, fire, heartbeat, bell, drip, click, pop, sparkle, glitch, footsteps, boing, zap, room. Use `--seed` for variations. Synth is strongest for whooshes, risers, hits, drones, heartbeats, wind/rain/fire beds, UI and magic sounds. For specific real objects, animals, voices and crowds prefer A or D.

### D. Library search (when authenticity matters)
Give the user precise search terms and a licence reminder (CC0 / commercial use). Terms and sources in `references/generator-prompts.md`.

---

## Phase 4: Place and mix

1. Put every chosen sound into the cue sheet JSON (`synth` for generated-by-script, `file` for downloaded or AI-generated audio).
2. Run the mixer:
```bash
python scripts/mix_cue_sheet.py cues.json --out mix.wav                         # audio only
python scripts/mix_cue_sheet.py cues.json --out mix.wav --loudnorm -14 \
       --video scene.mp4 --mux scene_with_sfx.mp4                                # final video
python scripts/mix_cue_sheet.py cues.json --video scene.mp4 --mux out.mp4 --keep-original 0.5   # keep the clip's own audio underneath
```
The mixer handles start times, trimming, looping with crossfades, fades, pan, low/high-pass (to push sounds away), speed/pitch, ducking under dialogue or music, a peak ceiling, and optional loudness normalisation.
3. Listen-check using the checklist below. If you cannot listen, review numbers: the level contour should rise into the hit and drop after it; nothing should clip; ambience should never fully disappear.

### Quality checklist
- Every visible contact or motion has a sound, or silence is intentional.
- Every sound matches the space (an indoor clap in an echoing hall needs echo).
- Ambience is continuous and quieter than everything else; cuts do not reset it.
- No two sounds fight in the same frequency range at the same level.
- Impacts land on the frame; whooshes lead them.
- There is at least one moment of contrast (quiet before loud).
- Repeated sounds (steps, door knocks) vary slightly; use different seeds or takes.
- Final peak at or below -1 dBFS; social-media delivery around -14 LUFS.

---

## Response format when the user just asks "give me sound effects for this scene"

1. **Scene Sheet** (compact table) and the one-line sound concept.
2. **Cue sheet table** with layers and timestamps.
3. **Prompts**: one ready-to-paste prompt per AI-generated cue, plus an AUDIO block for the video model if relevant.
4. **Synth commands / JSON** for the cues that can be generated offline.
5. **Mix notes**: levels, ducking, delivery loudness. Offer to render a mixed WAV or mux it onto the video.

If the scene is unclear, state your assumptions and deliver anyway; the user can correct a draft faster than they can answer questions.

## Reference files (read when needed)
- `references/scene-reading.md`: Scene Sheet in depth, how pictures turn into sound decisions, sync and perspective rules.
- `references/sound-vocabulary.md`: descriptor words, location layer checklists (including Indian locations), foley surfaces.
- `references/generator-prompts.md`: ElevenLabs / AI SFX prompt templates, video-model AUDIO blocks, library search terms.
- `references/genre-recipes.md`: horror, devotional, comedy, action, sci-fi, anime and painterly, clay, ad/UGC, documentary.
- `references/mixing-guide.md`: levels, EQ regions, reverb, ducking, panning, loudness targets, delivery.
