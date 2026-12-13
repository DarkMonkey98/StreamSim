#!/usr/bin/env bash
# StreamSim launcher for macOS / Linux
set -e
cd "$(dirname "$0")"
echo "StreamSim — your own audience"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js not found. Install it from https://nodejs.org (or: brew install node / sudo apt install nodejs) and run ./start.sh again."
  exit 1
fi
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "Warning: ffmpeg not found — OBS RTMP mode won't work, but Virtual Camera,"
  echo "screen share and Demo mode will. Install: brew install ffmpeg / sudo apt install ffmpeg"
fi

echo "OBS settings:  Service = Custom,  Server = rtmp://localhost:1935/live,  Stream key = stream"
echo "Keep this terminal open while you stream. Ctrl+C stops StreamSim."
( sleep 2; (command -v open >/dev/null && open http://localhost:8787) || (command -v xdg-open >/dev/null && xdg-open http://localhost:8787) ) >/dev/null 2>&1 &
exec node server.js
