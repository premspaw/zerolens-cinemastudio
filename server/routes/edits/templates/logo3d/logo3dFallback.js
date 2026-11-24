// ─────────────────────────────────────────────────────────────────────────────
// LOGO 3D (Metallic Gold & Obsidian Brand Reveal) — Real Three.js + SVG Spark TSX.
// Powered by threejs-motion-craft + logo-3d-reveal-motion.
// ─────────────────────────────────────────────────────────────────────────────

export function buildLogo3dFallbackCode({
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
  const resolvedTopic = String(topic || storyboard?.title || 'ZEROLENS STUDIO').trim();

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

function hash01(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function extractBrandMark(raw: string) {
  const stop = new Set(['6SECOND', 'SECOND', 'SECONDS', 'VIDEO', 'CREATE', 'MAKE', 'BUILD', 'LOGO', '3D', 'REVEAL', 'INTRO', 'BRAND', 'FOR', 'THE', 'AND', 'WITH', 'LUXURY', 'GOLD', 'METALLIC']);
  const words = String(raw || '')
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .toUpperCase()
    .split(/\\s+/)
    .filter((w) => w.length >= 2 && !/^\\d+S?$/.test(w) && !stop.has(w));
  const brand = (words[0] || 'ZEROLENS').slice(0, 10);
  const monogram = words.length >= 2 ? (words[0][0] + words[1][0]) : brand.slice(0, 2);
  return { brand, monogram };
}

function createOctagonShape(T: any, radius: number) {
  const shape = new T.Shape();
  const sides = 8;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function buildGoldStudioEnv(renderer: any, T: any) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  if (!g) return null;

  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#272014');
  bg.addColorStop(0.5, '#0A0908');
  bg.addColorStop(1, '#040405');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 256);

  const key = g.createRadialGradient(256, 42, 8, 256, 42, 170);
  key.addColorStop(0, '#FFFBEB');
  key.addColorStop(0.4, 'rgba(253, 230, 138, 0.78)');
  key.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = key;
  g.fillRect(0, 0, 512, 180);

  const leftRim = g.createRadialGradient(85, 132, 6, 85, 132, 120);
  leftRim.addColorStop(0, '#F59E0B');
  leftRim.addColorStop(1, 'rgba(245, 158, 11, 0)');
  g.fillStyle = leftRim;
  g.fillRect(0, 20, 220, 220);

  const rightRim = g.createRadialGradient(428, 132, 6, 428, 132, 120);
  rightRim.addColorStop(0, '#FFFFFF');
  rightRim.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = rightRim;
  g.fillRect(290, 20, 222, 220);

  const tex = new T.CanvasTexture(c);
  tex.mapping = T.EquirectangularReflectionMapping;
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return rt;
}

function createMonogramTexture(T: any, monogram: string, brand: string) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#0B0B0F';
  g.fillRect(0, 0, 1024, 1024);

  // Subtle concentric luxury engraving rings
  g.strokeStyle = 'rgba(212, 175, 55, 0.35)';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(512, 512, 390, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 2;
  g.beginPath();
  g.arc(512, 512, 345, 0, Math.PI * 2);
  g.stroke();

  const goldGrad = g.createLinearGradient(250, 260, 770, 760);
  goldGrad.addColorStop(0, '#FEF08A');
  goldGrad.addColorStop(0.5, '#D4AF37');
  goldGrad.addColorStop(1, '#B45309');

  g.fillStyle = goldGrad;
  g.font = '800 310px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(monogram, 512, 475);

  g.fillStyle = '#F8FAFC';
  g.font = '700 54px Inter, system-ui, sans-serif';
  g.fillText(brand, 512, 692);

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
  const { brand, monogram } = extractBrandMark(TOPIC_TEXT);

  const count = BEATS.length || 1;
  const activeIdx = Math.max(
    0,
    BEATS.findIndex((b: any, i: number) => t >= (b.start || 0) && (t < (b.end || TOTAL_DURATION) || i === count - 1))
  );
  const beat = BEATS[activeIdx] || BEATS[0] || {
    id: 1,
    start: 0,
    end: TOTAL_DURATION,
    headline: brand,
    script: 'Crafted in brushed gold and obsidian.',
  };
  const localT = Math.max(0, t - (beat.start || 0));
  const enter = easeOutCubic(clamp(localT / 0.48, 0, 1));
  const sceneMode = activeIdx % 3;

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
        renderer.toneMappingExposure = 1.25;
      }

      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(35, 1080 / 1920, 0.1, 100);
      camera.position.set(0, 0, 11.2);

      envRT = buildGoldStudioEnv(renderer, T);
      if (envRT) scene.environment = envRT.texture;

      scene.add(new T.AmbientLight(0xfff7ed, 0.65));
      const keyLight = new T.DirectionalLight(0xfffbeb, 3.8);
      keyLight.position.set(5, 7, 7);
      scene.add(keyLight);

      const goldRim = new T.PointLight(0xf59e0b, 12.0, 26);
      goldRim.position.set(-4.5, 2.8, 3.8);
      scene.add(goldRim);

      const whiteRim = new T.PointLight(0xffffff, 8.5, 26);
      whiteRim.position.set(4.5, -2.2, 3.8);
      scene.add(whiteRim);

      const emblemGroup = new T.Group();
      scene.add(emblemGroup);

      // 1. Beveled Brushed Champagne Gold Outer Crest
      const crestGeo = new T.ExtrudeGeometry(createOctagonShape(T, 1.85), {
        depth: 0.28,
        bevelEnabled: true,
        bevelSegments: 7,
        steps: 1,
        bevelSize: 0.09,
        bevelThickness: 0.09,
      });
      crestGeo.center();
      const goldMat = new T.MeshPhysicalMaterial({
        color: 0xd4af37,
        metalness: 0.96,
        roughness: 0.17,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      });
      const crestMesh = new T.Mesh(crestGeo, goldMat);
      emblemGroup.add(crestMesh);
      disposables.push(crestGeo, goldMat);

      // 2. Obsidian Inner Medallion Face (Front & Back)
      const monoTex = createMonogramTexture(T, monogram, brand);
      if (monoTex) disposables.push(monoTex);
      const faceGeo = new T.CircleGeometry(1.42, 64);
      const faceMat = new T.MeshStandardMaterial({
        map: monoTex,
        metalness: 0.45,
        roughness: 0.22,
      });
      const frontFace = new T.Mesh(faceGeo, faceMat);
      frontFace.position.z = 0.235;
      const backFace = new T.Mesh(faceGeo, faceMat);
      backFace.position.z = -0.235;
      backFace.rotation.y = Math.PI;
      emblemGroup.add(frontFace, backFace);
      disposables.push(faceGeo, faceMat);

      // 3. Dual Orbiting Metallic Halo Rings
      const haloGeo = new T.TorusGeometry(2.32, 0.03, 18, 128);
      const haloMat = new T.MeshPhysicalMaterial({
        color: 0xfde047,
        metalness: 0.98,
        roughness: 0.12,
      });
      const halo1 = new T.Mesh(haloGeo, haloMat);
      const halo2 = new T.Mesh(haloGeo, haloMat);
      halo2.scale.setScalar(1.12);
      scene.add(halo1, halo2);
      disposables.push(haloGeo, haloMat);

      // 4. Seeded InstancedMesh Floating Gold Dust
      const pCount = 72;
      const pGeo = new T.OctahedronGeometry(0.036, 0);
      const pMat = new T.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.78 });
      const particles = new T.InstancedMesh(pGeo, pMat, pCount);
      const seeds = Array.from({ length: pCount }, (_, i) => ({
        x: (hash01(i * 3.1 + 1) - 0.5) * 6.0,
        y: (hash01(i * 7.3 + 2) - 0.5) * 8.5,
        z: (hash01(i * 5.7 + 3) - 0.5) * 4.5 - 0.5,
        speed: 0.28 + hash01(i * 11.3 + 4) * 0.55,
        scale: 0.5 + hash01(i * 13.9 + 5) * 1.0,
      }));
      scene.add(particles);
      disposables.push(pGeo, pMat);

      rigRef.current = {
        renderer,
        scene,
        camera,
        emblemGroup,
        halo1,
        halo2,
        particles,
        seeds,
        dummy: new T.Object3D(),
        keyLight,
      };
      setWebglReady(true);
    } catch {
      setWebglReady(false);
    }

    return () => {
      rigRef.current = null;
      for (const d of disposables) if (d && typeof d.dispose === 'function') d.dispose();
      if (envRT && typeof envRT.dispose === 'function') envRT.dispose();
      if (renderer && typeof renderer.dispose === 'function') renderer.dispose();
    };
  }, [brand, monogram]);

  useLayoutEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    const { renderer, scene, camera, emblemGroup, halo1, halo2, particles, seeds, dummy, keyLight } = rig;

    if (sceneMode === 0) {
      const rev = easeOutCubic(clamp(localT / 0.9, 0, 1));
      emblemGroup.position.set(0, 0.15 - (1 - rev) * 0.8, 0);
      emblemGroup.rotation.set(0.18 * (1 - rev), -Math.PI * 0.75 + rev * Math.PI * 0.75 + t * 0.35, 0);
      const s = 0.8 + rev * 0.18;
      emblemGroup.scale.set(s, s, s);
      camera.position.set(0, 0, 11.4 - rev * 0.8);
    } else if (sceneMode === 1) {
      emblemGroup.position.set(0, 0.25, 0);
      emblemGroup.rotation.set(Math.sin(t * 1.4) * 0.16, t * 1.15, Math.cos(t * 0.9) * 0.06);
      emblemGroup.scale.set(0.96, 0.96, 0.96);
      camera.position.set(Math.sin(t * 0.7) * 0.8, 0.15, 10.6);
    } else {
      const lock = easeOutCubic(clamp(localT / 0.7, 0, 1));
      emblemGroup.position.set(0, 0.45, 0);
      emblemGroup.rotation.set(0.06 * Math.sin(t * 1.2), (1 - lock) * 0.8 + Math.sin(t * 0.8) * 0.12, 0);
      const s = 0.92 + lock * 0.08;
      emblemGroup.scale.set(s, s, s);
      camera.position.set(0, 0.2, 10.8);
    }
    camera.lookAt(0, emblemGroup.position.y * 0.6, 0);

    keyLight.position.set(Math.sin(t * 1.8) * 6.5, 6.4, 7.2);
    halo1.position.copy(emblemGroup.position);
    halo1.rotation.set(1.1 + t * 0.55, t * 0.7, 0.3);
    halo2.position.copy(emblemGroup.position);
    halo2.rotation.set(-0.9 - t * 0.42, -t * 0.58, -0.4);

    for (let i = 0; i < seeds.length; i++) {
      const sd = seeds[i];
      const y = ((sd.y + t * sd.speed + 4.25) % 8.5) - 4.25;
      dummy.position.set(sd.x + Math.sin(t + i) * 0.18, y, sd.z);
      dummy.rotation.set(t * 1.4 + i, t * 1.1, 0);
      const sc = sd.scale * (0.65 + 0.35 * Math.sin(t * 3 + i));
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      particles.setMatrixAt(i, dummy.matrix);
    }
    particles.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }, [t, localT, sceneMode]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: 'radial-gradient(circle at 50% 44%, #1E170C 0%, #09080A 56%, #030305 100%)',
        color: '#F8FAFC',
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      <canvas
        ref={canvasRef}
        width={1080}
        height={1920}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: webglReady ? 'block' : 'none' }}
      />
      <svg
        viewBox="0 0 1080 1920"
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
      >
        <defs>
          <linearGradient id="goldBrandGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="50%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>

        {!webglReady && (
          <g transform="translate(540, 860)">
            <circle r="210" fill="#12100E" stroke="url(#goldBrandGrad)" strokeWidth="8" />
            <text y="32" textAnchor="middle" fill="url(#goldBrandGrad)" fontFamily="Georgia, serif" fontSize="140" fontWeight="800">{monogram}</text>
          </g>
        )}

        <g opacity={enter} transform={\`translate(0, \${(1 - enter) * 26})\`}>
          <text x="540" y="210" textAnchor="middle" fill="url(#goldBrandGrad)" fontSize="28" fontWeight="700" letterSpacing="6">
            SIGNATURE BRAND IDENTITY
          </text>
          <line x1="420" y1="242" x2="660" y2="242" stroke="url(#goldBrandGrad)" strokeWidth="2.5" opacity="0.7" />
        </g>

        <g opacity={enter} transform={\`translate(0, \${(1 - enter) * 22})\`}>
          <foreignObject x="86" y="1380" width="908" height="170">
            <div style={{ textAlign: 'center', fontFamily: "'Playfair Display', Georgia, serif", fontSize: '74px', fontWeight: 700, color: '#FEFCE8', letterSpacing: '0.04em', lineHeight: 1.12 }}>
              {beat.headline || brand}
            </div>
          </foreignObject>
          <foreignObject x="120" y="1555" width="840" height="180">
            <div style={{ textAlign: 'center', fontSize: '34px', fontWeight: 500, color: '#CBD5E1', lineHeight: 1.4 }}>
              {beat.script || 'Timeless craftsmanship forged in light and gold.'}
            </div>
          </foreignObject>
        </g>
      </svg>
    </div>
  );
}
`;
}

