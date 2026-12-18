# Edit Plan JSON Contract (`timeline.json`)

Every multi-step edit plan handed between the Director, FFmpeg, HyperFrames, and Automated QC uses one structured JSON contract aligned with ZeroLens Pipeline B (`EditManifest` in `server/pipeline-b/brain/manifestSchema.js`) and Edit Table EDL (`editTableTypes.ts`).

## Schema

```json
{
  "schemaVersion": "2.0",
  "runId": "et_20261215_abc123",
  "aspectRatio": "9:16",
  "fps": 30,
  "totalDuration": 28.4,
  "captionsOwner": "caption_studio",
  "framingSummary": {
    "framingType": "medium_closeup",
    "avgHeadroomPct": 22,
    "avgBelowChinPct": 34,
    "recommendedPlacement": "above_head",
    "cutoutRecommended": true
  },
  "edlSegments": [
    {
      "id": "clip-1",
      "sourceId": "src-1",
      "rawStart": 0.42,
      "rawEnd": 9.80,
      "editStart": 0.0,
      "editEnd": 9.38,
      "playbackRate": 1.0,
      "zoom": 1.0,
      "cameraMotion": "none",
      "layout": "jump_cut_only",
      "enabled": true
    }
  ],
  "chunks": [
    {
      "chunkId": "chunk-1",
      "editStart": 0.0,
      "editEnd": 9.38,
      "passType": "single_run_v2v",
      "referenceImage": "@image1",
      "modelParams": {
        "provider": "maya_ai",
        "mode": "background",
        "resolution": "720p",
        "durationSec": 9,
        "seed": 42190
      },
      "prompt": "EDIT: ... KEEP EXACTLY: ... AVOID: ..."
    }
  ],
  "layers": {
    "plate": { "type": "solid_or_plate", "value": "#F7F7F5" },
    "behindSpeaker": [
      {
        "id": "anim-1",
        "startSec": 0.35,
        "endSec": 2.15,
        "placement": "behind_hero",
        "behindSpeaker": true,
        "headline": "ZERO DRIFT",
        "template": "minimal_edu"
      }
    ],
    "matte": {
      "enabled": true,
      "method": "remove_bg_matte",
      "erodePx": 1,
      "featherPx": 1.5,
      "despill": false
    },
    "frontGraphics": [
      {
        "id": "anim-2",
        "startSec": 6.10,
        "endSec": 9.10,
        "placement": "above_head",
        "behindSpeaker": false,
        "headline": "3x FASTER",
        "template": "callout_pill"
      }
    ],
    "signature": {
      "lowerThird": { "name": "Creator Name", "role": "Founder", "startSec": 1.0, "endSec": 4.2 },
      "logoBug": { "position": "top_right", "opacity": 0.85 }
    },
    "grade": { "preset": "warm_cinematic", "grainPct": 3.5 }
  },
  "scenes": [],
  "sfxEvents": [],
  "costEstimate": {
    "v2vSeconds": 9,
    "stillIterations": 2,
    "rerollBudgetMultiplier": 1.4,
    "paidSfxRequested": false
  }
}
```

## Contract Invariants

1. **Contiguous timeline**: For consecutive active `edlSegments`, `|curr.editStart - prev.editEnd| <= 0.05 s`.
2. **1:1 duration invariant**: For every non-speed-ramped slice (`playbackRate === 1.0`), `|(editEnd - editStart) - (rawEnd - rawStart)| <= 0.05 s`.
3. **Word-boundary cuts**: Every `edlSegments` and `chunks` boundary aligns to word timestamps.
4. **Explicit ownership**: `captionsOwner` is always `"caption_studio"` or `"edit_table"` (or `"none"`).
5. **No unrequested paid ops**: `sfxEvents` stays `[]` unless `paidSfxRequested: true`, and `chunks` stays `[]` when only free editor layers/camera moves are needed.
