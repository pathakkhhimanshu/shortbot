"""Stage 4: ASS (active-word highlighted, safe-zone) and SRT subtitle generation."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from shortsbot.config import Config
from shortsbot.voice import WordTiming


@dataclass
class CaptionResult:
    ass_path: Path
    srt_path: Path
    highlight_color: str
    chunk_count: int


def hex_to_ass_bgr(hex_color: str) -> str:
    """Convert #RRGGBB hex color to ASS &H00BBGGRR& format."""
    cleaned = hex_color.strip().lstrip("#")
    if len(cleaned) != 6:
        raise ValueError(f"Expected 6-digit hex color, got {hex_color!r}")
    rr = cleaned[0:2]
    gg = cleaned[2:4]
    bb = cleaned[4:6]
    return f"&H00{bb.upper()}{gg.upper()}{rr.upper()}&"


def format_ass_time(seconds: float) -> str:
    """Format seconds as H:MM:SS.cc for ASS events."""
    total_cs = max(0, int(round(seconds * 100)))
    cs = total_cs % 100
    total_sec = total_cs // 100
    sec = total_sec % 60
    total_min = total_sec // 60
    minutes = total_min % 60
    hours = total_min // 60
    return f"{hours}:{minutes:02d}:{sec:02d}.{cs:02d}"


def format_srt_time(seconds: float) -> str:
    """Format seconds as HH:MM:SS,mmm for SRT subtitles."""
    total_ms = max(0, int(round(seconds * 1000)))
    ms = total_ms % 1000
    total_sec = total_ms // 1000
    sec = total_sec % 60
    total_min = total_sec // 60
    minutes = total_min % 60
    hours = total_min // 60
    return f"{hours:02d}:{minutes:02d}:{sec:02d},{ms:03d}"


def _escape_ass_text(text: str) -> str:
    return text.replace("\\", "\\\\").replace("{", "\\{").replace("}", "\\}")


def select_highlight_color(cfg: Config, rotation_index: int = 0) -> str:
    colors = cfg.captions.highlight_colors or ["#FFE600"]
    return colors[rotation_index % len(colors)]


def chunk_words(words: list[WordTiming], chunk_size: int = 3) -> list[list[WordTiming]]:
    """Group word timings into chunks of `chunk_size` words without crossing sentence boundaries."""
    size = max(1, chunk_size)
    if not words:
        return []
    chunks: list[list[WordTiming]] = []
    current_sent = words[0].sentence_index
    buf: list[WordTiming] = []
    for w in words:
        if w.sentence_index != current_sent and buf:
            chunks.append(buf)
            buf = []
        current_sent = w.sentence_index
        buf.append(w)
        if len(buf) >= size:
            chunks.append(buf)
            buf = []
    if buf:
        chunks.append(buf)
    return chunks


def build_ass_content(
    words: list[WordTiming],
    cfg: Config,
    highlight_hex: str,
) -> tuple[str, int]:
    """Build complete ASS subtitle file text with active-word highlighting in safe zone."""
    width = cfg.render.width
    height = cfg.render.height
    # Keep bottom 20% (height * 0.20) and top 10% (height * 0.10) clear.
    margin_v = int(height * cfg.captions.safe_margin_bottom_pct) + 40
    margin_v = min(margin_v, int(height * (1.0 - cfg.captions.safe_margin_top_pct)) - 150)

    primary_ass = hex_to_ass_bgr(cfg.captions.primary_color)
    highlight_ass = hex_to_ass_bgr(highlight_hex)
    emphasis_ass = hex_to_ass_bgr(cfg.captions.emphasis_color)
    outline_ass = hex_to_ass_bgr(cfg.captions.outline_color)

    header = (
        "[Script Info]\n"
        "ScriptType: v4.00+\n"
        f"PlayResX: {width}\n"
        f"PlayResY: {height}\n"
        "WrapStyle: 2\n"
        "ScaledBorderAndShadow: yes\n\n"
        "[V4+ Styles]\n"
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, "
        "BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, "
        "BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
        f"Style: Default,{cfg.captions.font_name},{cfg.captions.font_size},"
        f"{primary_ass},{highlight_ass},{outline_ass},&H64000000&,"
        f"-1,0,0,0,100,100,2,0,1,{cfg.captions.outline_width},2,2,60,60,{margin_v},1\n\n"
        "[Events]\n"
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
    )

    chunks = chunk_words(words, cfg.captions.words_per_chunk)
    events: list[str] = []

    for chunk in chunks:
        chunk_end_limit = chunk[-1].end
        for active_idx, active_word in enumerate(chunk):
            ev_start = active_word.start
            if active_idx + 1 < len(chunk):
                next_start = chunk[active_idx + 1].start
                # Stop at word's real end time so highlights don't smear across dramatic pauses
                ev_end = max(ev_start + 0.05, min(active_word.end, next_start) if active_word.end > ev_start else next_start)
            else:
                ev_end = max(ev_start + 0.05, min(active_word.end, chunk_end_limit))

            rendered_tokens: list[str] = []
            for j, w in enumerate(chunk):
                upper_word = _escape_ass_text(w.word.upper())
                if j == active_idx:
                    col = emphasis_ass if w.is_emphasis else highlight_ass
                    scale = 110 if w.is_emphasis else 106
                    rendered_tokens.append(
                        f"{{\\c{col}\\fscx{scale}\\fscy{scale}}}{upper_word}{{\\c{primary_ass}\\fscx100\\fscy100}}"
                    )
                elif w.is_emphasis:
                    rendered_tokens.append(f"{{\\c{emphasis_ass}}}{upper_word}{{\\c{primary_ass}}}")
                else:
                    rendered_tokens.append(upper_word)

            line_text = "  ".join(rendered_tokens)
            events.append(
                f"Dialogue: 0,{format_ass_time(ev_start)},{format_ass_time(ev_end)},Default,,0,0,0,,{line_text}"
            )

    return header + "\n".join(events) + "\n", len(chunks)


def build_srt_content(words: list[WordTiming], words_per_chunk: int = 3) -> str:
    """Build standard .srt subtitle text grouped into 3-word chunks."""
    chunks = chunk_words(words, words_per_chunk)
    blocks: list[str] = []
    for idx, chunk in enumerate(chunks, start=1):
        start_s = format_srt_time(chunk[0].start)
        end_s = format_srt_time(max(chunk[0].start + 0.1, chunk[-1].end))
        text = " ".join(w.word.upper() for w in chunk)
        blocks.append(f"{idx}\n{start_s} --> {end_s}\n{text}\n")
    return "\n".join(blocks)


def generate_captions(
    words: list[WordTiming],
    output_dir: Path,
    cfg: Config,
    rotation_index: int = 0,
) -> CaptionResult:
    """Write captions.ass and captions.srt into output_dir."""
    output_dir.mkdir(parents=True, exist_ok=True)
    highlight_color = select_highlight_color(cfg, rotation_index)
    ass_text, chunk_count = build_ass_content(words, cfg, highlight_color)
    srt_text = build_srt_content(words, cfg.captions.words_per_chunk)

    ass_path = output_dir / "captions.ass"
    srt_path = output_dir / "captions.srt"
    ass_path.write_text(ass_text, encoding="utf-8")
    srt_path.write_text(srt_text, encoding="utf-8")

    return CaptionResult(
        ass_path=ass_path,
        srt_path=srt_path,
        highlight_color=highlight_color,
        chunk_count=chunk_count,
    )
