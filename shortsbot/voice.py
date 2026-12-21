"""Stage 2: Per-sentence voice synthesis (edge-tts -> local TTS fallback),
pace control, explicit pause/breath stitching, -16 LUFS normalization,
and exact per-sentence + per-word timing."""

from __future__ import annotations

import asyncio
import json
import logging
import platform
import re
import shutil
import subprocess
import tempfile
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

import edge_tts

from shortsbot.config import Config, retry_with_backoff
from shortsbot.script import NarrationLine, Scene, ScriptResult

logger = logging.getLogger("shortsbot.voice")

TICKS_PER_SECOND = 10_000_000.0
STITCH_SAMPLE_RATE = 44100


@dataclass
class WordTiming:
    word: str
    start: float
    end: float
    sentence_index: int = 0
    is_emphasis: bool = False


@dataclass
class SentenceTiming:
    sentence_index: int
    scene_index: int
    text: str
    pace: str
    emphasis_word: str
    speech_start: float
    speech_end: float
    pause_after_ms: int
    slot_end: float
    duration: float
    words: list[WordTiming] = field(default_factory=list)


@dataclass
class SceneTiming:
    scene_index: int
    start: float
    end: float
    duration: float
    words: list[WordTiming]


@dataclass
class VoiceResult:
    audio_path: Path
    duration: float
    voice_name: str
    timing_source: str
    words: list[WordTiming]
    scene_timings: list[SceneTiming]
    sentence_timings: list[SentenceTiming] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "audio_path": str(self.audio_path),
            "duration": round(self.duration, 3),
            "voice_name": self.voice_name,
            "timing_source": self.timing_source,
            "words": [asdict(w) for w in self.words],
            "sentence_timings": [
                {
                    "sentence_index": st.sentence_index,
                    "scene_index": st.scene_index,
                    "text": st.text,
                    "pace": st.pace,
                    "emphasis_word": st.emphasis_word,
                    "speech_start": round(st.speech_start, 3),
                    "speech_end": round(st.speech_end, 3),
                    "pause_after_ms": int(st.pause_after_ms),
                    "slot_end": round(st.slot_end, 3),
                    "duration": round(st.duration, 3),
                    "word_count": len(st.words),
                }
                for st in self.sentence_timings
            ],
            "scene_timings": [
                {
                    "scene_index": st.scene_index,
                    "start": round(st.start, 3),
                    "end": round(st.end, 3),
                    "duration": round(st.duration, 3),
                    "word_count": len(st.words),
                }
                for st in self.scene_timings
            ],
        }


def tokenize_words(text: str) -> list[str]:
    """Extract spoken word tokens preserving contractions/apostrophes."""
    return re.findall(r"[A-Za-z0-9]+(?:'[A-Za-z0-9]+)?", text)


def _bare_token(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.lower())


def get_audio_duration(audio_path: Path) -> float:
    """Measure exact media duration in seconds using ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(audio_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return max(0.05, float(res.stdout.strip()))


def rate_for_pace(pace: str, cfg: Config) -> str:
    """Convert semantic pace ('slow'|'normal'|'fast') into an edge-tts rate string."""
    p = (pace or "normal").strip().lower()
    rates = cfg.voice.pace_rates or {"slow": "-12%", "normal": "+0%", "fast": "+12%"}
    return str(rates.get(p, rates.get("normal", cfg.voice.rate)))


def sapi_rate_for_pace(pace: str) -> int:
    """Map semantic pace to Windows SAPI Rate (-10..10)."""
    return {"slow": -1, "normal": 1, "fast": 3}.get((pace or "normal").strip().lower(), 1)


def _espeak_wpm_for_pace(pace: str) -> int:
    return {"slow": 145, "normal": 170, "fast": 195}.get((pace or "normal").strip().lower(), 170)


def _say_wpm_for_pace(pace: str) -> int:
    return {"slow": 165, "normal": 190, "fast": 215}.get((pace or "normal").strip().lower(), 190)


def _make_silence_wav(out_wav: Path, duration_ms: int, sample_rate: int = STITCH_SAMPLE_RATE) -> Path:
    """Generate an exact PCM silence clip using FFmpeg anullsrc."""
    dur_s = max(0.02, duration_ms / 1000.0)
    cmd = [
        "ffmpeg",
        "-y",
        "-f",
        "lavfi",
        "-i",
        f"anullsrc=r={sample_rate}:cl=mono",
        "-t",
        f"{dur_s:.4f}",
        "-c:a",
        "pcm_s16le",
        str(out_wav),
    ]
    subprocess.run(cmd, capture_output=True, check=True)
    return out_wav


def _convert_to_pcm_wav(src: Path, dst: Path, trim_silence: bool = True) -> Path:
    """Standardize any audio file to 44.1kHz mono PCM WAV, optionally trimming dead edges."""
    filters: list[str] = []
    if trim_silence:
        filters.append(
            "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-45dB:"
            "stop_periods=-1:stop_silence=0.05:stop_threshold=-45dB"
        )
    cmd = ["ffmpeg", "-y", "-i", str(src)]
    if filters:
        cmd.extend(["-af", ",".join(filters)])
    cmd.extend(["-ar", str(STITCH_SAMPLE_RATE), "-ac", "1", "-c:a", "pcm_s16le", str(dst)])
    res = subprocess.run(cmd, capture_output=True, text=True)
    # Fallback without silenceremove if a very quiet clip got trimmed completely
    if res.returncode != 0 or not dst.exists() or dst.stat().st_size <= 256:
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(src), "-ar", str(STITCH_SAMPLE_RATE), "-ac", "1", "-c:a", "pcm_s16le", str(dst)],
            capture_output=True,
            check=True,
        )
    return dst


async def _synthesize_edge_tts_async(
    text: str,
    voice: str,
    rate: str,
    pitch: str,
    out_mp3: Path,
) -> list[WordTiming]:
    communicate = edge_tts.Communicate(
        text=text,
        voice=voice,
        rate=rate,
        pitch=pitch,
        boundary="WordBoundary",
    )
    words: list[WordTiming] = []
    with out_mp3.open("wb") as audio_file:
        async for chunk in communicate.stream():
            ctype = chunk.get("type")
            if ctype == "audio":
                data = chunk.get("data")
                if data:
                    audio_file.write(data)
            elif ctype == "WordBoundary":
                offset_ticks = float(chunk.get("offset", 0.0))
                dur_ticks = float(chunk.get("duration", 0.0))
                word_text = str(chunk.get("text", "")).strip()
                if word_text:
                    start = offset_ticks / TICKS_PER_SECOND
                    end = max(start + 0.05, (offset_ticks + dur_ticks) / TICKS_PER_SECOND)
                    words.append(WordTiming(word=word_text, start=start, end=end))
    if not out_mp3.exists() or out_mp3.stat().st_size == 0:
        raise RuntimeError("edge-tts produced empty audio file.")
    return words


def _extract_whisper_word_timings(audio_path: Path, model_size: str = "tiny") -> list[WordTiming]:
    """Run local faster-whisper to recover word-level timestamps from an audio file."""
    from faster_whisper import WhisperModel

    logger.info("Running faster-whisper (%s) for word timestamps...", model_size)
    model = WhisperModel(model_size, device="cpu", compute_type="int8")
    segments, _ = model.transcribe(str(audio_path), word_timestamps=True)
    words: list[WordTiming] = []
    for seg in segments:
        for w in getattr(seg, "words", None) or []:
            token = str(w.word).strip()
            if token:
                start = float(w.start)
                end = max(start + 0.05, float(w.end))
                words.append(WordTiming(word=token, start=start, end=end))
    return words


def _synthesize_local_sentence_wav(text: str, out_wav: Path, pace: str = "normal") -> str:
    """Synthesize a single sentence locally using OS TTS at the requested semantic pace."""
    system = platform.system()
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        raw_wav = tmp / "tts.wav"

        if system == "Windows":
            txt_path = tmp / "line.txt"
            txt_path.write_text(text, encoding="utf-8")
            sapi_rate = sapi_rate_for_pace(pace)
            ps_script = (
                "Add-Type -AssemblyName System.Speech; "
                "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
                f"$s.Rate = {sapi_rate}; "
                f"$s.SetOutputToWaveFile('{str(raw_wav).replace(chr(39), chr(39)*2)}'); "
                f"$t = Get-Content -Raw -Encoding UTF8 '{str(txt_path).replace(chr(39), chr(39)*2)}'; "
                "$s.Speak($t); "
                "$s.Dispose()"
            )
            res = subprocess.run(
                ["powershell", "-NoProfile", "-Command", ps_script],
                capture_output=True,
                text=True,
            )
            if res.returncode == 0 and raw_wav.exists() and raw_wav.stat().st_size > 1000:
                _convert_to_pcm_wav(raw_wav, out_wav, trim_silence=True)
                return "windows-sapi"

        if system == "Darwin" and shutil.which("say"):
            aiff_path = tmp / "tts.aiff"
            wpm = _say_wpm_for_pace(pace)
            res = subprocess.run(["say", "-r", str(wpm), "-o", str(aiff_path), text], capture_output=True)
            if res.returncode == 0 and aiff_path.exists():
                _convert_to_pcm_wav(aiff_path, out_wav, trim_silence=True)
                return "macos-say"

        espeak_bin = shutil.which("espeak-ng") or shutil.which("espeak")
        if espeak_bin:
            wpm = _espeak_wpm_for_pace(pace)
            res = subprocess.run([espeak_bin, "-s", str(wpm), "-w", str(raw_wav), text], capture_output=True)
            if res.returncode == 0 and raw_wav.exists():
                _convert_to_pcm_wav(raw_wav, out_wav, trim_silence=True)
                return f"local-{Path(espeak_bin).name}"

    # Ultimate deterministic offline fallback (works in headless CI with zero OS voices)
    tokens = tokenize_words(text)
    pace_scale = {"slow": 1.18, "normal": 1.0, "fast": 0.86}.get(pace, 1.0)
    est_duration = max(0.8, (len(tokens) / 2.65) * pace_scale)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"sine=frequency=220:sample_rate={STITCH_SAMPLE_RATE}:duration={est_duration:.3f}",
            "-af",
            "volume=0.04",
            "-ar",
            str(STITCH_SAMPLE_RATE),
            "-ac",
            "1",
            "-c:a",
            "pcm_s16le",
            str(out_wav),
        ],
        capture_output=True,
        check=True,
    )
    return "offline-tone-fallback"


def _synthesize_local_tts(text: str, out_mp3: Path) -> tuple[str, list[WordTiming]]:
    """Backward-compatible wrapper synthesizing a single string to MP3."""
    with tempfile.TemporaryDirectory() as tmpdir:
        wav_path = Path(tmpdir) / "local.wav"
        voice_label = _synthesize_local_sentence_wav(text, wav_path, pace="normal")
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(wav_path), "-codec:a", "libmp3lame", "-q:a", "4", str(out_mp3)],
            capture_output=True,
            check=True,
        )
    return voice_label, []


def estimate_proportional_words(
    text: str,
    total_duration: float,
    start_offset: float = 0.0,
    sentence_index: int = 0,
    emphasis_word: str = "",
) -> list[WordTiming]:
    """Create evenly paced WordTiming entries across a sentence duration weighted by word length."""
    tokens = tokenize_words(text)
    if not tokens:
        return []
    usable = max(0.15, total_duration - 0.04)
    weights = [max(2, len(t)) for t in tokens]
    total_w = float(sum(weights))
    cursor = start_offset + 0.02
    target_emph = _bare_token(emphasis_word)
    result: list[WordTiming] = []
    for tok, w in zip(tokens, weights):
        dur = usable * (w / total_w)
        is_emph = bool(target_emph and _bare_token(tok) == target_emph)
        result.append(
            WordTiming(
                word=tok,
                start=round(cursor, 3),
                end=round(cursor + dur, 3),
                sentence_index=sentence_index,
                is_emphasis=is_emph,
            )
        )
        cursor += dur
    return result


def map_words_to_scenes(
    scenes: list[Scene],
    words: list[WordTiming],
    total_duration: float,
) -> list[SceneTiming]:
    """Legacy helper: map word timings back to scenes proportionally when per-sentence WAVs aren't available."""
    if not scenes:
        return []

    scene_word_counts = [max(1, len(tokenize_words(s.narration))) for s in scenes]
    total_script_words = sum(scene_word_counts)

    if not words:
        timings: list[SceneTiming] = []
        cursor = 0.0
        for idx, count in enumerate(scene_word_counts):
            dur = (
                max(0.5, total_duration - cursor)
                if idx == len(scenes) - 1
                else total_duration * (count / total_script_words)
            )
            end = total_duration if idx == len(scenes) - 1 else min(total_duration, cursor + dur)
            timings.append(SceneTiming(idx, cursor, end, end - cursor, []))
            cursor = end
        return timings

    allocated: list[list[WordTiming]] = []
    cursor_idx = 0
    total_spoken = len(words)
    for idx, count in enumerate(scene_word_counts):
        if idx == len(scenes) - 1:
            chunk = words[cursor_idx:]
        else:
            remaining_scenes = len(scenes) - idx - 1
            ideal = round(total_spoken * (count / total_script_words))
            take = max(1, min(ideal, total_spoken - cursor_idx - remaining_scenes))
            chunk = words[cursor_idx : cursor_idx + take]
            cursor_idx += take
        allocated.append(chunk)

    scene_timings: list[SceneTiming] = []
    prev_end = 0.0
    for idx, chunk in enumerate(allocated):
        start = prev_end
        if idx == len(allocated) - 1:
            end = max(start + 0.2, total_duration)
        else:
            next_chunk = allocated[idx + 1]
            if chunk and next_chunk:
                end = (chunk[-1].end + next_chunk[0].start) / 2.0
            elif chunk:
                end = chunk[-1].end
            else:
                end = start + (total_duration - start) / (len(allocated) - idx)
            end = max(start + 0.5, min(total_duration - 0.5 * (len(allocated) - idx - 1), end))
        scene_timings.append(
            SceneTiming(
                scene_index=idx,
                start=start,
                end=end,
                duration=max(0.2, end - start),
                words=chunk,
            )
        )
        prev_end = end

    return scene_timings


def select_voice(cfg: Config, rotation_index: int = 0) -> str:
    """Pick a voice from config.voice.voices using rotation_index."""
    voices = cfg.voice.voices or ["en-US-AndrewNeural"]
    return voices[rotation_index % len(voices)]


def _stitch_and_normalize_wavs(
    segments: list[Path],
    output_mp3: Path,
    target_lufs: float = -16.0,
) -> Path:
    """Concatenate standardized PCM WAV segments and normalize loudness to target_lufs (2-pass)."""
    concat_file = output_mp3.parent / "_voice_concat.txt"
    raw_wav = output_mp3.parent / "_voice_raw.wav"
    lines = [f"file '{seg.resolve().as_posix()}'" for seg in segments]
    concat_file.write_text("\n".join(lines) + "\n", encoding="utf-8")

    try:
        # 1. Stitch raw PCM segments losslessly with light broadcast compression
        #    so spiky TTS transients don't hold loudnorm back below target_lufs
        stitch_res = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(concat_file),
                "-af",
                "highpass=f=75,acompressor=threshold=-20dB:ratio=2.8:attack=8:release=120:makeup=2",
                "-ar",
                str(STITCH_SAMPLE_RATE),
                "-ac",
                "1",
                "-c:a",
                "pcm_s16le",
                str(raw_wav),
            ],
            capture_output=True,
            text=True,
        )
        if stitch_res.returncode != 0:
            raise RuntimeError(f"Voice stitch failed:\n{stitch_res.stderr}")

        # 2. Pass 1: measure true integrated loudness, peak, LRA, threshold
        af_pass = f"loudnorm=I={target_lufs:.1f}:TP=-1.5:LRA=11"
        meas_res = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(raw_wav),
                "-af",
                f"{af_pass}:print_format=json",
                "-f",
                "null",
                "-",
            ],
            capture_output=True,
            text=True,
        )
        json_match = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", meas_res.stderr, flags=re.DOTALL)
        if json_match:
            stats = json.loads(json_match.group(0))
            af_final = (
                f"loudnorm=I={target_lufs:.1f}:TP=-1.5:LRA=11:"
                f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
                f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
                f"offset={stats['target_offset']}:linear=true"
            )
        else:
            af_final = af_pass

        # 3. Pass 2: apply exact loudness normalization and encode MP3
        norm_res = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(raw_wav),
                "-af",
                af_final,
                "-ar",
                str(STITCH_SAMPLE_RATE),
                "-ac",
                "1",
                "-codec:a",
                "libmp3lame",
                "-q:a",
                "2",
                str(output_mp3),
            ],
            capture_output=True,
            text=True,
        )
        if norm_res.returncode != 0:
            raise RuntimeError(f"Voice loudnorm failed:\n{norm_res.stderr}")
    finally:
        concat_file.unlink(missing_ok=True)
        raw_wav.unlink(missing_ok=True)
    return output_mp3


def generate_voice(
    script: ScriptResult,
    output_dir: Path,
    cfg: Config,
    offline: bool = False,
    rotation_index: int = 0,
) -> VoiceResult:
    """Synthesize every sentence separately with pace control, exact pause silences,
    lead-in/out breaths, FFmpeg stitching, and -16 LUFS loudness normalization."""
    output_dir.mkdir(parents=True, exist_ok=True)
    audio_path = output_dir / "voice.mp3"
    chosen_voice = select_voice(cfg, rotation_index)

    # Flatten scenes -> (scene_idx, NarrationLine)
    work_items: list[tuple[int, NarrationLine]] = []
    for scene_idx, scene in enumerate(script.scenes):
        for ln in scene.effective_lines:
            if ln.text.strip():
                work_items.append((scene_idx, ln))

    if not work_items:
        raise ValueError("Script contains no spoken narration lines.")

    lead_in_ms = max(0, int(cfg.voice.lead_in_ms))
    lead_out_ms = max(0, int(cfg.voice.lead_out_ms))
    target_lufs = float(cfg.voice.target_lufs)

    segments: list[Path] = []
    sentence_timings: list[SentenceTiming] = []
    all_words: list[WordTiming] = []
    used_voice_labels: set[str] = set()
    used_sources: set[str] = set()

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        cursor_s = 0.0

        # Short lead-in breath/silence before line 1
        if lead_in_ms > 0:
            lead_wav = _make_silence_wav(tmp / "lead_in.wav", lead_in_ms)
            segments.append(lead_wav)
            cursor_s += get_audio_duration(lead_wav)

        for sent_idx, (scene_idx, line) in enumerate(work_items):
            sent_wav = tmp / f"sent_{sent_idx:03d}.wav"
            sent_words: list[WordTiming] = []
            sent_voice = chosen_voice
            sent_source = "proportional"

            if not offline:
                edge_mp3 = tmp / f"edge_{sent_idx:03d}.mp3"
                pace_rate = rate_for_pace(line.pace, cfg)
                try:
                    raw_words = retry_with_backoff(
                        lambda t=line.text, r=pace_rate, o=edge_mp3: asyncio.run(
                            _synthesize_edge_tts_async(
                                text=t,
                                voice=chosen_voice,
                                rate=r,
                                pitch=cfg.voice.pitch,
                                out_mp3=o,
                            )
                        ),
                        retries=2,
                        base_delay=1.2,
                        logger=logger,
                        label=f"edge-tts line {sent_idx + 1}/{len(work_items)} ({line.pace})",
                    )
                    _convert_to_pcm_wav(edge_mp3, sent_wav, trim_silence=False)
                    sent_words = raw_words
                    sent_source = "edge-tts-word-boundary" if raw_words else "edge-tts-measured"
                except Exception as exc:
                    logger.warning(
                        "edge-tts failed on line %d (%s); falling back to local TTS.",
                        sent_idx,
                        exc,
                    )
                    sent_words = []

            if offline or not sent_wav.exists() or sent_wav.stat().st_size == 0:
                if not cfg.voice.fallback_local_tts and not offline:
                    raise RuntimeError("edge-tts failed and fallback_local_tts is disabled.")
                sent_voice = _synthesize_local_sentence_wav(line.text, sent_wav, pace=line.pace)
                sent_source = "local-measured"

            # Measure REAL duration of this exact sentence clip!
            sent_dur = get_audio_duration(sent_wav)
            speech_start = cursor_s
            speech_end = cursor_s + sent_dur
            segments.append(sent_wav)

            # Determine silence inserted after this sentence
            is_last = sent_idx == len(work_items) - 1
            pause_ms = lead_out_ms if is_last else max(0, int(line.pause_after_ms))
            pause_dur = 0.0
            if pause_ms > 0:
                sil_wav = _make_silence_wav(tmp / f"pause_{sent_idx:03d}.wav", pause_ms)
                segments.append(sil_wav)
                pause_dur = get_audio_duration(sil_wav)

            slot_end = speech_end + pause_dur

            # Offset word timings directly to the REAL measured speech window!
            target_emph = _bare_token(line.emphasis_word)
            if sent_words:
                shifted_words: list[WordTiming] = []
                for w in sent_words:
                    ws = min(speech_end - 0.02, speech_start + w.start)
                    we = min(speech_end, max(ws + 0.04, speech_start + w.end))
                    is_emph = bool(target_emph and _bare_token(w.word) == target_emph)
                    shifted_words.append(
                        WordTiming(
                            word=w.word,
                            start=round(ws, 3),
                            end=round(we, 3),
                            sentence_index=sent_idx,
                            is_emphasis=is_emph,
                        )
                    )
                sent_words = shifted_words
            else:
                sent_words = estimate_proportional_words(
                    line.text,
                    sent_dur,
                    start_offset=speech_start,
                    sentence_index=sent_idx,
                    emphasis_word=line.emphasis_word,
                )

            sentence_timings.append(
                SentenceTiming(
                    sentence_index=sent_idx,
                    scene_index=scene_idx,
                    text=line.text,
                    pace=line.pace,
                    emphasis_word=line.emphasis_word,
                    speech_start=speech_start,
                    speech_end=speech_end,
                    pause_after_ms=pause_ms,
                    slot_end=slot_end,
                    duration=sent_dur,
                    words=sent_words,
                )
            )
            all_words.extend(sent_words)
            used_voice_labels.add(sent_voice)
            used_sources.add(sent_source)
            cursor_s = slot_end

        # Stitch all sentences + exact silences and normalize voiceover to -16 LUFS
        _stitch_and_normalize_wavs(segments, audio_path, target_lufs=target_lufs)

    total_duration = get_audio_duration(audio_path)

    # Derive EXACT scene boundaries directly from real per-sentence timings (zero guessing!)
    scene_timings: list[SceneTiming] = []
    for scene_idx in range(len(script.scenes)):
        sc_sents = [st for st in sentence_timings if st.scene_index == scene_idx]
        if not sc_sents:
            continue
        st_start = 0.0 if scene_idx == 0 else sc_sents[0].speech_start
        st_end = total_duration if scene_idx == len(script.scenes) - 1 else sc_sents[-1].slot_end
        st_words = [w for s in sc_sents for w in s.words]
        scene_timings.append(
            SceneTiming(
                scene_index=scene_idx,
                start=round(st_start, 3),
                end=round(max(st_start + 0.1, st_end), 3),
                duration=round(max(0.1, st_end - st_start), 3),
                words=st_words,
            )
        )

    actual_voice = ", ".join(sorted(used_voice_labels))
    timing_source = "per-sentence+" + "+".join(sorted(used_sources))

    voice_result = VoiceResult(
        audio_path=audio_path,
        duration=total_duration,
        voice_name=actual_voice,
        timing_source=timing_source,
        words=all_words,
        scene_timings=scene_timings,
        sentence_timings=sentence_timings,
    )
    (output_dir / "timings.json").write_text(
        json.dumps(voice_result.to_dict(), indent=2), encoding="utf-8"
    )
    return voice_result
