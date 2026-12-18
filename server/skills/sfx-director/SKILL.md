# ZeroLens Edit Table SFX Director (ElevenLabs SFX v3)

When the user asks for sound effects, foley, pops, whooshes, risers, or audio accents in the Edit Table:

1. **Tool to use:** Call `{ "tool": "plan_elevenlabs_sfx", "prompt": "<user's SFX direction or mood>" }`.
2. **On-demand only:** Only run `plan_elevenlabs_sfx` when the user explicitly asks for sound effects / SFX / whooshes / pops / audio accents. Never auto-run it on unrelated edits.
3. **Talking-Head Sparse Law:**
   - Voice is the star. Never flood plain speech with constant clicks or music.
   - Place **3 to 5 sparse, context-matched cues** across the reel with at least **2.6s spacing** between cues.
   - Never generate music, jingles, or marimba beds — **SFX only** (always specify `"no music"` in ElevenLabs prompts).
   - Mix softly under voice (`volume` 0.16–0.24) so speech stays crystal clear.
4. **Script-Context Matching:**
   - Analyze the actual timed spoken script and active visual overlays.
   - Match sounds to concrete spoken concepts:
     - Money / price / revenue → crisp subtle coin clink or soft register accent
     - Numbers / metrics / growth → clean UI counter pop
     - Cuts / mistakes / warnings → soft wood knock or crisp scissor snip
     - Steps / tips / reveals → warm bubble pop or soft reverse air whoosh
     - Tech / AI / apps → quick soft keyboard tap or subtle digital pulse
     - Visual card / motion graphic entrances → paper slide, chalk draw, or gentle air swish
5. **Clean Chat Summary:** Report each added sound effect as a short bullet list with its timestamp and label.
