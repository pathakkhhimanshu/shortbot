"""Topic idea generator with ledger + topics.txt deduplication."""

from __future__ import annotations

import json
import logging
import re
from pathlib import Path

import requests

from shortsbot.config import Config, normalize_topic, retry_with_backoff
from shortsbot.ledger import JobLedger

logger = logging.getLogger("shortsbot.topic_gen")

OFFLINE_TOPIC_BANK = [
    "Why airplane windows have a tiny hole",
    "Why time feels faster as you get older",
    "How octopuses edit their own RNA",
    "Why mirrors look slightly green up close",
    "The hidden physics behind knuckle cracking",
    "Why rain smells stronger on dry soil",
    "How bees count and understand zero",
    "Why hotels rarely have a thirteenth floor",
    "Why coffee wakes you up faster after waiting",
    "How trees share nutrients underground",
    "Why cold water feels sharper than warm water",
    "How hummingbirds fly backward effortlessly",
]


def _extract_topics_json(text: str) -> list[str]:
    cleaned = text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\}|\[.*\])\s*```", cleaned, flags=re.DOTALL)
    if fence:
        cleaned = fence.group(1)
    data = json.loads(cleaned)
    if isinstance(data, dict) and isinstance(data.get("topics"), list):
        return [str(t).strip() for t in data["topics"] if str(t).strip()]
    if isinstance(data, list):
        return [str(t).strip() for t in data if str(t).strip()]
    raise ValueError("Topic generator response must contain a JSON list of topics.")


def _ask_gemini_topics(niche: str, count: int, cfg: Config) -> list[str]:
    if not cfg.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY not set")
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{cfg.llm.gemini_model}:generateContent?key={cfg.gemini_api_key}"
    )
    prompt = (
        f"Generate {count * 2} fresh, curiosity-driven short video topic ideas in the niche: {niche!r}.\n"
        "Avoid copyrighted lyrics, verbatim quotes, medical claims, and financial advice.\n"
        'Return ONLY JSON: {"topics": ["topic 1", "topic 2", ...]}'
    )
    resp = retry_with_backoff(
        lambda: requests.post(
            url,
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.9, "responseMimeType": "application/json"},
            },
            timeout=cfg.llm.timeout_sec,
        ),
        retries=2,
        logger=logger,
        label="Gemini topic generator",
    )
    resp.raise_for_status()
    parts = resp.json()["candidates"][0]["content"]["parts"]
    return _extract_topics_json("".join(p.get("text", "") for p in parts))


def _ask_ollama_topics(niche: str, count: int, cfg: Config) -> list[str]:
    url = f"{cfg.llm.ollama_base_url.rstrip('/')}/api/generate"
    prompt = (
        f"Generate {count * 2} short video topic ideas in the niche: {niche!r}. "
        'Return ONLY JSON: {"topics": ["topic 1", "topic 2"]}'
    )
    resp = requests.post(
        url,
        json={"model": cfg.llm.ollama_model, "prompt": prompt, "stream": False, "format": "json"},
        timeout=cfg.llm.timeout_sec,
    )
    resp.raise_for_status()
    return _extract_topics_json(resp.json().get("response", ""))


def generate_and_append_topics(
    count: int,
    cfg: Config,
    ledger: JobLedger,
    topics_file: Path | None = None,
    offline: bool = False,
) -> list[str]:
    """Generate `count` unique topics, dedupe against ledger and topics_file, and append."""
    target_file = topics_file or Path(cfg.paths.topics_file)
    existing_lines: list[str] = []
    if target_file.exists():
        existing_lines = [
            line.strip()
            for line in target_file.read_text(encoding="utf-8").splitlines()
            if line.strip() and not line.strip().startswith("#")
        ]

    seen_norm = ledger.known_normalized_topics() | {normalize_topic(t) for t in existing_lines}
    candidates: list[str] = []

    if not offline:
        if cfg.gemini_api_key:
            try:
                candidates = _ask_gemini_topics(cfg.niche, count, cfg)
            except Exception as exc:
                logger.warning("Gemini topic generation failed: %s", exc)
        if not candidates:
            try:
                candidates = _ask_ollama_topics(cfg.niche, count, cfg)
            except Exception as exc:
                logger.warning("Ollama topic generation failed: %s", exc)

    if not candidates:
        candidates = list(OFFLINE_TOPIC_BANK)

    banned = [b.lower() for b in cfg.llm.banned_words]
    fresh: list[str] = []
    for raw in candidates:
        cleaned = re.sub(r"\s+", " ", raw).strip(" -*0123456789.")
        if len(cleaned) < 6:
            continue
        if any(b in cleaned.lower() for b in banned):
            continue
        norm = normalize_topic(cleaned)
        if norm in seen_norm:
            continue
        seen_norm.add(norm)
        fresh.append(cleaned)
        if len(fresh) >= count:
            break

    if fresh:
        target_file.parent.mkdir(parents=True, exist_ok=True)
        prefix = ""
        if target_file.exists() and target_file.stat().st_size > 0:
            raw_existing = target_file.read_text(encoding="utf-8")
            if not raw_existing.endswith("\n"):
                prefix = "\n"
        with target_file.open("a", encoding="utf-8") as f:
            f.write(prefix + "\n".join(fresh) + "\n")

    return fresh
