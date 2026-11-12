---
name: openverse-earshot-sfx
description: Real Sound Effects & Foley Engine powered by WordPress Openverse (api.openverse.org/v1/audio/) + Earshot (signal/envelope/realness analysis & onset alignment) + Real-Sound license auditing. Use whenever an animation, reel, or video needs realistic, content-matched sound effects (e.g., ocean waves, car driving on beach, soaring wind, footsteps, forest ambience, impacts, mechanical foley) instead of tiny synthetic blips or background music.
---

# Openverse + Earshot + Real-Sound SFX Skill (`openverse-earshot-sfx`)

> [!IMPORTANT]
> ZeroLens is commercial. Openverse is queried with `license=cc0,pdm` and `license_type=commercial,modification`
> (CC BY only with `OPENVERSE_ALLOW_CC_BY=1`, which adds a mandatory `credits` list). The overall mode logic
> (talking head vs animation) and the wyzowl/sfx-kit moment sounds live in the `zerolens-sfx-director` skill -
> read that first; this skill covers the Openverse sourcing + Earshot trimming layer only.

Turn any animation scene or user prompt into a **real, multi-layered 48 kHz stereo foley & sound effects soundtrack** by combining:
1. **WordPress Openverse Audio API** (`https://api.openverse.org/v1/audio/`, from `git@github.com:WordPress/openverse.git`) — searches over 1.1M openly licensed (`cc0`, `pdm`, `by`) audio recordings from Freesound, Wikimedia Commons, and partner libraries.
2. **Earshot (`earshot.audio`, `earshot.features`, `earshot.realness`, `earshot.forge`)** — decodes recordings at 48 kHz, verifies acoustic authenticity (`realness.signal_features`), finds the cleanest active window (`features.smooth_env` & `features.envelope_times`) with zero head/tail cuts, aligns action transients to 30 fps frame boundaries, and masters the final mix to **-14.0 LUFS / -1.5 dBTP**.
3. **Real-Sound Licence & Manifest Auditing (`real-sound/scripts/licences.py`)** — verifies every downloaded Openverse recording is commercially safe (`CC0`, `Public Domain`, or `CC BY 2.0–4.0`) and persists full attribution in `data/z-animator/sfx/openverse-cache/manifest.json`.

---

## Core Sound Design Laws for ZeroLens Animations

1. **Real Foley Over Synthetic Blips**:
   - Never rely solely on a 0.15s synthetic oscillator blip (`drip/drop`, `tap/knuckle`) for a 5s–30s scene.
   - Every scene must sound physically alive across its **entire duration** by layering:
     - **Layer A — Continuous Environmental / Scene Foley** (`-10 dB` to `-13 dB`): Real recorded environmental foley from Openverse matched to the setting (e.g., `"ocean waves beach surf"`, `"strong wind air soaring"`, `"forest birds wind leaves"`, `"rain storm"`, `"campfire crackling"`, `"city street traffic"`).
     - **Layer B — Primary Physical Action / Hero Foley** (`-3.5 dB` to `-6 dB`): Real recorded action SFX from Openverse matched to the subject's motion (e.g., `"car engine driving sand"`, `"powerful wind whoosh"`, `"water splash wave crash"`, `"footsteps running"`, `"sword slash metal"`, `"camera shutter"`, `"keyboard typing"`).
     - **Layer C — Frame-Accurate Transient Accent** (`-7 dB` to `-9 dB`, optional): Subtle Earshot physical modal transient (`earshot.forge.bank`) snapped to 30 fps frame boundaries (`round(t * 30) / 30`) so visual entrances have crisp physical weight.

2. **Strictly Sound Effects & Foley Only — ZERO Music**:
   - Reject any Openverse track whose `category == 'music'`, `genres` is non-empty musical genre, or whose title/tags contain musical terms (`music`, `song`, `melody`, `piano`, `guitar`, `synth`, `chord`, `beat`, `loop`, `bpm`, `soundtrack`, `singing`, `vocal`, `podcast`, `speech`).
   - Reject any Earshot bank sound with musical pitch/chords (`pluck/kalimba`, `mallet/marimba`, `mallet/glock`, `shimmer/*`, `logo_sting/*`).

3. **Earshot Best-Window Trimming (No Dead Silence, No Head/Tail Cuts)**:
   - Downloaded field recordings often start with silence or have uneven energy.
   - Use `earshot.features.smooth_env(mono, win_ms=25)` to scan the decoded 48 kHz waveform and pick the window `[t_start, t_start + target_dur]` with the highest sustained acoustic energy and lowest silence fraction.
   - Apply smooth raised-cosine fade-in (`80–220 ms`) and fade-out (`120–300 ms`) envelopes so every clip sits naturally in the mix without clicks.

4. **Licence Safety & Local Caching**:
   - Query Openverse with `license=cc0,pdm,by` and verify via `real-sound/scripts/licences.py` (`classify()`).
   - Cache downloaded audio files in `data/z-animator/sfx/openverse-cache/` and write attribution entries to `data/z-animator/sfx/openverse-cache/manifest.json`.

---

## Architecture & Pipeline Integration

```
Scene Beat / User Prompt (e.g., "car in the beach", "Hanuman flying in the ocean")
   │
   ├─► 1. Semantic Foley Extractor (openverseSfxEngine.py)
   │      Extracts:
   │      • env_query    (e.g., "ocean waves beach surf")
   │      • action_query (e.g., "car driving engine", "wind gust whoosh")
   │
   ├─► 2. Openverse Audio API Search & Cache (https://api.openverse.org/v1/audio/)
   │      • Filters: license=cc0,pdm,by | non-music | 0.4s <= duration <= 120s
   │      • Downloads HQ preview/audio to data/z-animator/sfx/openverse-cache/
   │      • Logs CC0 / CC-BY attribution in manifest.json
   │
   ├─► 3. Earshot Decode, Realness & Best-Window Selector (earshot.audio + earshot.features)
   │      • Decodes to 48 kHz stereo float32 via earshot.audio.load()
   │      • Evaluates earshot.realness.signal_features() (rejects pure tones / corrupt files)
   │      • Finds highest-energy active window via earshot.features.smooth_env()
   │      • Applies cosine fade-in / fade-out & stereo spatialization
   │
   └─► 4. Multi-Layer Mix & BS.1770 Loudness Mastering (earshotRenderer.py)
          • Layers Openverse Env Foley + Openverse Action Foley + physical transient
          • Continuous acoustic foley fallback if offline
          • Masters to -14.0 LUFS integrated / -1.5 dBTP true peak (48 kHz PCM_16 WAV)
```

---

## CLI & Python Usage

### Search, download, verify & trim a real sound effect from Openverse:
```bash
python server/routes/openverseSfxEngine.py --query "ocean waves beach" --duration 5.0
```

### Render a full multi-layer Openverse + Earshot reel soundtrack:
```bash
echo '{"action":"soundtrack","duration":5,"format":"procedural","beats":[{"start":0,"end":5,"headline":"Car in the beach","script":"A car driving along the sandy ocean beach with crashing waves"}]}' | python server/routes/earshotRenderer.py
```

### Verify audio measurements & realness with Earshot:
```bash
python -m earshot measure data/z-animator/sfx/latest_earshot_mix.wav
python -m earshot realness data/z-animator/sfx/latest_earshot_mix.wav
```

