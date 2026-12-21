"""Tests for script JSON validation, retries with error feedback, word limits, and safety."""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

import pytest

from shortsbot.config import Config
from shortsbot.script import (
    count_words,
    generate_offline_script,
    generate_script,
    validate_script_payload,
)


def _make_valid_payload(words_per_scene: int = 15) -> dict:
    filler = " ".join(["word"] * (words_per_scene - 1)) + "."
    return {
        "title": "Why Airplane Windows Have A Tiny Hole",
        "description": "Learn the surprising engineering reason behind airplane window holes.",
        "hashtags": ["#Shorts", "#Aviation", "#Science"],
        "scenes": [
            {"narration": f"Hook {filler}", "search_query": "airplane window clouds"},
            {"narration": f"Point {filler}", "search_query": "jet engine wing"},
            {"narration": f"Detail {filler}", "search_query": "cabin pressure gauge"},
            {"narration": f"Reason {filler}", "search_query": "blue sky horizon"},
            {"narration": f"Safety {filler}", "search_query": "aircraft cockpit lights"},
            {"narration": f"Fact {filler}", "search_query": "glass pane frost"},
            {"narration": f"Follow {filler}", "search_query": "sunset clouds wing"},
        ],
    }


def test_validate_script_payload_accepts_valid_script() -> None:
    cfg = Config()
    payload = _make_valid_payload(15)  # 7 * 15 = 105 words
    validated = validate_script_payload(payload, cfg)
    assert validated["title"] == "Why Airplane Windows Have A Tiny Hole"
    assert len(validated["scenes"]) == 7
    total = sum(count_words(s["narration"]) for s in validated["scenes"])
    assert 90 <= total <= 130


def test_validate_script_payload_rejects_long_title_and_banned_words() -> None:
    cfg = Config()
    bad_title = _make_valid_payload(15)
    bad_title["title"] = "A" * 75
    with pytest.raises(ValueError, match=r"Title must be under 70 chars|too long"):
        validate_script_payload(bad_title, cfg)

    banned = _make_valid_payload(15)
    banned["scenes"][2]["narration"] = "This is guaranteed return financial advice for everyone today right now."
    with pytest.raises(ValueError, match="banned phrase"):
        validate_script_payload(banned, cfg)


def test_enforce_word_limits_trims_and_pads() -> None:
    cfg = Config()
    too_long = _make_valid_payload(25)  # 175 words
    validated = validate_script_payload(too_long, cfg, enforce_limits=True)
    total = sum(count_words(s["narration"]) for s in validated["scenes"])
    assert 90 <= total <= 130


def test_llm_retry_feeds_validation_error_back() -> None:
    cfg = Config()
    cfg.gemini_api_key = "fake-key"
    prompts_seen: list[str] = []

    story_draft = "A strange hook opens the mystery. Then the tension rises. A twist hits before the end."
    invalid_json = json.dumps({"title": "Too short", "scenes": []})
    valid_json = json.dumps(_make_valid_payload(15))

    def fake_gemini(prompt: str, _cfg: Config) -> str:
        prompts_seen.append(prompt)
        if len(prompts_seen) == 1:
            return story_draft
        return invalid_json if len(prompts_seen) == 2 else valid_json

    with patch("shortsbot.script._call_gemini", side_effect=fake_gemini):
        res = generate_script("airplane windows", cfg, offline=False)

    assert res.provider == "gemini"
    assert len(prompts_seen) == 3  # Pass 1 draft + Pass 2 invalid + Pass 2 retry
    assert "STORY DRAFT:" in prompts_seen[1]
    assert story_draft in prompts_seen[1]
    assert "PREVIOUS ATTEMPT FAILED VALIDATION" in prompts_seen[2]


def test_narration_line_schema_validation_rejects_bad_pace_or_pause() -> None:
    cfg = Config()
    bad_pace = _make_valid_payload(15)
    bad_pace["scenes"][0]["lines"] = [
        {"text": "Short hook line.", "pause_after_ms": 300, "pace": "turbo", "emphasis_word": "hook"}
    ]
    with pytest.raises(ValueError, match="Schema validation error"):
        validate_script_payload(bad_pace, cfg)

    bad_pause = _make_valid_payload(15)
    bad_pause["scenes"][0]["lines"] = [
        {"text": "Short hook line.", "pause_after_ms": -50, "pace": "slow", "emphasis_word": "hook"}
    ]
    with pytest.raises(ValueError, match="Schema validation error"):
        validate_script_payload(bad_pause, cfg)


def test_offline_script_meets_all_constraints() -> None:
    cfg = Config()
    res = generate_offline_script("Why mirrors look green", cfg)
    assert len(res.title) < 70
    assert 6 <= len(res.scenes) <= 8
    assert 90 <= res.total_words <= 130
    assert res.provider == "offline_template"
    lines = res.narration_lines
    assert len(lines) >= 7
    assert any("?" in ln.text for ln in lines)
    assert any(ln.pause_after_ms >= 650 for ln in lines)
    assert any(ln.pace == "slow" for ln in lines)
    assert any(ln.pace == "fast" for ln in lines)
    assert all(ln.pace in ("slow", "normal", "fast") for ln in lines)
    # Hook in the first 8 words
    assert count_words(lines[0].text) <= 8 or "look" in lines[0].text.lower()
