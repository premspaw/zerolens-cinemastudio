# Genre recipes

Each recipe gives the sound concept, the layer mix, and a synth starting point. Adjust to the scene; recipes are starting points, not rules.

Contents: Horror and psychological dread · Devotional and spiritual · Mythological and epic · Comedy and cartoon · Action and mass-hero · Sci-fi, AI and tech · Anime and painterly 2D · Clay and stop-motion · Ads, UGC and product · Documentary and slice of life · Emotional drama

## Horror and psychological dread
- **Concept**: the world feels slightly wrong; silence is a weapon.
- **Layers**: very quiet room tone (-34 dB), a low sustained drone (`drone --freq 49`), sparse far-away details (creak, drip, wind), a heartbeat that rises (`heartbeat --freq 60` to 100), one sudden dropout then a hit (`impact --intensity 0.9 --reverb 0.4`).
- **Moves**: pull ambience out 0.5 s before the scare (suck-out); use a reversed shimmer or riser to pull the eye; keep voices processed or breath-like and sparse; high-frequency "air" disappears when something unseen is near.
- **Avoid**: constant stingers; the fear comes from contrast.

## Devotional and spiritual
- **Concept**: sacred calm that opens into awe.
- **Layers**: soft room or outdoor air, brass bell (`bell --freq 380 --reverb 0.5`), conch for arrivals, flame and flowers as foley, gentle shimmer under miracles (`sparkle --freq 1318`), long reverb.
- **Moves**: let silence breathe between bells; swells rise slowly and resolve softly; no sharp transients on holy figures; a single clean bell hit marks the emotional peak.
- **For POV from a deity or idol**: steady, wide ambience of the devotees and temple; the camera body is silent except for very subtle, slow natural motion sounds (a garland sway, flame flicker).

## Mythological and epic
- **Concept**: larger than life; every action is scaled up.
- **Layers**: war drum pulses, conch, brass swells, arrow and weapon whooshes (`whoosh --dur 0.6`), heavy impacts (`boom`), golden shimmer for divine acts, thunder-roll distant, crowd roar far away.
- **Moves**: stylised exaggeration is welcome; place the loudest sound exactly on the visual climax and clear the field around it.

## Comedy and cartoon
- **Concept**: crisp, short, exaggerated; timing is everything.
- **Layers**: pops (`pop`), boings (`boing`), zips (`whoosh --reverse --dur 0.3`), slide whistles, comedic small impacts, record-scratch style cut-offs, a silent beat before the reaction.
- **Size-shift gags**: a tiny character in a giant world hears huge, slow, deep, long-tailed sounds for everyday objects (`speed 0.6` on the file, add `rumble`); a giant creature's footsteps get `impact --dur 1.2` with sub.
- **Moves**: let the sound stay a tenth of a second longer than the action for laughter, then cut hard.

## Action and mass-hero
- **Concept**: punch, weight, momentum.
- **Layers**: impact-whoosh pairs on every motion peak, boom on the biggest beats, metal and cloth foley, fast risers into cuts, bass hits on slow-motion moments, crowd or machine bed.
- **Moves**: vary loudness; a constant wall of sound has no impact. Slow-motion gets low-pass and stretched sounds then snaps back to full speed with a hard hit.

## Sci-fi, AI and tech
- **Concept**: clean, precise, slightly synthetic.
- **Layers**: low hum bed, glitch bursts (`glitch`), zaps (`zap`), UI clicks (`click --freq 3500`), data-stream flutter, whooshes with metallic tone, sub drops for scale.
- **Moves**: use pitch rises for activation and falls for shutdown; keep the palette small and repeated so the world feels designed.

## Anime and painterly 2D
- **Concept**: heightened and graceful; sound can be more musical than realistic.
- **Layers**: soft wind and nature beds, delicate foley (cloth, footsteps), tonal chimes and swells for emotion, sharp whooshes for fast motion, stylised impact.
- **Moves**: keep ambience airy and wide; let silence carry emotional beats; use a single recurring motif sound (bell, chime) for the key theme.

## Clay and stop-motion
- **Concept**: handmade, tactile, slightly wobbly.
- **Layers**: squishes and wet clay presses, wooden clacks and taps, small thuds, rubbery boings, paper and cardboard rustle, tiny whooshes, chunky stop-motion "steps" at a slightly irregular rhythm.
- **Moves**: stepped timing (sounds on twos, about 12 fps feel); no big reverb; close, dry and bright; a simple warm bed (soft room tone) underneath.

## Ads, UGC and product
- **Concept**: clean, rhythmic, brand-feeling; every hit supports a visual beat.
- **Layers**: whoosh + click for each transition, soft pops for text appearing, tactile foley for product handling (pour, open, tap, swipe), subtle ambience for a real-world feel, a final riser and hit for the logo or call-to-action.
- **Moves**: tight sync to cuts and text; keep SFX low enough that voice-over and music are always dominant; export short loud-ish for social (-14 LUFS).

## Documentary and slice of life
- **Concept**: truthful and unobtrusive; people feel present.
- **Layers**: true location ambience, only sounds that exist in the frame, careful foley, room tone matched across cuts.
- **Moves**: avoid designed whooshes and risers; use sound bridges (L/J cuts) to link scenes.

## Emotional drama
- **Concept**: let the small details carry the feeling.
- **Layers**: soft ambience, close breath and cloth, clock tick or drip, a distant sound that matches the memory or mood, minimal music.
- **Moves**: remove sound at the emotional peak; bring the world back gently one detail at a time afterward.
