---
name: gourmet-dish-3d-motion
description: High-craft 3D Dish, Cafe & Restaurant Menu Showcase director for ZeroLens Pipeline A (9:16 60fps TSX + Three.js). Use whenever gourmetDish, food promo, restaurant menu reel, dish turntable, cafe promo, or Swiggy/Zomato food ad is requested. Pairs a Three.js 3D ceramic bowl/plate on a rotating warm wood/slate pedestal with stylized 3D garnish/steam/spice particles, warm restaurant rim lighting, and bold culinary menu & price callouts.
---

# 3D Gourmet Dish & Restaurant Showcase Skill (`gourmet-dish-3d-motion`)

Directs mouth-watering 3D culinary & cafe reels using **`threejs-motion-craft`** (`import * as THREE from 'three'`, `PMREMGenerator` warm restaurant HDRI, `ACESFilmicToneMapping`, `preserveDrawingBuffer: true`).

## 1. Visual System
- **Stage**: Warm dark bistro espresso `#120A07` -> `#070403` with amber candlelight radial glow.
- **3D Culinary Turntable**: Matte stoneware ceramic bowl/plate (`LatheGeometry` + glossy inner glaze), resting on a rotating dark walnut/slate turntable pedestal, plated with high-detail `CanvasTexture` top-down gourmet dish art + sculpted 3D garnishes (saffron/herb leaves, glazed spheres, chili rings, or espresso crema) + rising translucent volumetric steam wisps & orbiting spice/ember particles (`InstancedMesh`).
- **Typography**: Editorial culinary serif (`Playfair Display`) + bold high-contrast price/offer badge (`#F59E0B` / `#EF4444`).

## 2. 3-Beat Choreography
1. **Beat 1 (0–33%) — Sizzle & Plated Arrival**: Dramatic tilted camera push-in onto the spinning ceramic plate as rising steam & warm spice embers lift upward.
2. **Beat 2 (33–68%) — Hero 360° Culinary Turntable**: Smooth elevated 3/4 orbit showcasing the dish texture, glazed rim highlights, and signature ingredient callout chips.
3. **Beat 3 (68–100%) — Order & Price Stamp**: Plate glides slightly upward while bold restaurant name, price tag, and CTA lock cleanly at the bottom.

