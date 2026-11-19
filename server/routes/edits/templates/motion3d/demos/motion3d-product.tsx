import React from 'react';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function easeOutCubic(x: number): number {
  const t = clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(x: number): number {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function springOvershoot(x: number): number {
  const t = clamp(x, 0, 1);
  if (t === 0) return 0;
  if (t === 1) return 1;
  const c4 = (2 * Math.PI) / 3.2;
  return 1 + Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * c4);
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function createTubLabelTexture(THREE: any): any {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Matte obsidian wrap background
  const bgGrad = ctx.createLinearGradient(0, 0, 1024, 512);
  bgGrad.addColorStop(0, '#090B0F');
  bgGrad.addColorStop(0.5, '#11151E');
  bgGrad.addColorStop(1, '#08090C');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle horizontal brushed micro-lines
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 512; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Top & bottom electric volt lime trim bands
  ctx.fillStyle = '#CCFF00';
  ctx.fillRect(0, 26, 1024, 7);
  ctx.fillRect(0, 479, 1024, 7);

  // Diagonal tech stripes on front-left & front-right of label
  ctx.save();
  ctx.fillStyle = 'rgba(204, 255, 0, 0.14)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    const xBase = 170 + i * 24;
    ctx.moveTo(xBase, 70);
    ctx.lineTo(xBase + 12, 70);
    ctx.lineTo(xBase - 36, 442);
    ctx.lineTo(xBase - 48, 442);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Center front face (u = 0.5 -> x = 512)
  const cx = 512;

  // Metallic lightning / volt emblem above brand name
  ctx.save();
  ctx.fillStyle = '#CCFF00';
  ctx.beginPath();
  ctx.moveTo(cx + 8, 86);
  ctx.lineTo(cx - 18, 134);
  ctx.lineTo(cx + 2, 134);
  ctx.lineTo(cx - 10, 174);
  ctx.lineTo(cx + 22, 122);
  ctx.lineTo(cx + 1, 122);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // VOLT wordmark
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 108px Inter, Arial, sans-serif';
  const titleGrad = ctx.createLinearGradient(cx - 160, 190, cx + 160, 265);
  titleGrad.addColorStop(0, '#FFFFFF');
  titleGrad.addColorStop(0.55, '#F8FAFC');
  titleGrad.addColorStop(1, '#CCFF00');
  ctx.fillStyle = titleGrad;
  ctx.fillText('VOLT', cx, 232);

  // WHEY PROTEIN ISOLATE subtitle
  ctx.fillStyle = '#CCFF00';
  ctx.font = '800 24px Inter, Arial, sans-serif';
  ctx.fillText('WHEY PROTEIN ISOLATE', cx, 304);

  // Divider bar
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(cx - 135, 332, 270, 2);

  // 2KG pill badge on label
  ctx.fillStyle = '#CCFF00';
  ctx.beginPath();
  ctx.roundRect(cx - 58, 356, 116, 44, 6);
  ctx.fill();

  ctx.fillStyle = '#08090C';
  ctx.font = '900 26px Inter, Arial, sans-serif';
  ctx.fillText('2KG', cx, 379);

  // Subtle side spec marks
  ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.font = '700 15px Inter, Arial, sans-serif';
  ctx.fillText('ULTRA-PURE MICROFILTERED', cx, 428);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createSparkTexture(THREE: any): any {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(204,255,0,0.95)');
  g.addColorStop(0.65, 'rgba(204,255,0,0.28)');
  g.addColorStop(1, 'rgba(204,255,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = clamp(currentTime, 0, 6);
  const mountRef = React.useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = React.useState<boolean>(true);

  const engineRef = React.useRef<{
    THREE: any;
    renderer: any;
    scene: any;
    camera: any;
    tubGroup: any;
    scoopGroup: any;
    rimLeft: any;
    rimRight: any;
    keyLight: any;
    underGlowLight: any;
    sparkGeo: any;
    sparkMat: any;
    sparkSeeds: Array<{
      angle0: number;
      radius: number;
      y0: number;
      speedY: number;
      speedAng: number;
      phase: number;
      isLime: boolean;
    }>;
    disposables: Array<{ dispose?: () => void }>;
  } | null>(null);

  // Initialize Three.js scene once
  React.useEffect(() => {
    const container = mountRef.current;
    const THREE = typeof window !== 'undefined' ? (window as any).THREE : null;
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

    const width = container.clientWidth || 390;
    const height = container.clientHeight || 693;
    renderer.setPixelRatio(Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2));
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(0, 0.25, 6.2);

    const disposables: Array<{ dispose?: () => void }> = [];

    // Studio Lighting Rig
    const ambient = new THREE.AmbientLight(0x161b26, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff3e0, 2.2);
    keyLight.position.set(1.8, 3.6, 4.2);
    scene.add(keyLight);

    // Anisotropic-style twin electric volt lime rim lights
    const rimLeft = new THREE.SpotLight(0xccff00, 14, 14, Math.PI / 3.4, 0.55, 1.2);
    rimLeft.position.set(-3.2, 1.4, -1.5);
    scene.add(rimLeft);

    const rimRight = new THREE.SpotLight(0xccff00, 14, 14, Math.PI / 3.4, 0.55, 1.2);
    rimRight.position.set(3.2, 0.9, -1.6);
    scene.add(rimRight);

    const underGlowLight = new THREE.PointLight(0xccff00, 2.5, 6);
    underGlowLight.position.set(0, -1.9, 0.6);
    scene.add(underGlowLight);

    const fillCyan = new THREE.PointLight(0x00f0ff, 1.1, 8);
    fillCyan.position.set(-2.5, -0.8, 2.5);
    scene.add(fillCyan);

    // Hero 2kg Matte Obsidian Cylindrical Tub
    const tubGroup = new THREE.Group();
    scene.add(tubGroup);

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x0b0d12,
      roughness: 0.52,
      metalness: 0.35,
    });
    const lidMat = new THREE.MeshStandardMaterial({
      color: 0x10131a,
      roughness: 0.36,
      metalness: 0.58,
    });
    const limeTrimMat = new THREE.MeshStandardMaterial({
      color: 0xccff00,
      emissive: 0x668800,
      emissiveIntensity: 0.45,
      roughness: 0.24,
      metalness: 0.72,
    });
    disposables.push(obsidianMat, lidMat, limeTrimMat);

    // Main cylinder body
    const bodyGeo = new THREE.CylinderGeometry(0.98, 0.98, 2.28, 64);
    const bodyMesh = new THREE.Mesh(bodyGeo, obsidianMat);
    tubGroup.add(bodyMesh);
    disposables.push(bodyGeo);

    // Label wrap cylinder
    const labelTex = createTubLabelTexture(THREE);
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.38,
      metalness: 0.38,
    });
    const labelGeo = new THREE.CylinderGeometry(0.992, 0.992, 1.82, 64, 1, true);
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.y = -0.04;
    // Rotate so u=0.5 faces +Z camera
    labelMesh.rotation.y = -Math.PI / 2;
    tubGroup.add(labelMesh);
    disposables.push(labelGeo, labelMat);
    if (labelTex) disposables.push(labelTex);

    // Bottom beveled base & lime ring
    const baseGeo = new THREE.CylinderGeometry(0.98, 0.92, 0.14, 64);
    const baseMesh = new THREE.Mesh(baseGeo, obsidianMat);
    baseMesh.position.y = -1.21;
    tubGroup.add(baseMesh);
    disposables.push(baseGeo);

    const baseRingGeo = new THREE.TorusGeometry(0.97, 0.016, 12, 64);
    const baseRingMesh = new THREE.Mesh(baseRingGeo, limeTrimMat);
    baseRingMesh.rotation.x = Math.PI / 2;
    baseRingMesh.position.y = -1.12;
    tubGroup.add(baseRingMesh);
    disposables.push(baseRingGeo);

    // Shoulder neck + metallic lime collar
    const neckGeo = new THREE.CylinderGeometry(0.89, 0.98, 0.14, 64);
    const neckMesh = new THREE.Mesh(neckGeo, obsidianMat);
    neckMesh.position.y = 1.21;
    tubGroup.add(neckMesh);
    disposables.push(neckGeo);

    const neckRingGeo = new THREE.TorusGeometry(0.93, 0.016, 12, 64);
    const neckRingMesh = new THREE.Mesh(neckRingGeo, limeTrimMat);
    neckRingMesh.rotation.x = Math.PI / 2;
    neckRingMesh.position.y = 1.24;
    tubGroup.add(neckRingMesh);
    disposables.push(neckRingGeo);

    // Ribbed Screw Lid
    const lidCoreGeo = new THREE.CylinderGeometry(0.95, 0.96, 0.34, 64);
    const lidCoreMesh = new THREE.Mesh(lidCoreGeo, lidMat);
    lidCoreMesh.position.y = 1.43;
    tubGroup.add(lidCoreMesh);
    disposables.push(lidCoreGeo);

    const lidTopGeo = new THREE.CylinderGeometry(0.88, 0.95, 0.06, 64);
    const lidTopMesh = new THREE.Mesh(lidTopGeo, lidMat);
    lidTopMesh.position.y = 1.63;
    tubGroup.add(lidTopMesh);
    disposables.push(lidTopGeo);

    // 32 knurled vertical ribs around the lid
    const ribGeo = new THREE.BoxGeometry(0.032, 0.28, 0.045);
    disposables.push(ribGeo);
    const ribCount = 32;
    for (let i = 0; i < ribCount; i++) {
      const a = (i / ribCount) * Math.PI * 2;
      const rib = new THREE.Mesh(ribGeo, lidMat);
      rib.position.set(Math.sin(a) * 0.955, 1.43, Math.cos(a) * 0.955);
      rib.rotation.y = a;
      tubGroup.add(rib);
    }

    // Orbiting Brushed Chrome Scoop
    const scoopGroup = new THREE.Group();
    scene.add(scoopGroup);

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.92,
      roughness: 0.16,
    });
    const darkRecessMat = new THREE.MeshStandardMaterial({
      color: 0x1a202c,
      metalness: 0.75,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });
    disposables.push(chromeMat, darkRecessMat);

    const scoopCupGeo = new THREE.CylinderGeometry(0.22, 0.19, 0.32, 32, 1, true);
    const scoopCup = new THREE.Mesh(scoopCupGeo, chromeMat);
    scoopGroup.add(scoopCup);

    const scoopInnerGeo = new THREE.CylinderGeometry(0.205, 0.175, 0.31, 32, 1, true);
    const scoopInner = new THREE.Mesh(scoopInnerGeo, darkRecessMat);
    scoopGroup.add(scoopInner);

    const scoopBottomGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.025, 32);
    const scoopBottom = new THREE.Mesh(scoopBottomGeo, chromeMat);
    scoopBottom.position.y = -0.155;
    scoopGroup.add(scoopBottom);

    const scoopRimGeo = new THREE.TorusGeometry(0.212, 0.015, 12, 32);
    const scoopRim = new THREE.Mesh(scoopRimGeo, chromeMat);
    scoopRim.rotation.x = Math.PI / 2;
    scoopRim.position.y = 0.16;
    scoopGroup.add(scoopRim);

    const handleGeo = new THREE.BoxGeometry(0.08, 0.026, 0.56);
    const handleMesh = new THREE.Mesh(handleGeo, chromeMat);
    handleMesh.position.set(0, 0.12, 0.44);
    handleMesh.rotation.x = -0.12;
    scoopGroup.add(handleMesh);

    const handleTipGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.026, 16);
    const handleTip = new THREE.Mesh(handleTipGeo, chromeMat);
    handleTip.position.set(0, 0.153, 0.72);
    scoopGroup.add(handleTip);

    disposables.push(scoopCupGeo, scoopInnerGeo, scoopBottomGeo, scoopRimGeo, handleGeo, handleTipGeo);

    // 140 Floating Protein Spark Particles
    const particleCount = 140;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const sparkSeeds: Array<{
      angle0: number;
      radius: number;
      y0: number;
      speedY: number;
      speedAng: number;
      phase: number;
      isLime: boolean;
    }> = [];

    for (let i = 0; i < particleCount; i++) {
      const isLime = hash01(i * 3.1 + 1) > 0.28;
      sparkSeeds.push({
        angle0: hash01(i * 7.3 + 2) * Math.PI * 2,
        radius: 1.15 + hash01(i * 11.7 + 3) * 1.45,
        y0: -2.1 + hash01(i * 17.9 + 4) * 4.2,
        speedY: 0.32 + hash01(i * 23.1 + 5) * 0.52,
        speedAng: (0.45 + hash01(i * 29.3 + 6) * 0.65) * (i % 2 === 0 ? 1 : -0.6),
        phase: hash01(i * 31.7 + 7) * Math.PI * 2,
        isLime,
      });

      if (isLime) {
        colors[i * 3] = 0.8;
        colors[i * 3 + 1] = 1.0;
        colors[i * 3 + 2] = 0.0;
      } else {
        colors[i * 3] = 1.0;
        colors[i * 3 + 1] = 1.0;
        colors[i * 3 + 2] = 1.0;
      }
    }

    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const sparkTex = createSparkTexture(THREE);
    const sparkMat = new THREE.PointsMaterial({
      size: 0.14,
      map: sparkTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const sparks = new THREE.Points(sparkGeo, sparkMat);
    scene.add(sparks);
    disposables.push(sparkGeo, sparkMat);
    if (sparkTex) disposables.push(sparkTex);

    engineRef.current = {
      THREE,
      renderer,
      scene,
      camera,
      tubGroup,
      scoopGroup,
      rimLeft,
      rimRight,
      keyLight,
      underGlowLight,
      sparkGeo,
      sparkMat,
      sparkSeeds,
      disposables,
    };
    setWebglReady(true);

    return () => {
      if (engineRef.current) {
        for (const d of engineRef.current.disposables) {
          d?.dispose?.();
        }
        engineRef.current.renderer?.dispose?.();
        engineRef.current = null;
      }
    };
  }, []);

  // Deterministic timeline render on every currentTime update
  React.useLayoutEffect(() => {
    const eng = engineRef.current;
    const container = mountRef.current;
    if (!eng || !container) return;

    const w = container.clientWidth || 390;
    const h = container.clientHeight || 693;
    if (eng.camera.aspect !== w / h) {
      eng.camera.aspect = w / h;
      eng.camera.updateProjectionMatrix();
      eng.renderer.setSize(w, h, false);
    }

    // Phase 1 (0.0s - 1.1s): Spring entrance + rim light ignition
    const enterP = clamp(t / 1.1, 0, 1);
    const enterSpring = springOvershoot(enterP);
    const tubScale = 0.78 + 0.22 * enterSpring;
    const enterY = -1.35 * (1 - easeOutCubic(enterP));

    // Phase 2 & 3 continuous levitation & yaw
    const levitateY = Math.sin(t * 1.55) * 0.075 * easeOutCubic(clamp((t - 0.5) / 0.8, 0, 1));
    eng.tubGroup.position.set(0, enterY + levitateY - 0.05, 0);
    eng.tubGroup.scale.set(tubScale, tubScale, tubScale);

    // Subtle heroic yaw & tilt so label stays prominent while catching rim lights
    eng.tubGroup.rotation.y = -0.32 * (1 - easeOutCubic(enterP)) + Math.sin(t * 0.72) * 0.28;
    eng.tubGroup.rotation.x = 0.08 + Math.cos(t * 0.9) * 0.04;
    eng.tubGroup.rotation.z = Math.sin(t * 0.65) * 0.035;

    // Anisotropic rim light ignition & Phase 3 peak
    const rimIgnite = easeOutCubic(clamp(t / 0.85, 0, 1));
    const phase3Peak = 1 + 0.35 * easeInOutCubic(clamp((t - 4.8) / 1.1, 0, 1));
    const rimPulse = 1 + 0.14 * Math.sin(t * 2.8);
    eng.rimLeft.intensity = 15 * rimIgnite * phase3Peak * rimPulse;
    eng.rimRight.intensity = 14 * rimIgnite * phase3Peak * (1 + 0.14 * Math.cos(t * 2.8));
    eng.underGlowLight.intensity = 2.6 * rimIgnite * phase3Peak;
    eng.keyLight.intensity = 2.1 + 0.3 * rimIgnite;

    // Orbiting brushed chrome scoop (starts emerging at 0.35s, orbits 360+ deg)
    const scoopReveal = easeOutCubic(clamp((t - 0.35) / 0.65, 0, 1));
    const orbitAngle = -2.1 + t * 1.18;
    const rx = 1.62;
    const rz = 1.52;
    const sx = Math.cos(orbitAngle) * rx;
    const sz = Math.sin(orbitAngle) * rz;
    const sy = 0.25 + Math.sin(orbitAngle * 1.0 + 0.5) * 0.42;

    eng.scoopGroup.position.set(sx, sy, sz);
    eng.scoopGroup.scale.setScalar(0.95 * scoopReveal);
    eng.scoopGroup.rotation.set(
      0.38 + Math.sin(t * 1.9) * 0.18,
      -orbitAngle + Math.PI * 0.35,
      -0.32 + Math.cos(t * 1.6) * 0.15
    );

    // 140 Helical Protein Spark Particles
    const posAttr = eng.sparkGeo.getAttribute('position');
    const arr = posAttr.array as Float32Array;
    const particleSpread = easeOutCubic(clamp((t - 0.15) / 0.9, 0, 1));
    const slowDriftFactor = 1 - 0.25 * easeInOutCubic(clamp((t - 4.9) / 1.1, 0, 1));

    for (let i = 0; i < eng.sparkSeeds.length; i++) {
      const s = eng.sparkSeeds[i];
      const ang = s.angle0 + t * s.speedAng * slowDriftFactor;
      const rad = s.radius * (0.65 + 0.35 * particleSpread) + Math.sin(t * 1.4 + s.phase) * 0.12;
      const rawY = s.y0 + t * s.speedY * slowDriftFactor;
      // Wrap vertically between -2.2 and +2.2 deterministically
      const wrappedY = ((((rawY + 2.2) % 4.4) + 4.4) % 4.4) - 2.2;

      arr[i * 3] = Math.cos(ang) * rad;
      arr[i * 3 + 1] = wrappedY;
      arr[i * 3 + 2] = Math.sin(ang) * rad;
    }
    posAttr.needsUpdate = true;
    eng.sparkMat.opacity = 0.88 * particleSpread;

    // Continuous auto-zoom-in camera push (0s -> 6s)
    const camZoom = easeInOutCubic(t / 6);
    eng.camera.position.z = 6.55 - camZoom * 0.82;
    eng.camera.position.y = 0.28 - camZoom * 0.14;
    eng.camera.lookAt(0, -0.02, 0);

    eng.renderer.render(eng.scene, eng.camera);
  }, [t]);

  // Background sunburst rotation & glow
  const sunburstRot = t * 14;
  const sunburstOpacity = 0.16 + 0.1 * easeOutCubic(clamp(t / 1.2, 0, 1));
  const floorGlowScale = 0.72 + 0.28 * easeOutCubic(clamp(t / 1.0, 0, 1)) + 0.04 * Math.sin(t * 2.4);

  // 30G PROTEIN metallic shield badge snap-in at 2.2s
  const badgeP = clamp((t - 2.2) / 0.55, 0, 1);
  const badgeSpring = badgeP > 0 ? springOvershoot(badgeP) : 0;
  const badgeOpacity = clamp(badgeP * 3.2, 0, 1);
  const badgeScale = 0.55 + 0.45 * badgeSpring;
  const badgeTranslateY = (1 - badgeSpring) * 26;

  // Specular glare sweep across the 30G badge (2.55s -> 3.35s)
  const glareP = clamp((t - 2.55) / 0.8, 0, 1);
  const glareX = -120 + glareP * 280;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: 'radial-gradient(circle at 50% 42%, #151924 0%, #0B0D12 52%, #08090C 100%)',
        userSelect: 'none',
      }}
    >
      {/* Layer 1: Dark-Lime Rotating Sunburst Glare Rays & Volumetric Studio Backdrop */}
      <svg
        viewBox="0 0 390 693"
        preserveAspectRatio="xMidYMid slice"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <radialGradient id="voltCenterGlow" cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor="#CCFF00" stopOpacity="0.24" />
            <stop offset="45%" stopColor="#CCFF00" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#08090C" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="floorReflect" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#CCFF00" stopOpacity="0.42" />
            <stop offset="48%" stopColor="#00F0FF" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#08090C" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Volumetric center spotlight */}
        <circle cx="195" cy="318" r="260" fill="url(#voltCenterGlow)" />

        {/* Rotating sunburst glare rays */}
        <g
          transform={`translate(195, 318) rotate(${sunburstRot})`}
          opacity={sunburstOpacity}
        >
          {Array.from({ length: 16 }).map((_, idx) => {
            const angle = idx * 22.5;
            return (
              <polygon
                key={idx}
                points="0,0 -14,-340 14,-340"
                fill={idx % 2 === 0 ? '#CCFF00' : '#F8FAFC'}
                opacity={idx % 2 === 0 ? 0.22 : 0.08}
                transform={`rotate(${angle})`}
              />
            );
          })}
        </g>

        {/* Reflective wet-look studio floor ellipse */}
        <g transform={`translate(195, 512) scale(${floorGlowScale}, 1)`}>
          <ellipse cx="0" cy="0" rx="148" ry="30" fill="url(#floorReflect)" />
          <ellipse
            cx="0"
            cy="0"
            rx="106"
            ry="16"
            fill="none"
            stroke="#CCFF00"
            strokeOpacity="0.32"
            strokeWidth="1.2"
          />
        </g>
      </svg>

      {/* Layer 2: Three.js 3D Product Stage */}
      <div
        ref={mountRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          zIndex: 2,
          pointerEvents: 'none',
        }}
      />

      {/* Graceful Deterministic SVG Fallback if WebGL is unavailable */}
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
          <defs>
            <linearGradient id="fbTub" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#CCFF00" />
              <stop offset="8%" stopColor="#141822" />
              <stop offset="50%" stopColor="#0C0E14" />
              <stop offset="92%" stopColor="#141822" />
              <stop offset="100%" stopColor="#CCFF00" />
            </linearGradient>
          </defs>
          <g transform={`translate(195, ${330 + Math.sin(t * 1.5) * 8})`}>
            <rect x="-78" y="-100" width="156" height="210" rx="16" fill="url(#fbTub)" stroke="#CCFF00" strokeWidth="2" />
            <rect x="-74" y="-128" width="148" height="32" rx="8" fill="#11151E" stroke="#CCFF00" strokeWidth="1.5" />
            <text x="0" y="-10" textAnchor="middle" fill="#FFFFFF" fontSize="34" fontWeight="900" fontFamily="Inter, sans-serif">
              VOLT
            </text>
            <text x="0" y="18" textAnchor="middle" fill="#CCFF00" fontSize="11" fontWeight="800" fontFamily="Inter, sans-serif">
              WHEY PROTEIN ISOLATE
            </text>
            <rect x="-28" y="38" width="56" height="22" rx="4" fill="#CCFF00" />
            <text x="0" y="53" textAnchor="middle" fill="#08090C" fontSize="13" fontWeight="900" fontFamily="Inter, sans-serif">
              2KG
            </text>
          </g>
        </svg>
      )}

      {/* Layer 3: Foreground 30G PROTEIN Metallic Shield Badge (snaps in at 2.2s) */}
      {badgeOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            right: '7%',
            bottom: '13%',
            zIndex: 4,
            opacity: badgeOpacity,
            transform: `translateY(${badgeTranslateY}px) scale(${badgeScale})`,
            transformOrigin: 'center center',
            pointerEvents: 'none',
            filter: 'drop-shadow(0 12px 24px rgba(0,0,0,0.75)) drop-shadow(0 0 14px rgba(204,255,0,0.28))',
          }}
        >
          <svg width="136" height="92" viewBox="0 0 136 92">
            <defs>
              <linearGradient id="shieldBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1B202C" />
                <stop offset="55%" stopColor="#0D1017" />
                <stop offset="100%" stopColor="#08090C" />
              </linearGradient>
              <linearGradient id="shieldBorder" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#CCFF00" />
                <stop offset="50%" stopColor="#F8FAFC" />
                <stop offset="100%" stopColor="#CCFF00" />
              </linearGradient>
              <clipPath id="shieldClip">
                <polygon points="12,4 132,4 124,72 68,88 4,72" />
              </clipPath>
            </defs>

            <polygon
              points="12,4 132,4 124,72 68,88 4,72"
              fill="url(#shieldBg)"
              stroke="url(#shieldBorder)"
              strokeWidth="2.4"
            />

            {/* Diagonal specular sheen sweep */}
            <g clipPath="url(#shieldClip)">
              <polygon
                points={`${glareX},0 ${glareX + 34},0 ${glareX - 10},92 ${glareX - 44},92`}
                fill="rgba(255,255,255,0.34)"
              />
            </g>

            <text
              x="68"
              y="39"
              textAnchor="middle"
              fill="#CCFF00"
              fontSize="28"
              fontWeight="900"
              fontFamily="Inter, Arial, sans-serif"
              letterSpacing="0.5"
            >
              30G
            </text>
            <text
              x="68"
              y="60"
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="12"
              fontWeight="800"
              fontFamily="Inter, Arial, sans-serif"
              letterSpacing="2.2"
            >
              PROTEIN
            </text>
          </svg>
        </div>
      )}
    </div>
  );
}