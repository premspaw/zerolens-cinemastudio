# Workflows, Continuity, Troubleshooting and QC

## Contents
1. End-to-end workflow (story to final cut)
2. Pipelines that combine Omni and Seedance
3. Continuity system
4. Iteration protocol
5. Cross-model troubleshooting
6. QC checklist
7. Conversion guide (older prompts to 2.5 / Omni)

---

## 1. End-to-end workflow

1. Logline and emotional promise. One sentence, one feeling.
2. Scenes: each has one purpose and one change.
3. Shots: each has a beat, size, angle and (if any) movement. Fill `assets/shot-brief.md` or `assets/shot-list.csv`.
4. Choose the generator per clip (decision table in SKILL.md).
5. Build continuity references: character sheet, location, wardrobe, prop, palette, light direction.
6. Generate keyframes or reference images if the platform supports them.
7. Draft cheap: Omni at 360p or 720p, or Seedance at 480p/720p.
8. Review: motion, anatomy, identity, light, geography, continuity.
9. Regenerate weak shots. Do not try to fix every miss in the edit.
10. Final render at delivery resolution (Omni 1080p/4K is upscaled; Seedance 1080p where offered).
11. Edit for story clarity, action continuity, reaction and rhythm. Add dialogue clean-up, ambience, foley, music, mix.
12. Grade consistently and do a final sound pass.
13. Watch the whole film once without pausing. Fix confusing beats.

## 2. Pipelines that combine Omni and Seedance

| Pipeline | Steps | When |
|---|---|---|
| **A. Draft in Omni, finish in Seedance** | Prototype each beat as a 15 s Omni draft at 360p/720p to test blocking and light. Then write the combined 30 s Seedance timeline using what worked. | A 30 s scene with many beats |
| **B. Master then vertical** | Approve the 16:9 Omni take; ask for 9:16 as a follow-up. | Social cutdowns |
| **C. Chain by final frame** | Extract the last frame of clip A; use it as first-frame image in Seedance (reference or Keyframe) or Omni (image to video). Describe only the new action. | Seamless continuation across different models |
| **D. Edit chain** | Approve a take. Apply one change per turn in Omni (light, prop, camera angle, style). Save the version you like before each risky edit. | Fixing a good take |
| **E. Audio-led** | Record or generate the voice-over first. Attach it to Seedance as @Audio and list its cues with timestamps; land each beat on a cue. | Voice-driven films, ads |
| **F. Storyboard-led** | Make a 2x2 or 3x3 board (image model). Omni: attach the board, "follow the story exactly in order starting top left". Seedance: bind the board as a reference and describe each panel as a timeline segment. | Fast story previs |
| **G. Perfect loop (Omni)** | Same still as first and last frame, say so. | Product pages, ambient visuals |

Do not assume a model remembers a previous generation. Re-attach references and re-state anchors.

## 3. Continuity system

Create once per project and reuse unchanged:

- **Character block** (Omni: paste verbatim every time; Seedance: bind reference and restate 2-3 fixed traits per beat): age range, face and hair, build, wardrobe, accessories, signature prop, voice description.
- **Location block**: layout with screen-left / screen-right anchors ("window camera-left, doorway camera-right, rain outside"), materials, time of day, weather.
- **Light block**: the single motivated source, direction, colour temperature, shadow direction.
- **Palette block**: dominant colours, grain/stock, contrast.
- **Axis and eyelines**: which character is screen-left, which way people exit frame.
- **Prop states**: which hand holds what; counts of repeated objects.

Check after every generation: face, clothing, prop, background, light, screen direction.

## 4. Iteration protocol

1. Watch the clip and name the first second where it goes wrong.
2. Identify the one variable responsible (reference binding, timeline block, camera trigger, audio line).
3. Rewrite only the state where the miss begins and the state it should end in.
4. Keep the working parts of the prompt word for word.
5. For Omni, use a follow-up edit for fixes (one change per turn) and the seed for reproducibility when re-rolling.
6. Keep a generation log: prompt version, model, mode, settings, what changed, verdict.

## 5. Cross-model troubleshooting

| Symptom | Omni 1.2 fix | Seedance 2.5 fix |
|---|---|---|
| Identity drift | Paste identical character block; attach 3 images per person | Restate fixed traits each beat; narrow reference jobs |
| Wrong camera move | Describe a physical action ("dollies forward about one metre"); one through-line | Tie the move to a visible event; keep compound moves to beats over 4 s |
| Unwanted cuts | "Single continuous shot, no scene cuts" | "Continuous single take, no cuts" |
| Unwanted music | "No music, just room tone" | "NO MUSIC. Raw diegetic SFX only" |
| Subtitles or captions appear | "Do not add captions" | "No subtitles" |
| Lip-sync off or extra speech | Quote exact lines; label speaker; "his lips are still when she speaks" | Plain labeled lines with time windows; "mouths move only during their own lines" |
| Object duplicates or teleports | State counts; track hand states | State counts and hand states per block |
| Slow motion appears | "Natural real-time speed" | "Natural real-time speed, no slow motion" |
| Flat lighting | Name the single source and its direction | Add a LIGHT line: "the low sun at screen-left is the only source, all shadows agree" |
| Background drifts | Repeat location anchors | Bind the location and add "do not copy framing" |
| Too much changed in an edit | One change, "keep everything else the same" | Scope + A-to-B + "everything else unchanged" |
| Generation blocked | Rephrase; remove real-person likenesses and sensitive framing | Same; check reference moderation |

## 6. QC checklist (handbook section T, adapted)

Story and shot
- [ ] Can the viewer understand what happens in this clip?
- [ ] Does it have one clear emotional purpose?
- [ ] Do size and angle serve that purpose?
- [ ] Is the camera move motivated, with a start, path and end?

Continuity
- [ ] Same character, wardrobe, props, location?
- [ ] Eyelines and screen direction coherent; 180-degree axis kept?
- [ ] Light direction matches adjacent clips?
- [ ] Subject readable against background?

Motion and physics
- [ ] Motion and physics believable? No floating, no duplicates, no teleports?
- [ ] Hands and props correct in every block?

Audio
- [ ] Dialogue intelligible and in the right mouth?
- [ ] Ambience and foley match camera distance?
- [ ] Music present only where intended; silence used on purpose?

Model compliance
- [ ] Omni: 15 s or less per generation; no deprecated tags; audio specified; edits are one change.
- [ ] Seedance: timeline gap-free and inside the duration; every @handle bound; reference counts inside limits.
- [ ] Final sequence builds and resolves the intended emotion?

## 7. Conversion guide

| From | To Seedance 2.5 | To Omni 1.2 |
|---|---|---|
| Seedance 2.0 prose prompt | Split into binding list, summary, timeline, consistency. Replace four-symbol dialogue markup with labeled lines. Re-expand beats that were compressed to one move. | Cut to the essential 15 s beat; drop reference handles and describe roles in words; add audio and structure lines. |
| Veo/Kling style single-shot prompt | Add timeline if over about 8 s; bind references; add ending state. | Keep short; add audio and "one continuous shot". Omni needs less prescriptive detail than Veo. |
| Handbook prompt formula | Map: shot size/angle/subject/action → summary + timeline; lens/light/mood → LOOK; continuity → CONSISTENCY. | Map: subject+action → first sentence; camera+light → second; audio → last; continuity → pasted character block. |
| Handbook negative list | Keep only local locks relevant to the shot. | Convert to a few short plain sentences ("no dialogue", "do not add captions"). |
