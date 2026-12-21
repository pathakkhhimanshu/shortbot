"""Configuration loading, environment overrides, logging, and shared helpers."""

from __future__ import annotations

import logging
import os
import re
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, TypeVar

import yaml
from dotenv import load_dotenv

T = TypeVar("T")

DEFAULT_BANNED_WORDS = [
    "guaranteed return",
    "financial advice",
    "cure cancer",
    "medical advice",
    "get rich quick",
    "crypto pump",
    "miracle cure",
]


@dataclass
class LLMConfig:
    gemini_model: str = "gemini-2.5-flash"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.2"
    max_retries: int = 3
    timeout_sec: int = 45
    two_pass_script: bool = True
    min_words: int = 90
    max_words: int = 130
    min_scenes: int = 6
    max_scenes: int = 8
    max_title_chars: int = 70
    banned_words: list[str] = field(default_factory=lambda: list(DEFAULT_BANNED_WORDS))


@dataclass
class VoiceConfig:
    voices: list[str] = field(
        default_factory=lambda: [
            "en-US-AndrewNeural",
            "en-US-AvaNeural",
            "en-US-BrianNeural",
            "en-US-EmmaNeural",
            "en-GB-RyanNeural",
        ]
    )
    rate: str = "+0%"
    pitch: str = "+0Hz"
    pace_rates: dict[str, str] = field(
        default_factory=lambda: {"slow": "-12%", "normal": "+0%", "fast": "+12%"}
    )
    lead_in_ms: int = 180
    lead_out_ms: int = 520
    default_pause_ms: int = 280
    target_lufs: float = -16.0
    whisper_model: str = "tiny"
    fallback_local_tts: bool = True


@dataclass
class FootageConfig:
    cache_dir: str = "./cache"
    orientation: str = "portrait"
    pexels_per_page: int = 15
    pixabay_per_page: int = 15
    timeout_sec: int = 30
    gradient_palettes: list[list[str]] = field(
        default_factory=lambda: [
            ["#0F2027", "#203A43", "#2C5364"],
            ["#1A1A2E", "#16213E", "#0F3460"],
            ["#232526", "#414345", "#1F4068"],
            ["#141E30", "#243B55", "#3A6073"],
        ]
    )


@dataclass
class CaptionsConfig:
    words_per_chunk: int = 3
    font_name: str = "Arial"
    font_size: int = 74
    primary_color: str = "#FFFFFF"
    emphasis_color: str = "#FF5A36"
    highlight_colors: list[str] = field(
        default_factory=lambda: ["#FFE600", "#00F5D4", "#FF6B6B", "#7CFF6B"]
    )
    outline_color: str = "#000000"
    outline_width: int = 6
    safe_margin_top_pct: float = 0.10
    safe_margin_bottom_pct: float = 0.20


@dataclass
class RenderConfig:
    width: int = 1080
    height: int = 1920
    fps: int = 30
    crf: int = 20
    preset: str = "medium"
    crossfade_sec: float = 0.2
    zoom_amount: float = 0.08
    target_lufs: float = -14.0
    music_dir: str = "./assets/music"
    music_tracks: list[str] = field(default_factory=list)
    music_volume: float = 0.14
    duck_threshold: float = 0.03
    duck_ratio: float = 6.0


@dataclass
class YouTubeConfig:
    client_secret_file: str = "client_secret.json"
    token_file: str = "token.json"
    privacy_status: str = "private"
    category_id: str = "27"
    publish_at: str | None = None
    default_tags: list[str] = field(default_factory=lambda: ["Shorts", "YouTubeShorts", "Facts"])


@dataclass
class InstagramConfig:
    enabled: bool = True
    postiz_enabled: bool = False
    postiz_base_url: str = "https://api.postiz.com/public/v1"
    postiz_type: str = "draft"
    postiz_integration_type: str = "instagram"
    postiz_made_with_ai: bool = False


@dataclass
class PathsConfig:
    output_dir: str = "./output"
    logs_dir: str = "./logs"
    db_path: str = "./jobs.db"
    topics_file: str = "./topics.txt"


@dataclass
class Config:
    niche: str = "fascinating science and everyday psychology facts"
    llm: LLMConfig = field(default_factory=LLMConfig)
    voice: VoiceConfig = field(default_factory=VoiceConfig)
    footage: FootageConfig = field(default_factory=FootageConfig)
    captions: CaptionsConfig = field(default_factory=CaptionsConfig)
    render: RenderConfig = field(default_factory=RenderConfig)
    youtube: YouTubeConfig = field(default_factory=YouTubeConfig)
    instagram: InstagramConfig = field(default_factory=InstagramConfig)
    paths: PathsConfig = field(default_factory=PathsConfig)

    # Secrets loaded strictly from environment variables / .env
    gemini_api_key: str = ""
    pexels_api_key: str = ""
    pixabay_api_key: str = ""
    postiz_api_key: str = ""
    postiz_instagram_integration_id: str = ""


def _update_dataclass(obj: Any, data: dict[str, Any] | None) -> None:
    if not data:
        return
    for key, value in data.items():
        if hasattr(obj, key) and value is not None:
            setattr(obj, key, value)


def load_config(config_path: str | Path = "config.yaml") -> Config:
    """Load Config from YAML file and apply environment variable overrides."""
    load_dotenv(override=False)
    cfg = Config()

    path = Path(config_path)
    if path.exists():
        raw = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
        if "niche" in raw and raw["niche"]:
            cfg.niche = str(raw["niche"])
        _update_dataclass(cfg.llm, raw.get("llm"))
        _update_dataclass(cfg.voice, raw.get("voice"))
        _update_dataclass(cfg.footage, raw.get("footage"))
        _update_dataclass(cfg.captions, raw.get("captions"))
        _update_dataclass(cfg.render, raw.get("render"))
        _update_dataclass(cfg.youtube, raw.get("youtube"))
        _update_dataclass(cfg.instagram, raw.get("instagram"))
        _update_dataclass(cfg.paths, raw.get("paths"))

    # Environment overrides
    cfg.gemini_api_key = os.getenv("GEMINI_API_KEY", "").strip()
    cfg.pexels_api_key = os.getenv("PEXELS_API_KEY", "").strip()
    cfg.pixabay_api_key = os.getenv("PIXABAY_API_KEY", "").strip()
    cfg.postiz_api_key = os.getenv("POSTIZ_API_KEY", "").strip()
    cfg.postiz_instagram_integration_id = os.getenv(
        "POSTIZ_INSTAGRAM_INTEGRATION_ID", ""
    ).strip()

    if env_ollama_url := os.getenv("OLLAMA_BASE_URL", "").strip():
        cfg.llm.ollama_base_url = env_ollama_url
    if env_ollama_model := os.getenv("OLLAMA_MODEL", "").strip():
        cfg.llm.ollama_model = env_ollama_model
    if env_yt_secret := os.getenv("YOUTUBE_CLIENT_SECRET", "").strip():
        cfg.youtube.client_secret_file = env_yt_secret
    if env_yt_token := os.getenv("YOUTUBE_TOKEN_FILE", "").strip():
        cfg.youtube.token_file = env_yt_token
    if env_postiz_url := os.getenv("POSTIZ_BASE_URL", "").strip():
        cfg.instagram.postiz_base_url = env_postiz_url

    return cfg


def setup_logging(logs_dir: str | Path = "./logs", level: int = logging.INFO) -> logging.Logger:
    """Configure logging to both console and logs/shortsbot.log."""
    log_path = Path(logs_dir)
    log_path.mkdir(parents=True, exist_ok=True)
    log_file = log_path / "shortsbot.log"

    logger = logging.getLogger("shortsbot")
    logger.setLevel(level)
    logger.handlers.clear()

    fmt = logging.Formatter(
        "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )

    stream_handler = logging.StreamHandler()
    stream_handler.setLevel(level)
    stream_handler.setFormatter(fmt)

    file_handler = logging.FileHandler(log_file, encoding="utf-8")
    file_handler.setLevel(level)
    file_handler.setFormatter(fmt)

    logger.addHandler(stream_handler)
    logger.addHandler(file_handler)
    logger.propagate = False
    return logger


def slugify(text: str, max_len: int = 60) -> str:
    """Convert text into a safe filesystem slug."""
    cleaned = re.sub(r"[^\w\s-]", "", text.lower()).strip()
    slug = re.sub(r"[-\s]+", "-", cleaned).strip("-")
    if not slug:
        return "short-video"
    return slug[:max_len].rstrip("-")


def normalize_topic(text: str) -> str:
    """Normalize a topic string for deduplication in the ledger."""
    cleaned = re.sub(r"[^\w\s]", " ", text.lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def retry_with_backoff(
    fn: Callable[[], T],
    retries: int = 3,
    base_delay: float = 1.5,
    exceptions: tuple[type[BaseException], ...] = (Exception,),
    logger: logging.Logger | None = None,
    label: str = "operation",
) -> T:
    """Execute fn with exponential backoff up to `retries` attempts."""
    last_exc: BaseException | None = None
    for attempt in range(1, max(1, retries) + 1):
        try:
            return fn()
        except exceptions as exc:
            last_exc = exc
            if attempt >= retries:
                break
            delay = base_delay * (2 ** (attempt - 1))
            if logger:
                logger.warning(
                    "%s failed (attempt %d/%d): %s; retrying in %.1fs",
                    label,
                    attempt,
                    retries,
                    exc,
                    delay,
                )
            time.sleep(delay)
    assert last_exc is not None
    raise last_exc
