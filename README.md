# ShortsBot

**ShortsBot** is a zero-budget, fully automated Python pipeline that turns a text topic into a finished vertical (`1080x1920`, `30 fps`) short video with script, voiceover, stock footage, burned-in highlighted captions, thumbnail, YouTube Shorts upload, and an Instagram Reels ready-to-post bundle.

Every stage retries with exponential backoff and fails soft:
- **Script:** Gemini free tier -> local Ollama -> deterministic offline template
- **Voice:** `edge-tts` (`WordBoundary`) -> local OS TTS (`SAPI` / `say` / `espeak-ng`) + `faster-whisper` / proportional timings
- **Footage:** Pexels portrait videos -> Pixabay videos -> animated gradient fallback (cached in `./cache`)
- **Render:** FFmpeg per-scene `1080x1920` 30fps `libx264` (`crf 20`, `yuv420p`), alternating zoom in/out, `0.2s` fades, `concat` `-c copy`, ASS caption burn-in in safe zone, background music ducking (`sidechaincompress`), and `-14 LUFS` `loudnorm`

---

## Project Structure

```text
shortbot/
├── main.py                  # CLI orchestrator, batch runner, summary table
├── config.yaml              # Pipeline defaults (voices, colors, render, safe zones)
├── topics.txt               # Topic queue (one topic per line)
├── requirements.txt         # Pinned dependencies
├── Makefile                 # Setup / test / run shortcuts
├── .env.example             # Environment variable template (never commit .env)
├── shortsbot/
│   ├── config.py            # Config dataclasses, YAML + env loader, logging, retry
│   ├── script.py            # Strict JSON schema script generator + safety filter
│   ├── voice.py             # edge-tts WordBoundary + faster-whisper + local TTS
│   ├── footage.py           # Pexels + Pixabay search, cache, animated gradient
│   ├── captions.py          # 3-word active-highlight ASS + SRT safe-zone subtitles
│   ├── render.py            # FFmpeg scene render, concat, audio mix, Pillow thumbnail
│   ├── ledger.py            # SQLite jobs.db tracking, dedupe, --resume
│   ├── topic_gen.py         # Niche topic generator + ledger dedupe
│   └── upload.py            # YouTube OAuth resumable upload + Instagram + Postiz
├── scripts/
│   ├── run_daily.sh         # Linux/macOS cron wrapper
│   └── run_daily.ps1        # Windows Task Scheduler wrapper
├── .github/workflows/
│   └── daily.yml            # Free-tier GitHub Actions daily workflow
└── tests/                   # pytest suite (unit + offline e2e render)
```

---

## Prerequisites & Installation

1. **Python 3.10+**
2. **FFmpeg & FFprobe** on `PATH`:
   - **Windows:** `winget install Gyan.FFmpeg`
   - **macOS:** `brew install ffmpeg`
   - **Ubuntu/Debian:** `sudo apt-get install ffmpeg espeak-ng`
3. Install Python dependencies:
   ```bash
   python -m pip install -r requirements.txt
   ```
4. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

---

## Free API Keys Setup (No Credit Card Required)

You can run completely offline with `--offline` using zero keys, or add free keys in `.env` for live AI scripts, stock video, and uploads.

### 1. Google Gemini Free Tier (`GEMINI_API_KEY`)
1. Go to Google AI Studio: `https://aistudio.google.com/apikey`
2. Sign in with a Google account and click **Create API key**.
3. Copy the key into `.env`:
   ```env
   GEMINI_API_KEY=your_key_here
   ```

### 2. Optional Local LLM Fallback (`Ollama`)
1. Download Ollama from `https://ollama.com` and install it.
2. Pull a fast free local model:
   ```bash
   ollama pull llama3.2
   ```
3. Ensure `OLLAMA_BASE_URL=http://localhost:11434` and `OLLAMA_MODEL=llama3.2` are set in `.env` (or `config.yaml`).

### 3. Pexels Stock Video (`PEXELS_API_KEY`)
1. Create a free account at `https://www.pexels.com/`.
2. Open `https://www.pexels.com/api/` and request a free API key.
3. Add it to `.env`:
   ```env
   PEXELS_API_KEY=your_pexels_key
   ```

### 4. Pixabay Stock Video (`PIXABAY_API_KEY`)
1. Create a free account at `https://pixabay.com/`.
2. Visit `https://pixabay.com/api/docs/` while logged in; your personal API key is displayed near the top of the page.
3. Add it to `.env`:
   ```env
   PIXABAY_API_KEY=your_pixabay_key
   ```

### 5. YouTube Data API v3 OAuth (`client_secret.json`)
1. Open Google Cloud Console (`https://console.cloud.google.com/`) and create a new project.
2. Go to **APIs & Services -> Library**, search for **YouTube Data API v3**, and click **Enable**.
3. Go to **APIs & Services -> OAuth consent screen**:
   - Choose **External**, fill in app name (`ShortsBot`) and your email.
   - Under **Test users**, add your own Google/YouTube account email.
4. Go to **APIs & Services -> Credentials -> Create Credentials -> OAuth client ID**:
   - Application type: **Desktop app**.
   - Download the JSON file and save it in the project root as `client_secret.json` (already ignored by `.gitignore`).
5. On your first live upload (without `--dry-run`), a browser window opens once to authorize upload access and caches the refresh token in `token.json`.

### 6. Optional Instagram Scheduling via Postiz
Every run automatically creates `output/<slug>/instagram/` containing `video.mp4`, `caption.txt`, and `cover.jpg` for manual posting.
To enable automatic Postiz API publishing:
1. Enable `instagram.postiz_enabled: true` in `config.yaml`.
2. Add your API key from Postiz Settings to `.env`:
   ```env
   POSTIZ_BASE_URL=https://api.postiz.com/public/v1
   POSTIZ_API_KEY=your_postiz_api_key
   POSTIZ_INSTAGRAM_INTEGRATION_ID=
   ```

---

## Usage

```bash
# 1. Fully offline single video (no API keys or network required)
python main.py "Why airplane windows have a tiny hole" --offline

# 2. Live APIs in dry-run mode (renders video + IG folder, skips YouTube/Postiz upload)
python main.py "How octopuses edit their own RNA" --dry-run

# 3. Batch process up to 3 topics from topics.txt (dry-run)
python main.py --topics topics.txt --count 3 --dry-run

# 4. Generate 5 fresh deduped topics into topics.txt
python main.py --generate-topics 5

# 5. Resume failed jobs from their last completed stage
python main.py --resume --dry-run

# 6. Schedule a YouTube Short with daily cap of 2
python main.py --topics topics.txt --daily 2 --privacy private --publish-at "2026-12-20T15:00:00Z"
```

### Variety Customization (`config.yaml`)
- Rotate voices (`voice.voices`), caption highlight colors (`captions.highlight_colors`), and background music (`render.music_dir` or `render.music_tracks` with `.mp3`/`.wav` files).

---

## Scheduling

### Linux / macOS (`cron`)
Make the wrapper executable and add a daily cron job:
```bash
chmod +x scripts/run_daily.sh
crontab -e
# Add line to run daily at 09:00:
0 9 * * * /path/to/shortbot/scripts/run_daily.sh >> /path/to/shortbot/logs/cron.log 2>&1
```

### Windows Task Scheduler
1. Open **Task Scheduler -> Create Basic Task**.
2. Trigger: **Daily** at your preferred time.
3. Action: **Start a program**:
   - Program/script: `powershell.exe`
   - Arguments: `-NoProfile -ExecutionPolicy Bypass -File "C:\path\to\shortbot\scripts\run_daily.ps1"`

### GitHub Actions (Free Tier)
`.github/workflows/daily.yml` runs daily at `13:00 UTC` (or manually via `workflow_dispatch`), renders videos, and uploads `output/` and `logs/` as workflow artifacts. Add your API keys under **Repository Settings -> Secrets and variables -> Actions**.

---

## Testing

```bash
python -m pytest -v
```
