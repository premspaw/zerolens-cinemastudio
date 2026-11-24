// ─────────────────────────────────────────────────────────────────────────────
// GOURMET DISH 3D (Restaurant & Culinary Turntable Showcase) — Real Three.js + SVG Spark TSX.
// Powered by threejs-motion-craft + gourmet-dish-3d-motion.
// ─────────────────────────────────────────────────────────────────────────────

export function buildGourmetDishFallbackCode({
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
  const resolvedTopic = String(topic || storyboard?.title || 'SIGNATURE ROYAL BIRYANI').trim();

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

function extractPrice(raw: string) {
  const m = String(raw || '').match(/(?:[₹$€£]\\s?\\d+(?:[.,]\\d+)?)/);
  return m ? m[0].replace(/\\s+/g, '') : '₹349';
}

function buildBistroStudioEnv(renderer: any, T: any) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  if (!g) return null;

  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#3B1F0F');
  bg.addColorStop(0.55, '#140B07');
  bg.addColorStop(1, '#070403');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 256);

  const warmKey = g.createRadialGradient(256, 38, 10, 256, 38, 180);
  warmKey.addColorStop(0, '#FFF7ED');
  warmKey.addColorStop(0.45, 'rgba(251, 191, 36, 0.72)');
  warmKey.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = warmKey;
  g.fillRect(0, 0, 512, 180);

  const spiceRim = g.createRadialGradient(90, 130, 8, 90, 130, 120);
  spiceRim.addColorStop(0, '#EA580C');
  spiceRim.addColorStop(1, 'rgba(234, 88, 12, 0)');
  g.fillStyle = spiceRim;
  g.fillRect(0, 20, 220, 220);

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

function createPlatedDishTexture(T: any) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d');
  if (!g) return null;

  // Rich glazed culinary base (saffron/terracotta gourmet dish)
  const rad = g.createRadialGradient(512, 512, 40, 512, 512, 490);
  rad.addColorStop(0, '#F59E0B');
  rad.addColorStop(0.42, '#D97706');
  rad.addColorStop(0.75, '#9A3412');
  rad.addColorStop(1, '#431407');
  g.fillStyle = rad;
  g.fillRect(0, 0, 1024, 1024);

  // Deterministic saffron rice / artisan grain texture
  for (let i = 0; i < 420; i++) {
    const angle = hash01(i * 4.1 + 1) * Math.PI * 2;
    const dist = Math.sqrt(hash01(i * 8.3 + 2)) * 410;
    const x = 512 + Math.cos(angle) * dist;
    const y = 512 + Math.sin(angle) * dist;
    const rot = hash01(i * 6.7 + 3) * Math.PI;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    const palette = ['#FEF3C7', '#FDE68A', '#F59E0B', '#EA580C', '#FFFBEB'];
    g.fillStyle = palette[i % palette.length];
    g.beginPath();
    g.ellipse(0, 0, 18, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Caramelized golden-brown roast medallions & emerald herb drizzle
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    const r = 135 + (k % 2) * 95;
    const cx = 512 + Math.cos(a) * r;
    const cy = 512 + Math.sin(a) * r;
    const mg = g.createRadialGradient(cx - 12, cy - 12, 6, cx, cy, 56);
    mg.addColorStop(0, '#FBBF24');
    mg.addColorStop(0.5, '#B45309');
    mg.addColorStop(1, '#451A03');
    g.fillStyle = mg;
    g.beginPath();
    g.arc(cx, cy, 52, 0, Math.PI * 2);
    g.fill();
  }

  // Fresh green mint / cilantro garnish accents
  for (let m = 0; m < 18; m++) {
    const a = hash01(m * 13.7 + 9) * Math.PI * 2;
    const r = 40 + hash01(m * 17.3 + 5) * 320;
    g.save();
    g.translate(512 + Math.cos(a) * r, 512 + Math.sin(a) * r);
    g.rotate(a);
    g.fillStyle = m % 2 === 0 ? '#16A34A' : '#22C55E';
    g.beginPath();
    g.ellipse(0, 0, 28, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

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
  const priceTag = extractPrice(TOPIC_TEXT);

  const count = BEATS.length || 1;
  const activeIdx = Math.max(
    0,
    BEATS.findIndex((b: any, i: number) => t >= (b.start || 0) && (t < (b.end || TOTAL_DURATION) || i === count - 1))
  );
  const beat = BEATS[activeIdx] || BEATS[0] || {
    id: 1,
    start: 0,
    end: TOTAL_DURATION,
    headline: 'CHEF SIGNATURE SPECIAL',
    script: 'Slow-cooked saffron spices served piping hot.',
  };
  const localT = Math.max(0, t - (beat.start || 0));
  const enter = easeOutCubic(clamp(localT / 0.45, 0, 1));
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
        renderer.toneMappingExposure = 1.24;
      }

      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(35, 1080 / 1920, 0.1, 100);
      camera.position.set(0, 3.8, 10.6);

      envRT = buildBistroStudioEnv(renderer, T);
      if (envRT) scene.environment = envRT.texture;

      scene.add(new T.AmbientLight(0xffedd5, 0.8));
      const keyLight = new T.DirectionalLight(0xfff7ed, 3.5);
      keyLight.position.set(4, 9, 6);
      scene.add(keyLight);

      const amberRim = new T.PointLight(0xf97316, 10.5, 24);
      amberRim.position.set(-4.5, 3.5, -2.5);
      scene.add(amberRim);

      const dishGroup = new T.Group();
      scene.add(dishGroup);

      // 1. Dark Walnut Rotating Turntable Board
      const boardGeo = new T.CylinderGeometry(2.55, 2.65, 0.24, 64);
      const boardMat = new T.MeshStandardMaterial({ color: 0x3b2314, metalness: 0.12, roughness: 0.55 });
      const board = new T.Mesh(boardGeo, boardMat);
      board.position.y = -0.35;
      dishGroup.add(board);
      disposables.push(boardGeo, boardMat);

      // 2. Sculpted Matte Charcoal Ceramic Bowl (LatheGeometry)
      const bowlPoints = [
        new T.Vector2(0.0, -0.22),
        new T.Vector2(1.45, -0.22),
        new T.Vector2(1.98, 0.08),
        new T.Vector2(2.22, 0.52),
        new T.Vector2(2.08, 0.56),
        new T.Vector2(1.85, 0.16),
        new T.Vector2(0.0, 0.12),
      ];
      const bowlGeo = new T.LatheGeometry(bowlPoints, 64);
      const bowlMat = new T.MeshPhysicalMaterial({
        color: 0x1c1917,
        metalness: 0.15,
        roughness: 0.26,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
      });
      const bowl = new T.Mesh(bowlGeo, bowlMat);
      dishGroup.add(bowl);

      // Gold Rim Accent on Bowl
      const rimGeo = new T.TorusGeometry(2.15, 0.035, 16, 80);
      const rimMat = new T.MeshPhysicalMaterial({ color: 0xd4af37, metalness: 0.95, roughness: 0.18 });
      const bowlRim = new T.Mesh(rimGeo, rimMat);
      bowlRim.rotation.x = Math.PI / 2;
      bowlRim.position.y = 0.54;
      dishGroup.add(bowlRim);
      disposables.push(bowlGeo, bowlMat, rimGeo, rimMat);

      // 3. Domed Plated Gourmet Dish Surface + Sculpted 3D Garnishes
      const dishTex = createPlatedDishTexture(T);
      if (dishTex) disposables.push(dishTex);
      const foodGeo = new T.SphereGeometry(1.92, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.38);
      const foodMat = new T.MeshStandardMaterial({ map: dishTex, roughness: 0.34, metalness: 0.08 });
      const foodDome = new T.Mesh(foodGeo, foodMat);
      foodDome.scale.set(1, 0.42, 1);
      foodDome.position.y = -0.18;
      dishGroup.add(foodDome);
      disposables.push(foodGeo, foodMat);

      // Sculpted 3D Toppings (Glazed Meatballs / Garnish Pearls & Mint Leaves)
      const garnishGeo = new T.SphereGeometry(0.24, 20, 20);
      const garnishMat = new T.MeshPhysicalMaterial({ color: 0xb45309, roughness: 0.22, clearcoat: 0.8 });
      const leafGeo = new T.SphereGeometry(0.18, 12, 12);
      const leafMat = new T.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45 });
      disposables.push(garnishGeo, garnishMat, leafGeo, leafMat);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = i % 2 === 0 ? 0.85 : 1.2;
        const gMesh = new T.Mesh(garnishGeo, garnishMat);
        gMesh.position.set(Math.cos(a) * r, 0.48 + (i % 2) * 0.08, Math.sin(a) * r);
        gMesh.scale.set(1.1, 0.72, 1.0);
        dishGroup.add(gMesh);

        const leaf = new T.Mesh(leafGeo, leafMat);
        leaf.position.set(Math.cos(a + 0.4) * (r * 0.75), 0.62, Math.sin(a + 0.4) * (r * 0.75));
        leaf.scale.set(1.3, 0.22, 0.65);
        leaf.rotation.set(0.25, a, 0.2);
        dishGroup.add(leaf);
      }

      // 4. Volumetric Rising Steam Wisps + Warm Spice Embers (InstancedMesh)
      const steamCount = 26;
      const steamGeo = new T.SphereGeometry(0.26, 12, 12);
      const steamMat = new T.MeshBasicMaterial({ color: 0xfff7ed, transparent: true, opacity: 0.15 });
      const steamMesh = new T.InstancedMesh(steamGeo, steamMat, steamCount);
      const steamSeeds = Array.from({ length: steamCount }, (_, i) => ({
        angle: hash01(i * 4.7 + 1) * Math.PI * 2,
        r: 0.2 + hash01(i * 9.1 + 2) * 1.1,
        phase: hash01(i * 6.3 + 3),
        speed: 0.22 + hash01(i * 11.7 + 4) * 0.22,
      }));
      scene.add(steamMesh);
      disposables.push(steamGeo, steamMat);

      const emberCount = 44;
      const emberGeo = new T.OctahedronGeometry(0.045, 0);
      const emberMat = new T.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.82 });
      const embers = new T.InstancedMesh(emberGeo, emberMat, emberCount);
      const emberSeeds = Array.from({ length: emberCount }, (_, i) => ({
        angle: hash01(i * 5.1 + 2) * Math.PI * 2,
        r: 1.8 + hash01(i * 8.9 + 5) * 1.8,
        yOff: hash01(i * 3.7 + 7) * 4.0,
        speed: 0.35 + hash01(i * 12.1 + 9) * 0.5,
      }));
      scene.add(embers);
      disposables.push(emberGeo, emberMat);

      rigRef.current = {
        renderer,
        scene,
        camera,
        dishGroup,
        steamMesh,
        steamSeeds,
        embers,
        emberSeeds,
        dummy: new T.Object3D(),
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
  }, []);

  useLayoutEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    const { renderer, scene, camera, dishGroup, steamMesh, steamSeeds, embers, emberSeeds, dummy } = rig;

    dishGroup.rotation.y = t * 0.72;
    if (sceneMode === 0) {
      const rev = easeOutCubic(clamp(localT / 0.8, 0, 1));
      dishGroup.position.set(0, -0.35 + (1 - rev) * -0.9, 0);
      dishGroup.scale.setScalar(0.76 + rev * 0.12);
      camera.position.set(0, 4.4 - rev * 0.4, 11.4 - rev * 0.8);
      camera.lookAt(0, -0.1, 0);
    } else if (sceneMode === 1) {
      dishGroup.position.set(0, -0.15, 0);
      dishGroup.scale.setScalar(0.9);
      camera.position.set(Math.sin(t * 0.8) * 1.2, 5.1, 9.8);
      camera.lookAt(0, 0.1, 0);
    } else {
      dishGroup.position.set(0, 0.38, 0);
      dishGroup.scale.setScalar(0.84);
      camera.position.set(0, 4.2, 10.8);
      camera.lookAt(0, 0.25, 0);
    }

    for (let i = 0; i < steamSeeds.length; i++) {
      const s = steamSeeds[i];
      const prog = (s.phase + t * s.speed) % 1;
      const y = dishGroup.position.y + 0.65 + prog * 2.5;
      const wobble = Math.sin(t * 2.4 + i) * 0.22;
      dummy.position.set(Math.cos(s.angle) * s.r + wobble, y, Math.sin(s.angle) * s.r);
      const sc = Math.sin(prog * Math.PI) * (0.8 + prog * 1.1);
      dummy.scale.set(sc, sc * 1.35, sc);
      dummy.updateMatrix();
      steamMesh.setMatrixAt(i, dummy.matrix);
    }
    steamMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < emberSeeds.length; i++) {
      const e = emberSeeds[i];
      const a = e.angle + t * 0.55;
      const y = ((e.yOff + t * e.speed) % 4.6) - 1.5;
      dummy.position.set(Math.cos(a) * e.r, y, Math.sin(a) * e.r * 0.7);
      dummy.rotation.set(t * 2 + i, t * 1.5, 0);
      const sc = 0.65 + 0.35 * Math.sin(t * 4 + i);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      embers.setMatrixAt(i, dummy.matrix);
    }
    embers.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);
  }, [t, localT, sceneMode]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: 'radial-gradient(circle at 50% 44%, #2E1509 0%, #120906 58%, #070403 100%)',
        color: '#FFFBEB',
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
        <g opacity={enter} transform={\`translate(0, \${(1 - enter) * 26})\`}>
          <rect x="330" y="152" width="420" height="58" rx="29" fill="rgba(245, 158, 11, 0.18)" stroke="#F59E0B" strokeWidth="2" />
          <text x="540" y="191" textAnchor="middle" fill="#FDE68A" fontSize="24" fontWeight="700" letterSpacing="4">
            FRESH FROM THE KITCHEN
          </text>
          <foreignObject x="86" y="232" width="908" height="170">
            <div style={{ textAlign: 'center', fontFamily: "'Playfair Display', Georgia, serif", fontSize: '68px', fontWeight: 700, color: '#FFFBEB', lineHeight: 1.12 }}>
              {beat.headline || 'ROYAL SAFFRON BOWL'}
            </div>
          </foreignObject>
        </g>

        {/* Bottom Culinary Menu Card & Price Stamp */}
        <g opacity={enter} transform={\`translate(0, \${(1 - enter) * 26})\`}>
          <rect x="96" y="1430" width="888" height="270" rx="34" fill="rgba(20, 12, 8, 0.82)" stroke="rgba(251, 191, 36, 0.35)" strokeWidth="2" />
          <rect x="136" y="1474" width="210" height="78" rx="20" fill="#F59E0B" />
          <text x="241" y="1528" textAnchor="middle" fill="#1C1917" fontSize="46" fontWeight="900">
            {priceTag}
          </text>
          <text x="380" y="1508" fill="#FDE68A" fontSize="24" fontWeight="700" letterSpacing="2">
            SERVED HOT · 360° CHEF SPECIAL
          </text>
          <text x="380" y="1548" fill="#FFFBEB" fontSize="34" fontWeight="700">
            {(beat.headline || 'ROYAL SAFFRON BIRYANI').slice(0, 24).toUpperCase()}
          </text>
          <foreignObject x="136" y="1576" width="808" height="106">
            <div style={{ fontSize: '30px', fontWeight: 500, color: '#E7E5E4', lineHeight: 1.35 }}>
              {beat.script || 'Aromatic slow-cooked spices plated fresh to order.'}
            </div>
          </foreignObject>
        </g>
      </svg>
    </div>
  );
}
`;
}

