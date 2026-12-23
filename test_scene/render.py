"""Render any storyboard.json test scene via headless Chrome + Playwright.

Usage:
    python3 test_scene/render.py --mode shots --storyboard storyboard.json
    python3 test_scene/render.py --mode video --storyboard storyboard.json --out test_scene_v1.mp4 --workers 3
    python3 test_scene/render.py --mode video --storyboard storyboard_v2.json --out test_scene_v2.mp4 --workers 3
"""

from __future__ import annotations

import argparse
import concurrent.futures
import functools
import http.server
import shutil
import socketserver
import subprocess
import threading
import time
from pathlib import Path
from urllib.parse import quote

from playwright.sync_api import sync_playwright

ROOT_DIR = Path(__file__).resolve().parent.parent  # /home/antigravity/shortbot
SCENE_DIR = Path(__file__).resolve().parent
OUT_DIR = SCENE_DIR / "out"

WIDTH = 1080
HEIGHT = 1920


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript",
        ".mjs": "application/javascript",
        ".json": "application/json",
        ".obj": "text/plain",
        ".mtl": "text/plain",
        ".ttf": "font/ttf",
    }

    def log_message(self, format: str, *args) -> None:
        return


def start_local_server(directory: Path) -> tuple[socketserver.TCPServer, int]:
    handler = functools.partial(QuietHandler, directory=str(directory))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    httpd.daemon_threads = True
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


def find_chrome() -> str | None:
    for candidate in ("google-chrome", "chromium", "chromium-browser"):
        found = shutil.which(candidate)
        if found:
            return found
    return None


def launch_and_open(p, url: str, chrome_path: str | None, errors: list[str]):
    launch_kwargs = {
        "headless": True,
        "args": [
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--enable-webgl",
            "--enable-unsafe-swiftshader",
            "--ignore-gpu-blocklist",
            "--disable-dev-shm-usage",
            "--no-sandbox",
        ],
    }
    if chrome_path:
        launch_kwargs["executable_path"] = chrome_path
    browser = p.chromium.launch(**launch_kwargs)
    page = browser.new_page(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1)
    page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
    page.on(
        "console",
        lambda msg: errors.append(f"CONSOLE {msg.type}: {msg.text}") if msg.type == "error" else None,
    )
    page.goto(url, wait_until="load", timeout=60_000)
    page.wait_for_function("window.__READY__ === true || window.__ERROR__ !== null", timeout=60_000)
    err = page.evaluate("window.__ERROR__")
    if err:
        raise RuntimeError(f"Scene failed to initialize:\n{err}")
    return browser, page


def render_slice(worker_id: int, frame_indices: list[int], url: str, chrome_path: str | None, frames_dir: Path, fps: int, resume: bool) -> list[str]:
    errors: list[str] = []
    t0 = time.time()
    with sync_playwright() as p:
        browser, page = launch_and_open(p, url, chrome_path, errors)
        done = 0
        for i in frame_indices:
            fp = frames_dir / f"frame_{i:04d}.png"
            if resume and fp.exists() and fp.stat().st_size > 10_000:
                done += 1
                continue
            ts = i / fps
            page.evaluate(f"window.renderFrame({ts:.5f})")
            page.screenshot(path=str(fp), timeout=90_000)
            done += 1
            if done % 20 == 0 or done == len(frame_indices):
                print(f"[w{worker_id}] {done}/{len(frame_indices)} frames ({time.time() - t0:.1f}s)", flush=True)
        browser.close()
    return errors


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["shots", "video"], default="shots")
    parser.add_argument("--storyboard", default="storyboard.json")
    parser.add_argument("--out", default="test_scene_v1.mp4")
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument("--resume", action="store_true")
    parser.add_argument("--keep-frames", action="store_true")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    httpd, port = start_local_server(ROOT_DIR)
    sb_param = quote(f"./{args.storyboard}")
    url = f"http://127.0.0.1:{port}/test_scene/index.html?storyboard={sb_param}"
    chrome_path = find_chrome()

    try:
        # Probe storyboard metadata, metrics, fonts (and save keyframes in shots mode)
        errors: list[str] = []
        with sync_playwright() as p:
            browser, page = launch_and_open(p, url, chrome_path, errors)
            board_info = page.evaluate("window.__BOARD__")
            metrics = page.evaluate("window.__SHOT_METRICS__")
            fonts = page.evaluate("Array.from(document.fonts).map(f => `${f.family}:${f.weight}:${f.status}`)")
            print("Metrics:", metrics, flush=True)
            print("Fonts:", fonts, flush=True)

            if args.mode == "shots":
                for filename, ts in board_info["keyframes"]:
                    page.evaluate(f"window.renderFrame({float(ts):.4f})")
                    page.wait_for_timeout(60)
                    out_path = OUT_DIR / filename
                    page.screenshot(path=str(out_path))
                    print(f"Saved {out_path} (t={float(ts):.2f}s)", flush=True)
            browser.close()

        if errors:
            print("Probe console errors:", errors, flush=True)

        if args.mode == "video":
            fps = int(board_info["fps"])
            duration = float(board_info["duration"])
            total_frames = int(round(fps * duration))
            stem = Path(args.out).stem
            frames_dir = OUT_DIR / f"_frames_{stem}"
            if not args.resume and frames_dir.exists():
                shutil.rmtree(frames_dir)
            frames_dir.mkdir(parents=True, exist_ok=True)

            workers = max(1, min(args.workers, total_frames))
            slices = [list(range(w, total_frames, workers)) for w in range(workers)]
            print(f"Rendering {total_frames} frames ({duration:.1f}s @ {fps}fps) with {workers} workers -> {args.out}", flush=True)

            t0 = time.time()
            all_errs: list[str] = []
            with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
                futs = [
                    ex.submit(render_slice, w, slices[w], url, chrome_path, frames_dir, fps, args.resume)
                    for w in range(workers)
                ]
                for f in futs:
                    all_errs.extend(f.result())

            print(f"All frames rendered in {time.time() - t0:.1f}s", flush=True)
            if all_errs:
                print("Worker console errors:", all_errs[:5], flush=True)

            mp4_path = OUT_DIR / args.out
            cmd = [
                "ffmpeg", "-y",
                "-framerate", str(fps),
                "-i", str(frames_dir / "frame_%04d.png"),
                "-c:v", "libx264",
                "-preset", "medium",
                "-crf", "18",
                "-pix_fmt", "yuv420p",
                "-movflags", "+faststart",
                str(mp4_path),
            ]
            res = subprocess.run(cmd, capture_output=True, text=True)
            if res.returncode != 0:
                raise RuntimeError(f"FFmpeg encode failed:\n{res.stderr}")
            print(f"Encoded {mp4_path}", flush=True)
            if not args.keep_frames:
                shutil.rmtree(frames_dir, ignore_errors=True)
    finally:
        httpd.shutdown()


if __name__ == "__main__":
    main()
