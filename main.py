"""ShortsBot CLI orchestrator: turns topics into finished vertical short videos."""

from __future__ import annotations

import argparse
import json
import logging
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from tabulate import tabulate

from shortsbot.captions import CaptionResult, generate_captions
from shortsbot.config import Config, load_config, setup_logging
from shortsbot.footage import SceneClip, fetch_footage_for_script
from shortsbot.ledger import STAGE_ORDER, JobLedger, JobRecord
from shortsbot.render import RenderResult, probe_video_info, render_video
from shortsbot.script import Scene, ScriptResult, generate_script, scene_from_dict
from shortsbot.topic_gen import generate_and_append_topics
from shortsbot.upload import PublishResult, publish_outputs
from shortsbot.voice import SceneTiming, SentenceTiming, VoiceResult, WordTiming, generate_voice

logger = logging.getLogger("shortsbot.main")


@dataclass
class RunRow:
    topic: str
    status: str
    stage: str
    duration: str
    output: str
    note: str


def _stage_done(job: JobRecord, stage: str, resume: bool) -> bool:
    if not resume or not job.last_completed_stage:
        return False
    if stage not in STAGE_ORDER or job.last_completed_stage not in STAGE_ORDER:
        return False
    return STAGE_ORDER.index(stage) <= STAGE_ORDER.index(job.last_completed_stage)


def _load_script_from_disk(output_dir: Path) -> ScriptResult:
    data = json.loads((output_dir / "script.json").read_text(encoding="utf-8"))
    return ScriptResult(
        topic=data["topic"],
        title=data["title"],
        description=data["description"],
        hashtags=data["hashtags"],
        scenes=[scene_from_dict(s) for s in data["scenes"]],
        provider=data.get("provider", "cached"),
    )


def _load_voice_from_disk(output_dir: Path) -> VoiceResult:
    data = json.loads((output_dir / "timings.json").read_text(encoding="utf-8"))
    words = [
        WordTiming(
            word=w["word"],
            start=float(w["start"]),
            end=float(w["end"]),
            sentence_index=int(w.get("sentence_index", 0)),
            is_emphasis=bool(w.get("is_emphasis", False)),
        )
        for w in data["words"]
    ]
    sentence_timings: list[SentenceTiming] = []
    for st in data.get("sentence_timings") or []:
        s_idx = int(st["sentence_index"])
        sentence_timings.append(
            SentenceTiming(
                sentence_index=s_idx,
                scene_index=int(st["scene_index"]),
                text=str(st["text"]),
                pace=str(st.get("pace", "normal")),
                emphasis_word=str(st.get("emphasis_word", "")),
                speech_start=float(st["speech_start"]),
                speech_end=float(st["speech_end"]),
                pause_after_ms=int(st.get("pause_after_ms", 0)),
                slot_end=float(st["slot_end"]),
                duration=float(st["duration"]),
                words=[w for w in words if w.sentence_index == s_idx],
            )
        )
    # Reconstruct scene_timings with words distributed sequentially
    scene_timings: list[SceneTiming] = []
    cursor = 0
    for st in data["scene_timings"]:
        wc = int(st.get("word_count", 0))
        chunk = words[cursor : cursor + wc]
        cursor += wc
        scene_timings.append(
            SceneTiming(
                scene_index=int(st["scene_index"]),
                start=float(st["start"]),
                end=float(st["end"]),
                duration=float(st["duration"]),
                words=chunk,
            )
        )
    return VoiceResult(
        audio_path=Path(data["audio_path"]),
        duration=float(data["duration"]),
        voice_name=data["voice_name"],
        timing_source=data["timing_source"],
        words=words,
        scene_timings=scene_timings,
        sentence_timings=sentence_timings,
    )


def _save_footage_manifest(clips: list[SceneClip], output_dir: Path) -> None:
    payload = [
        {
            "scene_index": c.scene_index,
            "query": c.query,
            "path": str(c.path),
            "provider": c.provider,
            "clip_id": c.clip_id,
            "duration": c.duration,
        }
        for c in clips
    ]
    (output_dir / "footage_manifest.json").write_text(
        json.dumps(payload, indent=2), encoding="utf-8"
    )


def _load_footage_manifest(output_dir: Path) -> list[SceneClip]:
    data = json.loads((output_dir / "footage_manifest.json").read_text(encoding="utf-8"))
    clips: list[SceneClip] = []
    for item in data:
        p = Path(item["path"])
        if not p.exists():
            raise FileNotFoundError(f"Cached scene clip missing: {p}")
        clips.append(
            SceneClip(
                scene_index=int(item["scene_index"]),
                query=str(item["query"]),
                path=p,
                provider=str(item["provider"]),
                clip_id=str(item["clip_id"]),
                duration=float(item["duration"]),
            )
        )
    return clips


def run_topic(
    topic: str,
    cfg: Config,
    ledger: JobLedger,
    *,
    offline: bool = False,
    dry_run: bool = False,
    resume: bool = False,
    rotation_index: int = 0,
) -> RunRow:
    """Execute the full pipeline for one topic with stage tracking and resume support."""
    if not resume and ledger.is_published(topic):
        logger.info("Skipping already published topic: %s", topic)
        return RunRow(topic=topic, status="skipped", stage="dedupe", duration="-", output="-", note="already published")

    base_out = Path(cfg.paths.output_dir)
    job = ledger.create_or_resume_job(topic, base_out, resume=resume)
    output_dir = Path(job.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    current_stage = "script"

    try:
        # 1. SCRIPT
        script_path = output_dir / "script.json"
        if _stage_done(job, "script", resume) and script_path.exists():
            logger.info("[resume] Reusing script.json for %r", topic)
            script = _load_script_from_disk(output_dir)
        else:
            current_stage = "script"
            script = generate_script(topic, cfg, offline=offline)
            script_path.write_text(json.dumps(script.to_dict(), indent=2), encoding="utf-8")
            job = ledger.mark_stage_done(job.id, "script")

        # 2. VOICE
        timings_path = output_dir / "timings.json"
        voice_mp3 = output_dir / "voice.mp3"
        if _stage_done(job, "voice", resume) and timings_path.exists() and voice_mp3.exists():
            logger.info("[resume] Reusing voice.mp3 and timings.json for %r", topic)
            voice = _load_voice_from_disk(output_dir)
        else:
            current_stage = "voice"
            voice = generate_voice(
                script, output_dir, cfg, offline=offline, rotation_index=rotation_index
            )
            job = ledger.mark_stage_done(job.id, "voice")

        # 3. FOOTAGE
        manifest_path = output_dir / "footage_manifest.json"
        if _stage_done(job, "footage", resume) and manifest_path.exists():
            try:
                clips = _load_footage_manifest(output_dir)
                logger.info("[resume] Reusing footage manifest for %r", topic)
            except FileNotFoundError:
                current_stage = "footage"
                clips = fetch_footage_for_script(
                    script, voice.scene_timings, output_dir, cfg, offline=offline, rotation_index=rotation_index
                )
                _save_footage_manifest(clips, output_dir)
                job = ledger.mark_stage_done(job.id, "footage")
        else:
            current_stage = "footage"
            clips = fetch_footage_for_script(
                script, voice.scene_timings, output_dir, cfg, offline=offline, rotation_index=rotation_index
            )
            _save_footage_manifest(clips, output_dir)
            job = ledger.mark_stage_done(job.id, "footage")

        # 4. CAPTIONS
        ass_path = output_dir / "captions.ass"
        srt_path = output_dir / "captions.srt"
        if _stage_done(job, "captions", resume) and ass_path.exists() and srt_path.exists():
            logger.info("[resume] Reusing captions.ass and captions.srt for %r", topic)
            captions = CaptionResult(ass_path=ass_path, srt_path=srt_path, highlight_color="cached", chunk_count=0)
        else:
            current_stage = "captions"
            captions = generate_captions(voice.words, output_dir, cfg, rotation_index=rotation_index)
            job = ledger.mark_stage_done(job.id, "captions")

        # 5 & 6. RENDER + THUMBNAIL
        video_path = output_dir / "video.mp4"
        thumb_path = output_dir / "thumbnail.jpg"
        if _stage_done(job, "render", resume) and video_path.exists() and thumb_path.exists():
            logger.info("[resume] Reusing rendered video.mp4 for %r", topic)
            info = probe_video_info(video_path)
            render_res = RenderResult(
                video_path=video_path,
                thumbnail_path=thumb_path,
                music_track=None,
                duration=float(info["duration"]),
            )
        else:
            current_stage = "render"
            render_res = render_video(
                clips=clips,
                voice_path=voice.audio_path,
                ass_path=captions.ass_path,
                title=script.title,
                output_dir=output_dir,
                cfg=cfg,
                rotation_index=rotation_index,
            )
            job = ledger.mark_stage_done(job.id, "render", video_path=render_res.video_path)

        # 7. PUBLISH / PREP
        current_stage = "publish"
        pub = publish_outputs(
            script=script,
            video_path=render_res.video_path,
            thumbnail_path=render_res.thumbnail_path,
            output_dir=output_dir,
            cfg=cfg,
            dry_run=dry_run,
            offline=offline,
        )

        published_live = bool(pub.youtube_url or pub.postiz_post_id)
        ledger.mark_stage_done(
            job.id,
            "publish",
            youtube_url=pub.youtube_url,
            instagram_dir=pub.instagram_dir,
            postiz_post_id=pub.postiz_post_id,
        )
        ledger.mark_completed(job.id, published=published_live)

        status_label = "published" if published_live else ("dry-run" if dry_run or offline else "rendered")
        notes = [script.provider, voice.voice_name]
        if pub.youtube_url:
            notes.append(pub.youtube_url)
        return RunRow(
            topic=topic,
            status=status_label,
            stage="publish",
            duration=f"{render_res.duration:.1f}s",
            output=str(render_res.video_path),
            note=", ".join(notes),
        )
    except Exception as exc:
        logger.exception("Pipeline failed at stage '%s' for topic %r: %s", current_stage, topic, exc)
        ledger.mark_failed(job.id, current_stage, str(exc))
        return RunRow(
            topic=topic,
            status="failed",
            stage=current_stage,
            duration="-",
            output=str(output_dir),
            note=str(exc)[:100],
        )


def _read_topics_file(path: Path) -> list[str]:
    if not path.exists():
        raise FileNotFoundError(f"Topics file not found: {path}")
    return [
        line.strip()
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="ShortsBot: Automated zero-budget vertical short video pipeline."
    )
    parser.add_argument("topic", nargs="?", help="Single topic to turn into a Short.")
    parser.add_argument("--config", default="config.yaml", help="Path to config.yaml.")
    parser.add_argument(
        "--offline",
        action="store_true",
        help="Run fully offline using deterministic templates, local TTS, and gradient backgrounds.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Run full video generation and Instagram prep, but stop before uploading.",
    )
    parser.add_argument(
        "--resume",
        action="store_true",
        help="Resume failed/incomplete jobs from their last completed stage.",
    )
    parser.add_argument("--topics", help="Path to a text file with one topic per line.")
    parser.add_argument("--count", type=int, default=None, help="Maximum topics to run in this invocation.")
    parser.add_argument("--daily", type=int, default=None, help="Maximum total completed topics per UTC day.")
    parser.add_argument(
        "--generate-topics",
        type=int,
        default=0,
        metavar="N",
        help="Generate N fresh deduped topics for the configured niche and append to topics file.",
    )
    parser.add_argument(
        "--privacy",
        choices=["private", "unlisted", "public"],
        default=None,
        help="Override YouTube upload privacy status.",
    )
    parser.add_argument(
        "--publish-at",
        default=None,
        help="Schedule publish time in ISO-8601 UTC (e.g. 2026-12-20T15:00:00Z).",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    cfg = load_config(args.config)
    if args.privacy:
        cfg.youtube.privacy_status = args.privacy
    if args.publish_at:
        cfg.youtube.publish_at = args.publish_at

    setup_logging(cfg.paths.logs_dir)
    ledger = JobLedger(cfg.paths.db_path)

    if args.generate_topics > 0:
        topics_target = Path(args.topics or cfg.paths.topics_file)
        added = generate_and_append_topics(
            args.generate_topics,
            cfg,
            ledger,
            topics_file=topics_target,
            offline=args.offline,
        )
        logger.info("Generated %d fresh topic(s) into %s: %s", len(added), topics_target, added)
        if not args.topic and not args.topics:
            print(f"Generated {len(added)} topic(s) into {topics_target}")
            return 0

    topics_to_run: list[str] = []
    if args.topic:
        topics_to_run.append(args.topic)
    elif args.topics:
        topics_to_run.extend(_read_topics_file(Path(args.topics)))
    elif args.resume:
        topics_to_run.extend(j.topic for j in ledger.get_failed_jobs())
    else:
        parser.print_help()
        return 1

    if args.daily is not None:
        done_today = ledger.count_jobs_today()
        remaining_daily = max(0, args.daily - done_today)
        logger.info("Daily cap: %d/%d completed today (%d remaining).", done_today, args.daily, remaining_daily)
        topics_to_run = topics_to_run[:remaining_daily]

    if args.count is not None:
        topics_to_run = topics_to_run[: max(0, args.count)]

    if not topics_to_run:
        logger.info("No topics queued to run.")
        print("No topics queued to run.")
        return 0

    rows: list[RunRow] = []
    for idx, topic in enumerate(topics_to_run):
        logger.info("=== [%d/%d] Processing topic: %s ===", idx + 1, len(topics_to_run), topic)
        row = run_topic(
            topic=topic,
            cfg=cfg,
            ledger=ledger,
            offline=args.offline,
            dry_run=args.dry_run,
            resume=args.resume,
            rotation_index=idx,
        )
        rows.append(row)

    table = tabulate(
        [[r.topic, r.status, r.stage, r.duration, r.output, r.note] for r in rows],
        headers=["Topic", "Status", "Stage", "Duration", "Output", "Notes"],
        tablefmt="github",
    )
    print("\n" + table + "\n")
    logger.info("Batch complete:\n%s", table)

    failed_count = sum(1 for r in rows if r.status == "failed")
    return 1 if failed_count == len(rows) and len(rows) > 0 else 0


if __name__ == "__main__":
    sys.exit(main())
