"""
modal_motion_gpu_worker.py — Scale-to-Zero NVIDIA T4 GPU Accelerator for ZeroLens Motion Transfer Studio.

Configured to run **Depth-Anything-V2 Giant (`vitg`, 1.3B params)** in native FP16 (`model.half()`)
using our minimal vendored `./vendor/depth_anything_v2` package + temporal 1st/99th percentile
normalization + NVIDIA NVENC (`h264_nvenc`).

⚠️  DEPTH ONLY — this app (`zerolens-motion-gpu-worker`) exposes just `/health` and
    `/depth-extract`. It does NOT serve `/render/edit-table`, `/render/z-animator`,
    `/render/z-editor-composite` or `/render/z-editor-cut`. Edit Table / Animator renders
    come from `modal_gpu_worker.py` (app `zerolens-gpu-worker`) and are reached through
    `GPU_RENDER_WORKER_URL`. Deploying this file to fix an Edit Table 404 will not work,
    and its image build also downloads a 1.3B checkpoint — that is why this deploy sits in
    build for a long time.

Note on Licensing & Encoder Override:
  - Default encoder here is `vitg` (Giant, 1.3B — CC-BY-NC-4.0 weights).
  - Set `DEPTH_ENCODER=vits` if you ever need strict Apache-2.0 commercial-only weights.

Strict Cost Guardrails:
  - min_containers=0      ($0/month when idle)
  - scaledown_window=30   (shuts down 30s after the last job)
  - max_containers=1      (hard cap: max 1 T4 GPU container)
  - gpu="T4"              (16 GB VRAM + hardware NVENC; Giant FP16 uses ~4.5 GB VRAM at batch_size=4)

Deploy:
  1) pip install modal
  2) python -m modal setup
  3) python -m modal secret create zerolens-gpu-worker-secret GPU_RENDER_WORKER_SECRET=<your-secret>
  4) python -m modal deploy modal_motion_gpu_worker.py
  5) Set MODAL_DEPTH_WORKER_URL=<deployed-modal-url> in .env.local / Railway
"""

# pyright: reportMissingImports=false, reportMissingModuleSource=false

from __future__ import annotations

import base64
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

import modal  # type: ignore[import-not-found]

ENCODER = os.environ.get("DEPTH_ENCODER", "vitg").strip().lower()
if ENCODER not in ("vits", "vitb", "vitl", "vitg"):
    ENCODER = "vitg"

MODEL_CONFIGS: dict[str, dict[str, Any]] = {
    "vits": {"encoder": "vits", "features": 64, "out_channels": [48, 96, 192, 384]},
    "vitb": {"encoder": "vitb", "features": 128, "out_channels": [96, 192, 384, 768]},
    "vitl": {"encoder": "vitl", "features": 256, "out_channels": [256, 512, 1024, 1024]},
    "vitg": {"encoder": "vitg", "features": 384, "out_channels": [1536, 1536, 1536, 1536]},
}

CHECKPOINT_URLS: dict[str, list[str]] = {
    "vitg": [
        "https://huggingface.co/hoveyc/comfyui-models/resolve/main/depthanything/depth_anything_v2_vitg.pth",
        "https://huggingface.co/likeabruh/depth_anything_v2_vitg/resolve/main/depth_anything_v2_vitg.pth",
    ],
    "vitl": [
        "https://huggingface.co/depth-anything/Depth-Anything-V2-Large/resolve/main/depth_anything_v2_vitl.pth",
    ],
    "vitb": [
        "https://huggingface.co/depth-anything/Depth-Anything-V2-Base/resolve/main/depth_anything_v2_vitb.pth",
    ],
    "vits": [
        "https://huggingface.co/depth-anything/Depth-Anything-V2-Small/resolve/main/depth_anything_v2_vits.pth",
    ],
}

WEIGHTS_DIR = "/opt/weights"


def _download_depth_weights() -> None:
    import httpx  # type: ignore[import-not-found]

    os.makedirs(WEIGHTS_DIR, exist_ok=True)
    enc = ENCODER if ENCODER in CHECKPOINT_URLS else "vitg"
    filename = f"depth_anything_v2_{enc}.pth"
    target = os.path.join(WEIGHTS_DIR, filename)
    min_bytes = 50_000_000 if enc == "vits" else 100_000_000
    if os.path.exists(target) and os.path.getsize(target) > min_bytes:
        return
    last_err: Exception | None = None
    tmp_target = f"{target}.tmp"
    headers = {"User-Agent": "ZeroLens-MotionWorker/1.0"}
    for url in CHECKPOINT_URLS[enc]:
        try:
            with httpx.Client(follow_redirects=True, timeout=600.0, headers=headers) as client:
                with client.stream("GET", url) as resp:
                    resp.raise_for_status()
                    with open(tmp_target, "wb") as fh:
                        for chunk in resp.iter_bytes(chunk_size=1024 * 1024):
                            if chunk:
                                fh.write(chunk)
            if os.path.exists(tmp_target) and os.path.getsize(tmp_target) > min_bytes:
                os.replace(tmp_target, target)
                return
        except Exception as exc:
            last_err = exc
            if os.path.exists(tmp_target):
                try:
                    os.remove(tmp_target)
                except OSError:
                    pass
    raise RuntimeError(f"Failed to download {filename}: {last_err}")


image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg", "libgl1", "libglib2.0-0")
    .pip_install(
        "torch==2.4.1",
        "torchvision==0.19.1",
        "opencv-python-headless>=4.10.0.84",
        "numpy>=1.26.4",
        "httpx>=0.27.0",
        "fastapi[standard]>=0.115.0",
    )
    .run_function(_download_depth_weights, timeout=1800)
    .pip_install("safetensors>=0.4.3")
    .add_local_dir("./vendor/depth_anything_v2", remote_path="/app/depth_anything_v2")
)

app = modal.App("zerolens-motion-gpu-worker")


@app.cls(
    image=image,
    gpu="T4",
    cpu=4.0,
    memory=16384,
    min_containers=0,
    max_containers=1,
    scaledown_window=30,
    timeout=600,
    secrets=[modal.Secret.from_name("zerolens-gpu-worker-secret")],
)
@modal.concurrent(max_inputs=2)
class MotionGpuService:
    @modal.enter()
    def load_models(self) -> None:
        import torch

        if "/app" not in sys.path:
            sys.path.insert(0, "/app")
        from depth_anything_v2.dpt import DepthAnythingV2  # type: ignore[import-not-found]

        self.encoder = ENCODER if ENCODER in MODEL_CONFIGS else "vitg"
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        weights_path = os.path.join(WEIGHTS_DIR, f"depth_anything_v2_{self.encoder}.pth")

        model = DepthAnythingV2(**MODEL_CONFIGS[self.encoder])
        with open(weights_path, "rb") as fh:
            magic = fh.read(10)
        if magic[:2] != b"PK" and magic[8:10] == b'{"':
            from safetensors.torch import load_file as load_safetensors  # type: ignore[import-not-found]
            state_dict = load_safetensors(weights_path, device="cpu")
        else:
            state_dict = torch.load(weights_path, map_location="cpu", weights_only=True)
        model.load_state_dict(state_dict)
        if self.device == "cuda":
            model = model.half()
        self.model = model.to(self.device).eval()

    def _verify_secret(self, header_secret: str | None) -> None:
        from fastapi import HTTPException

        expected = (os.environ.get("GPU_RENDER_WORKER_SECRET") or "").strip()
        if expected and header_secret != expected:
            raise HTTPException(status_code=401, detail="Unauthorized worker secret.")

    @modal.asgi_app()
    def web(self):
        import cv2
        import httpx
        import numpy as np
        import torch
        import torch.nn.functional as F
        from fastapi import FastAPI, Header, HTTPException
        from pydantic import BaseModel

        if "/app" not in sys.path:
            sys.path.insert(0, "/app")
        from depth_anything_v2.util.transform import NormalizeImage, PrepareForNet, Resize
        from torchvision.transforms import Compose

        preprocess = Compose([
            Resize(
                width=518,
                height=518,
                resize_target=False,
                keep_aspect_ratio=True,
                ensure_multiple_of=14,
                resize_method="lower_bound",
                image_interpolation_method=cv2.INTER_CUBIC,
            ),
            NormalizeImage(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
            PrepareForNet(),
        ])

        web_app = FastAPI(title="ZeroLens Motion GPU Worker (Depth-Anything-V2 Giant 1.3B)")

        class VideoPayload(BaseModel):
            video_url: str
            batch_size: int = 4  # Safe default for 1.3B Giant on 16GB T4 VRAM
            max_fps: float = 24.0

        @web_app.get("/health")
        def health() -> dict[str, Any]:
            return {"ok": True, "device": self.device, "encoder": self.encoder, "params": "1.3B"}

        @web_app.post("/depth-extract")
        async def depth_extract(
            body: VideoPayload,
            x_worker_secret: str | None = Header(default=None),
        ) -> dict[str, Any]:
            self._verify_secret(x_worker_secret)

            with tempfile.TemporaryDirectory() as tmp:
                tmp_dir = Path(tmp)
                src_mp4 = tmp_dir / "src.mp4"
                out_mp4 = tmp_dir / "depth.mp4"

                async with httpx.AsyncClient(timeout=120.0, follow_redirects=True) as client:
                    resp = await client.get(body.video_url)
                    if resp.status_code != 200:
                        raise HTTPException(status_code=400, detail=f"Could not download video ({resp.status_code})")
                    src_mp4.write_bytes(resp.content)

                cap = cv2.VideoCapture(str(src_mp4))
                if not cap.isOpened():
                    raise HTTPException(status_code=400, detail="OpenCV failed to open source video.")

                src_fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
                orig_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 720)
                orig_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 1280)
                scale = min(1.0, 720.0 / max(1, min(orig_w, orig_h)))
                out_w = max(2, int(round(orig_w * scale / 2.0)) * 2)
                out_h = max(2, int(round(orig_h * scale / 2.0)) * 2)
                step = max(1, int(round(src_fps / min(src_fps, body.max_fps))))
                target_fps = src_fps / step

                tensors: list[np.ndarray] = []
                idx = 0
                while True:
                    ok, bgr = cap.read()
                    if not ok:
                        break
                    if idx % step == 0:
                        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB) / 255.0
                        tensors.append(preprocess({"image": rgb})["image"])
                    idx += 1
                cap.release()

                if not tensors:
                    raise HTTPException(status_code=400, detail="No decodable frames in video.")

                raw_depths: list[np.ndarray] = []
                bs = max(1, min(8, body.batch_size))
                dtype = torch.float16 if self.device == "cuda" else torch.float32

                with torch.inference_mode():
                    for start in range(0, len(tensors), bs):
                        batch_np = np.stack(tensors[start : start + bs], axis=0)
                        batch_t = torch.from_numpy(batch_np).to(self.device, dtype=dtype)
                        pred = self.model(batch_t)
                        up = F.interpolate(
                            pred.unsqueeze(1).float(),
                            size=(out_h, out_w),
                            mode="bilinear",
                            align_corners=True,
                        ).squeeze(1)
                        for d_map in up.cpu().numpy():
                            raw_depths.append(d_map)

                # Temporal clip-wide 1st/99th percentile normalization prevents depth flicker across frames
                stacked = np.stack(raw_depths, axis=0)
                lo = float(np.percentile(stacked, 1.0))
                hi = float(np.percentile(stacked, 99.0))
                denom = max(1e-6, hi - lo)
                gray_outputs = [
                    np.clip((d - lo) / denom * 255.0, 0, 255).astype(np.uint8)
                    for d in raw_depths
                ]

                def _encode_gray_frames(gray_frames: list[np.ndarray], codec_args: list[str]) -> bool:
                    cmd = [
                        "ffmpeg", "-v", "error", "-y",
                        "-f", "rawvideo", "-pix_fmt", "gray",
                        "-s", f"{out_w}x{out_h}", "-r", f"{target_fps:.3f}",
                        "-i", "-",
                        *codec_args,
                        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                        str(out_mp4),
                    ]
                    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
                    assert p.stdin is not None
                    try:
                        for gf in gray_frames:
                            p.stdin.write(gf.tobytes())
                    except BrokenPipeError:
                        return False
                    finally:
                        try:
                            p.stdin.close()
                        except OSError:
                            pass
                    return p.wait() == 0 and out_mp4.exists()

                encoded = _encode_gray_frames(gray_outputs, ["-c:v", "h264_nvenc", "-preset", "p4", "-cq", "21"])
                if not encoded:
                    encoded = _encode_gray_frames(gray_outputs, ["-c:v", "libx264", "-preset", "ultrafast", "-crf", "21"])
                if not encoded:
                    raise HTTPException(status_code=500, detail="Depth video encoding failed.")

                depth_b64 = base64.b64encode(out_mp4.read_bytes()).decode("ascii")
                return {
                    "ok": True,
                    "depth_base64": depth_b64,
                    "frames": len(gray_outputs),
                    "fps": round(target_fps, 2),
                    "width": out_w,
                    "height": out_h,
                }

        return web_app
