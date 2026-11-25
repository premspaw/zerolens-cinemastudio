# Story engine

## 1. Series bible (write once, reuse every part)

```
series: { title, channel_handle, language: "hi", parts: 3-6, tone: "quiet dread" }
cast:   protagonist (name, relation, one visual tag e.g. "bindi + sindoor, long dark hair, purple kurta")
        missing/dead person (name, one prop that identifies them)
        helper/antagonist (name, one visible habit)
secret: one sentence the viewer will learn only in the last part
clock:  a real-looking deadline that gets closer each part
        e.g. a ritual date (terahvin = 13th-day rite), a court date, a wedding, a return date
objects: 3 recurring props that carry the plot (phone, evidence bag, photo garland, keys, lake)
locations: max 4, each with its own palette (see visual-language.md)
rule:   what the supernatural/mystery element may and may not do (keep it consistent)
```

## 2. Part structure (60-90 s)

| Time | Beat | Job |
|------|------|-----|
| 0-3 s | Hook | Mid-action line + haunting image. "Call cut ho gaya. Koi nahi tha." |
| 3-15 s | Ground | Who/where/when. Date chip. One unease detail (bed half empty, missing pillow weight). |
| 15-35 s | Habit break | Show the normal routine, then the wrong detail ("Aadat hai... ab nahi aata"). |
| 35-55 s | Evidence | Insert object shot (phone in sealed bag, photo, footprints). Reveal #1. |
| 55-75 s | Flashback / second place | Different palette. Reveal #2 contradicts reveal #1. |
| 75-83 s | Return + scare | Back to bedroom. Presence implied: "Meri bagal mein kaun." One hit. |
| 83-90 s | End card | Cliffhanger question + comment keyword + part n/N. |

## 3. Line writing rules (Hindi)

- Spoken, present or simple past, 3-8 words per line. One idea per line.
- Prefer concrete nouns over feelings: "thaili rakhi hai" beats "darr lag raha hai".
- Repeat a motif phrase 2-3 times per part with a small change each time.
- Use name + relation tags in the HUD ("NEHA - KABIR KI BIWI") instead of explaining who she is aloud.
- Cut any line that explains what the picture already shows.

## 4. Clock logic

- Date chip format: `13 AUG 2026 - 11:45 PM` (thin rules each side). Use for scene-establishing shots only.
- Flashback label: small grey caps above the frame, e.g. `DO DIN PEHLE`.
- Countdown pill (red): `19 AUG - 6 DIN BAAKI`, decrement when story time advances; add the ritual name when the day arrives (`TERAHVIN`).
- Never contradict an earlier date. Keep a `timeline` array in the bible.

## 5. Cliffhanger formula

Last spoken line = a question or a half-statement about a person, never about an object. End card asks one specific, answerable question ("Neha ne Kabir ki taraf dekha?") plus comment keyword (`PART 3`). Previous-part recap line optional.
