# AGENTS.md

**MANDATORY BEFORE/AFTER RULE:**
Read `PROGRESS.md` and `style/STYLE.md` before starting any task.
Update `PROGRESS.md` (done, next, key decisions) after finishing every task.

## Goal
Build a reusable local tool that turns **user's script + user's ElevenLabs voiceover** into a finished **1080x1920, 30 fps MP4 Short** (length follows voice, typically 45-70 s) featuring detailed 3D worlds, original 2D stick characters (varied clothes, faces, expressions, gestures), slow camera motion, shot cuts every 2.5-4 s, and 1-2 word voice-timed captions. Assets, characters, and actions are reusable across videos.

## Rules
1. **Verify first, never guess.** Inspect files and run code/probes before claiming anything works. If unsure, say so.
2. **Free tools and free-licensed assets only** (CC0 / MIT / OFL / verified free). Ask before anything paid.
3. **Never rewrite the user's script or generate voice.** Use the provided script and ElevenLabs audio as-is.
4. **Keep the structure clean.** No duplicate, useless, or temporary files committed or left behind.
5. **Never delete, move, or overwrite existing files without explicit user approval.**
6. **Follow `style/STYLE.md`** for characters, faces, clothes, 3D sets, colors, lighting, cameras, and captions.
7. **Zero CDN dependencies at render time.** Load Three.js, models, textures, and fonts from local files. Wait for all assets and fonts to load before capturing frames.

## Current Repo Layout (before refactor approval)
- `references/` — 9 unique saved reference sheets (`sheet_*.png`) and prototype frames (`proto_*.png`).
- `style/STYLE.md` — visual style rules derived from `references/`.
- `AGENTS.md` / `PROGRESS.md` — persistent rules and project state.
- `test_scene/` — working standalone storyboard-driven Three.js prototype (`scene.js`, `character2d.js`, `render.py`, `storyboard*.json`, CC0 Kenney Castle Kit, local font, v1/v2 MP4s).
- `shortsbot/` & `main.py` — legacy stock-footage Python pipeline (untouched; contains reusable caption/timing/upload/FFmpeg ideas).
- `output/poon-lim-stickman/` — pre-rendered legacy MP4 sample.
- `.agents/skills/stickman-3d-shorts/SKILL.md` — older prompt-only skill doc.
- `ANALYSIS.md` — stale pre-Phase-2 audit doc.

## Working Environment
- `node v22.23.5`, `node_modules/three`, `python3`, `playwright`, `/usr/bin/google-chrome` (SwiftShader WebGL), `ffmpeg 6.1.1`, `ffprobe 6.1.1`.
- Active git branch: `update-looks` (local commit `f868bc8`; push currently blocked by scoped token / credential helper).
