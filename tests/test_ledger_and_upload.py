"""Tests for SQLite ledger, --resume, dedupe, Instagram folder, and mocked Postiz/YouTube."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import MagicMock, patch

from shortsbot.config import Config
from shortsbot.ledger import JobLedger
from shortsbot.script import generate_offline_script
from shortsbot.upload import prepare_instagram_folder, upload_to_postiz


def test_ledger_dedupe_and_resume(tmp_path: Path) -> None:
    ledger = JobLedger(tmp_path / "jobs.db")
    out = tmp_path / "output"

    job = ledger.create_or_resume_job("Why the sky is blue!", out)
    ledger.mark_stage_done(job.id, "script")
    ledger.mark_failed(job.id, "voice", "network timeout")

    # Resuming recovers the failed job and preserves last_completed_stage
    resumed = ledger.create_or_resume_job("why the sky is blue", out, resume=True)
    assert resumed.id == job.id
    assert resumed.last_completed_stage == "script"

    # Once published, normalized topic deduplication triggers
    ledger.mark_completed(resumed.id, published=True)
    assert ledger.is_published("WHY THE SKY IS BLUE?") is True


def test_instagram_folder_and_postiz_payload(tmp_path: Path) -> None:
    cfg = Config()
    cfg.instagram.postiz_enabled = True
    cfg.postiz_api_key = "test-postiz-key"
    cfg.postiz_instagram_integration_id = "ig-integ-123"

    script = generate_offline_script("Why time feels faster", cfg)
    video_file = tmp_path / "video.mp4"
    thumb_file = tmp_path / "thumbnail.jpg"
    video_file.write_bytes(b"fake-mp4")
    thumb_file.write_bytes(b"fake-jpg")

    ig_dir = prepare_instagram_folder(script, video_file, thumb_file, tmp_path / "out")
    assert (ig_dir / "video.mp4").exists()
    assert (ig_dir / "cover.jpg").exists()
    assert (ig_dir / "caption.txt").exists()
    caption = (ig_dir / "caption.txt").read_text(encoding="utf-8")
    assert script.scenes[0].narration in caption
    assert "#Shorts" in caption

    upload_resp = MagicMock()
    upload_resp.json.return_value = {"id": "media-1", "path": "https://uploads.postiz.com/v.mp4"}
    post_resp = MagicMock()
    post_resp.json.return_value = [{"postId": "post-999"}]

    with patch("shortsbot.upload.requests.post", side_effect=[upload_resp, post_resp]) as mock_post:
        post_id = upload_to_postiz(ig_dir, cfg, dry_run=False)

    assert post_id == "post-999"
    assert mock_post.call_count == 2
    second_call_kwargs = mock_post.call_args_list[1].kwargs
    assert second_call_kwargs["json"]["posts"][0]["integration"]["id"] == "ig-integ-123"
    assert second_call_kwargs["json"]["posts"][0]["settings"]["__type"] == "instagram"
