"""Validate a storyboard.json against asset_manifest.json, framing rules, and optional timings/metrics.

Checks:
  - Model/material files exist on disk, valid articulated types & actions
  - Valid character roles, outfits, expressions, gestures (single or multi-character)
  - Contiguous timeline, duration match, verbatim word match vs timings.json
  - Requirement 5: Every wide shot (isWide or id contains 'wide') has charHeightPct >= 28% (when --metrics passed)
  - Requirement 6: No two shots share the same camera framing

Usage:
    python3 pipeline/validate_storyboard.py \
        --storyboard projects/castledemo/storyboard.json \
        --manifest test_scene/assets/asset_manifest.json \
        --timings projects/castledemo/timings.json \
        --metrics projects/castledemo/shots/metrics.json
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any


def _vec_dist(a: list[float] | None, b: list[float] | None) -> float:
    if not a or not b or len(a) != 3 or len(b) != 3:
        return 999.0
    return math.sqrt(sum((float(x) - float(y)) ** 2 for x, y in zip(a, b)))


def _camera_signature_is_same(cam_a: dict[str, Any], cam_b: dict[str, Any]) -> bool:
    mode_a = cam_a.get("mode", "static")
    mode_b = cam_b.get("mode", "static")
    if mode_a != mode_b:
        return False
    if mode_a == "follow_action_boulder":
        return (
            _vec_dist(cam_a.get("startOffset"), cam_b.get("startOffset")) < 0.35
            and abs(float(cam_a.get("fov", 48)) - float(cam_b.get("fov", 48))) < 2.0
        )
    if cam_a.get("relativeTo") != cam_b.get("relativeTo"):
        return False
    pos_d = _vec_dist(cam_a.get("startPos"), cam_b.get("startPos"))
    tgt_d = _vec_dist(cam_a.get("startTarget"), cam_b.get("startTarget"))
    fov_d = abs(float(cam_a.get("fov", 48)) - float(cam_b.get("fov", 48)))
    return pos_d < 0.65 and tgt_d < 0.65 and fov_d < 3.0


def validate_storyboard(
    board: dict[str, Any],
    manifest: dict[str, Any],
    repo_root: Path,
    timings: dict[str, Any] | None = None,
    metrics: dict[str, Any] | None = None,
    min_wide_char_pct: float = 28.0,
) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    models = manifest.get("models", {})
    procedural_props = set(manifest.get("proceduralProps", []))
    base_path = repo_root / manifest.get("basePath", "test_scene/assets/kenney_castle_kit")
    char_cfg = manifest.get("character", {})
    valid_roles = set(char_cfg.get("roles", ["guard"]))
    valid_outfits = set(char_cfg.get("outfits", ["watchman"]))
    valid_exprs = set(char_cfg.get("expressions", []))
    valid_gestures = set(char_cfg.get("gestures", []))
    valid_actions = set(manifest.get("actions", []))
    valid_articulated = set(manifest.get("articulatedTypes", []))
    valid_cam_modes = set(manifest.get("cameraModes", ["static"]))

    meta = board.get("meta", {})
    duration = float(meta.get("duration", 0.0))
    if duration <= 0:
        errors.append("meta.duration must be > 0")
    if meta.get("width") != 1080 or meta.get("height") != 1920:
        warnings.append(f"meta resolution is {meta.get('width')}x{meta.get('height')} (target 1080x1920)")

    # Validate global character definitions
    char_defs = board.get("characters", {"guard": {"role": "guard", "outfit": "watchman"}})
    for cid, cdef in char_defs.items():
        if cdef.get("role", "guard") not in valid_roles:
            errors.append(f"characters['{cid}'] uses unknown role '{cdef.get('role')}'")
        if "outfit" in cdef and cdef["outfit"] not in valid_outfits:
            errors.append(f"characters['{cid}'] uses unknown outfit '{cdef['outfit']}'")

    # Caption style rules (style/STYLE.md)
    cap_style = board.get("captionStyle", {})
    top_pct = cap_style.get("topPct", 70)
    if not (62 <= top_pct <= 75):
        warnings.append(f"captionStyle.topPct={top_pct} is outside target 65-70% lower-middle range")

    # Props & on-disk model verification
    prop_ids: set[str] = set()
    for i, prop in enumerate(board.get("props", [])):
        pid = prop.get("id")
        if not pid:
            errors.append(f"props[{i}] missing 'id'")
        elif pid in prop_ids:
            errors.append(f"Duplicate prop id: '{pid}'")
        else:
            prop_ids.add(pid)

        model_name = prop.get("model")
        if model_name in procedural_props:
            continue
        if model_name not in models:
            errors.append(f"props[{i}] ('{pid}') uses unknown model '{model_name}' not in asset_manifest.json")
            continue

        obj_path = base_path / f"{model_name}.obj"
        mtl_path = base_path / models[model_name].get("mtl", f"{model_name}.mtl")
        if not obj_path.exists():
            errors.append(f"Missing model file on disk: {obj_path}")
        if not mtl_path.exists():
            errors.append(f"Missing material file on disk: {mtl_path}")

        art = prop.get("articulated")
        if art is not None:
            if art not in valid_articulated:
                errors.append(f"props[{i}] ('{pid}') uses unknown articulated type '{art}'")
            elif art not in models[model_name].get("articulated", []):
                errors.append(f"Model '{model_name}' does not support articulated type '{art}'")

    # Actions
    for i, act in enumerate(board.get("actions", [])):
        atype = act.get("type")
        if atype not in valid_actions:
            errors.append(f"actions[{i}] uses unknown type '{atype}'")
        target_id = act.get("targetId")
        if target_id not in prop_ids:
            errors.append(f"actions[{i}] references missing prop targetId '{target_id}'")
        launch_time = act.get("launchTime")
        if launch_time is not None and not (0 <= float(launch_time) <= duration):
            errors.append(f"actions[{i}].launchTime={launch_time} outside [0, {duration}]")

    # Shots coverage, distinct camera framing, & character validation
    shots = board.get("shots", [])
    if not shots:
        errors.append("storyboard has no shots")
        return errors, warnings

    def _validate_char_block(sid: str, label: str, ch: dict[str, Any], s_start: float, s_end: float) -> None:
        if ch.get("visible") is False:
            return
        expr = ch.get("expression", "curious")
        gest = ch.get("gesture", "idle")
        if expr not in valid_exprs:
            errors.append(f"Shot '{sid}' ({label}) uses unknown expression '{expr}'")
        if gest not in valid_gestures:
            errors.append(f"Shot '{sid}' ({label}) uses unknown gesture '{gest}'")
        if "outfit" in ch and ch["outfit"] not in valid_outfits:
            errors.append(f"Shot '{sid}' ({label}) uses unknown outfit '{ch['outfit']}'")
        for bi, beat in enumerate(ch.get("beats", [])):
            bt = float(beat.get("time", -1))
            if not (s_start <= bt <= s_end):
                warnings.append(f"Shot '{sid}' ({label}) beats[{bi}].time={bt} outside shot range [{s_start}, {s_end}]")
            if "expression" in beat and beat["expression"] not in valid_exprs:
                errors.append(f"Shot '{sid}' ({label}) beats[{bi}] uses unknown expression '{beat['expression']}'")
            if "gesture" in beat and beat["gesture"] not in valid_gestures:
                errors.append(f"Shot '{sid}' ({label}) beats[{bi}] uses unknown gesture '{beat['gesture']}'")
            if "outfit" in beat and beat["outfit"] not in valid_outfits:
                errors.append(f"Shot '{sid}' ({label}) beats[{bi}] uses unknown outfit '{beat['outfit']}'")

    prev_end = 0.0
    shot_ids: set[str] = set()
    seen_cams: list[tuple[str, dict[str, Any]]] = []
    board_captions: list[dict[str, Any]] = []
    wide_ids: list[str] = []

    for i, shot in enumerate(shots):
        sid = shot.get("id", f"shot_{i}")
        if sid in shot_ids:
            errors.append(f"Duplicate shot id: '{sid}'")
        shot_ids.add(sid)

        if shot.get("isWide") or "wide" in sid.lower():
            wide_ids.append(sid)

        s_start = float(shot.get("start", -1))
        s_end = float(shot.get("end", -1))
        if s_end <= s_start:
            errors.append(f"Shot '{sid}' has invalid range {s_start} -> {s_end}")
        if abs(s_start - prev_end) > 0.01:
            errors.append(f"Shot '{sid}' starts at {s_start} (expected {prev_end:.3f} for contiguous timeline)")
        prev_end = s_end

        seg_dur = s_end - s_start
        if seg_dur < 2.0 or seg_dur > 4.5:
            warnings.append(f"Shot '{sid}' duration {seg_dur:.2f}s outside soft range 2.0-4.5s (target 2.5-4.0s)")
        elif seg_dur < 2.5 or seg_dur > 4.0:
            warnings.append(f"Shot '{sid}' duration {seg_dur:.2f}s slightly outside target 2.5-4.0s")

        cam = shot.get("camera", {})
        cmode = cam.get("mode", "static")
        if cmode not in valid_cam_modes:
            errors.append(f"Shot '{sid}' uses unknown camera mode '{cmode}'")
        elif cmode == "static" and (not cam.get("startPos") or not cam.get("startTarget")):
            errors.append(f"Shot '{sid}' camera missing startPos or startTarget")

        for prev_sid, prev_cam in seen_cams:
            if _camera_signature_is_same(prev_cam, cam):
                errors.append(f"Duplicate camera framing: Shot '{sid}' matches Shot '{prev_sid}'")
        seen_cams.append((sid, cam))

        if "characters" in shot:
            for cid, cspec in shot["characters"].items():
                if cid not in char_defs:
                    errors.append(f"Shot '{sid}' references undeclared character '{cid}'")
                else:
                    _validate_char_block(sid, cid, cspec, s_start, s_end)
        elif "character" in shot:
            _validate_char_block(sid, "guard", shot["character"], s_start, s_end)

        prev_cap_end = s_start - 0.01
        for ci, cap in enumerate(shot.get("captions", [])):
            cs = float(cap.get("start", -1))
            ce = float(cap.get("end", -1))
            txt = str(cap.get("text", "")).strip()
            if not txt:
                errors.append(f"Shot '{sid}' captions[{ci}] has empty text")
            if ce <= cs:
                errors.append(f"Shot '{sid}' captions[{ci}] ('{txt}') has invalid range {cs} -> {ce}")
            if cs < s_start - 0.01 or ce > s_end + 0.05:
                warnings.append(f"Shot '{sid}' captions[{ci}] ('{txt}') [{cs}, {ce}] extends beyond shot [{s_start}, {s_end}]")
            if cs < prev_cap_end - 0.01:
                errors.append(f"Shot '{sid}' captions[{ci}] ('{txt}') overlaps previous caption ending at {prev_cap_end}")
            prev_cap_end = ce

            words = txt.split()
            if len(words) > 2:
                warnings.append(f"Shot '{sid}' caption '{txt}' has {len(words)} words (target 1-2)")
            board_captions.append({"start": cs, "end": ce, "text": txt})

    if abs(prev_end - duration) > 0.05:
        errors.append(f"Last shot ends at {prev_end:.3f}s, but meta.duration is {duration:.3f}s")

    # Keyframes inside duration
    for kf in board.get("keyframes", []):
        if len(kf) != 2:
            errors.append(f"Invalid keyframe entry: {kf}")
            continue
        ts = float(kf[1])
        if not (0 <= ts <= duration):
            errors.append(f"Keyframe '{kf[0]}' time {ts} outside [0, {duration}]")

    # Exact verification against timings.json
    if timings is not None:
        audio_dur = float(timings.get("duration", 0.0))
        if abs(duration - audio_dur) > 0.05:
            errors.append(f"meta.duration ({duration:.3f}s) does not match timings.json duration ({audio_dur:.3f}s)")

        merged_texts: list[str] = []
        for cap in board_captions:
            if merged_texts and merged_texts[-1] == cap["text"]:
                continue
            merged_texts.append(cap["text"])
        board_words = " ".join(merged_texts).split()
        expected_words = [w["word"] for w in timings.get("words", [])]
        if board_words != expected_words:
            errors.append(
                f"Storyboard captions do not match timings.json verbatim words "
                f"({len(board_words)} vs {len(expected_words)})"
            )

    # Requirement 5: Wide-shot character height check from rendered projection metrics
    if metrics is not None:
        wide_metrics = metrics.get("wideShots", {})
        for wid in wide_ids:
            if wid not in wide_metrics:
                warnings.append(f"No wide-shot height metric found for '{wid}' in metrics.json")
                continue
            pct = float(wide_metrics[wid].get("charHeightPct", 0.0))
            if pct < min_wide_char_pct:
                errors.append(
                    f"Wide shot '{wid}' character height is {pct:.1f}% "
                    f"(minimum required: {min_wide_char_pct:.1f}%)"
                )
        if not wide_metrics and wide_ids and "wide_charHeightPct" in metrics:
            pct = float(metrics["wide_charHeightPct"])
            if pct < min_wide_char_pct:
                errors.append(
                    f"Wide shot character height is {pct:.1f}% "
                    f"(minimum required: {min_wide_char_pct:.1f}%)"
                )

    return errors, warnings


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--storyboard", required=True, type=Path)
    parser.add_argument("--manifest", default=Path("test_scene/assets/asset_manifest.json"), type=Path)
    parser.add_argument("--timings", default=None, type=Path)
    parser.add_argument("--metrics", default=None, type=Path, help="Projected shot metrics JSON from render.py --metrics-out")
    parser.add_argument("--min-wide-pct", type=float, default=28.0)
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    board = json.loads(args.storyboard.read_text(encoding="utf-8"))
    manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
    timings = json.loads(args.timings.read_text(encoding="utf-8")) if args.timings else None
    metrics = json.loads(args.metrics.read_text(encoding="utf-8")) if args.metrics else None

    errors, warnings = validate_storyboard(
        board, manifest, repo_root, timings=timings, metrics=metrics, min_wide_char_pct=args.min_wide_pct
    )

    print(
        f"Validated {args.storyboard}: {len(board.get('shots', []))} shots, "
        f"{len(board.get('props', []))} props, {len(board.get('actions', []))} actions, "
        f"duration={board.get('meta', {}).get('duration')}s"
    )
    for w in warnings:
        print(f"  WARN: {w}")
    for e in errors:
        print(f"  ERROR: {e}")

    if errors:
        print(f"FAILED with {len(errors)} error(s), {len(warnings)} warning(s)")
        sys.exit(1)
    print(f"PASS (0 errors, {len(warnings)} warning(s))")


if __name__ == "__main__":
    main()
