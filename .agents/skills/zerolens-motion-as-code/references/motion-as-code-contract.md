# Motion-as-Code integration contract

## Source kit

The user-supplied `Motion_as_kit.zip` is a standalone 1920x1080, 60 fps Bun/Vite/Three.js renderer. Its original project includes:

- `app/src/engine/`: deterministic visual engine and post-processing
- `app/src/scenes/`: hook, model, prompt, crazy, code, frames, pipeline, edits, verdict
- `app/src/timeline.ts`: scene boundaries aligned to word-level voiceover data
- `app/scripts/render.ts`: headless Chrome frame capture and FFmpeg MP4 encoding
- `analysis/`: voice alignment and sound-effect mix tooling

It is not a direct ZeroLens plugin. Import source selectively into a separately licensed `server/reels/motion-as-code/` adapter only after verifying runtime and asset licences. Never import `node_modules` from the ZIP.

## Adapter contract

Input scene specification:

```json
{
  "sceneId": "string",
  "component": "hook|concept|process|comparison|technical|emphasis|finale",
  "startUs": 0,
  "endUs": 0,
  "wordIds": ["string"],
  "copy": ["string"],
  "palette": {"ink":"#RRGGBB","paper":"#RRGGBB","signal":"#RRGGBB"},
  "canvas": {"width":1080,"height":1920,"fps":30},
  "audioCues": []
}
```

Output requirements:

- Render exactly the requested output range.
- Use transparent video/frames for overlay scenes, or a declared opaque plate for full-screen scenes.
- Composite with the final ZeroLens timeline, not a raw source file.
- Validate H.264 MP4 delivery and preserve the exact scene spec with the project revision.

## Required environment

- Bun, Google Chrome, and FFmpeg with H.264 encoding.
- Headless Chrome GPU support should be checked on Windows before production use.
- For source-timed scenes, existing `wordAnchors` are preferred over the kit's bundled voiceover alignment.
