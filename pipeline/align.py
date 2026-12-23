"""Align user's exact script text to their voiceover audio (no TTS, no script edits).

Reuses verified helpers from shortsbot/voice.py:
  - get_audio_duration()
  - _extract_whisper_word_timings()
  - _bare_token()

Usage:
    python3 pipeline/align.py --script projects/castledemo/script.txt \
        --audio projects/castledemo/voice.mp3 \
        --out projects/castledemo/timings.json
"""

from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
from pathlib import Path
from typing import Any

# Allow importing shortsbot from repo root when invoked as `python3 pipeline/align.py`
REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from shortsbot.voice import (
    _bare_token,
    _extract_whisper_word_timings,
    get_audio_duration,
)


def tokenize_script_verbatim(text: str) -> list[str]:
    """Split script into exact display tokens preserving original spelling and punctuation."""
    return [tok for tok in re.split(r"\s+", text.strip()) if tok]


def align_script_to_whisper(
    script_tokens: list[str],
    whisper_words: list[Any],
    total_duration: float,
) -> tuple[list[dict[str, Any]], int]:
    """Map every exact script token to Whisper word timestamps without modifying script text."""
    script_bare = [_bare_token(t) for t in script_tokens]
    whisper_bare = [_bare_token(w.word) for w in whisper_words]

    n = len(script_tokens)
    starts: list[float | None] = [None] * n
    ends: list[float | None] = [None] * n
    matched_count = 0

    sm = difflib.SequenceMatcher(a=script_bare, b=whisper_bare, autojunk=False)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for offset in range(i2 - i1):
                w = whisper_words[j1 + offset]
                starts[i1 + offset] = float(w.start)
                ends[i1 + offset] = float(w.end)
                matched_count += 1
        elif tag == "replace" and (i2 - i1) == (j2 - j1):
            # Same token count (e.g. proper noun or number spelling difference) -> 1:1 timing
            for offset in range(i2 - i1):
                w = whisper_words[j1 + offset]
                starts[i1 + offset] = float(w.start)
                ends[i1 + offset] = float(w.end)

    # Interpolate any remaining unmatched script words cleanly between known anchors
    i = 0
    while i < n:
        if starts[i] is not None:
            i += 1
            continue
        run_start = i
        while i < n and starts[i] is None:
            i += 1
        run_end = i  # exclusive

        prev_end = ends[run_start - 1] if run_start > 0 and ends[run_start - 1] is not None else 0.0
        next_start = starts[run_end] if run_end < n and starts[run_end] is not None else total_duration
        span = max(0.05 * (run_end - run_start), next_start - prev_end)
        step = span / (run_end - run_start)
        for k in range(run_start, run_end):
            s = prev_end + (k - run_start) * step
            e = s + step
            starts[k] = round(min(total_duration - 0.02, max(0.0, s)), 3)
            ends[k] = round(min(total_duration, max(starts[k] + 0.02, e)), 3)

    aligned: list[dict[str, Any]] = []
    for idx, tok in enumerate(script_tokens):
        s = float(starts[idx] or 0.0)
        e = float(ends[idx] or (s + 0.08))
        if e <= s:
            e = min(total_duration, s + 0.08)
        aligned.append(
            {
                "index": idx,
                "word": tok,
                "start": round(s, 3),
                "end": round(e, 3),
            }
        )
    return aligned, matched_count


def build_caption_chunks(
    words: list[dict[str, Any]],
    max_words: int = 2,
    pause_break_s: float = 0.35,
) -> list[dict[str, Any]]:
    """Group aligned words into 1-2 word sentence-aware caption chunks per style/STYLE.md."""
    chunks: list[dict[str, Any]] = []
    buf: list[dict[str, Any]] = []

    def flush() -> None:
        if not buf:
            return
        chunks.append(
            {
                "start": round(buf[0]["start"], 3),
                "end": round(buf[-1]["end"], 3),
                "text": " ".join(w["word"] for w in buf),
                "word_indices": [w["index"] for w in buf],
            }
        )
        buf.clear()

    for i, w in enumerate(words):
        if buf:
            prev = buf[-1]
            gap = w["start"] - prev["end"]
            if gap > pause_break_s:
                flush()
        buf.append(w)
        ends_sentence = w["word"].rstrip("\"'”’)").endswith((".", "!", "?"))
        if len(buf) >= max_words or ends_sentence:
            flush()
    flush()
    return chunks


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--script", required=True, type=Path, help="User's exact script (.txt)")
    parser.add_argument("--audio", required=True, type=Path, help="User's ElevenLabs voiceover (.mp3/.wav/.m4a)")
    parser.add_argument("--out", required=True, type=Path, help="Output timings.json path")
    parser.add_argument("--model", default="tiny", help="faster-whisper model size (tiny/base/small)")
    parser.add_argument("--max-words", type=int, default=2, help="Max words per caption chunk (1 or 2)")
    args = parser.parse_args()

    script_text = args.script.read_text(encoding="utf-8-sig").strip()
    script_tokens = tokenize_script_verbatim(script_text)
    if not script_tokens:
        raise ValueError(f"Script file is empty: {args.script}")
    if not args.audio.exists():
        raise FileNotFoundError(f"Audio file not found: {args.audio}")

    duration = get_audio_duration(args.audio)
    whisper_words = _extract_whisper_word_timings(args.audio, model_size=args.model)
    aligned_words, matched_count = align_script_to_whisper(script_tokens, whisper_words, duration)
    captions = build_caption_chunks(aligned_words, max_words=max(1, min(2, args.max_words)))

    payload = {
        "script_path": str(args.script),
        "audio_path": str(args.audio),
        "duration": round(duration, 3),
        "whisper_model": args.model,
        "script_word_count": len(script_tokens),
        "whisper_word_count": len(whisper_words),
        "exact_matches": matched_count,
        "words": aligned_words,
        "captions": captions,
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(
        f"Aligned {len(aligned_words)} script words ({matched_count} exact matches) "
        f"across {duration:.3f}s -> {len(captions)} caption chunks saved to {args.out}"
    )


if __name__ == "__main__":
    main()
