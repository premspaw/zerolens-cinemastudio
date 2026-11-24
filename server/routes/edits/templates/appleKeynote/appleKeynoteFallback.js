// ─────────────────────────────────────────────────────────────────────────────
// APPLE KEYNOTE (Cupertino 3D Titanium Silicon & Bento Launch) — Real Three.js + SVG Spark TSX.
// Powered by threejs-motion-craft (PMREMGenerator Studio HDRI + ExtrudeGeometry Beveled Titanium).
// ─────────────────────────────────────────────────────────────────────────────

export function buildAppleKeynoteFallbackCode({
  serializedBeats = '[]',
  beats = null,
  storyboard = null,
  duration = 6,
  topic = '',
} = {}) {
  const safeBeatsJson =
    Array.isArray(beats) && beats.length > 0
      ? JSON.stringify(beats, null, 2)
      : serializedBeats;
  const resolvedTopic = String(topic || storyboard?.title || 'PRO SILICON').trim();

  return `import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const BEATS = ${safeBeatsJson};
const TOTAL_DURATION = ${Number(duration) || 6};
const TOPIC_TEXT = ${JSON.stringify(resolvedTopic)};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(x: number) {
  const p = clamp(x, 0, 1);
  return 1 - Math.pow(1 - p, 3);
}

function easeInOutCubic(x: number) {
  const p = clamp(x, 0, 1);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

function hash01(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function createRoundedRectShape(T: any, w: number, h: number, r: number) {
  const shape = new T.Shape();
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

function buildStudioEnvironment(renderer: any, T: any) {
  const envCanvas = document.createElement('canvas');
  envCanvas.width = 512;
  envCanvas.height = 256;
  const ctx = envCanvas.getContext('2d');
  if (!ctx) return null;

  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#1E293B');
  bg.addColorStop(0.5, '#090D16');
  bg.addColorStop(1, '#04060A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Overhead warm-white studio softbox strip for titanium bevel specular sweep
  const keyBox = ctx.createRadialGradient(256, 38, 6, 256, 38, 165);
  keyBox.addColorStop(0, '#FFFFFF');
  keyBox.addColorStop(0.35, 'rgba(240, 246, 255, 0.85)');
  keyBox.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = keyBox;
  ctx.fillRect(0, 0, 512, 175);

  // Left Cupertino electric-blue rim softbox
  const leftRim = ctx.createRadialGradient(92, 132, 8, 92, 132, 120);
  leftRim.addColorStop(0, '#2997FF');
  leftRim.addColorStop(1, 'rgba(41, 151, 255, 0)');
  ctx.fillStyle = leftRim;
  ctx.fillRect(0, 20, 230, 220);

  // Right Apple-Intelligence violet/coral rim softbox
  const rightRim = ctx.createRadialGradient(420, 132, 8, 420, 132, 120);
  rightRim.addColorStop(0, '#A855F7');
  rightRim.addColorStop(0.55, 'rgba(255, 55, 95, 0.45)');
  rightRim.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = rightRim;
  ctx.fillRect(290, 20, 222, 220);

  const equirectTex = new T.CanvasTexture(envCanvas);
  equirectTex.mapping = T.EquirectangularReflectionMapping;
  if (T.SRGBColorSpace) equirectTex.colorSpace = T.SRGBColorSpace;

  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirectTex);
  equirectTex.dispose();
  pmrem.dispose();
  return envRT;
}

function createSiliconDieTexture(T: any, chipTitle: string) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#080A10';
  g.fillRect(0, 0, 1024, 1024);

  // Precision nano-architecture core blocks
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      const bx = 116 + col * 134;
      const by = 116 + row * 134;
      const isCenter = row >= 1 && row <= 4 && col >= 1 && col <= 4;
      g.fillStyle = isCenter ? 'rgba(15, 20, 32, 0.95)' : 'rgba(28, 38, 62, 0.62)';
      g.fillRect(bx, by, 118, 118);
      g.strokeStyle = isCenter ? 'rgba(41, 151, 255, 0.22)' : 'rgba(168, 85, 247, 0.28)';
      g.lineWidth = 2;
      g.strokeRect(bx, by, 118, 118);
    }
  }

  // Center brushed obsidian plaque
  g.fillStyle = '#0B0D14';
  g.fillRect(220, 290, 584, 444);
  const borderGrad = g.createLinearGradient(220, 290, 804, 734);
  borderGrad.addColorStop(0, '#2997FF');
  borderGrad.addColorStop(0.5, '#A855F7');
  borderGrad.addColorStop(1, '#FF375F');
  g.strokeStyle = borderGrad;
  g.lineWidth = 5;
  g.strokeRect(220, 290, 584, 444);

  // Crisp laser-etched emblem (strip generic prompt lead-ins like "6-second", "create", "apple")
  g.fillStyle = '#F5F5F7';
  g.font = '700 132px Inter, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const stopWords = new Set(['6SECOND', 'SECOND', 'SECONDS', 'VIDEO', 'CREATE', 'MAKE', 'BUILD', 'APPLE', 'STYLE', 'KEYNOTE', 'LAUNCH', 'FOR', 'NEXTGEN', 'NEXT', 'THE', 'AND', 'WITH']);
  const tokens = chipTitle
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .toUpperCase()
    .split(/\\s+/)
    .filter((w) => w.length >= 2 && !/^\\d+S?$/.test(w) && !stopWords.has(w));
  const shortWord = (tokens[0] || 'M4 PRO').slice(0, 7);
  g.fillText(shortWord, 512, 468);

  g.fillStyle = borderGrad;
  g.font = '700 46px Inter, system-ui, sans-serif';
  g.fillText('NEURAL ENGINE', 512, 594);

  const tex = new T.CanvasTexture(c);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, TOTAL_DURATION);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigRef = useRef<any>(null);
  const [webglReady, setWebglReady] = useState(true);

  const count = BEATS.length || 1;
  const activeIdx = Math.max(
    0,
    BEATS.findIndex((b: any, i: number) => t >= (b.start || 0) && (t < (b.end || TOTAL_DURATION) || i === count - 1))
  );
  const beat = BEATS[activeIdx] || BEATS[0] || {
    id: 1,
    start: 0,
    end: TOTAL_DURATION,
    headline: 'BUILT FOR INTELLIGENCE',
    script: '2nm titanium silicon engineered from the ground up.',
  };

  const beatDur = Math.max(0.4, (beat.end || TOTAL_DURATION) - (beat.start || 0));
  const localT = Math.max(0, t - (beat.start || 0));
  const p = clamp(localT / beatDur, 0, 1);
  const enter = easeOutCubic(clamp(localT / 0.44, 0, 1));
  const sceneMode = activeIdx % 3;

  // Build Three.js PBR 3D Titanium Silicon Stage ONCE
  useEffect(() => {
    const T: any = (window as any).THREE || THREE;
    const canvas = canvasRef.current;
    if (!canvas || !T || !T.WebGLRenderer) {
      setWebglReady(false);
      return;
    }

    let renderer: any = null;
    let envRT: any = null;
    const disposables: any[] = [];

    try {
      renderer = new T.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.setSize(1080, 1920, false);
      renderer.setPixelRatio(1);
      if (T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
      if (T.ACESFilmicToneMapping) {
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.28;
      }

      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(35, 1080 / 1920, 0.1, 100);
      camera.position.set(0, 0, 8.6);

      envRT = buildStudioEnvironment(renderer, T);
      if (envRT) scene.environment = envRT.texture;

      // 3-Point Cupertino Studio Lighting
      const ambient = new T.AmbientLight(0xdbeafe, 0.85);
      scene.add(ambient);

      const keyLight = new T.DirectionalLight(0xffffff, 3.6);
      keyLight.position.set(4.5, 7.5, 7.5);
      scene.add(keyLight);

      const blueRim = new T.PointLight(0x2997ff, 11.0, 26);
      blueRim.position.set(-4.6, 3.2, 4.2);
      scene.add(blueRim);

      const violetRim = new T.PointLight(0xff375f, 8.5, 26);
      violetRim.position.set(4.6, -2.8, 4.0);
      scene.add(violetRim);

      const chipGroup = new T.Group();
      scene.add(chipGroup);

      // 1. Beveled Brushed Space-Titanium Carrier Substrate
      const carrierGeo = new T.ExtrudeGeometry(createRoundedRectShape(T, 2.95, 2.95, 0.42), {
        depth: 0.26,
        bevelEnabled: true,
        bevelSegments: 8,
        steps: 1,
        bevelSize: 0.08,
        bevelThickness: 0.08,
      });
      carrierGeo.center();
      const titaniumMat = new T.MeshPhysicalMaterial({
        color: 0x647084,
        metalness: 0.88,
        roughness: 0.24,
        clearcoat: 0.75,
        clearcoatRoughness: 0.14,
      });
      const carrierMesh = new T.Mesh(carrierGeo, titaniumMat);
      chipGroup.add(carrierMesh);
      disposables.push(carrierGeo, titaniumMat);

      // 2. Stepped Inner Ceramic Rim
      const rimGeo = new T.ExtrudeGeometry(createRoundedRectShape(T, 2.36, 2.36, 0.26), {
        depth: 0.09,
        bevelEnabled: true,
        bevelSegments: 4,
        steps: 1,
        bevelSize: 0.03,
        bevelThickness: 0.03,
      });
      rimGeo.center();
      const rimMat = new T.MeshStandardMaterial({
        color: 0x111520,
        metalness: 0.78,
        roughness: 0.28,
      });
      const rimMesh = new T.Mesh(rimGeo, rimMat);
      rimMesh.position.z = 0.14;
      chipGroup.add(rimMesh);
      disposables.push(rimGeo, rimMat);

      // 3. Laser-Etched Silicon Die Top Cap
      const dieTex = createSiliconDieTexture(T, TOPIC_TEXT);
      if (dieTex) disposables.push(dieTex);
      const dieGeo = new T.PlaneGeometry(2.14, 2.14);
      const dieMat = new T.MeshStandardMaterial({
        map: dieTex,
        metalness: 0.35,
        roughness: 0.22,
      });
      const dieMesh = new T.Mesh(dieGeo, dieMat);
      dieMesh.position.z = 0.24;
      chipGroup.add(dieMesh);
      disposables.push(dieGeo, dieMat);

      // 4. 32 Precision Gold/Titanium Contact Pins Around All 4 Edges
      const pinGeo = new T.BoxGeometry(0.11, 0.05, 0.08);
      const pinMat = new T.MeshStandardMaterial({
        color: 0xe2c078,
        metalness: 0.96,
        roughness: 0.16,
      });
      disposables.push(pinGeo, pinMat);
      const pinsPerSide = 8;
      for (let side = 0; side < 4; side++) {
        for (let k = 0; k < pinsPerSide; k++) {
          const offset = (k - (pinsPerSide - 1) / 2) * 0.28;
          const pin = new T.Mesh(pinGeo, pinMat);
          if (side === 0) {
            pin.position.set(offset, 1.54, -0.02);
            pin.rotation.z = Math.PI / 2;
          } else if (side === 1) {
            pin.position.set(offset, -1.54, -0.02);
            pin.rotation.z = Math.PI / 2;
          } else if (side === 2) {
            pin.position.set(1.54, offset, -0.02);
          } else {
            pin.position.set(-1.54, offset, -0.02);
          }
          chipGroup.add(pin);
        }
      }

      // 5. Dual Orbiting Energy Torus Rings
      const ringGeo1 = new T.TorusGeometry(2.35, 0.018, 16, 120);
      const ringMat1 = new T.MeshBasicMaterial({ color: 0x2997ff, transparent: true, opacity: 0.62 });
      const ring1 = new T.Mesh(ringGeo1, ringMat1);
      scene.add(ring1);

      const ringGeo2 = new T.TorusGeometry(2.72, 0.014, 16, 120);
      const ringMat2 = new T.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.45 });
      const ring2 = new T.Mesh(ringGeo2, ringMat2);
      scene.add(ring2);
      disposables.push(ringGeo1, ringMat1, ringGeo2, ringMat2);

      // 6. Seeded InstancedMesh Neural Star Particles (Zero Math.random)
      const particleCount = 64;
      const partGeo = new T.SphereGeometry(0.032, 8, 8);
      const partMat = new T.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 });
      const particles = new T.InstancedMesh(partGeo, partMat, particleCount);
      const seeds: Array<{ r: number; theta: number; y: number; speed: number; scale: number }> = [];
      for (let i = 0; i < particleCount; i++) {
        seeds.push({
          r: 2.1 + hash01(i * 3.1 + 1) * 2.4,
          theta: hash01(i * 7.7 + 2) * Math.PI * 2,
          y: (hash01(i * 5.3 + 3) - 0.5) * 5.2,
          speed: 0.25 + hash01(i * 11.1 + 4) * 0.55,
          scale: 0.55 + hash01(i * 13.7 + 5) * 0.95,
        });
      }
      scene.add(particles);
      disposables.push(partGeo, partMat);

      rigRef.current = {
        T,
        renderer,
        scene,
        camera,
        chipGroup,
        ring1,
        ring2,
        particles,
        seeds,
        dummy: new T.Object3D(),
        keyLight,
        blueRim,
        violetRim,
      };
      setWebglReady(true);
    } catch {
      setWebglReady(false);
    }

    return () => {
      rigRef.current = null;
      for (const d of disposables) {
        if (d && typeof d.dispose === 'function') d.dispose();
      }
      if (envRT && typeof envRT.dispose === 'function') envRT.dispose();
      if (renderer && typeof renderer.dispose === 'function') renderer.dispose();
    };
  }, []);

  // Deterministic Frame Seek Driven Purely by currentTime
  useLayoutEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    const { renderer, scene, camera, chipGroup, ring1, ring2, particles, seeds, dummy, keyLight } = rig;

    if (sceneMode === 0) {
      // Beat 1: Dramatic Cupertino 3D Silicon Reveal & Specular Tilt (cleanly framed with generous margin)
      const reveal = easeOutCubic(clamp(localT / 0.85, 0, 1));
      chipGroup.position.set(0, -0.15 + (1 - reveal) * -0.75, (1 - reveal) * -1.2);
      chipGroup.rotation.set(
        -0.38 + 0.28 * reveal + Math.sin(t * 1.3) * 0.12,
        -0.52 + t * 0.56,
        -0.08 * (1 - reveal) + Math.cos(t * 0.9) * 0.05
      );
      const s = 0.56 + reveal * 0.14;
      chipGroup.scale.set(s, s, s);
      camera.position.set(0, 0.08, 11.4 - reveal * 0.8);
      camera.lookAt(0, -0.12, 0);
    } else if (sceneMode === 1) {
      // Beat 2: Recede Gracefully Below Bento Spec Grid
      const shift = easeInOutCubic(clamp(localT / 0.65, 0, 1));
      chipGroup.position.set(0, -1.85 * shift - 0.35, -2.4 * shift);
      chipGroup.rotation.set(-0.62, t * 0.68, 0.16);
      const s = 0.54;
      chipGroup.scale.set(s, s, s);
      camera.position.set(0, 0, 11.4);
      camera.lookAt(0, -0.35, 0);
    } else {
      // Beat 3: Dead-Center Hero Silicon Lockup with Dual Orbital Halo
      const lock = easeOutCubic(clamp(localT / 0.7, 0, 1));
      chipGroup.position.set(0, 0.42, 0);
      chipGroup.rotation.set(
        -0.22 * (1 - lock) + Math.sin(t * 1.1) * 0.08,
        (1 - lock) * -0.55 + Math.sin(t * 0.85) * 0.18,
        0
      );
      const s = 0.58 + lock * 0.08;
      chipGroup.scale.set(s, s, s);
      camera.position.set(0, 0.18, 11.0 - lock * 0.4);
      camera.lookAt(0, 0.28, 0);
    }

    // Sweeping overhead key light so real metallic reflection glides across titanium bevels
    keyLight.position.set(Math.sin(t * 1.5) * 5.8, 6.2, 7.2);

    // Orbiting 3D energy rings scaled cleanly around chip center
    ring1.position.copy(chipGroup.position);
    ring1.scale.setScalar(0.66);
    ring1.rotation.set(1.12 + t * 0.45, t * 0.62, 0.35);
    ring2.position.copy(chipGroup.position);
    ring2.scale.setScalar(0.66);
    ring2.rotation.set(-0.88 - t * 0.38, -t * 0.5, -0.42);

    // Deterministic InstancedMesh neural particles
    for (let i = 0; i < seeds.length; i++) {
      const sd = seeds[i];
      const angle = sd.theta + t * sd.speed;
      dummy.position.set(
        Math.cos(angle) * sd.r,
        chipGroup.position.y + sd.y * 0.48 + Math.sin(t * 1.5 + i) * 0.14,
        chipGroup.position.z + Math.sin(angle) * sd.r * 0.55 - 0.6
      );
      const pulse = sd.scale * (0.75 + 0.25 * Math.sin(t * 3 + i));
      dummy.scale.set(pulse, pulse, pulse);
      dummy.updateMatrix();
      particles.setMatrixAt(i, dummy.matrix);
    }
    particles.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);
  }, [t, localT, sceneMode]);

  const fontSans = "'Inter', 'SF Pro Display', 'Plus Jakarta Sans', system-ui, sans-serif";

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: 'radial-gradient(circle at 50% 42%, #131B2E 0%, #05070C 58%, #000000 100%)',
        color: '#F5F5F7',
        fontFamily: fontSans,
      }}
    >
      {/* Layer 1: Real Three.js PBR 3D Titanium Silicon Stage */}
      <canvas
        ref={canvasRef}
        width={1080}
        height={1920}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: webglReady ? 'block' : 'none',
        }}
      />

      {/* Layer 2: Razor-Sharp Cupertino Keynote SVG Typography & Titanium Bento Grid */}
      <svg
        viewBox="0 0 1080 1920"
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
      >
        <defs>
          <linearGradient id="appleSpectrum" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2997FF" />
            <stop offset="50%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#FF375F" />
          </linearGradient>
        </defs>

        {/* Graceful SVG Fallback Chip if WebGL is disabled */}
        {!webglReady && sceneMode !== 1 && (
          <g transform="translate(540, 860)">
            <rect x="-230" y="-230" width="460" height="460" rx="76" fill="#1C202B" stroke="url(#appleSpectrum)" strokeWidth="4" />
            <text x="0" y="18" textAnchor="middle" fill="#F5F5F7" fontSize="88" fontWeight="700">PRO</text>
          </g>
        )}

        {/* SCENE 0: 3D Silicon Reveal Headline & Caption */}
        {sceneMode === 0 && (
          <g>
            <g opacity={enter} transform={\`translate(0, \${(1 - enter) * 28})\`}>
              <text x="540" y="208" textAnchor="middle" fill="url(#appleSpectrum)" fontSize="28" fontWeight="700" letterSpacing="4">
                APPLE SILICON ARCHITECTURE
              </text>
              <text x="540" y="298" textAnchor="middle" fill="#F5F5F7" fontSize="68" fontWeight="700" letterSpacing="-2">
                {(beat.headline || 'BUILT FOR INTELLIGENCE').slice(0, 26)}
              </text>
            </g>

            <foreignObject x="104" y="1530" width="872" height="220">
              <div style={{ textAlign: 'center', fontSize: '36px', fontWeight: 500, color: '#A1A1A6', lineHeight: 1.38 }}>
                {beat.script || '2nm brushed-titanium silicon engineered from the ground up.'}
              </div>
            </foreignObject>
          </g>
        )}

        {/* SCENE 1: Staggered Cupertino Titanium Bento Spec Grid Over Live 3D Backdrop */}
        {sceneMode === 1 && (() => {
          const cards = [
            { x: 76, y: 390, w: 448, h: 400, metric: \`\${(1 + 2.2 * easeOutCubic(p)).toFixed(1)}x\`, label: 'FASTER NEURAL AI', accent: '#2997FF' },
            { x: 556, y: 390, w: 448, h: 400, metric: \`\${Math.round(18 * easeOutCubic(p))}h\`, label: 'ALL-DAY BATTERY', accent: '#30D158' },
            { x: 76, y: 824, w: 928, h: 350, metric: '120Hz PRO DISPLAY', label: 'EXTREME DYNAMIC RANGE · 2000 NITS PEAK', accent: '#A855F7' },
          ];
          return (
            <g>
              <g opacity={enter}>
                <text x="540" y="204" textAnchor="middle" fill="url(#appleSpectrum)" fontSize="28" fontWeight="700" letterSpacing="3">
                  PERFORMANCE BENCHMARKS
                </text>
                <text x="540" y="288" textAnchor="middle" fill="#F5F5F7" fontSize="64" fontWeight="700" letterSpacing="-2">
                  {(beat.headline || '3.2X FASTER NEURAL CORE').slice(0, 26)}
                </text>
              </g>

              {cards.map((c, idx) => {
                const cp = easeOutCubic(clamp((localT - idx * 0.13) / 0.42, 0, 1));
                return (
                  <g key={idx} opacity={cp} transform={\`translate(0, \${(1 - cp) * 34})\`}>
                    <rect
                      x={c.x}
                      y={c.y}
                      width={c.w}
                      height={c.h}
                      rx="36"
                      fill="rgba(18, 20, 28, 0.84)"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth="2"
                    />
                    <rect x={c.x + 36} y={c.y + 36} width="64" height="8" rx="4" fill={c.accent} />
                    <text
                      x={c.x + 36}
                      y={c.y + (idx === 2 ? 188 : 220)}
                      fill={idx === 2 ? '#F5F5F7' : c.accent}
                      fontSize={idx === 2 ? '68' : '106'}
                      fontWeight="700"
                      letterSpacing="-3"
                    >
                      {c.metric}
                    </text>
                    <text
                      x={c.x + 36}
                      y={c.y + c.h - 48}
                      fill="#98989D"
                      fontSize="24"
                      fontWeight="600"
                      letterSpacing="2"
                    >
                      {c.label}
                    </text>
                  </g>
                );
              })}

              <foreignObject x="100" y="1530" width="880" height="220">
                <div style={{ textAlign: 'center', fontSize: '35px', fontWeight: 500, color: '#CBD5E1', lineHeight: 1.4 }}>
                  {beat.script || 'All-day 18-hour battery with a 120Hz Pro Display.'}
                </div>
              </foreignObject>
            </g>
          );
        })()}

        {/* SCENE 2: Hero 3D Lockup + Keynote Finale Tagline */}
        {sceneMode === 2 && (
          <g opacity={enter}>
            <text x="540" y="210" textAnchor="middle" fill="url(#appleSpectrum)" fontSize="28" fontWeight="700" letterSpacing="4">
              DESIGNED FOR PRO CREATORS
            </text>
            <foreignObject x="96" y="1310" width="888" height="210">
              <div style={{ textAlign: 'center', fontSize: '66px', fontWeight: 700, color: '#F5F5F7', letterSpacing: '-0.03em', lineHeight: 1.14 }}>
                {beat.headline || 'THE FUTURE IS HERE.'}
              </div>
            </foreignObject>
            <foreignObject x="128" y="1520" width="824" height="200">
              <div style={{ textAlign: 'center', fontSize: '34px', fontWeight: 500, color: '#98989D', lineHeight: 1.4 }}>
                {beat.script || 'Precision hardware meets effortless intelligence.'}
              </div>
            </foreignObject>
          </g>
        )}
      </svg>
    </div>
  );
}
`;
}
