# ShortsBot Pipeline Analysis — Voice-Over & Storytelling Audit

> **Scope:** Phase 1 analysis only. No source code files were modified.  
> **Goal:** Move voice-over from flat "document reading" to natural human storytelling using only free/open-source tools.

---

## 1. End-to-End Pipeline Map

Orchestrated by `run_topic()` in `main.py:124-271`:

| Stage | Caller (`main.py`) | Module & Key Functions | Artifacts Written |
| :--- | :--- | :--- | :--- |
| 1. Script | `main.py:153` | `shortsbot/script.py` — `generate_script()` (`436-457`), `_build_script_prompt()` (`250-274`), `validate_script_payload()` (`171-230`), `enforce_word_limits()` (`126-168`), `generate_offline_script()` (`378-433`) | `script.json` |
| 2. Voice | `main.py:165-167` | `shortsbot/voice.py` — `generate_voice()` (`319-398`), `_synthesize_edge_tts_async()` (`93-125`), `_synthesize_local_tts()` (`146-222`), `_extract_whisper_word_timings()` (`128-143`), `estimate_proportional_words()` (`225-239`), `map_words_to_scenes()` (`242-310`) | `voice.mp3`, `timings.json` |
| 3. Footage | `main.py:185-187` | `shortsbot/footage.py` — `fetch_footage_for_script()` (`242-321`), `_search_pexels()` (`62-105`), `_search_pixabay()` (`123-162`), `generate_gradient_clip()` (`165-239`) | `footage_manifest.json`, `footage_raw/gradient_XX.mp4` |
| 4. Captions | `main.py:199` | `shortsbot/captions.py` — `generate_captions()` (`144-166`), `chunk_words()` (`64-67`), `build_ass_content()` (`70-129`), `build_srt_content()` (`132-141`) | `captions.ass`, `captions.srt` |
| 5. Render & Thumbnail | `main.py:216-224` | `shortsbot/render.py` — `render_video()` (`306-419`), `_render_scene_clip()` (`81-151`), `_concat_scenes()` (`154-176`), `generate_thumbnail()` (`213-303`) | `scenes/scene_XX.mp4`, `scenes/stitched.mp4`, `video.mp4`, `thumbnail.jpg` |
| 6. Publish / Prep | `main.py:229-237` | `shortsbot/upload.py` — `publish_outputs()` | YouTube upload / `instagram/` bundle |

### How Audio Is Combined With Captions & Visuals
- Each scene clip is encoded separately without audio (`-an`, `shortsbot/render.py:133`) using `zoompan` alternating zoom-in/zoom-out (`render.py:96-111`) and `fade` in/out (`render.py:113-119`).
- `_concat_scenes()` (`render.py:154-176`) joins scene MP4s via FFmpeg concat demuxer with `-c copy` into `scenes/stitched.mp4`.
- The final FFmpeg pass (`render.py:341-404`) burns in `captions.ass` (`render.py:354`, `365`), optionally sidechain-ducks looping background music under the voiceover (`render.py:355-360`), runs single-pass `loudnorm=I=-14.0:TP=-1.5:LRA=11` (`render.py:361`, `366`; configured at `config.yaml:70`), and trims with `-shortest` (`render.py:393`).
- On `--resume`, `_load_voice_from_disk()` (`main.py:58-84`) rebuilds `scene_timings` by slicing the flat `words` list sequentially using stored `word_count`.

### How Timing Is Decided (and Why It Drifts)
1. **Total audio duration:** Measured with `ffprobe` (`shortsbot/voice.py:77-90`, called at `364`).
2. **Word timestamps:** Priority order in `generate_voice()` (`voice.py:336-385`):
   - `edge-tts` `WordBoundary` stream events (`voice.py:115-122`, `353-354`).
   - `faster-whisper` (`tiny`, CPU `int8`, `voice.py:128-143`, `369-371`) if `edge-tts` returns no word timings and `offline=False`.
   - `estimate_proportional_words()` (`voice.py:225-239`, `382-385`): spreads words across `[0.1, duration - 0.1]` weighted strictly by character length.
3. **Scene cut timing (`map_words_to_scenes()`, `voice.py:242-310`):**
   - **Does not use real per-scene audio boundaries.** Even when `WordBoundary` or `faster-whisper` succeeds, it slices the flat `words` list proportionally by each scene's script word count (`voice.py:251`, `273-282`), then places cuts at the midpoint between adjacent word chunks (`voice.py:292-298`).
   - Any mismatch between `tokenize_words()` and TTS/Whisper tokens (numbers, hyphens, contractions, punctuation) causes scene cuts to drift silently.
   - When `words` is empty (`--offline` fallback), it splits `total_duration` purely proportionally by word count (`voice.py:254-267`).
4. **Caption timing (`shortsbot/captions.py:64-141`):**
   - `chunk_words()` (`captions.py:64-67`) slices strictly every `3` words (`config.yaml:48`), cutting right across sentence boundaries and dramatic pauses.
   - In `build_ass_content()` (`captions.py:109-115`), each active word's `ev_end` stretches all the way to `chunk[active_idx + 1].start`, keeping words lit across natural silences.
   - No per-line `emphasis_word` highlighting exists; every spoken word gets the same `\fscx108\fscy108` pop (`captions.py:120`).

---

## 2. Current TTS Engine, Voice, Speed & Chunking

| Setting | Current Value | Location |
| :--- | :--- | :--- |
| Primary TTS engine | `edge-tts` (`7.4.2` in `requirements.txt:4`) | `shortsbot/voice.py:93-125` |
| Configured voices | `en-US-AndrewNeural`, `en-US-AvaNeural`, `en-US-BrianNeural`, `en-US-EmmaNeural`, `en-GB-RyanNeural` (round-robin by `rotation_index`) | `config.yaml:24-29`, `shortsbot/config.py:46-54`, `voice.py:313-316` |
| Speed (`rate`) | Static `"+5%"` for the entire video | `config.yaml:30`, `shortsbot/config.py:55`, `voice.py:103` |
| Pitch | Static `"+0Hz"` for the entire video | `config.yaml:31`, `shortsbot/config.py:56`, `voice.py:104` |
| Local fallback TTS | Windows `System.Speech.Synthesis.SpeechSynthesizer` (hardcoded `$s.Rate = 1`, default OS voice, no voice selection); macOS `say`; Linux `espeak-ng`/`espeak`; CI sine tone fallback | `shortsbot/voice.py:146-222` (Windows rate at `159`) |
| Request chunking | **ONE single big string** (`script.full_narration` = `" ".join(...)` across all 6–8 scenes) | `shortsbot/script.py:68-70`, `shortsbot/voice.py:329`, `340-346`, `362` |
| Explicit pauses / breaths | **None** — no `pause_after_ms`, no start/end breath silence | `shortsbot/voice.py:93-125`, `329-364` |
| Loudness target | `-14.0 LUFS` single-pass `loudnorm` during final video encode (no TTS-stage normalization) | `config.yaml:70`, `shortsbot/render.py:350`, `361`, `366` |

**Impact:** Sending the entire 90–130 word script in one call guarantees uniform cadence, zero dramatic silence before reveals, no speed changes across tension beats, and zero real per-sentence durations for captions and visual cuts.

---

## 3. Script-Generation Prompt Audit — Why It Sounds Like an Article

Primary sources: `_build_script_prompt()` (`shortsbot/script.py:250-274`), `SCRIPT_JSON_SCHEMA` (`script.py:18-46`), `enforce_word_limits()` (`script.py:126-168`), `generate_offline_script()` (`script.py:378-433`).

1. **Single-pass generation mixes storytelling, facts, metadata, and stock queries** (`script.py:250-274`): Asking the LLM to produce story prose, title, SEO description, hashtags, search queries, and strict JSON simultaneously pushes it toward safe, encyclopedia-style phrasing.
2. **Weak hook rule — no 8-word ceiling or mystery-first constraint** (`script.py:265`): Only states `"Scene 1 MUST be a strong hook (question or surprising claim)"`. Does not limit length, does not ban cliché intros (like *"Did you know..."*), and does not require creating a question/feeling before revealing the answer.
3. **No spoken-narration craft rules** (`script.py:260`, `263-270`): Only asks for `"1-2 short punchy sentences"`. Does not instruct the LLM to use contractions (`it's`, `didn't`, `won't`), varied short sentence lengths, spoken rhythm, or to avoid stiff essay transitions.
4. **No storytelling arc (middle question, delayed twist, echo ending)** (`script.py:265-266`):
   - Forces a **generic CTA ending** (`"The final scene MUST be a clear call to action (e.g., follow/subscribe/comment)"`, `script.py:266`), breaking immersion instead of echoing the hook.
   - No requirement for a curiosity question in the middle.
   - No requirement to place the twist before the last 10 seconds.
5. **No prosody / pacing / emphasis fields in the schema** (`SCRIPT_JSON_SCHEMA`, `script.py:31-44`): Scenes only contain `narration` and `search_query` — no `pause_after_ms`, no `pace` (`slow|normal|fast`), and no `emphasis_word`.
6. **No guardrails against absolute claims or disputed legends** (`script.py:263-270`): Nothing prevents absolutes like *"never"*, *"always"*, *"unbroken"*, *"every"*, *"indestructible"*, and nothing requires uncertainty phrasing (*"legend says"*, *"historians debate"*, *"accounts disagree"*) for disputed facts.
7. **Dry fact-list framing** (`config.yaml:1`, `script.py:252-253`, `258`): Niche `"fascinating science and everyday psychology facts"` and hashtag `"#Facts"` bias the model toward textbook trivia and raw statistics rather than narrative stakes.
8. **Destructive deterministic word trimming & canned fillers** (`enforce_word_limits()`, `script.py:126-168`):
   - When over `max_words`, it truncates arbitrary words off the longest middle scene and appends a period (`script.py:140-148`), breaking clauses mid-thought.
   - When under `min_words`, it injects rigid textbook filler verbatim (`script.py:155-160`), e.g. *"Scientists noticed this pattern across multiple everyday experiments."*
9. **Offline template models article-speak** (`generate_offline_script()`, `script.py:394-423`): Uses *"Did you know..."* (`396`), *"At first glance..."* (`400`), *"Researchers studied this closely..."* (`404`), *"Every small shift builds momentum..."* (`408`), absolute claim *"this exact same rule"* (`416`), and generic CTA *"Follow for more quick deep dives..."* (`420`).
10. **Strict word count & missing target-duration nuance** (`config.yaml:9-10`, `script.py:128-129`): `90–130` words doesn't account for explicit silence pauses when pacing a 45–58 s storytelling Short.

---

## 4. Environment & Repo Notes
- **Git status:** No `.git` directory currently exists in `c:\Users\kumar\OneDrive\Desktop\shortbot`. Before committing each Phase 2 step separately, run `git init` and make an initial baseline commit (or confirm you want that done).
- **Loudness target discrepancy:** Current config uses `-14.0 LUFS` (`config.yaml:70`, `render.py:361,366`). Phase 2B specifies normalizing the stitched voice-over to **`-16 LUFS`**. Confirm whether you want `-16 LUFS` on `voice.mp3` (and keep final mix at `-14 LUFS` or change final mix to `-16 LUFS` too).
- **Existing tests:** `tests/test_script.py`, `tests/test_voice_and_captions.py`, `tests/test_e2e_offline.py`, `tests/test_ledger_and_upload.py` will need updating only where schemas/signatures intentionally evolve, keeping backward compatibility clean.

---

## 5. Proposed Phase 2 Plan (Small, Testable Steps)

> Waiting for your approval before editing any code. Each step will be explained in plain language and committed separately.

### Step 0 — Baseline Repo Setup (if approved)
- Run `git init` and create a clean baseline commit of the current working state (respecting `.gitignore`).
- **Test:** `git status` is clean and `python -m pytest -v` passes before changes.

### Step 1 — Data Model & Backward-Compatible Schema (`shortsbot/script.py`, `shortsbot/config.py`, `config.yaml`)
- Add a sentence/beat dataclass (`NarrationLine`: `text`, `pause_after_ms`, `pace`, `emphasis_word`) and optional `lines: list[NarrationLine]` on `Scene` (or flat `narration_lines` list synced 1:1 with visual scenes) while keeping `full_narration` working.
- Add configurable `pace_rates` mapping (e.g., `slow: "-10%"`, `normal: "+0%"`, `fast: "+12%"`), start/end lead-in/lead-out silence defaults, and voice normalization target (`-16.0 LUFS`).
- **Test:** Unit tests verifying schema validation rejects invalid `pace`, negative `pause_after_ms`, or missing `text`, and accepts valid storytelling payloads.

### Step 2 — Two-Pass Storytelling Script Prompt (`shortsbot/script.py`)
- **Pass 1 (Story Draft):** Prompt writes the dramatic narrative arc from topic → tension → middle question → twist before final 10 s → payoff/hook echo (no JSON formatting distractions, no generic CTA).
- **Pass 2 (Spoken Narration Rewrite):** Rewrites Pass 1 into spoken narration JSON `[{text, pause_after_ms, pace, emphasis_word}]` (plus visual `search_query`, title, description, hashtags):
  - Hook in the first 8 words (mystery/feeling, not the answer).
  - Short punchy sentences, natural contractions (`it's`, `didn't`, `won't`).
  - One genuine question in the middle.
  - Twist lands before the last 10 seconds (with a longer `pause_after_ms` right before it).
  - Closing line echoes the hook.
  - Bans absolute claims (*"never"*, *"unbroken"*, *"always"*) and uses hedging (*"legend says"*, *"historians debate"*) for disputed claims.
- Update `generate_offline_script()` to match the new spoken-story format so `--offline` tests and previews sound human too.
- Replace destructive word-chopping fillers in `enforce_word_limits()` with sentence-boundary trimming.
- **Test:** Unit tests with mocked LLM verifying Pass 1 output is fed into Pass 2, schema validates all `NarrationLine` fields, banned absolute-claim checks work, and offline script passes all constraints (hook ≤ 8 words, middle `?`, `pause_after_ms` present, closing echo).

### Step 3 — Per-Sentence TTS, Pace Control, Pauses & `-16 LUFS` Stitch (`shortsbot/voice.py`)
- Synthesize **each sentence separately** (supporting `edge-tts` with per-sentence `rate` from `pace_rates`, plus local OS fallback mapping `pace` to SAPI `Rate` / `espeak` `-s` / `say` `-r`).
- Measure each sentence's real duration with `ffprobe` **before** stitching.
- Insert exact silence clips (`anullsrc` in FFmpeg) for:
  - Short lead-in breath/silence at start (e.g., `150–250 ms`).
  - Per-sentence `pause_after_ms` after each sentence.
  - Clean tail silence at end (e.g., `450–600 ms`).
- Stitch all clips with FFmpeg `concat` and normalize the combined voice-over to **`-16 LUFS`** (`loudnorm=I=-16:TP=-1.5:LRA=11`, two-pass or single-pass verified by `ebur128`).
- Store exact `sentence_timings` (real `speech_start`, `speech_end`, `pause_after_ms`, `slot_end`, `duration`, `emphasis_word`, `pace`) in `timings.json`.
- **Test:** Offline unit/integration test synthesizing 3 sentences with different `pace` and `pause_after_ms` values, asserting: (a) 3 separate clip durations are measured, (b) total stitched duration equals sum of speech + pauses + lead/tail within ±50 ms, (c) `ebur128` loudness reads within ±1.0 LU of `-16 LUFS`.

### Step 4 — Drive Captions & Image/Video Cuts From Real Per-Sentence Audio (`shortsbot/captions.py`, `shortsbot/footage.py`, `shortsbot/voice.py`, `main.py`)
- Replace proportional `map_words_to_scenes()` splitting with real `sentence_timings` boundaries so every footage cut lands strictly on actual sentence/pause edges (zero drift).
- Group captions **within** sentence boundaries (never bridging across a dramatic `pause_after_ms` silence!).
- End word highlight cleanly at each word's own `end` time (no lighting up across silences), and give `emphasis_word` a distinct accent color/scale.
- Update `_load_voice_from_disk()` in `main.py` so `--resume` preserves exact per-sentence timings.
- **Test:** Unit tests proving caption chunks never cross sentence pauses, `emphasis_word` receives emphasis styling, scene clip durations match real measured per-sentence WAV durations, and `test_e2e_offline.py` renders end-to-end with `python -m pytest -v`.

### Step 5 — Voice Comparison Tool (`compare_voices.py`)
- Add standalone CLI script `compare_voices.py` that renders the exact same 3 storytelling sentences (varying `slow`/`normal`/`fast` + dramatic pause) with each candidate free voice:
  - All configured `edge-tts` voices (when online).
  - Installed local OS voices (Windows SAPI / WinRT OneCore voices on Windows, `say` on macOS, `espeak-ng` on Linux).
- Outputs clearly named `.mp3`/`.wav` files into `./output/voice_compare/` plus a summary table (duration, engine, voice ID, `-16 LUFS` check).
- **Test:** Run `python compare_voices.py --offline` (and online if available), verify 1 file per candidate voice exists, duration > 0, and playable via `ffprobe`.
