"""
modal_gpu_worker.py — Scale-to-Zero NVIDIA T4 GPU RENDER Worker on Modal
Runs server/gpuRenderWorker.js for ZeroLens Z Animator, Pipeline B and Edit Table.

⚠️  THIS IS THE ONLY APP THAT SERVES `/render/edit-table`.
    `modal_motion_gpu_worker.py` is a DIFFERENT app (`zerolens-motion-gpu-worker`)
    that only exposes `/health` + `/depth-extract`. Pointing GPU_RENDER_WORKER_URL at
    it makes every Edit Table export 404 and silently fall back to local CPU.

Endpoints served (see server/gpuRenderWorker.js):
  GET  /health                      → { service: 'zerolens-gpu-render-worker', routes: [...] }
  POST /render/z-animator
  POST /render/z-editor-composite
  POST /render/z-editor-cut
  POST /render/edit-table           ← Edit Table full-HD NVENC export

Cost guardrails:
  - min_containers=0      ($0 when idle — NEVER always-on)
  - scaledown_window=120  (shuts down 120s after the last request)
  - max_containers=1      (hard cap: strictly 1 GPU container max)
  - gpu="T4"              (16 GB VRAM + NVENC, lowest cost & fastest availability)

Deploy:
  1) pip install modal
  2) python -m modal setup
  3) python -m modal secret create zerolens-gpu-worker-secret GPU_RENDER_WORKER_SECRET=<your-secret>
  4) python -m modal deploy modal_gpu_worker.py
  5) Set GPU_RENDER_WORKER_URL=<printed https://...modal.run URL>  (backend + Railway)
  6) npm run gpu:doctor    → proves /render/edit-table is actually live
"""

# pyright: reportMissingImports=false

import os
import subprocess

import modal  # type: ignore[import-not-found]

app = modal.App("zerolens-gpu-worker")

# Build context is the repo root; `.dockerignore` excludes .temp/.temp_zeroedits_ref so the
# upload phase stays small (a bloated context is what looks like a stalled deploy).
image = modal.Image.from_dockerfile(
    "./Dockerfile.gpu",
    add_python="3.11",
    context_dir=".",
)


@app.function(
    image=image,
    gpu="T4",
    cpu=4.0,
    memory=16384,
    min_containers=0,
    max_containers=1,
    scaledown_window=120,
    # Must exceed the slowest caller: editTableGpuRender.js waits 570s
    # (fetchGpuWorker timeoutMs) on top of container cold-start.
    timeout=900,
    secrets=[modal.Secret.from_name("zerolens-gpu-worker-secret")],
)
@modal.concurrent(max_inputs=2)
# Node + Playwright + NVENC probing on a cold T4 routinely needs >60s
# before :8080 answers; a short timeout here fails the deploy after the build.
@modal.web_server(port=8080, startup_timeout=300)
def gpu_render_worker():
    env = os.environ.copy()
    env["PORT"] = "8080"
    env["GPU_RENDER_WORKER_MODE"] = "1"
    env["USE_GPU_NVENC"] = "1"
    env["USE_GPU_CHROMIUM"] = "1"
    env["REELS_FFMPEG_PATH"] = "/usr/bin/ffmpeg"
    env["REELS_FFPROBE_PATH"] = "/usr/bin/ffprobe"
    subprocess.Popen(["node", "server/gpuRenderWorker.js"], cwd="/app", env=env)
