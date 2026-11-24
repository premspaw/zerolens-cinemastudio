# Gemini Omni 1.2 Flash ("Omni Flash 1.2") — Model Reference

Google's multimodal video generation and editing model (model ID `gemini-omni-1.2-flash`). Updated 5 Nov 2026. Makes 3-15 s clips with native audio, then keeps working on them: follow-up prompts edit the same take, extensions grow it to 30 s. Spec snapshot 24 Nov 2026; confirm on the host platform.

## Contents
1. Spec snapshot
2. The five tasks
3. Prompt shape
4. The five levers
5. References in plain words (5b: keyframe or references?)
6. Editing
7. Extension, first/last frame, loops, 9:16 recut
8. On-screen text
9. Character consistency
10. Limits and weak spots
11. Templates
12. Troubleshooting
13. Access, API notes, sources

---

## 1. Spec snapshot

| Item | Value |
|---|---|
| Clip length | 3-15 whole seconds per generation, 10 s default. Set the length to the second. |
| Edit | Input clip 15 s or less. Output length matches the input. Edits apply across the whole clip. |
| Extension | Appends 3-10 s per turn, up to 30 s total. Cannot prepend or stretch the middle. Reads the last ten seconds as context. In an extension prompt, 0 s is the start of the new footage. |
| First/last frame | Interpolates between two stills you provide, 3-10 s. |
| Resolution | 360p and 720p native; 1080p and 4K are upscaled. Default 720p. Use 360p/720p for drafts. |
| References | Up to 6 images per request. For people: up to 3 images each for up to 2 characters. Reference videos: an 11-15 s output takes one clip of up to 3 s; a 3-10 s output takes up to three. Reference videos work on new generations only (not edits or extensions); their audio is ignored. |
| Audio | Native: lip-synced speech, effects, ambience, music. 1.2 has clearer lip sync and multi-speaker conditioning. No audio or voice-sample upload in the current API. |
| Seed | `generation_config.seed` gives reproducible results. |
| Controls that do not exist | No negative-prompt field, no temperature, no system-instruction control. |
| Region | Editing or extending footage you uploaded is unavailable in the EEA, Switzerland and the UK. |
| Provenance | Content made in the Gemini app, Google Flow or YouTube carries a SynthID watermark and C2PA content credentials. |

Compared with Omni 1.1: clips up to 15 s instead of 10, length set per second, whole-clip edits including aspect-ratio change.

## 2. The five tasks

The model infers the task from your prompt and attached media. Naming it in plain words is enough.

| Task | What it does | Reach for it when |
|---|---|---|
| Text to video | Clip from a written brief | Starting from nothing |
| Image to video | Animates a still, or interpolates two frames | You have the frame, want the motion |
| Reference to video | Builds a shot from images and clips you describe | A character or product must carry over |
| Edit | Changes an existing clip of 15 s or less | The take is right, one element is wrong |
| Extend | Appends 3-10 s | The take is right and too short |

A fallback task setting exists for cases a prompt cannot resolve, but it applies strict constraints. Try words first.

## 3. Prompt shape

A short shot brief, in this order. Aspect ratio, resolution and duration are settings, not prompt text.

| Element | Covers | Required |
|---|---|---|
| Subject and action | Who is in frame, what they do | Yes |
| Scene | Location, time, weather, background | Optional |
| Camera and light | Shot size, movement, lens, light source | Optional |
| Audio | Dialogue, ambience, effects, music, silence | Strongly recommended |
| Structure | One continuous shot, or cuts and when they land | Optional |

More detail gives more control, but Omni leans on world knowledge: describe the intent and let it fill in plausible details. You do not need to be as prescriptive as with older models. Fifteen seconds is long enough for a small structure, so say what happens first and what happens next rather than one frozen moment.

Camera vocabulary that Google lists: "one continuous shot" or "oner", "static", "locked off", "fixed", "push in", "punch in", "dolly zoom", camera types ("natural smartphone zoom", "film camera", "webcam style"). Framing: wide-angle, medium, close-up; movement: glide gently, rush suddenly.

## 4. The five levers

| Lever | Write this | Why |
|---|---|---|
| Structure | "Single continuous shot, no scene cuts." or "At eight seconds, cut to the dock." | Left alone, the model tells a small story across several shots |
| Audio | "No music, just room tone." or a quoted line | Silence must be requested; otherwise you get invented music |
| Timing | "After three seconds a cyclist passes." or a timecode block | Ranges are budgets, not frame-accurate edit points |
| On-screen text | "A hand-painted sign that reads COLD BREW" | Undefined text gets invented |
| Triggers | "When she sets the cup down, the camera pulls back." | Event-driven instructions land more precisely than abstract timing |

Timecode block:

```
[0-5s] A person walks into a greenhouse and sets down a crate
[5-10s] They turn and start misting the seedling trays
[10-15s] The camera pulls back through the doorway into the rain
```

Negatives go in the prompt text ("no dialogue", "do not add captions"). Keep them short.

## 5. References in plain words

The old angle-bracket tags (first-frame and image-reference tag pairs, and the video, image and audio tags shown in some earlier examples) are marked deprecated in Google's documentation and may be unsupported in future models. Describe each file's role in natural language.

| Instead of a tag | Write |
|---|---|
| First/last frame tags | "Use the first image as the opening frame and the second as the closing frame." |
| Numbered image reference | "Match the jacket and hair in the second photograph." |
| Numbered video reference | "The person in the attached clip walks into this scene." |
| Style reference | "Keep the palette and grain of the third image, nothing else." |

Rules:
- Attach everything up front. A reference added mid-conversation destabilises a scene that was holding together.
- Give each reference one job (faces from the two portraits, palette from the third image).
- Keep video references short (3 s each), new generations only, audio ignored.
- Say when a still is a guide, not a frame, otherwise a sketch can be read as the opening frame.
- Sketch to footage: "The drawing is a guide only. Borrow the silhouette and the path, rebuild texture, light and depth."
- Storyboard: attach the board and say: "Follow the story exactly in order starting top left. Entire story in 10 seconds. Cinematic."
- Style transfer on a clip: name the style (anime, claymation, watercolour, risograph) and say to keep original motion and details.

### 5b. Keyframe (first/last frame) or references? Which to use

Short rule: **references carry identity and place; keyframes carry composition.** For "same character in the same location, matching together", start with reference-to-video. Use keyframes when an exact frame matters.

| Goal | Use | Why |
|---|---|---|
| Same character in the same location across several clips, new angles per clip | **Reference to video**: up to 3 images of the person plus location image(s), each role described in words | Identity and place come from the references; each clip is free to choose its own composition |
| One exact opening composition (character already standing in the location) | **Image to video** from a pre-composed master frame ("use this image as the opening frame") | Frame 1 is exact; the rest is generated |
| Exact start and exact end composition, a transition, a loop, a camera orbit between two looks | **First/last frame** (3-10 s) | Both endpoints are fixed; the model fills the path between |
| Seamless continuation of a good take | **Extend** (best), or the last frame as the opening frame of a new clip | Extend reads the last ten seconds as context |

Why keyframes alone are not enough for continuity: they lock frames 1 and last. The middle can still drift, and the mode is capped at 3-10 s, so a 15 s beat needs reference-to-video or text-to-video anyway.

Reference budget: six images per request in total. One person at 3 images leaves up to 3 slots for the location (for example wide, reverse angle, detail). Two people at 3 images each use all six, so either cut to 2 images per person and keep 1-2 for the location, or describe the location in words and put the identity in the images.

Recommended hybrid workflow:
1. With an image model make the references once: a character set (front, three-quarter, full body in the same wardrobe) and a clean location plate.
2. If a shot needs an exact composition, compose one master frame (character inside the location) and use it as the opening frame; keep the same character images attached so identity holds.
3. For every other shot (new angles, reactions, inserts) use reference-to-video with the same character and location images and the same pasted character block.
4. Use first/last frame only for deliberate transitions, loops or orbits.

Untested combination: an opening-frame still plus separate character references in one request. Plain-language roles make it possible ("use the first image as the opening frame; match the face and jacket in the second and third images"), but the docs describe the tasks separately. Test it at 360p or 720p first.

Prompt pattern, reference-to-video (character + location):

```
Fifteen seconds, one continuous shot. The woman from the first three images [one main action] in the location shown in the fourth image.
Keep her face, hair and wardrobe exactly as in the first three images. Keep the layout, materials and light of the location in the fourth image; use it for geography only, not for framing.
[Shot size and angle]. [Camera move]. [Light]. Sound: [ambience], no music.
```

Prompt pattern, keyframe (first/last frame):

```
Use the first image as the opening frame and the second image as the closing frame. One continuous shot, no jump cuts.
[Exact camera path or transition between them, for example: the camera slowly orbits a quarter turn to the left while she walks from the doorway to the window.]
The last frame reveals [state]. Sound: [ ].
```

## 6. Editing

A generated take stays live in the conversation, and uploaded footage of 15 s or less can join it. Everything you describe is something the model may re-render, so **describe only the change**.

| Avoid | Write |
|---|---|
| A long retelling of the whole clip plus the addition | "Add a cat that jumps onto the bench, she begins to pet it. Keep everything else the same." |
| "Make the whole scene feel warmer and more cinematic with moodier colour and deeper shadows" | "Change the light to low golden hour. Keep everything else the same." |

| Rule | Detail |
|---|---|
| One change per turn | Compound instructions break consistency far more often than single ones |
| Edits reach the whole clip | All 15 s, including a switch to the other aspect ratio |
| Say what stays | "Keep the people, their dialogue and the camera move the same." |
| Camera is editable | "Change the camera angle to over the violinist's shoulder." |
| Action is editable | "The lights of the apartments start turning on in sync with the music." |

Examples from Google's guide of single-change edits: "Change the butterfly to a bee." "Change the ships to be made from white origami paper." "Edit this keeping everything the same. Add animated motion effects coming out of the skateboard."

## 7. Extension, first/last frame, loops, 9:16 recut

**Extend.** Tell the model what happens next, including a quoted line or a music cue. The clock restarts: 0 s is the start of the new footage.

```
Extend this video. The scene continues: she closes the greenhouse door behind her and walks into the rain. The music fades out and leaves only the downpour.
```

Path to 30 s: generate 15 s, extend 10 s, extend 5 s (or 10 + 10 + 10 from a 10 s start).

**First and last frame (3-10 s).** Define the first frame, the exact camera path or transition between, and what the last frame reveals. Example pattern: "A close-up low-angle shot of [A] transitions as the camera whip-pans to the side, revealing [B]. One continuous shot, no jump cuts."

**Perfect loop.** Pass the same still as opening and closing frame and say so: "Use the same image as the opening and the closing frame. The clip returns to where it began."

**9:16 recut.** Approve the landscape master first, then ask for 9:16 as a follow-up. The reframe is an edit on the take you already like, not a fresh roll.

## 8. On-screen text

Spell out exactly what each surface says, including background signage, or the model invents text. Packaging typography holds steadier through camera moves in 1.2. English is fully supported; other scripts come back unevenly (check every frame). Text can be animated in sync with visuals ("word by word, one word on screen at a time, each with a different animated style, paced to a rhythm").

## 9. Character consistency

- Google's advice: have a model write an exhaustive verbal description of the character's facial features, then **copy and paste the entire unchanged description into every scene prompt**. Gemini can also generate several scene prompts from the final description.
- Attach reference images (up to 3 per person, 2 people).
- Reference images may be real-life or made with an image model.
- Attach all references before the first generation, and keep the scene's through-line the same across turns.
- The voice cannot be uploaded; direct it in text ("warm, dry, mid-40s male voice, unhurried") and let consistency carry across turns.

## 10. Limits and weak spots

| Limit | What happens | Work-around |
|---|---|---|
| Fast action and complex physics | Sport and crowded collisions are named as in development | Keep motion readable, avoid collisions |
| Non-English on-screen text | Uneven | Keep text in English or check every frame |
| No audio input | Cannot upload voice or music | Direct audio in text; use Seedance for audio-clocked work |
| Mid-clip script changes | Weak spot | One through-line per generation, then extend |
| Compound edits | Break consistency | One change per turn |
| Uploaded-footage edit in EEA/Switzerland/UK | Unavailable | Edit clips generated in the session |
| Safety filters | Apply to prompts, input media and output; a block returns a content error | Rephrase; avoid real-person likenesses |

## 11. Templates

### 11a. One continuous 15 s beat

```
Fifteen seconds, one continuous shot, no cuts. [Shot size] at [angle] of [subject with identity anchors] [one main action] in [location, time, weather].
0-5 s: [establish/approach]. 5-11 s: [turn or realization, visible behavior]. 11-15 s: [arrival and hold].
[Light: single motivated source and quality]. [Lens and depth of field]. The camera [single move with extent], ending on [framing].
[Palette and grain]. Sound: [ambience], [foley], [designed effect], [dialogue lines with language] or "no dialogue". [Music or "no music, just room tone"].
```

### 11b. Timecoded multi-beat 15 s with hard cuts

```
Fifteen seconds. Cinematic [genre/look]. [Subject identity block, unchanged].
[0-4s] [Wide/static]: [action]. [4-8s] Cut to [insert/close-up]: [action]. [8-12s] Cut to [medium OTS]: [action]. [12-15s] [pull-out/hold]: [end state].
Light: [ ]. Sound: [layers]. No captions.
```

### 11c. Reference to video, two people

```
The woman from the first three images and the man from the next three images [do one action] in [location].
Keep their faces, hair and wardrobe exactly as in the photographs. [Camera and light]. 
She says: "[line]" [tone, language]. He answers: "[line]". Sound: [ambience], no music.
```

### 11d. Whole-clip edit

```
[One change]. Keep everything else the same.
```

### 11e. Extension

```
Extend this video. The scene continues: [one new action, with any quoted line]. [Camera continues / pulls back in one continuous movement]. [Audio change].
```

### 11f. Aspect-ratio recut

```
Recut this approved take as 9:16 vertical. Keep the subject framed and the camera move the same.
```

### 11g. Using Gemini as the prompter

```
Act as an expert prompter for a generative AI video model. Look at this image and write a prompt that [instruction]. Make it comprehensive and detailed.
```
After generation, ask Gemini to check the output against brand or story guidelines and flag anything for human review.

## 12. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Invented music or a random score | Audio not specified | State the audio; say "no music, just room tone" |
| Several shots when you wanted one | Structure not stated | "Single continuous shot, no scene cuts" |
| Edit changed unrelated things | Edit prompt too descriptive | Describe only the change; add "keep everything else the same" |
| Reference sketch used as frame 1 | Role not stated | "The drawing is a guide only" |
| Scene destabilised after a late reference | Reference added mid-conversation | Attach everything up front |
| Invented or garbled text | Text not spelled out | Give exact words for every sign; keep to English |
| Direction changes weakly mid-clip | Weak spot | One through-line per generation, then extend |
| Fast action looks wrong | Named limit | Simplify and slow the motion |
| Identity drifts between turns | Description changed | Paste the identical character block; attach references |
| Old tag prompt behaves oddly | Deprecated tags | Replace tags with plain role descriptions |

## 13. Access, API notes, sources

- Access: Gemini app, Google Flow, Google Cloud (Gemini Enterprise Agent Platform / Interactions API), and partners such as Replicate, Vercel AI Gateway, fal and Morphic. Resolution and option menus differ by host.
- Replicate example: `replicate.run("google/gemini-omni-1.2-flash", input={"prompt": "...", "video": "https://.../clip.mp4"})` for edits; reference images and options are listed on the model page. Check parameter names there before scripting.
- Google Cloud REST uses the Interactions endpoint with `model`, `input` (text, image, video parts), `response_format` (video, aspect ratio, resolution), and `generation_config` (for example `seed`, and `video_config.task` such as `edit`). Copy exact fields from Google's current docs.
- Sources used: Google DeepMind Gemini Omni prompt guide, Google Cloud video docs (generate, image, first/last frame, edit, best practices), Morphic "Gemini Omni Flash 1.2 guide" (5 Nov 2026 update), Replicate model page, Vercel AI Gateway listing.
