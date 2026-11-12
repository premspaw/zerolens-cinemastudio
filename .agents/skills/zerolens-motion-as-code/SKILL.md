---
name: zerolens-motion-as-code
description: Create or integrate high-craft code-driven motion graphics for ZeroLens reels using the Motion-as-Code visual system. Use for short editorial sequences, hooks, explanatory plates, kinetic typography, technical diagrams, graph-paper constructions, type animation, or source-timed graphic scenes that must render consistently to MP4 rather than become static caption overlays.
---

# ZeroLens Motion as Code

Use the Motion-as-Code approach as a render skill inside an edited reel. It is a graphics layer, not a substitute for content-aware cuts, original-footage placement, transcription, or review.

## Inputs

Require a saved ZeroLens revision, output range, canvas dimensions, FPS, brand settings, and either transcript word anchors or an intentional text-only script. Use source timestamps first; do not invent claims, numbers, or quotes.

Read [references/motion-as-code-contract.md](references/motion-as-code-contract.md) before implementing a scene adapter.

## Workflow

1. Make the paper edit first. Preserve original footage and apply approved cuts before motion timing.
2. Choose one scene purpose: hook, concept explanation, process, comparison, code/technical, emphasis, or finale.
3. Anchor scene beats to word timestamps, pause boundaries, or an explicit time range. Keep each scene focused on one idea.
4. Generate a deterministic scene specification: copy, palette, layout, beat timing, camera motion, typography, visual motifs, sound cues, and output dimensions.
5. Render through the Motion-as-Code runtime when it is installed; it uses TypeScript, Three.js, headless Chrome, and FFmpeg. Do not claim an HTML preview is the finished video.
6. Composite the rendered plate or alpha overlay into the saved ZeroLens revision. Original footage must remain visible where the scene calls for a speaker inset or background.
7. Validate the final MP4 (dimensions, duration, H.264, audio, decode). Persist the rendered revision and the scene specification.

## Visual system

- Use an editorial technical look: dark ink, bone paper, signal orange, graph-paper geometry, restrained bloom/halation/grain, and deliberate camera moves.
- Favor a small number of strong beats: reveal, explain, transform, resolve.
- Animate semantic events, not decoration: word arrival, diagram connection, a meaningful strike, a data change, or a process handoff.
- Use the supplied fonts only after license verification; otherwise use the project font bundle.
- Keep 9:16 safe areas clear for captions and platform UI. Adapt the original 16:9 scenes rather than cropping them blindly.

## Guardrails

- Never replace an uploaded video with an unrelated generated motion reel.
- Do not use bundled voiceover or sound effects in a customer render unless explicitly selected and licensed for that use.
- Retain attribution and license notices for imported Motion-as-Code/pdoom-engine source.
- Fail visibly when Bun, Chrome, or FFmpeg is unavailable; do not fall back to a generic static-card template while reporting success.

## Completion

Report the selected scene type, source timestamps, rendered output path, and validation results. A scene is complete only after its rendered pixels are composited into the delivered MP4.
