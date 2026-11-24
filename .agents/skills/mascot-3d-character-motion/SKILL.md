---
name: mascot-3d-character-motion
description: High-craft 3D Vinyl/Clay Character Mascot director for ZeroLens Pipeline A (9:16 60fps TSX + Three.js). Use whenever mascot3d, 3D character mascot, cute 3D toy character, Duolingo-style mascot explainer, or 3D avatar reel is requested. Builds an articulated Three.js chibi character rig (CapsuleGeometry + SphereGeometry + matte vinyl/clay PBR) with blinking eyes, beat-synced expression, waving/bouncing limbs, floating props, and smooth 3D camera dolly/orbit.
---

# 3D Character Mascot Skill (`mascot-3d-character-motion`)

Directs friendly, expressive 3D vinyl/toy mascot reels using **`threejs-motion-craft`** (`import * as THREE from 'three'`, `PMREMGenerator` soft studio HDRI, `ACESFilmicToneMapping`, `preserveDrawingBuffer: true`).

## 1. Visual System
- **Stage**: Soft studio pastel-to-vibrant backdrop (`#0F172A` -> `#1E1B4B` or warm studio cream/indigo) with a smooth circular 3D stage podium and soft contact shadow.
- **3D Articulated Mascot Rig**: Rounded chibi head + torso (`SphereGeometry` / `CapsuleGeometry`), glossy expressive eyes with periodic deterministic blinking (`currentTime`), rosy cheeks, rounded visor/headphones/hat accessory, articulated left/right arms & feet driven by smooth sinusoidal bounce, squash-and-stretch scale, and waving gestures.
- **Floating 3D Props**: Orbiting glossy 3D stars, coins, lightning bolt, or speech bubbles (`InstancedMesh` + `ExtrudeGeometry`) synced to each story beat.

## 2. 3-Beat Choreography
1. **Beat 1 (0–33%) — Joyful Hop-In & Wave**: Mascot pops up onto the 3D studio podium with squash-and-stretch bounce and waves to camera.
2. **Beat 2 (33–68%) — Explainer Orbit & Prop Reveal**: Camera smoothly orbits 30° while floating 3D props (lightbulb/coin/star) spin around the mascot and key stat pills appear.
3. **Beat 3 (68–100%) — Celebration Jump & CTA**: Mascot performs an excited celebration hop with confetti particles and bold headline lockup.

