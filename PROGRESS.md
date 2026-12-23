# PROGRESS.md

## Done
- **Repo cloned & audited:** `https://github.com/pathakkhhimanshu/shortbot.git` cloned to `/home/antigravity/shortbot`. Audited `shortsbot/`, `main.py`, `config.yaml`, `ANALYSIS.md` (stale), and `stickman-3d-shorts/SKILL.md`.
- **Environment verified:** `node v22.23.5`, `three` installed locally via `npm install`, `python3`, `playwright`, `/usr/bin/google-chrome`, `ffmpeg 6.1.1`, `ffprobe 6.1.1`.
- **Reference gap analysis complete:** Analyzed 5 `@RicksClips3000` Shorts transcripts + 4 target contact sheets against the current repo.
- **Standalone storyboard-driven prototype built (`test_scene/`):**
  - Local zero-CDN Three.js + local `LiberationSans-Bold.ttf` font with load-ready gate (`window.__READY__`).
  - Single CC0 asset kit: Kenney Castle Kit 1.0 (17 `.obj/.mtl` models + `License.txt` + `CREDITS.md`).
  - Original `2048x2048` 2D stickman watchman (`character2d.js`): big round white head, small teal tunic, amber scarf, kettle helmet, thin black stick limbs, real alpha-cutout shadow, 3 expressions (`curious`, `smug`, `shocked`), 3 gestures (`idle`, `pointing`, `jumping_back`).
  - Articulated `siegeCatapult` launch (`catapult 4` mesh pivot, recoil, boulder arc, soft `THREE.Sprite` smoke billboards).
  - Pure JSON-driven `scene.js` proven by rendering 2 different 10 s `1080x1920`, `30 fps` H.264 MP4s (`test_scene_v1.mp4`, `test_scene_v2.mp4`) with byte-identical `scene.js`, `character2d.js`, and `index.html`.
- **GitHub repo updated (`update-looks`):** Attached `pathakkhhimanshu/shortbot` to project resources and pushed `update-looks` to `origin/update-looks` (`f868bc8` + `fd4f3c8`; `main` untouched at `origin/main` `f6f0d07`).
- **Visual references saved (`references/`):** Opened all 10 attached images, detected 1 exact SHA-256 duplicate (`1797928180378_image_2.png` == `1797928180378_image.png`), and copied all 9 unique images with clear names (`sheet_*.png` for external targets, `proto_*.png` for our prototype shots).
- **Style guide & memory created:** `style/STYLE.md`, `AGENTS.md`, `PROGRESS.md`.
- **Revised minimal plan accepted** (order: `a` voice/timings/audio/`--preview` -> `b` storyboard from script + asset validation -> `c` one full castle video -> `d` more characters/expressions -> `e` models for next script).

- **Step a complete on real `castledemo` files:**
  - Verified live `shortsbot/voice.py` helpers (without modifying `shortsbot/`): `get_audio_duration()` (`3.936 s`), `_bare_token('Catapult!')` (`'catapult'`), and `_extract_whisper_word_timings('tiny')` (`13/13` words).
  - Caught & fixed `faster-whisper 1.2.1` + `av 19.0.2` crash (`metadata_errors` removed in `av>=14`) by installing `av 13.1.0`. *(Note: pip reports `aiortc 1.16.0` prefers `av>=14,<20`.)*
  - Built `pipeline/align.py` (exact verbatim script preservation via `difflib` alignment against Whisper timestamps -> 1–2 word sentence/pause-aware caption chunks in `timings.json`, reading scripts with `utf-8-sig` to strip Google Docs BOM automatically).
  - Added `--audio` (AAC 44.1 kHz mux, `-shortest`), `--preview` (`540x960 @ 15 fps` via `device_scale_factor=0.5`), and `--out-dir` to `test_scene/render.py`.
  - Downloaded both shared `castledemo` files into `projects/castledemo/`: `script.txt` (48 words, verbatim) and `voice.mp3` (`mp3`, `44100 Hz`, mono, `19.331 s`, `326 KB`).
  - Aligned `castledemo` with Whisper `base` -> `projects/castledemo/timings.json` (`48/48` exact matches, `25` 1–2 word caption chunks across `19.331 s`).
  - Rendered & verified `projects/castledemo/step_a_preview.mp4` using existing `test_scene/storyboard.json` + first `10.0 s` of `voice.mp3` (`--preview`): H.264 `540x960 @ 15 fps` (`150` frames, `10.000 s`) + AAC `44100 Hz` mono (`9.984 s`), `986 KB`, rendered in `254.1 s` (`0` console errors, `LocalCaptionSans:700:loaded`). Frame check confirmed clean framing & captions.
- **Step b complete (`castledemo` storyboard + asset validation):**
  - Created `test_scene/assets/asset_manifest.json` cataloging all `17` CC0 Kenney Castle Kit 1.0 `.obj/.mtl` models, supported character expressions (`curious`, `smug`, `shocked`), gestures (`idle`, `pointing`, `jumping_back`), and action types (`catapult_launch`).
  - Created `pipeline/validate_storyboard.py` validating models/materials on disk, articulated flags, expressions/gestures, actions, contiguous timeline, shot duration targets (`2.5–4.0 s`), caption overlap/word-count, and exact verbatim match against `timings.json`. Verified negative test catches unknown model + unknown expression (`2/2` errors).
  - Wrote `projects/castledemo/storyboard.json` directly from `timings.json` (no paid API): `7` contiguous shots across `19.331 s` (`2.55–3.00 s` each), `19` props, `1` timed `catapult_launch` action (`windupStart: 10.25`, `launchTime: 11.88`), all `48` exact words preserved across `25` caption chunks. Passed validator with `0` errors / `0` warnings.
  - Visually verified all `7` preview keyframes in `projects/castledemo/shots/` and refined Shot 2 (`catapult_broken`, isolated catapult cleanly) and Shot 5 (`prop`, guard helmet + catapult + boulder + smoke all inside frame: `minX: 17..18.7`, `maxX: 85.7..89.8`, `minY: 35.6..41.5`, `maxY: 68.9..70`). Note: king's lunch table/kitchen interior models do not exist yet in the castle kit, so Shot 6 uses shocked jump-back reaction and Shot 7 pulls back by the doorway.

## Next
1. **Step c — One full `castledemo` castle video:** Render full `19.331 s` `--preview` MP4 (`540x960 @ 15 fps` + `voice.mp3`) first for pacing/sync review, then render final `1080x1920 @ 30 fps` MP4 with audio and verify via `ffprobe`.
2. **Step d:** Expand `test_scene/character2d.js` with more outfits, faces, expressions, and gestures.
3. **Step e:** Add free CC0 models needed for the user's next script once provided.

## Key Decisions
- **Input contract:** User supplies their own script + their own ElevenLabs voiceover; this tool never modifies the script or synthesizes TTS.
- **Visual architecture:** Storyboard-JSON-driven Three.js 2D-in-3D engine (proven in `test_scene/`), rendered headlessly via Playwright Chrome (SwiftShader) -> FFmpeg H.264/AAC MP4.
- **Assets:** Free CC0 / MIT / OFL only, loaded strictly from local disk (no CDN).
- **Captions:** 1-2 words, clean white sentence-case bold sans-serif, thin dark outline + soft shadow, lower-middle (~65-70% from top), never covering character faces.
- **Reference separation:** External target sheets are named `sheet_*.png`; our own prototype captures are named `proto_*.png` so quality gaps stay honest.
- **Safety:** Do not delete, move, or overwrite any existing repo files without explicit user approval.
- **Python `av` pin:** Pinned `av>=12,<14` (`13.1.0`) so `shortsbot/voice.py`'s `_extract_whisper_word_timings()` works with `faster-whisper 1.2.1`.
- **Render speed note:** On CPU SwiftShader (4 cores), 300 frames (`10 s @ 30 fps`) took ~462 s (~1.5 s/frame effective with 2 workers). `--preview` (`150` frames @ `540x960`, `15 fps`) took ~255 s (~1.7 s/frame including capture startup).
