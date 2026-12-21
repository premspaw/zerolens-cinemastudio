---
name: real-estate-floorplan-director
description: Turn any uploaded 2D floor plan (image or PDF) or property reference into an analyzed room-by-room architectural photo set (using Nano Banana 3 or GPT 2.6) and a complete stitched walkthrough video via ZeroLens MCP. Trigger whenever a user uploads a floor plan, asks for a real estate walkthrough, interior staging from a plan, or a property tour video.
---

# Real Estate Floor-Plan-to-Video Director (ZeroLens MCP)

Use this skill whenever the user uploads a **2D floor plan**, **architectural blueprint**, or **property reference photos** and wants photorealistic room photos and/or a complete real-estate walkthrough video.

---

## 1. Decision Gate: Floor Plan Analysis First

When the user uploads a floor plan (image or URL):

1. **Inspect the floor plan geometry carefully** before generating any image:
   - List every visible room/zone in **natural walkthrough order**:
     `Main Entrance / Foyer → Living Room → Dining Area → Kitchen → Balcony / Sit-Out → Master Bedroom → Master Bath → Bedroom 2 / Guest Room → Utility / Study` (only include rooms actually present on the plan).
   - Note **exact spatial relationships**: which rooms connect directly, door locations, window walls, balcony orientation, kitchen layout (L-shaped, island, parallel), and approximate proportions.
   - Note any **exterior / facade** cues if an elevation is provided.
2. **Lock the Architectural & Interior Style Bible** (keep identical across every room):
   - **Design Style**: Ask or default to `Modern Luxury` / `Minimalist Indian` / `Contemporary` (or match user's request).
   - **Shared Material Palette**: Flooring (e.g., warm Italian marble or wide-plank oak), wall finish (matte warm off-white / limewash), ceiling height (`~9.5–10 ft` with concealed cove lighting), wood/metal hardware accents, and daylight mood (e.g., golden morning sunlight entering from the balcony/window walls).
   - **Camera Standard**: `24mm–28mm rectilinear architectural lens, eye-level 1.4m tripod height, true vertical walls, straight level horizon, zero wide-angle distortion, zero people, zero text/labels/watermarks`.
3. **Present the Plan & Confirm Credits Before Running Paid Tools**:
   - Show the detected room tour order, chosen interior style, and let the user pick their **Image Engine** (2 options):
     - **`gemini-nano-banana-3`** (Nano Banana 3 — default, `1.5⚡` at 1K / `2⚡` at 2K, best architectural fidelity & lighting)
     - **`gpt-image-2.6-flare`** (GPT 2.6 Flare — `1.5⚡`, crisp interior staging & fast renders)
   - Recommend a **Video Engine** for the walkthrough clips:
     - **`maya`** (Best value — `4⚡/s` at 1080p, smooth architectural motion)
     - **`happywan-prime`** (Flagship cinema quality)
     - **`magi-2`** (Ultra-detailed luxury realism)
   - State the estimated total Shorts credits (e.g., `1 top-view + N room photos + N video clips + 5⚡ stitch`) and wait for user confirmation (`user_confirmed: true`).

---

## 2. Step-by-Step Production Pipeline

### Step 0 (Recommended for Exact Geometry): Build Deterministic 3D Model (`build_floorplan_3d`)
Before generating any AI room photo, convert the extracted room coordinates (`name, type, x, y, width, length`, `units`, `wall_height`) into a **deterministic, watertight 3D house model** via ZeroLens's built-in **Sculta 3D engine** (`0⚡` credits, GPU-free):
- **Tool**: `build_floorplan_3d`
- **Inputs**: `property`, `units` (`"ft"` or `"m"`), `wall_height` (`10`), `style` (e.g. `"Minimalist Indian"`, `"Modern Luxury"`, `"Indian Contemporary"`, `"Scandinavian"`), and `rooms[]` with exact `x, y, width, length` read from the uploaded 2D floor plan.
- **Outputs**:
  - `glb_url` — interactive 3D house model (`.glb`)
  - `iso_preview_url` — exact 3D isometric cutaway render
  - `top_preview_url` — exact 3D orthographic top-down dollhouse render
  - `cameras[]` — per-room eye-level camera coordinates

Pass `iso_preview_url` / `top_preview_url` as `reference_image_url` in Steps 1–2 so the AI image & video models stay **100% locked to the exact floor plan walls, doorways, windows, and proportions**.

### Step 1: 3D Furnished Top-View Master Anchor (`generate_image`)
Generate **1 overhead 3D cutaway / furnished top-view render** (`aspect_ratio: "1:1"`) anchored to the uploaded floor plan:
- **Tool**: `generate_image`
- **Model**: `gemini-nano-banana-3` (default) or `gpt-image-2.6-flare`
- **Reference**: Pass the uploaded floor plan HTTPS URL as `reference_image_url` (if attached directly in chat without a URL, describe the exact room layout and adjacency in the prompt).
- **Prompt Template**:
  > `Photorealistic overhead 3D furnished top-view architectural cutaway visualization of the supplied 2D floor plan. Strictly preserve exact wall layout, room connectivity, door swings, window placement, and room proportions: [LIST ROOMS & ADJACENCY]. [LOCKED STYLE BIBLE]. Clean daylight architectural render, zero text, zero room labels, zero dimensions, zero watermarks.`

Save the returned URL as `MASTER_TOP_VIEW_URL`.

### Step 2: Room-by-Room Architectural Photographs (`generate_image`)
For each detected room `i` in logical tour order, generate a photorealistic eye-level interior photograph (`aspect_ratio`: `"9:16"` for Reels/Shorts or `"16:9"` for YouTube/client presentations):
- **Tool**: `generate_image`
- **Model**: Same chosen engine (`gemini-nano-banana-3` or `gpt-image-2.6-flare`)
- **Reference**: Pass `MASTER_TOP_VIEW_URL` as `reference_image_url` so flooring, wood tones, wall paint, and lighting match across every room.
- **Prompt Template**:
  > `Photorealistic eye-level interior architectural photograph of the [ROOM NAME] based strictly on the floor plan and 3D furnished top view. Camera positioned at the [ENTRY/CORNER] looking toward [KEY FEATURE/WINDOW/CONNECTED ROOM]. 28mm rectilinear architectural lens, true vertical walls, straight level horizon, realistic 10ft residential ceiling height, natural daylight from [WINDOW/BALCONY DIRECTION]. [LOCKED STYLE BIBLE]. Pure real-world architectural photography, zero AI artifacts, no people, no text, no watermarks, no logos.`

Show the generated room photos to the user (or proceed directly if they asked for the complete video end-to-end).

### Step 3: Smooth Gimbal Walkthrough Clips (`generate_video`)
Animate each room photo into a 5s stabilized walkthrough shot:
- **Tool**: `generate_video`
- **Engine**: `maya` (default 1080p budget walkthrough) or `happywan-prime` / `magi-2`
- **Keyframes**:
  - `first_frame_url`: Room `i` photo URL
  - Optional `last_frame_url`: Room `i+1` photo URL when transitioning cleanly between directly connected spaces (e.g., Living Room → Dining Area).
- **Camera Motion Prompt Rules**:
  - Always use **slow, stabilized architectural gimbal movement** (`slow smooth Steadicam dolly forward`, `gentle 15-degree slow horizontal pan`, `soft push-in toward sunlit balcony doors`).
  - Specify **strict physical stability**: walls, furniture, countertops, and light fixtures remain completely rigid and locked; subtle natural motion only (soft curtain sway, gentle sunlight shimmer).
  - Never use whip pans, handheld shake, or fast zooms.
- Poll `check_generation` for every clip until all are `completed`.

### Step 4: Optional Voiceover & Property Spec Card
- **Voiceover (`generate_voiceover`)**: If the user wants a narrated property tour, write a warm, concise 1-sentence-per-room script (matching total video duration) and call `generate_voiceover` (supports English, Hindi, Kannada, Tamil, Telugu, etc.).
- **Intro / Outro Card (`render_motion_video`)**: Optionally create a clean 3–4s architectural title card (property name, BHK/sq.ft specs, location, contact CTA) via HyperFrames HTML.

### Step 5: Assemble Complete Walkthrough Film (`stitch_movie_clips`)
- Call `stitch_movie_clips` with:
  - `clip_urls`: `[optional_intro_card, room_1_clip, room_2_clip, ..., optional_outro_card]` in exact tour order
  - `audio_url`: optional voiceover URL from Step 4
- Deliver the final downloadable MP4 walkthrough URL + a clean summary of every room photo and clip created.

---

## 3. Quality Checklist Before Delivery
- Every room from the floor plan is accounted for in logical walking order.
- Flooring, wall tone, lighting temperature, and interior style stay consistent from Room 1 to the final room.
- No room labels, measurement text, garbled overlays, or watermarks appear inside generated interior photos.
- Camera motion is slow, level, and architectural (never shaky or warping furniture).
