"""
modal_gpu_worker.py — Scale-to-Zero NVIDIA L4 GPU Render Worker on Modal
Runs server/gpuRenderWorker.js for ZeroLens Z Animator & Z Editor.

Cost guardrails:
  - min_containers=0      ($0 when idle — NEVER always-on)
  - scaledown_window=30   (shuts down 30s after the last render finishes)
  - max_containers=1      (hard cap: strictly 1 GPU container max)
  - gpu="T4"              (strictly one GPU type: 16 GB VRAM + NVENC, lowest cost & fastest availability)

Deploy:
  1) pip install modal
  2) python -m modal setup
  3) python -m modal secret create zerolens-gpu-worker-secret GPU_RENDER_WORKER_SECRET=<your-secret>
  4) python -m modal deploy modal_gpu_worker.py
"""

# pyright: reportMissingImports=false

import os
import subprocess
import modal  # type: ignore[import-not-found]

app = modal.App("zerolens-gpu-worker")

image = modal.Image.from_dockerfile(
    "./Dockerfile.gpu",
    add_python="3.11",
)


@app.function(
    image=image,
    gpu="T4",
    cpu=4.0,
    memory=16384,
    min_containers=0,
    max_containers=1,
    scaledown_window=120,
    timeout=600,
    secrets=[modal.Secret.from_name("zerolens-gpu-worker-secret")],
)
@modal.concurrent(max_inputs=2)
@modal.web_server(port=8080, startup_timeout=60)
def gpu_render_worker():
    env = os.environ.copy()
    env["PORT"] = "8080"
    env["GPU_RENDER_WORKER_MODE"] = "1"
    env["USE_GPU_NVENC"] = "1"
    env["USE_GPU_CHROMIUM"] = "1"
    subprocess.Popen(["node", "server/gpuRenderWorker.js"], cwd="/app", env=env)

