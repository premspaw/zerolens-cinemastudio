# Official `mrdoob/three.js` (`llms.txt`) Modern API Cheat Sheet (r160+)

Distilled from `https://github.com/mrdoob/three.js/blob/dev/llms.txt` (`https://threejs.org/docs/llms.txt`) for ZeroLens `three@0.160.1`:

## 1. Color Space & Tone Mapping (r152+ Modern API)
- **DEPRECATED (Do NOT use)**: `renderer.outputEncoding = THREE.sRGBEncoding` or `texture.encoding = THREE.sRGBEncoding`.
- **MODERN (Always use)**:
  - `renderer.outputColorSpace = THREE.SRGBColorSpace;`
  - `texture.colorSpace = THREE.SRGBColorSpace;` (for albedo/color/emissive maps & `CanvasTexture`; leave normal/roughness maps linear)
  - `renderer.toneMapping = THREE.ACESFilmicToneMapping;`
  - `renderer.toneMappingExposure = 1.15;`

## 2. Physically Based Materials (`MeshStandardMaterial` & `MeshPhysicalMaterial`)
| Surface Material | Parameters |
|---|---|
| **Brushed Space Titanium** | `color: 0x2d323e, metalness: 0.92, roughness: 0.24, clearcoat: 0.5, clearcoatRoughness: 0.18` |
| **Polished Chrome / Silver** | `color: 0xf1f5f9, metalness: 1.0, roughness: 0.06` |
| **Champagne Gold** | `color: 0xd4af37, metalness: 0.95, roughness: 0.16` |
| **Matte Ceramic / Obsidian** | `color: 0x0d1017, metalness: 0.15, roughness: 0.38, clearcoat: 0.85, clearcoatRoughness: 0.08` |
| **Frosted Spatial Glass** | `color: 0xffffff, metalness: 0.0, roughness: 0.12, transmission: 0.88, thickness: 0.6, ior: 1.48, transparent: true` |
| **Neon Emissive Trace** | `color: 0x2997ff, emissive: 0x2997ff, emissiveIntensity: 2.2, roughness: 0.2` |

## 3. High-Performance Seeded Particles (`InstancedMesh`)
When rendering 40–300 floating energy nodes, stars, or debris:
- Prefer a single `THREE.InstancedMesh(geo, mat, count)` over 200 separate `THREE.Mesh` instances.
- Update a reusable `dummy = new THREE.Object3D()` per index `i` from `currentTime` + deterministic `hash(i)`, call `dummy.updateMatrix()`, `instanced.setMatrixAt(i, dummy.matrix)`, and set `instanced.instanceMatrix.needsUpdate = true` before `renderer.render(scene, camera)`.

## 4. Camera Framing for 9:16 Vertical Reels (`1080 × 1920`)
- Aspect ratio: `1080 / 1920` (`0.5625`).
- Recommended FOV: `34` to `40` degrees (`new THREE.PerspectiveCamera(36, 1080 / 1920, 0.1, 100)`).
- Because vertical aspect `0.5625` narrows horizontal FOV in Three.js (`PerspectiveCamera` FOV is vertical), place a `2.8`-unit wide hero object at `z = 7.5` to `9.5` so it fills ~60% of the 1080px width with generous breathing room for top headlines (`y: 160–340`) and bottom captions (`y: 1460–1720`).

