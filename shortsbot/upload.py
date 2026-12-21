"""Stage 7: YouTube resumable upload, Instagram prep folder, and optional Postiz API."""

from __future__ import annotations

import logging
import shutil
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import requests

from shortsbot.config import Config
from shortsbot.script import ScriptResult

logger = logging.getLogger("shortsbot.upload")

YOUTUBE_UPLOAD_SCOPE = ["https://www.googleapis.com/auth/youtube.upload"]


@dataclass
class PublishResult:
    post_txt_path: Path
    instagram_dir: Path | None
    youtube_url: str | None
    postiz_post_id: str | None


def write_post_metadata(script: ScriptResult, output_dir: Path) -> Path:
    """Write output/<slug>/post.txt with title, description, hook, and hashtags."""
    output_dir.mkdir(parents=True, exist_ok=True)
    hashtags_str = " ".join(script.hashtags)
    hook = script.scenes[0].narration if script.scenes else script.description
    content = (
        f"TITLE: {script.title}\n\n"
        f"HOOK: {hook}\n\n"
        f"DESCRIPTION:\n{script.description}\n\n"
        f"HASHTAGS:\n{hashtags_str}\n"
    )
    post_path = output_dir / "post.txt"
    post_path.write_text(content, encoding="utf-8")
    return post_path


def prepare_instagram_folder(
    script: ScriptResult,
    video_path: Path,
    thumbnail_path: Path,
    output_dir: Path,
) -> Path:
    """Create output/<slug>/instagram/ with video.mp4, caption.txt, and cover.jpg."""
    ig_dir = output_dir / "instagram"
    ig_dir.mkdir(parents=True, exist_ok=True)

    shutil.copy2(video_path, ig_dir / "video.mp4")
    shutil.copy2(thumbnail_path, ig_dir / "cover.jpg")

    hook = script.scenes[0].narration.strip() if script.scenes else script.title
    hashtags = " ".join(script.hashtags)
    caption_text = f"{hook}\n\n{script.description}\n\n{hashtags}\n"
    (ig_dir / "caption.txt").write_text(caption_text, encoding="utf-8")
    return ig_dir


def _build_youtube_credentials(client_secret_file: Path, token_file: Path) -> Any:
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from google_auth_oauthlib.flow import InstalledAppFlow

    creds: Credentials | None = None
    if token_file.exists():
        creds = Credentials.from_authorized_user_file(str(token_file), YOUTUBE_UPLOAD_SCOPE)

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            if not client_secret_file.exists():
                raise FileNotFoundError(
                    f"YouTube OAuth client secret not found at {client_secret_file}"
                )
            flow = InstalledAppFlow.from_client_secrets_file(
                str(client_secret_file), YOUTUBE_UPLOAD_SCOPE
            )
            creds = flow.run_local_server(port=0)
        token_file.write_text(creds.to_json(), encoding="utf-8")
    return creds


def upload_to_youtube(
    video_path: Path,
    script: ScriptResult,
    cfg: Config,
    dry_run: bool = False,
) -> str | None:
    """Upload video to YouTube Shorts using official resumable OAuth upload."""
    if dry_run:
        logger.info("[dry-run] Skipping YouTube upload for %s", video_path)
        return None

    secret_path = Path(cfg.youtube.client_secret_file)
    token_path = Path(cfg.youtube.token_file)
    if not secret_path.exists() and not token_path.exists():
        logger.warning(
            "YouTube upload skipped: neither %s nor %s exists.",
            secret_path,
            token_path,
        )
        return None

    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    creds = _build_youtube_credentials(secret_path, token_path)
    youtube = build("youtube", "v3", credentials=creds)

    tags = list(dict.fromkeys([t.lstrip("#") for t in cfg.youtube.default_tags + script.hashtags]))
    if "Shorts" not in tags:
        tags.insert(0, "Shorts")

    hashtags_line = " ".join(script.hashtags)
    if "#Shorts" not in hashtags_line:
        hashtags_line = f"#Shorts {hashtags_line}".strip()
    description = f"{script.description}\n\n{hashtags_line}"

    status_body: dict[str, Any] = {
        "privacyStatus": cfg.youtube.privacy_status,
        "selfDeclaredMadeForKids": False,
    }
    if cfg.youtube.publish_at:
        # YouTube Data API v3 requires privacyStatus='private' when scheduling publishAt
        status_body["privacyStatus"] = "private"
        status_body["publishAt"] = cfg.youtube.publish_at

    body = {
        "snippet": {
            "title": script.title[:69],
            "description": description,
            "tags": tags[:15],
            "categoryId": cfg.youtube.category_id,
        },
        "status": status_body,
    }

    media = MediaFileUpload(str(video_path), chunksize=1024 * 1024, resumable=True)
    request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)

    response = None
    while response is None:
        status, response = request.next_chunk()
        if status:
            logger.info("YouTube upload progress: %d%%", int(status.progress() * 100))

    video_id = response.get("id")
    if not video_id:
        raise RuntimeError(f"YouTube upload completed without video id: {response}")
    url = f"https://youtube.com/shorts/{video_id}"
    logger.info("Published YouTube Short: %s", url)
    return url


def upload_to_postiz(
    ig_dir: Path,
    cfg: Config,
    publish_at: str | None = None,
    dry_run: bool = False,
) -> str | None:
    """Upload Instagram Reel to Postiz public API v1 (GET /integrations, POST /upload, POST /posts)."""
    if not cfg.instagram.postiz_enabled:
        return None
    if dry_run:
        logger.info("[dry-run] Skipping Postiz upload for %s", ig_dir)
        return None
    if not cfg.postiz_api_key:
        logger.warning("Postiz enabled in config, but POSTIZ_API_KEY env var is missing; skipping.")
        return None

    base_url = cfg.instagram.postiz_base_url.rstrip("/")
    headers = {"Authorization": cfg.postiz_api_key}

    integration_id = cfg.postiz_instagram_integration_id
    if not integration_id:
        resp = requests.get(f"{base_url}/integrations", headers=headers, timeout=30)
        resp.raise_for_status()
        integrations = resp.json()
        if isinstance(integrations, list):
            for item in integrations:
                identifier = str(item.get("identifier", "")).lower()
                if "instagram" in identifier:
                    integration_id = str(item.get("id", ""))
                    break
        if not integration_id:
            raise RuntimeError(
                "Could not find an Instagram integration in Postiz; set POSTIZ_INSTAGRAM_INTEGRATION_ID."
            )

    video_file = ig_dir / "video.mp4"
    caption = (ig_dir / "caption.txt").read_text(encoding="utf-8")

    with video_file.open("rb") as f:
        up_resp = requests.post(
            f"{base_url}/upload",
            headers=headers,
            files={"file": ("video.mp4", f, "video/mp4")},
            data={"adjust": "false"},
            timeout=120,
        )
    up_resp.raise_for_status()
    media_data = up_resp.json()
    media_id = media_data.get("id")
    media_path = media_data.get("path")
    if not media_id or not media_path:
        raise RuntimeError(f"Unexpected Postiz /upload response: {media_data}")

    post_type = "schedule" if publish_at else cfg.instagram.postiz_type
    payload: dict[str, Any] = {
        "type": post_type,
        "shortLink": False,
        "tags": [],
        "posts": [
            {
                "integration": {"id": integration_id},
                "value": [
                    {
                        "content": caption,
                        "image": [{"id": media_id, "path": media_path}],
                    }
                ],
                "settings": {
                    "__type": cfg.instagram.postiz_integration_type,
                    "post_type": "post",
                    "made_with_ai": cfg.instagram.postiz_made_with_ai,
                },
            }
        ],
    }
    if post_type == "schedule":
        if not publish_at:
            raise ValueError("Postiz postiz_type='schedule' requires a publish_at ISO-8601 timestamp.")
        payload["date"] = publish_at

    post_resp = requests.post(
        f"{base_url}/posts",
        headers={**headers, "Content-Type": "application/json"},
        json=payload,
        timeout=30,
    )
    post_resp.raise_for_status()
    created = post_resp.json()
    post_id = None
    if isinstance(created, list) and created:
        post_id = str(created[0].get("postId") or created[0].get("id") or "")
    elif isinstance(created, dict):
        post_id = str(created.get("id") or created.get("postId") or "")
    logger.info("Postiz Instagram post created (%s): %s", post_type, post_id or created)
    return post_id or "submitted"


def publish_outputs(
    script: ScriptResult,
    video_path: Path,
    thumbnail_path: Path,
    output_dir: Path,
    cfg: Config,
    dry_run: bool = False,
    offline: bool = False,
) -> PublishResult:
    """Write post.txt, prepare Instagram folder, and run YouTube + optional Postiz uploads."""
    post_txt_path = write_post_metadata(script, output_dir)
    ig_dir: Path | None = None
    if cfg.instagram.enabled:
        ig_dir = prepare_instagram_folder(script, video_path, thumbnail_path, output_dir)

    if offline or dry_run:
        return PublishResult(
            post_txt_path=post_txt_path,
            instagram_dir=ig_dir,
            youtube_url=None,
            postiz_post_id=None,
        )

    youtube_url: str | None = None
    try:
        youtube_url = upload_to_youtube(video_path, script, cfg, dry_run=dry_run)
    except Exception as exc:
        logger.error("YouTube upload failed: %s", exc)
        raise

    postiz_id: str | None = None
    if ig_dir is not None and cfg.instagram.postiz_enabled:
        postiz_id = upload_to_postiz(ig_dir, cfg, publish_at=cfg.youtube.publish_at, dry_run=dry_run)

    return PublishResult(
        post_txt_path=post_txt_path,
        instagram_dir=ig_dir,
        youtube_url=youtube_url,
        postiz_post_id=postiz_id,
    )
