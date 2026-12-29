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
- **Next video (`projects/tank/`) downloaded & verified (no build yet, awaiting approval):**
  - Downloaded untouched into `projects/tank/`: `script.txt` (`174` words, UTF-8 w/ BOM, `1.1 KB`) and `voice.mp3` (`mp3`, `44100 Hz`, mono, `129.9 kbps`, `71.889 s`, `1.17 MB`).
  - Aligned via `pipeline/align.py --model base` -> `projects/tank/timings.json`: **`173/174` exact token matches** (`whisper_words=175` because `"FOUR-TON"` splits into `"four"` + `"ton"`), `92` 1–2 word caption chunks.
  - Prepared 22-shot reuse-vs-new plan table (`2.50–4.00 s` per shot); user approved with 3-batch build (`1–8`, `9–15`, `16–22`), design sheet first, `"But it gets weirder"` moved to night transition, and clean slate-gray enemy uniforms (zero hate symbols).
- **Tank design sheet complete (awaiting user approval before Batch 1 shots `1–8`):**
  - Created `test_scene/assets_ww2.js` (`inflatable_tank` w/ soft rounded matte khaki-olive rubber + dark seams + droopy barrel + red valve + inflate/deflate states; `real_tank` w/ sharp angular steel armor + 5 crisp road wheels + straight barrel/muzzle brake; `army_truck` w/ optional rooftop `speaker_array` + headlights; `hand_pump`).
  - Created `test_scene/characters_ww2.js` (8 reusable `2048x2048` characters: `soldier`, `artist`, `actor`, `sound_engineer`, `general`, `pilot`, `enemy_soldier`, `enemy_commander` — enemy uniforms clean slate-blue-gray w/ flared helmet, zero swastikas/hate symbols; new gestures `lifting_overhead`, `painting`, `dramatic_pose`, `binoculars`, `salute`, `wave_photo`).
  - Updated `test_scene/assets/asset_manifest.json` with all new reusable props, sets, VFX, roles, outfits, expressions, and gestures.
  - Built `test_scene/design_sheet.html` and rendered/verified `projects/tank/design_sheet.png` (`2400x1750`, `460 KB`, `0` console errors).
  - Applied & verified 4 requested design fixes on larger light-background sheet `projects/tank/design_fixes_4.png` (`2020x1660`, `385 KB`, `0` console errors):
    1. `real_tank`: matched `inflatable_tank` Sherman footprint/height, darker olive hard-edged steel (`#3b4a30`), visible raised steel bolts/rivets along hull, turret, glacis, mantlet, and fenders.
    2. `soldier`: clean rounded olive helmet with zero antennae.
    3. `lifting_overhead`: arms routed wide outside helmet brim (`cx ± 468`), straight up with open palms cradling the inflatable rubber tank overhead.
    4. `speaker_array`: 4 large flared brushed-aluminum horn speakers (2×2 grid) with reflective inner cones, dark lip rims, and acoustic driver domes for night readability.

- **Tank Batch 1 complete (`shots 1–8`, `0.00–26.25 s`, awaiting user approval):**
  - Built reusable WW2 engine `test_scene/ww2.html` + `test_scene/scene_ww2.js` (zero CDN, mood presets `day`/`war_dusk`/`night`/`morning`/`tent`, dynamic hose, truck dust trail, spinning spools, wide-shot metrics) and added `--html` flag to `test_scene/render.py` without touching `castledemo` files.
  - Added seamless wrapped radial grass texture (`scene_ww2.js`), brighter hemisphere fill across presets, animated `pumping` gesture (`characters_ww2.js`) synced to hand pump plunger, upgraded `createCoastWater` (organic peaked hills, rippled matte water, ship silhouette, layered fireball + smoke sprites), upgraded `createCommandTent` (green enamel lamp + dual wall maps), upgraded `createRadioConsole` (brushed-aluminum faceplate, VU meter w/ needle, 4 knobs, grille, 3-hole spoked reels), and brightened `createArmyTruck` & `createCrateStack`.
  - Registered `crate_stack` and `pumping` in `test_scene/assets/asset_manifest.json` and added `proceduralProps` support to `pipeline/validate_storyboard.py`.
  - Refined all 8 shots in `projects/tank/storyboard.json` and rendered `projects/tank/batch1_shots/` (`0` console errors, `LocalCaptionSans:700:loaded`) + `contact_sheet_b1.png` (`2260x2138`).
  - Applied 4 requested Batch 1 fixes (`batch1_fixes_3_4_5_8.png`):
    1. Shot 4 (`lift_tank`): moved soldiers inward (`±0.74`, `z=0.58`) with enlarged palms & tank at `z=-0.35`, `y=1.88→1.98` so all 4 white palms visibly press against the tank underside with all 4 arms fully visible.
    2. Shot 3 (`truck_passes`): moved soldier aside (`x=1.08, z=1.15`) so the sunlit army cargo truck is unobstructed.
    3. Shot 5 (`drop_behind_tree`): added reusable `dropBounce` gravity fall + damped bounce and `dropDust` expanding dust puff sprites in `scene_ww2.js`, plus `lowering` letting-go gesture in `characters_ww2.js` (registered in `asset_manifest.json`).
    4. Shot 8 (`sound_engineer_unit`): enlarged retro studio headphones w/ brushed earcup plates (`characters_ww2.js`) and placed sound engineer clearly in front (`z=1.12`).
  - **Preview check note:** Check Shot 5's dust cloud in the preview (it looks like a grey block).
  - Validator: **`PASS (0 errors, 0 warning(s))`**. Wide-shot heights: `pump_wide = 29.1%`, `drop_behind_tree = 30.0%` (`>= 28%`).

- **Tank Batch 2 complete (`shots 9–15`, `26.25–50.15 s`, awaiting user approval):**
  - Added reusable Batch 2 assets in `test_scene/assets_ww2.js`: `createFrontlineProps` (sandbag parapet + wooden X-stakes + wire), `createScoutPlane` (WW2 high-wing monoplane, spinning prop, clean roundels, belly camera lens), soft amber `headlight` cones + illuminated aluminum `speaker_array` + `speakerOrigin` anchor on `createArmyTruck`.
  - Upgraded `test_scene/scene_ww2.js`: moon + stars night backdrop, balanced `night` preset & `nightFill` (`11–13`) for phone clarity with zero blowout, normal-blended glowing cyan/gold `soundwaveRings` shooting from `speakerOrigin`, `aerialFlash` belly camera shutter cone + overlay, `hideRoad` support, and fixed `outfit` fallback (`board.characters[cid].outfit`) so `enemy_soldier1`/`enemy_soldier2` wear clean slate-blue-gray uniforms & flared helmets (zero hate symbols).
  - Wrote standalone `projects/tank/storyboard_batch2.json` (`7` shots, `15` props, `0` actions) starting Shot 9 (`night_transition`) right on `"But it gets weirder."` (`26.64–27.80 s`). Batch 1 (`projects/tank/storyboard.json` + `batch1_shots/`) untouched.
  - Rendered `projects/tank/batch2_shots/` (`0` console errors, `LocalCaptionSans:700:loaded`) + `contact_sheet_b2.png` (`2260x2138`). Wide-shot heights: `night_transition = 34.0%`, `warn_commander = 36.5%` (`>= 28%`). Validator: `0` asset/framing/caption errors, `0` warnings *(expected standalone-slice start-time message `26.25 != 0.000`)*.

  - Applied requested Batch 2 fixes (`batch2_fixes_12_14_15.png`):
    1. Shot 12 (`night_darkness_enemy`): smaller, fainter soundwave rings (`maxScale: 1.85`, `maxOpacity: 0.42`, `range: 5.8`) + 3 animated ghostly translucent digging shovels (`ghostShovels`) swinging inside the waves; shocked slate-blue-gray enemy soldiers.
    2. Shot 14 (`aerial_photo_snap`): short crisp belly flash (`duration: 0.42`, no milky wash over tanks) keeping all 6 inflatable tanks sharp & colorful + floating `RECON PHOTO #04` card appearing cleanly over the oak tree (plane & prop unobstructed).
    3. Shot 15 (`warn_commander`): enlarged pilot's `wave_photo` polaroid (`"6 TANKS!"`, ~2.2× bigger) with crisp tank silhouettes gripped firmly by the pilot's white fist.
- **Redesigned `real_tank` complete (`projects/tank/tank_compare.png`, awaiting user approval before Batch 3):**
  - Rebuilt `createRealTank` in `test_scene/assets_ww2.js` directly from `inflatable_tank`'s Sherman outline (matching turret dome center/envelope, barrel mount & reach, track length, and exact 4-wheel `[-0.9, -0.3, 0.3, 0.9]` layout).
  - Sloped front glacis armor, flat-shaded hard steel edges, raised rivets/bolts across hull/fenders/glacis/turret/mantlet, bolted mantlet + straight cannon w/ muzzle brake, cupola hatch, crisp metal road wheels, clearly lit medium olive (`#62784d` / `#738b5c`).
  - Verified side-by-side against `inflatable_tank` in `design_sheet.html?mode=compare` (`2040x1280`, front 3/4 same-angle + shared side profile, `0` console errors).

- **Tank Batch 3 complete (`shots 16–22`, `50.15–71.889 s`, awaiting user approval — NO preview rendered yet):**
  - Added reusable `cheering` gesture (`test_scene/characters_ww2.js`, registered in `test_scene/assets/asset_manifest.json`), `deflatePuffs` hissing air streams attached to `inflatable_tank.valve`, and `attackVfx` battle smoke + muzzle flashes (`test_scene/scene_ww2.js`).
  - Wrote standalone `projects/tank/storyboard_batch3.json` (`7` shots, `11` props) and rendered `projects/tank/batch3_shots/` (`0` console errors, `LocalCaptionSans:700:loaded`) + `contact_sheet_b3.png` (`2260x2138`). Wide-shot heights: `enemy_stares_empty = 32.2%`, `team_celebrate_end = 30.2%` (`>= 28%`).
  - Merged Batches 1–3 into **`projects/tank/storyboard_full.json`** (`22` shots, `29` props, `71.889 s`, per-batch files kept intact) and verified against `timings.json` + `full_metrics.json`: **`PASS (0 errors, 0 warning(s))`** (adjusted Shot 21 `fooled_hard` camera to 3/4 angle so all 22 framings are unique).

- **Tank full 22-shot `--preview` complete & verified (`projects/tank/tank_preview.mp4`, awaiting final approval):**
  - Rendered all `1,078` frames (`71.867 s @ 15 fps`, `540×960`, `--workers 3`, 2 `--resume` passes + quick encode pass; frames kept in `projects/tank/_frames_tank_preview/`).
  - Measured streams: `h264 540×960 15 fps` (`1,078` frames, `71.867 s`, `6.21 MB`, `691 kbps`) + `aac 44100 Hz` mono (`71.853 s`, **`-14.04 LUFS`**, `TP: -0.92 dBTP`, `LRA: 2.40`).
  - Verified batch cuts (`B1→B2` `26.15→26.35 s`, `B2→B3` `50.05→50.25 s`), caption sync vs `timings.json`, and consistent character scale/colors (`verify_cuts_and_sync.png`, `verify_requested_checks.png`).
  - **Applied 3 requested preview fixes** (`150` affected frames re-rendered in `221.4 s`, re-encoded `projects/tank/tank_preview.mp4`, verified via `verify_fixes_5_18_22.png`):
    1. Shot 5 (`drop_behind_tree`): light short-lived `dropDust` (`opacity 0.50`, `duration 0.95 s`, `scale 0.88`) + `truck_pass` moved left off behind the tree (`x: -9.5 → -1.4`).
    2. Shot 18 (`actual_attack`): brightened `real_tank` treads/lower metal (`#474f4a` / `#4e5b53`) + lifted `war_dusk` fill (`hemi: 1.02`, `sun: 2.42`, `exp: 1.16`).
    3. Shot 22 (`team_celebrate_end`): widened back row (`±0.76`/`0.78`), raised camera (`y: 2.75 → 2.86`), fuller slumped tank (`deflate 0.56`, `z: -2.2`), `artist charHeightPct = 28.8%`.
  - Updated preview check: **`PASS (0 errors, 0 warning(s))`**, `h264 540×960 15 fps` (`1,078` frames, `71.867 s`, `6.17 MB`), `aac 44100 Hz` mono (`-14.04 LUFS`, `TP: -0.92 dBTP`).

- **Tank final video complete & verified (`projects/tank/tank_final.mp4`):**
  - Rendered all `2,157` full-resolution `1080×1920` frames (`30 fps`, `--workers 3`, 5 `--resume` passes + clean final encode pass; kept finished frames locally in `projects/tank/_frames_tank_final/` — excluded from git).
  - Measured streams: `h264 1080×1920 30 fps` (`2,157` frames, **`71.900 s`**, **`28.6 MB` / `27.3 MiB`**, `3.18 Mbps`) + `aac 44100 Hz` mono (`71.900 s`, **`-14.03 LUFS`**, `TP: -0.92 dBTP`, `LRA: 2.40`).
  - Verified full 22-shot storyboard (`projects/tank/storyboard_full.json`) against `timings.json` + `full_metrics.json`: **`PASS (0 errors, 0 warning(s))`**, `174/174` exact script words, `22` unique camera framings, all `6` wide shots `28.8%–34.0%`.
  - Visually verified 6-frame strip extracted directly from `tank_final.mp4` (`projects/tank/final_spot_check.png`: S1 pump, S5 light dust clear, S9 moonlit night, S12 ghostly shovels, S18 bright real-tank dusk charge, S22 celebrating team w/ clearly visible deflated tank).
  - Committed and pushed all WW2 engine modules, asset manifest, validator, `storyboard_full.json`, review sheets, `PROGRESS.md`, and `tank_final.mp4` to `origin/update-looks` (kept `_frames_*` caches and untouched `shortsbot/` / `test_scene/out/` / old `castledemo` intermediates untracked).

## Next
1. Ready for the next script + ElevenLabs voiceover! All reusable WW2 assets (`assets_ww2.js`, `characters_ww2.js`, `scene_ww2.js`, `asset_manifest.json`) and castle assets are cataloged and ready for reuse.
2. Optional local disk cleanup: ask before removing `projects/tank/_frames_tank_final/` or `projects/tank/_frames_tank_preview/` if you want disk space back.

## Key Decisions
- **Input contract:** User supplies their own script + their own ElevenLabs voiceover; this tool never modifies the script or synthesizes TTS.
- **Visual architecture:** Storyboard-JSON-driven Three.js 2D-in-3D engine (proven in `test_scene/`), rendered headlessly via Playwright Chrome (SwiftShader) -> FFmpeg H.264/AAC MP4.
- **Assets:** Free CC0 / MIT / OFL only, loaded strictly from local disk (no CDN).
- **Captions:** 1-2 words, clean white sentence-case bold sans-serif, thin dark outline + soft shadow, lower-middle (~65-70% from top), never covering character faces.
- **Reference separation:** External target sheets are named `sheet_*.png`; our own prototype captures are named `proto_*.png` so quality gaps stay honest.
- **Safety:** Do not delete, move, or overwrite any existing repo files without explicit user approval.
- **Python `av` pin:** Pinned `av>=12,<14` (`13.1.0`) so `shortsbot/voice.py`'s `_extract_whisper_word_timings()` works with `faster-whisper 1.2.1`.
- **Render speed note:** On CPU SwiftShader (4 cores), 300 frames (`10 s @ 30 fps`) took ~462 s (~1.5 s/frame effective with 2 workers). `--preview` (`150` frames @ `540x960`, `15 fps`) took ~255 s (~1.7 s/frame including capture startup).
