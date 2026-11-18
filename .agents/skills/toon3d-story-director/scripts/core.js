// core.js - math, easing, palette, toon material, ink outline. Deterministic: no Math.random, no Date.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- math ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;

export function rng(seed = 1) {            // mulberry32: same seed -> same numbers, always
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const E = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outSine: (t) => Math.sin((t * Math.PI) / 2),
  inBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return c3 * t * t * t - c1 * t * t; },
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outElastic: (t) => (t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  outBounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
  hold: (t) => (t < 1 ? 0 : 1),
};
export const ease = (name, t) => (E[name] || E.inOutSine)(clamp(t));

// ---------- keyframes ----------
// Keys are { t, ...fields, ease? }. `ease` shapes the segment that ENDS at that key.
// Missing fields carry forward from the previous key.
export function normKeys(keys, defaults = {}) {
  const out = [];
  let prev = { ...defaults };
  for (const k of [...keys].sort((a, b) => a.t - b.t)) { prev = { ...prev, ...k }; out.push(prev); }
  return out;
}
export function segment(keys, t) {
  const n = keys.length;
  if (t <= keys[0].t) return [keys[0], keys[0], 0];
  if (t >= keys[n - 1].t) return [keys[n - 1], keys[n - 1], 0];
  let i = 0;
  while (i < n - 2 && keys[i + 1].t <= t) i++;
  const a = keys[i], b = keys[i + 1];
  return [a, b, ease(b.ease || 'inOutSine', (t - a.t) / Math.max(1e-6, b.t - a.t))];
}
export const lerpArr = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));

// ---------- global look ----------
export const STYLE = { ink: true, inkColor: '#1b1330', inkScale: 1, steps: 3 };
export function setStyle(s = {}) {
  STYLE.ink = true; STYLE.inkColor = '#1b1330'; STYLE.inkScale = 1; STYLE.steps = 3;
  const o = s.outline || {};
  if ('enabled' in o) STYLE.ink = !!o.enabled;
  if (o.color) STYLE.inkColor = o.color;
  if (o.scale) STYLE.inkScale = o.scale;
  if (s.rampSteps) STYLE.steps = s.rampSteps;
}

// ---------- toon material ----------
const _ramps = {};
export function ramp(steps = 3) {
  if (_ramps[steps]) return _ramps[steps];
  const data = new Uint8Array(steps);
  for (let i = 0; i < steps; i++) data[i] = Math.round(255 * (0.42 + 0.58 * (i / (steps - 1))));
  const tex = new THREE.DataTexture(data, steps, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return (_ramps[steps] = tex);
}
export function toonMat(color, o = {}) {
  if (o.basic) return new THREE.MeshBasicMaterial({ color, fog: o.fog !== false });
  const m = new THREE.MeshToonMaterial({
    color, gradientMap: ramp(o.steps || STYLE.steps),
    emissive: o.emissive || 0x000000, emissiveIntensity: o.emissiveIntensity ?? 1,
  });
  if (o.opacity != null && o.opacity < 1) { m.transparent = true; m.opacity = o.opacity; }
  if (o.fog === false) m.fog = false;
  return m;
}

// ---------- ink outline (inverted hull) ----------
const _hulls = new WeakMap();
function hullGeometry(g) {
  let h = _hulls.get(g);
  if (h) return h;
  h = g.clone();
  h.deleteAttribute('uv'); h.deleteAttribute('normal');
  h = mergeVertices(h, 1e-4);           // weld seams so the shell does not crack at hard edges
  h.computeVertexNormals();
  _hulls.set(g, h);
  return h;
}
function inkMat(color, thick) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.userData.uInk = { value: thick };
  m.onBeforeCompile = (s) => {
    s.uniforms.uInk = m.userData.uInk;
    s.vertexShader = 'uniform float uInk;\n' +
      s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * uInk;');
  };
  m.customProgramCacheKey = () => 'toon3d-ink';
  return m;
}
export function addInk(mesh, thick) {
  const g = mesh.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const t = (typeof thick === 'number' ? thick : clamp(0.055 * g.boundingSphere.radius, 0.008, 0.14)) * STYLE.inkScale;
  const hull = new THREE.Mesh(hullGeometry(g), inkMat(STYLE.inkColor, t));
  hull.userData.isInk = true;
  mesh.add(hull);
  return hull;
}
export function part(geo, color, o = {}) {
  if (o.flat) { geo = geo.index ? geo.toNonIndexed() : geo.clone(); geo.computeVertexNormals(); }   // faceted look (MeshToonMaterial has no flatShading flag)
  const m = new THREE.Mesh(geo, toonMat(color, o));
  if (o.ink !== false && !o.basic && STYLE.ink) addInk(m, o.ink);
  return m;
}

// ---------- soft glow sprite (additive halo for sun, lantern, flame) ----------
let _glow;
export function glowTexture() {
  if (_glow) return _glow;
  const N = 64, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2;
    const a = Math.pow(clamp(1 - r), 2.2);
    const i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.round(255 * a);
  }
  _glow = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  _glow.needsUpdate = true;
  return _glow;
}
export function glow(color, size = 2, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  s.scale.setScalar(size);
  return s;
}

// ---------- palette (derive every colour from a hero colour + mood) ----------
export const MOODS = {
  golden_hour: { skyTop: '#6a74c9', skyBot: '#ffb27a', fog: '#f6b98f', fogD: 0.010, ground: '#a9b552', tint: '#ffb27a',
    key: '#ffd9a8', keyI: 2.6, keyDir: [-0.5, 0.7, 0.6], hemiSky: '#9fb0ff', hemiGnd: '#b98a5a', hemiI: 1.0, rim: '#ff9a6a', rimI: 1.6, rimDir: [0.6, 0.4, -0.7] },
  noon: { skyTop: '#4aa3ff', skyBot: '#cfeeff', fog: '#d7f0ff', fogD: 0.008, ground: '#7cc65b', tint: '#ffffff',
    key: '#fff6e0', keyI: 2.8, keyDir: [-0.4, 0.9, 0.5], hemiSky: '#bcd8ff', hemiGnd: '#9fb57a', hemiI: 1.1, rim: '#bfe3ff', rimI: 0.9, rimDir: [0.5, 0.4, -0.7] },
  dawn: { skyTop: '#7e8fd8', skyBot: '#ffc9a8', fog: '#ffd8c2', fogD: 0.012, ground: '#9fb86a', tint: '#ffc9a8',
    key: '#ffe1c4', keyI: 2.2, keyDir: [0.5, 0.5, 0.6], hemiSky: '#b7c4ff', hemiGnd: '#b89a7a', hemiI: 1.0, rim: '#ffb59a', rimI: 1.4, rimDir: [-0.6, 0.4, -0.7] },
  dusk: { skyTop: '#3b2f7a', skyBot: '#ff7a8a', fog: '#c46a90', fogD: 0.014, ground: '#6d7a52', tint: '#ff7a8a',
    key: '#ffb08a', keyI: 1.9, keyDir: [-0.5, 0.5, 0.6], hemiSky: '#8a7cff', hemiGnd: '#5a4a6a', hemiI: 0.9, rim: '#7aa0ff', rimI: 1.7, rimDir: [0.6, 0.4, -0.7] },
  night: { skyTop: '#0a0f2e', skyBot: '#27336b', fog: '#1b2552', fogD: 0.016, ground: '#2d4a4a', tint: '#4a5aa0',
    key: '#9db6ff', keyI: 1.5, keyDir: [-0.3, 0.8, 0.5], hemiSky: '#6a7cff', hemiGnd: '#1a2040', hemiI: 0.8, rim: '#6fe0ff', rimI: 1.5, rimDir: [0.6, 0.4, -0.7] },
  storm: { skyTop: '#2b3342', skyBot: '#6b7686', fog: '#6f7a88', fogD: 0.020, ground: '#58704a', tint: '#6b7686',
    key: '#cfd8e8', keyI: 1.6, keyDir: [-0.3, 0.8, 0.5], hemiSky: '#8a97aa', hemiGnd: '#4a5560', hemiI: 0.9, rim: '#9ab0d0', rimI: 0.9, rimDir: [0.6, 0.4, -0.7] },
  mist: { skyTop: '#9fb4c4', skyBot: '#e8eef0', fog: '#e4ecee', fogD: 0.030, ground: '#8fb08a', tint: '#e8eef0',
    key: '#ffffff', keyI: 1.8, keyDir: [-0.3, 0.9, 0.4], hemiSky: '#d8e4ea', hemiGnd: '#8aa090', hemiI: 1.1, rim: '#ffffff', rimI: 0.7, rimDir: [0.5, 0.4, -0.7] },
  pastel: { skyTop: '#a9c8ff', skyBot: '#ffe0f0', fog: '#ffeaf5', fogD: 0.010, ground: '#b6e3a2', tint: '#ffe0f0',
    key: '#fff2f8', keyI: 2.4, keyDir: [-0.4, 0.8, 0.5], hemiSky: '#d8e6ff', hemiGnd: '#e8c8d8', hemiI: 1.1, rim: '#ffd0f0', rimI: 1.1, rimDir: [0.5, 0.4, -0.7] },
};
const hex = (c) => '#' + c.getHexString();
export const mix = (a, b, t) => hex(new THREE.Color(a).lerp(new THREE.Color(b), t));

export function derivePalette(heroHex = '#e8644a', mood = 'golden_hour') {
  const M = MOODS[mood] || MOODS.golden_hour;
  const hero = new THREE.Color(heroHex), hsl = {};
  hero.getHSL(hsl);
  const accent = new THREE.Color().setHSL((hsl.h + 0.5) % 1, clamp(hsl.s, 0.45, 0.8), 0.55);
  const T = M.tint;
  return {
    mood, hero: hex(hero), heroDark: mix(hero, '#1b1330', 0.35), heroLight: mix(hero, '#ffffff', 0.35), accent: hex(accent),
    skyTop: M.skyTop, skyBot: M.skyBot, fog: M.fog, fogD: M.fogD,
    ground: mix(M.ground, T, 0.15), groundFar: mix(M.ground, M.fog, 0.5),
    foliage: mix('#4fa04a', T, 0.25), foliage2: mix('#7bc65a', T, 0.25), trunk: mix('#7a4e32', T, 0.2),
    rock: mix('#9a93a5', T, 0.25), snow: '#f4f6ff', house: mix('#f1d9b5', T, 0.2), roof: mix('#c4553b', T, 0.15),
    stone: mix('#c9b6a2', T, 0.2), cloud: mix('#ffffff', M.skyBot, 0.25), ink: '#1b1330', warm: '#ffcf6b',
    lights: { key: M.key, keyI: M.keyI, keyDir: M.keyDir, sky: M.hemiSky, gnd: M.hemiGnd, hemiI: M.hemiI, rim: M.rim, rimI: M.rimI, rimDir: M.rimDir },
  };
}
