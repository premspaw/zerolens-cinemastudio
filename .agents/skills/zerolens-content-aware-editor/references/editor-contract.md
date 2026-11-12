# ZeroLens editor contract

## Planner output

Use strict JSON. Every object property must be required for OpenAI strict structured output.

```json
{
  "paperEditSummary": "string",
  "brandPatch": {"text":"#RRGGBB|null","background":"#RRGGBB|null","accent":"#RRGGBB|null","surface":"#RRGGBB|null"},
  "cuts": [{"sourceId":"string","startSec":0,"endSec":0,"reason":"string"}],
  "overlays": [{"id":"string","text":"string","startSec":0,"durationSec":0,"templateId":"string"}],
  "scenes": [{"component":"emphasis_text|ordered_cards|process_arrows|comparison|concept_diagram|speaker_inset","startSec":0,"endSec":0,"wordIds":["string"],"data":{}}]
}
```

`brandPatch` may be `null`; `cuts`, `overlays`, and `scenes` may be empty arrays. Do not use optional keys in the strict response schema.

## Cut safeguards

- Cut duration: 0.12-4.0 seconds.
- Clamp to the named source duration.
- Prevent overlapping removals before applying them.
- Build cleanup candidates with a reason, confidence, and word IDs so the user can restore an edit.

## Render safeguards

- Render the saved revision only.
- Do not silently substitute raw footage if rendering fails.
- Require H.264 video, AAC audio when the source has audio, expected dimensions, expected duration within two frames, and a decode check.
