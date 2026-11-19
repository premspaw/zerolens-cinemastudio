import React from 'react';

function clamp(v: number, min = 0, max = 1): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(t: number, s = 1.70158): number {
  const x = clamp(t) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
}

function easeOutExpo(t: number): number {
  const x = clamp(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function seededHash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

interface CrumbSeed {
  angle: number;
  elev: number;
  speed: number;
  spinX: number;
  spinY: number;
  scale: number;
  driftPhase: number;
  colorHex: number;
  cssColor: string;
}

const CRUMB_SEEDS: CrumbSeed[] = Array.from({ length: 140 }, (_, i) => {
  const h1 = seededHash(i * 7 + 1);
  const h2 = seededHash(i * 7 + 2);
  const h3 = seededHash(i * 7 + 3);
  const h4 = seededHash(i * 7 + 4);
  const h5 = seededHash(i * 7 + 5);
  const h6 = seededHash(i * 7 + 6);
  const palette = [
    { hex: 0xffb800, css: '#FFB800' },
    { hex: 0xd97706, css: '#D97706' },
    { hex: 0xfde68a, css: '#FDE68A' },
    { hex: 0xb45309, css: '#B45309' },
    { hex: 0xe4002b, css: '#E4002B' },
  ];
  const pick = palette[Math.floor(h6 * palette.length) % palette.length];
  return {
    angle: h1 * Math.PI * 2,
    elev: (h2 - 0.15) * 1.4,
    speed: 1.4 + h3 * 3.2,
    spinX: (h4 - 0.5) * 10,
    spinY: (h5 - 0.5) * 10,
    scale: 0.045 + h2 * 0.085,
    driftPhase: h4 * Math.PI * 2,
    colorHex: pick.hex,
    cssColor: pick.css,
  };
});

interface ChickenPieceSeed {
  x: number;
  z: number;
  baseY: number;
  peakY: number;
  rotY: number;
  tiltZ: number;
  scale: number;
  delay: number;
  isDrumstick: boolean;
}

const CHICKEN_SEEDS: ChickenPieceSeed[] = [
  { x: 0.0, z: 0.15, baseY: 0.25, peakY: 1.55, rotY: 0.2, tiltZ: -0.22, scale: 1.12, delay: 0.0, isDrumstick: true },
  { x: -0.52, z: 0.25, baseY: 0.2, peakY: 1.32, rotY: -0.6, tiltZ: 0.45, scale: 1.0, delay: 0.05, isDrumstick: true },
  { x: 0.55, z: 0.18, baseY: 0.2, peakY: 1.38, rotY: 0.8, tiltZ: -0.48, scale: 1.04, delay: 0.08, isDrumstick: true },
  { x: -0.28, z: -0.35, baseY: 0.15, peakY: 1.48, rotY: 2.1, tiltZ: 0.28, scale: 0.96, delay: 0.04, isDrumstick: false },
  { x: 0.34, z: -0.32, baseY: 0.15, peakY: 1.42, rotY: -2.0, tiltZ: -0.32, scale: 0.98, delay: 0.09, isDrumstick: false },
  { x: -0.65, z: -0.1, baseY: 0.1, peakY: 1.08, rotY: 1.2, tiltZ: 0.65, scale: 0.9, delay: 0.12, isDrumstick: false },
  { x: 0.66, z: -0.08, baseY: 0.1, peakY: 1.12, rotY: -1.3, tiltZ: -0.62, scale: 0.92, delay: 0.14, isDrumstick: false },
  { x: 0.02, z: 0.48, baseY: 0.18, peakY: 1.16, rotY: 0.05, tiltZ: 0.14, scale: 0.95, delay: 0.11, isDrumstick: true },
];

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, 6);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = React.useState<boolean>(true);

  const threeRef = React.useRef<{
    renderer: any;
    scene: any;
    camera: any;
    bucketGroup: any;
    chickenGroup: any;
    chickenPieces: any[];
    crumbMeshes: any[];
    rimLight: any;
    disposables: any[];
  } | null>(null);

  // Initialize Three.js scene once
  React.useLayoutEffect(() => {
    const container = containerRef.current;
    const THREE = typeof window !== 'undefined' ? (window as any).THREE : null;

    if (!container || !THREE) {
      setWebglReady(false);
      return;
    }

    let renderer: any;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglReady(false);
      return;
    }

    const width = container.clientWidth || 390;
    const height = container.clientHeight || 693;
    renderer.setPixelRatio(Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / Math.max(1, height), 0.1, 50);
    camera.position.set(0, 0.55, 6.4);

    const disposables: any[] = [];

    // Lighting rig
    const ambient = new THREE.AmbientLight(0xfff3e0, 0.72);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff3e0, 1.55);
    keyLight.position.set(3.2, 5.0, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xe4002b, 3.2, 16);
    rimLight.position.set(-2.6, 1.8, -2.5);
    scene.add(rimLight);

    const goldBounce = new THREE.PointLight(0xffb800, 1.8, 12);
    goldBounce.position.set(2.4, -1.5, 2.5);
    scene.add(goldBounce);

    // Procedural Striped Bucket Texture
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 1024;
    texCanvas.height = 512;
    const ctx = texCanvas.getContext('2d');
    if (ctx) {
      const stripeCount = 14;
      const stripeW = texCanvas.width / stripeCount;
      for (let s = 0; s < stripeCount; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#E4002B' : '#FFFFFF';
        ctx.fillRect(s * stripeW, 0, stripeW + 1, texCanvas.height);
      }
      // Subtle top & bottom gloss band
      const topBand = ctx.createLinearGradient(0, 0, 0, 56);
      topBand.addColorStop(0, 'rgba(20, 4, 7, 0.35)');
      topBand.addColorStop(1, 'rgba(20, 4, 7, 0)');
      ctx.fillStyle = topBand;
      ctx.fillRect(0, 0, texCanvas.width, 56);

      // Center crimson emblem band
      ctx.fillStyle = '#140407';
      ctx.fillRect(0, 178, texCanvas.width, 132);
      ctx.fillStyle = '#FFB800';
      ctx.fillRect(0, 172, texCanvas.width, 8);
      ctx.fillRect(0, 308, texCanvas.width, 8);
    }

    const bucketTex = new THREE.CanvasTexture(texCanvas);
    bucketTex.wrapS = THREE.RepeatWrapping;
    bucketTex.wrapT = THREE.ClampToEdgeWrapping;
    disposables.push(bucketTex);

    // Hero Bucket Group
    const bucketGroup = new THREE.Group();
    scene.add(bucketGroup);

    const outerGeo = new THREE.CylinderGeometry(1.18, 0.84, 1.95, 48, 1, true);
    const outerMat = new THREE.MeshStandardMaterial({
      map: bucketTex,
      roughness: 0.28,
      metalness: 0.08,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    outerMesh.position.y = -0.35;
    bucketGroup.add(outerMesh);
    disposables.push(outerGeo, outerMat);

    // Inner bucket lining
    const innerGeo = new THREE.CylinderGeometry(1.14, 0.81, 1.9, 36, 1, true);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x24060b,
      roughness: 0.85,
      side: THREE.BackSide,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    innerMesh.position.y = -0.35;
    bucketGroup.add(innerMesh);
    disposables.push(innerGeo, innerMat);

    // Bottom cap
    const bottomGeo = new THREE.CircleGeometry(0.84, 36);
    const bottomMat = new THREE.MeshStandardMaterial({ color: 0x140407, roughness: 0.7 });
    const bottomMesh = new THREE.Mesh(bottomGeo, bottomMat);
    bottomMesh.rotation.x = Math.PI / 2;
    bottomMesh.position.y = -1.32;
    bucketGroup.add(bottomMesh);
    disposables.push(bottomGeo, bottomMat);

    // Metallic Gold Rim Bevel
    const rimGeo = new THREE.TorusGeometry(1.18, 0.055, 16, 48);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xffb800,
      roughness: 0.22,
      metalness: 0.72,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 0.62;
    bucketGroup.add(rimMesh);
    disposables.push(rimGeo, rimMat);

    // Crispy Chicken Group
    const chickenGroup = new THREE.Group();
    bucketGroup.add(chickenGroup);

    const crispyMatMain = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.58,
      metalness: 0.06,
      flatShading: true,
    });
    const crispyMatHighlight = new THREE.MeshStandardMaterial({
      color: 0xffb800,
      roughness: 0.44,
      metalness: 0.1,
      flatShading: true,
    });
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.4,
    });
    const nuggetGeo = new THREE.IcosahedronGeometry(0.32, 1);
    const flakeGeo = new THREE.DodecahedronGeometry(0.16, 0);
    const boneGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.45, 10);
    disposables.push(crispyMatMain, crispyMatHighlight, boneMat, nuggetGeo, flakeGeo, boneGeo);

    const chickenPieces: any[] = CHICKEN_SEEDS.map((seed, idx) => {
      const piece = new THREE.Group();

      const body = new THREE.Mesh(nuggetGeo, idx % 2 === 0 ? crispyMatMain : crispyMatHighlight);
      body.scale.set(1.05, 1.35, 0.95);
      piece.add(body);

      // Add craggy batter clusters
      for (let b = 0; b < 5; b++) {
        const bh1 = seededHash(idx * 17 + b * 3 + 1);
        const bh2 = seededHash(idx * 17 + b * 3 + 2);
        const bh3 = seededHash(idx * 17 + b * 3 + 3);
        const flake = new THREE.Mesh(flakeGeo, b % 2 === 0 ? crispyMatHighlight : crispyMatMain);
        flake.position.set(
          (bh1 - 0.5) * 0.42,
          (bh2 - 0.3) * 0.48,
          (bh3 - 0.5) * 0.42
        );
        flake.rotation.set(bh1 * 3, bh2 * 3, bh3 * 3);
        flake.scale.setScalar(0.75 + bh1 * 0.65);
        piece.add(flake);
      }

      if (seed.isDrumstick) {
        const bone = new THREE.Mesh(boneGeo, boneMat);
        bone.position.set(0, -0.42, 0);
        piece.add(bone);
      }

      piece.position.set(seed.x, seed.baseY, seed.z);
      piece.rotation.set(0.15, seed.rotY, seed.tiltZ);
      piece.scale.setScalar(seed.scale);
      chickenGroup.add(piece);
      return piece;
    });

    // 140 Crumb Particles
    const crumbGeo = new THREE.DodecahedronGeometry(1, 0);
    disposables.push(crumbGeo);
    const crumbMats = [
      new THREE.MeshStandardMaterial({ color: 0xffb800, roughness: 0.45, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.4, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0xe4002b, roughness: 0.35, flatShading: true }),
    ];
    crumbMats.forEach((m) => disposables.push(m));

    const crumbMeshes: any[] = CRUMB_SEEDS.map((seed, i) => {
      const mat = crumbMats[i % crumbMats.length];
      const mesh = new THREE.Mesh(crumbGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    });

    threeRef.current = {
      renderer,
      scene,
      camera,
      bucketGroup,
      chickenGroup,
      chickenPieces,
      crumbMeshes,
      rimLight,
      disposables,
    };

    const handleResize = () => {
      if (!containerRef.current || !threeRef.current) return;
      const w = containerRef.current.clientWidth || 390;
      const h = containerRef.current.clientHeight || 693;
      threeRef.current.camera.aspect = w / Math.max(1, h);
      threeRef.current.camera.updateProjectionMatrix();
      threeRef.current.renderer.setSize(w, h);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleResize);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', handleResize);
      }
      if (threeRef.current) {
        threeRef.current.disposables.forEach((d) => {
          if (d && typeof d.dispose === 'function') d.dispose();
        });
        threeRef.current.renderer.dispose();
        threeRef.current = null;
      }
    };
  }, []);

  // Deterministic timeline update
  React.useLayoutEffect(() => {
    const state = threeRef.current;
    if (!state) return;

    const { renderer, scene, camera, bucketGroup, chickenPieces, crumbMeshes, rimLight } = state;

    // Phase 1 (0.0s - 1.4s): Bucket launch & 360 spin
    const enterP = clamp(t / 1.15);
    const enterBack = easeOutBack(enterP, 1.4);
    const bucketY = lerp(-3.6, -0.32, enterBack) + Math.sin(t * 2.2) * 0.045;
    const bucketScale = lerp(0.25, 1.0, easeOutCubic(enterP));

    // Continuous spin: rapid 360 in phase 1, smooth hero rotation after
    const spinPhase1 = easeOutCubic(clamp(t / 1.4)) * Math.PI * 2;
    const spinContinuous = Math.max(0, t - 1.4) * 0.85;
    bucketGroup.position.set(0, bucketY, 0);
    bucketGroup.scale.setScalar(bucketScale);
    bucketGroup.rotation.y = spinPhase1 + spinContinuous;
    bucketGroup.rotation.z = Math.sin(t * 1.4) * 0.065 - 0.05;
    bucketGroup.rotation.x = 0.14 + Math.cos(t * 1.1) * 0.03;

    // Phase 2 (1.4s - 3.6s): Crispy chicken eruption
    const burstRaw = Math.max(0, t - 1.4);
    chickenPieces.forEach((piece, idx) => {
      const seed = CHICKEN_SEEDS[idx];
      const localP = clamp((burstRaw - seed.delay) / 0.85);
      const lift = easeOutBack(localP, 1.55);
      const hover = burstRaw > 0.3 ? Math.sin(t * 2.6 + idx * 0.9) * 0.075 * clamp(burstRaw) : 0;
      piece.position.y = lerp(seed.baseY, seed.peakY, lift) + hover;
      piece.rotation.z = seed.tiltZ + Math.sin(t * 1.8 + idx) * 0.06 * clamp(burstRaw);
      piece.rotation.y = seed.rotY + burstRaw * 0.25;
    });

    // 140 Crumb particles radial explosion at t = 1.4s
    const crumbT = Math.max(0, t - 1.4);
    crumbMeshes.forEach((mesh, i) => {
      if (crumbT <= 0.01) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      const seed = CRUMB_SEEDS[i];
      const burstProgress = easeOutExpo(clamp(crumbT / 1.9));
      const radius = 0.3 + seed.speed * burstProgress;
      const x = Math.cos(seed.angle) * radius + Math.sin(t * 1.3 + seed.driftPhase) * 0.08;
      const z = Math.sin(seed.angle) * radius;
      const gravityDrop = crumbT * crumbT * 0.14;
      const y =
        bucketY +
        0.75 +
        seed.elev * burstProgress * 1.45 -
        gravityDrop +
        Math.cos(t * 1.7 + seed.driftPhase) * 0.06;

      mesh.position.set(x, y, z);
      mesh.rotation.set(t * seed.spinX, t * seed.spinY, t * 1.5);
      const fadeOut = 1 - clamp((t - 5.2) / 0.8) * 0.35;
      const popIn = clamp(crumbT / 0.15);
      mesh.scale.setScalar(seed.scale * popIn * fadeOut);
    });

    // Camera auto-zoom-in + impact micro-shake at 1.4s & 3.2s
    const camZoom = lerp(6.6, 5.55, easeOutCubic(t / 6.0));
    const shake1 = Math.max(0, 1 - Math.abs(t - 1.45) / 0.22) * 0.08;
    const shake2 = Math.max(0, 1 - Math.abs(t - 3.25) / 0.24) * 0.11;
    const shakeTotal = shake1 + shake2;
    const shakeX = Math.sin(t * 62) * shakeTotal;
    const shakeY = Math.cos(t * 54) * shakeTotal;

    camera.position.set(shakeX, 0.55 + shakeY, camZoom);
    camera.lookAt(0, 0.15, 0);

    // Dynamic rim pulse
    rimLight.intensity = 2.8 + Math.sin(t * 4.0) * 0.5;

    renderer.render(scene, camera);
  }, [t]);

  // Derived 2D animation states from currentTime
  const sunburstOpacity = clamp(t / 0.7) * (0.28 + 0.08 * Math.sin(t * 3.2));
  const sunburstRot = t * 16;

  // Shockwave rings at 1.4s (chicken burst) and 3.2s (typography stamp)
  const burstRingP = t >= 1.4 ? clamp((t - 1.4) / 0.75) : 0;
  const stampRingP = t >= 3.2 ? clamp((t - 3.2) / 0.75) : 0;

  // Kinetic Stamp Typography (Phase 3: 3.0s - 6.0s)
  const headlineP = clamp((t - 3.0) / 0.42);
  const headlineScale = lerp(2.1, 1.0, easeOutBack(headlineP, 1.25));
  const headlineOpacity = clamp((t - 3.0) / 0.16);

  const badgeP = clamp((t - 3.28) / 0.45);
  const badgeScale = lerp(2.4, 1.0, easeOutBack(badgeP, 1.45));
  const badgeOpacity = clamp((t - 3.28) / 0.15);
  const sheenPos = lerp(-120, 220, clamp((t - 3.8) / 1.2));

  // Container camera shake synced with 3D
  const domShake1 = Math.max(0, 1 - Math.abs(t - 1.45) / 0.22) * 5;
  const domShake2 = Math.max(0, 1 - Math.abs(t - 3.25) / 0.24) * 7;
  const domShakeX = Math.sin(t * 62) * (domShake1 + domShake2);
  const domShakeY = Math.cos(t * 54) * (domShake1 + domShake2);

  // Fallback SVG bucket transforms if WebGL is unavailable
  const fbEnterP = clamp(t / 1.15);
  const fbBucketY = lerp(340, 0, easeOutBack(fbEnterP, 1.35)) + Math.sin(t * 2.2) * 5;
  const fbChickenP = easeOutBack(clamp((t - 1.4) / 0.8), 1.4);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: '#08090C',
        fontFamily: "'Anton', 'Impact', 'Inter', sans-serif",
        userSelect: 'none',
        transform: `translate3d(${domShakeX.toFixed(2)}px, ${domShakeY.toFixed(2)}px, 0)`,
      }}
    >
      {/* Layer 1: Deep Obsidian + Volumetric Crimson Spotlight + Diagonal Speed Stripes */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 48%, rgba(228, 0, 43, 0.58) 0%, rgba(120, 6, 24, 0.32) 38%, rgba(20, 4, 7, 0.92) 72%, #08090C 100%)',
        }}
      />

      {/* Subtle Diagonal Retail Speed Stripes */}
      <div
        style={{
          position: 'absolute',
          inset: '-20%',
          opacity: 0.08,
          backgroundImage:
            'repeating-linear-gradient(-28deg, #FFB800 0px, #FFB800 2px, transparent 2px, transparent 28px)',
          transform: `translateY(${((t * 36) % 28).toFixed(1)}px)`,
        }}
      />

      {/* Volumetric Spotlight Cone */}
      <svg
        viewBox="0 0 390 693"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <linearGradient id="spotCone" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#FFB800" stopOpacity="0.32" />
            <stop offset="45%" stopColor="#E4002B" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#08090C" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="floorGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E4002B" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#08090C" stopOpacity="0" />
          </radialGradient>
        </defs>

        <polygon
          points="145,-20 245,-20 385,693 5,693"
          fill="url(#spotCone)"
          opacity={clamp(t / 0.5) * 0.9}
        />

        {/* Rotating 16-Ray Golden Sunburst Glare */}
        <g
          transform={`translate(195 355) rotate(${sunburstRot.toFixed(2)})`}
          opacity={sunburstOpacity}
        >
          {Array.from({ length: 16 }, (_, i) => {
            const angle = (i * 360) / 16;
            return (
              <polygon
                key={i}
                points="0,0 -22,-460 22,-460"
                fill={i % 2 === 0 ? '#FFB800' : '#E4002B'}
                transform={`rotate(${angle})`}
              />
            );
          })}
        </g>

        {/* Floor Crimson Rim Pool */}
        <ellipse cx="195" cy="520" rx="145" ry="34" fill="url(#floorGlow)" opacity={clamp(t / 0.8)} />

        {/* Shockwave Rings */}
        {burstRingP > 0 && burstRingP < 1 && (
          <circle
            cx="195"
            cy="315"
            r={30 + burstRingP * 230}
            fill="none"
            stroke="#FFB800"
            strokeWidth={6 * (1 - burstRingP)}
            opacity={1 - burstRingP}
          />
        )}
        {stampRingP > 0 && stampRingP < 1 && (
          <circle
            cx="195"
            cy="355"
            r={40 + stampRingP * 260}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={5 * (1 - stampRingP)}
            opacity={(1 - stampRingP) * 0.8}
          />
        )}
      </svg>

      {/* Layer 2: Three.js 3D Product Canvas */}
      <div
        ref={containerRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          zIndex: 2,
          pointerEvents: 'none',
        }}
      />

      {/* Graceful SVG Fallback if WebGL/THREE is unavailable */}
      {!webglReady && (
        <svg
          viewBox="0 0 390 693"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            zIndex: 2,
          }}
        >
          <g transform={`translate(195 ${380 + fbBucketY})`}>
            {/* Chicken Crown */}
            <g transform={`translate(0 ${lerp(30, -75, fbChickenP)})`} opacity={t >= 1.35 ? 1 : 0.25}>
              <ellipse cx="-42" cy="-12" rx="34" ry="26" fill="#D97706" />
              <ellipse cx="42" cy="-16" rx="36" ry="28" fill="#FFB800" />
              <ellipse cx="0" cy="-34" rx="42" ry="32" fill="#B45309" />
              <circle cx="-18" cy="-42" r="18" fill="#FFB800" />
              <circle cx="24" cy="-36" r="16" fill="#D97706" />
            </g>
            {/* Striped Tapered Bucket */}
            <polygon points="-92,-30 92,-30 66,135 -66,135" fill="#FFFFFF" />
            <polygon points="-76,-30 -44,-30 -32,135 -54,135" fill="#E4002B" />
            <polygon points="-16,-30 16,-30 12,135 -12,135" fill="#E4002B" />
            <polygon points="44,-30 76,-30 54,135 32,135" fill="#E4002B" />
            <rect x="-95" y="-36" width="190" height="12" rx="6" fill="#FFB800" />
          </g>
        </svg>
      )}

      {/* Layer 3: Rising Heat Steam Wisps + Kinetic Stamp Typography & RS 399 Badge */}
      <svg
        viewBox="0 0 390 693"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          zIndex: 3,
          pointerEvents: 'none',
        }}
      >
        {/* Rising Translucent Heat Steam Wisps after 1.4s */}
        {t >= 1.4 && (
          <g opacity={clamp((t - 1.4) / 0.6) * 0.35}>
            {[0, 1, 2].map((w) => {
              const offset = ((t - 1.4) * 38 + w * 24) % 90;
              const xBase = 145 + w * 48;
              const yBase = 290 - offset;
              const alpha = Math.sin((offset / 90) * Math.PI);
              return (
                <path
                  key={w}
                  d={`M ${xBase} ${yBase} Q ${xBase - 14} ${yBase - 24} ${xBase + 4} ${yBase - 48} T ${xBase - 6} ${yBase - 88}`}
                  fill="none"
                  stroke="#FFF3E0"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  opacity={alpha}
                />
              );
            })}
          </g>
        )}
      </svg>

      {/* Upper Kinetic Stamp Headline (Phase 3: 3.0s - 6.0s) */}
      {t >= 3.0 && (
        <div
          style={{
            position: 'absolute',
            top: '8.5%',
            left: 0,
            right: 0,
            zIndex: 4,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            pointerEvents: 'none',
            opacity: headlineOpacity,
            transform: `scale(${headlineScale.toFixed(3)})`,
          }}
        >
          <div
            style={{
              fontSize: 'clamp(28px, 8.2vw, 52px)',
              fontWeight: 900,
              lineHeight: 0.95,
              letterSpacing: '0.03em',
              color: '#FFB800',
              textTransform: 'uppercase',
              textShadow: '0 4px 0 #140407, 0 8px 24px rgba(228, 0, 43, 0.75)',
            }}
          >
            HOT &amp; CRISPY
          </div>
          <div
            style={{
              marginTop: '4px',
              padding: '4px 18px',
              backgroundColor: '#E4002B',
              border: '2px solid #FFB800',
              boxShadow: '0 6px 0 #140407, 0 12px 28px rgba(0, 0, 0, 0.65)',
              fontSize: 'clamp(34px, 10vw, 64px)',
              fontWeight: 900,
              lineHeight: 1.0,
              letterSpacing: '0.04em',
              color: '#FFFFFF',
              textTransform: 'uppercase',
              transform: 'skewX(-6deg)',
            }}
          >
            BUCKET FEST
          </div>
        </div>
      )}

      {/* Lower Foreground Rotated RS 399 Stamp Badge (Phase 3: 3.28s - 6.0s) */}
      {t >= 3.28 && (
        <div
          style={{
            position: 'absolute',
            bottom: '9.5%',
            right: '8%',
            zIndex: 5,
            pointerEvents: 'none',
            opacity: badgeOpacity,
            transform: `rotate(-8deg) scale(${badgeScale.toFixed(3)})`,
          }}
        >
          <div
            style={{
              position: 'relative',
              overflow: 'hidden',
              padding: '10px 22px',
              background: 'linear-gradient(135deg, #E4002B 0%, #99001B 100%)',
              border: '3px solid #FFB800',
              borderRadius: '10px',
              boxShadow: '0 8px 0 #140407, 0 16px 32px rgba(228, 0, 43, 0.65)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <span
              style={{
                fontSize: 'clamp(12px, 3.2vw, 18px)',
                fontWeight: 800,
                letterSpacing: '0.16em',
                color: '#FFB800',
                lineHeight: 1,
              }}
            >
              ONLY AT
            </span>
            <span
              style={{
                fontSize: 'clamp(36px, 10.5vw, 62px)',
                fontWeight: 900,
                letterSpacing: '0.02em',
                color: '#FFFFFF',
                lineHeight: 1.02,
                textShadow: '0 3px 0 #140407',
              }}
            >
              RS 399
            </span>

            {/* Glossy Metallic Sheen Sweep */}
            <div
              style={{
                position: 'absolute',
                top: '-30%',
                bottom: '-30%',
                width: '45%',
                left: `${sheenPos.toFixed(1)}%`,
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,243,224,0.55) 50%, rgba(255,255,255,0) 100%)',
                transform: 'skewX(-22deg)',
                pointerEvents: 'none',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}