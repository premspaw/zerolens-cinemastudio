// ─────────────────────────────────────────────────────────────────────────────
// TOON 3D STORY DIRECTOR — Three.js Cel-Shaded / Clay-Toon 3D Engine
// Powered by .agents/skills/toon3d-story-director (vocab, core, characters,
// world, story, validate_storyboard).
// Converts any user prompt / beats into a validated Toon3D storyboard JSON
// and renders it in a self-contained Three.js WebGL 9:16 player.
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'fs';
import path from 'path';
import { VOCAB, isActorFace } from '../../../../../.agents/skills/toon3d-story-director/scripts/vocab.mjs';

const SKILL_DIR = path.join(process.cwd(), '.agents', 'skills', 'toon3d-story-director');
let _cachedImportMapJson = null;
let _cachedExampleSpec = null;

function getToon3dImportMapJson() {
  if (_cachedImportMapJson) return _cachedImportMapJson;
  const scriptsDir = path.join(SKILL_DIR, 'scripts');
  const rewriteSpecifiers = (src) =>
    src
      .replace(/from\s+['"]\.\/vocab\.mjs['"]/g, "from '@toon3d/vocab'")
      .replace(/from\s+['"]\.\/core\.js['"]/g, "from '@toon3d/core'")
      .replace(/from\s+['"]\.\/characters\.js['"]/g, "from '@toon3d/characters'")
      .replace(/from\s+['"]\.\/world\.js['"]/g, "from '@toon3d/world'")
      .replace(/from\s+['"]\.\/story\.js['"]/g, "from '@toon3d/story'");

  const toDataUri = (filename) => {
    const raw = fs.readFileSync(path.join(scriptsDir, filename), 'utf8');
    const rewritten = rewriteSpecifiers(raw);
    return `data:text/javascript;base64,${Buffer.from(rewritten, 'utf8').toString('base64')}`;
  };

  const mapObj = {
    imports: {
      three: 'https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js',
      'three/addons/': 'https://cdn.jsdelivr.net/npm/three@0.186.1/examples/jsm/',
      '@toon3d/vocab': toDataUri('vocab.mjs'),
      '@toon3d/core': toDataUri('core.js'),
      '@toon3d/characters': toDataUri('characters.js'),
      '@toon3d/world': toDataUri('world.js'),
      '@toon3d/story': toDataUri('story.js'),
      '@toon3d/toonkit': toDataUri('toonkit.js'),
    },
  };
  _cachedImportMapJson = JSON.stringify(mapObj);
  return _cachedImportMapJson;
}

function getExampleKiteSpec() {
  if (_cachedExampleSpec) return JSON.parse(JSON.stringify(_cachedExampleSpec));
  const exPath = path.join(SKILL_DIR, 'references', 'storyboard.example.json');
  _cachedExampleSpec = JSON.parse(fs.readFileSync(exPath, 'utf8'));
  return JSON.parse(JSON.stringify(_cachedExampleSpec));
}

export function validateToon3dSpec(spec) {
  const errs = [];
  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
  const isVec = (a, n = 3) => Array.isArray(a) && a.length === n && a.every(isNum);
  const oneOf = (p, v, list, what) => {
    if (!list.includes(v)) errs.push(`${p}: unknown ${what} "${v}"`);
  };

  const meta = spec?.meta || {};
  if (!/^\d+:\d+$/.test(meta.aspect || '')) errs.push('meta.aspect invalid');
  if (!isNum(meta.duration) || meta.duration <= 0) errs.push('meta.duration invalid');
  const chars = spec?.characters || {};
  for (const [id, c] of Object.entries(chars)) {
    const p = `characters.${id}`;
    oneOf(p + '.type', c.type || 'biped', VOCAB.bodyTypes, 'body type');
  }
  const scenes = spec?.scenes;
  if (!Array.isArray(scenes) || !scenes.length) {
    errs.push('scenes: at least one scene required');
    return { ok: false, errors: errs };
  }
  let prevEnd = 0;
  scenes.forEach((s, i) => {
    const P = `scenes[${i}]`;
    if (!isNum(s.start) || !isNum(s.end) || s.end <= s.start) {
      errs.push(`${P}: invalid start/end`);
      return;
    }
    if (Math.abs(s.start - prevEnd) > 1e-4) {
      errs.push(`${P}: scenes must tile timeline`);
    }
    prevEnd = s.end;
    if (s.mood) oneOf(P + '.mood', s.mood, VOCAB.moods, 'mood');
    const w = s.world || {};
    (w.props || []).forEach((p, j) => {
      oneOf(`${P}.world.props[${j}]`, p.prop, VOCAB.props, 'prop');
      if (!p.attach && !isVec(p.pos)) errs.push(`${P}.world.props[${j}].pos invalid`);
    });
  });
  return { ok: errs.length === 0, errors: errs };
}

function shortenCaptionWords(text, maxWords = 8) {
  const words = String(text || '')
    .replace(/[^\w\s.,!?'-]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return 'Every journey begins with one step.';
  return words.slice(0, maxWords).join(' ');
}

export function buildToon3dSpecFromBeats({ beats = [], storyboard = null, duration = 15, topic = '' } = {}) {
  if (storyboard?.toon3dSpec && validateToon3dSpec(storyboard.toon3dSpec).ok) {
    return storyboard.toon3dSpec;
  }

  const totalDur = Math.max(4, Number(duration) || 15);
  const fullText = `${topic || ''} ${storyboard?.title || ''} ${beats.map((b) => `${b?.headline || ''} ${b?.script || ''} ${b?.visualDesc || ''}`).join(' ')}`.toLowerCase();

  // If default Kite & Monsoon demo or kite topic, scale the official 4-scene reference story
  const isKiteDemo = !fullText.trim() || /kite|monsoon/.test(fullText);
  if (isKiteDemo) {
    const spec = getExampleKiteSpec();
    const scale = totalDur / (spec.meta.duration || 15);
    spec.meta.duration = totalDur;
    let cursor = 0;
    spec.scenes.forEach((sc, idx) => {
      const origDur = sc.end - sc.start;
      const newDur = idx === spec.scenes.length - 1 ? +(totalDur - cursor).toFixed(3) : +(origDur * scale).toFixed(3);
      sc.start = cursor;
      sc.end = +(cursor + newDur).toFixed(3);
      cursor = sc.end;
      const kScale = newDur / Math.max(0.1, origDur);
      (sc.world?.props || []).forEach((pr) => {
        if (Array.isArray(pr.path)) pr.path.forEach((k) => { k.t = +(k.t * kScale).toFixed(3); });
      });
      (sc.actors || []).forEach((ac) => {
        ['path', 'clips', 'emote', 'look'].forEach((arrKey) => {
          if (Array.isArray(ac[arrKey])) ac[arrKey].forEach((k) => { k.t = +(k.t * kScale).toFixed(3); });
        });
        if (Array.isArray(ac.face)) ac.face.forEach((k) => { k.t = +(k.t * kScale).toFixed(3); });
      });
      if (sc.camera?.keys) sc.camera.keys.forEach((k) => { k.t = +(k.t * kScale).toFixed(3); });
      if (sc.captions) {
        sc.captions.forEach((c) => {
          c.t = +(c.t * kScale).toFixed(2);
          c.dur = Math.min(+(c.dur * kScale).toFixed(2), Math.max(0.8, +(newDur - c.t - 0.1).toFixed(2)));
        });
      }
      if (Array.isArray(beats) && beats[idx]?.script && !/kite/i.test(beats[idx].script)) {
        sc.captions = [{ t: +(0.15 * newDur).toFixed(2), dur: +(0.72 * newDur).toFixed(2), text: shortenCaptionWords(beats[idx].script || beats[idx].headline) }];
      }
    });
    return spec;
  }

  // Dynamic Topic-Driven Toon3D Storyboard Builder
  const isNight = /night|star|moon|space|sleep|dream|dark/.test(fullText);
  const isStorm = /storm|rain|thunder|struggle|hard|fear|lost/.test(fullText);
  const isTemple = /temple|india|hanuman|spiritual|meditat|peace|monk|ancient|sacred|prayer/.test(fullText);
  const isBeach = /beach|ocean|sea|island|palm|summer|vacation|coast/.test(fullText);
  const isCat = /\bcat\b|kitten/.test(fullText);
  const isDeer = /\bdeer\b|forest|woods|nature/.test(fullText);

  const heroColor = isTemple ? '#f59e0b' : isBeach ? '#06b6d4' : isNight ? '#818cf8' : '#e8644a';
  const companionKind = isCat ? 'cat' : isDeer ? 'deer' : 'dog';
  const leadBuild = isTemple ? 'elder' : /kid|child|boy|girl|school/.test(fullText) ? 'kid' : 'adult';

  const sourceBeats = Array.isArray(beats) && beats.length > 0
    ? beats.slice(0, 5)
    : [
        { headline: 'Every journey starts small', script: topic || 'Every bold journey begins with a single step.' },
        { headline: 'Through the rising wind', script: 'Even when the path grows steep, keep moving forward.' },
        { headline: 'A quiet moment of clarity', script: 'Pause, breathe, and see how far you have climbed.' },
      ];

  const sceneCount = Math.max(2, sourceBeats.length);
  const moodCycle = isNight
    ? ['dusk', 'night', 'dawn', 'golden_hour']
    : isStorm
    ? ['noon', 'storm', 'dusk', 'dawn']
    : ['golden_hour', 'noon', 'dusk', 'dawn'];
  const shotCycle = ['parallax_truck', 'track', 'orbit', 'dolly', 'crane'];

  let cursor = 0;
  const scenes = sourceBeats.map((b, idx) => {
    const segDur = idx === sceneCount - 1 ? +(totalDur - cursor).toFixed(3) : +(totalDur / sceneCount).toFixed(3);
    const start = cursor;
    const end = +(cursor + segDur).toFixed(3);
    cursor = end;

    const mood = moodCycle[idx % moodCycle.length];
    const shot = shotCycle[idx % shotCycle.length];
    const captionText = shortenCaptionWords(b?.script || b?.headline || topic || 'Step into the story.');
    const treeProp = isBeach ? 'palm' : idx % 2 === 0 ? 'tree' : 'pine';
    const bgBuilding = isTemple ? 'temple' : idx % 2 === 0 ? 'house' : 'hut';
    const skyProp = mood === 'night' || mood === 'dusk' ? 'moon' : 'sun';
    const particleKind = mood === 'storm' ? 'rain' : mood === 'night' ? 'fireflies' : mood === 'dusk' ? 'embers' : 'dust';

    const isMoving = idx % 2 === 1;
    const cameraBlock =
      shot === 'orbit'
        ? {
            shot: 'orbit',
            keys: [{ t: 0, fov: 40 }],
            orbit: {
              center: { actor: 'lead', offset: [0, 0.9, 0] },
              radius: [9.2, 7.8],
              angle: [18, -34],
              height: [1.6, 1.3],
              lookOffset: [0, 0.65, 0],
              ease: 'inOutSine',
            },
          }
        : shot === 'track'
        ? {
            shot: 'track',
            keys: [
              {
                t: 0,
                pos: { actor: 'lead', offset: [-3.2, 1.5, 8.2], lag: 0.25 },
                look: { actor: 'lead', offset: [0, 1.1, 0] },
                fov: 43,
              },
            ],
          }
        : {
            shot,
            keys: [
              { t: 0, pos: [-3.8, 1.3, 10.2], look: [0.2, 1.2, 0], fov: 44 },
              { t: +(segDur).toFixed(2), pos: [2.8, 1.7, 8.8], look: [0.4, 1.4, -1], fov: 41, ease: 'inOutCubic' },
            ],
          };

    return {
      id: `s${idx + 1}`,
      start,
      end,
      mood,
      ...(idx === 0 ? { in: { type: 'fade', dur: 0.4 } } : {}),
      ...(idx === sceneCount - 1 ? { out: { type: 'fade', dur: 0.5 } } : {}),
      world: {
        layers: [
          { kind: 'ridge', z: -45, height: 14 + (idx % 3) * 2, seed: idx + 1, peaky: idx % 2 === 0 },
          { kind: 'ridge', z: -85, height: 24 + (idx % 2) * 4, seed: idx + 4 },
          { kind: 'ridge', z: -140, height: 38, seed: idx + 7 },
        ],
        props: [
          { prop: skyProp, pos: [idx % 2 === 0 ? 24 : -24, 20, -160], s: skyProp === 'sun' ? 8.5 : 5.5 },
          { prop: 'mountain', pos: [-32, 0, -118], s: 2.8, opts: { radial: 6 } },
          { prop: bgBuilding, pos: [14, 0, -26], s: 1.25 },
          { prop: 'cloud', pos: [-14, 17, -70], s: 3.2, opts: { speed: 0.35 } },
          { prop: 'cloud', pos: [16, 21, -88], s: 3.8, opts: { speed: 0.25 } },
          {
            id: 'motif',
            prop: isTemple ? 'lantern' : 'kite',
            pos: [1.4, 3.8, 0.4],
            s: isTemple ? 0.55 : 1.0,
            path: [
              { t: 0, pos: [1.4, 3.8, 0.4] },
              { t: +(segDur).toFixed(2), pos: [2.2, 4.7, -0.6], ease: 'inOutSine' },
            ],
          },
        ],
        scatter: [
          { prop: treeProp, count: 7, area: [-20, -30, -6, -5], s: [0.9, 1.45], seed: idx + 3 },
          { prop: 'flower', count: 10, area: [-6, -5, 6, 4], s: [0.5, 0.8], seed: idx + 9 },
        ],
        particles: [
          { kind: particleKind, count: particleKind === 'rain' ? 180 : 65, area: [24, 10, 24], center: [0, 3, 0] },
        ],
      },
      actors: [
        {
          id: 'lead',
          ref: 'lead',
          face: isMoving ? 'travel' : 'camera',
          path: isMoving
            ? [
                { t: 0, pos: [-3.2, 0, -3.5] },
                { t: +(segDur).toFixed(2), pos: [1.2, 0, 1.8], ease: 'inOutSine' },
              ]
            : [{ t: 0, pos: [0, 0, 2.2] }],
          clips: [
            {
              t: 0,
              clip: isMoving ? 'run' : idx === sceneCount - 1 ? (isTemple ? 'namaste' : 'cheer') : 'point',
            },
          ],
          emote: [{ t: 0, emote: idx === 1 && isStorm ? 'determined' : 'happy' }],
          look: [{ t: 0, target: { prop: 'motif' }, w: 0.45 }],
        },
        {
          id: 'pet',
          ref: 'pet',
          face: isMoving ? 'travel' : 'camera',
          path: isMoving
            ? [
                { t: 0, pos: [-4.4, 0, -4.2] },
                { t: +(segDur).toFixed(2), pos: [-0.2, 0, 2.6], ease: 'inOutSine' },
              ]
            : [{ t: 0, pos: [-1.25, 0, 2.6] }],
          clips: [{ t: 0, clip: isMoving ? 'run' : 'sit' }],
        },
      ],
      camera: cameraBlock,
      captions: [
        {
          t: +(Math.min(0.35, segDur * 0.12)).toFixed(2),
          dur: +(Math.max(0.9, segDur * 0.76)).toFixed(2),
          text: captionText,
        },
      ],
    };
  });

  return {
    meta: { title: storyboard?.title || topic || 'Toon 3D Story', duration: totalDur, fps: 30, aspect: '9:16', seed: 7 },
    style: { hero: heroColor, mood: moodCycle[0], rampSteps: 3, outline: { enabled: true, color: '#1b1330', scale: 1 } },
    characters: {
      lead: { type: 'biped', build: leadBuild, skin: 'tan', hair: leadBuild === 'elder' ? 'turban' : 'short', colors: { bottom: '#3b4a6b' }, seed: 3 },
      pet: { type: 'quad', kind: companionKind, seed: 5 },
    },
    scenes,
  };
}

export function buildToon3dFallbackCode({ beats = [], storyboard = null, duration = 15, topic = '' } = {}) {
  const spec = buildToon3dSpecFromBeats({ beats, storyboard, duration, topic });
  const importMapJson = getToon3dImportMapJson();
  const specJson = JSON.stringify(spec).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Toon3D Story Player</title>
<style>
  :root { color-scheme: dark; --ink:#1b1330; --cream:#fff6e3; --accent:#ffcf6b; }
  html, body { margin:0; width:100%; height:100%; background:#0d0f0a; font-family: ui-rounded, "Nunito", "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif; overflow:hidden; }
  #wrap { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; }
  #stage { position:relative; transform-origin:center center; background:#000; overflow:hidden; }
  canvas { display:block; width:100%; height:100%; }
  #caps { position:absolute; left:0; right:0; bottom:16%; display:flex; flex-direction:column; align-items:center; gap:10px; pointer-events:none; z-index:10; }
  .cap { max-width:86%; text-align:center; padding:.38em .92em; border-radius:999px; background:var(--cream); color:var(--ink);
         font-weight:800; font-size:var(--capsize,38px); line-height:1.15; box-shadow:0 6px 0 rgba(27,19,48,.38); border:2.5px solid #1b1330; }
</style>
<script type="importmap">
${importMapJson}
</script>
</head>
<body>
<div id="wrap"><div id="stage"><canvas id="c"></canvas><div id="caps"></div></div></div>
<script id="storyboard" type="application/json">${specJson}</script>
<script type="module">
import * as THREE from 'three';
import { createStory, sizeForAspect } from '@toon3d/toonkit';

const spec = JSON.parse(document.getElementById('storyboard').textContent);
const size = sizeForAspect((spec.meta && spec.meta.aspect) || '9:16', 1280);
const story = createStory(spec, size);

const canvas = document.getElementById('c');
const stage = document.getElementById('stage');
const caps = document.getElementById('caps');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(size.width, size.height, false);
canvas.style.width = size.width + 'px';
canvas.style.height = size.height + 'px';
stage.style.width = size.width + 'px';
stage.style.height = size.height + 'px';
stage.style.setProperty('--capsize', Math.round(size.width * 0.052) + 'px');

function fit() {
  const k = Math.min(window.innerWidth / size.width, window.innerHeight / size.height);
  stage.style.transform = 'scale(' + k + ')';
}
window.addEventListener('resize', fit);
fit();

let currentT = 0;
function draw(t) {
  currentT = Math.max(0, Math.min(story.duration, Number(t) || 0));
  story.update(currentT);
  renderer.render(story.scene, story.camera);
  caps.innerHTML = story
    .captionsAt(currentT)
    .map((c) => '<div class="cap" style="opacity:' + c.a.toFixed(3) + '">' + String(c.text || '').replace(/[<>&]/g, '') + '</div>')
    .join('');
}

window.renderFrame = (t) => { draw(t); return true; };
window.__renderFrame = window.renderFrame;
window.__story = { duration: story.duration, fps: (spec.meta && spec.meta.fps) || 30, width: size.width, height: size.height };

const q = new URLSearchParams(window.location.search);
let playing = !q.has('render') && !q.has('capture') && !q.has('t');
let last = performance.now();

window.addEventListener('message', (event) => {
  const d = event.data;
  if (!d || typeof d !== 'object') return;
  if (d.type === 'SET_PLAYING') {
    playing = Boolean(d.isPlaying);
    last = performance.now();
  } else if (d.type === 'SEEK' && Number.isFinite(Number(d.time))) {
    draw(Number(d.time));
  } else if (d.type === 'STEP_FRAME' && Number.isFinite(Number(d.frame))) {
    playing = false;
    draw(Number(d.frame) / ((spec.meta && spec.meta.fps) || 30));
  }
});

function loop(now) {
  if (playing) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    let nextT = currentT + dt;
    if (nextT >= story.duration) nextT = 0;
    draw(nextT);
  }
  last = now;
  requestAnimationFrame(loop);
}

draw(Number(q.get('t') || 0));
document.body.dataset.ready = '1';
if (!q.has('render') && !q.has('capture')) {
  requestAnimationFrame(loop);
}
</script>
</body>
</html>`;
}
