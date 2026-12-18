---
name: meta-muse-ugc-director
description: Official Meta Muse Video 2 (muse-video-2.0 / "Muse Pro") UGC Director Skill for ZeroLens UGC Studio. Adapts Meta's video generation best practices specifically for 4–30s UGC ads, product demos, unboxing, ASMR, voice cloning (@Audio1), multi-reference identity locking (@Image1..@Image20), seamless extensions (previous_video), and UGC video edits (reference_videos). Use whenever engine is muse-video-2 or the user asks for Meta Muse Pro UGC prompting, voice cloning, or 30s single-take UGC ads.
---

# Meta Muse Pro (`muse-video-2.0`) — UGC Director Skill

Use this skill whenever directing, prompting, extending, or troubleshooting **Meta Muse Pro (`muse-video-2.0`)** videos in ZeroLens UGC Studio (`src/features/UGCStudio`, `server/routes/museVideoRoutes.js`).

---

## 1. Core UGC Reference Binding (Mandatory)

Meta Muse 2 works out each reference's role strictly from how you name it in the prompt. Tags (`@Image1`, `@Image2`, `@Audio1`, `@Video1`) are **case-sensitive**, count from `1` per media type, and MUST match attached media (a stray tag returns `400`).

| UGC Slot | Tag | Required Prompt Phrasing | Why |
| :--- | :--- | :--- | :--- |
| **Person** | `@Image1` | `The creator from @Image1 ...` | Always use a named subject ("the creator from `@Image1`"), never bare `@Image1` as a noun. |
| **Product** | `@Image2` | `... holding and demonstrating the exact product from @Image2 ...` | Name the held prop and keep it visible in hand so it doesn't vanish across movement. |
| **Stage / Location** | `@Image3` | `The whole scene takes place in @Image3.` | Without assigning it as the setting, Muse 2 can render a place photo as a poster or screen on a wall. |
| **Cloned Voice** | `@Audio1` | `The creator from @Image1 speaks with the voice of @Audio1 and says, "<exact script>".` | Binds speaker + voice + exact words together so Muse doesn't repeat the voice sample's words. |
| **Previous Clip (Extension)** | `previous_video` | `Continue seamlessly from the previous video ...` | Always call it `"the previous video"` — NEVER `@Video1` (`@Video1` is only for `reference_videos`). |

*(If a slot is empty, shift indices sequentially so every `@ImageN` exists in `reference_images`.)*

---

## 2. Positive Prompting & Zero Production Notes

- **Describe ONLY what is seen and heard in this clip.** Never include production notes like `"add captions later"`, `"title card here"`, or `"trim this part"` — Muse 2 will render them into the footage.
- **Prefer positive phrasing.** Say `"wearing a warm beige sweater in sunlit room"` instead of `"not wearing dark clothes, no studio bokeh"`. Naming unwanted objects can cause them to appear.
- **Keep the user's own wording.** Do not heavily over-rewrite a user's UGC prompt; preserve their phrasing and add only the required reference bindings and audio cues.

---

## 3. Product Labels & On-Screen Text Lock

Whenever a UGC product has visible brand lettering, price tags, or packaging text:
1. Quote the **exact visible words** in the prompt.
2. State that the lettering is already printed before the shot begins and stays unchanged through hand movement and camera tilts:
   > `Use @Image2 for the product's design and existing lettering. All lettering on the product is already printed before the shot begins and remains unchanged as the creator tilts and holds it toward the camera.`
3. Name surfaces that should remain blank if unwanted invented text appears.

---

## 4. Voice Cloning, Dialogue & Sound Rules

### Natural UGC Word Budget (with actions, product handling & breaths)
Target **~2.2 words/sec** (max **2.5 words/sec**):
- **10s:** ~22 words (max 25)
- **15s:** ~33 words (max 38)
- **20s:** ~44 words (max 50)
- **30s:** ~66 words (max 75)

### Mode A: Voice Cloning (`@Audio1` — speak ANY new script in the user's cloned voice)
- **Skip all voice adjectives** (never write `"warm baritone"`, `"bright energetic female voice"` when `@Audio1` is attached — Muse follows the adjectives instead of the audio sample!).
- Best voice sample length: **10–12 seconds** of clean solo speech (WAV preferred, MP3 accepted).
- Put the exact spoken line in quotes **once**, bound to the speaker:
  > `The creator from @Image1 speaks with the voice of @Audio1 and says, "I've been using this serum every morning for two weeks and my skin feels so calm." No music.`

### Mode B: Exact Audio Lip-Sync (pre-recorded VO or Gemini/ElevenLabs TTS)
- Attach the WAV/MP3 as `@Audio1` and put this exact line on its **own final line**:
  > `Copy the audio from @Audio1 as is.`
- **Never** combine `Copy the audio from @Audio1 as is.` with `previous_video` (Meta rejects with `invalid_request`). Use Mode A for extensions.

### Sound Constraints (Only add what you actually need)
- **Standard UGC with speech:** End with `No music.` (keeps clean room tone + natural product handling foley).
- **Silent / Calm ASMR / Product-Only:** End with `No speech. No music.` (without `"no speech"`, characters may start talking on their own).

---

## 5. Clip Length, Single-Take 30s & Extensions

| Target Length | Strategy on Muse Pro |
| :--- | :--- |
| **4–12s** | Generate in **one take** (sweet spot for tight beat accuracy). |
| **13–30s** | Generate in **one continuous take**. For 20–30s clips, include `"One continuous shot, no cuts."` if you want to prevent accidental jump cuts. |
| **Over 30s (e.g. 40s–60s)** | Generate a **20–30s opening**, then chain **8–10s extensions** via `previous_video: { video_id }`. |

### Rules for Extensions (`previous_video`)
1. **Re-attach `@Image1` (Person), `@Image2` (Product), and `@Audio1` (Voice)** on every extension clip so face, outfit, product, and voice never drift.
2. Keep `ratio` identical across the chain (`9:16` throughout).
3. Use `"Continue seamlessly from the previous video..."` for continuous action, or `"Hard cut to..."` for a new angle/scene.
4. Never attach the previous clip's last frame as an image reference on a continuous join.

---

## 6. UGC Video Editing (`reference_videos`)

- State edits plainly: `"Make the room lighting warmer"`, `"Change the jacket to olive green"`.
- Avoid `"preserve 100%, ONLY change X"` (can return an unchanged copy).
- When restyling with a reference image, state explicitly: `"Restyle @Video1, do not continue it."`
- To preserve the original speech during a visual-only edit, end with: `Keep @Video1's original audio unchanged.`

---

## 7. Quick UGC Troubleshooting

| Issue | Fix |
| :--- | :--- |
| Stage photo appears as a poster on the wall | Explicitly write: `The whole scene takes place in @Image3.` |
| Cloned voice doesn't sound like `@Audio1` | Remove all voice adjectives from prompt; use a 10–12s clean solo clip; bind speaker + `@Audio1` + exact quoted script. |
| Character talks during silent ASMR | Add `No speech.` |
| Accidental jump cut in 20–30s UGC take | Add `One continuous shot, no cuts.` |
| Product label text looks garbled | Quote exact product lettering in prompt and state it is already printed and stays unchanged through motion. |
| Face or voice drifts in 45s/60s extension | Pass `@Image1`, `@Image2`, and `@Audio1` on every extension clip. |

---

## 8. UGC Motion Control (`@Video1` Driving Video + Face / Product / Voice Swap)

When a user uploads a reference video (`<= 30s`) in UGC Studio's **Motion Reference** slot (`refVideoFile`):
1. **Backend Video Normalization (`server/routes/museVideoRoutes.js`):**
   - Automatically prepares the uploaded video with `ffmpeg` to Meta's exact rules: padded (never cropped) to exact target dimensions (`720x1280` for `9:16`, `1280x720` for `16:9`, `720x720` for `1:1`) so the full body stays in frame, exact `24 fps`, pixel rotation applied (`rotate=0`), stereo 48 kHz AAC audio, capped at `30s`, then uploaded via `POST /v1/files` (`file_id`) into `reference_videos`.
2. **Role Swap Prompting (`buildMuseVideoPrompt`):**
   - Explicitly starts with: `Restyle @Video1, do not continue it. Recreate the exact body motion, hand gestures, facial energy, pacing, framing, and camera movement from @Video1.`
   - Swaps the actor → `the creator from @Image1`, swaps the product → `the exact product from @Image2` (locking lettering), optionally replaces setting → `The whole scene takes place in @Image3.`, and speaks the UGC script using the creator's or cloned voice (`@Audio1`).
3. **Duration Matching:**
   - Automatically matches clip `duration` to the uploaded motion reference video's length (clamped `4–30s`).

