# Sound plan (feeds sfx-director)

Target mix: voice -14 LUFS integrated, peak <= -1 dBTP. Everything else ducked 8-12 dB under voice.

## Layers (max 3 audible at once)
1. **Room bed** per location, looped, -30 dB: bedroom = low AC hum + distant street; evidence table = wood creak + tube-light buzz; shrine = faint bells + traffic; lake = wind + water.
2. **Action layer**: only on visible motion. Bedsheet rustle on hand move, phone buzz/ring on screen pulse, footsteps timed to each footprint, cloth swish when figure walks in.
3. **Accent layer**: sub-bass thud or soft rising tone on a reveal; the single scare hit gets a short dry impact, no music stinger.

## Rules
- No continuous music. Optional 6-10 s drone swell under the end card only.
- Silent beats: drop room bed 6 dB, nothing else.
- Phone ring on the evidence bag should sound muffled (low-pass 1.2 kHz) until the hand touches it.
- Never place SFX on a spoken word; shift to the gap or duck.
- Each cue 0.4-2.5 s; max 12 cues per part.

## Cue sheet row
`{ t, dur, layer, prompt, gain_db, duck_under_voice: true }`
