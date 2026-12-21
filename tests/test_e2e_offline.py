"""End-to-end --offline pipeline test verifying real rendered video properties."""

from __future__ import annotations

from pathlib import Path

from main import main
from shortsbot.render import probe_video_info
from shortsbot.voice import get_audio_duration


def test_end_to_end_offline_render(tmp_path: Path) -> None:
    cfg_path = tmp_path / "config.yaml"
    cfg_path.write_text(
        f"""
niche: "everyday science"
render:
  width: 1080
  height: 1920
  fps: 30
  crf: 20
  preset: "ultrafast"
paths:
  output_dir: "{(tmp_path / 'output').as_posix()}"
  logs_dir: "{(tmp_path / 'logs').as_posix()}"
  db_path: "{(tmp_path / 'jobs.db').as_posix()}"
  topics_file: "{(tmp_path / 'topics.txt').as_posix()}"
footage:
  cache_dir: "{(tmp_path / 'cache').as_posix()}"
""",
        encoding="utf-8",
    )

    rc = main(["offline test topic", "--offline", "--config", str(cfg_path)])
    assert rc == 0

    out_dir = tmp_path / "output" / "offline-test-topic"
    video_path = out_dir / "video.mp4"
    voice_path = out_dir / "voice.mp3"

    assert video_path.exists()
    assert (out_dir / "script.json").exists()
    assert (out_dir / "captions.srt").exists()
    assert (out_dir / "captions.ass").exists()
    assert (out_dir / "thumbnail.jpg").exists()
    assert (out_dir / "post.txt").exists()
    assert (out_dir / "instagram" / "video.mp4").exists()
    assert (out_dir / "instagram" / "caption.txt").exists()
    assert (out_dir / "instagram" / "cover.jpg").exists()

    info = probe_video_info(video_path)
    audio_dur = get_audio_duration(voice_path)

    assert info["width"] == 1080
    assert info["height"] == 1920
    assert abs(float(info["fps"]) - 30.0) < 0.05
    assert info["has_audio"] is True
    assert info["audio_codec"] == "aac"
    assert abs(float(info["duration"]) - audio_dur) <= 0.5
