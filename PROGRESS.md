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

## Next
1. **Step a:** Run & verify reused `shortsbot/voice.py` functions, build `pipeline/align.py` (user script + voice audio -> `timings.json`), and add `--audio` + `--preview` (`540x960`, `15 fps`) to `test_scene/render.py`.
2. **Step b:** Create castle asset manifest, write `storyboard.json` from script + timings (no paid API), and add `pipeline/validate_storyboard.py`.
3. **Step c:** Render one full castle video (preview + screenshots first, then final `1080x1920`, `30 fps` MP4 with audio).
4. **Step d:** Expand `test_scene/character2d.js` with more outfits, faces, expressions, and gestures.
5. **Step e:** Add free CC0 models needed for the user's next script once provided.

## Key Decisions
- **Input contract:** User supplies their own script + their own ElevenLabs voiceover; this tool never modifies the script or synthesizes TTS.
- **Visual architecture:** Storyboard-JSON-driven Three.js 2D-in-3D engine (proven in `test_scene/`), rendered headlessly via Playwright Chrome (SwiftShader) -> FFmpeg H.264/AAC MP4.
- **Assets:** Free CC0 / MIT / OFL only, loaded strictly from local disk (no CDN).
- **Captions:** 1-2 words, clean white sentence-case bold sans-serif, thin dark outline + soft shadow, lower-middle (~65-70% from top), never covering character faces.
- **Reference separation:** External target sheets are named `sheet_*.png`; our own prototype captures are named `proto_*.png` so quality gaps stay honest.
- **Safety:** Do not delete, move, or overwrite any existing repo files without explicit user approval.
- **Render speed note:** On CPU SwiftShader (4 cores), 300 frames (`10 s @ 30 fps`) took ~462 s (~1.5 s/frame effective with 2 workers). A 60 s video (`1,800` frames) will take ~45 minutes on this CPU unless optimized (JPEG/raw pipe, smaller shadow map or bake, lower-res draft mode, or GPU rendering locally).
