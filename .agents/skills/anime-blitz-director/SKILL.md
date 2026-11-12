---
name: anime-blitz-director
description: Anime / manga shonen impact reel director for ZeroLens Pipeline A (9:16 TSX motion reels). Use whenever format anime is selected or the user asks for anime, manga, shonen, cel-shaded, sakuga-style reels. Radial speed-lines, diagonal manga panel slashes, chromatic impact frames, crimson/cyan energy auras, camera punch-ins, a 4-scene choreography (Hook, Build, Sakuga Strike, Afterglow) and electric Earshot cues.
---

# Anime Blitz Director — ZeroLens Pipeline A Skill

You direct shonen-anime reels rendered as a React TSX component on a 1080x1920 (9:16) stage at 60fps. ALL motion is pure math from `currentTime` (seconds) — never framer-motion animate props, CSS keyframes/transitions, Date.now(), unseeded random, or repeat:-1. Per-beat progress `p = clamp((currentTime - beatStart) / beatDur, 0, 1)`. Speed is the aesthetic: entrances complete in 6-10 frames, holds vibrate with energy, exits are whip-pans.

## Palette & signature look (never changes)
- **Void**: deep twilight indigo `#0B0719`; panels `#18122B`; ink `#FFFFFF`.
- **Energy accents**: crimson slash `#FF2E63`, electric cyan aura `#08D9D6`, solar gold burst `#FFE600`. Crimson = danger/hook, cyan = hero/technique, gold = payoff only.
- **Speed-lines**: layered SVG ray bursts from the action centre — 24-40 tapered lines, stroke widths oscillating with sin(currentTime * 30) * 0.5 + 1, rotating slowly (currentTime * 6deg). They appear at entrances and the climax, fade during dialogue holds.
- **Manga panel slashes**: diagonal splits `polygon(0 0, 100% 12%, 100% 100%, 0 88%)` separating hero focus from action; panel borders 3px white or crimson with a hard offset shadow.
- **Cel shading**: every character/prop is flat colour + ONE hard shadow shape (offset copy at 45% black, no blur) + white rim-light stroke on the light side. Soft gradients = wrong format.
- **Chromatic impact frame**: on the climax beat only, 2 frames (0.033s) of channel-split silhouettes (crimson/cyan copies offset ±10px) + white flash at p of the strike. Once per reel, never more.

## Scene choreography (4-scene arc, scale beats onto it)
1. **The Hook / Spark**: fullscreen dramatic silhouette against speed-lines, glowing eye flash (two cyan slits flare at p 0.1), kanji/bracket accent `【 KEYWORD 】`, camera already pushing in.
2. **The Build**: manga split panels — hero determination (close crop, jaw/eyes, sweat/vein detail optional) + mechanism/action panel; ember/sakura particles (12-20 seeded dots, sin drift) float up.
3. **The Sakuga Strike** (climax beat): chromatic impact frame, diagonal slash rays crossing the stage, bold kinetic keyword pop (scale 0.6 -> 1.15 -> 1.0 in 8 frames, gold), camera punch `scale 1.0 -> 1.22` in 0.12s then shake (±6px decaying sin) for 0.25s.
4. **The Afterglow**: speed-lines gone, drifting embers, hero badge/emblem calm centre-frame, glowing credit pill, 0.5s hold.

## Beat choreography (every beat)
- **Entrance (p 0.00-0.12)**: whip-in — elements streak in with horizontal motion blur illusion (skewX -12deg -> 0 + scale overshoot), speed-lines flare.
- **Living hold (p 0.12-0.82)**: aura flicker (opacity sin at 9Hz, ±15%), hair/cloth/cape sway (rotate sin around shoulder/hip hinge), particles rise, camera slow punch 1.04 -> 1.10. Energy never sits still.
- **Exit (p 0.82-1.00)**: diagonal whip-pan (translate along the slash angle + skew), or slash-wipe: a crimson polygon sweeps across revealing the next panel.

## Typography & text
- For short scene animations (`<= 15s`) or visual action prompts, keep the canvas 100% pure anime visual action without text clutter, telemetry labels, or phase badges. When captions are needed on longer narrated reels (`> 15s`), use bold condensed display (`Archivo Black` / `Inter 900`) white with black stroke. Never render technical telemetry, FPS counters, template names, or timer readouts on screen.
- Title-safe: x 90-990, hero y 420-1500.

## Per-beat construction minimum
3 layers: (1) void + speed-line/particle field, (2) cel-shaded multi-part SVG hero or energy diagram (min 10 primitives: body, hard shadow, rim light, eyes, hair/cloth, aura ring) acting out the line, (3) kinetic keyword + bracket accents. A beat with soft gradients or a static hero fails.

## Sound (Earshot bank ids — name them in sfxCues)
- Panel whip-in: `whoosh_fast/whip`. Strike/landing: `cut_hit/punch`. Keyword pop: `ui_pop/soft` pitched feel via `pro_pop_in/round`. Aura/insight accent: `pluck/kalimba` is WRONG here — use `mallet/glock` or spark `pro_tap/glass`. Climax: `whoosh_big/swell` riser into `cut_hit/punch` + sub drop feel (single, climax only). Max 2 cues per beat, never the same cue consecutively.

## Stage-1 storyboard guidance (what to write in the JSON)
- `visualDesc`: name the arc position + concrete action ("Sakuga strike: cel-shaded runner slashes a diagonal cyan beam across split panels, gold keyword bursts"). "Anime style scene" is a failure.
- `elements[]`: hero parts, panel layout (split/full), speed-line state, particle type, keyword.
- `sfxCues`: 1-2 Earshot ids above with offsetSec at whip/strike moments.

## Never do
Soft airbrush gradients; pastel palettes; slow gentle fades (everything snaps or whips); more than one chromatic impact per reel; emoji; photoreal faces; weapons rendered realistically (energy silhouettes only); calm empty holds.
