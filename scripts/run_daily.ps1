# Daily ShortsBot runner for Windows Task Scheduler.
# Action: powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\path\to\shortbot\scripts\run_daily.ps1"

$ErrorActionPreference = "Stop"
$RepoDir = Split-Path -Parent $PSScriptRoot
Set-Location $RepoDir

$DailyCount = if ($env:DAILY_COUNT) { $env:DAILY_COUNT } else { "1" }

python main.py --resume
python main.py --generate-topics 2 --topics topics.txt
python main.py --topics topics.txt --daily $DailyCount
