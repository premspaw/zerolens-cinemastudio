# Seedance 2.5 — Model Reference

ByteDance's video model. Launched 31 July 2026. Built for reference-to-video, editing and extension, up to 30 s, with audio generated in the same pass. Spec snapshot 24 Nov 2026; confirm on the host platform.

## Contents
1. Spec snapshot
2. Seedance 2.0 vs 2.5
3. Creation modes
4. Prompt architecture (the four-part skeleton)
5. Writing the timeline
6. References: binding, jobs, repeat-traits
7. Camera in 2.5
8. Dialogue and audio
9. Physical action, fluids, occlusion
10. Edit and Extend prompts
11. Keyframe and continuation
12. Negatives
13. Templates
14. Troubleshooting
15. Platform notes and sources

---

## 1. Spec snapshot

| Item | Value (varies by host) |
|---|---|
| Duration | 4-30 s, or Auto |
| References | Up to 50 per request: 30 images (up to 4K), 10 videos (30 s combined), 10 audio clips (30 s combined). On fal each video or audio file must be 1.8-30.2 s. |
| Resolution | 480p / 720p / 1080p on Runway; 480p / 720p on fal. Check your platform. |
| Aspect ratio | Native range about 0.4 to 2.5; platforms expose presets (Runway has seven). 16:9, 9:16, 21:9 all used in practice. |
| Audio | Generated with the picture; can be switched off. |
| Strengths | Long single takes, multi-beat timelines, compound camera moves, many references, timestamped partial edits, forward and backward extension, lip-synced translation of a dialogue line. |

## 2. Seedance 2.0 vs 2.5

| | 2.0 | 2.5 |
|---|---|---|
| Duration | 5-15 s | up to 30 s |
| References | 9 images, 3 videos, 3 audio | 50 total |
| Prompt style | Flowing prose across subject, action, setting, light, camera, style | Labeled blocks: binding list, summary, timeline, consistency notes |
| Dialogue markup | Four-symbol markup (braces, parentheses, angle brackets, corner brackets) | Plain labeled lines |
| Camera | One movement type per shot | Compound moves inside a beat longer than about 4 s |
| Editing | No in-place edit | Timestamped edit, extend forward/backward, translation |

Do not carry 2.0 habits across: no four-symbol dialogue markup, no single up-front character declaration that is never repeated, no splitting a long beat just to keep one move per shot.

For short, simple jobs 2.0 (and its Fast/Mini variants) can still be the right model.

## 3. Creation modes

| Mode | Use | Notes |
|---|---|---|
| Reference (text + media) | Build a scene from images, clips, audio | Number and bind every asset |
| Keyframe | First and last frame must land exactly | Do not rely on prose to hit endpoints |
| Edit | Change one thing in an existing clip | Locks aspect ratio and sometimes duration to the source |
| Extend | Continue forward or backward | Same locking behaviour |

Text-only generation is also supported: no references, the model invents subject, setting, action, camera and audio.

## 4. Prompt architecture — the four-part skeleton

At 30 s a thin prompt fails in recognisable ways: unbound references (the model guesses which asset governs what), loosely bound references (style leaks in), no summary (shots feel independent), gaps in the timeline (that time goes ungoverned), vague edits (more changes than intended). The skeleton prevents these.

```
1. BINDING LIST     @Image1: the woman (subject). @Image2: the roadside store (scene). @Video1: camera motion only. @Audio1: finished voice-over.
2. ONE-SENTENCE SUMMARY   subject + location + event + genre/style + camera character
3. TIMELINE         continuous, gap-free, integer-second segments: visuals, camera, action, dialogue, sound
4. CONSISTENCY NOTES      what must not drift: light, camera feel, environment, recurring props
```

Nine descriptive categories fill the timeline: **format, subject, action, environment, camera, look, timing, audio, constraints**. Leave out any you do not need. A two-second action does not need a timeline; keep the parts that solve a real problem in the shot.

## 5. Writing the timeline

- Cover the full duration with continuous segments (`0-6 s`, `6-12 s` ...). A gap is left ungoverned, not inferred.
- Size beats at roughly 6-8 s each, with 3-4 s for a closing beat. Timestamps are pacing guidance, not frame-accurate cut points.
- 30 s does not mean more events. If the prompt holds one small movement the extra time becomes waiting, repetition or slow motion. Give each block its own action.
- Each block picks up the physical state left by the block before: which hand holds which prop, where the camera is, who is where.
- Start with the starting state (positions, held objects, camera position) and finish with the ending state.
- Use hard-cut language when you want cuts ("hard cut to extreme macro"). For no cuts say "continuous single take, no cuts".
- Say "natural real-time speed" unless slow motion is wanted.

## 6. References

**Bind first.** Number every asset and give it a role before writing anything else. Cite assets by handle (`@Image1`, `@Video1`, `@Audio1`) instead of re-describing them in prose; re-describing can be read as a new element. For short scenes both approaches can work, so test. Use the exact handle syntax of your host platform.

**One job per reference.** Say what each asset controls and what must not transfer:

```
@Image1 controls only [product shape / identity / wardrobe / environment].
Do not copy [pose, background, lighting, text, camera angle] from @Image1.
@Video1 controls only [camera path / performance / motion rhythm / timing].
Do not copy [subject, wardrobe, objects, setting] from @Video1.
```

**Image and video do different work.** Use an image for the look of a product or character; use a video for camera movement, performance or timing. Do not ask both to do the same job.

**Repeat fixed traits.** Name one primary reference, list its two or three fixed traits, and restate them briefly at each major beat ("the same silver-haired grandmother in the grey shawl" at beats 3, 6, 9). One declaration at the top does not carry across 30 s.

**Narrow bindings.** Number of subjects per reference should stay inside the model's recommended range; the 50-asset ceiling is not a target.

**Audio as a reference.** An attached voice-over can clock the edit: list its cues with timestamps ("'We have liftoff.' at 17 s") and say which visual beat lands on each cue. Say whether it is the only voice ("generate no other voice").

**Moderation.** Public-figure moderation applies to reference inputs.

## 7. Camera in 2.5

- A beat longer than about 4 s may carry two compound moves ("continues side-following and orbiting").
- Under about 4 s keep one move.
- Put the subject somewhere in the frame ("stays in the left third; hoop visible on the right") and tie a move to an event ("the camera does not pan until the ball has fully left both hands").
- Name side and axis: "never cross the court axis", "camera at screen-left".
- Handheld: "slight visible handheld shake" or "camera vibrates lightly with the rising pressure".
- Roll, orbit, crane, hard-cut macros are all workable when each has a start, path and end.
- Single continuous tours ("one single unbroken camera move from start to finish") work without any timeline; list the route in order.

## 8. Dialogue and audio

Plain labeled lines:

```
Dialogue (elderly woman, calm): "Fly safe, my child."
```

- Give each line a time window and say who is silent: "Her mouth moves only during her own lines."
- Block the performance: before, during and after the line (the actor stays still, then turns the lid, then speaks again).
- Mark the language of any line that is not English or Chinese. Practical advice (test on your platform): write the line in the native script if the platform renders it, state the accent or dialect, and keep the line short.
- Budget about 2-2.5 spoken words per second.
- Audio line pattern: `Audio: [dialogue], [ambience], [contact sounds], [music or "no music"]`.
- Perspective: say what changes at a cut ("music cuts out completely on the hard cut to the logo card").
- Subtitles: say "No subtitles" when you do not want them.
- Translation: Edit mode can change one line into another language with matching lip sync without disturbing the rest of the clip.

## 9. Physical action, fluids, occlusion

- **Break movement into contacts.** Approach, contact, transfer of force, recovery. "The tail strikes the concrete, the board rises, the front foot slides forward, the wheels land front first, the knees compress."
- **Fluid motion needs an ending.** Say where the stream breaks, where it pools, and which direction gravity pulls. After the main action, spend the last seconds on settling, with nothing new starting.
- **Occlusion.** If a subject passes behind something, state how long it is hidden and repeat what must come back identical (face, coat, suitcase, speed, direction). State "no person appears on both sides at once".
- **Counted objects.** State counts ("three pancakes, six blueberries") and "no duplicated bottle" where duplication is a risk.
- **Hands and props.** State which hand holds what at each block.

## 10. Edit and Extend prompts

**Edit.** State three things: the **scope** (which seconds or element), the **A-to-B change**, and **what stays the same**. Refer to the video directly ("@Video1"), not "the reference".

```
Preserve the composition, camera position, lighting and performance rhythm of @Video1.
Only change the subject's expression from neutral to a faint, suspicious smirk between 10 s and 12 s.
```

Timestamped partial edits can target dialogue, audio and individual details. A vague edit with no scope tends to change more than intended.

**Extend.** Forward or backward. Describe only what happens in the new footage and state what must stay fixed. Aspect ratio and sometimes duration lock to the source.

## 11. Keyframe and continuation

- Use Keyframe mode when first and last frames must be exact. Prose alone leaves both endpoints to inference.
- Manual continuation (works anywhere): extract the exact final frame of clip A, attach it as the image reference for clip B, and write: "Use @Image1 as the exact first frame and continue forward. Preserve [list]. Do not replay what happened before this frame." Then describe only the new action.

## 12. Negatives

Seedance 2.5 guidance favours describing the intended image positively and reserving negative phrasing for subtitles and audio ("No subtitles. No background music, environmental sounds only"). Short inline locks placed next to the thing they protect are widely used and work ("No cuts, no slow motion, no duplicated bottle"). Do not append a generic list of twenty "no" items.

## 13. Templates

### 13a. Full 30 s multi-beat take (text only or with references)

```
FORMAT: 30 seconds, [16:9], continuous single take [or: controlled hard cuts at ...], natural real-time speed.

REFERENCES: @Image1: [name] (subject). @Image2: [location] (scene). @Audio1: [voice-over] (only voice). [Omit lines not used.]

SUMMARY: [Subject] [does event] in [location] at [time], in a [genre/look] style, with [camera character].

STARTING STATE: [positions, held objects, camera position, light].

TIMELINE
0-6 s: [action]. Camera: [path]. Sound: [ ].
6-12 s: [action starting from the state above]. Camera: [ ]. Sound: [ ].
12-19 s: ...
19-26 s: ...
26-30 s: [final action and settling]. Camera: [stops where]. Sound: [ ].

LOOK: [lens, grain/stock, light source, palette].
CONSISTENCY: [same face/wardrobe/prop/location/light direction/camera feel throughout].
ENDING STATE: [where subject, props and camera are on the last frame].
AUDIO: [dialogue lines with language], [ambience], [foley], [music or NO MUSIC]. No subtitles.
```

### 13b. Reference-to-video (product or character)

```
15-second continuous product demonstration in the [location] from @Image2.
@Image1 controls only the exact [product]: preserve [shape, material, colour, key marks].
Do not copy @Image1's [studio background].
@Image2 controls only [layout, surfaces, light]. Do not add [anything from Image 1's setting].
Start on [composition]. 0-4 s: ... 4-7 s: ... 7-11 s: ... 11-14 s: ...
Keep [list] consistent. No logo, no text, no extra hands, no cuts, no slow motion.
Audio: [ ]
```

### 13c. Audio-clocked commercial or music beat

```
@Audio1 is the finished voice-over, the only voice of the film. Its cues clock the edit:
'[line A]' at 3 s, '[line B]' at 13 s, '[line C]' at 17 s.
Land each beat on its cue. [The eruption / reveal] breaks exactly on '[line C]'.
BEAT 1 (0-6 s): ... BEAT 2 (6-12 s): ... [as above]
Audio: NO MUSIC. Raw diegetic SFX only, mixed under the @Audio1 voice: [list].
```

### 13d. Dialogue two-shot, locked off

```
[18] seconds. Locked-off medium two-shot at eye height, no camera movement, one unbroken take.
Person A: [age, build, wardrobe anchors]. Person B: [ ... ]. Setting: [ ... ] with [light source].
0-6 s: both [state]. 6-9 s: A [action] and says: "[line]". 9-12 s: B [reaction] and replies a beat late: "[line]".
12-18 s: [drain/settle]. Hold on [face] to the end.
Dialogue (A, [language], [tone]): "..." Dialogue (B, ...): "..."
Mouths move only during their own lines. Same faces and wardrobe throughout. No subtitles.
```

### 13e. One continuous tour (no timeline)

```
@Image1: [the location] (architecture, layout, materials, furnishings).
One single continuous shot with the camera flying through [space]. Start at [A], then [B], then turn [direction] to [C], then up to [D]. One unbroken camera move from start to finish.
[Camera/lens/grain]. Camera shake slightly visible. NO MUSIC, ONLY SFX.
```

### 13f. Keyframe

```
Keyframe: first frame = @Image1, last frame = @Image2.
Describe the exact camera path and transition between them (e.g. whip-pan to the side revealing ...). One continuous shot, no jump cuts.
```

## 14. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Reference qualities bleed in (background, pose) | Loose binding | Add "controls only ..." and "Do not copy ..." lines |
| Character drifts mid-clip | Traits declared once | Restate 2-3 fixed traits at each beat |
| Shots feel unrelated | No summary | Add the one-sentence summary and consistency notes |
| Middle of the clip is empty or repeats | Timeline gap or thin block | Cover every second; give each block its own action |
| Object teleports or duplicates | Hand states not tracked | State which hand holds what per block; state counts |
| Subject changes after passing behind something | Occlusion not governed | State hidden duration and what returns identical |
| Camera move lands at random time | Move not tied to an event | Trigger on a visible event |
| Reaction happens before cause | Order not written | Write contact, movement, sound, reaction separately |
| Extra voices | Audio reference not scoped | "Generate no other voice" |
| Edit changed too much | No scope | Scope, A-to-B, "everything else unchanged" |
| Motion floaty | No force direction or settling | Name gravity, contact points, end state |

## 15. Platform notes and sources

- Handle syntax: Higgsfield uses `@tag` handles; Runway displays `@Image 1`; fal numbers by upload order (`@Image1`, `@Video1`, `@Audio1`). Verify against the UI.
- fal text-to-video endpoint: `bytedance/seedance-2.5/text-to-video` (duration 4-30 or auto, `aspect_ratio`, `resolution`, `generate_audio`). Reference-to-video: `bytedance/seedance-2.5/reference-to-video` (`image_urls`, `video_urls`, audio files; up to 30 images, 10 videos, 10 audio; 50 combined).
- Sources used: Runway "Seedance 2.5 prompt guide" (25 Sep 2026), fal "Seedance 2.5 Prompting Guide + Real Examples" (7 Aug 2026), ImagineArt and Dreamina launch guides, Luma and Kapwing guides. Re-check them when a new version ships.
