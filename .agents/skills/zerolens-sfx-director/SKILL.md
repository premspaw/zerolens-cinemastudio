---
name: zerolens-sfx-director
description: The ZeroLens sound-effects director powered by ElevenLabs SFX v3 (with Openverse/sfx-kit/Earshot fallback). Uses two strict mode rules - EDITOR / TALKING HEAD (context-first, sparse opener/transitions/ending only, never filling every beat, ducked cleanly under speech) and ANIMATION / COMMERCIAL (duration-scaled multi-section & transition sound design matching key visual sub-actions, ambience, micro-beats, and cut transitions). SFX only - never music.
---

# ZeroLens SFX Director

The ZeroLens sound-effects director runs **ElevenLabs SFX v3 (`eleven_text_to_sound_v3`)** via [elevenLabsSfxService.js](file:///c:/Users/Hemanth/Documents/zerolens/SANDBOX-AI-STUDIO/server/services/elevenLabsSfxService.js) (with CC0 Earshot / Openverse fallback) and enforces two distinct creative modes:

| Mode | When used | Core Philosophy |
|---|---|---|
| **Editor (`talkingHead` / Pipeline B)** | Talking-head edits, podcasts, yapping reels, hormozi cuts | **Context-sparse (`3–6` cues total)**: analyze start/transitions/ending; add ONLY 1 clean sound where genuinely needed (hook card, cutaway transition, finale payoff). Plain speech cuts stay SILENT. Zero minute-tick spam. Sidechain-ducked under voice. |
| **Animator (`animation` / Pipeline A)** | Multi-scene animations (`clay3d`, `paperCard`, `anime`, `paperCut`, `procedural`, `imageStory`, etc.) | **Rich & multi-section (`2–4` cues per active beat + transitions)**: analyze every visual sub-action (`motionBeats`, props, impacts, ambience bed, minor/minute UI pops, and scene-to-scene transitions) so SFX moves with every part of the animation. |

> [!IMPORTANT]
> The sfx-kit README states its sounds are **synthesised by code** (modelled on real materials, approved by
> people). They are excellent for motion-graphics moments but are not field recordings. Real environments must
> come from Openverse CC0 recordings. Never describe sfx-kit sounds as "recorded".

CC BY Openverse items are commercially allowed but put an attribution duty on every published video, so they are
**off by default**. Enable only with `OPENVERSE_ALLOW_CC_BY=1`; the API then returns a `credits` list that must be
shown in the video description. Never use NC / ND / SA / Sampling+ / unknown licences.

---

## 1. Pick the mode from the user's prompt / format

`resolve_sound_mode()` in `server/routes/earshotRenderer.py`:

- **talkingHead** - formats `studioEdit`, `scriptRoom`, `talkingHead`, `podcast`, `interview`, `hormozi`,
  `yapping`, or `mode: "talkingHead"` in the request. A person speaking carries the video.
- **animation** - every generated animation / reel format (`clay3d`, `procedural`, `anime`, `paperCut`,
  `paperCard`, `imageStory`, ...). The picture carries the video.

The two modes must sound different. Do not reuse the animation recipe on a talking head or vice versa.

## 2. TALKING HEAD recipe (voice is the star)

1. **No environment beds**, no rumbles, no stings, nothing the kit marks `avoid_for: "On top of speech..."`.
2. Per beat, **1 moment sound** (2 if the beat is >= 5 s), chosen from what is SAID
   (`TALKING_HEAD_RULES` in `sfxKitLibrary.py`):

   | Spoken line contains | Kit sound |
   |---|---|
   | money, salary, price, ₹/$ | `money-register`, `money-coin-drop` |
   | a number, %, double, growth | `data-countup-short` -> `data-number-land` |
   | decrease, cut, cheaper | `data-decrease-short`, `props-scissors` |
   | time, deadline, minutes | `time-timer`, `time-stopwatch` |
   | AI, code, app, typing | `keyboard-typing-quick-short`, `digital-process-subtle` |
   | phone, message, DM | `notification-message-in-soft`, `phone-vibrate-hand` |
   | success, done, result | `notification-success-soft`, `shimmer-short-soft` |
   | mistake, wrong, never, avoid | `notification-failure-knock` |
   | secret, password, safe | `mechanical-lock-light` |
   | first / step / tip / reason | `pop-medium-in` |
   | shocking / truth / reveal | `impact-medium-firm`, `reverse-whoosh-short-soft` |

3. A cut between beats gets a **soft** `whoosh-fast-soft` / `swish-soft`.
4. A cue the creator picked in the Sound Design panel (`sfxCues[0].query`, `offsetSec`) always wins.
5. Every sound is lowered by its own `under_voiceover_db`, then the track is only peak-guarded (-3 dBTP),
   **not** normalised to -14 LUFS, so SFX sit a few dB under a -16 LUFS voice.

## 3. ANIMATION recipe (picture is the star)

Per scene, three layers, all tied to the user's literal prompt (e.g. "Hanuman flying in the ocean",
"car driving on the beach"):

1. **Environment** (-7.5 dB, the full scene length): Openverse CC0 recording of the setting
   (`ENVIRONMENT_FOLEY_RULES`: ocean waves, strong wind, forest birds, rain, fire, city traffic...). Earshot picks
   the cleanest, highest-energy window with no dead air and fades it in/out.
2. **Action** (-4 dB): Openverse CC0 recording of what the subject does (`ACTION_FOLEY_RULES`: car engine,
   wind whoosh for flying, sword slash, thunder crash, footsteps...). Active verbs beat passive nouns
   ("car driving on a beach" -> engine, not splash).
3. **Moments** (-3 dB, sfx-kit, `ANIMATION_RULES`): what happens on screen - `impact-heavy-firm` on a landing,
   `props-splash` on a dive, `whoosh-slow-medium` on a fly-past, `cinematic-thunder-big` on lightning,
   `appear-materialise` on magic, `move-spin`, `transform-grow`... plus a whoosh sized to the scene
   (fits_seconds) on each scene change.

Short animations (<= 15 s) are usually one scene: one environment, one action, 1-2 moments. Never fill a 5 s clip
with hook/beat sounds.

Offline fallback: physical noise-foley (`synthesize_continuous_foley`) and the Earshot forge bank - acceptable
only when Openverse / the kit are unreachable.

## 4. Placement rules (both modes)

- **start = moment - sync.at** (sfx-kit rule; works for hits, gestures, risers and sequences). If negative, start
  at 0 and trim the head.
- Snap moments to 30 fps: `round(t*30)/30`.
- Never stack two moment sounds within 0.35 s; never repeat the same kit id on consecutive beats.
- Pair the kit way: whoosh on the move's fastest point, impact on the landing frame (one step softer whoosh).
- SFX only: `logo-stings`, `tones` (marimba steps) and anything marimba/kalimba/chord are excluded unless the
  brief explicitly asks for a jingle.

## 5. Files & API

- `server/routes/sfxKitLibrary.py` - kit index, search, placement, talking-head & animation moment rules.
  `python server/routes/sfxKitLibrary.py "a number counting up"`
- `server/routes/openverseSfxEngine.py` - Openverse search (CC0/PDM, commercial), cache + manifest
  (`data/z-animator/sfx/openverse-cache/manifest.json`), Earshot best-window trim.
- `server/routes/earshotRenderer.py` - `build_video_soundtrack()`: mode routing, mixing, mastering.
- `POST /api/create-sound-effects` `{ duration, beats, format, mode?, topic? }` ->
  `{ url, cues[], mode, credits[] }`. `GET /api/openverse/sfx/search?q=...`.

## 6. Verify before shipping

```bash
python -m earshot measure data/z-animator/sfx/latest_earshot_mix.wav   # LUFS / true peak / no clipping
python -m earshot realness data/z-animator/sfx/openverse-cache/        # Openverse takes read as real
```
Check that every cue's `license` is CC0 / Public Domain (or that `credits` is non-empty and shown).

