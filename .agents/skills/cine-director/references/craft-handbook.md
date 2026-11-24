# Cinematic Craft Handbook (model-agnostic layer)

Distilled from the *AI Cinematic Storytelling A-Z Skill Set* PDF, with model notes added where Omni 1.2 or Seedance 2.5 behave differently from the handbook's single-clip assumptions. In the PDF, only the 15 camera movements (section 4 below) come from the AIKAMI Day 11 cheatsheet; the rest is general filmmaking craft.

## Contents
1. Story architecture and the 5-beat spine
2. Shot sizes
3. Camera angles
4. The 15 camera movements
5. Movement vs lens zoom
6. Lenses and depth of field
7. Composition
8. Lighting
9. Colour, atmosphere, production design
10. Performance and blocking
11. Geography and screen direction
12. Editing, transitions, pacing
13. Sound design
14. Where the handbook needs adapting

---

## 1. Story architecture and the 5-beat spine

Premise (one sentence) → goal → obstacle → stakes → turning point → resolution.

| Beat | Purpose | Default visual approach | Time on a 15 s Omni take | Time on a 30 s Seedance take |
|---|---|---|---|---|
| 1 Establish | World, character, normal state | Wide; static or slow boom | 0-4 s | 0-6 s |
| 2 Disrupt | Problem or unexpected event | Insert detail; pan or controlled push-in | 4-7 s | 6-12 s |
| 3 Escalate | Challenge gets harder | Tracking, tighter framing | 7-10 s | 12-19 s |
| 4 Climax | Choice or confrontation | Close-up, motivated movement | 10-13 s | 19-26 s |
| 5 Resolve | Consequence, emotional change | Hold on a reaction; pull-out or final wide | 13-15 s | 26-30 s |

Seedance 2.5 practical default: about 6 to 8 s per beat, 3 to 4 s for the closing beat. Omni: a 15 s take holds roughly three beats (approach, turn, arrival). For longer stories generate 15 s takes and extend (Omni appends 3-10 s per turn, to 30 s total) or build the whole arc in one Seedance generation.

Contrast creates impact. Alternate still and moving, wide and close, quiet and loud.

## 2. Shot sizes

| Size | Shows | Best use |
|---|---|---|
| Extreme wide (EWS) | Environment dominates, subject tiny | Scale, isolation, geography |
| Wide (WS) | Full body and surroundings | Entrances, blocking, movement |
| Full shot | Head to toe | Costume, stance, physical action |
| Medium long / cowboy | Mid-thigh up | Gesture plus face |
| Medium (MS) | Waist or chest up | Dialogue, interaction |
| Medium close-up (MCU) | Chest and face | Emotional dialogue |
| Close-up (CU) | Face or key object fills frame | Reaction, decision, detail |
| Extreme close-up (ECU) | Eyes, fingers, tiny detail | Suspense, clue, tactile detail |
| Insert / cutaway | A relevant object | Clarify action, foreshadow, bridge edits |

Framing skills to name in prompts when they matter: headroom, lead room (space in the direction of gaze or travel), clean edges, foreground/background separation, negative space, balanced visual weight.

## 3. Camera angles

| Angle | Effect | Prompt language |
|---|---|---|
| Eye level | Neutral, human | eye-level camera, natural perspective |
| Low angle | Powerful, imposing, heroic | low-angle shot looking slightly upward |
| High angle | Vulnerable, observed | high-angle shot looking down |
| Overhead / bird's-eye | Geography, pattern | top-down overhead composition |
| Worm's-eye | Extreme scale, distortion | view from ground level looking up |
| Dutch | Instability, unease | subtle dutch tilt, canted horizon |
| Over-the-shoulder | Relationship, conversational geography | over-the-shoulder composition |
| POV | Viewer is the character | first-person point-of-view |
| Profile / three-quarter | Shape, depth, silhouette, gaze | profile view / three-quarter angle |

Angle (height and orientation) and size (how much is framed) are independent. "Low-angle close-up" is valid.

## 4. The 15 camera movements (source foundation)

| # | Move | Use | Prompt phrasing that fits both models |
|---|---|---|---|
| 1 | Static | Let a moment breathe: dialogue, tension, beauty | "static locked-off shot, tripod, no camera movement" |
| 2 | Pan | Follow action across space, reveal a landscape | "slow pan left to right from a fixed position" |
| 3 | Whip pan | Snap between subjects, high-energy transition | "fast whip pan with motion blur into the next subject" |
| 4 | Tilt | Reveal height, scale, full look | "slow tilt up to reveal" / "tilt down to the subject" |
| 5 | Push in | Build emotion: realization, decision, dread | "slow dolly-in toward the face" |
| 6 | Pull out | Reveal context, isolation, aftermath | "slow dolly-out reveal" |
| 7 | Zoom | Isolate a detail without moving the camera | "slow optical zoom-in on the subject" |
| 8 | Crash zoom | Shock, comedy beat, hard reveal | "sudden snap zoom / punch-in" |
| 9 | Dolly zoom | Vertigo, panic, sudden realization | "dolly zoom: background stretches while the subject stays the same size" |
| 10 | Camera roll | Disorientation, zero gravity, dream | "camera rolls clockwise on its axis" |
| 11 | Tracking | Stay locked on a moving subject | "tracking shot following behind at shoulder height" |
| 12 | Trucking | Glide alongside action | "lateral trucking shot sliding alongside" |
| 13 | Arc | Show subject from several sides | "camera arcs around the subject" / "half orbit" |
| 14 | Boom | Grand open or close, rise or descend | "crane shot booming up" / "boom down" |
| 15 | Camera shake | Chaos and impact | "handheld shake" / "impact shake" |

Model notes:
- **Omni** understands "one continuous shot" or "oner", "static", "locked off", "fixed", "push in", "punch in", "dolly zoom", and camera-type language such as "natural smartphone zoom", "film camera", "webcam style". It also accepts a camera change as an edit ("change the camera angle to over the shoulder", "a close-up on his shoes, quickly tilting up to medium shot, then widening").
- **Seedance 2.5** takes compound movement inside one beat longer than about 4 s (side-follow plus orbit, push-in plus vibration tied to rising pressure, camera roll synced to a hand's turns that stops dead when the action stops). Tie the move to an event.
- Describe the physical action and its extent: "dollies forward about one metre" beats stacked adjectives.

Movement discipline: one dominant move per beat. Do not stack pan + zoom + orbit + shake unless the choreography requires it and the beat is long enough (Seedance) or you have asked for it as one clear path (Omni).

## 5. Camera movement vs lens zoom

- Push-in or dolly-in: the camera physically moves; perspective and foreground/background relationships change.
- Optical zoom: focal length changes; the camera stays put; perspective does not shift the same way.
- Dolly zoom: the camera moves one way while the zoom goes the other to keep the subject the same size; the background distorts.
- For discovery shots use push-in or zoom, not both.

## 6. Lenses and depth of field

| Lens (full-frame equivalent) | Look | Use |
|---|---|---|
| 14-20 mm | Very wide, stretched edges | Vast interiors, dynamic proximity |
| 24-28 mm | Environmental, immersive | Establishers, moves through spaces |
| 35 mm | Natural, contextual | Street scenes, two-shots, general coverage |
| 50 mm | Balanced, familiar | Dialogue, portraits |
| 85 mm | Flattering compression, separation | Portraits, emotional close-ups |
| 100-135 mm | Strong compression | Intimate reactions, distant detail |
| Macro | Tiny detail | Eyes, jewellery, clues, texture |

Shallow depth of field isolates; deep focus keeps space readable. Do not demand extreme blur when the scene needs spatial information. Name the visual outcome ("background lights dissolve into soft discs"), not only a number, when the model drifts to a comfortable middle.

## 7. Composition

Rule of thirds, centred symmetry (order, control, unease), leading lines, frames within frames (doors, windows, arches), foreground layers (observation, depth), negative space (loneliness, anticipation), silhouette (shape over face detail). One dominant subject, one clear action, a deliberate background.

## 8. Lighting

| Approach | Effect | Prompt language |
|---|---|---|
| Soft key | Gentle, flattering | large soft key light, gentle falloff |
| Hard light | Defined shadows, graphic | hard directional sunlight, crisp shadows |
| Backlight / rim | Separation, edge glow | strong backlight, subtle rim light |
| Side light | Shape, texture | side-lit face, sculpted shadows |
| Practicals | Lamps, screens, candles in the frame | motivated practical lighting from a table lamp |
| Low-key | Dark, selective highlights, suspense | low-key lighting, deep shadows |
| High-key | Bright, open | high-key soft lighting |
| Golden / blue hour | Warm sunset / cool twilight | golden-hour backlight / blue-hour ambience |

Lighting continuity: keep source, direction, colour temperature and shadow direction identical across adjacent shots. State the single light source and let everything agree with it ("the low dawn sun through the window at screen left is the only source, all shadows agree").

## 9. Colour, atmosphere, production design

Restrained palette plus a named light source and environment. Warm amber for nostalgia or intimacy; cool blue for distance or night; green-cyan for unease; muted earth for realism; high saturation for heightened worlds. These are conventions, not rules. "Cinematic" alone is too vague.

Production design: location, architecture, furniture, props, wardrobe, hair, make-up, weather, set dressing, background activity. Specify only what matters to the story. Use a recurring motif (a red scarf, a flickering light, a stopped watch) to link beats.

## 10. Performance and blocking

Blocking = start position, path, eyeline, hand action, prop interaction, final position. For dialogue say who speaks, who listens, whose reaction matters.

Performance vocabulary (observable, not abstract): restrained, hesitant, guarded, exhausted, quietly determined, startled, controlled anger, suppressed grief, subtle eye movement, shallow breath, clenched jaw. Avoid "very emotional".

Continuity anchor per character: age range, face and hair, wardrobe, accessories, build, voice description, signature prop.

## 11. Geography and screen direction

Establish where people are relative to each other and the environment. Keep the camera on one side of the action axis (180-degree rule) unless a crossing is intended. Preserve screen direction: exit frame right, enter frame left in the next shot. Match eyelines in coverage. Repeat location anchors ("window camera-left, doorway camera-right, rain outside"). State left and right as screen-left and screen-right.

## 12. Editing, transitions, pacing

A cut connects action, emotion, information or rhythm. Types: match on action, cutaway, reaction, match cut, cross-cutting, J-cut (next audio first), L-cut (previous audio continues), montage.

Motivated transitions only: whip-pan match, subject passing the lens, foreground wipe, movement match, light flare, dissolve for time or memory, hard cut for impact, sound bridge. A transition is an edit decision, not a camera move.

Pacing: long holds for emotion, short cuts for urgency. Build rhythm through contrast.

How to express edits inside each model:

| Edit idea | Omni 1.2 | Seedance 2.5 |
|---|---|---|
| No cuts | "single continuous shot, no scene cuts" | "30-second continuous single take" |
| Hard cut at a time | "at eight seconds, cut to the dock" or timecode block | A new timestamped segment starting with "Hard cut to ..." |
| Whip-pan wipe out | "the frame whip-pans into a motion-blurred wipe" | Same wording in the last segment |
| Sound bridge | Direct the audio: "music from the next scene starts under the last two seconds" | Same, in the audio line or the segment |
| Cut to black card / logo | Describe the card and its exact text | Same, in its own timed segment |

## 13. Sound design

Five layers: voice, ambience (room tone, wind, traffic), foley (footsteps, cloth, keys), designed effects (impact, riser, whoosh), music. Use silence deliberately. Match sound perspective to camera distance: far action should not sound as close as a close-up.

Both models generate audio in the same pass as the picture, so the handbook's "add sound in post if the model cannot generate it" becomes "direct it in the prompt, then fix in post if needed".

- Omni: audio is strongly recommended in every prompt; if you say nothing it invents a track, including music. Ask for silence explicitly ("no music, just room tone").
- Seedance 2.5: audio is on by default and can be turned off. Use `NO MUSIC. Raw diegetic SFX only` style lines, label dialogue, and attach an audio reference when timing must lock to an existing voice or track.

## 14. Where the handbook needs adapting

| Handbook says | Adaptation for these models |
|---|---|
| One shot, one primary camera move | Omni: keep one through-line per generation. Seedance 2.5: one dominant move per beat; compound allowed past about 4 s. |
| Single-shot prompt formula | Replace with the model-native shapes: Omni shot brief, Seedance binding + summary + timeline + consistency. |
| Negative constraints ("no extra fingers", "no face morphing") | Omni has no negative field, so negatives live in the prompt text. Seedance guidance favours positive description and reserves negatives for subtitles and audio; short local locks ("no cuts, no duplicated bottle") are fine. Do not paste long generic negative lists. |
| "Restate essential details; do not assume memory" | Omni: copy-paste an unchanged character description and attach references (3 images per person). Seedance: bind references, restate 2 to 3 fixed traits at each major beat. |
| "Add sound in post" | Direct audio in the prompt first. |
| Coverage list (master, OTS, CU, insert) | Seedance: one timeline with hard cuts. Omni: one continuous take, or timecode blocks with named cuts, or separate generations edited together. |
| Generate short, single-action clips | Still best for Omni (15 s max). Seedance can hold 30 s if each block has its own action and starting state. |
