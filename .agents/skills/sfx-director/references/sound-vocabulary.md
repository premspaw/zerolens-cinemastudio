# Sound vocabulary and location checklists

Contents: 1. Descriptor words · 2. Location layer checklists · 3. Indian soundscapes · 4. Foley surfaces and props · 5. Designed-sound palette

## 1. Descriptor words (use these in prompts)
- **Texture**: crisp, dull, wet, dry, gritty, smooth, hollow, metallic, woody, papery, squelchy, glassy, rubbery, fluttery.
- **Weight / size**: tiny, light, delicate / heavy, massive, thunderous, cavernous.
- **Space**: dry close-miked, small room, tiled bathroom, wooden hall, stone temple hall, cave, open field, narrow alley with slap-back echo, underground tunnel.
- **Distance**: macro close, intimate, mid-distance, far away, barely audible, muffled through a wall.
- **Envelope**: sharp attack, soft attack, quick decay, long ringing tail, sustained, swelling, fading out, abrupt stop.
- **Energy**: gentle, steady, frantic, building, sporadic, rhythmic, random.
- **Mood**: eerie, warm, cheerful, ominous, sacred, mechanical, playful, magical, clinical.

## 2. Location layer checklists
Pick 3 to 5 per scene; sparse beats full.

| Location | Bed | Details | Typical foley / hard |
|---|---|---|---|
| Bedroom at night | Soft room tone, faint fan or AC hum | Distant dog, passing bike, clock tick | Bed rustle, phone buzz, switch click |
| Kitchen | Fridge hum, exhaust fan | Pressure-cooker whistle, tap drip | Pan sizzle, knife on board, steel vessels clink |
| Office | HVAC, low keyboard clatter | Phone ring, printer, chair roll | Mouse click, coffee cup set down, door swipe |
| City street | Layered traffic wash | Horns, bike bell, shopkeeper call, vendor | Footsteps, auto-rickshaw pass-by, shutter roll |
| Forest | Leaf rustle, insect bed | Bird calls, woodpecker, distant stream | Twig snap, leaf crunch, branch sway |
| Beach | Wave wash and retreat | Gulls, distant boat, wind | Footsteps in sand, water slap, rope creak |
| Rain | Rain bed (light / steady / heavy) | Gutter drip, thunder far away, puddle splash | Umbrella patter, wet footsteps |
| Hospital / clinic | Soft HVAC, hush | Distant monitor beep, trolley wheel, murmur | Door swing, gloves snap, pen click |
| Studio / workshop | Low room hum | Tool clicks, ticking machines | Drill, hammer, saw, sanding |
| Night, remote | Crickets, wind | Owl, distant dog, far train | Slow footsteps, creaks |
| Cave / tunnel | Deep air, drips with long reverb | Wind through opening | Stone scrapes, echoing footsteps |

## 3. Indian soundscapes (authenticity details)
Use region-true details; they sell a scene faster than any effect.
- **Temple (generic)**: brass hanging bell (ghanta) with long shimmer, camphor flame hiss, shuffle of bare feet on stone, soft chanting murmur far away, conch (shankha) for climax or arrival, small hand bells (aarti), cymbal / jhanj in rhythm, pigeon wings, ceiling-fan hum in modern temples.
- **Aarti / puja at home**: small bell ringing in steady rhythm, matchstick strike, diya flame flutter, kitchen sounds in the background, ceiling fan, a TV or street hush through a window, plates and steel vessels.
- **Festival crowd**: dhol-tasha rhythm, firecrackers far away, loudspeaker distortion with film songs, crowd hum with kids' voices, bell clusters, flower-petal rustle, vendor calls.
- **Bengaluru street (urban south India)**: two-wheeler engines and horns, auto-rickshaw tuk-tuk idle and rev, BMTC bus air brakes and diesel, shop shutters, filter-coffee tumblers, vendor calls (flower, vegetables), crows and mynas, afternoon construction, evening temple bell and distant loudspeaker.
- **Metro**: station chime, "doors are closing" style announcement tone (no speech unless wanted), air-brake hiss, rail rumble and wheel squeal on curves, door beeps, crowd murmur in a hall with hard surfaces, card-tap beeps at gates.
- **Village / rural Karnataka**: cocks crowing, cow bells, bullock-cart wheels on dirt, hand pump creak, women's bangles, wind in coconut palms, tractor in the distance, temple loudspeaker at dawn.
- **Western Ghats forest**: heavy cicada layer, hornbill wings and calls, stream over rocks, monsoon drip from leaves, frogs at night, leaf-litter footsteps.
- **Ritual / folk tradition scenes (ghost or spirit tone)**: slow heartbeat-like drum, jingling anklets (gejje), hollow gourd or wooden clack, deep drone, wind with a hint of voice-like breath, flickering torch, sudden silence. Respect the tradition: dread should come from restraint, not parody.
- **Mythological / epic**: conch blast, large war-drum, bow-string twang, arrow whoosh, brass horn swell, clashing metal, golden shimmer for divine events, thunder-roll distant, celestial chime for blessings.
- **Home interiors**: pressure cooker, mixer grinder, ceiling fan, steel plate clink, door latch (chain-and-bolt), AC remote beep, WhatsApp-style notification (generic), distant neighbours' TV.

## 4. Foley surfaces and props
Footsteps change with surface, shoe and weight. `synth_sfx.py footsteps --surface` supports concrete, wood, gravel, grass, stone, metal, water.
- **Footwear**: bare feet (soft slap, skin), chappals/flip-flops (flap and slap), leather shoes (click and creak), sports shoes (squeak, soft thud), heels (sharp tick), boots (heavy thump).
- **Cloth**: cotton shirt (soft swish), saree/dupatta (silky slide), jeans (rub), jacket (crinkle). Keep it very quiet; cloth is felt more than heard.
- **Hands and props**: keys (jingle plus single clinks), wooden table tap (hollow knock), glass set down (short ring), paper (dry slide, crumple), phone tap (tiny click), steel plate (bright ring), coin spin (rising pitch wobble).
- **Water**: pour (rising pitch as the container fills), splash (broadband burst plus bubbles), drip (single bloop with a tail), wet footsteps (squelch).
- **Doors**: wooden door open (creak, latch release), slam (low thud plus rattle), metal gate (clang and long rattle), curtain (cloth swish with rings).

## 5. Designed-sound palette (emotion on tap)
- **Whoosh**: movement of camera or fast object; short (0.3 to 0.8 s) for fast cuts, longer for sweeping reveals.
- **Impact / hit**: on-beat emphasis; layer a high crack + low thump + sub tail.
- **Boom**: huge event, rare use.
- **Riser**: builds anticipation; end it on the hit or cut.
- **Drone**: sustained low tone under dread or awe; slowly shifts.
- **Heartbeat**: tension, life, fear; tempo shows stress (60 calm, 90 nervous, 120 panic).
- **Shimmer / sparkle**: magic, transformation, divine light.
- **Glitch**: tech, AI, interference.
- **Sub drop**: a short low sine falling in pitch right before a loud moment (breath before impact).
- **Reverse sound**: a reversed impact or cymbal for swelling into a moment.
- **Silence / suck-out**: remove ambience for 0.3 to 1 s before a hit.
