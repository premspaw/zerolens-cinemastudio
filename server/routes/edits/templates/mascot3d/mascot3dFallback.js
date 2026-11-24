// ─────────────────────────────────────────────────────────────────────────────
// MASCOT 3D (Articulated Vinyl/Clay 3D Character) — Real Three.js + SVG Spark TSX.
// Powered by threejs-motion-craft + mascot-3d-character-motion.
// ─────────────────────────────────────────────────────────────────────────────

export function buildMascot3dFallbackCode({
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
  const resolvedTopic = String(topic || storyboard?.title || 'MEET YOUR AI BUDDY').trim();

  return `import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const BEATS = ${safeBeatsJson};
const TOTAL_DURATION = ${Number(duration) || 6};
const TOPIC_TEXT = ${JSON.stringify(resolvedTopic)};

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function easeOutBack(x: number) {
  const p = clamp(x, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

function easeOutCubic(x: number) {
  const p = clamp(x, 0, 1);
  return 1 - Math.pow(1 - p, 3);
}

function buildToyStudioEnv(renderer: any, T: any) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  if (!g) return null;

  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#312E81');
  bg.addColorStop(0.55, '#1E1B4B');
  bg.addColorStop(1, '#0F172A');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 256);

  const softbox = g.createRadialGradient(256, 40, 12, 256, 40, 190);
  softbox.addColorStop(0, '#FFFFFF');
  softbox.addColorStop(0.5, 'rgba(224, 231, 255, 0.72)');
  softbox.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = softbox;
  g.fillRect(0, 0, 512, 180);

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
    headline: 'SAY HELLO IN 3D!',
    script: 'Expressive 3D toy characters that react to every beat.',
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
        renderer.toneMappingExposure = 1.22;
      }

      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(35, 1080 / 1920, 0.1, 100);
      camera.position.set(0, 0.8, 11.4);

      envRT = buildToyStudioEnv(renderer, T);
      if (envRT) scene.environment = envRT.texture;

      scene.add(new T.AmbientLight(0xffffff, 0.85));
      const key = new T.DirectionalLight(0xffffff, 2.8);
      key.position.set(4, 7, 7);
      scene.add(key);

      const cyanRim = new T.PointLight(0x38bdf8, 8.5, 24);
      cyanRim.position.set(-4.5, 3, 3);
      scene.add(cyanRim);

      const coralRim = new T.PointLight(0xf472b6, 7.5, 24);
      coralRim.position.set(4.5, 1, 3);
      scene.add(coralRim);

      // Studio Stage Podium
      const podiumGeo = new T.CylinderGeometry(2.1, 2.3, 0.34, 64);
      const podiumMat = new T.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.35, clearcoat: 0.6 });
      const podium = new T.Mesh(podiumGeo, podiumMat);
      podium.position.y = -2.18;
      scene.add(podium);
      disposables.push(podiumGeo, podiumMat);

      // Articulated 3D Vinyl/Clay Mascot Rig
      const mascot = new T.Group();
      scene.add(mascot);

      const vinylBodyMat = new T.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.42, metalness: 0.06, clearcoat: 0.45, clearcoatRoughness: 0.22 });
      const creamBellyMat = new T.MeshPhysicalMaterial({ color: 0xfef3c7, roughness: 0.48, clearcoat: 0.25 });
      const coralMat = new T.MeshPhysicalMaterial({ color: 0xf43f5e, roughness: 0.38, clearcoat: 0.5 });
      const visorMat = new T.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.6, clearcoat: 0.95 });
      const eyeMat = new T.MeshBasicMaterial({ color: 0x38bdf8 });
      const cheekMat = new T.MeshBasicMaterial({ color: 0xfb7185 });
      const goldMat = new T.MeshPhysicalMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
      disposables.push(vinylBodyMat, creamBellyMat, coralMat, visorMat, eyeMat, cheekMat, goldMat);

      // Torso
      const torsoGeo = new T.SphereGeometry(0.92, 36, 36);
      const torso = new T.Mesh(torsoGeo, vinylBodyMat);
      torso.scale.set(1.0, 1.12, 0.88);
      torso.position.y = -0.68;
      mascot.add(torso);

      const bellyGeo = new T.SphereGeometry(0.68, 28, 28);
      const belly = new T.Mesh(bellyGeo, creamBellyMat);
      belly.position.set(0, -0.72, 0.42);
      belly.scale.set(0.95, 1.0, 0.65);
      mascot.add(belly);

      // Head Group (independent nod/tilt)
      const headGroup = new T.Group();
      headGroup.position.set(0, 0.92, 0);
      mascot.add(headGroup);

      const headGeo = new T.SphereGeometry(1.16, 40, 40);
      const headMesh = new T.Mesh(headGeo, vinylBodyMat);
      headMesh.scale.set(1.08, 0.96, 1.0);
      headGroup.add(headMesh);

      // Rounded Glossy Visor Faceplate facing +Z
      const visorGeo = new T.SphereGeometry(1.06, 36, 36, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.30, Math.PI * 0.40);
      const visor = new T.Mesh(visorGeo, visorMat);
      visor.position.set(0, 0.02, 0.16);
      headGroup.add(visor);

      // Glowing Expressive Eyes (scale Y for deterministic blink)
      const eyeGeo = new T.SphereGeometry(0.16, 20, 20);
      const leftEye = new T.Mesh(eyeGeo, eyeMat);
      leftEye.position.set(-0.36, 0.06, 1.24);
      leftEye.scale.set(0.85, 1.15, 0.38);
      const rightEye = new T.Mesh(eyeGeo, eyeMat);
      rightEye.position.set(0.36, 0.06, 1.24);
      rightEye.scale.set(0.85, 1.15, 0.38);
      headGroup.add(leftEye, rightEye);

      // Rosy Cheeks
      const cheekGeo = new T.SphereGeometry(0.11, 16, 16);
      const leftCheek = new T.Mesh(cheekGeo, cheekMat);
      leftCheek.position.set(-0.62, -0.14, 1.02);
      leftCheek.scale.set(1.2, 0.6, 0.3);
      const rightCheek = new T.Mesh(cheekGeo, cheekMat);
      rightCheek.position.set(0.62, -0.14, 1.02);
      rightCheek.scale.set(1.2, 0.6, 0.3);
      headGroup.add(leftCheek, rightCheek);

      // Headphones / Ears + Glowing Antenna Bobble
      const earGeo = new T.CylinderGeometry(0.32, 0.32, 0.22, 24);
      const leftEar = new T.Mesh(earGeo, coralMat);
      leftEar.rotation.z = Math.PI / 2;
      leftEar.position.set(-1.24, 0.04, 0);
      const rightEar = new T.Mesh(earGeo, coralMat);
      rightEar.rotation.z = Math.PI / 2;
      rightEar.position.set(1.24, 0.04, 0);
      const bandGeo = new T.TorusGeometry(1.24, 0.09, 14, 48, Math.PI);
      const band = new T.Mesh(bandGeo, coralMat);
      const antGeo = new T.CylinderGeometry(0.04, 0.04, 0.48, 12);
      const ant = new T.Mesh(antGeo, goldMat);
      ant.position.set(0, 1.32, 0);
      const bobGeo = new T.SphereGeometry(0.16, 20, 20);
      const bob = new T.Mesh(bobGeo, goldMat);
      bob.position.set(0, 1.62, 0);
      headGroup.add(leftEar, rightEar, band, ant, bob);

      // Articulated Arms & Feet
      const armGeo = new T.CapsuleGeometry(0.22, 0.62, 12, 20);
      const leftArm = new T.Group();
      leftArm.position.set(-1.02, -0.42, 0);
      const leftArmMesh = new T.Mesh(armGeo, coralMat);
      leftArmMesh.position.y = -0.25;
      leftArm.add(leftArmMesh);
      mascot.add(leftArm);

      const rightArm = new T.Group();
      rightArm.position.set(1.02, -0.42, 0);
      const rightArmMesh = new T.Mesh(armGeo, coralMat);
      rightArmMesh.position.y = -0.25;
      rightArm.add(rightArmMesh);
      mascot.add(rightArm);

      const footGeo = new T.SphereGeometry(0.32, 20, 20);
      const leftFoot = new T.Mesh(footGeo, coralMat);
      leftFoot.scale.set(0.95, 0.65, 1.35);
      leftFoot.position.set(-0.42, -1.78, 0.14);
      const rightFoot = new T.Mesh(footGeo, coralMat);
      rightFoot.scale.set(0.95, 0.65, 1.35);
      rightFoot.position.set(0.42, -1.78, 0.14);
      mascot.add(leftFoot, rightFoot);

      // Orbiting 3D Props (Gold Coin + Star Crystal + Ring)
      const propGroup = new T.Group();
      scene.add(propGroup);
      const coinGeo = new T.CylinderGeometry(0.38, 0.38, 0.1, 32);
      const coin = new T.Mesh(coinGeo, goldMat);
      coin.rotation.x = Math.PI / 2;
      coin.position.set(2.1, 0.9, 0.3);
      const gemGeo = new T.OctahedronGeometry(0.36, 0);
      const gemMat = new T.MeshPhysicalMaterial({ color: 0xa855f7, metalness: 0.3, roughness: 0.12, clearcoat: 1.0 });
      const gem = new T.Mesh(gemGeo, gemMat);
      gem.position.set(-2.1, 0.6, 0.4);
      propGroup.add(coin, gem);

      disposables.push(torsoGeo, bellyGeo, headGeo, visorGeo, eyeGeo, cheekGeo, earGeo, bandGeo, antGeo, bobGeo, armGeo, footGeo, coinGeo, gemGeo, gemMat);

      rigRef.current = {
        renderer,
        scene,
        camera,
        mascot,
        headGroup,
        leftArm,
        rightArm,
        leftEye,
        rightEye,
        propGroup,
        coin,
        gem,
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
    const { renderer, scene, camera, mascot, headGroup, leftArm, rightArm, leftEye, rightEye, propGroup, coin, gem } = rig;

    // Deterministic bounce & squash-and-stretch
    const hop = Math.abs(Math.sin(t * 4.2));
    const popIn = easeOutBack(clamp(t / 0.55, 0, 1));
    const squashY = 1 + hop * 0.08;
    const squashXZ = 1 - hop * 0.04;

    mascot.position.set(0, -0.08 + hop * 0.32, 0);
    mascot.scale.set(0.84 * popIn * squashXZ, 0.84 * popIn * squashY, 0.84 * popIn * squashXZ);

    if (sceneMode === 0) {
      mascot.rotation.y = Math.sin(t * 1.6) * 0.25;
      rightArm.rotation.z = 2.45 + Math.sin(t * 10) * 0.38; // Friendly wave!
      leftArm.rotation.z = -0.35 + Math.sin(t * 4) * 0.12;
      camera.position.set(0, 0.45, 11.4);
    } else if (sceneMode === 1) {
      mascot.rotation.y = Math.sin(t * 1.3) * 0.55;
      rightArm.rotation.z = 0.85 + Math.sin(t * 5) * 0.25;
      leftArm.rotation.z = -0.85 - Math.sin(t * 5) * 0.25;
      camera.position.set(Math.sin(t * 1.1) * 1.4, 0.7, 10.8);
    } else {
      // Celebration jump
      mascot.rotation.y = Math.sin(t * 2.2) * 0.22;
      rightArm.rotation.z = 2.55 + Math.sin(t * 8) * 0.22;
      leftArm.rotation.z = -2.55 - Math.sin(t * 8) * 0.22;
      camera.position.set(0, 0.55, 11.0);
    }
    camera.lookAt(0, -0.1, 0);

    headGroup.rotation.z = Math.sin(t * 2.8) * 0.08;
    headGroup.rotation.x = Math.sin(t * 2.1) * 0.06;

    // Periodic deterministic eye blink every 2.4s
    const blinkCycle = t % 2.4;
    const blinkScale = blinkCycle > 2.24 && blinkCycle < 2.36 ? 0.12 : 1.15;
    leftEye.scale.y = blinkScale;
    rightEye.scale.y = blinkScale;

    // Flanking 3D props (bob gently on left & right without blocking mascot face)
    propGroup.rotation.y = Math.sin(t * 0.7) * 0.18;
    coin.position.set(2.15, 0.95 + Math.sin(t * 3.1) * 0.28, -0.2);
    coin.rotation.set(Math.PI / 2, 0, t * 2.4);
    gem.position.set(-2.15, 0.75 + Math.cos(t * 2.8) * 0.28, -0.2);
    gem.rotation.set(t * 1.6, t * 2.1, 0);

    renderer.render(scene, camera);
  }, [t, sceneMode]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: 'radial-gradient(circle at 50% 42%, #1E1B4B 0%, #0F172A 62%, #050814 100%)',
        color: '#FFFFFF',
        fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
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
          <rect x="330" y="156" width="420" height="58" rx="29" fill="rgba(56, 189, 248, 0.18)" stroke="#38BDF8" strokeWidth="2" />
          <text x="540" y="195" textAnchor="middle" fill="#7DD3FC" fontSize="24" fontWeight="800" letterSpacing="3">
            3D CHARACTER MASCOT
          </text>
          <foreignObject x="80" y="236" width="920" height="170">
            <div style={{ textAlign: 'center', fontSize: '68px', fontWeight: 900, color: '#FFFFFF', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
              {beat.headline || TOPIC_TEXT.slice(0, 26).toUpperCase()}
            </div>
          </foreignObject>
        </g>

        <g opacity={enter} transform={\`translate(0, \${(1 - enter) * 26})\`}>
          <rect x="96" y="1480" width="888" height="210" rx="34" fill="rgba(15, 23, 42, 0.82)" stroke="rgba(56, 189, 248, 0.35)" strokeWidth="2" />
          <foreignObject x="132" y="1518" width="816" height="150">
            <div style={{ textAlign: 'center', fontSize: '36px', fontWeight: 600, color: '#E2E8F0', lineHeight: 1.38 }}>
              {beat.script || 'Bouncing, waving 3D mascots that bring your story to life.'}
            </div>
          </foreignObject>
        </g>
      </svg>
    </div>
  );
}
`;
}

