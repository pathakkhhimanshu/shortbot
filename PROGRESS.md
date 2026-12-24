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
  - Pushed Step a + Step b to `origin/update-looks` (`17d4f34`).
- **Step c (preview complete):**
  - Rendered & verified `projects/castledemo/castledemo_preview.mp4` (`--preview` with `voice.mp3`): H.264 `540x960 @ 15 fps` (`289` frames, `19.267 s`) + AAC `44100 Hz` mono (`19.330 s`), container `19.330 s`, `1.9 MB` (`803 kbps`), rendered in `442.8 s` (`0` console errors, `LocalCaptionSans:700:loaded`).
- **Step c (v2 story-exact upgrades — awaiting screenshot approval before rendering final MP4):**
  - Upgraded `test_scene/character2d.js` with `king` role (crown, crimson/gold robe, ermine collar, mustache/goatee, `eating` drumstick, `splattered` overlay), guard `kitchen` outfit (clean puffy chef toque, stained white apron, wooden spoon), `pulling` & `pulling_hard` gestures, `straining` & `angry` expressions, and rope hand anchor helper.
  - Added `test_scene/sets.js` with procedural low-poly 3D braided hemp rope (sag -> taut vibrating pull -> release), royal garden lunch table (turkey, soup bowl, bread, goblet, cheese, apples + expanding puddle + 30 soup droplets + steam/splash sprites), medieval kitchen interior (raised checkered terracotta floor, glowing stone hearth, hanging pans, lantern, steaming pot, dish stack), and courtyard dressing (bushes, barrels, stepping stones).
  - Upgraded `test_scene/scene.js` with multi-character support, targeted parabolic boulder arc (`targetPos: [18.0, 1.12, -1.92]`, `flightDuration: 2.58`, `arcHeight: 6.2`), `follow_action_boulder` camera mode, and per-wide-shot `charHeightPct` projection metrics.
  - Upgraded `test_scene/render.py` with `--metrics-out` and `acompressor` + two-pass `loudnorm` (`-14.0 LUFS` target; verified `-14.28 LUFS`, `TP: -0.93 dBTP`, `LRA: 4.20` on `projects/castledemo/voice.mp3`, down from `-24.85 LUFS`).
  - Upgraded `test_scene/assets/asset_manifest.json` and `pipeline/validate_storyboard.py` to enforce wide-shot `charHeightPct >= 28%` and distinct camera framing across all shots. Negative tests passed (`18.0%` wide-shot error + duplicate camera framing error).
  - Rendered & visually verified all `7` full-res `1080x1920` screenshots in `projects/castledemo/shots_v2/` (`0` errors, `0` warnings; `wide_wall: 38.2%`, `kitchen_wide: 39.5%`, `catapult_broken` bounds `minX: 1.8..4.5`, `maxX: 81.5..85.8`). Fixed chef hat overlapping strokes, raised kitchen floor above grass, moved counter behind guard, flung soup bowl sideways, parted 3D splash droplets & mist sprites outward, and moved 2D face splatter strictly off the king's eyes.
  - Built labeled 7-shot contact sheet `projects/castledemo/shots_v2/contact_sheet_7shots.png` (`2260x2068`, `1.97 MB`).
  - Rendered & verified `projects/castledemo/castledemo_v2_preview.mp4` (`--preview`, `488.0 s`, `0` console errors): H.264 `540x960 @ 15 fps` (`290` frames, `19.333 s`) + AAC `44100 Hz` mono (`19.318 s`, **`-14.25 LUFS`**, `TP: -0.93 dBTP`, `LRA: 4.20`), `1.8 MB` (`754 kbps`).
- **Step c (v3 polish — awaiting preview approval before final render):**
  - Shot 2: removed foreground bushes and hid guard cleanly out of Shot 2 framing (`catapult_broken` shows whole catapult unobstructed).
  - Shot 4: reframed back/right (`fov: 56`) so straining guard, taut rope clearly connected to the catapult, and full catapult all fit in frame.
  - Shot 5: upgraded boulder to flat-shaded icosahedron with dark stone ridge band (clear spin) + curved motion trail ribbon & wispy speed puffs; re-angled `follow_action_boulder` camera below/front looking up at the rock high in the blue sky with the castle tower & wall below.
  - Shot 6: upgraded food to recognisable roast chicken (twin drumsticks w/ white bones), scored crusty bread loaf on cutting board, and flared soup bowl w/ cream swirl & wooden ladle; shifted `impactTime` to `15.05 s` (`flightDuration: 3.16`, `arcHeight: 8.4`) and lifted king to `y = 0.36` so pre-impact food & full smug grin read cleanly before scattering visibly over the table. *(Minor cosmetic note: faint radial z-fighting on pre-impact soup top surface in Shot 6a.)*
  - Saved `projects/castledemo/shots_v3/contact_sheet_v3.png` (`2260x2068`, Shots 1–5 + 6a before + 6b after + 7); validator `PASS (0 errors, 0 warnings)`.
  - Rendered & verified `projects/castledemo/castledemo_v3_preview.mp4` (`--preview`, `471.3 s`, `0` console errors): H.264 `540x960 @ 15 fps` (`290` frames, `19.333 s`) + AAC `44100 Hz` mono (`19.318 s`, **`-14.25 LUFS`**, `TP: -0.93 dBTP`, `LRA: 4.20`), `1.9 MB` (`805 kbps`).
- **Step c complete (`castledemo_final.mp4`):**
  - Fixed soup bowl z-fighting in `test_scene/sets.js` (`bowl` cap and `soupFill` top were both coplanar at `y = 0.14`; raised `soupFill` top to `y = 0.156` with `rim` at `0.145` and `creamSwirl` at `0.16`). Verified zero flicker across `5` consecutive zoomed frames (`14.32, 14.52, 14.72, 14.92, 15.02 s`).
  - Rendered & verified `projects/castledemo/castledemo_final.mp4` (2 passes using `--resume` after `10 min` runner cap at frame `350`): H.264 **`1080x1920 @ 30 fps`** (`580` frames, `19.333 s`), `3.94 Mbps`, **`9.1 MB`** + AAC `44100 Hz` mono (`19.318 s`, measured **`-14.25 LUFS`**, `TP: -0.93 dBTP`, `LRA: 4.20`). 4-frame strip check from final MP4 confirmed wall shot, spinning boulder + motion trail, z-fight-free soup + food + king, and chef kitchen ending.
  - Committed and pushed Step c engine upgrades, validator, manifest, `storyboard.json`, `contact_sheet_v3.png`, `metrics.json`, `PROGRESS.md`, and `castledemo_final.mp4` to `origin/update-looks`.

## Next
1. **Step d:** Expand `test_scene/character2d.js` with more outfits, faces, expressions, and gestures (contact sheet verification).
2. **Step e:** Add free CC0 models needed for the user's next script once provided.

## Key Decisions
- **Input contract:** User supplies their own script + their own ElevenLabs voiceover; this tool never modifies the script or synthesizes TTS.
- **Visual architecture:** Storyboard-JSON-driven Three.js 2D-in-3D engine (proven in `test_scene/`), rendered headlessly via Playwright Chrome (SwiftShader) -> FFmpeg H.264/AAC MP4.
- **Assets:** Free CC0 / MIT / OFL only, loaded strictly from local disk (no CDN).
- **Captions:** 1-2 words, clean white sentence-case bold sans-serif, thin dark outline + soft shadow, lower-middle (~65-70% from top), never covering character faces.
- **Reference separation:** External target sheets are named `sheet_*.png`; our own prototype captures are named `proto_*.png` so quality gaps stay honest.
- **Safety:** Do not delete, move, or overwrite any existing repo files without explicit user approval.
- **Python `av` pin:** Pinned `av>=12,<14` (`13.1.0`) so `shortsbot/voice.py`'s `_extract_whisper_word_timings()` works with `faster-whisper 1.2.1`.
- **Render speed note:** On CPU SwiftShader (4 cores), 300 frames (`10 s @ 30 fps`) took ~462 s (~1.5 s/frame effective with 2 workers). `--preview` (`150` frames @ `540x960`, `15 fps`) took ~255 s (~1.7 s/frame including capture startup).
