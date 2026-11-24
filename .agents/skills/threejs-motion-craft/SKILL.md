---
name: threejs-motion-craft
description: Official Three.js (mrdoob/three.js llms.txt + r160+ PBR) 3D Motion & Product Rendering Skill adapted for ZeroLens Pipeline A (deterministic 9:16 60fps TSX). Covers synchronous window.THREE / 'three' module usage, procedural PMREMGenerator studio HDRI reflections (so titanium, gold, glass, and silicon never render black), ExtrudeGeometry beveled hardware/chips, CanvasTexture labels, InstancedMesh seeded particles, ACESFilmicToneMapping, and currentTime-driven camera choreography.
---

# Three.js Motion Craft for ZeroLens (`threejs-motion-craft`)

Adopted from **`mrdoob/three.js` (`llms.txt` / r160+ modern PBR API)** and adapted strictly to **ZeroLens Pipeline A's deterministic `GeneratedReel({ currentTime })` contract**.

Use this skill whenever generating **3D hardware reveals (`appleKeynote`), physical product turntables (`motion3d`), spatial glass (`glass`), cosmic 3D orbits, extruded 3D logos/coins, or shader/particle stages** in Z Animator.

---

## 1. CRITICAL ZEROLENS CONTRACT (Differences from Raw `mrdoob/three.js` Docs)

Raw Three.js tutorials break deterministic video rendering unless you obey these 6 rules:

1. **Module Import (`import * as THREE from 'three'`)**:
   - ZeroLens preloads `three@0.160.1/build/three.module.js` onto `window.THREE` and resolves `import * as THREE from 'three'` synchronously before mounting `GeneratedReel`.
   - Do **NOT** emit `<script type="importmap">` inside TSX components and do **NOT** import `three/addons/...` (addons are not bundled in the TSX sandbox — build rounded bevels with `THREE.ExtrudeGeometry` and studio reflections with `THREE.PMREMGenerator`!).
2. **NO `requestAnimationFrame`, `THREE.Clock`, `Date.now()`, or `performance.now()`**:
   - `sparkCodeContract.js` rejects timers and RAF loops. Drive every rotation, position, camera move, and shader uniform **purely as a function of `currentTime`** inside `React.useLayoutEffect(() => { ... renderer.render(scene, camera); }, [currentTime])`.
3. **NO `Math.random()`**:
   - Always use a deterministic hash (`const hash = (i: number) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };`) for starfields, `InstancedMesh` particles, and surface noise.
4. **NO External Network Textures (`new THREE.TextureLoader().load('https://...')`)**:
   - Build all brushed-metal grain, silicon circuit dies, product labels, and studio HDRI softboxes procedurally via offscreen 2D `<canvas>` + `new THREE.CanvasTexture(canvas)` (`tex.colorSpace = THREE.SRGBColorSpace`).
5. **MANDATORY `preserveDrawingBuffer: true` + `ACESFilmicToneMapping`**:
   - Always initialize:
     ```ts
     const renderer = new THREE.WebGLRenderer({
       canvas,
       alpha: true,
       antialias: true,
       powerPreference: 'high-performance',
       preserveDrawingBuffer: true, // REQUIRED for frame capture & MP4 export!
     });
     renderer.setSize(1080, 1920, false);
     renderer.setPixelRatio(1);
     renderer.outputColorSpace = THREE.SRGBColorSpace;
     renderer.toneMapping = THREE.ACESFilmicToneMapping;
     renderer.toneMappingExposure = 1.25;
     ```
6. **MANDATORY Procedural Studio HDRI (`PMREMGenerator`) for Metals & Glass**:
   - Without `scene.environment`, `MeshStandardMaterial` / `MeshPhysicalMaterial` with `metalness > 0.6` reflects black void and looks completely dark! Always attach the procedural studio softbox environment below.

---

## 2. Copy-Ready Kit: Procedural Studio HDRI (`PMREMGenerator` — Zero Network!)

Attach this once during scene setup (`useEffect(..., [])`) so brushed titanium, chrome, champagne gold, and glass catch realistic studio softbox highlights as they rotate:

```tsx
function buildStudioEnvironment(renderer: any, THREE: any, accentHex = '#2997FF', rimHex = '#A855F7') {
  const envCanvas = document.createElement('canvas');
  envCanvas.width = 512;
  envCanvas.height = 256;
  const ctx = envCanvas.getContext('2d')!;

  // Base dark studio room gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
  baseGrad.addColorStop(0, '#1E293B');
  baseGrad.addColorStop(0.5, '#090D16');
  baseGrad.addColorStop(1, '#05070B');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 256);

  // Overhead warm-white key softbox strip (creates crisp specular sweep across bevels)
  const keyBox = ctx.createRadialGradient(256, 42, 6, 256, 42, 150);
  keyBox.addColorStop(0, '#FFFFFF');
  keyBox.addColorStop(0.35, 'rgba(240,246,255,0.75)');
  keyBox.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = keyBox;
  ctx.fillRect(0, 0, 512, 160);

  // Left cyan/blue rim softbox
  const leftRim = ctx.createRadialGradient(90, 128, 8, 90, 128, 110);
  leftRim.addColorStop(0, accentHex);
  leftRim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftRim;
  ctx.fillRect(0, 20, 220, 220);

  // Right violet/warm rim softbox
  const rightRim = ctx.createRadialGradient(420, 134, 8, 420, 134, 110);
  rightRim.addColorStop(0, rimHex);
  rightRim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rightRim;
  ctx.fillRect(300, 20, 212, 220);

  const equirectTex = new THREE.CanvasTexture(envCanvas);
  equirectTex.mapping = THREE.EquirectangularReflectionMapping;
  equirectTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirectTex);
  equirectTex.dispose();
  pmrem.dispose();
  return envRT; // Assign scene.environment = envRT.texture; dispose envRT on unmount
}
```

---

## 3. Sculpted Beveled 3D Hardware Geometry (`ExtrudeGeometry` Rounded Shapes)

Never use raw sharp `BoxGeometry` for premium hardware, phones, cards, or silicon chips — sharp 90° edges cannot catch specular bevel highlights! Build rounded shapes with `THREE.Shape` + `THREE.ExtrudeGeometry`:

```tsx
function createRoundedRectShape(THREE: any, w: number, h: number, r: number) {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

// Example: Brushed Titanium Chassis / Silicon Package with Specular Bevel
const chipGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(THREE, 2.8, 2.8, 0.38), {
  depth: 0.24,
  bevelEnabled: true,
  bevelSegments: 6,
  steps: 1,
  bevelSize: 0.06,
  bevelThickness: 0.06,
});
chipGeo.center();

const titaniumMat = new THREE.MeshPhysicalMaterial({
  color: 0x2a2f3a,
  metalness: 0.92,
  roughness: 0.22,
  clearcoat: 0.65,
  clearcoatRoughness: 0.14,
  reflectivity: 1.0,
});
```

---

## 4. Procedural `CanvasTexture` Die / Product Labels

Stamp crisp typography, circuit traces, or product labels directly onto 3D surfaces:

```tsx
function createSiliconDieTexture(THREE: any, labelTop = 'M4 PRO', labelSub = 'NEURAL ENGINE') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d')!;

  g.fillStyle = '#090B10';
  g.fillRect(0, 0, 1024, 1024);

  // Subtle nano-core grid
  g.strokeStyle = 'rgba(41, 151, 255, 0.16)';
  g.lineWidth = 2;
  for (let i = 128; i < 896; i += 64) {
    g.beginPath(); g.moveTo(i, 128); g.lineTo(i, 896); g.stroke();
    g.beginPath(); g.moveTo(128, i); g.lineTo(896, i); g.stroke();
  }

  // Metallic laser-etched emblem
  g.fillStyle = '#F5F5F7';
  g.font = '700 148px Inter, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(labelTop.slice(0, 10), 512, 465);

  const grad = g.createLinearGradient(260, 0, 764, 0);
  grad.addColorStop(0, '#2997FF');
  grad.addColorStop(0.5, '#A855F7');
  grad.addColorStop(1, '#FF375F');
  g.fillStyle = grad;
  g.font = '600 54px Inter, system-ui, sans-serif';
  g.fillText(labelSub.slice(0, 18), 512, 590);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
```

---

## 5. Deterministic React Lifecycle Pattern (Zero Leaks, WebGL-Fallback Safe)

Always structure Three.js inside `GeneratedReel` with:
1. **`useEffect(..., [])`** to build `renderer`, `scene`, `camera`, `PMREMGenerator` environment, lights, and meshes ONCE (storing refs in `sceneRef.current` and disposing geometries/materials/renderer on unmount).
2. **`useLayoutEffect(..., [currentTime])`** to compute transforms from `currentTime` (`beatProgress`, `easeOutCubic`, continuous orbit) and call `renderer.render(scene, camera)` synchronously on every frame seek!
3. **Graceful WebGL Fallback**: Wrap `new THREE.WebGLRenderer(...)` in `try { ... } catch { setWebglOk(false); }` so CPU-only environments still render a clean SVG/HTML fallback instead of crashing.
4. **Hybrid Layer Composition**: Render the 3D `<canvas>` at `width: '100%', height: '100%', position: 'absolute', inset: 0`, and place crisp `<svg viewBox="0 0 1080 1920">` typography, callout lines, and bento cards above it (`position: 'absolute', inset: 0, pointerEvents: 'none'`). That keeps 3D surfaces photorealistic while keeping every headline razor-sharp at 1080×1920!

