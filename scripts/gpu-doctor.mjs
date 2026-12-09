// scripts/gpu-doctor.mjs — proves whether the deployed Modal GPU render worker actually
// serves the Edit Table export route. Distinguishes "wrong app deployed" (404) from
// "right app, wrong secret" (401) without rendering anything.
import { config } from 'dotenv';

config({ path: ['.env.local', '.env'], quiet: true });

const base = String(process.env.GPU_RENDER_WORKER_URL || '').trim().replace(/\/+$/, '');
const secret = String(process.env.GPU_RENDER_WORKER_SECRET || '').trim();
const TIMEOUT = 180_000; // first hit may cold-start the T4 container

if (!/^https?:\/\//i.test(base)) {
  console.error('[gpu:doctor] GPU_RENDER_WORKER_URL is unset or not an http(s) URL — this deployment is CPU-only.');
  console.error('[gpu:doctor] That is a valid configuration (exports render locally at ~1/10th the speed).');
  process.exit(1);
}
// Catch a copied-or-retyped placeholder before spending a cold-start round trip on it.
if (/(YOUR|WORKSPACE|EXAMPLE|PLACEHOLDER|CHANGEME|XXXX)/i.test(base)) {
  console.error(`[gpu:doctor] GPU_RENDER_WORKER_URL still contains a placeholder → ${base}`);
  console.error('[gpu:doctor] Paste the exact URL `python -m modal deploy modal_gpu_worker.py` prints; do not retype it.');
  process.exit(1);
}
console.log(`[gpu:doctor] base ${base}`);
console.log(`[gpu:doctor] secret ${secret ? 'present' : 'MISSING — worker will 401 or run unauthenticated'}`);
// server/lib/gpuAcceleration.js — once a URL is set, a failing worker throws GpuWorkerError rather
// than re-rendering on CPU. Say which behaviour is live so a red doctor run is never ambiguous.
const strict = !/^(0|false|no|off)$/i.test(String(process.env.GPU_RENDER_STRICT || '').trim());
console.log(`[gpu:doctor] mode ${strict ? 'STRICT — a worker failure fails the export (GPU_RENDER_STRICT unset)' : 'LENIENT — failures fall back to local CPU (GPU_RENDER_STRICT=0)'}`);

const headers = secret ? { 'x-gpu-worker-secret': secret } : {};

// A freshly deployed Modal app answers nothing until its first container boots
// (registry pull + Node/Playwright start). Retry once instead of declaring it down.
async function fetchHealth() {
  let lastError = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const resp = await fetch(`${base}/health`, { headers, signal: AbortSignal.timeout(TIMEOUT) });
      if (resp.status < 500) return resp;
      lastError = new Error(`HTTP ${resp.status}`);
    } catch (err) {
      lastError = err;
    }
    if (attempt === 1) console.log('[gpu:doctor] /health not answering yet (cold start?), retrying once...');
  }
  console.error(`[gpu:doctor] /health unreachable after 2 attempts: ${lastError?.message || 'unknown error'}`);
  console.error('[gpu:doctor] First deploy can take a couple of minutes to pull the image — wait, then re-run.');
  process.exit(1);
}

const health = await fetchHealth();
const info = await health.json().catch(() => null);
if (!health.ok) {
  console.error(`[gpu:doctor] /health ${health.status}: ${JSON.stringify(info).slice(0, 240)}`);
  if (health.status === 404) {
    // /health is public and registered first inside server/gpuRenderWorker.js, so this app can
    // never 404 on it: a 404 here is Modal's edge refusing the ADDRESS, not the worker's routing.
    console.error('[gpu:doctor] 404 = nothing is served at that address. Modal web endpoints are');
    console.error('[gpu:doctor]   https://<workspace>--<app>-<function>.<region>.modal.run');
    console.error('[gpu:doctor] A URL missing the trailing -<function>.<region> part (e.g. -gpu-render-worker.us-east)');
    console.error('[gpu:doctor] 404s even when the deploy succeeded — copy the URL `modal deploy` printed verbatim.');
  }
  process.exit(1);
}
console.log(`[gpu:doctor] /health ${JSON.stringify(info)}`);

if (info?.service !== 'zerolens-gpu-render-worker') {
  console.error('[gpu:doctor] WRONG APP: this is not zerolens-gpu-worker (modal_gpu_worker.py). Render routes will 404.');
  process.exit(1);
}

// GPU_RENDER_WORKER_MODE marks THIS process as the worker itself. getRemoteGpuWorkerUrl()
// returns '' when it is set (server/lib/gpuAcceleration.js:146), so an app server that has it
// set passes every probe below and still renders on local CPU.
if (/^(1|true|yes|on)$/i.test(String(process.env.GPU_RENDER_WORKER_MODE || '').trim())) {
  console.error('[gpu:doctor] GPU_RENDER_WORKER_MODE is set in THIS shell/.env — the app server would');
  console.error('[gpu:doctor] treat itself as the worker and never call Modal. Unset it on the app host:');
  console.error('[gpu:doctor]   Remove-Item Env:GPU_RENDER_WORKER_MODE');
  process.exit(1);
}

// The routes are reachable, but "reachable" is not "fast": without these the worker renders
// on CPU and the doctor's success line below would be a lie.
const gpu = info?.gpu || {};
if (!gpu.hasGpuDevice || !gpu.useNvenc) {
  console.error(`[gpu:doctor] Worker is live but NOT on the GPU encode path: ${JSON.stringify(gpu)}`);
  console.error('[gpu:doctor] Check modal_gpu_worker.py requests gpu="T4" and the image installs an NVENC-enabled ffmpeg.');
  process.exit(1);
}

// POST with an empty multipart form: validation rejects it with 400, which still proves the
// route is live. 404 = route missing, 401 = secret mismatch.
const probes = ['/render/edit-table', '/render/z-animator', '/render/z-editor-cut', '/render/z-editor-composite'];
let failed = false;
for (const path of probes) {
  const resp = await fetch(`${base}${path}`, {
    method: 'POST',
    headers,
    body: new FormData(),
    signal: AbortSignal.timeout(TIMEOUT),
  }).catch((err) => ({ status: 0, text: async () => err.message }));
  const body = await resp.text().catch(() => '');
  const ok = resp.status === 400;
  if (!ok) failed = true;
  console.log(`[gpu:doctor] ${ok ? 'OK  ' : 'FAIL'} ${path} → ${resp.status} ${body.slice(0, 160)}`);
}

if (failed) {
  console.error('[gpu:doctor] Run `python -m modal deploy modal_gpu_worker.py`, then set GPU_RENDER_WORKER_URL to the URL it prints.');
  process.exit(1);
}
console.log('[gpu:doctor] All render routes live — Edit Table exports will use the Modal T4 + NVENC path.');
if (strict) {
  console.log('[gpu:doctor] Strict mode: if the worker ever breaks, exports now FAIL with GpuWorkerError');
  console.log('[gpu:doctor] instead of silently rendering on CPU. Set GPU_RENDER_STRICT=0 to opt out.');
}
