"""Stage 5 & 6: FFmpeg scene encoding, concat, caption burn-in, audio mixing/ducking, and thumbnail."""

from __future__ import annotations

import logging
import os
import subprocess
import textwrap
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageStat

from shortsbot.config import Config
from shortsbot.footage import SceneClip

logger = logging.getLogger("shortsbot.render")


@dataclass
class RenderResult:
    video_path: Path
    thumbnail_path: Path
    music_track: str | None
    duration: float


def probe_video_info(video_path: Path) -> dict[str, object]:
    """Return width, height, fps, duration, and audio codec via ffprobe."""
    import json

    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_streams",
        "-show_format",
        "-of",
        "json",
        str(video_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    data = json.loads(res.stdout)
    streams = data.get("streams") or []
    v_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)
    fps_val = 0.0
    if v_stream and v_stream.get("r_frame_rate"):
        num, den = v_stream["r_frame_rate"].split("/")
        fps_val = float(num) / float(den) if float(den) else 0.0
    return {
        "width": int(v_stream.get("width", 0)) if v_stream else 0,
        "height": int(v_stream.get("height", 0)) if v_stream else 0,
        "fps": round(fps_val, 3),
        "video_codec": v_stream.get("codec_name") if v_stream else None,
        "pix_fmt": v_stream.get("pix_fmt") if v_stream else None,
        "audio_codec": a_stream.get("codec_name") if a_stream else None,
        "has_audio": a_stream is not None,
        "duration": float((data.get("format") or {}).get("duration") or 0.0),
    }


def select_music_track(cfg: Config, rotation_index: int = 0) -> Path | None:
    """Select an optional background music file from config list or music_dir."""
    candidates: list[Path] = []
    for raw in cfg.render.music_tracks:
        p = Path(raw)
        if p.exists() and p.is_file():
            candidates.append(p)

    music_dir = Path(cfg.render.music_dir)
    if not candidates and music_dir.exists() and music_dir.is_dir():
        for ext in ("*.mp3", "*.wav", "*.m4a", "*.ogg"):
            candidates.extend(sorted(music_dir.glob(ext)))

    if not candidates:
        return None
    return candidates[rotation_index % len(candidates)]


def _render_scene_clip(
    clip: SceneClip,
    out_scene: Path,
    scene_index: int,
    total_scenes: int,
    cfg: Config,
) -> Path:
    """Encode a single scene to standardized 1080x1920 30fps libx264 yuv420p with zoom & fade."""
    w = cfg.render.width
    h = cfg.render.height
    fps = cfg.render.fps
    dur = max(0.4, clip.duration)
    total_frames = max(1, int(round(dur * fps)))
    zoom_amt = cfg.render.zoom_amount

    if scene_index % 2 == 0:
        zoom_expr = f"1+{zoom_amt:.4f}*(on/{total_frames})"
    else:
        zoom_expr = f"1+{zoom_amt:.4f}*(1-on/{total_frames})"

    filters = [
        f"fps={fps}",
        f"scale={w}:{h}:force_original_aspect_ratio=increase",
        f"crop={w}:{h}",
        "setsar=1",
        (
            f"zoompan=z='{zoom_expr}':d=1:"
            f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
            f"s={w}x{h}:fps={fps}"
        ),
    ]

    xfade = max(0.0, min(cfg.render.crossfade_sec, dur / 3.0))
    if xfade > 0.0:
        if scene_index > 0:
            filters.append(f"fade=t=in:st=0:d={xfade:.3f}")
        if scene_index < total_scenes - 1:
            fade_out_start = max(0.0, dur - xfade)
            filters.append(f"fade=t=out:st={fade_out_start:.3f}:d={xfade:.3f}")

    vf = ",".join(filters)
    cmd = [
        "ffmpeg",
        "-y",
        "-stream_loop",
        "-1",
        "-i",
        str(clip.path.resolve()),
        "-t",
        f"{dur:.4f}",
        "-vf",
        vf,
        "-an",
        "-c:v",
        "libx264",
        "-crf",
        str(cfg.render.crf),
        "-preset",
        cfg.render.preset,
        "-pix_fmt",
        "yuv420p",
        "-r",
        str(fps),
        "-movflags",
        "+faststart",
        str(out_scene.resolve()),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Scene {scene_index} render failed:\n{res.stderr}")
    return out_scene


def _concat_scenes(scene_files: list[Path], stitched_path: Path) -> Path:
    """Join uniformly encoded scene mp4s using ffmpeg concat demuxer with -c copy."""
    concat_txt = stitched_path.parent / "concat.txt"
    lines = [f"file '{p.name}'" for p in scene_files]
    concat_txt.write_text("\n".join(lines) + "\n", encoding="utf-8")

    cmd = [
        "ffmpeg",
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        concat_txt.name,
        "-c",
        "copy",
        stitched_path.name,
    ]
    res = subprocess.run(cmd, cwd=str(stitched_path.parent), capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Concat demuxer failed:\n{res.stderr}")
    return stitched_path


def _find_bold_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\impact.ttf",
        r"C:\Windows\Fonts\seguisb.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                continue
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def _score_frame(img: Image.Image) -> float:
    """Score frame visual quality using contrast variance and edge sharpness."""
    gray = img.convert("L")
    stat = ImageStat.Stat(gray)
    stddev = float(stat.stddev[0])
    mean = float(stat.mean[0])
    edges = gray.filter(ImageFilter.FIND_EDGES)
    edge_mean = float(ImageStat.Stat(edges).mean[0])
    # Penalize near-black or blown-out frames
    exposure_penalty = abs(mean - 115.0) * 0.25
    return stddev + edge_mean * 1.5 - exposure_penalty


def generate_thumbnail(
    video_path: Path,
    title: str,
    out_path: Path,
    cfg: Config,
) -> Path:
    """Pick the strongest frame from the rendered video and overlay title text with Pillow."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    info = probe_video_info(video_path)
    duration = max(1.0, float(info["duration"]))
    sample_dir = out_path.parent / "_thumb_frames"
    sample_dir.mkdir(parents=True, exist_ok=True)

    best_img: Image.Image | None = None
    best_score = float("-inf")

    for idx, frac in enumerate((0.15, 0.30, 0.50, 0.70, 0.85)):
        ts = min(duration - 0.1, max(0.1, duration * frac))
        frame_file = sample_dir / f"frame_{idx}.jpg"
        res = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-ss",
                f"{ts:.3f}",
                "-i",
                str(video_path),
                "-frames:v",
                "1",
                "-q:v",
                "2",
                str(frame_file),
            ],
            capture_output=True,
            text=True,
        )
        if res.returncode == 0 and frame_file.exists():
            with Image.open(frame_file) as im:
                rgb = im.convert("RGB")
                score = _score_frame(rgb)
                if score > best_score:
                    best_score = score
                    best_img = rgb.copy()
        frame_file.unlink(missing_ok=True)

    try:
        sample_dir.rmdir()
    except OSError:
        pass

    w, h = cfg.render.width, cfg.render.height
    if best_img is None:
        best_img = Image.new("RGB", (w, h), (22, 33, 62))
    else:
        best_img = best_img.resize((w, h), Image.Resampling.LANCZOS)

    # Soft-feathered dark scrim band for text readability without hard edges
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ov_draw = ImageDraw.Draw(overlay)
    band_top = int(h * 0.28)
    band_bottom = int(h * 0.66)
    ov_draw.rectangle([0, band_top, w, band_bottom], fill=(0, 0, 0, 120))
    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=60))
    composed = Image.alpha_composite(best_img.convert("RGBA"), overlay).convert("RGB")

    draw = ImageDraw.Draw(composed)
    font = _find_bold_font(86)
    wrapped = textwrap.wrap(title.upper(), width=18) or [title.upper()]
    text_block = "\n".join(wrapped[:4])

    bbox = draw.multiline_textbbox((0, 0), text_block, font=font, align="center", spacing=14, stroke_width=6)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]
    x = (w - text_w) // 2
    y = max(int(h * 0.25), (h - text_h) // 2 - 80)

    draw.multiline_text(
        (x, y),
        text_block,
        font=font,
        fill=(255, 255, 255),
        align="center",
        spacing=14,
        stroke_width=6,
        stroke_fill=(0, 0, 0),
    )

    tmp_thumb = out_path.with_suffix(".tmp.jpg")
    composed.save(tmp_thumb, format="JPEG", quality=92)
    os.replace(tmp_thumb, out_path)
    return out_path


def render_video(
    clips: list[SceneClip],
    voice_path: Path,
    ass_path: Path,
    title: str,
    output_dir: Path,
    cfg: Config,
    rotation_index: int = 0,
) -> RenderResult:
    """Render scenes, concat with -c copy, burn captions, duck music, loudnorm, and build thumbnail."""
    output_dir.mkdir(parents=True, exist_ok=True)
    scenes_dir = output_dir / "scenes"
    scenes_dir.mkdir(parents=True, exist_ok=True)

    rendered_scenes: list[Path] = []
    for idx, clip in enumerate(clips):
        scene_out = scenes_dir / f"scene_{idx:02d}.mp4"
        logger.info("Rendering scene %d/%d (%.2fs, %s)...", idx + 1, len(clips), clip.duration, clip.provider)
        rendered_scenes.append(
            _render_scene_clip(clip, scene_out, idx, len(clips), cfg)
        )

    stitched_path = scenes_dir / "stitched.mp4"
    _concat_scenes(rendered_scenes, stitched_path)

    music_path = select_music_track(cfg, rotation_index)
    final_path = output_dir / "video.mp4"
    tmp_final = output_dir / "video.tmp.mp4"
    tmp_final.unlink(missing_ok=True)

    # Run ffmpeg from output_dir so relative path `captions.ass` avoids Windows drive-colon escaping
    rel_stitched = os.path.relpath(stitched_path, output_dir).replace("\\", "/")
    rel_voice = os.path.relpath(voice_path, output_dir).replace("\\", "/")
    rel_ass = os.path.relpath(ass_path, output_dir).replace("\\", "/")

    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        rel_stitched,
        "-i",
        rel_voice,
    ]

    lufs = cfg.render.target_lufs
    if music_path is not None:
        cmd.extend(["-stream_loop", "-1", "-i", str(music_path.resolve())])
        filter_complex = (
            f"[0:v]ass={rel_ass}[vout];"
            f"[1:a]asplit=2[voice_main][voice_sc];"
            f"[2:a]volume={cfg.render.music_volume:.3f}[music_low];"
            f"[music_low][voice_sc]sidechaincompress="
            f"threshold={cfg.render.duck_threshold:.3f}:ratio={cfg.render.duck_ratio:.1f}:"
            f"attack=20:release=250[music_ducked];"
            f"[voice_main][music_ducked]amix=inputs=2:duration=first:normalize=0,"
            f"loudnorm=I={lufs:.1f}:TP=-1.5:LRA=11[aout]"
        )
    else:
        filter_complex = (
            f"[0:v]ass={rel_ass}[vout];"
            f"[1:a]loudnorm=I={lufs:.1f}:TP=-1.5:LRA=11[aout]"
        )

    cmd.extend(
        [
            "-filter_complex",
            filter_complex,
            "-map",
            "[vout]",
            "-map",
            "[aout]",
            "-c:v",
            "libx264",
            "-crf",
            str(cfg.render.crf),
            "-preset",
            cfg.render.preset,
            "-pix_fmt",
            "yuv420p",
            "-r",
            str(cfg.render.fps),
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            "44100",
            "-shortest",
            "-movflags",
            "+faststart",
            tmp_final.name,
        ]
    )

    logger.info("Running final encode with burned-in captions and loudnorm (-14 LUFS)...")
    res = subprocess.run(cmd, cwd=str(output_dir), capture_output=True, text=True)
    if res.returncode != 0:
        tmp_final.unlink(missing_ok=True)
        raise RuntimeError(f"Final ffmpeg render failed:\n{res.stderr}")

    os.replace(tmp_final, final_path)
    info = probe_video_info(final_path)

    thumb_path = output_dir / "thumbnail.jpg"
    # Sample from stitched.mp4 (pre-captions) so stray subtitles never appear on the cover
    thumb_source = stitched_path if stitched_path.exists() else final_path
    generate_thumbnail(thumb_source, title, thumb_path, cfg)

    return RenderResult(
        video_path=final_path,
        thumbnail_path=thumb_path,
        music_track=music_path.name if music_path else None,
        duration=float(info["duration"]),
    )
