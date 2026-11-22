# SFX Catalog for talking-head / reel edits

Contents: 1 Prompt recipe · 2 Palettes · 3 Functions (A–M) · 4 Script meaning → sound map · 5 Variation and kits

---

## 1. Prompt recipe (ElevenLabs SFX v3)

```
[source object] + [gesture/action] + [texture/material] + [pitch or shape] + [space]
+ SUFFIX:  isolated sound effect, no music, no speech, no background noise, dry, starts immediately
```
- Write physical things doing physical things. The model gives its most generic output when it gets a generic word.
- Shape words that work: "instant attack", "short decay", "rising then falling", "narrow", "hollow", "glassy", "papery", "dull thud", "bright".
- Add "no reverb tail" for ticks/pops/UI. Add "natural short tail" for impacts and endings.
- v3 follows multi-part prompts: "a sharp click, then a soft airy tail" works for stings. Order is followed loosely, so never rely on it for exact timing; the mixer aligns the transient instead.
- Whistles are mouth-like: for those, replace "no speech" with "no words".

### Banned stock phrases (they return the same stale sample)
`whoosh`, `swoosh`, `swish`, `transition whoosh`, `cinematic whoosh`, `epic riser`, `cinematic riser`, `tension riser`, `bass drop` (bare), `ding`, `pop sound`, `ui click`, `notification sound`, `sound effect for transition`. If you catch yourself writing one, replace it with a source from section 3.

### Freshness generator
Pick one item from each column and combine. Log the source tag in the cue (`sourceTag`); never reuse a source tag for the same function in one video.

| source | gesture | texture / pitch |
|---|---|---|
| silk ribbon, velvet curtain, wet towel, leather strap | snapped, pulled, whipped | airy / heavy / slapping end |
| thin metal ruler, steel wire, spring, carabiner | flicked, twanged, snapped shut | bright, resonant, narrow |
| compressed-air hose, balloon, bicycle pump, kettle steam | burst, released, inhaled | hollow, hissing, rising |
| magnetic tape, vinyl record, cassette motor | spooled, scrubbed, wound up | fluttery, wobbling pitch |
| glass bottle, marble slab, ceramic cup, crystal rim | slid, tapped, rubbed | glassy hum, falling pitch |
| cardboard, paper, cloth, zipper | slid, torn, flicked, fanned | dry, scratchy, soft landing |
| propeller, drone, fan, turbine | close pass, spin-up | buzzy, doppler |
| water, droplets, liquid on metal | poured, plucked, sucked | bubbly, plinking |
| synth/modular (only in Kinetic Synth, Digital Glitch) | filtered noise sweep, FM blip | resonant, stepped |

---

## 2. Palettes (choose ONE per video, put its name in the cue sheet)

| palette | fits | identity |
|---|---|---|
| **Glass & Air** | education, tech explainer, finance, clean brands | glass ticks, soft chimes, breathy air, thin shimmer |
| **Analog Tape & Paper** | storytelling, lifestyle, coaching, vlog | tape stops, paper flicks, pencil/marker, cloth |
| **Digital Glitch** | AI, gaming, crypto, Gen-Z | data bursts, bit-crush blips, UI scans, static zaps |
| **Organic Foley** | fitness, food, travel, home | snaps, wood knocks, water drops, fabric whips, breath |
| **Cinematic Low** | motivational, history, drama, documentaries | sub thumps, metal scrapes, bowed swells, heartbeat |
| **Liquid & Rubber** | playful, humour, kids, mascot, comedy | bloops, rubber twangs, bubble pops, slide whistles |
| **Kinetic Synth** | ads, fashion, high-energy, product | modular blips, resonant sweeps, FM bell stabs, stutters |
| **Anime Impact** | anime template, manga-style motion graphics | blade zing, taiko, speed-line sweeps, sparkles, comic plinks |

Every prompt in a video repeats the palette's two or three signature words (for example "glassy, airy" or "paper, felt-tip, dry") so the cues sound like one kit.

---

## 3. Functions (the complete list)

Format: **name** (length, anchor): prompt core. Add the section-1 suffix to all. Where a palette is named it is the best fit; others work if you adapt the texture.

### A. Openers and hooks (tier S, max one per video)
Anchor rule: must **end or fully decay before the first word** (+80 ms tolerance). If first word < 0.8 s, use a hit or inhale, never a long riser.
- **Cold-open hit** (0.8–1.5 s, onset): a single close-mic wooden mallet hit on a low marimba bar, dull thud with a short warm ring *(Organic/Glass)*
- **Inhale reveal** (0.4–0.7 s, peak): a quick deep inhale through the nose, airy, pitched up, cut off sharply at the top *(any)*
- **Camera-start** (0.5 s, onset): a vintage camera shutter click followed by a tiny capacitor flash chirp *(Analog/Kinetic)*
- **Reverse snap** (0.6–0.9 s, peak): a finger snap played in reverse into a crisp forward snap, no reverb *(Glass/Liquid)*
- **Sub drop** (1.0–1.5 s, onset): a single sub-bass sine thump, 55 Hz, fast decay, with a faint click on the front *(Cinematic/Kinetic)*
- **Ignition spark** (0.6 s, onset): a gas lighter strike and small flame flare, quick *(Cinematic/Organic)*
- **Glitch boot** (0.6 s, onset): a tiny digital boot-up blip stack, three stepped bit-crushed tones, then silence *(Digital)*
- **Taiko hook** (1.0 s, onset): a single close taiko drum hit, short tail *(Anime)*
- **Tape-start** (0.5 s, onset): a cassette deck play button clunk and tape motor starting for 0.3 s *(Analog)*

### B. Transitions and cuts (tier A; peak on the cut frame)
Direction follows the motion. Body leads into the cut, tail trails out. Keep ≤ 0.6 s on talking-head jump cuts.
Whoosh replacements, by source (each source once per video):
- **Silk ribbon** (0.7 s, peak): a silk ribbon snapped through the air left to right, soft, fast, rising then falling
- **Metal ruler** (0.5 s, peak): a thin steel ruler flicked past a microphone, bright resonant buzz, narrow
- **Air hose** (0.6 s, peak): a short burst of compressed air through a hollow tube, rising pitch, abrupt end
- **Velvet pull** (0.8 s, peak): a heavy velvet curtain yanked along a rail, cloth swish with a light rail rattle
- **Arrow fly-by** (0.6 s, peak): a carbon arrow passing very close, narrow band, quick doppler fall
- **Wet towel** (0.6 s, peak): a wet towel whipped, heavy low-mid, ends in a damp slap
- **Drone pass** (0.9 s, peak): a small drone propeller passing close, buzzing doppler falling in pitch
- **Tape spool** (0.7 s, peak): magnetic tape spooling backward at speed, fluttery rise, tiny stop click
- **Cardboard slide** (0.6 s, peak): a cardboard sheet dragged across a wooden table, dry rasp, ends in a soft tap
- **Marble glass** (0.9 s, peak): a glass bottle sliding across polished marble, glassy hum, falling pitch
- **Vinyl scrub** (0.5 s, peak): a vinyl record scrubbed forward quickly, short textured rasp
- **Balloon pinch** (0.8 s, peak): a balloon releasing air in a rising hiss, then pinched shut
- **Zipper run** (0.5 s, peak): a nylon jacket zipper pulled fast, bright ratchet blur
- **Spoke blur** (0.7 s, peak): a bicycle wheel spinning past, ticking spokes blurring into a hum
- **Fan snap** (0.4 s, onset): a paper hand fan snapped open, crisp flutter
- **Keyhole wind** (0.9 s, peak): wind pushed through a keyhole, thin pitched whistle sweeping up
- **Vacuum pull** (0.6 s, peak): air sucked into a tiny hole, rising pitch ending in a soft cork pop
- **Metal-sheet water** (0.8 s, peak): water poured fast across a tin sheet, bright liquid sweep
- **Sparkler** (0.8 s, peak): a sparkler fizzing past, crackly high-frequency sweep
- **Dial sweep** (0.6 s, peak): a radio dial tuned quickly across empty stations, filtered static only *(Digital/Kinetic)*
- **Band flick** (0.4 s, peak): a thick rubber band stretched and released past the mic *(Liquid)*
- **Lens whirr** (0.7 s, peak): a motorized camera zoom lens whirring in and stopping with a click *(Glass/Kinetic)*
- **Slide whistle** (0.5 s, peak): a playful slide whistle gliding up quickly *(Liquid only)*
Other transition types:
- **Match-cut thud** (0.3 s, onset): a soft sack-of-flour thump on a wooden floor, no ring
- **Flash strobe** (0.4 s, onset): a camera flash capacitor pop with a thin high ring
- **Glitch cut** (0.25 s, onset): three bit-crushed stutter clicks, hard stop *(Digital)*
- **Page turn** (0.5 s, peak): a thick book page turned fast, paper air *(Analog)*
- **Speed-ramp drop** (0.7 s, peak): a record player slowing down by 20 % and snapping back *(Analog/Kinetic)*
- **Dissolve shimmer** (0.9 s, peak): fine glass beads shaken softly, fading in and out *(Glass)*
- **Jump-cut tick** (0.15 s, onset): a tiny wooden woodblock tap, very dry, quiet *(any; use for talking-head jump cuts only when pace is slow)*
- **Speed-line sweep** (0.5 s, peak): narrow-band noise sweep with a razor-sharp end *(Anime)*
- **Swap flip** (0.3 s, onset): a reversed tick into a forward tick, small and dry *(for contrast "but/instead")*

### C. Risers and builds (tier S/A; climax lands on the reveal; never over speech)
Use only when there is a gap, a cut, or a pre-roll long enough. Riser length 0.6–2.0 s. After the climax: a hit, a tick, or **silence**.
- **Glass-harmonic rise** (1.2–2 s): a wet finger circling a crystal glass rim, pitch rising with shimmer
- **Tape-motor wind-up** (1–1.6 s): a reel-to-reel motor spinning up, pitch rising, slightly wobbly
- **Ticking acceleration** (1–2 s): single dry wooden clicks speeding up into a roll
- **Bead pour** (1–1.5 s): glass beads poured onto a tin tray, density increasing
- **Heartbeat build** (1.2–2 s): a soft close heartbeat accelerating while a low-pass filter opens
- **Capacitor charge** (0.8–1.4 s): a camera flash capacitor charging, whine rising, stops dead *(Kinetic/Glass)*
- **Rotor spin-up** (1–1.6 s): a small desk fan spinning up, rising whine
- **Tremolo sine** (1–1.5 s): a pure sine tone rising, tremolo getting faster
- **Bowed bar** (1.2–2 s): a bowed vibraphone bar, slow rising shimmer with harmonics *(Glass/Cinematic)*
- **Reverse breath** (0.6–1 s): a breath played in reverse into a sharp stop
- **Reverse snare brush** (0.8–1.2 s): reversed brushes on a snare, soft swell *(Analog/Organic)*
- **Pre-drop vacuum** (0.15–0.3 s): *nothing*. Cut all SFX for 150–300 ms before the hit. It makes the hit feel bigger than any sample. (Implement by ducking or not placing anything.)

### D. Impacts, hits, drops (tier S/A; onset on the frame; keep tails short under speech; zero overlap with speech)
- **Dull sub thump** (0.5 s): a single 60 Hz sine thump, instant attack, fast decay
- **Pad punch** (0.3 s): a fist hitting a leather boxing pad, tight and dry
- **Book slam** (0.4 s): a hardcover book slammed on an oak desk
- **Anvil ring** (1 s): a small anvil struck once, short metal ring *(Anime/Cinematic)*
- **Distant stone door** (1.2 s): a large stone door closing far away, soft boom
- **Shard tinkle** (0.8 s): a single glass shard dropped onto a tile, tiny tinkle *(Glass)*
- **Rubber stamp** (0.35 s): an ink stamp pressed hard on paper, thud and paper scrunch *(approve/denied beats)*
- **Taiko don** (1 s): a close taiko hit with a short tail *(Anime)*
- **Metal clang** (0.8 s): a wrench dropped on a steel plate, one clang *(Cinematic/Kinetic)*
- **Marimba low** (0.6 s): a mallet on the lowest marimba bar, woody thud *(Organic/Glass)*
- **Brass swell short** (1 s, Cinematic only): a low brass stab with a fast decay, no melody
- **Soft boom** (0.8 s): a muffled kick drum inside a closet, big low bump

### E. Text and typography (tier B/C; onset on the text's first visible frame)
- **Glass bubble pop** (0.2 s): a tiny soap bubble popping on glass
- **Acrylic tap** (0.15 s): a fingernail tapping on clear acrylic
- **Thocky key** (0.15 s): a single keystroke from a lubed mechanical keyboard
- **Type-on run** (0.5–1 s): five soft keystrokes, quick, slightly uneven
- **Marker swipe** (0.3–0.5 s): a felt-tip marker dragged once across paper *(for highlight)*
- **Pencil underline** (0.3 s): a pencil drawing one fast line on a notebook *(for underline)*
- **Sticker slap** (0.2 s): an adhesive sticker pressed onto glass, tiny squeak and pat
- **Magnet snap** (0.12 s): two small magnets clicking together *(word lock/snap into place)*
- **Blade slash** (0.2 s): a thin blade slicing a sheet of paper, short *(strikethrough/cross-out)*
- **Carabiner click** (0.15 s): a carabiner gate snapping shut *(bracket/box appears)*
- **Word slam** (0.35 s): a short stamp thud with a faint paper flutter *(single big word, tier B)*
- **Chalk tick** (0.12 s): a piece of chalk tapped once on slate

### F. UI and graphic elements (tier B/C)
- **Soft tap** (0.1 s): a tiny plastic switch click, soft pad, no ring
- **Toggle slide** (0.15 s): a small slide switch clicking up
- **Check tick** (0.2 s): a bright short tick with a tiny sparkle tail *(checkbox, bullet appears)*
- **Progress fill** (0.5–0.8 s): quick ascending marimba ticks filling like a bar
- **Glass ping** (0.4 s): a single glass marimba note, short decay, no reverb *(notification)*
- **Card slide** (0.3 s): a playing card slid across felt *(card/panel enters)*
- **Water plink up** (0.25 s): a water droplet plink with an upward pitch *(pop-up bubble)*
- **Spinner clicks** (0.5 s): four small rotating ratchet clicks *(loading)*
- **Thin scan** (0.5 s): a narrow synthetic beam sweeping once *(scan/analysis; Digital/Kinetic)*
- **Padlock** (0.2 s): a padlock shackle clicking shut or open *(secure, unlock)*
- **Mouse click** (0.08 s): a crisp quiet mouse button click
- **Focus confirm** (0.15 s): a tiny camera autofocus confirm blip
- **Paper pin** (0.2 s): a thumbtack pressed into a cork board *(callout pinned)*

### G. Data, charts, counters (tier B/C)
- **Block stack** (0.5 s): soft wooden blocks tapped upward in pitch *(bars growing)*
- **Pen trace** (0.6–1 s): a fine pen drawing a rising line on paper *(line chart draw)*
- **Odometer roll** (0.6–1.2 s): a mechanical counter wheel clicking, decelerating *(numbers counting up)*
- **Safe-dial lock** (0.2 s): a heavy combination dial settling on its number *(final number lands)*
- **Stat sting** (0.6 s): a small bell tone with filtered shimmer then dry silence *(big statistic)*
- **Pie snap** (0.15 s): a magnetic snap *(slice separates)*
- **Up pluck** (0.4 s): a bright plucked string glide upward *(rise/growth arrow)*
- **Down thud** (0.4 s): a falling sine slide ending in a soft thud *(drop/loss arrow, keep it quiet)*
- **Geiger ticks** (0.8 s): sparse geiger-counter ticks *(risk or warning figure)*

### H. Emphasis, reaction, meaning (tier B/C)
- **Idea sparkle** (0.5 s): three tiny glass chimes ascending quickly
- **Correct chime** (0.4 s): a warm two-note marimba rise
- **Wrong knock** (0.3 s): two short dry wooden knocks, low *(not a buzzer)*
- **Sparkle bloom** (0.7 s): a quick sprinkle of tiny bells fading out
- **Mind-pop** (0.4 s): a cork pop followed by a shimmering fizz
- **Record scratch** (0.4 s, comedy only): a short vinyl scratch stop
- **Gulp** (0.3 s, comedy): a soft cartoon gulp
- **Soft alert** (0.5 s): a single triangle ping, small
- **Heartbeat pair** (0.7 s): two soft heartbeats, low *(fear/stakes line)*
- **Page flick** (0.15 s): one paper corner flicked *(light "next point")*

### I. Ticks, clocks, rhythm (tier C; keep quiet)
- **Clock tick-tock** (0.6 s): a wall clock tick and tock, wooden, dry
- **Stopwatch click** (0.1 s): a mechanical stopwatch button click
- **Metronome block** (0.1 s): a wooden metronome click, one beat
- **Countdown beeps** (soft): three short sine blips at equal spacing, last one higher
- **Timer ding** (0.8 s): a kitchen egg timer ding, single small bell
- **Drip tick** (0.2 s): a single water drip into a metal bowl
- **Stepped tick set** (list items): one tick sound generated once, then pitched +2 semitones per item (item 1 = 0, item 2 = +2, item 3 = +4) in the kit

### J. Object foley for hero scenes (match whatever the animation shows)
Coin drop on marble · coins sliding in a metal tray · banknote riffle · wooden door latch · key turning in a lock · glass toast clink · water pour into a glass · match strike and flare · distant thunder crack · light footsteps on gravel · engine start · bottle cap pop · pan sizzle · phone buzz on a wooden table · keyboard typing burst · camera shutter · bike bell · seatbelt click · stove click-click-whoomp. Prompt = object + action + surface + length, plus the suffix.

### K. Ambience and air beds (hero or B-roll scenes only, never under a close talking head)
Level −30 dB. Generate 8–10 s once, loop it in ffmpeg (`-stream_loop`), fade in/out 300 ms. Avoid on screens with a lot of speech.
- Room air: a very quiet room tone, soft air conditioning hush
- Warm pad swell: a soft analog pad swelling slowly with air
- Tape hiss bed: gentle cassette hiss, constant, low *(Analog)*
- City hush: far-off city murmur, soft *(Cinematic)*

### L. Endings and CTA (tier S, one per video)
Land on the **last word end** or the final graphic. Tails ≤ 2 s.
- **Soft resolve** (1.5–2.5 s): a single sustained glass note with slow decay
- **Tape stop** (0.8 s): a tape machine winding down to a stop *(Analog)*
- **Needle lift** (0.8 s): a vinyl needle lifted with a final crackle
- **Stamp and sparkle** (1 s): an ink stamp thud and a tiny sparkle *(brand/logo)*
- **Reverse swell to pop** (1 s): a reversed breath swell into a soft bubble pop *(logo reveal)*
- **Follow ping** (0.5 s): a two-tone soft click then glass ping *(subscribe/follow CTA)*
- **Heart pop** (0.3 s): a water bubble plink *(like)*
- **Bell small** (0.6 s): a small desk bell, one tap *(notification bell)*

### M. Silence and dips (no sample, still part of the design)
- Pre-drop vacuum before a big hit (150–300 ms bare).
- Music-less stretches during personal or serious lines.
- Dip the bus by 3–6 dB for 400 ms before the punchline word, then place one soft tick after the word, in the gap.

---

## 4. Script meaning → sound map

| what the speaker says / shows | sound |
|---|---|
| number, price, percentage, "x times" | stat sting or safe-dial lock (tier B), odometer roll for counting |
| list: "first, second, third" | stepped tick set, +2 semitones per item |
| contrast: "but", "however", "instead", "actually" with a visual swap | swap flip or card slide |
| negation: "stop", "never", "don't", "wrong" with a red X/strike | wrong knock or blade slash, quiet, in the gap before the word |
| question ("did you know…?") | no sound on the question; small ping when the answer text appears |
| the answer / reveal / payoff | riser (if a gap exists) → thump/glass ping, or silence → ping |
| pain point / fear / stakes | heartbeat pair or low thump, very quiet; no whooshes |
| humour punchline | one short comedic sound in the gap *after* the line (record scratch, gulp, bubble pop) |
| personal / emotional story | air bed only, or nothing |
| tool / product / UI on screen | UI tap, check tick, thin scan |
| new section / topic change | structural transition (tier A) on the cut |
| call to action | follow ping or bell small |

---

## 5. Variation and kits

- **Kit layout**: `kit/<palette>/<function>_<nn>.mp3` + `kit/<palette>/manifest.json` (prompt, duration, influence, model, sourceTag, onset/peak seconds measured once). Generate 3–6 variants per function once; reuse across videos. This removes latency and cost and keeps the sound consistent.
- **Selection**: round-robin through variants, never the same file twice in a row, never the same `sourceTag` for two whooshes within one video.
- **Pitch variants** (cheap, length kept; the last ~30 ms may be shaved, which the mixer trims anyway): for +2 semitones run `ffmpeg -i in.wav -af "asetrate=53878,aresample=48000,atempo=0.8909" out.wav` (asetrate = 48000 x 2^(n/12), atempo = 1 / 2^(n/12); for n = +4 use 60476 and 0.7937, for n = -2 use 42763 and 1.1225). Keep n within ±4 or the timbre breaks. Use pitch steps for lists only.
- **Bespoke generation** only for tier S moments and hero-scene foley. Everything else comes from the kit.
- **Freshness refresh**: swap one source per function every few weeks so the channel's sound doesn't go stale.
