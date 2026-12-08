"use client";

import React, { useEffect, useLayoutEffect, useRef } from "react";
// @ts-ignore three ships without bundled types in this project
import * as THREE from "three";
import type { TalkingPointAnimation } from "./editTableTypes";

export function isThreeJsTemplate(template: string): boolean {
  return template.startsWith("three_");
}

function detHash(i: number): number {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function easeOutCubic(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - u, 3);
}

function easeOutBack(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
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

/**
 * Procedural PMREMGenerator studio softbox environment (from threejs-motion-craft skill)
 * so brushed titanium, champagne gold, and neon chrome reflect crisp highlights with zero network requests.
 */
function buildStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const envCanvas = document.createElement("canvas");
  envCanvas.width = 512;
  envCanvas.height = 256;
  const ctx = envCanvas.getContext("2d")!;

  const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
  baseGrad.addColorStop(0, "#243046");
  baseGrad.addColorStop(0.5, "#0B101B");
  baseGrad.addColorStop(1, "#05070B");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 256);

  const keyBox = ctx.createRadialGradient(256, 38, 6, 256, 38, 155);
  keyBox.addColorStop(0, "#FFFFFF");
  keyBox.addColorStop(0.38, "rgba(242,248,255,0.8)");
  keyBox.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = keyBox;
  ctx.fillRect(0, 0, 512, 165);

  const leftRim = ctx.createRadialGradient(88, 128, 8, 88, 128, 112);
  leftRim.addColorStop(0, "#D5FF40");
  leftRim.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = leftRim;
  ctx.fillRect(0, 18, 220, 220);

  const rightRim = ctx.createRadialGradient(424, 132, 8, 424, 132, 112);
  rightRim.addColorStop(0, "#00FF87");
  rightRim.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = rightRim;
  ctx.fillRect(296, 18, 216, 220);

  const equirectTex = new THREE.CanvasTexture(envCanvas);
  equirectTex.mapping = THREE.EquirectangularReflectionMapping;
  equirectTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirectTex);
  equirectTex.dispose();
  pmrem.dispose();
  return envRT;
}

function buildLabelTexture(headline: string, metric: string, accent = "#D5FF40"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;

  g.fillStyle = "#10141F";
  g.fillRect(0, 0, 512, 256);

  g.strokeStyle = accent;
  g.lineWidth = 8;
  g.strokeRect(14, 14, 484, 228);

  g.fillStyle = accent;
  g.font = "900 58px Inter, Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText((metric || "KEY").slice(0, 10), 256, 86);

  const cleanTitle = (headline || "KEY POINT").slice(0, 30);
  const titleFontSize = cleanTitle.length > 22 ? 26 : cleanTitle.length > 15 ? 30 : 35;
  g.fillStyle = "#FFFFFF";
  g.font = `800 ${titleFontSize}px Inter, Arial, sans-serif`;
  g.fillText(cleanTitle, 256, 168, 456);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface EditTableThreeOverlayProps {
  anim: TalkingPointAnimation;
  playheadSec: number;
}

export default function EditTableThreeOverlay({ anim, playheadSec }: EditTableThreeOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    root: THREE.Group;
    bars: THREE.Mesh[];
    ringA?: THREE.Mesh;
    ringB?: THREE.Mesh;
    card?: THREE.Mesh;
    envRT: THREE.WebGLRenderTarget;
    disposables: Array<{ dispose: () => void }>;
  } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    renderer.setSize(420, 300, false);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    const scene = new THREE.Scene();
    const envRT = buildStudioEnvironment(renderer);
    scene.environment = envRT.texture;

    const camera = new THREE.PerspectiveCamera(36, 420 / 300, 0.1, 100);
    camera.position.set(0, 0.15, 5.4);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xd5ff40, 3.2, 14);
    rimLight.position.set(-3, 2, 3);
    scene.add(rimLight);

    const root = new THREE.Group();
    scene.add(root);

    const disposables: Array<{ dispose: () => void }> = [];
    const bars: THREE.Mesh[] = [];
    let ringA: THREE.Mesh | undefined;
    let ringB: THREE.Mesh | undefined;
    let card: THREE.Mesh | undefined;

    const titaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0x222836,
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.7,
      clearcoatRoughness: 0.15,
    });
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4c95d,
      metalness: 0.95,
      roughness: 0.18,
      clearcoat: 0.8,
    });
    const limeMat = new THREE.MeshPhysicalMaterial({
      color: 0xd5ff40,
      metalness: 0.55,
      roughness: 0.2,
      emissive: new THREE.Color(0xd5ff40),
      emissiveIntensity: 0.24,
    });
    disposables.push(titaniumMat, goldMat, limeMat);

    if (anim.template === "three_3d_bars") {
      const heights = [0.85, 1.3, 1.75, 2.35];
      heights.forEach((h, i) => {
        const geo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.52, h, 0.1), {
          depth: 0.42,
          bevelEnabled: true,
          bevelSegments: 4,
          steps: 1,
          bevelSize: 0.04,
          bevelThickness: 0.04,
        });
        geo.translate(0, h / 2 - 1.15, -0.21);
        const mesh = new THREE.Mesh(geo, i === 3 ? limeMat : titaniumMat);
        mesh.position.x = (i - 1.5) * 0.74;
        root.add(mesh);
        bars.push(mesh);
        disposables.push(geo);
      });
    } else if (anim.template === "three_gold_badge") {
      const coinShape = new THREE.Shape();
      coinShape.absarc(0, 0, 1.15, 0, Math.PI * 2, false);
      const coinGeo = new THREE.ExtrudeGeometry(coinShape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelSegments: 6,
        steps: 1,
        bevelSize: 0.06,
        bevelThickness: 0.06,
      });
      coinGeo.center();
      card = new THREE.Mesh(coinGeo, goldMat);
      root.add(card);

      const torusGeo = new THREE.TorusGeometry(1.52, 0.045, 16, 64);
      ringA = new THREE.Mesh(torusGeo, limeMat);
      root.add(ringA);
      disposables.push(coinGeo, torusGeo);
    } else if (anim.template === "three_orbit_rings") {
      const coreGeo = new THREE.IcosahedronGeometry(0.72, 2);
      card = new THREE.Mesh(coreGeo, goldMat);
      root.add(card);

      const t1 = new THREE.TorusGeometry(1.32, 0.05, 16, 64);
      const t2 = new THREE.TorusGeometry(1.62, 0.038, 16, 64);
      ringA = new THREE.Mesh(t1, limeMat);
      ringB = new THREE.Mesh(t2, titaniumMat);
      root.add(ringA, ringB);

      const pGeo = new THREE.SphereGeometry(0.045, 8, 8);
      for (let i = 0; i < 14; i++) {
        const p = new THREE.Mesh(pGeo, i % 2 === 0 ? limeMat : goldMat);
        const ang = (i / 14) * Math.PI * 2;
        const rad = 1.8 + detHash(i) * 0.35;
        p.position.set(Math.cos(ang) * rad, (detHash(i + 20) - 0.5) * 1.1, Math.sin(ang) * rad * 0.5);
        root.add(p);
      }
      disposables.push(coreGeo, t1, t2, pGeo);
    } else {
      // three_titanium_card
      const cardGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(2.9, 1.55, 0.22), {
        depth: 0.18,
        bevelEnabled: true,
        bevelSegments: 5,
        steps: 1,
        bevelSize: 0.05,
        bevelThickness: 0.05,
      });
      cardGeo.center();
      card = new THREE.Mesh(cardGeo, titaniumMat);

      const labelTex = buildLabelTexture(anim.headline, anim.metric || "+3.4X");
      const faceGeo = new THREE.PlaneGeometry(2.62, 1.32);
      const faceMat = new THREE.MeshBasicMaterial({ map: labelTex });
      const faceMesh = new THREE.Mesh(faceGeo, faceMat);
      faceMesh.position.z = 0.145;
      card.add(faceMesh);
      root.add(card);
      disposables.push(cardGeo, faceGeo, faceMat, labelTex);
    }

    ctxRef.current = { renderer, scene, camera, root, bars, ringA, ringB, card, envRT, disposables };

    return () => {
      disposables.forEach((d) => d.dispose());
      envRT.dispose();
      renderer.dispose();
      ctxRef.current = null;
    };
  }, [anim.template, anim.headline, anim.metric]);

  // Deterministic render purely from playheadSec (no timers / no Math.random)
  useLayoutEffect(() => {
    const c = ctxRef.current;
    if (!c) return;
    const localT = Math.max(0, playheadSec - anim.startSec);
    const dur = Math.max(0.5, anim.endSec - anim.startSec);
    const enter = easeOutBack(Math.min(1, localT / 0.42));
    const exit = localT > dur - 0.25 ? easeOutCubic((dur - localT) / 0.25) : 1;
    const scale = Math.max(0.01, enter * exit);

    c.root.scale.setScalar(scale);

    if (anim.template === "three_3d_bars") {
      c.root.rotation.y = Math.sin(localT * 1.3) * 0.28 - 0.18;
      c.root.rotation.x = 0.12;
      c.bars.forEach((b, idx) => {
        const grow = easeOutBack(Math.max(0.05, Math.min(1, (localT - idx * 0.09) / 0.48)));
        b.scale.y = grow;
      });
    } else if (anim.template === "three_gold_badge") {
      if (c.card) {
        c.card.rotation.y = localT * 1.65;
        c.card.rotation.x = Math.sin(localT * 2.0) * 0.16;
      }
      if (c.ringA) {
        c.ringA.rotation.x = 1.1 + Math.sin(localT * 1.4) * 0.25;
        c.ringA.rotation.z = localT * 1.1;
      }
    } else if (anim.template === "three_orbit_rings") {
      c.root.rotation.y = localT * 0.85;
      if (c.ringA) {
        c.ringA.rotation.x = localT * 1.8;
        c.ringA.rotation.y = localT * 1.1;
      }
      if (c.ringB) {
        c.ringB.rotation.y = -localT * 1.5;
        c.ringB.rotation.z = localT * 0.9;
      }
    } else {
      // three_titanium_card
      c.root.rotation.y = Math.sin(localT * 1.5) * 0.26;
      c.root.rotation.x = Math.cos(localT * 1.2) * 0.1;
    }

    c.renderer.render(c.scene, c.camera);
  }, [playheadSec, anim.startSec, anim.endSec, anim.template]);

  const placementClass =
    anim.placement === "below_chin"
      ? "inset-x-2 bottom-[20%] flex flex-col items-center"
      : "inset-x-2 top-2 flex flex-col items-center";

  return (
    <div className={`pointer-events-none absolute z-20 ${placementClass}`}>
      <canvas ref={canvasRef} className="w-[230px] h-[164px] drop-shadow-[0_14px_28px_rgba(0,0,0,0.75)]" />
      {anim.template !== "three_titanium_card" && (
        <div className="-mt-3 rounded-xl border border-white/15 bg-[#10131D]/90 px-3 py-1 backdrop-blur-md shadow-lg flex items-center gap-2">
          {anim.metric && (
            <span className="mono tabular-nums rounded bg-[#D5FF40] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0A0B0E]">
              {anim.metric}
            </span>
          )}
          <span className="text-[11px] font-extrabold tracking-tight text-white">
            {anim.headline}
          </span>
        </div>
      )}
    </div>
  );
}
