---
name: story-beat-reel-template
description: >
  End-to-end automated pipeline for creating high-retention, beat-synced illustrated
  story reels (9:16, 1080x1920) modeled on viral moral/mythological fable reels.
  Uses Gemini 4 Hydrogen as Brain 1 (Story Director & Beat-Sync Architect),
  Nano Banana Lite for rapid style-locked 1:1 illustrated frames, and
  Gemini 4 Neon as Brain 2 (Execution Agent & FFmpeg Camera-Motion Renderer).
---

# Story-Beat Illustrated Reel Template (`story-beat-reel-template`)

## 1. Forensic Blueprint of the Reference Reel

Measured directly from the reference reel (`720x1280`, 30 fps, 43.5s story + 4.0s endcard):

| Parameter | Reference Measurement | 1080p Production Target |
| :--- | :--- | :--- |
| **Output Resolution & FPS** | `720x1280` (9:16), 30 fps | `1080x1920` (9:16), 30 fps, H.264 (`yuv420p`) |
| **Top Black Letterbox Bar** | `241px` (18.8% of height) | `360px` (`y = 0..360`) — holds persistent 2-line Hook Title |
| **Center Artwork Window** | `720x759` (aspect `0.95` ≈ 1:1) | `1080x1140` (`y = 360..1500`) — 1:1 images fill cleanly with zero distortion |
| **Bottom Black Letterbox Bar** | `280px` (21.9% of height) | `420px` (`y = 1500..1920`) — holds karaoke word-synced subtitles |
| **Total Visual Beats** | 44 illustrated frames in 43.5s | 30–48 frames per 35–50s story |
| **Pacing / Cut Rhythm** | Avg `0.99s` (`0.40s` min – `2.27s` max) | Action beats: `0.6s–0.9s`; Dialogue/Reveal beats: `1.1s–2.2s` |
| **Transitions** | 100% crisp hard cuts (0ms) | Hard cuts locked to exact spoken clause boundaries |
| **Camera Motion** | Continuous gentle zoom-out (`~1.7%–3.5%/s`) | Supersampled FFmpeg `zoompan` (`1.08 → 1.00` zoom-out default, plus zoom-in / pan accents) |
| **Top Hook Typography** | 2 lines centered: Line 1 Yellow, Line 2 White + Emoji | Bold Sans (`#FACC15` Line 1, `#FFFFFF` Line 2), persistent across full reel |
| **Bottom Subtitles** | 2–4 words/chunk, Yellow active word + White text | `.ass` karaoke/highlight captions (`#FACC15` active, `#FFFFFF` base) |
| **Audio Mix** | Authoritative narrator + cinematic orchestral BGM | Voiceover normalized to `-14 LUFS`, BGM sidechain-ducked `-18 dB` to `-22 dB` |

### Why This Format Retains Viewers
1. **Clause-Level Visual Synchronization**: Every 3–6 spoken words triggers a new illustration showing the *exact literal action, object, or emotion* being spoken — the viewer never has to imagine what's happening.
2. **Dual-Layer Zoom-Out**:
   - **Micro Camera Motion**: Each frame smoothly pulls back (`1.08x → 1.00x`) via FFmpeg `zoompan`, keeping visual momentum alive during 1–2s holds.
   - **Macro Narrative Scale-Out**: Framing progressively expands across 5 story acts:
     - **Act 1 (0–15%) — Hook & Solo Action**: Tight close-up / medium shot on 1 underdog performing an impossible task.
     - **Act 2 (15–38%) — Skepticism & Visual Gag**: Two-shot dialogue + humorous visual proof (e.g., measuring tape, question mark icon, thought bubble).
     - **Act 3 (38–55%) — Unity & Wide Pull-Back**: Wide establishing shot showing hundreds/thousands joining the protagonist.
     - **Act 4 (55–85%) — Cosmic / High-Stakes Climax**: Bird's-eye / grand-scale reveal, intervention, and triumphant resolution.
     - **Act 5 (85–100%) — Modern Relatable Moral**: Quick visual transfer to everyday human life delivering the punchline moral.

---

## 2. Two-Brain Agent Architecture

### Brain 1: `gemini-4-hydrogen` (Story Director & Beat-Sync Architect)
**Responsibilities:**
- Convert any user prompt, topic, fable, brand story, or lesson into a 35–50 second high-retention voiceover script.
- Lock a single `STYLE_LOCK` and `CHARACTER_BIBLE` so every generated image looks like it belongs to the same illustrated comic book.
- Decompose the narration into 30–48 clause-level beats (`0.6s–2.2s` each) mapped to the 5-Act Scale-Out Arc.
- Output strict JSON (`storyboard.json`) containing narration text, exact Nano Banana Lite prompts, camera motion type, and hook title.

### Image Generator: `Nano Banana Lite`
**Responsibilities:**
- Generate `1:1` (`1024x1024`) illustrations in parallel batches for every beat in `storyboard.json`.
- Always prepend `STYLE_LOCK` + relevant `CHARACTER_BIBLE` entries verbatim to every beat prompt.
- Never include text, subtitles, logos, or watermarks inside the generated image (except intentional in-world comic props explicitly requested like `"30 cm"` on a measuring tape or comic `?` / `!` symbols).

### Brain 2: `gemini-4-neon` (Execution Agent & FFmpeg Assembler)
**Responsibilities:**
- Call TTS (or ingest user's voiceover `.mp3`/`.wav`) and run word-level timestamp alignment (Whisper / forced aligner) to overwrite estimated beat durations with exact spoken timestamps (`start_sec`, `end_sec`).
- Execute parallel Nano Banana Lite image generation, verify every `frames/beat_XX.png` exists and is non-corrupt, and retry any failures.
- Generate `subtitles.ass` with yellow-highlight karaoke timing aligned to the voiceover.
- Run `render_story_reel.py` (FFmpeg pipeline) to apply jitter-free supersampled camera motions, composite onto the `1080x1920` letterbox canvas with the top 2-line hook title, burn `.ass` subtitles, mix voiceover + ducked BGM, and verify the final `.mp4`.

---

## 3. Brain 1 (`gemini-4-hydrogen`) Master System Prompt

Use this exact prompt when calling `gemini-4-hydrogen` to generate `storyboard.json`:

```text
You are the Story Director for a viral 9:16 illustrated story reel engine.
Given a user's story idea, moral, or topic (and target language), produce a complete
beat-synced JSON storyboard designed for Nano Banana Lite image generation and FFmpeg rendering.

STRICT RULES:
1. Total spoken duration: 35–50 seconds (~95–135 words).
2. Break the script into 30–48 ultra-tight visual beats. Each beat MUST correspond to ONE
   spoken clause (2–6 words, ~0.6s–1.8s). Never stretch one image across multiple actions.
3. Follow the 5-Act Scale-Out Arc:
   - Act 1 (Beats 1–6): Tight close-up / medium shot of solo protagonist + impossible action.
   - Act 2 (Beats 7–16): Second character arrives, skeptical dialogue, visual gag/icon (?, !, measurement).
   - Act 3 (Beats 17–24): Wide pull-back revealing massive group/crowd uniting.
   - Act 4 (Beats 25–38): Grand aerial/climax scale, dramatic turning point, resolution.
   - Act 5 (Beats 39–44): Modern everyday human scene demonstrating the final moral.
4. Define a strict `style_lock` (2D clean-ink comic storybook illustration, bold dark outlines,
   warm sunlit gouache painting, expressive cartoon faces, vibrant colors, crisp details, 1:1 square,
   no subtitles, no watermarks) and a `character_bible` describing each recurring character's exact
   colors, clothing, markings, and proportions.
5. For every beat, assign `camera_motion`:
   - Default to "zoom_out" (slow 1.08 -> 1.00 pull-back) for 70% of beats.
   - Use "zoom_in" (1.00 -> 1.08) for sudden shock, anger, or punchline close-ups.
   - Use "pan_right" or "pan_left" for sweeping crowds, flying, or coastlines.
6. Output ONLY valid JSON matching the schema below. No markdown commentary outside JSON.
```

---

## 4. Nano Banana Lite Prompt Assembly Rules

When Brain 2 (`gemini-4-neon`) calls **Nano Banana Lite** for beat `i`, assemble the final prompt deterministically:

```text
{style_lock}.
Characters in scene: {expanded character_bible descriptions for beat.characters}.
Shot framing: {beat.shot_type}.
Scene action: {beat.image_prompt}.
Aspect ratio: 1:1 square. Full bleed illustration with zero borders, zero UI, zero captions.
```

---

## 5. Exact Voiceover-to-Beat Synchronization Protocol

1. Concatenate all `beat.narration` strings into one continuous script and generate the full voiceover (`audio/voiceover.mp3`) in a single TTS pass (or use uploaded voiceover).
2. Run word-level timestamp alignment to get exact spoken word timestamps.
3. Map each beat's clause words to the aligned word timestamps:
   - `beat[0].start_sec = 0.0`.
   - `beat[i].end_sec = beat[i+1].start_sec`.
   - Final beat `end_sec = total voiceover duration + 0.4s`.
4. Generate `subtitles.ass` directly from the same word timestamps.

---

## 6. FFmpeg Camera-Motion & Compositing Engine

Run `scripts/render_story_reel.py --project <project_dir> [--bgm bgm.mp3]` to apply 2x-supersampled `zoompan`, 1080x1920 letterbox padding, persistent 2-line yellow/white hook banner, yellow-highlight ASS karaoke subtitles, and loudnorm/sidechain audio mixing.

