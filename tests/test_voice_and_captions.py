"""Tests for scene-to-word timing mapping and ASS/SRT caption generation."""

from __future__ import annotations

from pathlib import Path

from shortsbot.captions import chunk_words, generate_captions
from shortsbot.config import Config
from shortsbot.script import NarrationLine, Scene, ScriptResult
from shortsbot.voice import WordTiming, generate_voice, map_words_to_scenes


def test_map_words_to_scenes_contiguous_and_exact_duration() -> None:
    scenes = [
        Scene("One two three.", "blue sky"),
        Scene("Four five six seven.", "ocean waves"),
        Scene("Eight nine ten.", "forest trees"),
    ]
    words = [
        WordTiming("One", 0.1, 0.4),
        WordTiming("two", 0.45, 0.7),
        WordTiming("three", 0.75, 1.1),
        WordTiming("Four", 1.5, 1.8),
        WordTiming("five", 1.85, 2.1),
        WordTiming("six", 2.15, 2.4),
        WordTiming("seven", 2.45, 2.9),
        WordTiming("Eight", 3.3, 3.6),
        WordTiming("nine", 3.65, 3.9),
        WordTiming("ten", 3.95, 4.4),
    ]
    total_duration = 4.8
    timings = map_words_to_scenes(scenes, words, total_duration)

    assert len(timings) == 3
    assert timings[0].start == 0.0
    assert timings[-1].end == total_duration
    assert abs(sum(t.duration for t in timings) - total_duration) < 1e-6
    assert [w.word for w in timings[0].words] == ["One", "two", "three"]
    assert [w.word for w in timings[1].words] == ["Four", "five", "six", "seven"]
    assert [w.word for w in timings[2].words] == ["Eight", "nine", "ten"]


def test_ass_and_srt_captions_chunking_highlight_and_safe_zone(tmp_path: Path) -> None:
    cfg = Config()
    words = [
        WordTiming("hello", 0.0, 0.3),
        WordTiming("world", 0.3, 0.6),
        WordTiming("today", 0.6, 0.9),
        WordTiming("amazing", 1.0, 1.3),
        WordTiming("science", 1.3, 1.6),
    ]
    res = generate_captions(words, tmp_path, cfg, rotation_index=0)
    ass_text = res.ass_path.read_text(encoding="utf-8")
    srt_text = res.srt_path.read_text(encoding="utf-8")

    # Safe zone MarginV >= 20% of 1920 (384px)
    style_line = [ln for ln in ass_text.splitlines() if ln.startswith("Style: Default,")][0]
    margin_v = int(style_line.split(",")[-2])
    assert margin_v >= int(cfg.render.height * 0.20)

    # 3 words per chunk, uppercase, active word highlighted
    dialogues = [ln for ln in ass_text.splitlines() if ln.startswith("Dialogue:")]
    assert len(dialogues) == 5  # 1 event per highlighted word across 5 words
    assert "HELLO" in dialogues[0] and "WORLD" in dialogues[0] and "TODAY" in dialogues[0]
    assert "\\c&H0000E6FF&" in dialogues[0]  # #FFE600 in ASS BGR
    assert "AMAZING" in dialogues[3] and "SCIENCE" in dialogues[3]
    assert "HELLO" not in dialogues[3]

    # SRT format
    assert "1\n00:00:00,000 --> 00:00:00,900\nHELLO WORLD TODAY" in srt_text
    assert "2\n00:00:01,000 --> 00:00:01,600\nAMAZING SCIENCE" in srt_text


def test_captions_never_cross_sentence_pause_and_style_emphasis(tmp_path: Path) -> None:
    cfg = Config()
    words = [
        WordTiming("Wait", 0.2, 0.5, sentence_index=0, is_emphasis=False),
        WordTiming("here.", 0.5, 0.8, sentence_index=0, is_emphasis=True),
        WordTiming("Then", 1.6, 1.9, sentence_index=1, is_emphasis=False),
        WordTiming("run!", 1.9, 2.2, sentence_index=1, is_emphasis=True),
    ]
    chunks = chunk_words(words, chunk_size=3)
    assert len(chunks) == 2
    assert [w.word for w in chunks[0]] == ["Wait", "here."]
    assert [w.word for w in chunks[1]] == ["Then", "run!"]

    res = generate_captions(words, tmp_path, cfg, rotation_index=0)
    ass_text = res.ass_path.read_text(encoding="utf-8")
    # Default emphasis_color is #FF5A36 -> ASS BGR &H00365AFF&
    assert "&H00365AFF&" in ass_text
    assert "\\fscx110\\fscy110" in ass_text


def test_per_sentence_tts_pauses_and_lufs(tmp_path: Path) -> None:
    import re
    import subprocess

    cfg = Config()
    cfg.voice.lead_in_ms = 200
    cfg.voice.lead_out_ms = 400
    cfg.voice.target_lufs = -16.0
    script = ScriptResult(
        topic="pause test",
        title="Pause Timing Verification",
        description="Checks per-sentence TTS durations and explicit silences.",
        hashtags=["#Shorts", "#Test", "#Audio"],
        scenes=[
            Scene(
                narration="Stop right there.",
                search_query="dark hallway",
                lines=[NarrationLine("Stop right there.", pause_after_ms=700, pace="slow", emphasis_word="Stop")],
            ),
            Scene(
                narration="Listen closely now.",
                search_query="quiet room",
                lines=[NarrationLine("Listen closely now.", pause_after_ms=250, pace="normal", emphasis_word="closely")],
            ),
            Scene(
                narration="Now move fast.",
                search_query="running shadows",
                lines=[NarrationLine("Now move fast.", pause_after_ms=300, pace="fast", emphasis_word="fast")],
            ),
        ],
        provider="test",
    )

    vr = generate_voice(script, tmp_path, cfg, offline=True)
    assert len(vr.sentence_timings) == 3
    assert len(vr.scene_timings) == 3
    # Real silence gap between sentence 0 and sentence 1 matches ~700ms!
    gap_0_1 = vr.sentence_timings[1].speech_start - vr.sentence_timings[0].speech_end
    assert 0.65 <= gap_0_1 <= 0.78
    # Total duration equals sum of lead_in + real speech + pauses + lead_out
    expected = (
        0.200
        + sum(s.duration for s in vr.sentence_timings)
        + 0.700
        + 0.250
        + 0.400
    )
    assert abs(vr.duration - expected) < 0.12
    # Scene timings derive strictly from real sentence edges
    assert vr.scene_timings[0].start == 0.0
    assert abs(vr.scene_timings[1].start - vr.sentence_timings[1].speech_start) < 0.01
    assert any(w.is_emphasis for w in vr.words)

    # Check integrated loudness near -16 LUFS
    ebur = subprocess.run(
        ["ffmpeg", "-i", str(vr.audio_path), "-af", "ebur128=framelog=quiet", "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    matches = re.findall(r"I:\s*(-?\d+\.\d+)\s*LUFS", ebur.stderr)
    assert matches, "Could not parse LUFS from ebur128 output"
    measured_lufs = float(matches[-1])
    assert abs(measured_lufs - (-16.0)) <= 1.5
