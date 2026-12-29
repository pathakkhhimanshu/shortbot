"""Render any storyboard.json test scene via headless Chrome + Playwright.

Usage:
    python3 test_scene/render.py --mode shots --storyboard storyboard.json
    python3 test_scene/render.py --mode video --storyboard storyboard.json --out test_scene_v1.mp4 --workers 2
    python3 test_scene/render.py --mode video --storyboard storyboard.json --audio voice.mp3 --preview --out preview.mp4
"""

from __future__ import annotations

import argparse
import concurrent.futures
import functools
import http.server
import json
import re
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
DEFAULT_OUT_DIR = SCENE_DIR / "out"

BASE_WIDTH = 1080
BASE_HEIGHT = 1920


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


def launch_and_open(p, url: str, chrome_path: str | None, errors: list[str], scale_factor: float = 1.0):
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
    page = browser.new_page(
        viewport={"width": BASE_WIDTH, "height": BASE_HEIGHT},
        device_scale_factor=scale_factor,
    )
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


def render_slice(
    worker_id: int,
    frame_indices: list[int],
    url: str,
    chrome_path: str | None,
    frames_dir: Path,
    fps: int,
    resume: bool,
    scale_factor: float,
) -> list[str]:
    errors: list[str] = []
    t0 = time.time()
    with sync_playwright() as p:
        browser, page = launch_and_open(p, url, chrome_path, errors, scale_factor=scale_factor)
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


def _build_storyboard_url(port: int, storyboard_arg: str, html_page: str = "index.html") -> str:
    """Resolve storyboard either relative to test_scene/ or as an arbitrary path inside the repo."""
    p = Path(storyboard_arg)
    if p.is_absolute():
        rel = p.resolve().relative_to(ROOT_DIR.resolve()).as_posix()
        return f"http://127.0.0.1:{port}/test_scene/{html_page}?storyboard={quote('/' + rel)}"
    if (ROOT_DIR / p).exists():
        return f"http://127.0.0.1:{port}/test_scene/{html_page}?storyboard={quote('/' + p.as_posix().lstrip('./'))}"
    return f"http://127.0.0.1:{port}/test_scene/{html_page}?storyboard={quote('./' + storyboard_arg.lstrip('./'))}"


def build_loudnorm_filter(audio_path: Path, target_lufs: float = -14.0) -> str:
    """Apply gentle speech compression + exact two-pass FFmpeg loudnorm targeting target_lufs."""
    pre = "acompressor=threshold=-22dB:ratio=3:attack=5:release=80:makeup=2dB"
    probe_cmd = [
        "ffmpeg", "-hide_banner", "-i", str(audio_path.resolve()),
        "-af", f"{pre},loudnorm=I={target_lufs}:TP=-1.0:LRA=11:print_format=json",
        "-f", "null", "-",
    ]
    res = subprocess.run(probe_cmd, capture_output=True, text=True)
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", res.stderr, flags=re.S)
    if m:
        stats = json.loads(m.group(0))
        return (
            f"{pre},loudnorm=I={target_lufs}:TP=-1.0:LRA=11:"
            f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
            f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
            f"offset={stats['target_offset']}:linear=true"
        )
    return f"{pre},loudnorm=I={target_lufs}:TP=-1.0:LRA=11"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["shots", "video"], default="shots")
    parser.add_argument("--html", default="index.html", help="HTML scene host inside test_scene/ (e.g. index.html or ww2.html)")
    parser.add_argument("--storyboard", default="storyboard.json")
    parser.add_argument("--audio", type=Path, default=None, help="Optional audio file (MP3/WAV/M4A) to mux into MP4")
    parser.add_argument("--lufs", type=float, default=-14.0, help="Target voice loudness in LUFS when muxing audio")
    parser.add_argument("--metrics-out", type=Path, default=None, help="Optional JSON path to save projected shot metrics")
    parser.add_argument("--preview", action="store_true", help="Fast half-resolution (540x960) 15 fps preview render")
    parser.add_argument("--out", default="test_scene_v1.mp4")
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--workers", type=int, default=2)
    parser.add_argument("--resume", action="store_true")
    parser.add_argument("--keep-frames", action="store_true")
    args = parser.parse_args()

    out_dir = args.out_dir
    out_dir.mkdir(parents=True, exist_ok=True)
    if args.audio is not None and not args.audio.exists():
        raise FileNotFoundError(f"Audio file not found: {args.audio}")

    scale_factor = 0.5 if args.preview else 1.0
    httpd, port = start_local_server(ROOT_DIR)
    url = _build_storyboard_url(port, args.storyboard, html_page=args.html)
    chrome_path = find_chrome()

    try:
        errors: list[str] = []
        with sync_playwright() as p:
            browser, page = launch_and_open(p, url, chrome_path, errors, scale_factor=scale_factor)
            board_info = page.evaluate("window.__BOARD__")
            metrics = page.evaluate("window.__SHOT_METRICS__")
            fonts = page.evaluate("Array.from(document.fonts).map(f => `${f.family}:${f.weight}:${f.status}`)")
            print("Metrics:", metrics, flush=True)
            print("Fonts:", fonts, flush=True)
            if args.metrics_out is not None:
                args.metrics_out.parent.mkdir(parents=True, exist_ok=True)
                args.metrics_out.write_text(json.dumps(metrics, indent=2) + "\n", encoding="utf-8")
                print(f"Saved metrics to {args.metrics_out}", flush=True)

            if args.mode == "shots":
                for filename, ts in board_info["keyframes"]:
                    page.evaluate(f"window.renderFrame({float(ts):.4f})")
                    page.wait_for_timeout(60)
                    out_path = out_dir / filename
                    page.screenshot(path=str(out_path), timeout=90_000)
                    print(f"Saved {out_path} (t={float(ts):.2f}s)", flush=True)
            browser.close()

        if errors:
            print("Probe console errors:", errors, flush=True)

        if args.mode == "video":
            fps = 15 if args.preview else int(board_info["fps"])
            duration = float(board_info["duration"])
            total_frames = int(round(fps * duration))
            stem = Path(args.out).stem
            frames_dir = out_dir / f"_frames_{stem}"
            if not args.resume and frames_dir.exists():
                shutil.rmtree(frames_dir)
            frames_dir.mkdir(parents=True, exist_ok=True)

            workers = max(1, min(args.workers, total_frames))
            slices = [list(range(w, total_frames, workers)) for w in range(workers)]
            res_label = "540x960 (preview)" if args.preview else "1080x1920"
            print(
                f"Rendering {total_frames} frames ({duration:.1f}s @ {fps}fps, {res_label}) "
                f"with {workers} workers -> {args.out}",
                flush=True,
            )

            t0 = time.time()
            all_errs: list[str] = []
            with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
                futs = [
                    ex.submit(render_slice, w, slices[w], url, chrome_path, frames_dir, fps, args.resume, scale_factor)
                    for w in range(workers)
                ]
                for f in futs:
                    all_errs.extend(f.result())

            print(f"All frames rendered in {time.time() - t0:.1f}s", flush=True)
            if all_errs:
                print("Worker console errors:", all_errs[:5], flush=True)

            mp4_path = out_dir / args.out
            cmd = [
                "ffmpeg", "-y",
                "-framerate", str(fps),
                "-i", str(frames_dir / "frame_%04d.png"),
            ]
            if args.audio is not None:
                cmd.extend(["-i", str(args.audio.resolve())])
            cmd.extend([
                "-c:v", "libx264",
                "-preset", "fast" if args.preview else "medium",
                "-crf", "23" if args.preview else "18",
                "-pix_fmt", "yuv420p",
            ])
            if args.audio is not None:
                af = build_loudnorm_filter(args.audio, target_lufs=args.lufs)
                print(f"Normalizing audio to {args.lufs:.1f} LUFS: {af}", flush=True)
                cmd.extend([
                    "-af", af,
                    "-c:a", "aac",
                    "-b:a", "192k",
                    "-ar", "44100",
                    "-map", "0:v:0",
                    "-map", "1:a:0",
                    "-shortest",
                ])
            cmd.extend(["-movflags", "+faststart", str(mp4_path)])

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
