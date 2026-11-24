---
name: apple-keynote-motion
description: High-craft Apple Keynote / Cupertino Product Launch motion-graphics & Three.js 3D hardware director for ZeroLens Pipeline A (9:16 60fps TSX). Use whenever Apple style, Cupertino keynote, silicon chip reveal, titanium bento grid, or sleek hardware/SaaS launch reel is requested. Pairs real Three.js PBR beveled titanium silicon/hardware (PMREMGenerator studio softboxes + ACESFilmicToneMapping) with razor-sharp Cupertino typography and staggered bento spec grids.
---

# Apple Keynote & Cupertino 3D Hardware Launch Skill (ZeroLens Pipeline A)

When generating an **Apple Keynote**, **hardware launch**, **silicon chip**, or **sleek SaaS bento** video in ZeroLens Z Animator (`GeneratedReel({ currentTime })`), combine **real Three.js PBR 3D titanium hardware (`threejs-motion-craft`)** with **Cupertino-grade typography and bento spec grids**.

---

## 1. Signature Apple Keynote Visual System
- **Stage**: Pure OLED obsidian `#000000` (with subtle `#0D1220` radial studio glow) OR crisp gallery alabaster `#F5F5F7`.
- **Real Three.js 3D Hardware Layer (`import * as THREE from 'three'`)**:
  - Build a beveled rounded-square **Brushed Titanium Silicon Die / Hardware Chassis** using `THREE.Shape` + `THREE.ExtrudeGeometry` (`bevelEnabled: true, bevelSegments: 6, bevelSize: 0.06`).
  - Attach a procedural studio softbox HDRI via `THREE.PMREMGenerator` + `EquirectangularReflectionMapping` `CanvasTexture` so `MeshPhysicalMaterial` (`metalness: 0.92, roughness: 0.22, clearcoat: 0.65`) reflects warm white overhead key strips and `#2997FF` / `#A855F7` rim lights instead of looking dark.
  - Stamp laser-etched silicon die typography + nano-circuit grid onto the face with `new THREE.CanvasTexture(canvas)` (`colorSpace = THREE.SRGBColorSpace`), surrounded by metallic gold/titanium edge pins and subtle orbiting 3D light rings.
  - Drive all 3D camera dolly/orbit angles deterministically from `currentTime` inside `React.useLayoutEffect(..., [currentTime])` with `preserveDrawingBuffer: true`.
- **Titanium / Glass Bento Surfaces**: `#12141B` / `rgba(18, 20, 27, 0.84)` cards with `1px solid rgba(255, 255, 255, 0.15)`, generous `32px` border radius, and a moving specular diagonal glass sheen sweep.
- **Accent Gradients**: Apple Intelligence / Silicon spectrum (`#2997FF` electric blue -> `#A855F7` violet -> `#FF375F` coral) used ONLY on hero numbers, active chip traces, and focal highlights.
- **Typography**: Ultra-clean geometric sans (`'Inter', 'SF Pro Display', 'Plus Jakarta Sans', system-ui, sans-serif`), tight tracking (`-0.035em`), giant `88–110px` semibold hero metrics paired with understated `#86868B` sub-labels.

---

## 2. Mandatory 3-Beat Cupertino Choreography
1. **Beat 1 — 3D Silicon / Hardware Reveal**: Low-angle dramatic 3D tilt-up and slow turntable orbit of the beveled brushed-titanium silicon chip as studio softbox highlights glide across its chamfered edges and radiating circuit traces draw outward.
2. **Beat 2 — Titanium Bento Spec Grid over Background 3D Orbit**: The 3D silicon package recedes smoothly in Z-depth with subtle tilt while 2x2 or asymmetric translucent titanium bento spec tiles stagger in (`easeOutCubic`, `0.12s` stagger) with live counting tabular metrics (`3.2x`, `18h`, `120Hz`).
3. **Beat 3 — Hero Lockup**: Front-facing dead-center 3D emblem lockup with dual glowing orbital rings and crisp Cupertino keynote tagline.
