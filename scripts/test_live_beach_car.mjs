import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { GoogleAuth } from 'google-auth-library';
import {
  normalizeWonderStoryboard,
} from '../server/routes/edits/spark/wonderStoryboard.js';
import {
  compareSparkCodeProviders,
} from '../server/routes/edits/spark/providerSelector.js';

const keyPath = path.join(process.cwd(), 'new-zerolens-api.json');
let getVertexToken = null;
if (fs.existsSync(keyPath)) {
  const auth = new GoogleAuth({
    keyFile: keyPath,
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
  getVertexToken = async () => {
    const client = await auth.getClient();
    const tokenRes = await client.getAccessToken();
    return tokenRes.token || tokenRes;
  };
}

const rawArgonBeachCarOutput = {
  title: 'Red Vintage Convertible on Sunset Beach',
  topic: 'Car driving on beach',
  format: 'paperCard',
  duration: 15,
  scenes: [
    {
      id: 1,
      start: 0,
      end: 5,
      headline: 'RED CONVERTIBLE COASTAL CRUISE',
      script: 'A sleek vintage red convertible roars along the coastline with the top down.',
      visualDesc: 'Front-three-quarter view of an authentic red classic convertible with chrome bumpers and spinning spoke wheels kicking up golden beach sand.',
      heroKey: 'car_driver',
      world: 'beach',
      props: ['red convertible', 'chrome grill', 'sand spray'],
      sfxCues: [{ soundId: 'whoosh_fast/whip', query: 'engine accelerate coastal road rush' }],
    },
    {
      id: 2,
      start: 5,
      end: 10,
      headline: 'DRIFTING ACROSS DUNES',
      script: 'Tires carve deep tracks in warm golden sand as turquoise ocean waves crash in parallax.',
      visualDesc: 'Side view of the car drifting across rippling sand dunes, with multi-plane turquoise ocean breakers rolling in the background.',
      heroKey: 'car_driver',
      world: 'beach',
      props: ['sand dunes', 'crashing ocean wave'],
      sfxCues: [{ soundId: 'whoosh_big/gust', query: 'ocean wind and rushing tires' }],
    },
    {
      id: 3,
      start: 10,
      end: 15,
      headline: 'SUNSET HORIZON CRUISE',
      script: 'The car accelerates into a breathtaking amber and violet sunset on the endless shoreline.',
      visualDesc: 'Rear-view silhouette of the car driving towards a giant warm glowing sun on the horizon, illuminated by amber sunset rays.',
      heroKey: 'car_driver',
      world: 'beach',
      props: ['sunset sun', 'reflection on wet sand'],
      sfxCues: [{ soundId: 'shimmer/m1', query: 'warm sunset ambient shimmer' }],
    },
  ],
};

console.log('--- 1. Normalizing Storyboard ---');
const normalized = normalizeWonderStoryboard(rawArgonBeachCarOutput, {
  durationNum: 15,
  formatUsed: 'paperCard',
});
console.log('Beats count:', normalized.beats.length);
console.log('Beat 1:', normalized.beats[0].headline, '| caption:', normalized.beats[0].caption, '| hero:', normalized.beats[0].heroKey, '| world:', normalized.beats[0].world);

console.log('\n--- 2. Running Parallel Comparison Arms (Template Control + OpenAI) ---');
const report = await compareSparkCodeProviders({
  deps: { getVertexToken, VERTEX_PROJECT_ID: 'new-zerolens-api' },
  storyboard: normalized,
  format: 'paperCard',
  duration: 15,
  providers: ['template', 'codex'],
  timeoutMs: 60000,
});

console.log('Report success:', report.success, 'resultsCount:', report.resultsCount);
for (const run of report.runs) {
  console.log(`\nArm [${run.provider}]:`);
  console.log('  Model:', run.model);
  console.log('  Success:', run.success);
  console.log('  Latency:', `${run.latencyMs}ms`);
  console.log('  Cost USD:', `$${run.costUsd}`);
  console.log('  Syntax Valid:', run.syntaxValid);
  console.log('  QA Passed:', run.qaPassed);
  console.log('  Code snippet:', run.code?.slice(0, 120));
}

