"""Audition every candidate free TTS voice on the exact same 3 storytelling sentences.

Usage:
    python compare_voices.py              # Try configured edge-tts voices + local OS voices
    python compare_voices.py --offline    # Local OS voices only (no internet required)
    python compare_voices.py --out dir    # Custom output folder (default: output/voice_compare)

Outputs one normalized (-16 LUFS) MP3 per voice plus a summary table so you can
listen side by side and choose your favorite narrator.
"""

from __future__ import annotations

import argparse
import asyncio
import platform
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from tabulate import tabulate

from shortsbot.config import load_config
from shortsbot.script import NarrationLine
from shortsbot.voice import (
    _convert_to_pcm_wav,
    _espeak_wpm_for_pace,
    _make_silence_wav,
    _say_wpm_for_pace,
    _stitch_and_normalize_wavs,
    _synthesize_edge_tts_async,
    get_audio_duration,
    rate_for_pace,
    sapi_rate_for_pace,
)

SAMPLE_LINES = [
    NarrationLine(
        text="You pass this every day without thinking twice.",
        pause_after_ms=650,
        pace="slow",
        emphasis_word="twice",
    ),
    NarrationLine(
        text="So why hasn't anyone noticed the crack right in the middle?",
        pause_after_ms=420,
        pace="normal",
        emphasis_word="crack",
    ),
    NarrationLine(
        text="Once you see it, you won't unsee it again.",
        pause_after_ms=450,
        pace="fast",
        emphasis_word="unsee",
    ),
]


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")


def _measure_lufs(audio_path: Path) -> str:
    res = subprocess.run(
        ["ffmpeg", "-i", str(audio_path), "-af", "ebur128=framelog=quiet", "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    hits = re.findall(r"I:\s*(-?\d+\.\d+)\s*LUFS", res.stderr)
    return f"{float(hits[-1]):.1f}" if hits else "n/a"


def list_windows_winrt_voices() -> list[tuple[str, str]]:
    """List installed Windows OneCore/WinRT voices as (display_name, language)."""
    ps = (
        "[Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, "
        "ContentType=WindowsRuntime] | Out-Null; "
        "[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | "
        "Where-Object { $_.Language -like 'en-*' } | "
        "ForEach-Object { $_.DisplayName + '|' + $_.Language }"
    )
    res = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True)
    if res.returncode != 0:
        return []
    out: list[tuple[str, str]] = []
    for ln in res.stdout.splitlines():
        if "|" in ln:
            name, lang = ln.split("|", 1)
            out.append((name.strip(), lang.strip()))
    return out


def list_windows_sapi_voices() -> list[str]:
    ps = (
        "Add-Type -AssemblyName System.Speech; "
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
        "$s.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }"
    )
    res = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True)
    if res.returncode != 0:
        return []
    return [ln.strip() for ln in res.stdout.splitlines() if ln.strip()]


def _synth_winrt_line(voice_name: str, voice_lang: str, text: str, out_wav: Path, pace: str) -> None:
    rate_map = {"slow": "0.90", "normal": "1.02", "fast": "1.14"}
    rate_val = rate_map.get(pace, "1.02")
    escaped_text = (
        text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    )
    # Match xml:lang to the voice's own locale so WinRT never silently falls back to en-US David!
    ssml = (
        f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="{voice_lang}">'
        f'<voice name="{voice_name}"><prosody rate="{rate_val}">{escaped_text}</prosody></voice></speak>'
    )
    tmp_ssml = out_wav.with_suffix(".ssml")
    tmp_raw = out_wav.with_suffix(".raw.wav")
    tmp_ssml.write_text(ssml, encoding="utf-8")
    ps = f"""
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType=WindowsRuntime] | Out-Null
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {{
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
}})[0]
Function Await($WinRtTask, $ResultType) {{
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    $netTask.Result
}}
$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$v = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object {{ $_.DisplayName -eq '{voice_name.replace("'", "''")}' }} | Select-Object -First 1
if ($v) {{ $synth.Voice = $v }}
$ssmlText = Get-Content -Raw -Encoding UTF8 '{str(tmp_ssml).replace("'", "''")}'
$stream = Await ($synth.SynthesizeSsmlToStreamAsync($ssmlText)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
$reader = New-Object Windows.Storage.Streams.DataReader($stream)
$null = Await ($reader.LoadAsync([uint32]$stream.Size)) ([uint32])
$bytes = New-Object byte[] $stream.Size
$reader.ReadBytes($bytes)
[System.IO.File]::WriteAllBytes('{str(tmp_raw).replace("'", "''")}', $bytes)
$reader.Dispose(); $stream.Dispose(); $synth.Dispose()
"""
    res = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True)
    tmp_ssml.unlink(missing_ok=True)
    if res.returncode != 0 or not tmp_raw.exists() or tmp_raw.stat().st_size < 1000:
        raise RuntimeError(f"WinRT TTS failed for {voice_name}: {res.stderr.strip()}")
    _convert_to_pcm_wav(tmp_raw, out_wav, trim_silence=True)
    tmp_raw.unlink(missing_ok=True)


def _synth_sapi_line(voice_name: str, text: str, out_wav: Path, pace: str) -> None:
    tmp_txt = out_wav.with_suffix(".txt")
    tmp_raw = out_wav.with_suffix(".raw.wav")
    tmp_txt.write_text(text, encoding="utf-8")
    rate = sapi_rate_for_pace(pace)
    ps = (
        "Add-Type -AssemblyName System.Speech; "
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
        f"$s.SelectVoice('{voice_name.replace(chr(39), chr(39)*2)}'); "
        f"$s.Rate = {rate}; "
        f"$s.SetOutputToWaveFile('{str(tmp_raw).replace(chr(39), chr(39)*2)}'); "
        f"$t = Get-Content -Raw -Encoding UTF8 '{str(tmp_txt).replace(chr(39), chr(39)*2)}'; "
        "$s.Speak($t); $s.Dispose()"
    )
    res = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True)
    tmp_txt.unlink(missing_ok=True)
    if res.returncode != 0 or not tmp_raw.exists() or tmp_raw.stat().st_size < 1000:
        raise RuntimeError(f"SAPI TTS failed for {voice_name}: {res.stderr.strip()}")
    _convert_to_pcm_wav(tmp_raw, out_wav, trim_silence=True)
    tmp_raw.unlink(missing_ok=True)


def render_audition(
    engine: str,
    voice_name: str,
    out_mp3: Path,
    cfg,
    voice_lang: str = "en-US",
) -> tuple[float, str]:
    """Render SAMPLE_LINES with exact pauses, stitch, and normalize to -16 LUFS."""
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        segments: list[Path] = [_make_silence_wav(tmp / "lead_in.wav", cfg.voice.lead_in_ms)]
        for i, line in enumerate(SAMPLE_LINES):
            wav_i = tmp / f"line_{i}.wav"
            if engine == "edge-tts":
                mp3_i = tmp / f"line_{i}.mp3"
                asyncio.run(
                    _synthesize_edge_tts_async(
                        text=line.text,
                        voice=voice_name,
                        rate=rate_for_pace(line.pace, cfg),
                        pitch=cfg.voice.pitch,
                        out_mp3=mp3_i,
                    )
                )
                _convert_to_pcm_wav(mp3_i, wav_i, trim_silence=False)
            elif engine == "winrt":
                _synth_winrt_line(voice_name, voice_lang, line.text, wav_i, line.pace)
            elif engine == "sapi":
                _synth_sapi_line(voice_name, line.text, wav_i, line.pace)
            elif engine == "say":
                aiff_i = tmp / f"line_{i}.aiff"
                subprocess.run(
                    ["say", "-v", voice_name, "-r", str(_say_wpm_for_pace(line.pace)), "-o", str(aiff_i), line.text],
                    check=True,
                    capture_output=True,
                )
                _convert_to_pcm_wav(aiff_i, wav_i, trim_silence=True)
            elif engine == "espeak":
                espeak_bin = shutil.which("espeak-ng") or shutil.which("espeak")
                raw_i = tmp / f"line_{i}.raw.wav"
                subprocess.run(
                    [espeak_bin, "-v", voice_name, "-s", str(_espeak_wpm_for_pace(line.pace)), "-w", str(raw_i), line.text],
                    check=True,
                    capture_output=True,
                )
                _convert_to_pcm_wav(raw_i, wav_i, trim_silence=True)
            else:
                raise ValueError(f"Unsupported engine: {engine}")

            segments.append(wav_i)
            pause_ms = cfg.voice.lead_out_ms if i == len(SAMPLE_LINES) - 1 else line.pause_after_ms
            if pause_ms > 0:
                segments.append(_make_silence_wav(tmp / f"pause_{i}.wav", pause_ms))

        _stitch_and_normalize_wavs(segments, out_mp3, target_lufs=float(cfg.voice.target_lufs))

    return get_audio_duration(out_mp3), _measure_lufs(out_mp3)


def main() -> int:
    parser = argparse.ArgumentParser(description="Render 3 storytelling sentences with each candidate free voice.")
    parser.add_argument("--config", default="config.yaml", help="Path to config.yaml.")
    parser.add_argument("--out", default="output/voice_compare", help="Output directory for MP3 samples.")
    parser.add_argument("--offline", action="store_true", help="Skip edge-tts and audition local OS voices only.")
    args = parser.parse_args()

    cfg = load_config(args.config)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    candidates: list[tuple[str, str, str]] = []
    if not args.offline:
        for v in cfg.voice.voices:
            candidates.append(("edge-tts", v, "en-US"))

    system = platform.system()
    if system == "Windows":
        for v, lang in list_windows_winrt_voices():
            candidates.append(("winrt", v, lang))
        if not any(e == "winrt" for e, _, _ in candidates):
            for v in list_windows_sapi_voices():
                candidates.append(("sapi", v, "en-US"))
    elif system == "Darwin" and shutil.which("say"):
        candidates.extend([("say", "Samantha", "en-US"), ("say", "Daniel", "en-GB"), ("say", "Oliver", "en-GB")])
    elif shutil.which("espeak-ng") or shutil.which("espeak"):
        candidates.extend([("espeak", "en-us", "en-US"), ("espeak", "en-gb", "en-GB")])

    rows: list[list[str]] = []
    for engine, voice, lang in candidates:
        out_mp3 = out_dir / f"{engine}_{_slug(voice)}.mp3"
        try:
            dur, lufs = render_audition(engine, voice, out_mp3, cfg, voice_lang=lang)
            rows.append([engine, f"{voice} ({lang})", f"{dur:.2f}s", f"{lufs} LUFS", "OK", str(out_mp3)])
        except Exception as exc:
            rows.append([engine, f"{voice} ({lang})", "-", "-", f"SKIP ({str(exc)[:42]})", "-"])

    print("\n=== Audition Script (3 sentences, slow -> normal -> fast) ===")
    for i, ln in enumerate(SAMPLE_LINES, start=1):
        print(f"  {i}. [{ln.pace}, pause={ln.pause_after_ms}ms] {ln.text}")
    print()
    print(tabulate(rows, headers=["Engine", "Voice", "Duration", "Loudness", "Status", "File"], tablefmt="github"))
    print(f"\nSaved samples to: {out_dir.resolve()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
