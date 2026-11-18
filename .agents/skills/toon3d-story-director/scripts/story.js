// story.js - turns a storyboard JSON into a deterministic three.js scene.
// update(t) is a PURE FUNCTION of time: scrub anywhere, render frame N, always the same picture.
import * as THREE from 'three';
import { clamp, lerp, smoothstep, ease, normKeys, segment, lerpArr, setStyle, derivePalette, TAU } from './core.js';
import { buildCharacter } from './characters.js';
import { makeSky, makeGround, makeRidge, makeProp, scatter, makeParticles, makeLink } from './world.js';
import { isActorFace } from './vocab.mjs';

const PI = Math.PI, S = Math.sin, C = Math.cos;
const rad = (d) => (d * PI) / 180;
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const angLerp = (a, b, u) => a + ((((b - a + PI) % TAU) + TAU) % TAU - PI) * u;

export function sizeForAspect(aspect = '9:16', long = 1280) {
  const [w, h] = aspect.split(':').map(Number);
  return w >= h ? { width: long, height: Math.round((long * h) / w) } : { width: Math.round((long * w) / h), height: long };
}

// ---------- paths ----------
function prepPath(path) {
  const keys = normKeys(path && path.length ? path : [{ t: 0, pos: [0, 0, 0] }], { pos: [0, 0, 0], rotY: 0 });
  const segs = []; let acc = 0;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1], dx = b.pos[0] - a.pos[0], dz = b.pos[2] - a.pos[2], len = Math.hypot(dx, dz);
    segs.push({ t0: a.t, t1: b.t, len, acc0: acc, heading: len > 1e-4 ? Math.atan2(dx, dz) : null, ease: b.ease || 'inOutSine' });
    acc += len;
  }
  return { keys, segs, total: acc };
}
const posAt = (P, t) => { const [a, b, u] = segment(P.keys, t); return lerpArr(a.pos, b.pos, u); };
function distAt(P, t) {
  let d = 0;
  for (const s of P.segs) {
    if (t >= s.t1) d = s.acc0 + s.len;
    else { if (t > s.t0) d = s.acc0 + s.len * ease(s.ease, (t - s.t0) / (s.t1 - s.t0)); break; }
  }
  return d;
}
function headingAt(P, t, turn = 0.28) {
  let idx = -1;
  P.segs.forEach((s, i) => { if (s.t0 <= t && s.heading != null) idx = i; });
  if (idx < 0) { const f = P.segs.find((s) => s.heading != null); return f ? f.heading : 0; }
  let prevH = P.segs[idx].heading;
  for (let i = idx - 1; i >= 0; i--) if (P.segs[i].heading != null) { prevH = P.segs[i].heading; break; }
  return angLerp(prevH, P.segs[idx].heading, smoothstep(0, turn, t - P.segs[idx].t0));
}
const lastKey = (keys, t) => { let i = -1; keys.forEach((k, n) => { if (k.t <= t) i = n; }); return i; };

// ---------- build one scene ----------
function buildScene(sc, spec, style) {
  const grp = new THREE.Group(); grp.visible = false;
  const pal = { ...derivePalette(style.hero, sc.mood || style.mood), ...(style.palette || {}), ...(sc.palette || {}) };
  const w = sc.world || {};
  const L = pal.lights;
  const key = new THREE.DirectionalLight(L.key, L.keyI); key.position.set(...L.keyDir.map((x) => x * 40)); grp.add(key);
  const rim = new THREE.DirectionalLight(L.rim, L.rimI); rim.position.set(...L.rimDir.map((x) => x * 40)); grp.add(rim);
  grp.add(new THREE.HemisphereLight(L.sky, L.gnd, L.hemiI));
  const sky = makeSky(pal); grp.add(sky);
  if (w.ground !== false) grp.add(makeGround(pal, w.ground || {}));
  (w.layers || []).forEach((l) => { if (l.kind === 'ridge') grp.add(makeRidge(pal, l)); });

  const ticks = [], props = {}, actors = [], links = [], particles = [];
  const dur = sc.end - sc.start;

  // actors first (props may attach to them)
  for (const a of sc.actors || []) {
    const cs = { ...(spec.characters || {})[a.ref], ...(a.override || {}) };
    cs.scale = (cs.scale || 1) * (a.scale || 1);
    const char = buildCharacter(cs, pal);
    grp.add(char.root);
    grp.updateMatrixWorld(true);
    const headY = new THREE.Box3().setFromObject(char.root).max.y - char.root.position.y;
    char.update({ clip: 'idle', t: 0, ph: 0, u: 0 });
    actors.push({
      id: a.id || a.ref, spec: a, char, headY,
      P: prepPath(a.path), clips: normKeys(a.clips && a.clips.length ? a.clips : [{ t: 0, clip: 'idle' }]),
      emotes: normKeys(a.emote && a.emote.length ? a.emote : [{ t: 0, emote: 'neutral' }]),
      looks: a.look || [], talk: a.talk || [],
      faceKeys: Array.isArray(a.face) ? [...a.face].sort((x, y) => x.t - y.t) : [{ t: 0, mode: a.face || 'travel' }],
    });
  }
  const actorById = (id) => actors.find((x) => x.id === id);

  const addProp = (pr, o = {}) => {
    const p = makeProp(pr.prop, pal, { ...(pr.opts || {}), s: pr.s, seed: pr.seed, base: pr.pos });
    if (pr.pos) p.position.set(...pr.pos);
    p.rotation.y = rad(pr.rotY || 0);
    if (pr.attach) { const ac = actorById(pr.attach.actor); const j = ac.char.j[pr.attach.joint || 'handR']; j.add(p); if (pr.attach.offset) p.position.set(...pr.attach.offset); p.scale.setScalar(pr.attach.scale || 1 / ac.char.scale); }
    else grp.add(p);
    if (p.userData.tick) ticks.push((t) => p.userData.tick(t));
    if (pr.path) { const P = prepPath(pr.path); ticks.push((t) => { const v = posAt(P, t); p.position.set(v[0], v[1], v[2]); }); }
    if (pr.id) props[pr.id] = p;
    return p;
  };
  (w.props || []).forEach((pr) => addProp(pr));
  (w.scatter || []).forEach((s) => { const bag = []; scatter(s.prop, pal, s, bag); bag.forEach((p) => { grp.add(p); if (p.userData.tick) ticks.push((t) => p.userData.tick(t)); }); });
  (w.particles || []).forEach((pp) => { const o = makeParticles(pp.kind, pal, pp); grp.add(o); particles.push(o); });
  (sc.links || []).forEach((l) => { const line = makeLink(l); grp.add(line); links.push({ line, l }); });

  // camera keys
  const cam = sc.camera || { keys: [{ t: 0, pos: [0, 1.5, 6], look: [0, 1, 0] }] };
  const camKeys = normKeys(cam.keys && cam.keys.length ? cam.keys : [{ t: 0, pos: [0, 1.5, 6], look: [0, 1, 0] }], { fov: 40, roll: 0, look: [0, 1, 0], pos: [0, 1.5, 6] });
  return { sc, grp, sky, pal, fog: new THREE.FogExp2(pal.fog, pal.fogD * (w.fog ?? 1)), ticks, props, actors, actorById, links, particles, start: sc.start, end: sc.end, dur, camKeys, cam, captions: sc.captions || [] };
}

// ---------- create the story ----------
export function createStory(spec, { width, height } = {}) {
  const style = spec.style || {};
  setStyle(style);
  const size = width && height ? { width, height } : sizeForAspect((spec.meta && spec.meta.aspect) || '9:16');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, size.width / size.height, 0.1, 1200);
  scene.add(camera);
  const scenes = spec.scenes.map((s) => buildScene(s, spec, style));
  scenes.forEach((s) => scene.add(s.grp));
  const duration = (spec.meta && spec.meta.duration) || scenes[scenes.length - 1].end;

  const fadeMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false });
  const fade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fadeMat);
  fade.position.z = -0.5; fade.renderOrder = 999; fade.frustumCulled = false; camera.add(fade);

  let active = -1;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3();

  // resolve a point spec -> array at local time t. Forms: [x,y,z] | {actor,offset,lag} | {prop,offset}
  function point(S0, spec2, t, def = [0, 0, 0]) {
    if (!spec2) return def;
    if (Array.isArray(spec2)) return spec2;
    if (spec2.actor) {
      const a = S0.actorById(spec2.actor); if (!a) return def;
      const p = posAt(a.P, Math.max(0, t - (spec2.lag || 0))), off = spec2.offset || [0, a.headY * 0.8, 0];
      return [p[0] + off[0], p[1] + off[1], p[2] + off[2]];
    }
    if (spec2.prop) {
      const p = S0.props[spec2.prop]; if (!p) return def;
      const o = spec2.offset || [0, 0, 0]; return [p.position.x + o[0], p.position.y + o[1], p.position.z + o[2]];
    }
    return def;
  }

  function updateCamera(S0, t) {
    const cam = S0.cam; let pos, look, fov, roll;
    const [a, b, u] = segment(S0.camKeys, t);
    fov = lerp(a.fov, b.fov, u); roll = lerp(a.roll, b.roll, u);
    if (cam.orbit) {
      const o = cam.orbit, t0 = o.t0 ?? 0, t1 = o.t1 ?? S0.dur, k = ease(o.ease || 'inOutSine', (t - t0) / Math.max(1e-6, t1 - t0));
      const c0 = point(S0, o.center, t, [0, 1, 0]), r = lerp(o.radius[0], o.radius[1], k), ang = rad(lerp(o.angle[0], o.angle[1], k)), h = lerp(o.height[0], o.height[1], k);
      pos = [c0[0] + r * S(ang), c0[1] + h, c0[2] + r * C(ang)];
      const lo = o.lookOffset || [0, 0, 0]; look = [c0[0] + lo[0], c0[1] + lo[1], c0[2] + lo[2]];
      if (o.fov) fov = lerp(o.fov[0], o.fov[1], k);
    } else {
      pos = lerpArr(point(S0, a.pos, t, [0, 1.5, 6]), point(S0, b.pos, t, [0, 1.5, 6]), u);
      look = lerpArr(point(S0, a.look, t, [0, 1, 0]), point(S0, b.look, t, [0, 1, 0]), u);
    }
    if (cam.shake) {
      const sh = cam.shake, f = (sh.freq || 1.5) * TAU, n1 = S(t * f + 1.3) * 0.5 + S(t * f * 2.3 + 4.1) * 0.3 + S(t * f * 3.7 + 2.2) * 0.2;
      const n2 = S(t * f * 1.1 + 0.4) * 0.5 + S(t * f * 2.9 + 3.3) * 0.3 + S(t * f * 4.1 + 5.1) * 0.2, n3 = S(t * f * 0.9 + 2.2) * 0.6 + S(t * f * 3.1 + 1.1) * 0.4;
      pos = [pos[0] + sh.amp * n1, pos[1] + sh.amp * 0.7 * n2, pos[2]]; roll += (sh.rot ?? sh.amp * 4) * n3;
    }
    camPos.set(...pos); camLook.set(...look);
    camera.position.copy(camPos); camera.up.set(0, 1, 0); camera.lookAt(camLook); if (roll) camera.rotateZ(rad(roll));
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }

  function yawFor(S0, a, mode, tl, pos) {
    if (mode === 'travel') return headingAt(a.P, tl);
    if (mode === 'fixed') { const [k0, k1, u] = segment(a.P.keys, tl); return angLerp(rad(k0.rotY || 0), rad(k1.rotY || 0), u); }
    if (mode === 'camera') return Math.atan2(camPos.x - pos[0], camPos.z - pos[2]);
    if (isActorFace(mode)) { const o = S0.actorById(mode.slice(6)); if (o) { const q = posAt(o.P, tl); return Math.atan2(q[0] - pos[0], q[2] - pos[2]); } }
    return 0;
  }
  function fitFade() { const h = 2 * Math.tan(rad(camera.fov / 2)) * 0.5; fade.scale.set(h * camera.aspect * 1.05, h * 1.05, 1); }

  function update(t) {
    t = clamp(t, 0, duration);
    let si = scenes.findIndex((s) => t >= s.start && t < s.end); if (si < 0) si = scenes.length - 1;
    const S0 = scenes[si], tl = clamp(t - S0.start, 0, S0.dur);
    if (si !== active) { if (active >= 0) scenes[active].grp.visible = false; S0.grp.visible = true; scene.fog = S0.fog; active = si; }

    // 1) actor ground positions
    for (const a of S0.actors) { const p = posAt(a.P, tl); a.char.root.position.set(p[0], p[1], p[2]); }
    // 2) camera, then facing (facing may point at the camera)
    updateCamera(S0, tl); fitFade();
    for (const a of S0.actors) {
      const pos = posAt(a.P, tl), fk = a.faceKeys, fi = Math.max(0, lastKey(fk, tl)), fc = fk[fi], fp = fi > 0 ? fk[fi - 1] : null;
      const yc = yawFor(S0, a, fc.mode, tl, pos);
      a.char.root.rotation.y = fp ? angLerp(yawFor(S0, a, fp.mode, tl, pos), yc, smoothstep(0, 0.35, tl - fc.t)) : yc;
    }
    S0.sky.position.copy(camPos);
    // 3) poses
    for (const a of S0.actors) {
      const ci = Math.max(0, lastKey(a.clips, tl)), cur = a.clips[ci], prev = ci > 0 ? a.clips[ci - 1] : null, ctl = tl - cur.t;
      const dist = distAt(a.P, tl), stepLen = a.char.stepLen || 0.4, ph = cur.inPlace ? tl * (cur.speed || 1) * 6.2 : (dist / stepLen) * PI;
      const ei = Math.max(0, lastKey(a.emotes, tl)), ecur = a.emotes[ei], eprev = ei > 0 ? a.emotes[ei - 1] : null;
      let talk = 0; for (const k of a.talk) if (tl >= k.t0 && tl < k.t1) talk = k.amt ?? 1;
      let look = null, lookW = 0;
      if (a.looks.length) {
        const lk = normKeys(a.looks, { w: 1 }), li = lastKey(lk, tl);
        if (li >= 0) {
          const lc = lk[li], lp = li > 0 ? lk[li - 1] : null, bl = smoothstep(0, 0.3, tl - lc.t);
          const res = (k) => (k.target === 'camera' ? camPos.clone() : k.target ? V(point(S0, k.target, tl, [0, 1, 0])) : null);
          const pc = res(lc), pp = lp ? res(lp) : null;
          if (pc && pp) { look = pp.lerp(pc, bl); lookW = lerp(lp.w, lc.w, bl); } else if (pc) { look = pc; lookW = lc.w * bl; } else if (pp) { look = pp; lookW = lp.w * (1 - bl); }
        }
      }
      a.char.update({
        clip: cur.clip, t: ctl, ph, u: clamp(ctl / (cur.dur || 1)), h: cur.h, amp: cur.amp,
        prevClip: prev && prev.clip, prevT: prev && tl - prev.t, prevPh: ph, prevU: prev && clamp((tl - prev.t) / (prev.dur || 1)), clipW: prev ? smoothstep(0, 0.18, ctl) : 1,
        emote: ecur.emote, prevEmote: eprev ? eprev.emote : ecur.emote, emoteW: eprev ? smoothstep(0, 0.2, tl - ecur.t) : 1, talk, look, lookW,
      });
    }
    // 4) props, particles, links
    for (const f of S0.ticks) f(tl);
    for (const p of S0.particles) p.userData.update(tl);
    S0.grp.updateMatrixWorld(true);
    for (const { line, l } of S0.links) {
      const end = (e) => {
        if (e.actor) { const a = S0.actorById(e.actor); a.char.j[e.joint || 'handR'].getWorldPosition(tmp); return tmp.clone(); }
        const p = S0.props[e.prop]; return p.localToWorld(V(e.offset || [0, 0, 0]));
      };
      line.userData.set(end(l.from), end(l.to), l.sag);
    }
    // 5) fades
    let alpha = 0, col = '#000000';
    const tin = S0.sc.in, tout = S0.sc.out;
    if (tin && tin.type === 'fade') { alpha = Math.max(alpha, 1 - clamp(tl / (tin.dur || 0.4))); col = tin.color || col; }
    if (tout && tout.type === 'fade') { const a2 = clamp((tl - (S0.dur - (tout.dur || 0.4))) / (tout.dur || 0.4)); if (a2 > alpha) { alpha = a2; col = tout.color || col; } }
    fadeMat.color.set(col); fadeMat.opacity = alpha; fade.visible = alpha > 0.001;
    return { scene: si, local: tl };
  }

  function captionsAt(t) {
    const si = scenes.findIndex((s) => t >= s.start && t < s.end); if (si < 0) return [];
    const S0 = scenes[si], tl = t - S0.start;
    return S0.captions.filter((c) => tl >= c.t && tl < c.t + (c.dur || 2)).map((c) => ({ ...c, a: Math.min(smoothstep(c.t, c.t + 0.2, tl), 1 - smoothstep(c.t + (c.dur || 2) - 0.2, c.t + (c.dur || 2), tl)) }));
  }
  function setSize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); fitFade(); }
  function dispose() { scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); }); }

  update(0);
  return { scene, camera, update, duration, size, setSize, captionsAt, dispose, scenes };
}
