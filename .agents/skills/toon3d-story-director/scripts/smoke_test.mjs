// smoke_test.mjs - builds a storyboard in Node (no GPU) and evaluates every frame.
// Catches: unknown props/clips, NaN camera or actor transforms, exceptions at scene boundaries.
// Usage (from a folder where `npm i three` was run):  node smoke_test.mjs path/to/storyboard.json [fps]
import fs from 'node:fs';
import * as THREE from 'three';
import { createStory } from './toonkit.js';

const file = process.argv[2];
const fps = Number(process.argv[3] || 30);
if (!file) { console.error('usage: node smoke_test.mjs storyboard.json [fps]'); process.exit(2); }
const spec = JSON.parse(fs.readFileSync(file, 'utf8'));

const t0 = Date.now();
const story = createStory(spec);
const built = Date.now() - t0;
let meshes = 0; story.scene.traverse((o) => { if (o.isMesh) meshes++; });

const bad = [];
const n = Math.ceil(story.duration * fps);
const t1 = Date.now();
for (let f = 0; f <= n; f++) {
  const t = Math.min(story.duration, f / fps);
  try { story.update(t); } catch (e) { bad.push(`t=${t.toFixed(2)} threw: ${e.message}`); break; }
  const p = story.camera.position;
  if (![p.x, p.y, p.z, story.camera.fov].every(Number.isFinite)) bad.push(`t=${t.toFixed(2)} camera NaN`);
  story.scene.traverse((o) => {
    if (o.visible && o.matrixWorld && o.position && !(Number.isFinite(o.position.x + o.position.y + o.position.z))) bad.push(`t=${t.toFixed(2)} NaN position on ${o.type}`);
  });
  if (bad.length > 5) break;
}
const per = (Date.now() - t1) / (n + 1);
console.log(`built ${story.scenes.length} scenes, ${meshes} meshes in ${built} ms`);
console.log(`evaluated ${n + 1} frames, ${per.toFixed(2)} ms/frame (CPU only, no rendering)`);
if (bad.length) { console.error('FAIL\n' + bad.join('\n')); process.exit(1); }
console.log('OK: no exceptions, no NaN');
