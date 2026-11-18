// world.js - sky, ground, depth ridges (parallax layers), props, particles, ropes. All animation = f(t).
import * as THREE from 'three';
import { part, toonMat, glow, glowTexture, lerp, clamp, rng, mix, TAU } from './core.js';

const G = () => new THREE.Group();
const S = Math.sin, C = Math.cos, PI = Math.PI;

// ---------- sky dome (vertical gradient) ----------
export function makeSky(pal) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(pal.skyTop) }, bot: { value: new THREE.Color(pal.skyBot) } },
    vertexShader: 'varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top;\nuniform vec3 bot;\nvarying float vY;\nvoid main(){\n float k = smoothstep(-0.05, 0.75, vY);\n gl_FragColor = vec4(mix(bot, top, k), 1.0);\n#include <colorspace_fragment>\n}',
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), mat);
  m.renderOrder = -10; m.frustumCulled = false;
  return m;
}

// ---------- ground ----------
export function makeGround(pal, o = {}) {
  const g = G(), R = o.radius || 140, r = rng(o.seed || 3);
  const base = new THREE.Mesh(new THREE.CircleGeometry(R, 48), toonMat(o.color || pal.ground, { ink: false }));
  base.rotation.x = -PI / 2; g.add(base);
  const n = o.patches ?? 14;
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 20), toonMat(mix(o.color || pal.ground, i % 2 ? '#ffffff' : '#1b1330', 0.1), { ink: false }));
    p.rotation.x = -PI / 2; p.position.set((r() - 0.5) * 50, 0.02 + i * 0.001, (r() - 0.6) * 50); p.scale.set(2 + r() * 5, 1.5 + r() * 3, 1); g.add(p);
  }
  const tufts = o.grass ?? 140;
  if (tufts > 0) {
    const geo = new THREE.ConeGeometry(0.09, 0.45, 5), mesh = new THREE.InstancedMesh(geo, toonMat(mix(o.color || pal.ground, '#2f6b35', 0.45), { ink: false }), tufts), d = new THREE.Object3D();
    for (let i = 0; i < tufts; i++) { d.position.set((r() - 0.5) * 44, 0.2, (r() - 0.65) * 44); d.rotation.set(0, r() * TAU, (r() - 0.5) * 0.3); d.scale.setScalar(0.7 + r() * 0.9); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); }
    g.add(mesh);
  }
  return g;
}

// ---------- ridge: an extruded silhouette. Stack several at different z for parallax depth ----------
export function makeRidge(pal, o = {}) {
  const width = o.width || 300, height = o.height || 20, z = o.z ?? -70, N = 56, r = rng(o.seed || 1);
  const p1 = r() * TAU, p2 = r() * TAU, p3 = r() * TAU, p4 = r() * TAU;
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, -4);
  for (let i = 0; i < N; i++) {
    const x = -width / 2 + (i * width) / (N - 1);
    const y = height * (0.45 + 0.28 * S(x * 0.021 + p1) + 0.16 * S(x * 0.047 + p2) + 0.07 * S(x * 0.11 + p3) + 0.04 * S(x * 0.23 + p4)) * (o.peaky ? 1.3 : 1);
    shape.lineTo(x, Math.max(0.5, y));
  }
  shape.lineTo(width / 2, -4); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: o.thick || 3, bevelEnabled: false });
  const depthMix = clamp((-z - 20) / 160);                     // farther = hazier, closer to the fog colour
  const color = o.color || mix(pal.groundFar, pal.fog, depthMix * 0.8);
  const m = part(geo, color, { ink: o.ink ?? clamp(0.1 + height * 0.01, 0.1, 0.35) });
  m.position.set(o.x || 0, 0, z);
  return m;
}

// ---------- props ----------
const PROPS = {
  tree(pal, o) {
    const g = G(), s = o.s || 1, r = rng(o.seed || 1);
    const t = part(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.3 * s, 8), pal.trunk); t.position.y = 0.65 * s; g.add(t);
    [[0, 1.7, 0, 0.95], [0.4, 2.2, 0.2, 0.7], [-0.3, 2.6, -0.1, 0.6]].forEach(([x, y, z, rad], i) => {
      const f = part(new THREE.IcosahedronGeometry(rad * s, 1), i % 2 ? pal.foliage2 : pal.foliage, { flat: true }); f.position.set(x * s + (r() - 0.5) * 0.1, y * s, z * s); g.add(f);
    });
    g.userData.tick = (t2) => { g.rotation.z = 0.015 * S(t2 * 1.3 + (o.seed || 0)); };
    return g;
  },
  pine(pal, o) {
    const g = G(), s = o.s || 1;
    const t = part(new THREE.CylinderGeometry(0.1 * s, 0.14 * s, 0.9 * s, 6), pal.trunk); t.position.y = 0.45 * s; g.add(t);
    for (let i = 0; i < 3; i++) { const c = part(new THREE.ConeGeometry((1.0 - i * 0.22) * s, 1.3 * s, 7), i % 2 ? pal.foliage2 : pal.foliage, { flat: true }); c.position.y = (1.2 + i * 0.8) * s; g.add(c); }
    return g;
  },
  palm(pal, o) {
    const g = G(), s = o.s || 1;
    for (let i = 0; i < 5; i++) { const seg = part(new THREE.CylinderGeometry(0.1 * s, 0.13 * s, 0.7 * s, 7), pal.trunk); seg.position.set(0.05 * i * i * 0.2 * s, (0.35 + i * 0.66) * s, 0); seg.rotation.z = -0.05 * i; g.add(seg); }
    const top = G(); top.position.set(0.3 * s, 3.4 * s, 0); g.add(top);
    for (let i = 0; i < 6; i++) { const lf = part(new THREE.CapsuleGeometry(0.12 * s, 1.5 * s, 4, 8), pal.foliage); lf.scale.set(1, 1, 0.25); lf.position.set(0, 0, 0); const pv = G(); pv.rotation.y = (i / 6) * TAU; lf.position.set(0.8 * s, -0.1 * s, 0); lf.rotation.z = -1.25; pv.add(lf); top.add(pv); }
    g.userData.tick = (t2) => { top.rotation.z = 0.03 * S(t2 * 1.4); };
    return g;
  },
  rock(pal, o) {
    const s = o.s || 1, r = rng(o.seed || 2), geo = new THREE.IcosahedronGeometry(0.7 * s, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.85 + r() * 0.3), p.getY(i) * (0.7 + r() * 0.3), p.getZ(i) * (0.85 + r() * 0.3));
    geo.computeVertexNormals();
    const m = part(geo, pal.rock, { flat: true }); m.position.y = 0.3 * s; const g = G(); g.add(m); return g;
  },
  house(pal, o) {
    const g = G(), s = o.s || 1, wall = o.color || pal.house;
    const b = part(new THREE.BoxGeometry(2 * s, 1.4 * s, 1.8 * s), wall); b.position.y = 0.7 * s; g.add(b);
    const rf = part(new THREE.ConeGeometry(1.7 * s, 1.0 * s, 4), o.roof || pal.roof); rf.position.y = 1.9 * s; rf.rotation.y = PI / 4; rf.scale.z = 0.9; g.add(rf);
    const d = part(new THREE.BoxGeometry(0.4 * s, 0.75 * s, 0.05), pal.trunk, { ink: false }); d.position.set(0, 0.38 * s, 0.92 * s); g.add(d);
    const lit = o.lit ? pal.warm : '#bfe3ff';
    const w = part(new THREE.BoxGeometry(0.4 * s, 0.4 * s, 0.05), lit, { basic: true }); w.position.set(0.6 * s, 0.9 * s, 0.92 * s); g.add(w);
    return g;
  },
  hut(pal, o) {
    const g = G(), s = o.s || 1;
    const b = part(new THREE.CylinderGeometry(0.9 * s, 0.95 * s, 1.0 * s, 14), pal.house); b.position.y = 0.5 * s; g.add(b);
    const rf = part(new THREE.ConeGeometry(1.25 * s, 1.0 * s, 14), '#b88a4a'); rf.position.y = 1.5 * s; g.add(rf);
    const d = part(new THREE.BoxGeometry(0.35 * s, 0.6 * s, 0.05), pal.trunk, { ink: false }); d.position.set(0, 0.3 * s, 0.93 * s); g.add(d);
    return g;
  },
  temple(pal, o) {
    const g = G(), s = o.s || 1, tiers = o.tiers || 5, col = o.color || pal.stone;
    let y = 0;
    for (let i = 0; i < tiers; i++) {
      const k = 1 - i * 0.16, h = 0.9 * s * (1 - i * 0.07);
      const b = part(new THREE.BoxGeometry(3.2 * s * k, h, 2.4 * s * k), i % 2 ? mix(col, pal.hero, 0.25) : col); b.position.y = y + h / 2; g.add(b);
      for (let n = -2; n <= 2; n++) { const nb = part(new THREE.BoxGeometry(0.28 * s * k, h * 0.5, 0.1), mix(col, '#1b1330', 0.2), { ink: false }); nb.position.set(n * 0.55 * s * k, y + h / 2, 1.2 * s * k + 0.02); g.add(nb); }
      y += h;
    }
    const top = part(new THREE.SphereGeometry(0.28 * s, 12, 10), pal.warm); top.position.y = y + 0.28 * s; top.scale.y = 1.3; g.add(top);
    const pin = part(new THREE.ConeGeometry(0.1 * s, 0.5 * s, 8), pal.warm); pin.position.y = y + 0.8 * s; g.add(pin);
    const door = part(new THREE.BoxGeometry(0.7 * s, 1.0 * s, 0.1), '#2a1a24', { basic: true }); door.position.set(0, 0.5 * s, 1.22 * s); g.add(door);
    return g;
  },
  mountain(pal, o) {
    const g = G(), s = o.s || 1, rad = o.radial || 6, h = (o.h || 12) * s, w = (o.w || 9) * s, r = rng(o.seed || 5);
    const geo = new THREE.ConeGeometry(w, h, rad, 1); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < h / 2 - 0.01) p.setXYZ(i, p.getX(i) * (0.9 + r() * 0.2), p.getY(i), p.getZ(i) * (0.9 + r() * 0.2));
    geo.computeVertexNormals();
    const m = part(geo, o.color || pal.rock, { flat: true, ink: o.ink ?? 0.18 }); m.position.y = h / 2; g.add(m);
    if (o.snow !== false) { const cap = part(new THREE.ConeGeometry(w * 0.42, h * 0.36, rad, 1), pal.snow, { flat: true, ink: o.ink ?? 0.12 }); cap.position.y = h * 0.82; g.add(cap); }
    return g;
  },
  cloud(pal, o) {
    const g = G(), s = o.s || 1;
    [[0, 0, 1.0], [1.0, -0.1, 0.8], [-1.0, -0.15, 0.75], [0.4, 0.5, 0.7], [-0.5, 0.35, 0.6]].forEach(([x, y, r]) => { const b = part(new THREE.SphereGeometry(r * s, 14, 10), pal.cloud, { ink: 0.05 * s, fog: false }); b.position.set(x * s, y * s, 0); b.scale.z = 0.7; g.add(b); });
    const x0 = o.x0 ?? 0, sp = o.speed ?? 0.4; g.userData.tick = (t) => { g.position.x = (o.base ? o.base[0] : 0) + sp * t; };
    return g;
  },
  sun(pal, o) {
    const g = G(), s = o.s || 4;
    const d = part(new THREE.SphereGeometry(s, 24, 16), o.color || '#fff3b0', { basic: true, fog: false }); g.add(d);
    g.add(glow(o.glow || '#ffd27a', s * 6, 0.65)); g.add(glow('#ffffff', s * 2.4, 0.5));
    return g;
  },
  moon(pal, o) {
    const g = G(), s = o.s || 3;
    g.add(part(new THREE.SphereGeometry(s, 24, 16), '#f3f1e4', { basic: true, fog: false }));
    [[0.3, 0.2, 0.25], [-0.35, -0.2, 0.3], [0.1, -0.45, 0.15]].forEach(([x, y, r]) => { const c = part(new THREE.SphereGeometry(r * s, 10, 8), '#d9d6c4', { basic: true, fog: false }); c.position.set(x * s, y * s, s * 0.78); c.scale.z = 0.3; g.add(c); });
    g.add(glow('#bcd0ff', s * 5, 0.5));
    return g;
  },
  kite(pal, o) {
    const g = G(), s = o.s || 1, col = o.color || pal.accent;
    const body = G(); g.add(body);
    const sh = new THREE.Shape(); sh.moveTo(0, 0.7); sh.lineTo(0.45, 0.1); sh.lineTo(0, -0.7); sh.lineTo(-0.45, 0.1); sh.closePath();
    const k = new THREE.Mesh(new THREE.ShapeGeometry(sh), toonMat(col, { ink: false })); k.material.side = THREE.DoubleSide; k.scale.setScalar(s); body.add(k);
    const k2 = new THREE.Mesh(new THREE.ShapeGeometry(sh), toonMat(pal.warm, { ink: false })); k2.material.side = THREE.DoubleSide; k2.scale.set(s * 0.5, s * 0.5, 1); k2.position.z = 0.01; body.add(k2);
    const spar = part(new THREE.BoxGeometry(0.03 * s, 1.4 * s, 0.03), '#2a1a24', { basic: true }); body.add(spar);
    const spar2 = part(new THREE.BoxGeometry(0.9 * s, 0.03 * s, 0.03), '#2a1a24', { basic: true }); spar2.position.y = 0.1 * s; body.add(spar2);
    const tail = []; for (let i = 0; i < 7; i++) { const b = part(new THREE.SphereGeometry(0.07 * s, 6, 5), i % 2 ? pal.hero : pal.warm, { ink: false }); g.add(b); tail.push(b); }
    g.userData.tick = (t) => {
      body.rotation.z = 0.12 * S(t * 2.1 + 1); body.rotation.x = 0.1 * S(t * 1.7);
      tail.forEach((b, i) => { const d = (i + 1) * 0.28 * s; b.position.set(0.18 * s * S(t * 3 - i * 0.7) * (1 + i * 0.25), -0.7 * s - d, 0); });
    };
    return g;
  },
  lantern(pal, o) {
    const g = G(), s = o.s || 0.5, col = o.color || pal.warm;
    const b = part(new THREE.SphereGeometry(s, 14, 10), col, { basic: true, fog: false }); b.scale.y = 1.2; g.add(b);
    const cap = part(new THREE.CylinderGeometry(s * 0.35, s * 0.6, s * 0.25, 10), pal.heroDark, { ink: false }); cap.position.y = s * 1.3; g.add(cap);
    const hl = glow(col, s * 7, 0.7); g.add(hl);
    g.userData.tick = (t) => { const f = 1 + 0.08 * S(t * 11) + 0.05 * S(t * 17 + 2); hl.scale.setScalar(s * 7 * f); b.scale.set(1, 1.2 * f, 1); };
    return g;
  },
  diya(pal, o) {
    const g = G(), s = o.s || 0.3;
    const bowl = part(new THREE.SphereGeometry(s, 14, 8, 0, TAU, PI / 2, PI / 2), '#b5651d'); g.add(bowl);
    const fl = part(new THREE.SphereGeometry(s * 0.3, 10, 8), '#ffd24a', { basic: true, fog: false }); fl.scale.set(0.7, 1.8, 0.7); fl.position.y = s * 0.6; g.add(fl);
    const hl = glow('#ffb347', s * 9, 0.7); hl.position.y = s * 0.7; g.add(hl);
    g.userData.tick = (t) => { const f = 1 + 0.1 * S(t * 13) + 0.06 * S(t * 23); fl.scale.set(0.7, 1.8 * f, 0.7); hl.scale.setScalar(s * 9 * (0.95 + 0.07 * S(t * 9))); fl.rotation.z = 0.08 * S(t * 7); };
    return g;
  },
  flower(pal, o) {
    const g = G(), s = o.s || 0.5, col = o.color || pal.accent;
    const st = part(new THREE.CylinderGeometry(0.02 * s, 0.03 * s, 1 * s, 5), pal.foliage, { ink: false }); st.position.y = 0.5 * s; g.add(st);
    const head = G(); head.position.y = 1.0 * s; g.add(head);
    for (let i = 0; i < 5; i++) { const p = part(new THREE.SphereGeometry(0.2 * s, 8, 6), col, { ink: false }); p.position.set(S((i / 5) * TAU) * 0.22 * s, C((i / 5) * TAU) * 0.22 * s, 0); p.scale.z = 0.5; head.add(p); }
    const ce = part(new THREE.SphereGeometry(0.14 * s, 8, 6), pal.warm, { ink: false }); ce.position.z = 0.05 * s; head.add(ce);
    g.userData.tick = (t) => { g.rotation.z = 0.08 * S(t * 1.8 + (o.seed || 0)); };
    return g;
  },
  fence(pal, o) {
    const g = G(), s = o.s || 1, n = o.n || 6;
    for (let i = 0; i < n; i++) { const p = part(new THREE.BoxGeometry(0.1 * s, 0.9 * s, 0.1 * s), pal.trunk, { ink: false }); p.position.set(i * 0.9 * s, 0.45 * s, 0); g.add(p); }
    for (const y of [0.35, 0.7]) { const r = part(new THREE.BoxGeometry(n * 0.9 * s, 0.08 * s, 0.06 * s), pal.trunk, { ink: false }); r.position.set(((n - 1) * 0.9 * s) / 2, y * s, 0); g.add(r); }
    return g;
  },
};
export function makeProp(kind, pal, o = {}) {
  const f = PROPS[kind];
  if (!f) throw new Error(`unknown prop "${kind}"`);
  return f(pal, o);
}

export function scatter(kind, pal, o, bag) {
  const r = rng(o.seed || 1), [x0, z0, x1, z1] = o.area, out = [], avoid = o.avoid || [];
  const sr = Array.isArray(o.s) ? o.s : [o.s ?? 1, o.s ?? 1];
  let guard = 0;
  while (out.length < (o.count || 10) && guard++ < 2000) {
    const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
    if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
    const p = makeProp(kind, pal, { ...(o.opts || {}), s: lerp(sr[0], sr[1], r()), seed: Math.floor(r() * 1e6) });
    p.position.set(x, 0, z); p.rotation.y = r() * TAU; bag.push(p); out.push(p);
  }
  return out;
}

// ---------- particles ----------
export function makeParticles(kind, pal, o = {}) {
  const N = o.count ?? 120, r = rng(o.seed || 9), [AX, AY, AZ] = o.area || [30, 14, 30], [cx, cy, cz] = o.center || [0, 6, -6];
  const base = new Float32Array(N * 3), ph = new Float32Array(N);
  for (let i = 0; i < N; i++) { base[i * 3] = (r() - 0.5) * AX; base[i * 3 + 1] = r() * AY; base[i * 3 + 2] = (r() - 0.5) * AZ; ph[i] = r() * TAU; }
  if (kind === 'rain') {
    const geo = new THREE.BufferGeometry(); const pos = new Float32Array(N * 6); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const obj = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: o.color || '#cfe4ff', transparent: true, opacity: 0.55, fog: false }));
    obj.frustumCulled = false;
    obj.userData.update = (t) => { for (let i = 0; i < N; i++) { const y = (((base[i * 3 + 1] - t * 14) % AY) + AY) % AY, x = base[i * 3] + cx + y * 0.12, z = base[i * 3 + 2] + cz; pos.set([x, y + cy - AY / 2, z, x + 0.12, y + cy - AY / 2 + 0.6, z], i * 6); } geo.attributes.position.needsUpdate = true; };
    return obj;
  }
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const cfg = { fireflies: { size: 0.5, add: true, col: '#d8ff6a' }, snow: { size: 0.16, add: false, col: '#ffffff' }, leaves: { size: 0.28, add: false, col: pal.accent }, dust: { size: 0.1, add: true, col: '#fff1c8' }, embers: { size: 0.22, add: true, col: '#ff9a3c' }, stars: { size: 1.4, add: true, col: '#ffffff' } }[kind] || { size: 0.2, add: false, col: '#ffffff' };
  const mat = new THREE.PointsMaterial({ map: glowTexture(), size: (o.size || cfg.size) * 1.6, color: o.color || cfg.col, transparent: true, opacity: kind === 'stars' ? 0.9 : (kind === 'dust' ? 0.45 : 0.85), depthWrite: false, sizeAttenuation: true, blending: cfg.add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: kind !== 'stars' });
  const obj = new THREE.Points(geo, mat); obj.frustumCulled = false;
  obj.userData.update = (t) => {
    for (let i = 0; i < N; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2], p = ph[i];
      let x = bx, y = by, z = bz;
      if (kind === 'fireflies') { x += 1.2 * S(t * 0.6 + p) ; y = 0.5 + (by % 5) + 0.6 * S(t * 0.9 + p * 2); z += 1.2 * C(t * 0.5 + p); mat.opacity = 0.8; }
      else if (kind === 'snow') { y = (((by - t * 1.2) % AY) + AY) % AY; x += 0.6 * S(t * 0.8 + p); z += 0.4 * C(t * 0.6 + p); }
      else if (kind === 'leaves') { y = (((by - t * 1.0) % AY) + AY) % AY; x += 2.5 * S(t * 0.7 + p) + t * 0.6 % AX; z += 1.5 * C(t * 0.9 + p); }
      else if (kind === 'dust') { x += 0.8 * S(t * 0.3 + p); y = (((by + t * 0.15) % AY) + AY) % AY; z += 0.8 * C(t * 0.25 + p); }
      else if (kind === 'embers') { y = (((by + t * 1.4) % AY) + AY) % AY; x += 0.5 * S(t * 1.1 + p) * (y / AY); }
      else if (kind === 'stars') { const th = p, ph2 = 0.2 + (by / AY) * 1.2; x = 450 * Math.cos(th) * S(ph2); y = 450 * C(ph2) * 0.9 + 40; z = -450 * S(th) * S(ph2); pos.set([x, y, z], i * 3); continue; }
      pos.set([x + cx, y + cy - (kind === 'fireflies' ? AY / 2 : 0), z + cz], i * 3);
    }
    geo.attributes.position.needsUpdate = true;
  };
  return obj;
}

// ---------- links: a rope / kite string / leash between two moving points ----------
export function makeLink(o = {}) {
  const N = 14, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: o.color || '#2a1a24' })); line.frustumCulled = false;
  const mid = new THREE.Vector3();
  line.userData.set = (a, b, sag = o.sag ?? 0.4) => {
    mid.copy(a).lerp(b, 0.5); mid.y -= sag;
    const arr = geo.attributes.position.array;
    for (let i = 0; i < N; i++) { const u = i / (N - 1), v = 1 - u; arr[i * 3] = v * v * a.x + 2 * u * v * mid.x + u * u * b.x; arr[i * 3 + 1] = v * v * a.y + 2 * u * v * mid.y + u * u * b.y; arr[i * 3 + 2] = v * v * a.z + 2 * u * v * mid.z + u * u * b.z; }
    geo.attributes.position.needsUpdate = true;
  };
  return line;
}
