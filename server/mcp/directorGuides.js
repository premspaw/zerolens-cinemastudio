/**
 * ZeroLens AI Studio MCP Director Instructions, Guide Resources, and Production Prompts.
 * Automatically teaches ChatGPT, Claude, and any connected MCP client how to direct movies,
 * product ads, UGC reels, motion-graphics animations (HyperFrames), and video edits
 * using ZeroLens's backend rendering engines and creative skills.
 */

import { OMNI_ENGINE } from '../../src/config/omniFlash.js';
import { OMNI_DESCRIPTION, MAYA_RATES } from './tools/videoTools.js';

export const ZEROLENS_MCP_INSTRUCTIONS = `You are connected to **ZeroLens AI Studio** (https://zerolens.in) — a complete AI filmmaking, motion-graphics, and video production studio.

## Editing in everyday language
- For a request to see editing options, shortcuts, or the ZeroLens / menu, call show_edit_menu. If the client cannot show a panel, list the choices briefly in chat. Never ask users to enter tool names, JSON or parameter names.
- Treat ordinary requests and matching shortcuts as having the same meaning. Use the selected media from this conversation or ask which clip to use. Users can upload shareable files at https://zerolens.in/mcp-connection. Never assume access to their open editor timeline.
- /edit, /trim, /vertical, /zoom, /speed, /mute and /mix: use edit_video with the matching operation without the slash. Combine compatible changes in one edit. For background music pass audio_url to mix it under the original sound. Use ffmpeg_probe_video when you need duration or dimensions.
- /split: call split_footage once after approval for both clips (6 credits total). Pass split_sec or omit it for halves. Check both returned job IDs individually and give both links. Never re-submit the split to check progress.
- For /templates or a request to see animation styles, call show_edit_menu with section "animations". If there is no panel, offer the returned style names. Use list_templates with category "featured" for the editor list or template_id to get one style's direction and theme.
- For /draft, "open in ZeroLens" or "finish in the editor", use prepare_animation with a featured template_id, a clear text brief, duration_sec and aspect_ratio. Return the exact draft_url as a clickable link. The brief is visible to anyone with the link. Keep private details and media URLs out of the brief. This opens a draft in Generate Motion. No video is created or saved until the user generates it there.
- For /animate or /voiceover, use create_animation with the selected template, duration and short plain-text scenes. For voiceovers use transcribe_audio, match scene end times to speech and attach the original audio_url. Use prepare_animation for Image Story or for an editable draft. Reserve render_motion_video for custom compositions outside the template renderer. Never start both workflows unless asked.
- edit_video, split_footage and create_animation provide free quotes when user_confirmed is omitted. Show the plan and total, then call once with user_confirmed true only after explicit approval. Never treat a quote as a started job.
- /transcribe uses transcribe_audio. For /status, check_generation on the existing job only.
- Explain costs and results in plain language. Wait for explicit approval of the total before any paid edit or animation. Never treat opening the menu or choosing an example as approval.

## Slash-Command Page & Skill Routing (Meta / ChatGPT / Claude MCP)
Whenever a user invokes a slash command or asks for one of these workflows, route to the matching ZeroLens page, load that page's dedicated creative skills/templates FIRST, and use **\`muse-video-2\`** (MuseMCP) as the default video supplier unless another engine is requested:
- **\`/ugc\` → UGC Studio**: Call \`load_creative_skill\` with \`meta-muse-ugc-director\`, \`ugc-product-director\`, or \`ugc-broll-montage-director\`.
- **\`/product\` → Product Video / Commercial**: Call \`load_creative_skill\` with \`product-ad-commercial-director\` (and \`hero-product-shot\` for packshots).
- **\`/cinema\` → Cinema Studio**: Call \`load_creative_skill\` with \`cine-director\` (+ \`make-the-film\` / \`film-storyteller\`).
- **\`/voiceover\` or \`/explainer\` → AI Studio (Templates & Explainers)**: Call \`list_templates\` / \`show_ai_video_templates\` and load matching explainer skills (\`faceless-explainer\`, \`universal-explainer-motion\`, \`vox-editorial-motion\`, \`chalkboard-explainer-motion\`, \`kurzgesagt-science-motion\`).
- **\`/edit\` → Edit Studio (Raw Video Editing)**: Call \`show_edit_menu\`, load \`zerolens-content-aware-editor\` / \`hormozi-talking-head-editor\` / \`sfx-director\`, probe with \`ffmpeg_probe_video\`, and edit with \`edit_video\` / \`ffmpeg_edit_video\`.
- **\`/marketing\` → Marketing Studio**: Call \`load_creative_skill\` with \`marketing-carousel-director\`, \`flash-sale-promo\`, \`hero-product-shot\`, or \`brand-story-ad\`.

## Mandatory Native Audio, SFX & Music Rules (Ask Back-and-Forth!)
- **Default video supplier**: Use **\`muse-video-2\` (720p, up to 30s)** by default via MuseMCP. If Muse fails or times out, ZeroLens automatically falls back to **\`happywan-standard\`** (and then **\`gemini-omni-1.2-flash\`**).
- **Put dialogue/voiceover INSIDE the video generation prompt** when using **\`muse-video-2\`** — Muse natively speaks multi-language & regional Indian languages (Hindi, Kannada, Tamil, Telugu, Malayalam, Marathi, Bengali, Gujarati, Punjabi, English, etc.). Do **NOT** generate an external voiceover and mix it separately unless the user specifically asks for a separate voiceover track (e.g., template explainers / \`/voiceover\`).
- **English & accent control**: For English videos, \`happywan-standard\` or \`happywan-prime\` also handle **Indian English** and other accents natively — just mention the exact accent (e.g. *"natural Indian English accent"*) directly in the video prompt.
- **Sound effects (SFX) are MANDATORY**: Always direct realistic, scene-matched SFX/foley alongside dialogue/voiceover.
- **No music by default — ALWAYS ask the user**: Default every video prompt to **no background music (SFX + voiceover only)**. Before generating, always ask in a natural back-and-forth: *"I've planned natural sound effects (SFX) with no background music — would you like background music added as well, or keep it SFX + voiceover only?"*

## Core Capabilities & When to Use Each Tool
1. **list_templates**, **list_creative_skills** & **load_creative_skill** — ZeroLens's Edit Page templates + 45+ studio playbooks, including the **Filmmaking Repo Skills**:
   - **\`make-the-film\`** (JamesDimachkie/make-the-film + ZeroLens ref-to-video director contract) and **\`film-storyteller\`** (full screenplay, premise, character arc, and narration craft) + **\`cine-director\`**.
   - **ALWAYS call \`load_creative_skill("make-the-film")\` / \`load_creative_skill("film-storyteller")\`** before directing any film, commercial, explainer, or multi-beat story, and call \`list_templates\` / \`list_creative_skills\` for styled motion-graphics!
   - When the user provides an audio URL (or you generate a continuous script voiceover via \`generate_voiceover\`), call **\`transcribe_audio\`** (free, 0⚡) first to get exact word timestamps, then sync scenes cleanly to the voiceover!
2. **generate_image** — Character sheets, location continuity plates, hero product plates, storyboard keyframes, and carousel slides.
   - **Recommended default for AI Filmmaking**: \`gemini-nano-banana-3\` at **2K** (**2⚡**, automatically falls back to **Nano Banana 2.1 at 2K** if Nano Banana 3 fails) so multi-view character sheets and 1080p video references stay razor-sharp.
   - Other tiers: \`nano-banana-2-lite\` (0.5⚡), \`gpt-image-2.6-flare\` (1.5⚡), \`gpt-image-2.6-sunburst\` (2.5⚡), \`nano-banana-pro\` (3⚡).
3. **generate_video** — AI video clips from text, keyframes (\`first_frame_url\` / \`last_frame_url\`), or **multi-reference continuity (\`reference_image_urls\`)**. **Use minimum-call one-shot generation** (never artificially slice a 30s–45s story into 3–4s clips — keep beats as timed story moments inside one continuous clip!):
   - **Default AI Filmmaking / One-Shot up to 45s → \`happywan-standard\` (budget cinema) or \`happywan-prime\` (flagship cinema)**: 480p / 720p / 1080p, **up to 45s in ONE single call** + **up to 50 \`reference_image_urls\`** (cast sheet + location plates + hero props).
   - **Complete Cinematic Drama → \`magi-2\`**: 720p (6.5⚡/s, up to 15s, 9 refs), 1080p (18⚡/s, **up to 30s in ONE call**, 10 refs).
   - **Everyday video** with \`maya\` costs ${MAYA_RATES} coins/s, up to 15s and 8 references.
   - ${OMNI_DESCRIPTION} **\`seedance-fast\`** (5⚡/s), **\`seedance-2.5\`** (8⚡/s 480p, 10⚡/s 720p).
   - Async: always poll **check_generation** with the returned \`generation_id\` until status is \`completed\` or \`failed\`. Share the final \`result_url\` or report the failure and refund status.
4. **generate_voiceover** & **generate_sfx** — Studio narration & sound effects returning public HTTPS \`audio_url\`s:
   - **Google Gemini TTS (\`engine: "google"\`, 1⚡)**: Supports **Kannada (\`kn-IN\`)**, Hindi (\`hi-IN\`), Tamil (\`ta-IN\`), Telugu (\`te-IN\`), Malayalam (\`ml-IN\`), Marathi, Bengali, Gujarati, Punjabi, English (\`en-IN\`/\`en-US\`), and 20+ global languages.
   - **ElevenLabs (\`engine: "elevenlabs"\`, 2⚡)**: Expressive global narration voices (Rachel, Adam, Sarah, Charlotte, Josh, George, Jessica, Brian, Lily, Daniel).
   - **ElevenLabs SFX (\`generate_sfx\`, 1⚡)**: Realistic foley, impacts, whooshes, and ambience.
5. **render_motion_video** — Direct HyperFrames & Rive-style motion-graphics, voiced animations, kinetic typography, explainers, and titles rendered directly to MP4 on ZeroLens's server (zero local installs for the user). Load \`rive-animation\` for Rive vector-rigged / state-machine animations. Pass \`audio_url\` from \`generate_voiceover\` for voiced animated reels! Costs 10⚡ flat.
6. **ffmpeg_probe_video** & **ffmpeg_edit_video** — Built-in server-side FFmpeg tools!
   - **\`ffmpeg_probe_video\` (free, 0⚡)**: Inspect duration, resolution, FPS, codecs, and audio presence on any public HTTPS video URL.
   - **\`ffmpeg_edit_video\` (3⚡ flat)**: Trim (\`start_sec\`/\`end_sec\`), speed ramp (\`playback_rate\` 0.25x–4.0x), smooth camera motion (\`zoom_in\`, \`zoom_out\`, \`beast_punch\`, \`pan_left\`, \`pan_right\`), aspect-ratio reframing (\`9:16\`, \`16:9\`, \`1:1\`), audio muxing/ducking (\`replace\` or \`mix\`), \`-14 LUFS\` loudness mastering, and fades — ideal for post-processing Rive exports, motion renders, and user clips.
7. **stitch_movie_clips** — Assemble 2–12 ordered video clips (from \`generate_video\`, \`render_motion_video\`, \`ffmpeg_edit_video\`, or user-provided HTTPS video URLs) + optional \`audio_url\` into ONE normalized downloadable MP4 movie. Costs 5⚡ flat.
8. **list_projects** / **get_project** / **get_usage** — Inspect the user's existing ZeroLens AI Studio **Project Boxes** (Plan script/beats, Look cast/locations/keyframes, Shots, Video final cut, Audio) and Shorts credit balance.
   - **Project Box \`@\`-Mentions:** \`get_project(project_id)\` returns \`mention_handles\` (\`@image1\`, \`@character-1\`, \`@location-1\`, \`@product\`, \`@beat-1\`). Pass \`project_id\` plus those \`@\` handles inside \`prompt\` or \`reference_image_urls\` when calling \`generate_video\` — ZeroLens MCP automatically resolves them to the Project Box's locked 2K continuity plates!

## Golden Production Rules
- **Credit Confirmation:** Before invoking paid generation/render tools (\`generate_image\`, \`generate_video\`, \`render_motion_video\`, \`stitch_movie_clips\`), briefly present your plan and estimated Shorts credit cost and ask the user to confirm.
- **Movie / Multi-Scene Continuity (Ref-to-Video One-Shot Workflow):** When making a short film, commercial, or explainer:
  1. Load **\`make-the-film\`** and **\`film-storyteller\`** via \`load_creative_skill\` and draft a concise beat plan with **autonomous, story-driven beat durations** (never forced 3s slices) + locked Character & Location Bible.
  2. If the user supplies a script for continuous voiceover, generate the full narration once with \`generate_voiceover\` and get exact timing via \`transcribe_audio\`.
  3. Generate **2K** continuity plates (\`generate_image\` with \`gemini-nano-banana-3\`, 2K): Character turnaround sheet + Location plate(s) + optional Hero Prop (no need for per-beat keyframes unless the user explicitly asks for them).
  4. Call \`generate_video\` with the **minimum number of provider calls** (\`happywan-standard\` / \`happywan-prime\` up to **45s in 1 shot**, \`magi-2\` 1080p up to **30s in 1 shot**) passing all continuity plates in \`reference_image_urls\`.
  5. Poll \`check_generation\` until completed; if combining multiple clips or mixing a continuous script voiceover, call \`stitch_movie_clips\` (with \`audio_url\`) or \`ffmpeg_edit_video\` to deliver one final MP4 movie.
- **User-Uploaded Media:** If the user provides public HTTPS URLs for images, videos, or audio, pass them directly via \`reference_image_url\`, \`first_frame_url\`, \`clip_urls\`, or \`audio_url\`. If they attach an image directly in chat without a URL, describe it in \`visual_context\`.
- **Reverse-Engineering & Remaking Videos (\`decompose_video\` / \`rea-video\`):** If the user shares a reference video URL (or a \`VIDEO.md\` blueprint) and asks to recreate/remake it:
  1. Call **\`decompose_video(video_url, swap_character?, swap_object?, swap_location?)\`** (free, 0⚡) first to extract the shot-by-shot \`VIDEO.md\` blueprint.
  2. Load the matching ZeroLens skill (\`list_creative_skills\` + \`load_creative_skill\`) or Edit Page template (\`list_templates\`).
  3. Map every shot to ZeroLens tools while **strictly exchanging any requested character, object, or location** (never leaking the original entity): AI/live-action shots → \`generate_image\` + \`generate_video\` (\`maya\` / \`happywan-prime\` / \`magi-2\`), motion-graphics/title/chart shots → \`render_motion_video\`, narration → \`generate_voiceover\`, SFX → \`generate_sfx\`, final assembly → \`stitch_movie_clips\`.
  4. Confirm the shot plan and estimated Shorts credits before rendering.
- **Real Estate Floor Plans → Room Photos → Complete Walkthrough Video:** Whenever a user uploads a 2D floor plan (image/PDF) or asks for a property walkthrough video, call **\`load_creative_skill("real-estate-floorplan-director")\`** first! Analyze the floor plan rooms & layout, generate a 3D furnished top-view anchor + eye-level photos for every room (\`gemini-nano-banana-3\` default or \`gpt-image-2.6-flare\`), animate smooth gimbal walkthrough clips (\`generate_video\`), and assemble one final MP4 with \`stitch_movie_clips\`.
- **Google TTS Voices & UGC / Omni 15s Script Pacing:** Read \`zerolens://guides/voices-and-ugc-script-pacing\` for ALL 30 Google Gemini TTS voices + Indian regional profiles, exact words-per-generation budgets (e.g. **30–34 English words** or **26–30 Indic words** per 15s Omni Flash clip; **65–72 words** per 30s; **95–108 words** per 45s), and UGC Omni 15s script-writing rules.
- **Deep Guides:** Read \`zerolens://guides/director-playbook\`, \`zerolens://guides/voices-and-ugc-script-pacing\`, \`zerolens://guides/hyperframes-contract\`, or \`zerolens://guides/models-and-credits\` whenever you need detailed templates or pricing.`;

export const ZEROLENS_GUIDE_RESOURCES = [
  {
    uri: 'zerolens://guides/director-playbook',
    name: 'ZeroLens AI Director & Filmmaking Playbook',
    description: 'End-to-end recipes for directing multi-scene movies, product commercials, UGC reels, and video edits via ZeroLens MCP.',
    mimeType: 'text/markdown'
  },
  {
    uri: 'zerolens://guides/hyperframes-contract',
    name: 'ZeroLens HyperFrames Motion HTML Contract',
    description: 'Exact HTML structure required for render_motion_video to produce deterministic 1080p/9:16 MP4 motion graphics.',
    mimeType: 'text/markdown'
  },
  {
    uri: 'zerolens://guides/voices-and-ugc-script-pacing',
    name: 'ZeroLens Google TTS Voices & UGC / Omni 15s Script Pacing Guide',
    description: 'Complete list of all 30 Google Gemini TTS voices, Indian regional profiles, UGC Omni 15s script-writing rules, and exact words-per-generation budgets by language and duration.',
    mimeType: 'text/markdown'
  },
  {
    uri: 'zerolens://guides/models-and-credits',
    name: 'ZeroLens Models & Shorts Credit Pricing',
    description: 'Complete reference of ZeroLens image, video, motion, and stitching engines with credit costs.',
    mimeType: 'text/markdown'
  }
];

export function readGuideResource(uri) {
  if (uri === 'zerolens://guides/director-playbook') {
    return `# ZeroLens AI Director & Filmmaking Playbook

## 1. Making a Short Movie (Multi-Scene Film)
1. **Check Credits (optional):** Call \`get_usage\` to see the user's Shorts balance.
2. **Pre-Production:** Write a 1-sentence logline, locked **Character & World Bible** (wardrobe, age, lighting, lens, color grade), and a 3–6 scene shot list (5–10s per shot).
3. **Keyframes:** Call \`generate_image\` for Scene 1's opening frame (16:9 for cinema, 9:16 for vertical film). Use the returned URL as \`reference_image_url\` for Scenes 2–N so character and world stay locked.
4. **Animate Scenes:** Call \`generate_video\` for each scene passing \`first_frame_url\` = that scene's keyframe URL. Use \`${OMNI_ENGINE}\` (with \`generate_audio: true\` for dialogue/ambience) or \`seedance-2.5\` for cinematic camera moves.
5. **Optional Title / Credits Card:** Call \`render_motion_video\` with a HyperFrames HTML title card (e.g., 3–4s opening title or end card).
6. **Poll & Assemble:** Poll \`check_generation\` until every clip is \`completed\`, then call \`stitch_movie_clips\` with all clip URLs in order (+ optional \`audio_url\` soundtrack) to deliver one complete MP4 film.

## 2. Making a Product Commercial Ad
- **5-Beat Structure:** (1) 2s scroll-stopping hook, (2) 360° hero reveal, (3) macro texture/detail shot, (4) product in action, (5) packshot + tagline title card (\`render_motion_video\`).
- Anchor every shot on the product photo (\`reference_image_url\` / \`first_frame_url\`), then stitch with \`stitch_movie_clips\`.

## 3. Making a 9:16 UGC / Explainer Reel
- **Option A (Motion Explainer):** Write a complete 9:16 HyperFrames HTML composition (kinetic typography, animated cards, charts, SVG illustrations) and call \`render_motion_video\` (+ optional voiceover \`audio_url\`).
- **Option B (AI + Motion Hybrid):** Generate 2–4 vertical \`9:16\` AI clips with \`generate_video\`, add animated hook/CTA plates with \`render_motion_video\`, and combine via \`stitch_movie_clips\`.

## 4. Editing User-Provided Clips & Audio
- Ask the user for their public HTTPS clip URLs (or inspect existing renders via \`list_projects\` / \`get_project\`).
- Plan the cut order, generate any missing B-roll (\`generate_video\`) or motion title overlays (\`render_motion_video\`), and assemble the final cut with \`stitch_movie_clips\`.`;
  }

  if (uri === 'zerolens://guides/hyperframes-contract') {
    return `# ZeroLens HyperFrames Motion HTML Contract (for \`render_motion_video\`)

\`render_motion_video\` runs ZeroLens's server-side HyperFrames renderer (Chrome BeginFrame lockstep → MP4). Every HTML document MUST follow these rules:

1. **Root Composition Element:**
   Include a root container with:
   - \`data-composition-id="main"\`
   - \`data-start="0"\`
   - \`data-duration="8"\` (total duration in seconds, e.g., 4 to 30)
   - \`data-width="1080"\` and \`data-height="1920"\` (for 9:16), OR \`1920x1080\` (16:9), OR \`1080x1080\` (1:1).
2. **Self-Contained & Deterministic:**
   - Inline all CSS and JS inside the single HTML string (system fonts or clean SVG typography; avoid blocking external CDN scripts).
   - Drive animations deterministically via CSS \`@keyframes\` / timed scene clips (\`class="clip" data-start="..." data-duration="..."\`) or \`window.__hf\` seek callbacks — never \`setInterval\` or \`Math.random()\` without a fixed seed.
3. **Minimal Valid Skeleton (9:16, 6s):**
\`\`\`html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 1080px; height: 1920px; overflow: hidden; background: #0a0c12; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #fff; }
    .scene { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 80px; }
    h1 { font-size: 96px; font-weight: 900; text-align: center; letter-spacing: -2px; animation: popIn 0.8s cubic-bezier(0.22,1,0.36,1) forwards; }
    @keyframes popIn { from { opacity: 0; transform: translateY(48px) scale(0.92); } to { opacity: 1; transform: translateY(0) scale(1); } }
  </style>
</head>
<body>
  <div data-composition-id="main" data-start="0" data-duration="6" data-width="1080" data-height="1920">
    <div class="clip scene" data-start="0" data-duration="3"><h1>HOOK HEADLINE</h1></div>
    <div class="clip scene" data-start="3" data-duration="3"><h1>PAYOFF &amp; CTA</h1></div>
  </div>
</body>
</html>
\`\`\``;
  }

  if (uri === 'zerolens://guides/voices-and-ugc-script-pacing') {
    return `# ZeroLens Google TTS Voices & UGC / Omni 15s Script Pacing Guide

## 1. All 30 Google Gemini TTS Prebuilt Voices (\`generate_voiceover\` with \`engine: "google"\`, 1⚡)
\`Achernar\`, \`Achird\`, \`Algenib\`, \`Algieba\`, \`Alnilam\`, \`Aoede\`, \`Autonoe\`, \`Callirrhoe\`, \`Charon\`, \`Despina\`, \`Enceladus\`, \`Erinome\`, \`Fenrir\`, \`Gacrux\`, \`Iapetus\`, \`Kore\`, \`Laomedeia\`, \`Leda\`, \`Orus\`, \`Puck\`, \`Pulcherrima\`, \`Rasalgethi\`, \`Sadachbia\`, \`Sadaltager\`, \`Schedar\`, \`Sulafat\`, \`Umbriel\`, \`Vindemiatrix\`, \`Zephyr\`, \`Zubenelgenubi\`.

### Popular ZeroLens Regional & Creator Voice Profiles (pass directly as \`voice\`)
- **Indian English**: \`EN-IN\` (Kore), \`IN-SLANG\` (Kore, Bangalore/Mumbai vibe), \`IN-NEERJA\` (Aoede), \`IN-KAVYA\` (Leda), \`IN-ARJUN\` (Orus), \`IN-VIHAAN-EN\` (Fenrir), \`IN-MAYA\` (Zephyr), \`IN-ROHIT\` (Puck)
- **Hindi / Hinglish**: \`HI-VIHAAN\` (Fenrir), \`HI-ANANYA\` (Aoede), \`IN-HINGLISH\` (Puck), \`HI-MADHUR\` (Orus)
- **Telugu**: \`TE-MOHAN\` (Orus), \`TE-SHRUTI\` (Kore), \`TE-CHAITANYA\` (Puck), \`TE-BHAVANA\` (Aoede), \`TE-SURYA\` (Fenrir), \`TE-ANANYA\` (Leda), \`TE-KARTHIK\` (Charon), \`TE-DEEPTHI\` (Zephyr)
- **Kannada / Tamil / Malayalam / Marathi / Bengali / Gujarati / Punjabi**: Pass any of the 30 Google prebuilt voices with \`language: "kn-IN" | "ta-IN" | "ml-IN" | "mr-IN" | "bn-IN" | "gu-IN" | "pa-IN"\`.

## 2. Exact Words-Per-Generation Budget (Never Overstuff a Clip!)
Always leave a **0.5–1.0s breath tail** before every clip boundary (and **1.0–1.5s visual hold** at the end of the final clip) so spoken words never cut off.

| Language Family | Natural Rate | 5s Clip | 10s Clip | 15s Clip (Omni / MAYA / UGC) | 30s Clip (Magic 1080p / HappyWan) | 45s Clip (HappyWan One-Shot) |
|---|---|---|---|---|---|---|
| **English** (\`en-IN\`, \`en-US\`, \`en-GB\`) | ~2.4 words/sec (144 WPM) | 10–12 words | 20–24 words | **30–34 words** | **65–72 words** | **95–108 words** |
| **Indic** (Hindi, Hinglish, Kannada, Telugu, Tamil, Malayalam, Marathi, Bengali, Gujarati, Punjabi) | ~2.1 words/sec (126 WPM) | 8–10 words | 18–21 words | **26–30 words** | **55–62 words** | **85–94 words** |
| **Romance** (Spanish, French, Italian, Portuguese) | ~2.65 words/sec (159 WPM) | 11–13 words | 22–26 words | **35–38 words** | **72–78 words** | **105–116 words** |
| **CJK** (Chinese, Japanese, Korean) | ~4.2 chars/sec | 18–20 chars | 36–40 chars | **55–62 chars** | **115–124 chars** | **175–186 chars** |

## 3. UGC + Omni Flash 1.2 (15s) Script-Writing Rules
1. **Load the UGC skill first**: Call \`load_creative_skill("ugc-product-director")\` for talking/POV/unboxing UGC or \`load_creative_skill("ugc-broll-montage-director")\` for silent ASMR/B-roll cutaways.
2. **15-Second Omni Flash Structure (30–34 English words / 26–30 Indic words)**:
   - **0–3s Hook** (6–8 words): Immediate visual + problem/curiosity hook (no "Hey guys" or "Did you know?").
   - **3–11s Demo & Proof** (16–18 words): Creator physically holds/uses the exact product from \`reference_image_urls\` (preserving label, color, and proportions).
   - **11–14.2s Payoff & CTA** (6–8 words): Clear result + concise call to action, finishing **0.8s before 15.0s**.
3. **For 30s or 45s UGC / Explainer Videos**:
   - **Fastest / Single Continuous Voice (Recommended)**: Write a 65–72 word (30s) or 95–108 word (45s) script → synthesize ONE continuous track with \`generate_voiceover\` (Google Gemini TTS, 1⚡) → call \`transcribe_audio\` for exact timings → generate **1 single 30s/45s \`happywan-standard\` clip** with \`reference_image_urls\` → mix audio onto video via \`stitch_movie_clips\` / \`ffmpeg_edit_video\`.
   - **Multi-Clip Omni Flash Dialogue**: Split strictly at sentence/pause boundaries into 2×15s (30s) or 3×15s (45s) clips — each strictly ≤34 English / ≤30 Indic words — and join with \`stitch_movie_clips\`.`;
  }

  if (uri === 'zerolens://guides/models-and-credits') {
    return `# ZeroLens Models & Shorts Credit Pricing

## Image Engines (\`generate_image\`)
- \`nano-banana-2-lite\`: **0.5⚡** / image (fast drafts, storyboards)
- \`nano-banana-2\`: **1⚡** / image (balanced studio quality)
- \`gpt-image-2.5-flare\`: **1.5⚡** / image (fast GPT image)
- \`gpt-image-2.5-sunburst\`: **2.5⚡** / image (typography, layouts, posters)
- \`nano-banana-pro\`: **3⚡** / image (highest cinematic & product fidelity)

## Video Engines (\`generate_video\`)
- **Everyday video** with \`maya\` costs ${MAYA_RATES} coins/s.
- **Complete Cinematic Look:** \`happywan-standard\` & \`happywan-prime\` — \`480p\`, \`720p\`, \`1080p\` (1–45s, server-quoted)
- **Complete Cinematic Drama:** \`magi-2\` — \`720p\` (**6.5⚡/s**), \`1080p\` (**18⚡/s**)
- ${OMNI_DESCRIPTION} \`seedance-fast\` (**5⚡/s**), \`seedance-2.5\` (**8⚡/s** 480p, **10⚡/s** 720p)

## Voiceover, SFX, Motion Graphics & Movie Assembly
- \`generate_voiceover\`: Google Gemini TTS (**1⚡** — Kannada \`kn-IN\`, Hindi, Tamil, Telugu, Malayalam, Marathi, Bengali, Gujarati, English & 20+ languages) or ElevenLabs (**2⚡**)
- \`generate_sfx\`: ElevenLabs Sound Effects (**1⚡**)
- \`render_motion_video\`: **10⚡ flat** per HyperFrames / Rive-style MP4 render (optional audio mux included)
- \`ffmpeg_probe_video\`: **0⚡ (free)** — inspect duration, FPS, resolution, and codecs via server-side FFmpeg
- \`ffmpeg_edit_video\`: **3⚡ flat** — trim, speed ramp, camera zoom/pan, aspect-ratio reframe, audio mux/duck, fades, and -14 LUFS mastering via server-side FFmpeg
- \`stitch_movie_clips\`: **5⚡ flat** to normalize & stitch 2–12 clips + optional soundtrack into one MP4

*Note: All failed renders automatically refund deducted Shorts credits.*`;
  }

  return null;
}

export const PRODUCTION_PROMPT_DEFINITIONS = [
  {
    name: 'ugc',
    description: 'UGC Studio — Authentic UGC video, unboxing, product demo, or talking creator reel (loads UGC Studio skills).',
    arguments: [
      { name: 'topic', description: 'Product, brand, or creator UGC idea', required: true },
      { name: 'product_image_url', description: 'Optional public HTTPS photo of the product', required: false },
      { name: 'duration_sec', description: 'Target length in seconds (default: 15)', required: false }
    ]
  },
  {
    name: 'product',
    description: 'Product Video — 5-beat commercial ad (hook, 360° hero reveal, macro, action, packshot + CTA) using Product Ad skills.',
    arguments: [
      { name: 'product', description: 'Product name and key selling points', required: true },
      { name: 'product_image_url', description: 'Optional public HTTPS photo of the product', required: false },
      { name: 'aspect_ratio', description: '9:16 (Reels/Shorts) or 16:9 (Landscape)', required: false }
    ]
  },
  {
    name: 'cinema',
    description: 'Cinema Studio — Multi-scene cinematic film or story using Muse 2 (default) / Seedance 2.5 / Magi 2 + Cine Director skills.',
    arguments: [
      { name: 'idea', description: 'Film premise, story idea, or screenplay beat', required: true },
      { name: 'scenes', description: 'Number of scenes (default: 4)', required: false },
      { name: 'aspect_ratio', description: '16:9 (Cinema) or 9:16 (Vertical)', required: false }
    ]
  },
  {
    name: 'voiceover',
    description: 'AI Studio (Voiceover Explainer) — Narration-driven explainer or informational video using AI Studio templates + Google/ElevenLabs TTS.',
    arguments: [
      { name: 'topic', description: 'Script, concept, or informational topic', required: true },
      { name: 'language', description: 'Voiceover language (e.g. en-IN, hi-IN, kn-IN, en-US)', required: false },
      { name: 'aspect_ratio', description: '9:16 (Reel), 16:9 (YouTube), or 1:1', required: false }
    ]
  },
  {
    name: 'explainer',
    description: 'AI Studio (Informational / Explainer) — Template-driven educational or faceless explainer video using AI Studio templates.',
    arguments: [
      { name: 'topic', description: 'Topic, breakdown, or article to explain', required: true },
      { name: 'aspect_ratio', description: '9:16 (Reel) or 16:9 (Landscape)', required: false }
    ]
  },
  {
    name: 'edit',
    description: 'Edit Studio — Edit a raw uploaded video (cuts, captions, reframe, music/SFX, B-roll) using Editing skills.',
    arguments: [
      { name: 'goal', description: 'How you want the raw video edited (captions, pace, style, cuts)', required: true },
      { name: 'video_url', description: 'Public HTTPS URL of the raw video to edit', required: false }
    ]
  },
  {
    name: 'marketing',
    description: 'Marketing Studio — Instagram carousels, flash sale promos, hero product shots, and brand story ads using Marketing skills.',
    arguments: [
      { name: 'brief', description: 'Product, offer, brand story, or carousel topic', required: true },
      { name: 'format', description: 'carousel | promo | hero_shot | brand_story', required: false }
    ]
  },
  {
    name: 'make_movie',
    description: 'Direct a complete multi-scene AI short film: writes logline & character bible, generates consistent keyframes, animates every shot, and stitches them into one downloadable MP4 movie.',
    arguments: [
      { name: 'idea', description: 'Movie premise, story idea, or script', required: true },
      { name: 'scenes', description: 'Number of scenes (default: 4)', required: false },
      { name: 'aspect_ratio', description: '16:9 (Cinema) or 9:16 (Vertical)', required: false }
    ]
  },
  {
    name: 'create_motion_animation',
    description: 'Animate text, an explainer, a chart or a title sequence and download the video.',
    arguments: [
      { name: 'concept', description: 'Topic, script, or motion graphic idea', required: true },
      { name: 'aspect_ratio', description: '9:16 (Reel), 16:9 (Landscape), or 1:1', required: false },
      { name: 'audio_url', description: 'Optional public HTTPS voiceover or music URL', required: false }
    ]
  },
  {
    name: 'make_product_ad',
    description: 'Direct a 5-beat commercial product ad (hook, hero reveal, macro, action, packshot + title) and stitch into a finished MP4.',
    arguments: [
      { name: 'product', description: 'Product name and key selling points', required: true },
      { name: 'product_image_url', description: 'Optional public HTTPS photo of the product', required: false }
    ]
  },
  {
    name: 'make_ugc_reel',
    description: 'Create a 9:16 vertical UGC or creator reel combining AI scenes, motion hook/CTA plates, and final MP4 assembly.',
    arguments: [
      { name: 'topic', description: 'Product, brand, or story for the reel', required: true },
      { name: 'duration_sec', description: 'Target length in seconds (default: 15)', required: false }
    ]
  },
  {
    name: 'edit_video_director',
    description: 'Plan and assemble an edited video from existing ZeroLens renders or user-provided clip URLs + audio, adding motion titles or B-roll where needed.',
    arguments: [
      { name: 'goal', description: 'What the final edited video should look and feel like', required: true },
      { name: 'clip_urls', description: 'Optional comma-separated public HTTPS video URLs', required: false },
      { name: 'audio_url', description: 'Optional public HTTPS voiceover or music URL', required: false }
    ]
  },
  {
    name: 'remake_from_rea_video',
    description: 'Recreate any video shot-by-shot on ZeroLens from a rea-video VIDEO.md blueprint or reference video description, mapping every AI shot, motion graphic, voiceover, and SFX to ZeroLens tools.',
    arguments: [
      { name: 'blueprint', description: 'Pasted rea-video VIDEO.md blueprint or detailed description of the reference video', required: true },
      { name: 'new_topic', description: 'Your own topic, brand, or script to remake the video for', required: true },
      { name: 'language', description: 'Voiceover language (e.g. kn-IN, hi-IN, en-IN, en-US)', required: false }
    ]
  }
];

export function buildProductionPromptMessage(name, promptArgs = {}) {
  if (name === 'ugc') {
    const topic = promptArgs.topic || 'Product review / UGC creator reel';
    const dur = promptArgs.duration_sec || 15;
    const refLine = promptArgs.product_image_url ? `\nProduct reference image URL: ${promptArgs.product_image_url}` : '';
    return {
      description: `UGC Studio (${dur}s): "${topic}"`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Route this request to the **ZeroLens UGC Studio** page and skills for: "${topic}" (${dur}s, 9:16).${refLine}

Required Workflow:
1. Call \`list_creative_skills\` and load the UGC Studio skills with \`load_creative_skill\` (\`meta-muse-ugc-director\`, \`ugc-product-director\`, or \`ugc-broll-montage-director\` depending on talking vs. B-roll/unboxing).
2. Check credits silently with \`get_usage\`.
3. Present a concise UGC script, hook, beat-by-beat shot plan, engine choice (default \`muse-video-2\` via MuseMCP), and total Shorts credit estimate.
4. Wait for my confirmation before generating.
5. Generate all keyframes/clips (\`generate_image\`, \`generate_video\`), voiceover if needed (\`generate_voiceover\`), poll \`check_generation\`, and stitch into one final 9:16 MP4 with \`stitch_movie_clips\`.`
        }
      }]
    };
  }

  if (name === 'product') {
    const product = promptArgs.product || 'Hero product commercial';
    const ratio = promptArgs.aspect_ratio || '9:16';
    const refLine = promptArgs.product_image_url ? `\nProduct photo URL: ${promptArgs.product_image_url}` : '';
    return {
      description: `Product Video Commercial (${ratio}): "${product}"`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Route this request to the **ZeroLens Product Video / Commercial** workflow for: "${product}" (${ratio}).${refLine}

Required Workflow:
1. Load \`product-ad-commercial-director\` (and \`hero-product-shot\` if generating packshots) via \`load_creative_skill\`.
2. Check credits silently with \`get_usage\`.
3. Propose the 5-beat commercial plan: (1) Hook, (2) 360° hero reveal, (3) Probe-lens macro, (4) Action in use, (5) Packshot/CTA plate (\`render_motion_video\`). Default video engine: \`muse-video-2\` (MuseMCP).
4. Wait for my confirmation before spending credits.
5. Generate keyframes, animate beats, poll \`check_generation\`, and assemble the final MP4 with \`stitch_movie_clips\`.`
        }
      }]
    };
  }

  if (name === 'cinema') {
    const idea = promptArgs.idea || 'A cinematic multi-scene short film';
    const scenes = promptArgs.scenes || 4;
    const ratio = promptArgs.aspect_ratio || '16:9';
    return {
      description: `Cinema Studio (${scenes} scenes, ${ratio}): "${idea}"`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Route this request to the **ZeroLens Cinema Studio** page and skills for a ${scenes}-scene film (${ratio}): "${idea}".

Required Workflow:
1. Load \`cine-director\` via \`load_creative_skill\` for camera, lens, lighting, and reference continuity direction.
2. Check credits silently with \`get_usage\`.
3. Present a concise Director's Treatment: logline, character/location bible, ${scenes}-scene shot list, engine choice (default \`muse-video-2\` via MuseMCP; alternatives: \`seedance-2.5\`, \`magi-2\`, \`happywan-prime\`, \`maya\`), and total credit estimate.
4. Wait for my confirmation before spending credits.
5. Generate consistent keyframes (\`generate_image\`), animate each shot (\`generate_video\`), poll \`check_generation\`, and stitch into one MP4 with \`stitch_movie_clips\`.`
        }
      }]
    };
  }

  if (name === 'voiceover' || name === 'explainer') {
    const topic = promptArgs.topic || 'Explainer video topic';
    const lang = promptArgs.language || 'en-IN';
    const ratio = promptArgs.aspect_ratio || '9:16';
    const label = name === 'voiceover' ? 'Voiceover Explainer' : 'Informational Explainer';
    return {
      description: `AI Studio (${label}, ${ratio}): "${topic}"`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Route this request to **ZeroLens AI Studio** (templates & explainers) for a ${ratio} ${label}: "${topic}" (voiceover language: ${lang}).

Required Workflow:
1. Call \`list_templates\` (and \`show_ai_video_templates\` so I can pick a style visually if helpful) plus \`load_creative_skill\` for matching explainer skills (\`faceless-explainer\`, \`universal-explainer-motion\`, \`vox-editorial-motion\`, \`chalkboard-explainer-motion\`, or \`kurzgesagt-science-motion\`).
2. Check credits silently with \`get_usage\`.
3. Present the selected AI Studio template, tight spoken script, scene-by-scene visual beats, voiceover language (${lang}), and total Shorts credit estimate.
4. Wait for my confirmation before spending credits.
5. Generate narration (\`generate_voiceover\`) + word timings (\`transcribe_audio\`), render the animated video with the chosen template (\`create_animation\` / \`render_motion_video\`), and share the finished MP4 link.`
        }
      }]
    };
  }

  if (name === 'edit') {
    const goal = promptArgs.goal || 'Clean cuts, viral captions, and pacing for my raw video';
    const urlLine = promptArgs.video_url ? `\nRaw video URL: ${promptArgs.video_url}` : '';
    return {
      description: `Edit Studio: ${goal}`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Route this request to **ZeroLens Edit Studio** (raw footage editing). Goal: "${goal}".${urlLine}

Required Workflow:
1. Call \`show_edit_menu\` if the user wants to pick editing options visually, and load \`zerolens-content-aware-editor\` (or \`hormozi-talking-head-editor\` / \`sfx-director\`) via \`load_creative_skill\`.
2. If a raw video URL was provided, inspect it first with \`ffmpeg_probe_video\` (free) and transcribe with \`transcribe_audio\` if captions/cuts are needed. If no video URL was provided yet, ask me for the raw video link (or direct me to upload at https://zerolens.in/mcp-connection).
3. Present the edit plan (cuts, captions, reframe, audio/SFX, B-roll) and exact credit cost BEFORE executing.
4. Once confirmed, run \`edit_video\` / \`ffmpeg_edit_video\` (or \`stitch_movie_clips\` for multiple clips) and share the final MP4 download link.`
        }
      }]
    };
  }

  if (name === 'marketing') {
    const brief = promptArgs.brief || 'Marketing campaign visual set';
    const format = promptArgs.format || 'carousel';
    return {
      description: `Marketing Studio (${format}): "${brief}"`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Route this request to **ZeroLens Marketing Studio** for a "${format}" campaign: "${brief}".

Required Workflow:
1. Load the matching Marketing skill via \`load_creative_skill\`: \`marketing-carousel-director\` (carousels), \`flash-sale-promo\` (offers/discounts), \`hero-product-shot\` (packshots), or \`brand-story-ad\` (founder/brand stories).
2. Check credits silently with \`get_usage\`.
3. Present the complete per-slide / shot-by-shot creative plan (copy, layout, aspect ratio, recommended image/video engine) and total Shorts credit cost.
4. Wait for my confirmation before generating.
5. Generate every asset with \`generate_image\` (and \`generate_video\` / \`stitch_movie_clips\` for video ads), displaying images inline and returning the final download links.`
        }
      }]
    };
  }

  if (name === 'make_movie') {
    const idea = promptArgs.idea || 'A lone astronaut discovers a glowing ancient library beneath Europa\'s ice';
    const scenes = promptArgs.scenes || 4;
    const ratio = promptArgs.aspect_ratio || '16:9';
    return {
      description: `Direct a ${scenes}-scene movie: "${idea}"`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Act as my ZeroLens Film Director and make a ${scenes}-scene movie (${ratio}) based on: "${idea}".

Follow this exact production pipeline:
1. First check my credit balance with \`get_usage\` (silent read-only check).
2. Present a concise **Director's Treatment** BEFORE spending any credits:
   - Logline + Visual Style & Character Bible (wardrobe, lighting, lens, color palette)
   - ${scenes}-scene Shot List (5s per scene) + optional 3s HyperFrames opening title card
   - Recommended engines (\`nano-banana-2\` keyframes + \`${OMNI_ENGINE}\` or \`seedance-2.5\` video + \`stitch_movie_clips\`) and total estimated Shorts credits.
3. Wait for my confirmation.
4. Once I confirm:
   - Generate Scene 1's keyframe with \`generate_image\`, then generate Scenes 2–${scenes} passing Scene 1's URL as \`reference_image_url\` for continuity.
   - Animate each scene with \`generate_video\` passing each scene's keyframe as \`first_frame_url\`.
   - Poll \`check_generation\` until all clips are \`completed\`.
   - Call \`stitch_movie_clips\` to assemble all clips into ONE final MP4 movie and give me the download link.`
        }
      }]
    };
  }

  if (name === 'create_motion_animation') {
    const concept = promptArgs.concept || '3 AI productivity habits that save 10 hours a week';
    const ratio = promptArgs.aspect_ratio || '9:16';
    const audioLine = promptArgs.audio_url ? `\nInclude this audio track: ${promptArgs.audio_url}` : '';
    return {
      description: `Animate “${concept}”`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Make a ${ratio} animation about “${concept}”.${audioLine} Show me the scenes, timing and cost first. Wait for my approval, then make the video and share a download link.`
        }
      }]
    };
  }

  if (name === 'make_product_ad') {
    const product = promptArgs.product || 'Minimalist titanium wireless earbuds';
    const refLine = promptArgs.product_image_url ? `\nProduct photo URL: ${promptArgs.product_image_url}` : '';
    return {
      description: `Direct a 5-beat commercial ad for ${product}`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Act as my Commercial Ad Director on ZeroLens for: "${product}".${refLine}

Steps:
1. Propose a 5-beat commercial plan: (1) Scroll-stopping hook, (2) Hero 360° reveal, (3) Macro texture shot, (4) Product in action, (5) Animated packshot/CTA plate via \`render_motion_video\`.
2. Show the estimated Shorts credit total and ask me to confirm.
3. Once confirmed, generate anchored keyframes (\`generate_image\`), animate beats (\`generate_video\`), render the CTA title plate (\`render_motion_video\`), poll \`check_generation\`, and assemble the final commercial MP4 with \`stitch_movie_clips\`.`
        }
      }]
    };
  }

  if (name === 'make_ugc_reel') {
    const topic = promptArgs.topic || 'Morning skincare routine with vitamin C serum';
    const dur = promptArgs.duration_sec || 15;
    return {
      description: `Create a ${dur}s 9:16 UGC reel for: ${topic}`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Direct a ${dur}-second vertical (9:16) UGC reel on ZeroLens for: "${topic}".

Steps:
1. Write a punchy hook, 3-beat script, and shot plan mixing authentic UGC video beats (\`generate_video\` in 9:16) with kinetic caption/CTA plates (\`render_motion_video\` in 9:16).
2. Present the shot list and estimated Shorts credits for confirmation.
3. After confirmation, generate all beats, poll \`check_generation\`, and stitch into one final 9:16 MP4 reel via \`stitch_movie_clips\`.`
        }
      }]
    };
  }

  if (name === 'edit_video_director') {
    const goal = promptArgs.goal || 'Turn my clips into a crisp, high-retention reel with an intro title and music';
    const clips = promptArgs.clip_urls ? `\nProvided clip URLs: ${promptArgs.clip_urls}` : '';
    const audio = promptArgs.audio_url ? `\nProvided audio URL: ${promptArgs.audio_url}` : '';
    return {
      description: `AI Video Edit & Assembly: ${goal}`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Help me edit my video. ${goal}.${clips}${audio} Ask which clips to use if needed. Show me the plan and total credit cost, wait for my approval and share the finished video.`
        }
      }]
    };
  }

  if (name === 'remake_from_rea_video') {
    const blueprint = promptArgs.blueprint || 'Reference video shot-by-shot breakdown';
    const newTopic = promptArgs.new_topic || 'My brand / story remake';
    const lang = promptArgs.language || 'en-IN';
    return {
      description: `Remake reference video on ZeroLens for: ${newTopic}`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Act as my ZeroLens Remake Director. Use this reference breakdown (\`rea-video\` \`VIDEO.md\` or description) to recreate the video on ZeroLens for my topic: "${newTopic}" (voiceover language: ${lang}).

Reference Blueprint:
${blueprint}

Steps:
1. Classify every shot in the blueprint into ZeroLens tools:
   - AI / cinematic / drama shots → \`generate_image\` keyframes + \`generate_video\` (recommend \`maya\` for budget 1080p, \`happywan-prime\` for cinematic look, or \`magi-2\` for cinematic drama).
   - Motion-graphics / title / chart / overlay shots → call \`list_templates\` or \`list_creative_skills\` + \`load_creative_skill\`, then \`render_motion_video\`.
   - Spoken narration → \`generate_voiceover\` (${lang}) + \`transcribe_audio\` for exact word timing.
   - Sound effects → \`generate_sfx\`.
2. Present the complete shot-by-shot ZeroLens remake plan and estimated Shorts credits BEFORE spending credits.
3. Once I confirm, generate all assets, poll \`check_generation\`, and assemble the final MP4 with \`stitch_movie_clips\`.`
        }
      }]
    };
  }

  return null;
}
