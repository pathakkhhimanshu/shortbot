#!/usr/bin/env bash
set -euo pipefail

# Daily ShortsBot runner for Linux/macOS cron.
# Example crontab (runs every day at 09:00):
#   0 9 * * * /path/to/shortbot/scripts/run_daily.sh >> /path/to/shortbot/logs/cron.log 2>&1

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_DIR"

PYTHON_BIN="${PYTHON_BIN:-python3}"
DAILY_COUNT="${DAILY_COUNT:-1}"

"$PYTHON_BIN" main.py --resume
"$PYTHON_BIN" main.py --generate-topics 2 --topics topics.txt
"$PYTHON_BIN" main.py --topics topics.txt --daily "$DAILY_COUNT"
