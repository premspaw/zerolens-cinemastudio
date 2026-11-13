---
name: zerolens-teleprompter-director
description: Professional teleprompter UX, breath-group phrase chunking, inline [bracket] delivery/pitch cues, mixed-case scannable typography, and strict word-tracker parity for ZeroLens Mobile Record & Script Room.
---

# ZeroLens Teleprompter Director Skill

When rendering spoken scripts on a smartphone camera teleprompter (vertical 9:16), dumping an entire beat as one continuous wrapping paragraph forces the speaker's eyes to scan horizontally left-to-right and search for pauses while talking, breaking eye-line with the lens and flattening vocal delivery.

Use these research-backed broadcast & creator teleprompter standards whenever formatting, generating, or rendering beats:

## 1. Breath-Group Phrase Chunking (3–7 Words Per Line)
- Never render a beat as one unformatted wall of text.
- Break every spoken sentence into short **semantic breath phrases** (ideally **3 to 6 words**, never > 7 words unless a single unbreakable clause).
- Always break lines at natural grammar and breathing boundaries:
  1. Strong terminal punctuation: `.`, `!`, `?`
  2. Internal clause pauses: `,`, `;`, `—`, `–`, `:`
  3. Natural clause pivots before conjunctions/prepositions when a chunk grows long: `and`, `but`, `so`, `because`, `then`, `when`, `while`, `if`, `instead`, `that`, `which`.
- Separate distinct sentences / major breath groups with visible vertical spacing (`line-height: 1.35` inside phrases, extra margin between phrase rows).

## 2. Small Contextual `[Bracket]` Delivery & Pitch Cues Below the Words
- Speakers should see **how to deliver a sentence right under the words**, without accidentally reading stage directions aloud.
- Place micro-cues **directly underneath each phrase chunk** in muted, compact `[bracket]` typography (`10px–11px`, subtle contrast / monospace or condensed badge, clearly subordinate to the `20px–28px` spoken text).
- Good micro-cues specify **one actionable vocal/physical adjustment** (2–5 words max inside brackets):
  - Pitch / Tone: `[pitch up · hook]`, `[warm smile · lean in]`, `[drop pitch · serious]`, `[curious inflection]`
  - Pacing / Breath: `[0.4s pause after]`, `[slower · crisp]`, `[punchy · quick]`, `[steady · 140 WPM]`
  - Framing / Eye-line: `[look at lens]`, `[gesture · open palm]`
- Keep micro-cues **context-aware** per phrase:
  - Opening phrase of Beat 0 / Hook → `[eye lock · punchy hook]`
  - Question phrase (`?`) → `[pitch up at end · pause]`
  - Contrast / pivot (`but`, `instead`, `truth is`, `—`) → `[slight pause · lean in]`
  - Metrics / numbers / bold claims → `[slow down · articulate]`
  - Closing phrase of a beat → `[land & 0.4s breath]`

## 3. Typography & Eye-Line Ergonomics (9:16 Front Camera)
- **Top-Third Placement**: Position the active phrase card as high as comfortably possible beneath the top status bar so the speaker's eyes stay within a tiny vertical angle of the phone lens.
- **Mixed Case Only**: Never uppercase entire spoken sentences — mixed case preserves word-shape recognition at 6–8 ft distance. Reserve subtle color/weight (`font-extrabold` / accent highlight or subtle underline) for **1–2 emphasis keywords** per phrase.
- **Next-Line Peek**: Always keep a quiet, single-line dimmed preview of the upcoming beat (`Next: ...`) at the foot of the card so beat transitions happen seamlessly without surprise pauses.
- **130–150 WPM Conversational Cadence**: Target natural spoken phrasing rather than rushing.

## 4. Word-Tracker Parity Law (CRITICAL)
- Both `clientBeatTracker.ts` (SpeechRecognition + real-time active word index) and `server/agents/beatTracker.js` (Gemini Live transcript fuzzy matching) track progress against `beat.spokenLine.split(/\s+/).filter(Boolean)`.
- **NEVER inject `[bracket]` cues, emojis, or notes inside `beat.spokenLine` tokens as rendered spoken words.**
- Every rendered spoken word across all formatted phrase rows MUST carry its exact sequential `wordIdx` (`0 .. totalWords - 1`) matching `beat.spokenLine.split(/\s+/).filter(Boolean)` verbatim. Bracket cues live purely in separate metadata/sub-row elements with zero effect on `wordIdx`.

