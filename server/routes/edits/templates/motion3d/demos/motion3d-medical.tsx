import React from 'react';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

interface DropletSeed {
  angle: number;
  radius: number;
  yBase: number;
  ySpeed: number;
  size: number;
  orbitSpeed: number;
  phase: number;
  isHeroSphere: boolean;
}

const DROPLET_SEEDS: DropletSeed[] = Array.from({ length: 140 }, (_, i) => {
  const isHeroSphere = i < 18;
  return {
    angle: hash01(i * 3 + 1) * Math.PI * 2,
    radius: isHeroSphere
      ? 1.15 + hash01(i * 3 + 2) * 1.45
      : 0.9 + hash01(i * 3 + 2) * 2.6,
    yBase: -1.8 + hash01(i * 3 + 3) * 4.2,
    ySpeed: isHeroSphere
      ? 0.16 + hash01(i * 5 + 1) * 0.18
      : 0.22 + hash01(i * 5 + 1) * 0.35,
    size: isHeroSphere
      ? 0.045 + hash01(i * 7 + 2) * 0.065
      : 0.012 + hash01(i * 7 + 2) * 0.022,
    orbitSpeed: (hash01(i * 11 + 3) - 0.5) * 0.32,
    phase: hash01(i * 13 + 7) * Math.PI * 2,
    isHeroSphere,
  };
});

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, 6);

  const mountRef = React.useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = React.useState<boolean>(false);

  const threeRef = React.useRef<{
    renderer: any;
    scene: any;
    camera: any;
    bottleGroup: any;
    pipetteGroup: any;
    heroDroplet: any;
    dropletMeshes: any[];
    causticLight: any;
    rimLight: any;
    causticPlane: any;
    disposables: { dispose: () => void }[];
  } | null>(null);

  // Initialize Three.js scene once
  React.useLayoutEffect(() => {
    const container = mountRef.current;
    const THREE = (typeof window !== 'undefined' ? (window as any).THREE : null);
    if (!container || !THREE) {
      setWebglReady(false);
      return;
    }

    let renderer: any;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(obj: T): T => {
      disposables.push(obj);
      return obj;
    };

    const width = Math.max(container.clientWidth || 390, 1);
    const height = Math.max(container.clientHeight || 693, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    if (THREE.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
    }

    const domEl = renderer.domElement;
    domEl.style.width = '100%';
    domEl.style.height = '100%';
    domEl.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(domEl);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
    camera.position.set(0, 0.45, 7.6);

    // Studio Lighting Rig
    const ambient = new THREE.AmbientLight(0xffe8cc, 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff3e0, 2.2);
    keyLight.position.set(3.2, 4.5, 4.0);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd4af37, 1.1);
    fillLight.position.set(-3.8, 1.5, 2.5);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xffb800, 2.6, 12);
    rimLight.position.set(-1.6, 2.2, -2.5);
    scene.add(rimLight);

    const causticLight = new THREE.SpotLight(0xffd782, 3.8, 14, Math.PI / 5, 0.65, 1.2);
    causticLight.position.set(-2.5, 3.8, 2.8);
    scene.add(causticLight);
    scene.add(causticLight.target);

    // Warm Alabaster-Bronze Cylindrical Pedestal
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -1.65, 0);
    scene.add(pedestalGroup);

    const plinthGeo = track(new THREE.CylinderGeometry(1.55, 1.72, 0.85, 64));
    const plinthMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xdccbb8,
        roughness: 0.38,
        metalness: 0.14,
      })
    );
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    pedestalGroup.add(plinthMesh);

    const bronzeRingGeo = track(new THREE.TorusGeometry(1.56, 0.022, 16, 72));
    const bronzeRingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        roughness: 0.22,
        metalness: 0.92,
      })
    );
    const bronzeRing = new THREE.Mesh(bronzeRingGeo, bronzeRingMat);
    bronzeRing.rotation.x = Math.PI / 2;
    bronzeRing.position.y = 0.425;
    pedestalGroup.add(bronzeRing);

    const baseDiscGeo = track(new THREE.CylinderGeometry(2.8, 3.0, 0.12, 64));
    const baseDiscMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x2c2119,
        roughness: 0.52,
        metalness: 0.32,
      })
    );
    const baseDisc = new THREE.Mesh(baseDiscGeo, baseDiscMat);
    baseDisc.position.y = -0.46;
    pedestalGroup.add(baseDisc);

    // Caustic light ribbon plane on pedestal top
    const causticGeo = track(new THREE.PlaneGeometry(3.4, 3.4));
    const causticMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffd175,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const causticPlane = new THREE.Mesh(causticGeo, causticMat);
    causticPlane.rotation.x = -Math.PI / 2;
    causticPlane.position.y = -1.21;
    scene.add(causticPlane);

    // Hero Bottle Group
    const bottleGroup = new THREE.Group();
    bottleGroup.position.set(0, -0.22, 0);
    scene.add(bottleGroup);

    // 12-Facet Amber Glass Body
    const bodyGeo = track(new THREE.CylinderGeometry(0.68, 0.72, 1.75, 12, 1));
    const amberGlassMat = track(
      new THREE.MeshPhysicalMaterial
        ? new THREE.MeshPhysicalMaterial({
            color: 0xc86d18,
            emissive: 0x4a1d00,
            emissiveIntensity: 0.35,
            roughness: 0.08,
            metalness: 0.06,
            transmission: 0.58,
            thickness: 1.2,
            ior: 1.54,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
            transparent: true,
            opacity: 0.92,
          })
        : new THREE.MeshStandardMaterial({
            color: 0xc86d18,
            emissive: 0x5c2400,
            emissiveIntensity: 0.38,
            roughness: 0.12,
            metalness: 0.18,
            transparent: true,
            opacity: 0.88,
          })
    );
    const bottleBody = new THREE.Mesh(bodyGeo, amberGlassMat);
    bottleBody.position.y = 0;
    bottleGroup.add(bottleBody);

    // Internal Luminous Peptide Core
    const coreGeo = track(new THREE.CylinderGeometry(0.5, 0.54, 1.42, 24));
    const coreMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffb800,
        emissive: 0xff9d00,
        emissiveIntensity: 0.68,
        roughness: 0.18,
        metalness: 0.05,
        transparent: true,
        opacity: 0.65,
      })
    );
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = -0.06;
    bottleGroup.add(coreMesh);

    // Bottle Shoulder (12-facet taper)
    const shoulderGeo = track(new THREE.CylinderGeometry(0.32, 0.68, 0.32, 12));
    const shoulderMesh = new THREE.Mesh(shoulderGeo, amberGlassMat);
    shoulderMesh.position.y = 1.035;
    bottleGroup.add(shoulderMesh);

    // Brushed Champagne-Gold Metallic Collar
    const collarGeo = track(new THREE.CylinderGeometry(0.34, 0.34, 0.34, 48));
    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe8c88b,
        roughness: 0.22,
        metalness: 0.94,
      })
    );
    const collarMesh = new THREE.Mesh(collarGeo, goldMat);
    collarMesh.position.y = 1.32;
    bottleGroup.add(collarMesh);

    // Gold Accent Ring on Collar
    const collarRingGeo = track(new THREE.TorusGeometry(0.345, 0.014, 12, 48));
    const collarRing = new THREE.Mesh(collarRingGeo, goldMat);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.y = 1.18;
    bottleGroup.add(collarRing);

    // Pipette & Ivory Elastomeric Bulb Group (animates upward in Phase 1)
    const pipetteGroup = new THREE.Group();
    pipetteGroup.position.set(0, 1.48, 0);
    bottleGroup.add(pipetteGroup);

    const bulbGeo = track(new THREE.CylinderGeometry(0.18, 0.24, 0.52, 32));
    const ivoryMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf6f1ea,
        roughness: 0.42,
        metalness: 0.04,
      })
    );
    const bulbMesh = new THREE.Mesh(bulbGeo, ivoryMat);
    bulbMesh.position.y = 0.26;
    pipetteGroup.add(bulbMesh);

    const bulbTopGeo = track(new THREE.SphereGeometry(0.18, 32, 20));
    const bulbTop = new THREE.Mesh(bulbTopGeo, ivoryMat);
    bulbTop.position.y = 0.52;
    pipetteGroup.add(bulbTop);

    // Precision Glass Pipette Stem
    const stemGeo = track(new THREE.CylinderGeometry(0.055, 0.032, 0.72, 24));
    const clearGlassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfff8ee,
        roughness: 0.06,
        metalness: 0.15,
        transparent: true,
        opacity: 0.72,
      })
    );
    const stemMesh = new THREE.Mesh(stemGeo, clearGlassMat);
    stemMesh.position.y = -0.36;
    pipetteGroup.add(stemMesh);

    // Hero Serum Droplet at Pipette Tip
    const heroDropletGeo = track(new THREE.SphereGeometry(0.085, 24, 24));
    const serumDropletMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffb800,
        emissive: 0xd47f00,
        emissiveIntensity: 0.6,
        roughness: 0.06,
        metalness: 0.22,
        transparent: true,
        opacity: 0.94,
      })
    );
    const heroDroplet = new THREE.Mesh(heroDropletGeo, serumDropletMat);
    heroDroplet.position.set(0, -0.76, 0);
    pipetteGroup.add(heroDroplet);

    // 140 Floating Serum Droplets & Micro-Peptide Particles
    const sphereGeo = track(new THREE.SphereGeometry(1, 14, 14));
    const microGeo = track(new THREE.OctahedronGeometry(1, 0));
    const goldParticleMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffd782,
        emissive: 0xffb800,
        emissiveIntensity: 0.75,
        roughness: 0.15,
        metalness: 0.85,
        transparent: true,
        opacity: 0.85,
      })
    );

    const dropletMeshes: any[] = [];
    for (let i = 0; i < DROPLET_SEEDS.length; i++) {
      const seed = DROPLET_SEEDS[i];
      const mesh = new THREE.Mesh(
        seed.isHeroSphere ? sphereGeo : microGeo,
        seed.isHeroSphere ? serumDropletMat : goldParticleMat
      );
      mesh.scale.setScalar(seed.size);
      scene.add(mesh);
      dropletMeshes.push(mesh);
    }

    threeRef.current = {
      renderer,
      scene,
      camera,
      bottleGroup,
      pipetteGroup,
      heroDroplet,
      dropletMeshes,
      causticLight,
      rimLight,
      causticPlane,
      disposables,
    };
    setWebglReady(true);

    return () => {
      for (const d of disposables) {
        d.dispose();
      }
      renderer.dispose();
      threeRef.current = null;
    };
  }, []);

  // Deterministic per-frame 3D update driven purely by currentTime
  React.useLayoutEffect(() => {
    const state = threeRef.current;
    const container = mountRef.current;
    if (!state || !container) return;

    const {
      renderer,
      scene,
      camera,
      bottleGroup,
      pipetteGroup,
      heroDroplet,
      dropletMeshes,
      causticLight,
      rimLight,
      causticPlane,
    } = state;

    const width = Math.max(container.clientWidth || 390, 1);
    const height = Math.max(container.clientHeight || 693, 1);
    if (Math.abs(camera.aspect - width / height) > 0.001) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }

    // Phase 1 (0.0s - 1.1s): Bottle rises smoothly with 12-deg axial rotation; pipette draws up
    const p1 = easeOutCubic(clamp(t / 1.1, 0, 1));
    // Phase 2 (1.1s - 4.9s): Caustic sweep, gentle orbit
    const p2 = clamp((t - 1.1) / 3.8, 0, 1);
    // Phase 3 (4.9s - 6.0s): Hero droplet detaches in slow motion, editorial lock
    const p3 = easeInOutCubic(clamp((t - 4.9) / 1.1, 0, 1));

    // Continuous one-way editorial camera push-in
    const camZoom = easeInOutCubic(t / 6.0);
    camera.position.z = 7.75 - camZoom * 1.15;
    camera.position.y = 0.42 - camZoom * 0.14;
    camera.position.x = Math.sin(t * 0.35) * 0.08;
    camera.lookAt(0, 0.12, 0);

    // Bottle ascension + axial turn
    bottleGroup.position.y = -0.78 + p1 * 0.56 + Math.sin(t * 1.1) * 0.015;
    bottleGroup.rotation.y = (1 - p1) * -0.45 + p1 * (Math.PI / 15) + p2 * 0.38 + p3 * 0.08;

    // Pipette lifts slightly in Phase 1 to reveal glowing droplet
    const pipetteLift = smoothstep(0.25, 1.05, t) * 0.48;
    pipetteGroup.position.y = 1.48 + pipetteLift;

    // Hero droplet forms in Phase 1, trembles subtly in Phase 2, detaches downward in Phase 3
    const dropletForm = smoothstep(0.45, 1.1, t);
    const dropletScale = dropletForm * (1 + Math.sin(t * 3.2) * 0.06);
    heroDroplet.scale.set(dropletScale * 0.92, dropletScale * 1.18, dropletScale * 0.92);
    heroDroplet.position.y = -0.76 - p3 * 0.42;

    // Champagne gold caustic light sweep across stage
    const sweepX = -3.2 + smoothstep(0.9, 4.6, t) * 6.4;
    causticLight.position.x = sweepX;
    causticLight.intensity = 2.6 + Math.sin(p2 * Math.PI) * 2.4;
    rimLight.intensity = 2.2 + Math.sin(t * 1.6) * 0.5;
    causticPlane.material.opacity = 0.08 + Math.sin(p2 * Math.PI) * 0.24;
    causticPlane.position.x = sweepX * 0.28;

    // Floating 140 serum droplets & micro-peptide particles
    const particleReveal = smoothstep(0.2, 1.3, t);
    for (let i = 0; i < DROPLET_SEEDS.length; i++) {
      const s = DROPLET_SEEDS[i];
      const mesh = dropletMeshes[i];
      const ang = s.angle + t * s.orbitSpeed;
      const yCycle = ((s.yBase + t * s.ySpeed + 2.2) % 4.4) - 2.2;
      mesh.position.set(
        Math.cos(ang) * s.radius,
        yCycle,
        Math.sin(ang) * s.radius * 0.72 - 0.35
      );
      const pulse = 1 + Math.sin(t * 2.4 + s.phase) * 0.14;
      mesh.scale.setScalar(s.size * particleReveal * pulse);
      if (!s.isHeroSphere) {
        mesh.rotation.y = t * 1.2 + s.phase;
        mesh.rotation.x = t * 0.8;
      }
    }

    renderer.render(scene, camera);
  }, [t]);

  // Shared timeline progress values for CSS/SVG layers
  const p1 = easeOutCubic(clamp(t / 1.1, 0, 1));
  const causticProgress = smoothstep(1.05, 4.8, t);
  const causticX = -45 + causticProgress * 190; // % across frame
  const titleReveal = smoothstep(1.4, 2.25, t);
  const badgeReveal = smoothstep(2.15, 2.95, t);
  const sheenSweep = smoothstep(2.4, 3.8, t);
  const flareProgress = smoothstep(4.85, 5.55, t) * (1 - smoothstep(5.55, 6.0, t));

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background:
          'radial-gradient(circle at 50% 44%, #3D2B1D 0%, #1B1410 46%, #08090C 100%)',
        fontFamily: "'Playfair Display', 'Georgia', serif",
        userSelect: 'none',
      }}
    >
      {/* Warm Alabaster-Bronze Studio Halo */}
      <div
        style={{
          position: 'absolute',
          inset: '-10%',
          background:
            'radial-gradient(ellipse 65% 48% at 50% 48%, rgba(246, 241, 234, 0.22) 0%, rgba(212, 175, 55, 0.12) 38%, rgba(8, 9, 12, 0) 75%)',
          transform: `scale(${0.92 + p1 * 0.1})`,
          pointerEvents: 'none',
        }}
      />

      {/* 3D WebGL Stage */}
      <div
        ref={mountRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          zIndex: 2,
        }}
      />

      {/* Graceful SVG Fallback if WebGL / window.THREE unavailable */}
      {!webglReady && (
        <svg
          viewBox="0 0 390 693"
          preserveAspectRatio="xMidYMid slice"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            zIndex: 2,
          }}
        >
          <defs>
            <linearGradient id="amberGlass" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFB800" />
              <stop offset="45%" stopColor="#C86D18" />
              <stop offset="100%" stopColor="#5C2804" />
            </linearGradient>
            <linearGradient id="champagneGold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#B89146" />
              <stop offset="50%" stopColor="#FFF0C2" />
              <stop offset="100%" stopColor="#D4AF37" />
            </linearGradient>
            <linearGradient id="alabasterStone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F6F1EA" />
              <stop offset="100%" stopColor="#8C735B" />
            </linearGradient>
          </defs>

          {/* Alabaster-Bronze Pedestal */}
          <ellipse cx="195" cy="512" rx="110" ry="22" fill="#2C2119" opacity="0.85" />
          <rect x="115" y="458" width="160" height="54" rx="8" fill="url(#alabasterStone)" />
          <ellipse cx="195" cy="458" rx="80" ry="15" fill="#F6F1EA" />
          <ellipse cx="195" cy="458" rx="80" ry="15" fill="none" stroke="#D4AF37" strokeWidth="2.5" />

          {/* Faceted Amber Bottle */}
          <g transform={`translate(195, ${370 - p1 * 18})`}>
            <rect x="-46" y="-58" width="92" height="132" rx="10" fill="url(#amberGlass)" />
            <line x1="-22" y1="-58" x2="-22" y2="74" stroke="#FFE2A3" strokeOpacity="0.35" strokeWidth="1.5" />
            <line x1="0" y1="-58" x2="0" y2="74" stroke="#FFE2A3" strokeOpacity="0.5" strokeWidth="2" />
            <line x1="22" y1="-58" x2="22" y2="74" stroke="#FFE2A3" strokeOpacity="0.35" strokeWidth="1.5" />
            <path d="M-46,-58 L-22,-84 L22,-84 L46,-58 Z" fill="url(#amberGlass)" />
            <rect x="-24" y="-110" width="48" height="26" rx="3" fill="url(#champagneGold)" />
            <path d="M-14,-110 L-14,-146 C-14,-158 14,-158 14,-146 L14,-110 Z" fill="#F6F1EA" />
            <circle cx="0" cy={-10 - smoothstep(4.9, 6.0, t) * 20} r="6.5" fill="#FFB800" />
          </g>
        </svg>
      )}

      {/* Champagne Gold Caustic Light Sweep Ribbon */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 3,
          pointerEvents: 'none',
          mixBlendMode: 'screen',
          opacity: 0.45 * Math.sin(causticProgress * Math.PI),
          background: `linear-gradient(118deg, rgba(232,200,139,0) ${causticX - 18}%, rgba(255,215,130,0.45) ${causticX}%, rgba(255,248,225,0.65) ${causticX + 4}%, rgba(232,200,139,0) ${causticX + 20}%)`,
        }}
      />

      {/* Phase 3 Slow-Motion Droplet Detachment Specular Flare */}
      {flareProgress > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '39%',
            width: '180px',
            height: '180px',
            transform: `translate(-50%, -50%) scale(${0.6 + flareProgress * 0.7})`,
            background:
              'radial-gradient(circle, rgba(255,240,194,0.85) 0%, rgba(255,184,0,0.35) 30%, rgba(255,184,0,0) 70%)',
            opacity: flareProgress * 0.85,
            mixBlendMode: 'screen',
            zIndex: 4,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Editorial Luxury Serif Header: DERMA AURA */}
      <div
        style={{
          position: 'absolute',
          top: '9.5%',
          left: '8%',
          right: '8%',
          textAlign: 'center',
          zIndex: 5,
          pointerEvents: 'none',
          opacity: titleReveal,
          transform: `translateY(${(1 - titleReveal) * 18}px)`,
        }}
      >
        <div
          style={{
            fontFamily: "'Inter', sans-serif",
            fontSize: 'clamp(9px, 2.4vw, 12px)',
            letterSpacing: '0.38em',
            color: '#E8C88B',
            textTransform: 'uppercase',
            marginBottom: '6px',
            fontWeight: 500,
          }}
        >
          CLINICAL PEPTIDE SERUM
        </div>
        <h1
          style={{
            margin: 0,
            fontSize: 'clamp(28px, 7.8vw, 44px)',
            fontWeight: 600,
            letterSpacing: '0.16em',
            lineHeight: 1.05,
            background:
              'linear-gradient(180deg, #FFF9EE 0%, #E8C88B 62%, #B89146 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            textShadow: '0 8px 28px rgba(0,0,0,0.45)',
          }}
        >
          DERMA AURA
        </h1>
        <div
          style={{
            width: `${48 * titleReveal}px`,
            height: '1px',
            margin: '10px auto 0',
            background: 'linear-gradient(90deg, transparent, #D4AF37, transparent)',
          }}
        />
      </div>

      {/* Luxury Clinical Monument Callout: 94% CLINICAL EFFICACY */}
      <div
        style={{
          position: 'absolute',
          bottom: '10.5%',
          left: '9%',
          right: '9%',
          zIndex: 5,
          pointerEvents: 'none',
          opacity: badgeReveal,
          transform: `translateY(${(1 - badgeReveal) * 20}px)`,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            padding: '14px 24px',
            borderRadius: '2px',
            border: '1px solid rgba(232, 200, 139, 0.42)',
            background:
              'linear-gradient(145deg, rgba(24, 18, 14, 0.72) 0%, rgba(12, 10, 9, 0.82) 100%)',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.55)',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          {/* Metallic Sheen Sweep */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `linear-gradient(110deg, transparent ${sheenSweep * 130 - 30}%, rgba(255, 240, 194, 0.24) ${sheenSweep * 130 - 12}%, transparent ${sheenSweep * 130 + 6}%)`,
              pointerEvents: 'none',
            }}
          />

          <div
            style={{
              fontSize: 'clamp(30px, 8.2vw, 46px)',
              fontWeight: 700,
              lineHeight: 0.95,
              background:
                'linear-gradient(180deg, #FFFDF8 0%, #E8C88B 65%, #D4AF37 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            94%
          </div>

          <div
            style={{
              width: '1px',
              height: '34px',
              background: 'rgba(232, 200, 139, 0.38)',
            }}
          />

          <div style={{ textAlign: 'left' }}>
            <div
              style={{
                fontSize: 'clamp(11px, 3vw, 15px)',
                fontWeight: 600,
                letterSpacing: '0.14em',
                color: '#F6F1EA',
                lineHeight: 1.2,
              }}
            >
              CLINICAL EFFICACY
            </div>
            <div
              style={{
                fontFamily: "'Inter', sans-serif",
                fontSize: 'clamp(8px, 2.1vw, 10px)',
                letterSpacing: '0.24em',
                color: '#D4AF37',
                marginTop: '4px',
                textTransform: 'uppercase',
              }}
            >
              BIO-PEPTIDE COMPLEX
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Editorial Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          boxShadow: 'inset 0 0 90px rgba(8, 9, 12, 0.78)',
          pointerEvents: 'none',
          zIndex: 6,
        }}
      />
    </div>
  );
}