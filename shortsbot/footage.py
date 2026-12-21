"""Stage 3: Stock footage search (Pexels -> Pixabay -> animated gradient) with caching."""

from __future__ import annotations

import logging
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import requests

from shortsbot.config import Config, retry_with_backoff
from shortsbot.script import ScriptResult
from shortsbot.voice import SceneTiming

logger = logging.getLogger("shortsbot.footage")


@dataclass
class SceneClip:
    scene_index: int
    query: str
    path: Path
    provider: str
    clip_id: str
    duration: float


def _download_to_cache(url: str, dest: Path, timeout_sec: int = 30) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(".tmp")
    with requests.get(url, stream=True, timeout=timeout_sec) as resp:
        resp.raise_for_status()
        with tmp.open("wb") as f:
            for chunk in resp.iter_content(chunk_size=65536):
                if chunk:
                    f.write(chunk)
    if tmp.stat().st_size < 1024:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(f"Downloaded clip too small: {url}")
    tmp.replace(dest)
    return dest


def _pick_pexels_video_file(video: dict[str, Any]) -> str | None:
    files = video.get("video_files") or []
    mp4s = [f for f in files if f.get("file_type") == "video/mp4" and f.get("link")]
    if not mp4s:
        return None
    # Prefer portrait HD (height >= 1280, width < height), fallback to best available HD mp4
    portrait = [
        f
        for f in mp4s
        if (f.get("height") or 0) > (f.get("width") or 0) and (f.get("height") or 0) >= 960
    ]
    pool = portrait or mp4s
    pool.sort(key=lambda f: abs((f.get("height") or 0) - 1920))
    return str(pool[0]["link"])


def _search_pexels(
    query: str,
    min_duration: float,
    cfg: Config,
    used_ids: set[str],
    rotation_offset: int,
) -> tuple[str, str] | None:
    if not cfg.pexels_api_key:
        return None
    url = "https://api.pexels.com/videos/search"
    headers = {"Authorization": cfg.pexels_api_key}
    params = {
        "query": query,
        "orientation": cfg.footage.orientation,
        "per_page": cfg.footage.pexels_per_page,
    }
    resp = retry_with_backoff(
        lambda: requests.get(url, headers=headers, params=params, timeout=cfg.footage.timeout_sec),
        retries=3,
        base_delay=1.0,
        exceptions=(requests.RequestException,),
        logger=logger,
        label=f"Pexels search ({query})",
    )
    resp.raise_for_status()
    videos = resp.json().get("videos") or []
    if not videos:
        return None

    # Filter by minimum duration and prefer portrait aspect ratio
    eligible = [v for v in videos if float(v.get("duration") or 0) >= min_duration]
    if not eligible:
        return None

    n = len(eligible)
    for i in range(n):
        vid = eligible[(i + rotation_offset) % n]
        clip_key = f"pexels_{vid.get('id')}"
        if clip_key in used_ids:
            continue
        link = _pick_pexels_video_file(vid)
        if link:
            return clip_key, link
    return None


def _pick_pixabay_video_url(hit: dict[str, Any]) -> str | None:
    videos = hit.get("videos") or {}
    candidates: list[dict[str, Any]] = []
    for tier in ("large", "medium", "small", "tiny"):
        item = videos.get(tier)
        if isinstance(item, dict) and item.get("url"):
            candidates.append(item)
    if not candidates:
        return None
    portrait = [c for c in candidates if (c.get("height") or 0) >= (c.get("width") or 0)]
    pool = portrait or candidates
    pool.sort(key=lambda c: c.get("height") or 0, reverse=True)
    return str(pool[0]["url"])


def _search_pixabay(
    query: str,
    min_duration: float,
    cfg: Config,
    used_ids: set[str],
    rotation_offset: int,
) -> tuple[str, str] | None:
    if not cfg.pixabay_api_key:
        return None
    url = "https://pixabay.com/api/videos/"
    params = {
        "key": cfg.pixabay_api_key,
        "q": query,
        "per_page": cfg.footage.pixabay_per_page,
        "safesearch": "true",
    }
    resp = retry_with_backoff(
        lambda: requests.get(url, params=params, timeout=cfg.footage.timeout_sec),
        retries=3,
        base_delay=1.0,
        exceptions=(requests.RequestException,),
        logger=logger,
        label=f"Pixabay search ({query})",
    )
    resp.raise_for_status()
    hits = resp.json().get("hits") or []
    eligible = [h for h in hits if float(h.get("duration") or 0) >= min_duration]
    if not eligible:
        return None

    n = len(eligible)
    for i in range(n):
        hit = eligible[(i + rotation_offset) % n]
        clip_key = f"pixabay_{hit.get('id')}"
        if clip_key in used_ids:
            continue
        link = _pick_pixabay_video_url(hit)
        if link:
            return clip_key, link
    return None


def generate_gradient_clip(
    dest: Path,
    duration: float,
    scene_index: int,
    cfg: Config,
) -> Path:
    """Generate a muted animated gradient fallback clip at target resolution."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    palettes = cfg.footage.gradient_palettes or [["#0F2027", "#203A43", "#2C5364"]]
    palette = palettes[scene_index % len(palettes)]
    c0 = palette[0]
    c1 = palette[1 % len(palette)]
    c2 = palette[2 % len(palette)]
    grad_types = ["linear", "radial", "circular", "spiral"]
    gtype = grad_types[scene_index % len(grad_types)]
    width = cfg.render.width
    height = cfg.render.height
    fps = cfg.render.fps

    # Primary: ffmpeg gradients source filter
    grad_filter = (
        f"gradients=s={width}x{height}:r={fps}:c0={c0}:c1={c1}:c2={c2}"
        f":nb_colors=3:speed=0.04:duration={duration:.3f}:type={gtype}"
    )
    cmd = [
        "ffmpeg",
        "-y",
        "-f",
        "lavfi",
        "-i",
        grad_filter,
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        str(dest),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode == 0 and dest.exists() and dest.stat().st_size > 0:
        return dest

    # Compatibility fallback for older ffmpeg builds without `gradients`
    logger.warning("ffmpeg gradients filter failed; using animated hue fallback.")
    fallback_filter = (
        f"color=c={c0}:s={width}x{height}:r={fps}:d={duration:.3f},"
        "hue=H=t*15"
    )
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            fallback_filter,
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            str(dest),
        ],
        capture_output=True,
        check=True,
    )
    return dest


def fetch_footage_for_script(
    script: ScriptResult,
    scene_timings: list[SceneTiming],
    output_dir: Path,
    cfg: Config,
    offline: bool = False,
    rotation_index: int = 0,
) -> list[SceneClip]:
    """Fetch or generate a unique stock/gradient video clip for every scene."""
    cache_dir = Path(cfg.footage.cache_dir)
    cache_dir.mkdir(parents=True, exist_ok=True)
    fallback_dir = output_dir / "footage_raw"
    fallback_dir.mkdir(parents=True, exist_ok=True)

    used_ids: set[str] = set()
    clips: list[SceneClip] = []

    for idx, (scene, timing) in enumerate(zip(script.scenes, scene_timings)):
        min_dur = max(1.0, timing.duration)
        clip_path: Path | None = None
        provider = "gradient"
        clip_id = f"gradient_{idx}"

        if not offline:
            queries = [scene.search_query, f"{scene.search_query.split()[0]} background"]
            for q in queries:
                for search_fn, prov_name in ((_search_pexels, "pexels"), (_search_pixabay, "pixabay")):
                    try:
                        found = search_fn(
                            query=q,
                            min_duration=min_dur,
                            cfg=cfg,
                            used_ids=used_ids,
                            rotation_offset=rotation_index + idx,
                        )
                    except Exception as exc:
                        logger.warning("%s search error for %r: %s", prov_name, q, exc)
                        found = None
                    if found:
                        cand_id, download_url = found
                        cached_file = cache_dir / f"{cand_id}.mp4"
                        if not (cached_file.exists() and cached_file.stat().st_size > 1024):
                            try:
                                retry_with_backoff(
                                    lambda u=download_url, p=cached_file: _download_to_cache(
                                        u, p, timeout_sec=cfg.footage.timeout_sec
                                    ),
                                    retries=2,
                                    base_delay=1.0,
                                    exceptions=(requests.RequestException, RuntimeError),
                                    logger=logger,
                                    label=f"Download {cand_id}",
                                )
                            except Exception as exc:
                                logger.warning("Download failed for %s: %s", cand_id, exc)
                                continue
                        used_ids.add(cand_id)
                        clip_path = cached_file
                        provider = prov_name
                        clip_id = cand_id
                        break
                if clip_path is not None:
                    break

        if clip_path is None:
            grad_path = fallback_dir / f"gradient_{idx:02d}.mp4"
            clip_path = generate_gradient_clip(grad_path, min_dur, idx, cfg)

        clips.append(
            SceneClip(
                scene_index=idx,
                query=scene.search_query,
                path=clip_path,
                provider=provider,
                clip_id=clip_id,
                duration=min_dur,
            )
        )

    return clips
