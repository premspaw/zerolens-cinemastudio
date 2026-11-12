# Mixing guide

Contents: 1. Level map · 2. Frequency map · 3. Space and reverb · 4. Panning · 5. Ducking and dialogue · 6. Loudness and delivery · 7. Fixing common problems

## 1. Level map
Peak targets for individual cues (dBFS), before the master ceiling of -1 dBFS. Cue `gain_db` values in the mixer follow these.

| Layer | Typical level | Notes |
|---|---|---|
| Ambience bed | -30 to -24 | Constant, wide; you should miss it only when it is gone |
| Spot details | -28 to -18 | Sparse, panned off-centre, farther = lower |
| Foley | -18 to -10 | Centre or slightly panned; loud enough to feel real, never louder than dialogue |
| Hard effects | -10 to -4 | The "things" in the scene |
| Hero hits / stingers | -8 to -3 | One or two per scene |
| Risers / swells | -22 to -14 | Rise into a hit; lower than the hit |
| Drones / beds (emotional) | -30 to -22 | Felt more than heard |

Rule of thumb: the loudest moment should be about 10 to 15 dB above the typical ambience level. The final mix peaks at -1 dBFS.

## 2. Frequency map
| Range | Role | Action |
|---|---|---|
| 20-60 Hz | Sub weight (impacts, booms) | High-pass everything else at 40 Hz; keep sub only on hero hits |
| 60-250 Hz | Body, warmth | Watch for build-up when many layers overlap |
| 250-800 Hz | Mud | Cut a little from ambience beds that fight voice |
| 1-4 kHz | Voice clarity and presence | Keep SFX out of the way when dialogue plays (low-pass or duck) |
| 4-10 kHz | Brightness, detail, sizzle | Push for close sounds; roll off for far sounds |
| 10 kHz+ | Air | Add for awe and space; remove for muffled or distant |

In the mixer: `highpass` removes rumble from small sounds; `lowpass` pushes sounds away (far: 3 to 6 kHz; behind a wall: 800 to 1500 Hz).

## 3. Space and reverb
- Every added sound needs the same space as the picture. Dry sample + wet scene = fake.
- Synth cues: use `reverb` (0.2 to 0.6) in `params`.
- Rooms: small dry (0 to 0.1), medium room (0.15 to 0.25), hall or temple (0.35 to 0.6), cave or canyon (0.6 to 0.9 with a longer tail).
- Distance: more reverb and less direct level for farther sounds.
- Keep ambience beds mostly wet already; do not add reverb twice.

## 4. Panning
- Dialogue and key foley: centre.
- Ambience: wide (record or generate in stereo; do not pan a mono bed hard).
- Details: place them where they are on screen or just off-screen, between -0.7 and +0.7.
- Moving objects: pan with the motion (set start and end cues, or use a stereo whoosh whose panning follows the subject).
- On phones with a single speaker, extreme panning disappears; keep important sounds near centre.

## 5. Ducking and dialogue
- Voice always wins. Mark ambience and music cues with `"duck": true` and set the sheet-level `duck` block:
```json
"duck": {"triggers": ["dialogue", "music"], "amount_db": 8, "attack": 0.05, "release": 0.4}
```
- Hits and risers can overlap voice only when the voice is clearly louder or when the sound is brief.
- A -6 dB to -10 dB duck sounds natural; more than -12 dB is audible as pumping.
- If the voice is recorded separately, place it as a cue with `layer: "dialogue"`; the mixer will use it as the duck trigger without changing it.

## 6. Loudness and delivery
| Destination | Target |
|---|---|
| Instagram, YouTube, reels | -14 LUFS integrated, true peak -1 dBTP |
| Broadcast TV (India / EU style) | -23 LUFS, true peak -2 dBTP |
| Cinema / festival master | mix to a reference level; keep wide dynamic range |
| Mobile-first ads | -12 to -14 LUFS, strongest part near centre |

`--loudnorm -14` in the mixer applies this to the whole mix. Check results on laptop speakers, headphones, and a phone speaker.

Delivery files: WAV 48 kHz 24-bit master; AAC 192 kbps inside the final mp4; keep a clean "stems" folder (ambience, foley, hard, design) so the mix can be changed later.

## 7. Fixing common problems
| Problem | Fix |
|---|---|
| Sounds feel stuck on top of the picture | Add reverb to match the room; low-pass slightly; lower level 2 to 3 dB |
| Mix is muddy | High-pass non-bass cues at 80 to 150 Hz; thin out overlapping layers |
| Hits feel weak | Add a short sub layer, pull ambience down 0.3 s before, shorten the preceding riser to a hard stop |
| Footsteps sound robotic | Change seeds per step set, vary levels, add small timing jitter |
| Loops are obvious | Lengthen the loop, crossfade 0.5 s, remove single distinctive events from the bed |
| Too busy | Remove cues until each remaining one has a clear job |
| Sounds drift from picture | Re-time the cue start in the sheet; check the exported frame rate of the video |
| Audio and video lengths differ | Set `"duration"` in the sheet to the clip length; use `-shortest` (the mixer does) |
