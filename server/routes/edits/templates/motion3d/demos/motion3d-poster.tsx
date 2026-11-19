import React from 'react';

const DURATION = 6;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

function easeOutCubic(u: number): number {
  const x = clamp01(u);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutExpo(u: number): number {
  const x = clamp01(u);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeInOutCubic(u: number): number {
  const x = clamp01(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function springSlam(u: number): number {
  const x = clamp01(u);
  if (x === 0) return 0;
  if (x === 1) return 1;
  return 1 - Math.exp(-7.2 * x) * Math.cos(10.5 * x);
}

function seeded01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

interface ParticleSeed {
  angle: number;
  elevation: number;
  speed: number;
  size: number;
  spinX: number;
  spinY: number;
  colorIdx: number;
  delay: number;
}

const PARTICLE_COUNT = 140;
const PARTICLE_SEEDS: ParticleSeed[] = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
  angle: seeded01(i * 3 + 1) * Math.PI * 2,
  elevation: (seeded01(i * 3 + 2) - 0.5) * 1.4,
  speed: 1.6 + seeded01(i * 5 + 3) * 4.4,
  size: 0.045 + seeded01(i * 7 + 4) * 0.075,
  spinX: (seeded01(i * 11 + 5) - 0.5) * 10,
  spinY: (seeded01(i * 13 + 6) - 0.5) * 10,
  colorIdx: i % 5 === 0 ? 2 : i % 2 === 0 ? 0 : 1,
  delay: seeded01(i * 17 + 7) * 0.08,
}));

function createBadgeFaceTexture(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = 256;
  const cy = 256;

  // Metallic gold base disc
  const radGrad = ctx.createRadialGradient(cx - 55, cy - 65, 25, cx, cy, 256);
  radGrad.addColorStop(0, '#FFF6C4');
  radGrad.addColorStop(0.28, '#FFD23F');
  radGrad.addColorStop(0.7, '#FFB800');
  radGrad.addColorStop(1, '#B37400');
  ctx.fillStyle = radGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 252, 0, Math.PI * 2);
  ctx.fill();

  // Inner dark obsidian-crimson enamel medallion
  ctx.fillStyle = '#0B0B10';
  ctx.beginPath();
  ctx.arc(cx, cy, 212, 0, Math.PI * 2);
  ctx.fill();

  // Crisp gold inner ring
  ctx.strokeStyle = '#FFE600';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 194, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle crimson accent ring
  ctx.strokeStyle = '#E4002B';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 178, 0, Math.PI * 2);
  ctx.stroke();

  // Carved 3D shadow + gold "50%"
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 158px Anton, Impact, "Arial Black", sans-serif';

  ctx.fillStyle = '#5C3800';
  ctx.fillText('50%', cx + 5, cy - 22);

  const textGrad = ctx.createLinearGradient(0, cy - 110, 0, cy + 45);
  textGrad.addColorStop(0, '#FFF9D6');
  textGrad.addColorStop(0.45, '#FFE600');
  textGrad.addColorStop(1, '#FFB800');
  ctx.fillStyle = textGrad;
  ctx.fillText('50%', cx, cy - 28);

  // "OFF" pill banner
  ctx.fillStyle = '#E4002B';
  ctx.beginPath();
  ctx.roundRect(cx - 98, cy + 54, 196, 68, 14);
  ctx.fill();

  ctx.strokeStyle = '#FFE600';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = '900 54px Anton, Impact, "Arial Black", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('OFF', cx, cy + 90);

  return canvas;
}

interface ThreeBundle {
  renderer: any;
  scene: any;
  camera: any;
  badgeGroup: any;
  particles: any;
  dummy: any;
  keyLight: any;
  rimLight: any;
  glareLight: any;
  width: number;
  height: number;
  dispose: () => void;
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(Number.isFinite(currentTime) ? currentTime : 0, 0, DURATION);

  const mountRef = React.useRef<HTMLDivElement | null>(null);
  const threeRef = React.useRef<ThreeBundle | null>(null);
  const [webglReady, setWebglReady] = React.useState<boolean>(true);

  // Timeline choreography (0s -> 6s)
  // Phase 1: 0.0 - 1.1s Entrance
  const floodProgress = easeOutExpo(t / 0.48);
  const badgeEnterU = clamp01((t - 0.22) / 0.62);
  const badgeSpring = springSlam(badgeEnterU);
  const badgeOpacity = clamp01((t - 0.2) / 0.14);

  // Impact micro-shake at 0.45s and 3.10s and 5.00s
  const shake1 = t >= 0.44 && t < 0.78 ? Math.exp(-(t - 0.44) * 12) * Math.sin((t - 0.44) * 58) * 7 : 0;
  const shake2 = t >= 3.1 && t < 3.4 ? Math.exp(-(t - 3.1) * 14) * Math.sin((t - 3.1) * 55) * 4.5 : 0;
  const shake3 = t >= 5.0 && t < 5.3 ? Math.exp(-(t - 5.0) * 14) * Math.sin((t - 5.0) * 55) * 4.5 : 0;
  const camShakeX = shake1 + shake2 + shake3;
  const camShakeY = (shake1 * 0.7 - shake2 * 0.8 + shake3 * 0.6);

  // Phase 2: 1.1 - 4.9s Living Hold
  const flashSlamU = clamp01((t - 1.18) / 0.34);
  const flashScale = flashSlamU === 0 ? 2.4 : 2.4 - 1.4 * springSlam(flashSlamU);
  const flashOpacity = clamp01((t - 1.16) / 0.1);

  const dropSlamU = clamp01((t - 1.32) / 0.34);
  const dropScale = dropSlamU === 0 ? 2.4 : 2.4 - 1.4 * springSlam(dropSlamU);
  const dropOpacity = clamp01((t - 1.3) / 0.1);

  // Marquee ticker slide-in & continuous scroll
  const tickerEnter = easeOutCubic(clamp01((t - 1.05) / 0.45));
  const tickerScroll = (t * 155) % 420;

  // Specular glare sweep at 2.8s - 3.4s
  const glareSweepU = clamp01((t - 2.75) / 0.65);
  const glareX = -220 + easeInOutCubic(glareSweepU) * 660;
  const glareActive = t >= 2.75 && t <= 3.4 ? Math.sin(glareSweepU * Math.PI) : 0;

  // Secondary crimson-gold pulse inversion at 3.8s - 4.08s
  const pulseInv = t >= 3.8 && t <= 4.08 ? Math.sin(((t - 3.8) / 0.28) * Math.PI) : 0;

  // Phase 3: 4.9 - 6.0s Pressurized camera push-in
  const pushInU = easeInOutCubic(clamp01((t - 4.85) / 1.15));
  const stageScale = 1 + pushInU * 0.055;

  // Rotating sunburst rays
  const rayRotation = t * 24;

  // Shockwave rings (trigger 1 at 0.45s, trigger 2 at 3.10s, trigger 3 at 5.00s)
  const rings = [
    { start: 0.44, dur: 0.85, maxR: 340, color: '#FFB800', width: 8 },
    { start: 0.52, dur: 0.9, maxR: 370, color: '#FFFFFF', width: 4 },
    { start: 3.1, dur: 0.85, maxR: 350, color: '#FFE600', width: 7 },
    { start: 5.0, dur: 0.85, maxR: 360, color: '#FFFFFF', width: 6 },
  ];

  // Initialize Three.js once
  React.useLayoutEffect(() => {
    const container = mountRef.current;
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

    const w = container.clientWidth || 390;
    const h = container.clientHeight || 693;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 50);
    camera.position.set(0, 0, 8.2);

    // Lighting rig: Key #FFF3E0, Rim #E4002B, Glare specular
    const ambient = new THREE.AmbientLight(0xfff3e0, 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff3e0, 2.2);
    keyLight.position.set(3.5, 4.5, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xe4002b, 5.5, 16);
    rimLight.position.set(-3.2, -2.5, 2.2);
    scene.add(rimLight);

    const goldFill = new THREE.PointLight(0xffe600, 2.8, 14);
    goldFill.position.set(3.2, -1.8, 3.0);
    scene.add(goldFill);

    const glareLight = new THREE.DirectionalLight(0xffffff, 0);
    glareLight.position.set(-4, 4, 6);
    scene.add(glareLight);

    // 24-Point Extruded Golden Starburst
    const starShape = new THREE.Shape();
    const points = 24;
    const outerR = 1.68;
    const innerR = 1.24;
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / (points * 2)) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(x, y);
      else starShape.lineTo(x, y);
    }
    starShape.closePath();

    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 3,
    });
    starGeo.center();

    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffb800,
      metalness: 0.82,
      roughness: 0.22,
      emissive: 0x3b2100,
      emissiveIntensity: 0.35,
    });

    const starSideMat = new THREE.MeshStandardMaterial({
      color: 0x9a6200,
      metalness: 0.88,
      roughness: 0.3,
      emissive: 0x2a1400,
      emissiveIntensity: 0.25,
    });

    const badgeGroup = new THREE.Group();
    const starMesh = new THREE.Mesh(starGeo, [starMat, starSideMat]);
    badgeGroup.add(starMesh);

    // Front textured 50% OFF medallion disc
    const faceCanvas = createBadgeFaceTexture();
    const faceTex = faceCanvas ? new THREE.CanvasTexture(faceCanvas) : null;
    if (faceTex) {
      faceTex.anisotropy = 4;
    }

    const discGeo = new THREE.CylinderGeometry(1.06, 1.06, 0.06, 48);
    const discFaceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      metalness: 0.42,
      roughness: 0.26,
      emissive: 0x1a0d00,
      emissiveIntensity: 0.22,
    });
    const discRimMat = new THREE.MeshStandardMaterial({
      color: 0xffe600,
      metalness: 0.85,
      roughness: 0.2,
    });
    const discMesh = new THREE.Mesh(discGeo, [discRimMat, discFaceMat, discRimMat]);
    discMesh.rotation.x = Math.PI / 2;
    discMesh.position.z = 0.24;
    badgeGroup.add(discMesh);

    scene.add(badgeGroup);

    // 140 3D Golden Spark Burst Particles
    const pGeo = new THREE.OctahedronGeometry(1, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.75,
      roughness: 0.2,
      emissive: 0xffb800,
      emissiveIntensity: 0.85,
    });
    const particles = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    const colorGold = new THREE.Color(0xffb800);
    const colorYellow = new THREE.Color(0xffe600);
    const colorWhite = new THREE.Color(0xffffff);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const cIdx = PARTICLE_SEEDS[i].colorIdx;
      particles.setColorAt(i, cIdx === 2 ? colorWhite : cIdx === 0 ? colorGold : colorYellow);
    }
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    scene.add(particles);

    const dummy = new THREE.Object3D();

    threeRef.current = {
      renderer,
      scene,
      camera,
      badgeGroup,
      particles,
      dummy,
      keyLight,
      rimLight,
      glareLight,
      width: w,
      height: h,
      dispose: () => {
        starGeo.dispose();
        starMat.dispose();
        starSideMat.dispose();
        discGeo.dispose();
        discFaceMat.dispose();
        discRimMat.dispose();
        if (faceTex) faceTex.dispose();
        pGeo.dispose();
        pMat.dispose();
        renderer.dispose();
      },
    };

    return () => {
      if (threeRef.current) {
        threeRef.current.dispose();
        threeRef.current = null;
      }
    };
  }, []);

  // Deterministic timeline render on every currentTime change
  React.useLayoutEffect(() => {
    const bundle = threeRef.current;
    const container = mountRef.current;
    if (!bundle || !container) return;

    const w = container.clientWidth || 390;
    const h = container.clientHeight || 693;
    if (w !== bundle.width || h !== bundle.height) {
      bundle.renderer.setSize(w, h, false);
      bundle.camera.aspect = w / h;
      bundle.camera.updateProjectionMatrix();
      bundle.width = w;
      bundle.height = h;
    }

    // Camera Z push-in + impact shake
    bundle.camera.position.set(
      camShakeX * 0.015,
      camShakeY * 0.015,
      8.2 - pushInU * 0.65
    );

    // 3D Starburst slam + orbital tilt (+/- 12 deg)
    const slamScale = badgeEnterU === 0 ? 0.001 : 2.35 - 1.35 * badgeSpring;
    bundle.badgeGroup.visible = t >= 0.2;
    bundle.badgeGroup.scale.setScalar(Math.max(0.001, slamScale));
    bundle.badgeGroup.position.set(0, 0.02, (1 - badgeSpring) * 3.8);

    const tiltPhase = Math.max(0, t - 0.6);
    const yaw = Math.sin(tiltPhase * 1.9) * (12 * Math.PI / 180);
    const pitch = Math.cos(tiltPhase * 1.45) * (10 * Math.PI / 180);
    const spinZ = Math.sin(tiltPhase * 0.9) * 0.06;
    bundle.badgeGroup.rotation.set(pitch, yaw, spinZ);

    // Specular glare light sweep at 2.8s
    bundle.glareLight.intensity = glareActive * 3.8;
    bundle.glareLight.position.set(-4 + glareSweepU * 8, 4 - glareSweepU * 5, 6);

    // Rim pulse
    bundle.rimLight.intensity = 5.5 + pulseInv * 5.0;

    // Update 140 burst particles (primary burst at 0.44s, secondary burst at 3.10s, final at 5.00s)
    const { particles, dummy } = bundle;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const seed = PARTICLE_SEEDS[i];
      // Pick active burst window
      let burstT = t - 0.44 - seed.delay;
      if (t >= 3.1 && i % 3 === 0) {
        burstT = t - 3.1 - seed.delay * 0.5;
      } else if (t >= 5.0 && i % 4 === 0) {
        burstT = t - 5.0 - seed.delay * 0.5;
      }

      if (burstT <= 0 || burstT > 2.2) {
        dummy.scale.setScalar(0.0001);
        dummy.position.set(0, 0, -20);
      } else {
        const life = burstT / 2.2;
        const dist = easeOutExpo(clamp01(burstT / 1.35)) * seed.speed;
        const px = Math.cos(seed.angle) * dist;
        const py = Math.sin(seed.angle) * dist - burstT * burstT * 0.35;
        const pz = Math.sin(seed.elevation + burstT) * (dist * 0.45);
        const s = seed.size * (1 - easeInOutCubic(life));

        dummy.position.set(px, py, pz);
        dummy.rotation.set(burstT * seed.spinX, burstT * seed.spinY, seed.angle);
        dummy.scale.set(s, s * 1.6, s);
      }
      dummy.updateMatrix();
      particles.setMatrixAt(i, dummy.matrix);
    }
    particles.instanceMatrix.needsUpdate = true;

    bundle.renderer.render(bundle.scene, bundle.camera);
  }, [t, badgeEnterU, badgeSpring, camShakeX, camShakeY, pushInU, glareActive, glareSweepU, pulseInv]);

  // SVG Starburst path for fallback when WebGL is unavailable
  const fallbackStarPath = React.useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i < 48; i++) {
      const r = i % 2 === 0 ? 128 : 94;
      const a = (i / 48) * Math.PI * 2;
      const x = 195 + Math.cos(a) * r;
      const y = 346 + Math.sin(a) * r;
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ') + ' Z';
  }, []);

  // Colors with optional 3.8s pulse inversion
  const bgBase = pulseInv > 0.5 ? '#FFB800' : '#08090C';
  const floodColor = pulseInv > 0.5 ? '#08090C' : '#E4002B';
  const headlineFill = pulseInv > 0.5 ? '#08090C' : '#FFFFFF';
  const headlineExtrude = pulseInv > 0.5 ? '#E4002B' : '#08090C';

  // Diagonal crimson flood polygon wipe across 390x693
  const wipeOffset = (1 - floodProgress) * 950;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: bgBase,
        userSelect: 'none',
      }}
    >
      {/* LAYER 1: Obsidian-to-Crimson Diagonal Flood & Sunburst Rays */}
      <svg
        viewBox="0 0 390 693"
        preserveAspectRatio="xMidYMid slice"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          transform: `translate(${camShakeX}px, ${camShakeY}px) scale(${stageScale})`,
          transformOrigin: '50% 50%',
        }}
      >
        <defs>
          <radialGradient id="crimsonVignette" cx="50%" cy="50%" r="68%">
            <stop offset="0%" stopColor={floodColor} stopOpacity="1" />
            <stop offset="68%" stopColor={pulseInv > 0.5 ? '#B87400' : '#96001B'} stopOpacity="0.96" />
            <stop offset="100%" stopColor="#08090C" stopOpacity="1" />
          </radialGradient>

          <linearGradient id="rayGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFE600" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#E4002B" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="glareBand" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="45%" stopColor="#FFF8D6" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#FFF8D6" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <clipPath id="floodClip">
            <polygon
              points={`${-200 + wipeOffset},-100 ${700 + wipeOffset},-100 ${450 + wipeOffset},800 ${-450 + wipeOffset},800`}
            />
          </clipPath>
        </defs>

        {/* Obsidian base */}
        <rect width="390" height="693" fill={bgBase} />

        {/* High-voltage Crimson Diagonal Flood */}
        <g clipPath="url(#floodClip)">
          <rect width="390" height="693" fill="url(#crimsonVignette)" />

          {/* Rotating Geometric Sunburst Glare Rays */}
          <g transform={`translate(195, 346) rotate(${rayRotation})`} opacity={0.42 + floodProgress * 0.35}>
            {Array.from({ length: 16 }, (_, idx) => {
              const deg = idx * 22.5;
              return (
                <polygon
                  key={idx}
                  points="0,0 520,-34 520,34"
                  fill={idx % 2 === 0 ? '#FFB800' : '#FFFFFF'}
                  opacity={idx % 2 === 0 ? 0.16 : 0.08}
                  transform={`rotate(${deg})`}
                />
              );
            })}
          </g>

          {/* Subtle diagonal speed stripes */}
          <g opacity="0.16">
            {[-120, 40, 200, 360, 520].map((yPos, idx) => (
              <rect
                key={idx}
                x="-80"
                y={yPos}
                width="580"
                height="10"
                fill="#08090C"
                transform={`rotate(-14 195 ${yPos})`}
              />
            ))}
          </g>
        </g>

        {/* Expanding Concentric Shockwave Rings */}
        {rings.map((ring, idx) => {
          const u = clamp01((t - ring.start) / ring.dur);
          if (u <= 0 || u >= 1) return null;
          const r = 36 + easeOutExpo(u) * ring.maxR;
          const op = (1 - easeOutCubic(u)) * 0.92;
          return (
            <circle
              key={idx}
              cx="195"
              cy="346"
              r={r}
              fill="none"
              stroke={ring.color}
              strokeWidth={ring.width * (1 - u * 0.65)}
              opacity={op}
            />
          );
        })}
      </svg>

      {/* LAYER 2: Three.js 3D Extruded Starburst Badge + 140 Burst Particles */}
      <div
        ref={mountRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          transform: `translate(${camShakeX}px, ${camShakeY}px)`,
        }}
      />

      {/* Graceful SVG Fallback if WebGL / window.THREE is unavailable */}
      {!webglReady && (
        <svg
          viewBox="0 0 390 693"
          preserveAspectRatio="xMidYMid slice"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            transform: `translate(${camShakeX}px, ${camShakeY}px) scale(${stageScale})`,
          }}
        >
          {badgeOpacity > 0 && (
            <g
              transform={`translate(195, 346) scale(${badgeEnterU === 0 ? 0.01 : 2.35 - 1.35 * badgeSpring}) translate(-195, -346)`}
              opacity={badgeOpacity}
            >
              <path d={fallbackStarPath} fill="#9A6200" transform="translate(0, 12)" />
              <path d={fallbackStarPath} fill="#FFB800" stroke="#FFF6C4" strokeWidth="3" />
              <circle cx="195" cy="346" r="88" fill="#0B0B10" stroke="#FFE600" strokeWidth="5" />
              <text
                x="195"
                y="344"
                textAnchor="middle"
                fill="#FFE600"
                fontSize="58"
                fontWeight="900"
                fontFamily="Anton, Impact, 'Arial Black', sans-serif"
              >
                50%
              </text>
              <rect x="150" y="366" width="90" height="30" rx="6" fill="#E4002B" stroke="#FFE600" strokeWidth="2" />
              <text
                x="195"
                y="388"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="22"
                fontWeight="900"
                fontFamily="Anton, Impact, 'Arial Black', sans-serif"
              >
                OFF
              </text>
            </g>
          )}
        </svg>
      )}

      {/* LAYER 3: Diagonal Marquee Ticker Strips, Slam Typography & Specular Glare */}
      <svg
        viewBox="0 0 390 693"
        preserveAspectRatio="xMidYMid slice"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          transform: `translate(${camShakeX}px, ${camShakeY}px) scale(${stageScale})`,
          transformOrigin: '50% 50%',
        }}
      >
        {/* Top Diagonal Marquee Ticker Strip (-14 deg) */}
        <g
          transform={`translate(${(1 - tickerEnter) * -460}, 0) rotate(-14 195 62)`}
          opacity={tickerEnter}
        >
          <rect x="-120" y="42" width="660" height="38" fill="#08090C" stroke="#FFB800" strokeWidth="2.5" />
          <text
            x={-280 + tickerScroll}
            y="68"
            fill="#FFB800"
            fontSize="20"
            fontWeight="900"
            letterSpacing="3"
            fontFamily="Anton, Impact, 'Arial Black', sans-serif"
          >
            FLASH DROP • 50% OFF • LIMITED RELEASE • FLASH DROP • 50% OFF • LIMITED RELEASE •
          </text>
        </g>

        {/* Bottom Diagonal Marquee Ticker Strip (-14 deg, counter-scrolling) */}
        <g
          transform={`translate(${(1 - tickerEnter) * 460}, 0) rotate(-14 195 630)`}
          opacity={tickerEnter}
        >
          <rect x="-120" y="610" width="660" height="38" fill="#FFB800" stroke="#08090C" strokeWidth="2.5" />
          <text
            x={-20 - tickerScroll}
            y="636"
            fill="#08090C"
            fontSize="20"
            fontWeight="900"
            letterSpacing="3"
            fontFamily="Anton, Impact, 'Arial Black', sans-serif"
          >
            FLASH DROP • 50% OFF • LIMITED RELEASE • FLASH DROP • 50% OFF • LIMITED RELEASE •
          </text>
        </g>

        {/* Heavy Slam Headline Typography: "FLASH" */}
        {flashOpacity > 0 && (
          <g
            transform={`translate(195, 165) scale(${flashScale}) translate(-195, -165)`}
            opacity={flashOpacity}
          >
            <text
              x="202"
              y="182"
              textAnchor="middle"
              fill={headlineExtrude}
              fontSize="86"
              fontWeight="900"
              letterSpacing="4"
              fontFamily="Anton, Impact, 'Arial Black', sans-serif"
            >
              FLASH
            </text>
            <text
              x="195"
              y="175"
              textAnchor="middle"
              fill={headlineFill}
              stroke="#08090C"
              strokeWidth="3"
              fontSize="86"
              fontWeight="900"
              letterSpacing="4"
              fontFamily="Anton, Impact, 'Arial Black', sans-serif"
            >
              FLASH
            </text>
          </g>
        )}

        {/* Heavy Slam Headline Typography: "DROP" */}
        {dropOpacity > 0 && (
          <g
            transform={`translate(195, 545) scale(${dropScale}) translate(-195, -545)`}
            opacity={dropOpacity}
          >
            <text
              x="202"
              y="562"
              textAnchor="middle"
              fill={headlineExtrude}
              fontSize="86"
              fontWeight="900"
              letterSpacing="4"
              fontFamily="Anton, Impact, 'Arial Black', sans-serif"
            >
              DROP
            </text>
            <text
              x="195"
              y="555"
              textAnchor="middle"
              fill="#FFE600"
              stroke="#08090C"
              strokeWidth="3"
              fontSize="86"
              fontWeight="900"
              letterSpacing="4"
              fontFamily="Anton, Impact, 'Arial Black', sans-serif"
            >
              DROP
            </text>
          </g>
        )}

        {/* Active Diagonal Caustic Glare Band Sweep at 2.8s */}
        {glareActive > 0.01 && (
          <rect
            x={glareX}
            y="-120"
            width="130"
            height="950"
            fill="url(#glareBand)"
            opacity={glareActive * 0.85}
            transform="rotate(24 195 346)"
          />
        )}
      </svg>
    </div>
  );
}