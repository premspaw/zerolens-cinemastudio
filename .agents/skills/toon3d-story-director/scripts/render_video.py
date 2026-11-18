#!/usr/bin/env python3
"""render_video.py - deterministic frame-by-frame render of a Toon3D storyboard.

For each frame N it calls window.__renderFrame(N / fps) in headless Chromium, screenshots the stage,
then ffmpeg joins the PNGs into an MP4. Same storyboard in -> identical pixels out.

Install:  pip install playwright && playwright install chromium     (and have ffmpeg on PATH)
Usage:
  python render_video.py --story references/storyboard.example.json --out out.mp4
  python render_video.py --story my.json --still 2.5 --out still.png          # one frame
  python render_video.py --story my.json --out out.mp4 --three-dir node_modules/three   # offline three.js
Notes: software WebGL (SwiftShader) is used when no GPU is present, so it works on a plain server.
"""
import argparse, functools, http.server, os, re, shutil, subprocess, sys, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

KIT = Path(__file__).resolve().parent.parent


def serve(root: Path):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args, **kwargs):
            pass
    handler = functools.partial(Quiet, directory=str(root))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--story", required=True, help="storyboard json, relative to the kit folder or absolute")
    ap.add_argument("--out", required=True)
    ap.add_argument("--fps", type=int, default=0, help="override meta.fps")
    ap.add_argument("--still", type=float, default=None, help="render one frame at this time (s) as PNG")
    ap.add_argument("--three-dir", default=None, help="local three package dir to serve instead of the CDN")
    ap.add_argument("--long", type=int, default=1280, help="length of the longer side in px (1280 = 720p-ish; 1920 = 1080p-ish)")
    ap.add_argument("--keep-frames", action="store_true")
    a = ap.parse_args()

    story = Path(a.story)
    if story.is_absolute():
        dst = KIT / "references" / "_render_story.json"
        shutil.copy(story, dst)
        story_rel = "references/_render_story.json"
    else:
        story_rel = str(story)

    srv = serve(KIT)
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    frames = Path(tempfile.mkdtemp(prefix="toon3d_frames_"))
    three_dir = Path(a.three_dir).resolve() if a.three_dir else None

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl"])
        page = browser.new_page(viewport={"width": 720, "height": 1280}, device_scale_factor=1)
        if three_dir:
            def local(route):
                m = re.search(r"/npm/three@[^/]+/(.*)$", route.request.url)
                f = three_dir / m.group(1) if m else None
                if f and f.exists():
                    route.fulfill(path=str(f), headers={"content-type": "text/javascript", "access-control-allow-origin": "*"})
                else:
                    route.abort()
            page.route(re.compile(r"https://cdn\.jsdelivr\.net/npm/three@.*"), local)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(f"{base}/assets/starter.html?capture=1&long={a.long}&story=../{story_rel}")
        page.wait_for_selector("body[data-ready='1']", state="attached", timeout=60000)
        info = page.evaluate("window.__story")
        page.set_viewport_size({"width": info["width"], "height": info["height"]})
        fps = a.fps or info["fps"]
        stage = page.locator("#stage")

        if a.still is not None:
            page.evaluate(f"window.__renderFrame({a.still})")
            stage.screenshot(path=a.out)
            print(f"still @ {a.still}s -> {a.out}")
        else:
            n = int(round(info["duration"] * fps))
            for i in range(n):
                page.evaluate(f"window.__renderFrame({i / fps})")
                stage.screenshot(path=str(frames / f"f{i:05d}.png"))
                if i % fps == 0:
                    print(f"  frame {i}/{n}", flush=True)
            if not shutil.which("ffmpeg"):
                print(f"ffmpeg not found; frames kept in {frames}")
                sys.exit(1)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(frames / "f%05d.png"),
                            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", a.out], check=True)
            print(f"video -> {a.out}  ({n} frames @ {fps} fps)")
        if errors:
            print("browser errors:", *errors[:8], sep="\n  ")
        browser.close()
    if not a.keep_frames:
        shutil.rmtree(frames, ignore_errors=True)
    tmp = KIT / "references" / "_render_story.json"
    if tmp.exists():
        tmp.unlink()


if __name__ == "__main__":
    main()
