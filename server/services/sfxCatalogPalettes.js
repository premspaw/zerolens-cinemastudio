// server/services/sfxCatalogPalettes.js
// Fresh physical-source ElevenLabs SFX v3 prompt palettes from .agents/skills/sfx-director/references/sfx-catalog.md.
// Guarantees one cohesive kit per video, zero banned stock phrases, and unique sourceTag rotation.

export const SFX_SAFETY_SUFFIX =
  'isolated sound effect, no music, no speech, no background noise, dry, starts immediately';

const BANNED_STOCK_RE =
  /^\s*(?:cinematic\s+|epic\s+|tension\s+|transition\s+|subtle\s+|clean\s+|soft\s+|smooth\s+|crisp\s+|fast\s+|silky\s+|airy\s+|modern\s+|tactile\s+|ui\s+)*(?:whoosh|swoosh|swish|riser|bass\s*drop|ding|pop(?:\s+sound|\s+click)?|ui\s+click|notification(?:\s+sound)?|sound\s+effect(?:\s+for\s+transition)?)\b/i;

export const SFX_PALETTES = Object.freeze({
  'Glass & Air': {
    name: 'Glass & Air',
    signature: 'glassy, airy, crisp, no reverb tail',
    opener_hit: [
      { sourceTag: 'marimba-wood-hit', prompt: 'a single close-mic wooden mallet hit on a low marimba bar, dull thud with a short warm ring', anchor: 'onset', durationSec: 0.9, hpfHz: 90 },
      { sourceTag: 'reverse-snap', prompt: 'a finger snap played in reverse into a crisp forward snap, airy, no reverb tail', anchor: 'peak', durationSec: 0.75, hpfHz: 120 },
    ],
    transition_whoosh: [
      { sourceTag: 'silk-ribbon', prompt: 'a silk ribbon snapped through the air left to right, soft, fast, rising then falling', anchor: 'peak', durationSec: 0.8, hpfHz: 120 },
      { sourceTag: 'marble-glass', prompt: 'a glass bottle sliding across polished marble, glassy hum, falling pitch', anchor: 'peak', durationSec: 0.9, hpfHz: 120 },
      { sourceTag: 'lens-whirr', prompt: 'a motorized camera zoom lens whirring in and stopping with a tiny click', anchor: 'peak', durationSec: 0.75, hpfHz: 120 },
      { sourceTag: 'air-hose', prompt: 'a short burst of compressed air through a hollow glass tube, rising pitch, abrupt end', anchor: 'peak', durationSec: 0.7, hpfHz: 120 },
    ],
    text_pop: [
      { sourceTag: 'glass-bubble', prompt: 'a tiny soap bubble popping on glass, bright, glassy, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 140 },
      { sourceTag: 'acrylic-tap', prompt: 'a fingernail tapping on clear acrylic, crisp, airy, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 140 },
      { sourceTag: 'magnet-snap', prompt: 'two small neodymium magnets clicking together cleanly, glassy, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 140 },
      { sourceTag: 'water-plink', prompt: 'a single water droplet plink with a gentle upward pitch, bright, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 140 },
    ],
    stat_reveal: [
      { sourceTag: 'safe-dial-lock', prompt: 'a heavy brass combination dial settling cleanly onto its number, crisp, no reverb tail', anchor: 'onset', durationSec: 0.6, hpfHz: 120 },
      { sourceTag: 'glass-chime-stat', prompt: 'a single small glass bell tone with thin filtered shimmer then dry silence', anchor: 'onset', durationSec: 0.85, hpfHz: 140 },
    ],
    ui_tap: [
      { sourceTag: 'plastic-switch', prompt: 'a tiny precision plastic switch click, soft pad, glassy, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 140 },
      { sourceTag: 'focus-confirm', prompt: 'a tiny camera autofocus confirm blip, airy, delicate, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 140 },
    ],
    wrong_knock: [
      { sourceTag: 'wood-knock-pair', prompt: 'two short dry wooden knocks on hollow oak, low muted, no reverb tail', anchor: 'onset', durationSec: 0.55, hpfHz: 90 },
    ],
    ending_tail: [
      { sourceTag: 'glass-resolve', prompt: 'a single sustained crystal glass note with clean slow natural decay', anchor: 'onset', durationSec: 1.8, hpfHz: 120 },
      { sourceTag: 'follow-glass-ping', prompt: 'a two-tone soft acrylic click followed by a gentle glass marimba note, short natural tail', anchor: 'onset', durationSec: 1.1, hpfHz: 120 },
    ],
  },
  'Analog Tape & Paper': {
    name: 'Analog Tape & Paper',
    signature: 'papery, tactile, warm dry close mic, no reverb tail',
    opener_hit: [
      { sourceTag: 'camera-shutter-start', prompt: 'a vintage mechanical camera shutter click followed by a tiny flash capacitor chirp', anchor: 'onset', durationSec: 0.7, hpfHz: 110 },
      { sourceTag: 'tape-start', prompt: 'a cassette deck play button clunk and brief analog tape motor engage', anchor: 'onset', durationSec: 0.65, hpfHz: 100 },
    ],
    transition_whoosh: [
      { sourceTag: 'book-page-turn', prompt: 'a thick hardcover book page turned fast past a close microphone, dry paper air', anchor: 'peak', durationSec: 0.65, hpfHz: 120 },
      { sourceTag: 'cardboard-slide', prompt: 'a heavy cardboard card dragged briskly across a wooden desk, dry rasp, soft tap landing', anchor: 'peak', durationSec: 0.7, hpfHz: 120 },
      { sourceTag: 'tape-spool', prompt: 'magnetic reel tape spooling backward at speed, fluttery rise, tiny stop click', anchor: 'peak', durationSec: 0.8, hpfHz: 120 },
      { sourceTag: 'paper-fan-snap', prompt: 'a folded paper hand fan snapped open sharply, crisp dry flutter', anchor: 'onset', durationSec: 0.55, hpfHz: 120 },
    ],
    text_pop: [
      { sourceTag: 'marker-swipe', prompt: 'a felt-tip highlighter marker dragged once swiftly across thick paper, dry, no reverb tail', anchor: 'onset', durationSec: 0.55, hpfHz: 130 },
      { sourceTag: 'card-slide-felt', prompt: 'a playing card slid briskly across green felt, crisp paper edge, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 130 },
      { sourceTag: 'paper-pin', prompt: 'a brass thumbtack pressed cleanly into a cork board, dry soft thud, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 120 },
      { sourceTag: 'pencil-underline', prompt: 'a graphite pencil drawing one fast crisp line on textured notebook paper', anchor: 'onset', durationSec: 0.5, hpfHz: 140 },
    ],
    stat_reveal: [
      { sourceTag: 'rubber-stamp', prompt: 'an ink rubber stamp pressed firmly onto heavy paper, dry thud and crisp paper scrunch', anchor: 'onset', durationSec: 0.55, hpfHz: 90 },
      { sourceTag: 'odometer-click', prompt: 'a mechanical counter wheel clicking rapidly and settling onto a final notch, dry', anchor: 'onset', durationSec: 0.8, hpfHz: 120 },
    ],
    ui_tap: [
      { sourceTag: 'thocky-key', prompt: 'a single keystroke from a lubed mechanical keyboard, warm dry thock, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 110 },
      { sourceTag: 'page-flick', prompt: 'one crisp thick paper corner flicked cleanly, dry close mic, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 130 },
    ],
    wrong_knock: [
      { sourceTag: 'blade-paper-slash', prompt: 'a thin craft blade slicing a sheet of paper in one short dry stroke', anchor: 'onset', durationSec: 0.5, hpfHz: 120 },
    ],
    ending_tail: [
      { sourceTag: 'tape-stop', prompt: 'an analog reel tape machine winding smoothly down to a gentle mechanical stop', anchor: 'onset', durationSec: 1.1, hpfHz: 100 },
      { sourceTag: 'stamp-sparkle', prompt: 'a soft ink stamp thud on paper followed by a tiny crisp brass bell tap', anchor: 'onset', durationSec: 1.1, hpfHz: 100 },
    ],
  },
  'Digital Glitch': {
    name: 'Digital Glitch',
    signature: 'crisp digital precision, narrow band, no reverb tail',
    opener_hit: [
      { sourceTag: 'glitch-boot', prompt: 'a tiny digital boot-up blip stack, three stepped crisp electronic tones then clean silence', anchor: 'onset', durationSec: 0.7, hpfHz: 120 },
    ],
    transition_whoosh: [
      { sourceTag: 'dial-sweep', prompt: 'a vintage radio dial tuned rapidly across empty frequency bands, filtered static burst', anchor: 'peak', durationSec: 0.7, hpfHz: 150 },
      { sourceTag: 'metal-ruler-flick', prompt: 'a thin steel ruler flicked past a close microphone, bright resonant narrow buzz', anchor: 'peak', durationSec: 0.65, hpfHz: 130 },
      { sourceTag: 'drone-pass', prompt: 'a tiny micro-drone propeller passing close, narrow buzzing doppler drop', anchor: 'peak', durationSec: 0.85, hpfHz: 140 },
    ],
    text_pop: [
      { sourceTag: 'glitch-stutter', prompt: 'three micro bit-crushed digital stutter ticks with a hard dry stop, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 150 },
      { sourceTag: 'carabiner-snap', prompt: 'a tiny anodized aluminum carabiner gate snapping shut cleanly, bright metallic tick', anchor: 'onset', durationSec: 0.5, hpfHz: 140 },
      { sourceTag: 'thin-scan', prompt: 'a narrow high-tech optical scanner beam sweeping once briefly, clean, no reverb tail', anchor: 'onset', durationSec: 0.6, hpfHz: 150 },
    ],
    stat_reveal: [
      { sourceTag: 'digital-lock', prompt: 'a crisp futuristic optical telemetry lock beep followed by dry silence', anchor: 'onset', durationSec: 0.6, hpfHz: 140 },
    ],
    ui_tap: [
      { sourceTag: 'mouse-click-crisp', prompt: 'a crisp quiet precision mouse micro-switch click, ultra dry, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 140 },
    ],
    wrong_knock: [
      { sourceTag: 'low-digital-thud', prompt: 'two muted low electronic error knocks, dry short decay', anchor: 'onset', durationSec: 0.5, hpfHz: 90 },
    ],
    ending_tail: [
      { sourceTag: 'digital-resolve', prompt: 'two clean ascending glass-like synthesizer pings resolving softly', anchor: 'onset', durationSec: 1.2, hpfHz: 120 },
    ],
  },
  'Kinetic Synth': {
    name: 'Kinetic Synth',
    signature: 'sleek 3D studio precision, tight punchy transients, dry',
    opener_hit: [
      { sourceTag: 'sub-click-drop', prompt: 'a single tight 55 Hz sub-bass sine thump with a tiny crisp metallic click on the front, fast decay', anchor: 'onset', durationSec: 1.0, hpfHz: 35 },
      { sourceTag: 'capacitor-flash', prompt: 'a studio camera flash capacitor pop with a subtle high crystalline shimmer', anchor: 'onset', durationSec: 0.65, hpfHz: 110 },
    ],
    transition_whoosh: [
      { sourceTag: 'arrow-flyby', prompt: 'a carbon-fiber arrow passing very close, narrow band, swift clean doppler fall', anchor: 'peak', durationSec: 0.7, hpfHz: 120 },
      { sourceTag: 'lens-motor-zoom', prompt: 'a motorized cinema zoom lens whirring smoothly and locking with a precise click', anchor: 'peak', durationSec: 0.75, hpfHz: 120 },
      { sourceTag: 'zipper-run', prompt: 'a fine metal jacket zipper pulled swiftly for half a second, tight bright ratchet blur', anchor: 'peak', durationSec: 0.6, hpfHz: 140 },
      { sourceTag: 'vacuum-pull', prompt: 'air pulled swiftly into a small nozzle rising in pitch and ending in a clean cork pop', anchor: 'peak', durationSec: 0.7, hpfHz: 120 },
    ],
    text_pop: [
      { sourceTag: 'fm-bell-tick', prompt: 'a single micro-short metallic FM chime tick, tight instant attack, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 140 },
      { sourceTag: 'sticker-glass-slap', prompt: 'a glossy vinyl sticker pressed swiftly onto glass, crisp micro pat, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 130 },
      { sourceTag: 'magnet-lock-3d', prompt: 'two precision steel magnets snapping together solidly, tight studio close mic', anchor: 'onset', durationSec: 0.5, hpfHz: 120 },
    ],
    stat_reveal: [
      { sourceTag: 'coin-marble-drop', prompt: 'a single heavy brass coin dropped cleanly onto polished marble, crisp bright ring', anchor: 'onset', durationSec: 0.75, hpfHz: 120 },
    ],
    ui_tap: [
      { sourceTag: 'toggle-slide-metal', prompt: 'a small machined aluminum toggle switch clicking up crisply, dry', anchor: 'onset', durationSec: 0.5, hpfHz: 130 },
    ],
    wrong_knock: [
      { sourceTag: 'leather-pad-punch', prompt: 'a tight dry palm tap on a dense leather studio pad, instant decay', anchor: 'onset', durationSec: 0.5, hpfHz: 80 },
    ],
    ending_tail: [
      { sourceTag: 'reverse-breath-pop', prompt: 'a brief soft reversed air swell resolving into a clean crystalline bubble pop', anchor: 'peak', durationSec: 1.2, hpfHz: 120 },
    ],
  },
  'Organic Foley': {
    name: 'Organic Foley',
    signature: 'natural close-mic physical foley, warm woody dry studio',
    opener_hit: [
      { sourceTag: 'lighter-ignite', prompt: 'a brass gas lighter wheel strike and brief warm flame flare, close mic', anchor: 'onset', durationSec: 0.75, hpfHz: 100 },
      { sourceTag: 'book-desk-slam', prompt: 'a hardcover book set down firmly on a solid oak desk, tight warm thud', anchor: 'onset', durationSec: 0.65, hpfHz: 80 },
    ],
    transition_whoosh: [
      { sourceTag: 'velvet-curtain', prompt: 'a heavy velvet curtain yanked briskly along a brass rail, soft cloth air rush', anchor: 'peak', durationSec: 0.8, hpfHz: 110 },
      { sourceTag: 'spoke-blur', prompt: 'a bicycle wheel spinning past closely, light ticking spokes blurring smoothly', anchor: 'peak', durationSec: 0.75, hpfHz: 120 },
      { sourceTag: 'metal-sheet-water', prompt: 'a splash of water poured briskly across a thin tin sheet, crisp bright liquid sweep', anchor: 'peak', durationSec: 0.85, hpfHz: 130 },
    ],
    text_pop: [
      { sourceTag: 'woodblock-tap', prompt: 'a single small wooden marimba block tapped softly with a felt mallet, dry', anchor: 'onset', durationSec: 0.5, hpfHz: 120 },
      { sourceTag: 'ceramic-tap', prompt: 'a wooden spoon lightly tapping the rim of a ceramic cup, clean short decay', anchor: 'onset', durationSec: 0.5, hpfHz: 130 },
      { sourceTag: 'cork-pop-soft', prompt: 'a small bottle cork popped gently, warm hollow dry pop', anchor: 'onset', durationSec: 0.5, hpfHz: 110 },
    ],
    stat_reveal: [
      { sourceTag: 'desk-bell-small', prompt: 'a small vintage brass service bell tapped once softly, clean short chime', anchor: 'onset', durationSec: 0.75, hpfHz: 130 },
    ],
    ui_tap: [
      { sourceTag: 'stopwatch-click', prompt: 'a mechanical brass stopwatch button click, crisp dry precision', anchor: 'onset', durationSec: 0.5, hpfHz: 130 },
    ],
    wrong_knock: [
      { sourceTag: 'oak-knock-double', prompt: 'two soft dry knuckle knocks on solid oak wood, muted low', anchor: 'onset', durationSec: 0.5, hpfHz: 90 },
    ],
    ending_tail: [
      { sourceTag: 'vinyl-needle-lift', prompt: 'a warm ceramic chime resolving cleanly into a soft dry finish', anchor: 'onset', durationSec: 1.3, hpfHz: 120 },
    ],
  },
  'Cinematic Low': {
    name: 'Cinematic Low',
    signature: 'warm dramatic close studio foley, deep controlled sub, clean tails',
    opener_hit: [
      { sourceTag: 'muffled-sub-boom', prompt: 'a single 55 Hz muffled studio kick drum thump, instant attack, short clean decay', anchor: 'onset', durationSec: 1.0, hpfHz: 35 },
    ],
    transition_whoosh: [
      { sourceTag: 'wet-towel-whip', prompt: 'a heavy cloth whipped cleanly through air, low-mid body, soft damped end', anchor: 'peak', durationSec: 0.75, hpfHz: 90 },
      { sourceTag: 'stone-slide-soft', prompt: 'a smooth slate stone slid swiftly across wood, low textured sweep', anchor: 'peak', durationSec: 0.85, hpfHz: 90 },
      { sourceTag: 'keyhole-wind', prompt: 'a controlled gust of air pushed through a narrow keyhole, brief rising whistle', anchor: 'peak', durationSec: 0.9, hpfHz: 120 },
    ],
    text_pop: [
      { sourceTag: 'marimba-low-mallet', prompt: 'a soft felt mallet striking the lowest wooden marimba bar, warm dry woody thud', anchor: 'onset', durationSec: 0.55, hpfHz: 80 },
      { sourceTag: 'padlock-shackle', prompt: 'a heavy brass padlock shackle clicking cleanly shut, dry close mic', anchor: 'onset', durationSec: 0.5, hpfHz: 110 },
    ],
    stat_reveal: [
      { sourceTag: 'anvil-small-strike', prompt: 'a small steel jeweler anvil struck gently once, short clean metallic ring', anchor: 'onset', durationSec: 0.9, hpfHz: 120 },
    ],
    ui_tap: [
      { sourceTag: 'metal-latch', prompt: 'a precision heavy brass camera latch clicking into place, dry', anchor: 'onset', durationSec: 0.5, hpfHz: 120 },
    ],
    wrong_knock: [
      { sourceTag: 'heartbeat-pair', prompt: 'two soft low close heartbeat thumps, controlled dry decay', anchor: 'onset', durationSec: 0.7, hpfHz: 40 },
    ],
    ending_tail: [
      { sourceTag: 'bowed-vibraphone', prompt: 'a single soft bowed vibraphone harmonic note fading smoothly into silence', anchor: 'onset', durationSec: 1.8, hpfHz: 110 },
    ],
  },
  'Anime Impact': {
    name: 'Anime Impact',
    signature: 'razor-sharp anime impact foley, crisp metal zings, tight dry stops',
    opener_hit: [
      { sourceTag: 'taiko-close', prompt: 'a single close-mic Japanese taiko drum hit, tight punchy skin attack, short tail', anchor: 'onset', durationSec: 1.0, hpfHz: 45 },
    ],
    transition_whoosh: [
      { sourceTag: 'speed-line-sweep', prompt: 'a razor-sharp narrow bamboo stick sliced past the microphone with a crisp stop', anchor: 'peak', durationSec: 0.6, hpfHz: 130 },
      { sourceTag: 'sparkler-pass', prompt: 'a bright sparkler zipping rapidly past the microphone, crackly high sweep', anchor: 'peak', durationSec: 0.75, hpfHz: 150 },
      { sourceTag: 'metal-blade-zing', prompt: 'a thin steel katana drawn swiftly from a wooden scabbard, bright narrow ring', anchor: 'peak', durationSec: 0.7, hpfHz: 140 },
    ],
    text_pop: [
      { sourceTag: 'wooden-clapper', prompt: 'a single sharp Japanese hyoshigi wooden clapper strike, crisp dry attack', anchor: 'onset', durationSec: 0.5, hpfHz: 130 },
      { sourceTag: 'comic-plink', prompt: 'a bright sparkling glass bead ping with rapid upward pitch, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 150 },
    ],
    stat_reveal: [
      { sourceTag: 'sparkle-bloom', prompt: 'three tiny crystal chimes ascending rapidly and stopping cleanly', anchor: 'onset', durationSec: 0.7, hpfHz: 150 },
    ],
    ui_tap: [
      { sourceTag: 'blade-tick', prompt: 'a tiny steel fingernail flick on a taut wire, bright crisp micro-ping', anchor: 'onset', durationSec: 0.5, hpfHz: 150 },
    ],
    wrong_knock: [
      { sourceTag: 'wood-thud-anime', prompt: 'a blunt wooden mallet knock on hollow bamboo, dry sudden stop', anchor: 'onset', durationSec: 0.5, hpfHz: 90 },
    ],
    ending_tail: [
      { sourceTag: 'anime-shimmer-end', prompt: 'a crisp wooden clapper tap followed by a bright sparkling crystal shimmer fading cleanly', anchor: 'onset', durationSec: 1.3, hpfHz: 130 },
    ],
  },
  'Liquid & Rubber': {
    name: 'Liquid & Rubber',
    signature: 'playful bouncy cartoon foley, warm soft pops, dry close mic',
    opener_hit: [
      { sourceTag: 'rubber-band-opener', prompt: 'a thick rubber band plucked warmly with a playful rising pitch, dry close mic', anchor: 'onset', durationSec: 0.65, hpfHz: 100 },
    ],
    transition_whoosh: [
      { sourceTag: 'band-flick-pass', prompt: 'a thick rubber band stretched and released swiftly past the microphone, elastic flutter', anchor: 'peak', durationSec: 0.55, hpfHz: 110 },
      { sourceTag: 'balloon-pinch-sweep', prompt: 'a balloon releasing air in a brief playful rising hiss then pinched cleanly shut', anchor: 'peak', durationSec: 0.75, hpfHz: 120 },
      { sourceTag: 'water-pour-sweep', prompt: 'clear water poured briskly across a curved glass bowl, bubbly bright sweep', anchor: 'peak', durationSec: 0.75, hpfHz: 120 },
    ],
    text_pop: [
      { sourceTag: 'bubble-pop-liquid', prompt: 'a playful glossy water bubble popping upward in pitch, bright, no reverb tail', anchor: 'onset', durationSec: 0.5, hpfHz: 130 },
      { sourceTag: 'cork-bloop', prompt: 'a small hollow rubber cork popping out of a bottle softly, playful dry bloop', anchor: 'onset', durationSec: 0.5, hpfHz: 110 },
      { sourceTag: 'droplet-plink-up', prompt: 'a single cheerful water droplet plink rising cleanly in pitch, dry', anchor: 'onset', durationSec: 0.5, hpfHz: 140 },
    ],
    stat_reveal: [
      { sourceTag: 'marimba-bounce-up', prompt: 'two cheerful ascending wooden marimba notes with warm playful bounce', anchor: 'onset', durationSec: 0.65, hpfHz: 110 },
    ],
    ui_tap: [
      { sourceTag: 'soft-silicone-tap', prompt: 'a soft silicone button pressed and released with a tiny hollow pop, dry', anchor: 'onset', durationSec: 0.5, hpfHz: 120 },
    ],
    wrong_knock: [
      { sourceTag: 'rubber-thump', prompt: 'a soft bouncy hollow rubber ball thump on wood, short dry decay', anchor: 'onset', durationSec: 0.5, hpfHz: 90 },
    ],
    ending_tail: [
      { sourceTag: 'bubble-chime-end', prompt: 'a tiny playful bubble pop followed by a single warm marimba resolve note', anchor: 'onset', durationSec: 1.1, hpfHz: 120 },
    ],
  },
});

export const ENVIRONMENT_BEDS = Object.freeze({
  'forest-day': 'continuous gentle forest ambience, leaves rustling in a light breeze, distant soft birdsong texture, steady texture, no distinct one-off sounds, wide outdoor perspective, seamless',
  'forest-night': 'continuous night forest ambience, steady crickets, faint wind in tall trees, deep calm stillness, steady texture, no distinct one-off sounds, outdoor night perspective, seamless',
  'mountain-wind': 'continuous wide mountain wind ambience, thin high altitude air, vast empty distance, steady texture, no distinct one-off sounds, open outdoor perspective, seamless',
  'snow-field': 'continuous quiet snowy landscape ambience, soft low cold wind, muffled winter stillness, steady texture, no distinct one-off sounds, wide outdoor perspective, seamless',
  'desert': 'continuous dry desert wind ambience, fine sand hiss across dunes, wide emptiness, steady texture, no distinct one-off sounds, open outdoor perspective, seamless',
  'beach-shore': 'continuous steady ocean waves washing gently on sandy shore, soft coastal sea breeze texture, steady texture, no distinct one-off sounds, wide outdoor perspective, seamless',
  'river-stream': 'continuous clear river stream flowing steadily over smooth stones, gentle water current texture, steady texture, no distinct one-off sounds, outdoor perspective, seamless',
  'rain-light': 'continuous soft steady rain falling on leaves and ground, calm even drizzle texture, steady texture, no distinct one-off sounds, outdoor perspective, seamless',
  'storm': 'continuous heavy rainstorm ambience, low rolling distant thunder texture, steady gusting wind, steady texture, no distinct one-off sounds, wide outdoor perspective, seamless',
  'city-street': 'continuous busy city street ambience, distant steady traffic hum, soft indistinct crowd murmur, steady texture, no distinct one-off sounds, outdoor urban perspective, seamless',
  'night-city': 'continuous quiet city at night ambience, far distant traffic hum, faint electric streetlamp buzz, steady texture, no distinct one-off sounds, urban night perspective, seamless',
  'village-morning': 'continuous quiet village morning ambience, soft warm breeze, faint distant rural air, steady texture, no distinct one-off sounds, open outdoor perspective, seamless',
  'market': 'continuous busy open market ambience, warm indistinct crowd murmur, soft far background activity, steady texture, no distinct one-off sounds, outdoor perspective, seamless',
  'cafe': 'continuous cozy cafe room tone ambience, low warm indoor murmur, faint distant espresso air, steady texture, no distinct one-off sounds, indoor perspective, seamless',
  'home-living': 'continuous quiet living room tone ambience, very soft indoor air stillness, warm domestic calm, steady texture, no distinct one-off sounds, close indoor perspective, seamless',
  'kitchen': 'continuous warm kitchen room tone ambience, faint gentle stove air hum, cozy indoor stillness, steady texture, no distinct one-off sounds, indoor perspective, seamless',
  'office': 'continuous quiet modern office room tone, soft air conditioning hush, very faint distant room air, steady texture, no distinct one-off sounds, indoor perspective, seamless',
  'classroom': 'continuous quiet classroom room tone, soft ceiling fan air, faint indoor stillness, steady texture, no distinct one-off sounds, indoor perspective, seamless',
  'temple-hall': 'continuous large stone temple hall ambience, soft low echoing air, deep peaceful stone room tone, steady texture, no distinct one-off sounds, large hall perspective, seamless',
  'cave-dripping': 'continuous damp stone cavern ambience, soft low resonant cave air, subtle steady cavern hush, steady texture, no distinct one-off sounds, large cave perspective, seamless',
  'library': 'continuous hushed wooden library room tone, soft warm quiet air, calm study stillness, steady texture, no distinct one-off sounds, indoor perspective, seamless',
  'space-ship': 'continuous low spaceship interior hum ambience, soft steady cabin air vents, subtle calm electronic drone, steady texture, no distinct one-off sounds, enclosed cabin perspective, seamless',
  'space-void': 'continuous deep space near-silence ambience, very faint warm low cosmic air drone, steady texture, no distinct one-off sounds, wide atmospheric perspective, seamless',
  'underwater': 'continuous muffled underwater ambience, soft deep water pressure hum, gentle steady current texture, steady texture, no distinct one-off sounds, submerged perspective, seamless',
  'battlefield-distant': 'continuous wide windy open field ambience, deep dramatic sweeping air, distant low rumble texture, steady texture, no distinct one-off sounds, wide outdoor perspective, seamless',
  'fantasy-glow': 'continuous soft magical air ambience, gentle ethereal shimmering wind, calm enchanted breeze texture, steady texture, no distinct one-off sounds, open fantasy perspective, seamless',
  'sunrise-ridge': 'continuous calm dawn mountain ridge ambience, light morning breeze, faint serene open air, steady texture, no distinct one-off sounds, wide outdoor perspective, seamless',
  'sunset-calm': 'continuous warm evening air ambience, gentle golden hour breeze, soft dusk outdoor stillness, steady texture, no distinct one-off sounds, wide outdoor perspective, seamless',
});

export function inferEnvironmentBed({ envSlug = '', text = '', format = '' } = {}) {
  const explicit = String(envSlug || '').trim().toLowerCase();
  if (explicit && ENVIRONMENT_BEDS[explicit]) {
    return { slug: explicit, prompt: `${ENVIRONMENT_BEDS[explicit]}, ${SFX_SAFETY_SUFFIX}` };
  }
  const low = `${text} ${format}`.toLowerCase();
  let slug = 'home-living';
  if (/underwater|submarine|coral|diving|deep sea|fish|whale/.test(low)) slug = 'underwater';
  else if (/beach|ocean|sea|shore|wave|island|coast|surf/.test(low)) slug = 'beach-shore';
  else if (/river|stream|creek|waterfall|lake|pond|boat|paddle/.test(low)) slug = 'river-stream';
  else if (/storm|thunder|lightning|monsoon|hurricane|tempest/.test(low)) slug = 'storm';
  else if (/rain|drizzle|umbrella|puddle|wet street/.test(low)) slug = 'rain-light';
  else if (/snow|winter|glacier|ice|arctic|blizzard|frost/.test(low)) slug = 'snow-field';
  else if (/desert|sand|dune|sahara|canyon|oasis/.test(low)) slug = 'desert';
  else if (/cave|cavern|dungeon|underground|tunnel|mine/.test(low)) slug = 'cave-dripping';
  else if (/temple|monastery|cathedral|shrine|palace|hall|ruins/.test(low)) slug = 'temple-hall';
  else if (/spaceship|cockpit|starship|station|sci-fi|futuristic|cyber/.test(low)) slug = 'space-ship';
  else if (/space|galaxy|cosmos|nebula|planet|orbit|astronaut|moon/.test(low)) slug = 'space-void';
  else if (/magic|fantasy|wizard|fairy|enchanted|portal|dragon|crystal/.test(low)) slug = 'fantasy-glow';
  else if (/battle|war|arena|combat|sword|samurai|ninja/.test(low)) slug = 'battlefield-distant';
  else if (/forest|jungle|woods|tree|nature|park|garden/.test(low)) slug = /night|dark|moon|owl/.test(low) ? 'forest-night' : 'forest-day';
  else if (/mountain|peak|cliff|summit|ridge|sky|fly|soar|cloud/.test(low)) slug = /sunrise|dawn|morning/.test(low) ? 'sunrise-ridge' : 'mountain-wind';
  else if (/sunset|dusk|evening|twilight|golden hour/.test(low)) slug = 'sunset-calm';
  else if (/village|farm|countryside|meadow|pasture/.test(low)) slug = 'village-morning';
  else if (/market|bazaar|crowd|festival|shop|store/.test(low)) slug = 'market';
  else if (/cafe|coffee|bakery|restaurant|diner/.test(low)) slug = 'cafe';
  else if (/kitchen|cook|chef|food|recipe|pan|stove|burger|kfc/.test(low)) slug = 'kitchen';
  else if (/library|book|study|read|notebook|archive/.test(low)) slug = 'library';
  else if (/classroom|school|college|university|campus|lecture|student|exam/.test(low)) slug = 'classroom';
  else if (/office|desk|laptop|startup|saas|dashboard|code|app|ui|software|workspace/.test(low)) slug = 'office';
  else if (/city|street|traffic|car|highway|road|urban|metro|neon/.test(low)) slug = /night|neon|midnight/.test(low) ? 'night-city' : 'city-street';
  else if (/clay|toon|paper/.test(low)) slug = 'home-living';

  return { slug, prompt: `${ENVIRONMENT_BEDS[slug]}, ${SFX_SAFETY_SUFFIX}` };
}

export function pickSfxPalette({ topic = '', format = '', visualStyle = '' } = {}) {
  const combined = `${topic} ${format} ${visualStyle}`.toLowerCase();
  if (/anime|manga|shonen|sakuga/.test(combined)) return SFX_PALETTES['Anime Impact'];
  if (/toon3d|toon|cartoon|mascot|comedy|funny|playful/.test(combined)) return SFX_PALETTES['Liquid & Rubber'];
  if (/clay3d|clay|plasticine|stop-motion|food|travel|fitness|cook|nature|home|coffee|morning|organic/.test(combined)) {
    return SFX_PALETTES['Organic Foley'];
  }
  if (/motion3d|motion_3d|product|promo|kfc|sneaker|gym|launch|3d/.test(combined)) return SFX_PALETTES['Kinetic Synth'];
  if (/paper|editorial|journal|book|story|coach|vlog|image_story|imagestory|habit|mindset/.test(combined)) {
    return SFX_PALETTES['Analog Tape & Paper'];
  }
  if (/glitch|crypto|gaming|cyber|hack|code|developer|procedural|blackneon/.test(combined)) return SFX_PALETTES['Digital Glitch'];
  if (/drama|history|documentary|warning|cinematic|dark|fear|crime/.test(combined)) return SFX_PALETTES['Cinematic Low'];
  return SFX_PALETTES['Glass & Air'];
}

export function pickFreshPaletteVariant(palette, fnKey, usedTags = new Set(), variantIdx = 0) {
  const pal = palette || SFX_PALETTES['Glass & Air'];
  const list = pal[fnKey] || pal.text_pop || SFX_PALETTES['Glass & Air'].text_pop;
  for (let offset = 0; offset < list.length; offset++) {
    const cand = list[(variantIdx + offset) % list.length];
    if (!usedTags.has(cand.sourceTag)) {
      usedTags.add(cand.sourceTag);
      return cand;
    }
  }
  return list[variantIdx % list.length];
}

export function ensureFreshSfxPrompt(rawPrompt, { palette, fnKey = 'text_pop', usedTags = new Set(), variantIdx = 0 } = {}) {
  const cleaned = String(rawPrompt || '').replace(/\s+/g, ' ').trim();
  const isBanned = !cleaned || cleaned.length < 12 || BANNED_STOCK_RE.test(cleaned);
  let basePrompt = cleaned;
  let meta = null;

  if (isBanned) {
    meta = pickFreshPaletteVariant(palette, fnKey, usedTags, variantIdx);
    basePrompt = meta.prompt;
  }

  const lower = basePrompt.toLowerCase();
  const hasSuffix = lower.includes('no music') && (lower.includes('no speech') || lower.includes('no voices'));
  const finalPrompt = hasSuffix ? basePrompt : `${basePrompt}, ${SFX_SAFETY_SUFFIX}`;

  return {
    prompt: finalPrompt.slice(0, 280),
    sourceTag: meta?.sourceTag || `custom-${variantIdx}`,
    anchor: meta?.anchor || (fnKey === 'transition_whoosh' ? 'peak' : 'onset'),
    durationSec: meta?.durationSec || (fnKey === 'transition_whoosh' ? 0.8 : 0.6),
    hpfHz: meta?.hpfHz || (fnKey === 'opener_hit' ? 90 : 120),
  };
}

