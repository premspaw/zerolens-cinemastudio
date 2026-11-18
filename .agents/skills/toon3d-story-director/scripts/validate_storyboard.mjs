// validate_storyboard.mjs - dependency-free. Run BEFORE rendering. Exit code 1 = errors (do not render).
// Usage: node validate_storyboard.mjs storyboard.json
import fs from 'node:fs';
import { VOCAB, isActorFace } from './vocab.mjs';

const file = process.argv[2];
if (!file) { console.error('usage: node validate_storyboard.mjs storyboard.json'); process.exit(2); }
let spec;
try { spec = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error('Invalid JSON: ' + e.message); process.exit(1); }

const errs = [], warns = [];
const err = (p, m) => errs.push(`${p}: ${m}`);
const warn = (p, m) => warns.push(`${p}: ${m}`);
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const isVec = (a, n = 3) => Array.isArray(a) && a.length === n && a.every(isNum);
const oneOf = (p, v, list, what) => { if (!list.includes(v)) err(p, `unknown ${what} "${v}". Allowed: ${list.join(', ')}`); };
const HEIGHT = { kid: 1.0, adult: 1.7, elder: 1.6, chibi: 1.1 };

// ---- meta / style / characters ----
const meta = spec.meta || {};
if (!/^\d+:\d+$/.test(meta.aspect || '')) err('meta.aspect', 'use "9:16", "16:9" or "1:1"');
if (!isNum(meta.duration) || meta.duration <= 0) err('meta.duration', 'number of seconds required');
if (meta.duration > 60) warn('meta.duration', 'over 60 s: consider splitting into several storyboards');
const chars = spec.characters || {};
for (const [id, c] of Object.entries(chars)) {
  const p = `characters.${id}`;
  oneOf(p + '.type', c.type || 'biped', VOCAB.bodyTypes, 'body type');
  if ((c.type || 'biped') === 'biped') {
    if (c.build) oneOf(p + '.build', c.build, VOCAB.builds, 'build');
    if (c.hair) oneOf(p + '.hair', c.hair, VOCAB.hair, 'hair');
    (c.accessories || []).forEach((a) => oneOf(p + '.accessories', a, VOCAB.accessories, 'accessory'));
    if (c.skin && !VOCAB.skins.includes(c.skin) && !/^#[0-9a-f]{6}$/i.test(c.skin)) err(p + '.skin', 'use one of ' + VOCAB.skins.join(', ') + ' or a #hex');
  }
  if (c.type === 'quad') oneOf(p + '.kind', c.kind || 'dog', VOCAB.quads, 'quad kind');
}

// ---- scenes ----
const scenes = spec.scenes;
if (!Array.isArray(scenes) || !scenes.length) { err('scenes', 'at least one scene required'); report(); }
let prevEnd = 0, prevShot = null;
scenes.forEach((s, i) => {
  const P = `scenes[${i}](${s.id || '?'})`;
  if (!isNum(s.start) || !isNum(s.end) || s.end <= s.start) { err(P, 'start/end must be numbers with end > start'); return; }
  if (Math.abs(s.start - prevEnd) > 1e-6) err(P + '.start', `scenes must tile the timeline: expected ${prevEnd}, got ${s.start}`);
  prevEnd = s.end;
  const dur = s.end - s.start;
  if (dur < 1.2) warn(P, `only ${dur.toFixed(2)} s: too short to read`);
  if (dur > 6) warn(P, `${dur.toFixed(2)} s: long for one shot; add a cut or a second camera move`);
  if (s.mood) oneOf(P + '.mood', s.mood, VOCAB.moods, 'mood');
  for (const k of ['in', 'out']) if (s[k]) oneOf(`${P}.${k}.type`, s[k].type, VOCAB.transitions, 'transition');

  // world
  const w = s.world || {};
  (w.layers || []).forEach((l, j) => { oneOf(`${P}.world.layers[${j}].kind`, l.kind, VOCAB.layerKinds, 'layer kind'); if (!isNum(l.z) || l.z > -20) warn(`${P}.world.layers[${j}].z`, 'ridges belong behind the action (z <= -20)'); });
  if ((w.layers || []).length < 2) warn(P + '.world.layers', 'fewer than 2 depth layers: parallax will feel flat (aim for 3)');
  const propIds = new Set();
  (w.props || []).forEach((p, j) => { oneOf(`${P}.world.props[${j}].prop`, p.prop, VOCAB.props, 'prop'); if (p.id) propIds.add(p.id); if (!p.attach && !isVec(p.pos)) err(`${P}.world.props[${j}].pos`, '[x,y,z] required'); });
  (w.scatter || []).forEach((p, j) => { oneOf(`${P}.world.scatter[${j}].prop`, p.prop, VOCAB.props, 'prop'); if (!isVec(p.area, 4)) err(`${P}.world.scatter[${j}].area`, '[xmin,zmin,xmax,zmax]'); });
  (w.particles || []).forEach((p, j) => { oneOf(`${P}.world.particles[${j}].kind`, p.kind, VOCAB.particles, 'particle kind'); if ((p.count || 120) > 400) warn(`${P}.world.particles[${j}].count`, 'over 400 particles'); });
  const total = (w.props || []).length + (w.scatter || []).reduce((a, b) => a + (b.count || 10), 0);
  if (total > 70) warn(P + '.world', `${total} props: heavy. Keep under ~70 for smooth preview`);

  // actors
  const actors = s.actors || [];
  if (actors.length > 3) warn(P + '.actors', `${actors.length} actors: keep to 3 or fewer for readable staging`);
  const ids = new Set(actors.map((a) => a.id || a.ref));
  actors.forEach((a, j) => {
    const AP = `${P}.actors[${j}]`;
    const ch = chars[a.ref];
    if (!ch) { err(AP + '.ref', `unknown character "${a.ref}"`); return; }
    const type = ch.type || 'biped';
    const sortedT = (arr, name) => { if (!Array.isArray(arr)) return; let last = -1; arr.forEach((k) => { if (!isNum(k.t)) err(`${AP}.${name}`, 't must be a number'); else { if (k.t < last) err(`${AP}.${name}`, 'keys must be sorted by t'); if (k.t > dur + 1e-6) warn(`${AP}.${name}`, `key at t=${k.t} is after the scene ends (${dur.toFixed(2)})`); last = k.t; } }); };
    (a.path || []).forEach((k) => { if (!isVec(k.pos)) err(AP + '.path', 'pos must be [x,y,z]'); if (k.ease) oneOf(AP + '.path.ease', k.ease, VOCAB.eases, 'ease'); });
    sortedT(a.path, 'path'); sortedT(a.clips, 'clips'); sortedT(a.emote, 'emote');
    (a.clips || []).forEach((k) => oneOf(AP + '.clips', k.clip, VOCAB.clips[type], `clip for ${type}`));
    (a.emote || []).forEach((k) => oneOf(AP + '.emote', k.emote, VOCAB.emotes, 'emote'));
    const modes = Array.isArray(a.face) ? a.face.map((f) => f.mode) : [a.face || 'travel'];
    modes.forEach((m) => { if (!(VOCAB.faceModes.includes(m) || (isActorFace(m) && ids.has(m.slice(6))))) err(AP + '.face', `bad face mode "${m}"`); });
    (a.talk || []).forEach((k) => { if (!(k.t1 > k.t0)) err(AP + '.talk', 't1 must be > t0'); });
    (a.look || []).forEach((k) => { const t = k.target; if (t && t !== 'camera' && !Array.isArray(t) && !(t.actor ? ids.has(t.actor) : propIds.has(t.prop))) err(AP + '.look', `look target not found: ${JSON.stringify(t)}`); });
    if ((a.clips || []).some((k) => k.clip === 'walk' || k.clip === 'run') && (a.path || []).length < 2 && !(a.clips || []).some((k) => k.inPlace)) warn(AP, 'walk/run on a single-key path: legs will not cycle (add a second path key or "inPlace": true)');
  });
  (s.links || []).forEach((l, j) => { for (const e of [l.from, l.to]) { if (!e || !(e.actor ? ids.has(e.actor) : propIds.has(e.prop))) err(`${P}.links[${j}]`, 'link endpoint not found (actor id or prop id)'); } });

  // camera
  const cam = s.camera;
  if (!cam) err(P + '.camera', 'required'); else {
    if (cam.shot) oneOf(P + '.camera.shot', cam.shot, VOCAB.shots, 'shot'); else warn(P + '.camera.shot', 'add a "shot" label so reviewers can check variety');
    if (cam.shot && cam.shot === prevShot && cam.shot !== 'static') warn(P + '.camera.shot', `same shot type as the previous scene ("${cam.shot}"): vary the camera`);
    prevShot = cam.shot;
    if (cam.orbit) { for (const k of ['radius', 'angle', 'height']) if (!isVec(cam.orbit[k], 2)) err(P + `.camera.orbit.${k}`, '[from,to] required'); }
    else if (!(cam.keys || []).length) err(P + '.camera.keys', 'at least one key (or an orbit)');
    (cam.keys || []).forEach((k) => { if (k.fov != null && (k.fov < 20 || k.fov > 75)) warn(P + '.camera.keys', `fov ${k.fov} outside 20-75`); if (k.ease) oneOf(P + '.camera.keys.ease', k.ease, VOCAB.eases, 'ease'); });
    // framing heuristic: first actor's height as a fraction of the frame height at the first key
    const k0 = (cam.keys || [])[0], a0 = actors[0];
    if (k0 && Array.isArray(k0.pos) && a0 && a0.path && a0.path[0]) {
      const ch = chars[a0.ref] || {}; const H = (ch.type === 'quad' ? 0.8 : ch.type === 'blob' ? (ch.size || 0.5) * 2 : HEIGHT[ch.build || 'adult']) * (ch.scale || 1) * (a0.scale || 1);
      const d = Math.hypot(...k0.pos.map((v, i) => v - a0.path[0].pos[i])); const vis = 2 * d * Math.tan(((k0.fov || 40) * Math.PI) / 360);
      const frac = H / vis;
      if (frac > 0.45) warn(P + '.camera', `lead actor fills ${(frac * 100).toFixed(0)}% of frame height at the first key: very tight. Pull back unless this is a deliberate close-up`);
      if (frac < 0.06) warn(P + '.camera', `lead actor is only ${(frac * 100).toFixed(0)}% of frame height: too small to read. Move the camera closer`);
    }
  }
  (s.captions || []).forEach((c, j) => { if ((c.text || '').split(/\s+/).length > 9) warn(`${P}.captions[${j}]`, 'more than 9 words: shorten'); if (c.t + (c.dur || 2) > dur + 0.01) warn(`${P}.captions[${j}]`, 'caption runs past the end of the scene'); });
});
if (isNum(meta.duration) && Math.abs(prevEnd - meta.duration) > 0.05) warn('meta.duration', `scenes end at ${prevEnd} but meta.duration is ${meta.duration}`);

report();
function report() {
  warns.forEach((w) => console.log('WARN  ' + w));
  errs.forEach((e) => console.log('ERROR ' + e));
  console.log(`\n${errs.length} error(s), ${warns.length} warning(s)`);
  process.exit(errs.length ? 1 : 0);
}
