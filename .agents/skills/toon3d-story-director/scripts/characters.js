// characters.js - procedural toon characters. Every pose is a pure function of (clip, time).
// Convention: a character faces +z, its LEFT is +x, up is +y. Origin = ground point between the feet.
//   rotation.x  negative = limb swings FORWARD     rotation.z  positive on armL/legL = swings OUT
import * as THREE from 'three';
import { part, lerp, clamp, smoothstep, rng } from './core.js';

const G = () => new THREE.Group();
const S = Math.sin, C = Math.cos, PI = Math.PI;
export const SKIN = { fair: '#f6d2b0', wheat: '#e9bc8f', tan: '#cf9a68', brown: '#a8693f', deep: '#7a4a2c' };

const BUILDS = {
  kid:   { H: 1.0, headR: 0.27, torsoH: 0.30, torsoR: 0.17, legH: 0.30, legR: 0.065, armL: 0.26, armR: 0.05, hipX: 0.075, shX: 0.19, neck: 0.03 },
  adult: { H: 1.7, headR: 0.23, torsoH: 0.52, torsoR: 0.22, legH: 0.78, legR: 0.09, armL: 0.62, armR: 0.072, hipX: 0.100, shX: 0.26, neck: 0.05 },
  elder: { H: 1.6, headR: 0.23, torsoH: 0.50, torsoR: 0.21, legH: 0.72, legR: 0.085, armL: 0.58, armR: 0.068, hipX: 0.095, shX: 0.25, neck: 0.04, slouch: 0.16 },
  chibi: { H: 1.1, headR: 0.38, torsoH: 0.26, torsoR: 0.17, legH: 0.24, legR: 0.070, armL: 0.22, armR: 0.055, hipX: 0.080, shX: 0.20, neck: 0.02 },
};

// ---------- face (shared by biped and blob) ----------
const EMOTES = {
  neutral:    { by: 0.00, a: 0.00, mouth: 'smile', ms: 0.7, eyeY: 1.0, cheek: 0.8 },
  happy:      { by: 0.03, a: -0.05, mouth: 'smile', ms: 1.2, eyeY: 1.0, cheek: 1.2 },
  laugh:      { by: 0.06, a: -0.10, mouth: 'open', ms: 1.0, eyeY: 0.7, cheek: 1.3 },
  sad:        { by: -0.01, a: -0.40, mouth: 'frown', ms: 1.0, eyeY: 0.9, cheek: 0.4 },
  angry:      { by: -0.04, a: 0.50, mouth: 'flat', ms: 1.2, eyeY: 0.85, cheek: 0.6 },
  surprised:  { by: 0.10, a: 0.00, mouth: 'open', ms: 0.55, eyeY: 1.25, cheek: 0.8 },
  scared:     { by: 0.08, a: -0.45, mouth: 'open', ms: 0.8, eyeY: 1.2, cheek: 0.3 },
  sleepy:     { by: -0.02, a: -0.10, mouth: 'flat', ms: 0.8, eyeY: 0.45, cheek: 0.9 },
  determined: { by: -0.02, a: 0.28, mouth: 'smile', ms: 0.6, eyeY: 0.95, cheek: 0.8 },
};

function buildFace(R, col) {
  const g = G();
  const dark = '#2a1a24', white = '#fffaf0';
  const zOn = (x, y) => Math.sqrt(Math.max(R * R - x * x - y * y, 0));
  const ex = R * 0.38, ey = R * 0.06, er = R * 0.2;
  const eyes = [], brows = [];
  for (const side of [1, -1]) {                       // +1 = character's left
    const e = G();
    e.position.set(side * ex, ey, zOn(side * ex, ey) * 0.96);
    const w = part(new THREE.SphereGeometry(er, 16, 12), white, { basic: true }); w.scale.set(1, 1.08, 0.55); e.add(w);
    const p = part(new THREE.SphereGeometry(er * 0.62, 14, 10), dark, { basic: true }); p.position.set(0, -er * 0.04, er * 0.28); p.scale.set(1, 1.1, 0.5); e.add(p);
    const s = part(new THREE.SphereGeometry(er * 0.2, 8, 6), white, { basic: true }); s.position.set(er * 0.2, er * 0.25, er * 0.5); e.add(s);
    g.add(e); eyes.push(e);
    const b = G(); b.position.set(side * ex, R * 0.42, zOn(side * ex, R * 0.42) * 0.97);
    const bm = part(new THREE.CapsuleGeometry(R * 0.028, R * 0.16, 4, 8), col.brow || dark, { basic: true }); bm.rotation.z = PI / 2; b.add(bm);
    g.add(b); brows.push(b);
  }
  const mz = zOn(0, -R * 0.36) * 0.98;
  const mouths = {};
  const mk = (name, mesh, y) => { const m = G(); m.position.set(0, y, mz); m.add(mesh); m.visible = false; g.add(m); mouths[name] = m; };
  const smile = part(new THREE.TorusGeometry(R * 0.15, R * 0.03, 6, 16, PI), dark, { basic: true }); smile.rotation.z = PI;
  mk('smile', smile, -R * 0.28);
  mk('frown', part(new THREE.TorusGeometry(R * 0.13, R * 0.03, 6, 16, PI), dark, { basic: true }), -R * 0.40);
  const open = part(new THREE.SphereGeometry(R * 0.12, 12, 10), '#5a1f2a', { basic: true }); open.scale.set(1, 0.9, 0.45);
  mk('open', open, -R * 0.36);
  const flat = part(new THREE.CapsuleGeometry(R * 0.025, R * 0.16, 4, 8), dark, { basic: true }); flat.rotation.z = PI / 2;
  mk('flat', flat, -R * 0.36);
  const cheeks = [];
  for (const side of [1, -1]) {
    const c = part(new THREE.SphereGeometry(R * 0.12, 10, 8), col.cheek || '#ff8a7a', { basic: true });
    c.scale.set(1, 0.7, 0.3); c.position.set(side * R * 0.62, -R * 0.22, zOn(side * R * 0.62, -R * 0.22) * 0.97);
    c.lookAt(c.position.clone().multiplyScalar(2)); g.add(c); cheeks.push(c);
  }
  const nose = part(new THREE.SphereGeometry(R * 0.07, 8, 6), col.skin, { ink: false });
  nose.position.set(0, -R * 0.12, R * 0.99); g.add(nose);
  return { g, eyes, brows, mouths, cheeks, R, mouthKey: null };
}

function applyFace(f, emote, prevEmote, w, t, seed, talk, eyesClosed) {
  const A = EMOTES[prevEmote] || EMOTES.neutral, B = EMOTES[emote] || EMOTES.neutral;
  const m = (k) => lerp(A[k], B[k], w);
  const R = f.R;
  const x = (t + seed * 3.7) % 3.4;                    // deterministic blink every ~3.4 s
  const blink = x < 0.12 ? S((PI * x) / 0.12) : 0;
  const close = Math.max(blink, eyesClosed ? 1 : 0);
  f.eyes.forEach((e) => { e.scale.y = lerp(m('eyeY'), 0.08, close); });
  const ba = m('a'), by = m('by');
  f.brows.forEach((b, i) => { b.rotation.z = i === 0 ? ba : -ba; b.position.y = R * (0.42 + by); });
  f.cheeks.forEach((c) => { c.scale.set(m('cheek'), 0.7 * m('cheek'), 0.3); });
  const key = (talk > 0.02) ? 'open' : (w < 0.5 ? A.mouth : B.mouth);
  for (const k in f.mouths) f.mouths[k].visible = k === key;
  const ms = key === 'open' && talk > 0.02 ? 0.55 + 0.9 * talk * Math.abs(S(t * 13) * S(t * 5.3 + 1))
           : lerp(A.ms, B.ms, w);
  const mo = f.mouths[key];
  if (key === 'open') mo.scale.set(1, ms, 1); else mo.scale.setScalar(ms);
}

// ---------- shared helpers ----------
function limb(r, len, color, o = {}) {
  const geo = new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 6, 12);
  geo.translate(0, -len / 2, 0);
  return part(geo, color, o);
}
const ROT = ['hips', 'torso', 'neck', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR', 'footL', 'footR'];

function snapshot(c) {
  const J = c.j, s = { rot: {}, hy: J.hips.position.y, hs: J.hips.scale.toArray(), ts: J.torso.scale.toArray(), hop: c.hop };
  for (const k of ROT) s.rot[k] = [J[k].rotation.x, J[k].rotation.y, J[k].rotation.z];
  return s;
}
function blendSnap(c, A, B, w) {
  const J = c.j;
  for (const k of ROT) J[k].rotation.set(lerp(A.rot[k][0], B.rot[k][0], w), lerp(A.rot[k][1], B.rot[k][1], w), lerp(A.rot[k][2], B.rot[k][2], w));
  J.hips.position.y = lerp(A.hy, B.hy, w);
  J.hips.scale.set(lerp(A.hs[0], B.hs[0], w), lerp(A.hs[1], B.hs[1], w), lerp(A.hs[2], B.hs[2], w));
  J.torso.scale.set(lerp(A.ts[0], B.ts[0], w), lerp(A.ts[1], B.ts[1], w), lerp(A.ts[2], B.ts[2], w));
  c.hop = lerp(A.hop, B.hop, w);
}

// ---------- BIPED ----------
export function buildBiped(spec = {}, pal) {
  const B = BUILDS[spec.build || 'adult'];
  const k = (spec.height ? spec.height / B.H : 1) * (spec.scale || 1);
  const col = { skin: SKIN[spec.skin] || spec.skin || SKIN.wheat, hair: '#2a1c18', top: pal.hero, bottom: '#3b4a6b', shoe: '#2a2228', accent: pal.accent, ...(spec.colors || {}) };
  const root = G(), j = { root };
  const L1 = B.legH / 2, L2 = B.legH / 2;

  const hips = G(); hips.position.y = B.legH; root.add(hips); j.hips = hips;
  const pelvis = part(new THREE.SphereGeometry(B.torsoR * 1.02, 16, 12), col.bottom); pelvis.scale.y = 0.6; hips.add(pelvis);
  const torso = G(); hips.add(torso); j.torso = torso;
  const tg = new THREE.CapsuleGeometry(B.torsoR, Math.max(0.01, B.torsoH - B.torsoR * 2), 8, 16); tg.translate(0, B.torsoH / 2, 0);
  const tm = part(tg, col.top); tm.scale.z = 0.85; torso.add(tm);
  if (B.slouch) torso.userData.slouch = B.slouch;

  const neck = G(); neck.position.y = B.torsoH; torso.add(neck); j.neck = neck;
  const nk = part(new THREE.CylinderGeometry(B.headR * 0.28, B.headR * 0.32, B.neck + 0.04, 10), col.skin, { ink: false }); nk.position.y = (B.neck) / 2; neck.add(nk);
  const head = G(); head.position.y = B.neck + B.headR * 0.92; neck.add(head); j.head = head;
  const hm = part(new THREE.SphereGeometry(B.headR, 24, 18), col.skin); hm.scale.set(1, 0.95, 0.98); head.add(hm);
  const face = buildFace(B.headR, col); head.add(face.g);

  // hair & hats
  const dome = (r, th, color, o = {}) => part(new THREE.SphereGeometry(r, 24, 14, 0, PI * 2, 0, th), color, o);
  const hairKind = spec.hair || 'short';
  if (['short', 'long', 'bun'].includes(hairKind)) {
    const h = dome(B.headR * 1.05, PI * 0.56, col.hair); h.rotation.x = -0.35; head.add(h);
    if (hairKind === 'long') { const lg = part(new THREE.CapsuleGeometry(B.headR * 0.72, B.headR * 1.3, 6, 12), col.hair); lg.position.set(0, -B.headR * 0.55, -B.headR * 0.42); head.add(lg); }
    if (hairKind === 'bun') { const bn = part(new THREE.SphereGeometry(B.headR * 0.36, 14, 10), col.hair); bn.position.set(0, B.headR * 1.0, -B.headR * 0.35); head.add(bn); }
  } else if (hairKind === 'cap') {
    const h = dome(B.headR * 1.07, PI * 0.5, col.accent); h.rotation.x = -0.15; head.add(h);
    const br = part(new THREE.SphereGeometry(B.headR * 0.65, 16, 8), col.accent); br.scale.set(1, 0.14, 0.9); br.position.set(0, B.headR * 0.42, B.headR * 0.78); head.add(br);
  } else if (hairKind === 'turban') {
    const h = dome(B.headR * 1.06, PI * 0.6, col.accent); h.rotation.x = -0.1; head.add(h);
    for (let i = 0; i < 2; i++) { const t = part(new THREE.TorusGeometry(B.headR * 0.98, B.headR * 0.17, 10, 24), col.accent); t.rotation.x = PI / 2 - 0.15 * (i ? -1 : 1); t.position.y = B.headR * (0.38 + i * 0.22); head.add(t); }
    const kn = part(new THREE.SphereGeometry(B.headR * 0.28, 12, 8), col.accent); kn.position.set(0, B.headR * 1.12, 0); head.add(kn);
  }
  const acc = spec.accessories || [];
  if (acc.includes('beard')) { const b = part(new THREE.SphereGeometry(B.headR * 0.5, 14, 10), spec.beardColor || '#e8e4dc'); b.scale.set(1.15, 0.9, 0.6); b.position.set(0, -B.headR * 0.8, B.headR * 0.42); head.add(b); }
  if (acc.includes('glasses')) for (const s of [1, -1]) { const gl = part(new THREE.TorusGeometry(B.headR * 0.22, B.headR * 0.03, 6, 16), '#2a1a24', { basic: true }); gl.position.set(s * B.headR * 0.38, B.headR * 0.06, B.headR * 0.93); head.add(gl); }
  if (acc.includes('scarf')) { const sc = part(new THREE.TorusGeometry(B.torsoR * 0.85, B.torsoR * 0.28, 8, 20), col.accent); sc.rotation.x = PI / 2; sc.position.y = B.torsoH - 0.01; torso.add(sc); }
  if (acc.includes('backpack')) { const bp = part(new THREE.SphereGeometry(B.torsoR * 0.9, 12, 10), col.accent); bp.scale.set(0.9, 1.1, 0.7); bp.position.set(0, B.torsoH * 0.55, -B.torsoR * 1.05); torso.add(bp); }
  if (acc.includes('skirt')) { const sk = part(new THREE.CylinderGeometry(B.torsoR * 1.1, B.torsoR * 1.6, B.legH * 0.8, 18, 1, true), col.accent2 || col.accent); sk.material.side = THREE.DoubleSide; sk.position.y = -B.legH * 0.34; hips.add(sk); }

  // arms
  const aL = B.armL / 2;
  for (const [side, nm] of [[1, 'L'], [-1, 'R']]) {
    const sh = G(); sh.position.set(side * B.shX, B.torsoH - 0.05, 0); torso.add(sh); j['arm' + nm] = sh;
    sh.add(limb(B.armR, aL + 0.02, col.top));
    const el = G(); el.position.y = -aL; sh.add(el); j['elbow' + nm] = el;
    el.add(limb(B.armR * 0.92, aL, col.skin));
    const hd = part(new THREE.SphereGeometry(B.armR * 1.3, 10, 8), col.skin); hd.position.y = -aL; el.add(hd);
    const mk = new THREE.Object3D(); mk.position.y = -aL - B.armR; el.add(mk); j['hand' + nm] = mk;   // attach point for held props / ropes
  }
  // legs
  for (const [side, nm] of [[1, 'L'], [-1, 'R']]) {
    const lg = G(); lg.position.set(side * B.hipX, 0, 0); hips.add(lg); j['leg' + nm] = lg;
    lg.add(limb(B.legR, L1 + 0.02, col.bottom));
    const kn = G(); kn.position.y = -L1; lg.add(kn); j['knee' + nm] = kn;
    kn.add(limb(B.legR * 0.92, L2, spec.shorts ? col.skin : col.bottom));
    const ft = G(); ft.position.y = -L2; kn.add(ft); j['foot' + nm] = ft;
    const sm = part(new THREE.SphereGeometry(B.legR * 1.25, 12, 8), col.shoe); sm.scale.set(1, 0.62, 1.7); sm.position.set(0, B.legR * 1.25 * 0.62, B.legR * 0.9); ft.add(sm);
  }
  // blob shadow
  const sh = part(new THREE.CircleGeometry(B.torsoR * 2.2, 20), '#000000', { basic: true, ink: false });
  sh.material.transparent = true; sh.material.opacity = 0.22; sh.material.depthWrite = false; sh.rotation.x = -PI / 2; sh.position.y = 0.01; root.add(sh);

  root.scale.setScalar(k);
  const c = { type: 'biped', root, j, legH: B.legH, L1, L2, scale: k, seed: spec.seed || 1, face, B, hop: 0, shadow: sh, stepLen: B.legH * 1.15, clipNames: [] };
  c.reset = () => {
    for (const n of ROT) j[n].rotation.set(0, 0, 0);
    j.hips.position.set(0, B.legH, 0); j.hips.scale.set(1, 1, 1); j.torso.scale.set(1, 1, 1); c.hop = 0;
    if (B.slouch) { j.torso.rotation.x = B.slouch; j.head.rotation.x = -B.slouch * 0.6; }
  };
  c.ground = () => {
    const reach = (th, kn) => L1 * C(th) + L2 * C(th + kn);
    j.hips.position.y = Math.max(reach(j.legL.rotation.x, j.kneeL.rotation.x), reach(j.legR.rotation.x, j.kneeR.rotation.x));
    for (const n of ['L', 'R']) j['foot' + n].rotation.x = -(j['leg' + n].rotation.x + j['knee' + n].rotation.x);
  };
  c.pose = (name, t, p) => { c.reset(); const o = BIPED_CLIPS[name] || BIPED_CLIPS.idle; const r = o(c, t, p) || {}; if (r.ground !== false) c.ground(); return snapshot(c); };
  return finishCharacter(c, BIPED_CLIPS);
}

// biped clips: (c, t = seconds in clip, p = { ph (walk phase rad), u (0..1 for one-shots), amp }) -> { ground?:false }
const BIPED_CLIPS = {
  idle(c, t) {
    const J = c.j, b = S(t * 2.2);
    J.torso.scale.y = 1 + 0.012 * b; J.head.rotation.y += 0.08 * S(t * 0.7); J.head.rotation.x += 0.02 * S(t * 1.3);
    J.armL.rotation.z = 0.12 + 0.02 * b; J.armR.rotation.z = -0.12 - 0.02 * b;
    J.armL.rotation.x = 0.03 * S(t * 1.1); J.armR.rotation.x = -0.03 * S(t * 1.1 + 1);
    J.elbowL.rotation.x = -0.1; J.elbowR.rotation.x = -0.1;
  },
  walk(c, t, p) {
    const J = c.j, ph = p.ph, a = 0.55 * (p.amp || 1);
    J.legL.rotation.x = -S(ph) * a; J.legR.rotation.x = S(ph) * a;
    J.kneeL.rotation.x = Math.max(0, C(ph)) * 0.9 * (p.amp || 1); J.kneeR.rotation.x = Math.max(0, -C(ph)) * 0.9 * (p.amp || 1);
    J.armL.rotation.x = S(ph) * 0.5 * (p.amp || 1); J.armR.rotation.x = -S(ph) * 0.5 * (p.amp || 1);
    J.armL.rotation.z = 0.1; J.armR.rotation.z = -0.1; J.elbowL.rotation.x = -0.35; J.elbowR.rotation.x = -0.35;
    J.torso.rotation.z = S(ph) * 0.05; J.torso.rotation.y = S(ph) * 0.1; J.head.rotation.y = -S(ph) * 0.05;
    c._bob = 0.025 * (1 - Math.abs(S(ph)));
  },
  run(c, t, p) {
    const J = c.j, ph = p.ph;
    J.legL.rotation.x = -S(ph) * 0.95; J.legR.rotation.x = S(ph) * 0.95;
    J.kneeL.rotation.x = 0.3 + Math.max(0, C(ph)) * 1.5; J.kneeR.rotation.x = 0.3 + Math.max(0, -C(ph)) * 1.5;
    J.armL.rotation.x = S(ph) * 0.9; J.armR.rotation.x = -S(ph) * 0.9; J.elbowL.rotation.x = -1.2; J.elbowR.rotation.x = -1.2;
    J.armL.rotation.z = 0.15; J.armR.rotation.z = -0.15;
    J.torso.rotation.x = 0.22; J.torso.rotation.y = S(ph) * 0.15; J.head.rotation.x = -0.15;
    c._bob = 0.06 * (1 - Math.abs(S(ph)));
  },
  jump(c, t, p) {
    const J = c.j, u = clamp(p.u), L = c.legH;
    const crouch = u < 0.2 ? smoothstep(0, 0.2, u) : u > 0.8 ? 1 - smoothstep(0.8, 0.92, u) : 0;
    const stretch = u >= 0.2 && u < 0.32 ? 1 : 0;
    const air = clamp((u - 0.25) / 0.55);
    c.hop = (p.h ?? 0.8 * c.scale) * 4 * air * (1 - air) * (u > 0.25 && u < 0.8 ? 1 : 0);
    for (const n of ['L', 'R']) {
      J['leg' + n].rotation.x = -0.9 * crouch - (air > 0 && air < 1 ? 0.35 * S(air * PI) : 0);
      J['knee' + n].rotation.x = 1.8 * crouch + (air > 0 && air < 1 ? 0.7 * S(air * PI) : 0);
    }
    const up = air > 0 && air < 1 ? 1 : 0;
    J.armL.rotation.z = 0.2 + 2.3 * up; J.armR.rotation.z = -0.2 - 2.3 * up;
    J.armL.rotation.x = 0.8 * crouch; J.armR.rotation.x = 0.8 * crouch;
    J.torso.scale.y = 1 + 0.1 * stretch - 0.08 * crouch; J.torso.rotation.x = 0.25 * crouch;
    J.hips.position.y = L * (1 - 0.3 * crouch) + 0 * u;
    c._noGround = true; return { ground: false };
  },
  wave(c, t) {
    BIPED_CLIPS.idle(c, t); const J = c.j;
    J.armL.rotation.z = 2.5; J.armL.rotation.x = 0; J.elbowL.rotation.z = 0.5 * S(t * 10); J.elbowL.rotation.x = -0.2;
    J.head.rotation.z = 0.08;
  },
  cheer(c, t) {
    const J = c.j, b = S(t * 9);
    J.armL.rotation.z = 2.7 + 0.15 * b; J.armR.rotation.z = -2.7 - 0.15 * b; J.elbowL.rotation.x = -0.2; J.elbowR.rotation.x = -0.2;
    J.legL.rotation.x = -0.12; J.legR.rotation.x = -0.12; J.kneeL.rotation.x = 0.25; J.kneeR.rotation.x = 0.25;
    J.head.rotation.x = -0.15; J.torso.rotation.z = 0.06 * S(t * 4.5);
    c._bob = 0.05 * Math.abs(b);
  },
  point(c, t) {
    BIPED_CLIPS.idle(c, t); const J = c.j;
    J.armR.rotation.x = -1.5; J.armR.rotation.z = -0.15; J.elbowR.rotation.x = -0.05; J.torso.rotation.y = -0.2; J.head.rotation.y -= 0.15;
  },
  scared(c, t) {
    const J = c.j, sh = S(t * 40);
    J.torso.rotation.z = 0.03 * sh; J.torso.rotation.x = -0.1;
    J.armL.rotation.x = -1.0; J.armR.rotation.x = -1.0; J.armL.rotation.z = 0.2; J.armR.rotation.z = -0.2;
    J.elbowL.rotation.x = -1.8; J.elbowR.rotation.x = -1.8;
    J.legL.rotation.x = -0.25; J.legR.rotation.x = -0.25; J.kneeL.rotation.x = 0.6; J.kneeR.rotation.x = 0.6;
    J.head.rotation.x = 0.1; J.hips.rotation.z = 0.02 * sh;
  },
  shrug(c, t) {
    BIPED_CLIPS.idle(c, t); const J = c.j, u = 0.5 + 0.5 * S(t * 2.5);
    J.armL.rotation.z = 0.7 + 0.2 * u; J.armR.rotation.z = -0.7 - 0.2 * u; J.elbowL.rotation.x = -1.0; J.elbowR.rotation.x = -1.0; J.head.rotation.z = 0.12;
  },
  sit(c, t) {
    const J = c.j, b = S(t * 2.2);
    J.hips.position.y = c.B.legR * 1.2 + 0.02; J.torso.scale.y = 1 + 0.012 * b;
    J.legL.rotation.x = -1.45; J.legR.rotation.x = -1.45; J.legL.rotation.z = 0.12; J.legR.rotation.z = -0.12;
    J.kneeL.rotation.x = 0.15; J.kneeR.rotation.x = 0.15;
    J.armL.rotation.x = -0.4; J.armR.rotation.x = -0.4; J.armL.rotation.z = 0.2; J.armR.rotation.z = -0.2; J.elbowL.rotation.x = -0.6; J.elbowR.rotation.x = -0.6;
    J.head.rotation.y = 0.06 * S(t * 0.8);
    return { ground: false };
  },
  meditate(c, t) {
    const J = c.j, b = S(t * 1.6);
    J.hips.position.y = c.B.legR * 1.25 + 0.015; J.torso.scale.y = 1 + 0.018 * b; J.torso.scale.x = 1 + 0.01 * b;
    J.legL.rotation.x = -1.3; J.legR.rotation.x = -1.3; J.legL.rotation.z = -0.65; J.legR.rotation.z = 0.65;
    J.kneeL.rotation.x = 2.5; J.kneeR.rotation.x = 2.5;
    J.armL.rotation.x = -0.35; J.armR.rotation.x = -0.35; J.armL.rotation.z = 0.32; J.armR.rotation.z = -0.32;
    J.elbowL.rotation.x = -0.5; J.elbowR.rotation.x = -0.5; J.head.rotation.x = 0.06;
    c._eyesClosed = true; return { ground: false };
  },
  namaste(c, t) {
    BIPED_CLIPS.idle(c, t); const J = c.j, bow = 0.5 - 0.5 * C(clamp(t / 1.2) * PI);
    J.armL.rotation.x = -0.65; J.armR.rotation.x = -0.65; J.armL.rotation.z = -0.4; J.armR.rotation.z = 0.4;
    J.elbowL.rotation.x = -1.9; J.elbowR.rotation.x = -1.9; J.torso.rotation.x = 0.12 * bow; J.head.rotation.x = 0.28 * bow;
  },
  talk(c, t) {
    BIPED_CLIPS.idle(c, t); const J = c.j, g = S(t * 3.1), h = S(t * 2.3 + 1);
    J.armR.rotation.x = -0.6 + 0.4 * g; J.armR.rotation.z = -0.35; J.elbowR.rotation.x = -1.2 + 0.3 * h;
    J.armL.rotation.x = -0.2 + 0.2 * h; J.elbowL.rotation.x = -0.6;
    J.head.rotation.x += 0.05 * S(t * 4); J.head.rotation.y += 0.1 * g;
  },
  fall(c, t, p) {
    const J = c.j, u = clamp(p.u), e = u * u * (3 - 2 * u);
    J.hips.rotation.x = -1.5 * e; J.hips.position.y = c.legH * (1 - 0.55 * e) + 0.1;
    J.armL.rotation.z = 1.5 * e + 0.3 * S(t * 12); J.armR.rotation.z = -1.5 * e - 0.3 * S(t * 12);
    J.legL.rotation.x = 0.3 * S(t * 9) * (1 - e); J.legR.rotation.x = -0.3 * S(t * 9) * (1 - e);
    return { ground: false };
  },
  sleep(c, t) {
    BIPED_CLIPS.sit(c, t); const J = c.j;
    J.head.rotation.x = 0.55 + 0.03 * S(t * 1.5); J.torso.rotation.x = 0.15; c._eyesClosed = true; return { ground: false };
  },
};

// ---------- QUADRUPED ----------
const QUADS = {
  dog:  { bodyL: 0.7, bodyR: 0.17, legH: 0.32, legR: 0.05, headR: 0.15, snout: 0.10, ear: 'flop', tail: 0.30, color: '#c98f5f' },
  bull: { bodyL: 1.1, bodyR: 0.30, legH: 0.55, legR: 0.08, headR: 0.20, snout: 0.16, ear: 'side', tail: 0.55, color: '#f2efe6', horns: true, hump: true },
  deer: { bodyL: 0.9, bodyR: 0.20, legH: 0.70, legR: 0.04, headR: 0.12, snout: 0.09, ear: 'big', tail: 0.12, color: '#b87a45', antlers: true },
  cat:  { bodyL: 0.45, bodyR: 0.11, legH: 0.20, legR: 0.035, headR: 0.11, snout: 0.05, ear: 'point', tail: 0.50, color: '#e8a53b' },
};
export function buildQuad(spec = {}, pal) {
  const Q = QUADS[spec.kind || 'dog'];
  const color = (spec.colors && spec.colors.body) || spec.color || Q.color;
  const dark = (spec.colors && spec.colors.dark) || '#3a2a24';
  const root = G(), j = { root };
  const L1 = Q.legH / 2, L2 = Q.legH / 2;
  const body = G(); body.position.y = Q.legH + Q.bodyR * 0.55; root.add(body); j.body = body;
  const bg = new THREE.CapsuleGeometry(Q.bodyR, Q.bodyL, 8, 16); bg.rotateX(PI / 2);
  body.add(part(bg, color));
  if (Q.hump) { const h = part(new THREE.SphereGeometry(Q.bodyR * 0.8, 12, 10), color); h.position.set(0, Q.bodyR * 0.75, Q.bodyL * 0.3); body.add(h); }
  const head = G(); head.position.set(0, Q.bodyR * 0.55, Q.bodyL / 2 + Q.bodyR * 0.9); body.add(head); j.head = head;
  head.add(part(new THREE.SphereGeometry(Q.headR, 16, 12), color));
  const sn = part(new THREE.SphereGeometry(Q.snout, 12, 10), spec.snoutColor || color); sn.position.set(0, -Q.headR * 0.25, Q.headR * 0.85); sn.scale.set(1, 0.85, 1.1); head.add(sn);
  const nose = part(new THREE.SphereGeometry(Q.snout * 0.3, 8, 6), dark, { basic: true }); nose.position.set(0, -Q.headR * 0.12, Q.headR * 0.85 + Q.snout * 0.95); head.add(nose);
  const eyes = [];
  for (const s of [1, -1]) {
    const e = G(); e.position.set(s * Q.headR * 0.5, Q.headR * 0.25, Q.headR * 0.78);
    e.add(part(new THREE.SphereGeometry(Q.headR * 0.17, 10, 8), '#2a1a24', { basic: true }));
    const sh = part(new THREE.SphereGeometry(Q.headR * 0.06, 6, 5), '#ffffff', { basic: true }); sh.position.set(Q.headR * 0.05, Q.headR * 0.07, Q.headR * 0.12); e.add(sh);
    head.add(e); eyes.push(e);
    if (Q.ear === 'flop') { const ea = part(new THREE.SphereGeometry(Q.headR * 0.5, 10, 8), dark); ea.scale.set(0.45, 1, 0.7); ea.position.set(s * Q.headR * 0.85, Q.headR * 0.1, -Q.headR * 0.1); head.add(ea); }
    else if (Q.ear === 'side' || Q.ear === 'big') { const sz = Q.ear === 'big' ? 0.7 : 0.45; const ea = part(new THREE.SphereGeometry(Q.headR * sz, 10, 8), color); ea.scale.set(1, 0.5, 0.35); ea.position.set(s * Q.headR * 1.0, Q.headR * 0.3, -Q.headR * 0.1); ea.rotation.z = s * -0.5; head.add(ea); }
    else if (Q.ear === 'point') { const ea = part(new THREE.ConeGeometry(Q.headR * 0.4, Q.headR * 0.7, 4), color); ea.position.set(s * Q.headR * 0.6, Q.headR * 0.85, 0); ea.rotation.z = s * -0.2; head.add(ea); }
    if (Q.horns) { const h = part(new THREE.ConeGeometry(Q.headR * 0.18, Q.headR * 1.1, 8), '#f4ecd0'); h.position.set(s * Q.headR * 0.8, Q.headR * 0.8, 0); h.rotation.z = s * -0.9; head.add(h); }
    if (Q.antlers) { const a = part(new THREE.CylinderGeometry(0.012, 0.02, Q.headR * 2.4, 6), '#8a6a48'); a.position.set(s * Q.headR * 0.5, Q.headR * 1.7, 0); a.rotation.z = s * -0.35; head.add(a); const b2 = part(new THREE.CylinderGeometry(0.01, 0.015, Q.headR * 1.0, 6), '#8a6a48'); b2.position.set(s * Q.headR * 0.95, Q.headR * 2.0, 0); b2.rotation.z = s * 0.5; head.add(b2); }
  }
  const tail = G(); tail.position.set(0, Q.bodyR * 0.2, -Q.bodyL / 2 - Q.bodyR * 0.8); body.add(tail); j.tail = tail;
  const tg = new THREE.CapsuleGeometry(0.03, Q.tail, 4, 8); tg.translate(0, Q.tail / 2, 0);
  const tm = part(tg, color); tm.rotation.x = -2.2; tail.add(tm);
  const legs = {};
  for (const [fz, zn] of [[1, 'F'], [-1, 'B']]) for (const [sx, sn2] of [[1, 'L'], [-1, 'R']]) {
    const lg = G(); lg.position.set(sx * Q.bodyR * 0.7, -Q.bodyR * 0.3, fz * Q.bodyL * 0.38); body.add(lg);
    const upper = Q.legH * 0.5 + Q.bodyR * 0.3;
    lg.add(limb(Q.legR, upper, color));
    const kn = G(); kn.position.y = -upper + 0.02; lg.add(kn);
    kn.add(limb(Q.legR * 0.9, Q.legH * 0.5, color));
    const hoof = part(new THREE.SphereGeometry(Q.legR * 1.2, 8, 6), dark); hoof.scale.y = 0.6; hoof.position.y = -Q.legH * 0.5 + Q.legR * 0.7; kn.add(hoof);
    legs[zn + sn2] = { lg, kn, upper };
  }
  const sh = part(new THREE.CircleGeometry(Q.bodyL * 0.6, 20), '#000000', { basic: true, ink: false });
  sh.material.transparent = true; sh.material.opacity = 0.22; sh.material.depthWrite = false; sh.scale.set(0.6, 1, 1); sh.rotation.x = -PI / 2; sh.position.y = 0.01; root.add(sh);
  const k = spec.scale || 1; root.scale.setScalar(k);
  const c = { type: 'quad', root, j, legs, Q, scale: k, seed: spec.seed || 1, hop: 0, eyes, legH: Q.legH, stepLen: Q.legH * 1.4, face: null, shadow: sh };
  const rest = body.position.y;
  c.reset = () => { body.position.set(0, rest, 0); body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); tail.rotation.set(0, 0, 0); for (const n in legs) { legs[n].lg.rotation.set(0, 0, 0); legs[n].kn.rotation.set(0, 0, 0); } c.hop = 0; };
  c.pose = (name, t, p) => {
    c.reset();
    const gait = (ph, amp, off) => { for (const n in legs) { const front = n[0] === 'F'; const left = n[1] === 'L'; const phase = ph + ((front ? 0 : PI) + (left ? 0 : PI)) + (off && !front ? off : 0); legs[n].lg.rotation.x = -S(phase) * amp; legs[n].kn.rotation.x = Math.max(0, C(phase)) * amp * 1.2; } };
    if (name === 'walk') { gait(p.ph, 0.5); body.position.y = rest + 0.02 * (1 - Math.abs(S(p.ph))); tail.rotation.z = 0.3 * S(p.ph); head.rotation.x = 0.05 * S(p.ph * 2); }
    else if (name === 'run') { gait(p.ph, 0.85, 0.7); body.position.y = rest + 0.05 * Math.abs(S(p.ph)); body.rotation.x = 0.06 * S(p.ph); tail.rotation.x = -0.3; }
    else if (name === 'jump') {
      const u = clamp(p.u), air = clamp((u - 0.25) / 0.55);
      c.hop = (p.h ?? 0.6 * k) * 4 * air * (1 - air) * (u > 0.25 && u < 0.8 ? 1 : 0);
      const cr = u < 0.2 ? smoothstep(0, 0.2, u) : u > 0.8 ? 1 - smoothstep(0.8, 0.92, u) : 0;
      for (const n in legs) { legs[n].lg.rotation.x = (n[0] === 'F' ? -0.9 : 0.6) * (1 - cr) * S(air * PI) - 0.3 * cr; legs[n].kn.rotation.x = 0.8 * cr; }
      body.position.y = rest - 0.1 * cr; body.rotation.x = -0.2 * S(air * PI);
    } else if (name === 'sit') { body.rotation.x = -0.5; body.position.y = rest - Q.legH * 0.35; legs.BL.lg.rotation.x = -1.2; legs.BR.lg.rotation.x = -1.2; legs.BL.kn.rotation.x = 1.6; legs.BR.kn.rotation.x = 1.6; head.rotation.x = 0.4; tail.rotation.z = 0.4 * S(t * 3); }
    else { const b = S(t * 2.4); body.scale.y = 1 + 0.015 * b; head.rotation.y = 0.2 * S(t * 0.9); head.rotation.x = 0.06 * S(t * 1.4); tail.rotation.z = 0.5 * S(t * 4); }
    // blink
    const x = (t + c.seed * 3.7) % 3.4, bl = x < 0.12 ? S((PI * x) / 0.12) : 0; eyes.forEach((e) => { e.scale.y = lerp(1, 0.08, bl); });
    return { name, hop: c.hop };
  };
  c.update = (o) => { c.pose(o.clip, o.t, { ph: o.ph, u: o.u, h: o.h }); c.root.position.y += c.hop; shadowFor(c); };
  return c;
}

// ---------- BLOB (the clay-jar style creature) ----------
export function buildBlob(spec = {}, pal) {
  const col = { body: pal.hero, skin: pal.hero, cheek: '#ff8a7a', ...(spec.colors || {}) };
  const R = spec.size || 0.5;
  const root = G(), j = { root };
  const body = G(); body.position.y = R; root.add(body); j.body = body;
  const bm = part(new THREE.SphereGeometry(R, 28, 20), col.body); bm.scale.set(1, 0.95, 0.95); body.add(bm);
  const face = buildFace(R, col); face.g.position.y = R * 0.1; body.add(face.g);
  const feet = [];
  for (const s of [1, -1]) { const f = part(new THREE.SphereGeometry(R * 0.22, 10, 8), col.shoe || pal.heroDark); f.scale.set(1, 0.6, 1.3); f.position.set(s * R * 0.4, -R * 0.92, R * 0.1); body.add(f); feet.push(f); }
  if (spec.antenna) { const a = part(new THREE.SphereGeometry(R * 0.1, 8, 6), pal.accent); a.position.y = R * 1.15; body.add(a); }
  const sh = part(new THREE.CircleGeometry(R * 1.1, 24), '#000000', { basic: true, ink: false });
  sh.material.transparent = true; sh.material.opacity = 0.22; sh.material.depthWrite = false; sh.rotation.x = -PI / 2; sh.position.y = 0.01; root.add(sh);
  root.scale.setScalar(spec.scale || 1);
  const c = { type: 'blob', root, j, scale: spec.scale || 1, seed: spec.seed || 1, hop: 0, face, R, legH: R, stepLen: R * 1.4, shadow: sh };
  c.pose = (name, t, p) => {
    body.scale.set(1, 1, 1); body.rotation.set(0, 0, 0); body.position.y = R; c.hop = 0;
    const hopper = (ph, h) => { const a = Math.abs(S(ph)); const sq = 1 - a; body.position.y = R * (1 - 0.18 * sq); body.scale.set(1 + 0.15 * sq, 1 - 0.18 * sq + 0.1 * a, 1 + 0.15 * sq); c.hop = h * a; };
    if (name === 'walk') hopper(p.ph / 2 * 1.0, 0.18 * R / 0.5); else if (name === 'run') hopper(p.ph / 2, 0.35 * R / 0.5);
    else if (name === 'jump') {
      const u = clamp(p.u), air = clamp((u - 0.25) / 0.55), cr = u < 0.2 ? smoothstep(0, 0.2, u) : u > 0.8 ? 1 - smoothstep(0.8, 0.92, u) : 0;
      c.hop = (p.h ?? 1.2 * R) * 4 * air * (1 - air) * (u > 0.25 && u < 0.8 ? 1 : 0);
      const st = u > 0.2 && u < 0.8 ? 0.15 * S(air * PI) : 0;
      body.scale.set(1 + 0.25 * cr - st * 0.6, 1 - 0.3 * cr + st, 1 + 0.25 * cr - st * 0.6); body.position.y = R * (1 - 0.25 * cr);
    } else { const b = S(t * 2.4); body.scale.set(1 - 0.012 * b, 1 + 0.025 * b, 1 - 0.012 * b); body.rotation.z = 0.04 * S(t * 1.1); }
    return { name };
  };
  c.update = (o) => {
    c.pose(o.clip, o.t, { ph: o.ph, u: o.u, h: o.h });
    applyFace(face, o.emote || 'neutral', o.prevEmote || 'neutral', o.emoteW ?? 1, o.t, c.seed, o.talk || 0, false);
    c.root.position.y += c.hop; shadowFor(c);
  };
  return c;
}

function shadowFor(c) {
  const h = c.hop / Math.max(c.scale, 1e-3);
  c.shadow.scale.setScalar(Math.max(0.35, 1 - h * 0.35)); c.shadow.material.opacity = 0.22 * Math.max(0.3, 1 - h * 0.4);
  c.shadow.position.y = 0.01 - c.hop / Math.max(c.scale, 1e-3);   // keep the shadow on the ground while the body hops
}

// ---------- biped runtime update (clip blend + face + look-at) ----------
function finishCharacter(c, CLIPS) {
  c.update = (o) => {
    const J = c.j;
    c._bob = 0; c._eyesClosed = false;
    let snapA = null;
    if (o.prevClip && o.clipW < 1) snapA = c.pose(o.prevClip, o.prevT ?? o.t, { ph: o.prevPh ?? o.ph, u: o.prevU ?? o.u, h: o.h, amp: o.amp });
    const bobA = c._bob, eyesA = c._eyesClosed; c._bob = 0; c._eyesClosed = false;
    const snapB = c.pose(o.clip, o.t, { ph: o.ph, u: o.u, h: o.h, amp: o.amp });
    if (snapA) { J.hips.position.y += 0; blendSnap(c, snapA, snapB, o.clipW); c._bob = lerp(bobA, c._bob, o.clipW); c._eyesClosed = c._eyesClosed || (eyesA && o.clipW < 1); }
    if (c._bob && !c._noGround) J.hips.position.y += c._bob;
    c._noGround = false;
    // look-at: aim the head at a world point
    if (o.look && o.lookW > 0) {
      c.root.updateWorldMatrix(true, true);
      const v = J.head.parent.worldToLocal(o.look.clone());
      const dx = v.x - J.head.position.x, dy = v.y - J.head.position.y, dz = v.z - J.head.position.z;
      const yaw = clamp(Math.atan2(dx, dz), -0.9, 0.9), pitch = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.6);
      J.head.rotation.y = lerp(J.head.rotation.y, yaw, o.lookW); J.head.rotation.x = lerp(J.head.rotation.x, pitch, o.lookW);
    }
    applyFace(c.face, o.emote || 'neutral', o.prevEmote || 'neutral', o.emoteW ?? 1, o.t, c.seed, o.talk || 0, c._eyesClosed);
    c.root.position.y += c.hop; shadowFor(c);
  };
  return c;
}

export function buildCharacter(spec, pal) {
  const t = spec.type || 'biped';
  const c = t === 'quad' ? buildQuad(spec, pal) : t === 'blob' ? buildBlob(spec, pal) : buildBiped(spec, pal);
  return c;
}
