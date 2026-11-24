// ─────────────────────────────────────────────────────────────────────────────
// DEVICE MOCKUP 3D (Titanium Smartphone & App Launch) — Real Three.js + SVG Spark TSX.
// Powered by threejs-motion-craft + device-mockup-3d-motion.
// ─────────────────────────────────────────────────────────────────────────────

export function buildDeviceMockup3dFallbackCode({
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
  const resolvedTopic = String(topic || storyboard?.title || 'ZEROLENS APP').trim();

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

function createRoundedRect(T: any, w: number, h: number, r: number) {
  const s = new T.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function buildDeviceStudioEnv(renderer: any, T: any) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  if (!g) return null;

  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#1E293B');
  bg.addColorStop(0.5, '#090D16');
  bg.addColorStop(1, '#030509');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 256);

  const key = g.createRadialGradient(256, 42, 8, 256, 42, 175);
  key.addColorStop(0, '#FFFFFF');
  key.addColorStop(0.4, 'rgba(226, 232, 240, 0.85)');
  key.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = key;
  g.fillRect(0, 0, 512, 180);

  const blueRim = g.createRadialGradient(85, 130, 8, 85, 130, 125);
  blueRim.addColorStop(0, '#38BDF8');
  blueRim.addColorStop(1, 'rgba(56, 189, 248, 0)');
  g.fillStyle = blueRim;
  g.fillRect(0, 20, 220, 220);

  const violetRim = g.createRadialGradient(425, 130, 8, 425, 130, 125);
  violetRim.addColorStop(0, '#818CF8');
  violetRim.addColorStop(1, 'rgba(129, 140, 248, 0)');
  g.fillStyle = violetRim;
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

function drawPhoneScreen(ctx: CanvasRenderingContext2D, t: number, appTitle: string) {
  const W = 512;
  const H = 1024;
  ctx.fillStyle = '#090D18';
  ctx.fillRect(0, 0, W, H);

  // Subtle top aurora glow
  const grad = ctx.createRadialGradient(256, 140, 20, 256, 140, 360);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
  grad.addColorStop(0.55, 'rgba(129, 140, 248, 0.14)');
  grad.addColorStop(1, 'rgba(9, 13, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 520);

  // Dynamic Island pill
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.roundRect(176, 30, 160, 40, 20);
  ctx.fill();

  // App Header (clean app title without leading duration words)
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.fillText('LIVE DASHBOARD', 40, 132);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 44px Inter, system-ui, sans-serif';
  const cleanTitle = appTitle.replace(/^\\d+[-\\s]*(?:sec(?:ond)?s?)\\s*/i, '').replace(/^(?:3d|titanium|smartphone|app|launch|showcasing|a|live)\\s+/gi, '').trim() || 'ZEROLENS AI';
  ctx.fillText(cleanTitle.slice(0, 14).toUpperCase(), 40, 186);

  // Hero Metric Card
  ctx.fillStyle = 'rgba(30, 41, 59, 0.82)';
  ctx.beginPath();
  ctx.roundRect(36, 224, 440, 240, 32);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  const growth = (142 + t * 28).toFixed(0);
  ctx.fillStyle = '#38BDF8';
  ctx.font = '800 84px Inter, system-ui, sans-serif';
  ctx.fillText('+' + growth + '%', 64, 344);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 24px Inter, system-ui, sans-serif';
  ctx.fillText('ACTIVE USERS · REAL TIME', 64, 410);

  // Animated 6-bar live chart card
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.beginPath();
  ctx.roundRect(36, 496, 440, 290, 32);
  ctx.fill();
  const barHeights = [0.35, 0.52, 0.48, 0.72, 0.85, 0.96];
  const barProg = easeOutCubic(clamp(t / 2.2, 0, 1));
  for (let i = 0; i < barHeights.length; i++) {
    const bh = barHeights[i] * 185 * barProg;
    const bx = 68 + i * 64;
    const by = 740 - bh;
    ctx.fillStyle = i >= 4 ? '#38BDF8' : '#6366F1';
    ctx.beginPath();
    ctx.roundRect(bx, by, 40, Math.max(12, bh), 12);
    ctx.fill();
  }

  // Bottom App CTA Button
  const btnGrad = ctx.createLinearGradient(36, 840, 476, 924);
  btnGrad.addColorStop(0, '#38BDF8');
  btnGrad.addColorStop(1, '#818CF8');
  ctx.fillStyle = btnGrad;
  ctx.beginPath();
  ctx.roundRect(36, 834, 440, 92, 28);
  ctx.fill();
  ctx.fillStyle = '#050814';
  ctx.font = '800 30px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LAUNCH WORKSPACE →', 256, 890);
  ctx.textAlign = 'left';

  // Sweeping diagonal glass sheen
  const sx = -260 + ((t * 240) % 1080);
  const sheen = ctx.createLinearGradient(sx, 0, sx + 180, 320);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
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
    headline: 'YOUR APP IN 3D',
    script: 'Showcase mobile products on beveled titanium hardware.',
  };
  const localT = Math.max(0, t - (beat.start || 0));
  const enter = easeOutCubic(clamp(localT / 0.42, 0, 1));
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
      const camera = new T.PerspectiveCamera(34, 1080 / 1920, 0.1, 100);
      camera.position.set(0, 0, 11.8);

      envRT = buildDeviceStudioEnv(renderer, T);
      if (envRT) scene.environment = envRT.texture;

      scene.add(new T.AmbientLight(0xffffff, 0.7));
      const key = new T.DirectionalLight(0xffffff, 3.2);
      key.position.set(5, 7, 7);
      scene.add(key);

      const cyanRim = new T.PointLight(0x38bdf8, 10.0, 26);
      cyanRim.position.set(-4.5, 2.5, 4);
      scene.add(cyanRim);

      const phoneGroup = new T.Group();
      scene.add(phoneGroup);

      // 1. Beveled Brushed-Titanium Smartphone Chassis
      const bodyGeo = new T.ExtrudeGeometry(createRoundedRect(T, 2.05, 4.18, 0.34), {
        depth: 0.22,
        bevelEnabled: true,
        bevelSegments: 6,
        steps: 1,
        bevelSize: 0.05,
        bevelThickness: 0.05,
      });
      bodyGeo.center();
      const titaniumMat = new T.MeshPhysicalMaterial({
        color: 0x64748b,
        metalness: 0.94,
        roughness: 0.2,
        clearcoat: 0.7,
        clearcoatRoughness: 0.14,
      });
      const phoneBody = new T.Mesh(bodyGeo, titaniumMat);
      phoneGroup.add(phoneBody);
      disposables.push(bodyGeo, titaniumMat);

      // Side Titanium Power Button
      const btnGeo = new T.BoxGeometry(0.06, 0.45, 0.08);
      const powerBtn = new T.Mesh(btnGeo, titaniumMat);
      powerBtn.position.set(1.08, 0.65, 0);
      phoneGroup.add(powerBtn);
      disposables.push(btnGeo);

      // 2. Live Animated App Screen CanvasTexture
      const screenCanvas = document.createElement('canvas');
      screenCanvas.width = 512;
      screenCanvas.height = 1024;
      const screenCtx = screenCanvas.getContext('2d');
      const screenTex = new T.CanvasTexture(screenCanvas);
      if (T.SRGBColorSpace) screenTex.colorSpace = T.SRGBColorSpace;
      screenTex.anisotropy = 4;

      const screenGeo = new T.PlaneGeometry(1.86, 3.94);
      const screenMat = new T.MeshStandardMaterial({
        map: screenTex,
        roughness: 0.14,
        metalness: 0.08,
        emissive: 0x111827,
        emissiveIntensity: 0.22,
      });
      const screenMesh = new T.Mesh(screenGeo, screenMat);
      screenMesh.position.z = 0.165;
      phoneGroup.add(screenMesh);
      disposables.push(screenGeo, screenMat, screenTex);

      // Glowing Orbital Ring Behind Phone
      const ringGeo = new T.TorusGeometry(2.55, 0.022, 16, 120);
      const ringMat = new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 });
      const ring = new T.Mesh(ringGeo, ringMat);
      scene.add(ring);
      disposables.push(ringGeo, ringMat);

      rigRef.current = {
        renderer,
        scene,
        camera,
        phoneGroup,
        ring,
        screenCtx,
        screenTex,
        key,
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
    const { renderer, scene, camera, phoneGroup, ring, screenCtx, screenTex, key } = rig;

    if (screenCtx) {
      drawPhoneScreen(screenCtx, t, TOPIC_TEXT);
      screenTex.needsUpdate = true;
    }

    if (sceneMode === 0) {
      const rev = easeOutCubic(clamp(localT / 0.85, 0, 1));
      phoneGroup.position.set(0, -0.05 - (1 - rev) * 0.7, 0);
      phoneGroup.rotation.set(0.14 * (1 - rev), -0.82 + rev * 0.62 + Math.sin(t) * 0.08, -0.08 * (1 - rev));
      phoneGroup.scale.setScalar(0.84 + rev * 0.12);
      camera.position.set(0, 0, 12.2 - rev * 0.8);
    } else if (sceneMode === 1) {
      phoneGroup.position.set(0, -0.02, 0);
      phoneGroup.rotation.set(Math.sin(t * 1.3) * 0.1, Math.sin(t * 1.1) * 0.34, Math.cos(t * 0.9) * 0.04);
      phoneGroup.scale.setScalar(0.98);
      camera.position.set(0, 0, 11.2);
    } else {
      const lock = easeOutCubic(clamp(localT / 0.7, 0, 1));
      phoneGroup.position.set(0, 0.12, 0);
      phoneGroup.rotation.set(0.04, (1 - lock) * 0.45 + Math.sin(t * 0.9) * 0.08, 0);
      phoneGroup.scale.setScalar(0.94);
      camera.position.set(0, 0, 11.4);
    }
    camera.lookAt(0, 0, 0);

    key.position.set(Math.sin(t * 1.6) * 6, 6.5, 7);
    ring.position.set(0, phoneGroup.position.y, -0.8);
    ring.rotation.set(1.18 + t * 0.35, t * 0.55, 0.25);

    renderer.render(scene, camera);
  }, [t, localT, sceneMode]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: 'radial-gradient(circle at 50% 44%, #101A34 0%, #060913 58%, #020307 100%)',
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
        <g opacity={enter} transform={\`translate(0, \${(1 - enter) * 24})\`}>
          <text x="540" y="188" textAnchor="middle" fill="#38BDF8" fontSize="26" fontWeight="700" letterSpacing="4">
            3D APP LAUNCH SHOWCASE
          </text>
          <foreignObject x="80" y="216" width="920" height="150">
            <div style={{ textAlign: 'center', fontSize: '66px', fontWeight: 800, color: '#F8FAFC', letterSpacing: '-0.03em', lineHeight: 1.1 }}>
              {beat.headline || 'SHIP YOUR APP IN 3D'}
            </div>
          </foreignObject>
        </g>

        <g opacity={enter} transform={\`translate(0, \${(1 - enter) * 22})\`}>
          <foreignObject x="108" y="1540" width="864" height="200">
            <div style={{ textAlign: 'center', fontSize: '35px', fontWeight: 500, color: '#CBD5E1', lineHeight: 1.38 }}>
              {beat.script || 'Beveled titanium hardware framing live interactive screens.'}
            </div>
          </foreignObject>
        </g>
      </svg>
    </div>
  );
}
`;
}

