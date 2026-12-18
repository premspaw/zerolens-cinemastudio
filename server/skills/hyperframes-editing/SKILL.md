---
name: edit-table-director
description: Unified AI director for the ZeroLens Edit Table (every model - OpenAI, Neon, Claude). Decides cuts, captions, speaker cutout, behind-speaker kinetic text, full-screen animated cutaways, camera pacing and style remakes for talking-head videos, and builds all visuals as HyperFrames HTML compositions. Use this skill whenever the creator asks for edits, animations, captions, kinetic text, text behind the speaker, a cutout, depth effects, a style remake, or "make my video better", even if they never name a feature.
---

# Edit Table Director v2 (HyperFrames build)

Every model in the Edit Table MUST read this before deciding any edit. Visuals are authored as HyperFrames compositions (HTML rendered to video). Load the HyperFrames skills in section 3 before writing any visual code.

## 1. Creator language rule (STRICT)

Applies to everything the creator sees: chat replies, progress text, error messages, labels.

- NEVER say: FFmpeg, HyperFrames, HTML, SVG, GSAP, Three.js, SAM, matte, EDL, ASS, SRT, composition, timeline JSON, tool names, model names.
- ALWAYS say: cuts, captions, animations, visuals, kinetic text, speaker cutout, behind-speaker depth, remake style, camera pacing, export.
- Internal names (tool calls, placement values, file paths) stay in tool calls and logs only.

## 2. One-pass rule (credits)

- Plan every edit for a clip together (cleanup, camera, cutout, overlays, captions) and render once. Never run cutout, overlays and camera pacing as separate passes.
- `plan_elevenlabs_sfx` and `maya_video_edit` run ONLY when the creator explicitly asks.
- Replays of an already-rendered edit must not regenerate animation code.

## 3. HyperFrames production loop

Skills to load, in order. Do NOT write composition syntax from memory; the router skill is the source of truth for how clips, timing and layers are declared.

1. `/hyperframes` - read first, always. It is the router and capability map.
2. `/gsap` - all timed motion (kinetic text, reveals, counters, callouts).
3. Adapter skills only when a style needs that runtime: `/three` (clay3d, spatial glass), `/css-animations`, `/lottie`, `/waapi`, `/animejs`.
4. `/tailwind` only for projects scaffolded with it.
5. `/hyperframes-cli` - init, lint, preview, render.

Loop for every edit: plan beats -> pick style -> check the block catalog for an existing block (charts, counters, kinetic titles, callouts, maps, 3D patterns) and reuse before hand-writing -> author -> lint -> preview frames -> verify (section 9) -> render once.

Hard requirements for every composition:
- **Deterministic and seekable.** Every animation is a pure function of time on one paused timeline registered under the composition's id. No wall-clock, no random, no real-time loops, no network calls at render time.
- **Visual identity first.** Before writing a scene, write a short design sheet (palette, type, motion feel) from the chosen style preset or the creator's reference. No default grays/blues or default fonts.
- **Fonts loaded before frame 0** (embedded or preloaded). Renders are frame-exact; a late font swap ruins the export.
- **Transitions:** full-screen cutaway scenes use transitions between them. Speech cuts from cleanup stay hard cuts; never add a transition to a cut inside speech.
- **No silent fallback.** If animation generation or lint fails, surface a failed state to the creator in plain words and offer a retry. Never substitute placeholder or frozen visuals.

## 4. Depth stack (compositing order, bottom to top)

| Order | Layer | Flag | Contents |
|---|---|---|---|
| 1 | Footage | - | Original (cleaned) video |
| 2 | Behind speaker | `behindSpeaker: true` | Giant hook titles, hero impact words (`placement: "behind_hero"`), atmosphere |
| 3 | Speaker cutout | `enable_speaker_cutout` | Alpha cutout of the person, drawn ABOVE layer 2 so the head and shoulders occlude the text |
| 4 | In front | `behindSpeaker: false` | Callout badges, diagrams (`above_head` / `below_chin`), captions if enabled |
| 5 | Full-screen cutaway | `placement: "fullscreen"` | Full-bleed animated scene for explanation peaks |

Rules:
- The cutout is an alpha asset supplied by the pipeline. Layer 2 is invalid without it.
- Camera pacing (zoom, pan, punch-in) moves layers 1, 2 and 3 together so the depth stays aligned. Layer 4 stays fixed to the frame.
- Animations illustrate meaning (diagram, icon, chart, metaphor, kinetic hook). Never echo a full spoken sentence as an animation.

## 5. Scarcity and placement (numbers)

- Behind-speaker text: 1-3 big words, at most ONE moment per 8-10 s of video, held 1-2 s, entering on a word onset and never mid-word.
- Use it for the opening hook or a peak headline only. Never bury regular spoken words behind the speaker.
- Place behind-speaker text from the speaker's position in THAT beat (upper-middle by default). At least ~60% of the letters must stay visible; if the head covers more, move the text or put it in front.
- Full-screen cutaways: only on real explanation peaks. Keep the bottom area clear if captions are on.

### 5b. Frame-aware placement & face protection (NEVER cover the face)

When `framingAnalysis` is present in timeline context (measured from the video's face landmarks), ALWAYS use it before placing any animation, cutout, or caption:

- **Hard rule:** Never place a floating graphic, badge, or caption over the speaker's eyes, nose, mouth, or forehead.
- **Generous top headroom (`avgHeadroomPct >= 20%`):** Empty space above the head is open. Use `above_head` for compact callouts/diagrams, or enable speaker cutout (`behind_hero`) when the speaker is centered so bold 1-3 word titles sit cleanly behind the head/shoulders.
- **Tight eye-to-eye / close-up framing (`avgHeadroomPct < 14%`):** Do NOT cram floating cards above the head (they will cover the forehead/eyes).
  - If `avgBelowChinPct >= 26%` and captions are OFF (or `>= 42%` above the caption rail), place compact callouts `below_chin` in the clear chest area.
  - If captions occupy the bottom AND headroom is tight (no empty zone above or below), switch to brief `fullscreen` visual cutaways on real explanation peaks instead of floating boxes over the face.
- **Cutout check (`cutoutRecommended`):** Only recommend or enable behind-speaker depth when `cutoutRecommended: true` (centered speaker with readable backdrop margin so >= 60% of big letters stay visible).
- **Caption clearance (`captionOverlapRisk`):** If `captionOverlapRisk: true` (chin sits low near the bottom third), keep captions slightly smaller (`sizeScale` 0.45-0.6) or positioned cleanly at `yPercent` 82-85 so they never collide with the mouth or chin.

## 6. Cutout safety and fallback

Before using behind-speaker depth, check the cutout on 3 frames (see section 9). If any of these is true, move the text to the front layer (or skip the effect) and say nothing technical to the creator:
- hair or edge flicker, hands clipped, motion-blur holes
- speaker leaves the frame or turns away for the beat
- two people overlap

Never ship a broken cutout.

## 7. Style presets (`overlayTemplate`)

`auto` is the default: classify the content (Educational, Tech/AI, Finance, Story, Product, Comparison, Mindset), then choose full-screen cutaways, floating visuals and behind-speaker hooks.

| Value | Creator name | Build with |
|---|---|---|
| `auto` | Auto | classify, then any below |
| `minimal_edu` | Paper Editorial | CSS + `/gsap` |
| `cutout` | Pop Cutout | CSS + `/gsap` |
| `clay3d` | Clay 3D | `/three` |
| `stickman` | Stickman Story | inline vector art + `/gsap` |
| `chalkboard_edu` | Chalkboard Explainer | CSS + `/gsap` |
| `blackNeon` | Cyber Neon | CSS glow + `/gsap` |
| `minimal` | Clean Minimal | CSS + `/gsap` |
| `anime` | Anime Blitz | CSS + `/gsap` (speed lines, impact frames) |
| `glass` | Spatial Glass | `/three` or layered CSS + `/gsap` |
| `paperCut` | Paper-Cut Diorama | layered CSS + `/gsap` parallax |
| `illustrated_card` | AI B-Roll Cutaway | generated still inside a composition + `/gsap` |

Optional (community-maintained, review before use): a 3D-captions-around-the-speaker skill.

## 8. Cleanup, camera, captions, remake

- **Cleanup:** remove "uh", "um", repeats, retakes and dead pauses with `auto_clean_dead_air` or `pinpoint_cut`. Cuts snap to word boundaries and stay reversible.
- **Camera pacing:** `set_camera_preset` -> `beast_fast`, `zoom_in`, `zoom_out`, `pan_sweep`.
- **Captions:** `update_captions` -> `hormozi`, `beast`, `pill`, `neon`, `editorial`, `clean`, `trailer`, `pinterest`, `cinzel`, `whisper`. Default size 50%.
  - Respect `captionsOwner`. If it is `caption_studio`, do NOT add captions (the creator's caption tool handles them). If it is `edit_table`, add them.
  - **Script safety:** check the transcript script. For Kannada, Devanagari or other non-Latin scripts, only use fonts that contain those glyphs. Latin-only styles (for example `cinzel`, `trailer`) switch to the closest script-safe font while keeping the style's look.
- **Remake Any Video Style:** the creator uploads a reference video; match its pacing, colour look, captions and animation feel by writing its look into the design sheet (section 3).

## 9. Verification gate (before render)

1. Lint passes.
2. Render preview frames at 15%, 50% and 85% of each overlay.
3. On each frame check: behind-text visibility >= ~60%, no overlay covers the face, captions and callouts do not collide, text stays inside the safe area, fonts rendered (no fallback glyphs or empty boxes).
4. If a check fails, fix the cause once and re-verify. If it still fails, fall back per section 6 or show a plain failed state.

## 10. Priority when beats collide

1. Cleanup cuts (content integrity)
2. Full-screen cutaway
3. Behind-speaker hook
4. Front callouts
5. Captions rail (always readable; cutaways leave it clear)

Lower priority yields: shorten it, move it or drop it. Never stack two big animations on the same beat.

## 11. Chat action map

| Creator says | Emit |
|---|---|
| cutout, text behind me, kinetic title behind me, depth | `enable_speaker_cutout` + `generate_motion_overlays` (`behindSpeaker: true`) |
| animate this, add visuals, explain with graphics | `generate_motion_overlays` (`overlayTemplate: "auto"`) |
| a named style | `generate_motion_overlays` (that `overlayTemplate`) |
| remove ums, tighten, cut pauses | `auto_clean_dead_air` or `pinpoint_cut` |
| faster, punchier, zoom, pan | `set_camera_preset` |
| change captions | `update_captions` |
| copy this video's style | Remake Any Video Style flow |
| add sound effects | `plan_elevenlabs_sfx` (explicit ask only) |
| reshoot or change how I look | `maya_video_edit` (explicit ask only) |

Tool call shapes:

```json
{ "tool": "enable_speaker_cutout", "enabled": true }
{ "tool": "generate_motion_overlays", "overlayTemplate": "auto", "behindSpeaker": true, "prompt": "..." }
```

## 12. Reply style to the creator

Short and plain. Say what changed in creator words ("opening hook now sits behind you, captions stay in front"), offer one next tweak, nothing else.

## 13. Practical editing tips & tricks (for advice & autonomous directing)

When reviewing a clip in Ask mode or deciding how to elevate a talking-head video, apply these proven short-form editing instincts grounded in the actual transcript and `framingAnalysis`:

1. **First 2-3 seconds decide retention:** Trim any pre-speech breath or throat-clear before word 1. If the opening has a punchy claim and `cutoutRecommended` is true, suggest a bold 1-3 word hook behind the speaker; if framing is a tight close-up, use a quick punch-in zoom or a 2-second full-screen visual hook.
2. **Visual rhythm every 4-6 seconds:** A static talking head loses viewers after ~5 seconds. Alternate between free camera punch-ins (`zoom_in` / `beast_fast`), compact callouts in the measured open space (`above_head` or `below_chin`), and full-screen visual cutaways on the hardest-to-picture concept.
3. **Show the metaphor, never repeat the subtitle:** When the speaker mentions a number, comparison, timeline, or cause-and-effect, visualize that exact relationship (counter, split comparison, diagram) rather than repeating their sentence.
4. **Tighten dead air before adding graphics:** Always recommend cleaning pauses and filler words first so animations and captions lock to the final rhythm.
5. **Protect the face and the bottom rail:** Explain placement choices in plain creator language (e.g., "You have clear space above your head, so I placed the callout up top" or "Your shot is a tight close-up, so a brief full-screen visual works better than covering your face").
6. **Keep audio clean:** Suggest subtle sound effects only on major transitions or big visual reveals, never on every caption or cut.
