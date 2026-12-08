#!/usr/bin/env bash
# usage: FRAMES_DIR=/path/frames build/mux.sh   (after `node build/record.js --video`, which writes the jpg frames)
set -euo pipefail; cd "$(dirname "$0")/.."
node build/audio.js out/audio.wav
ffmpeg -v error -y -framerate 30 -i "${FRAMES_DIR:-frames}/f%05d.jpg" -i out/audio.wav -c:v libx264 -pix_fmt yuv420p -crf 28 -maxrate 2600k -bufsize 5200k -preset medium -c:a aac -b:a 160k -shortest -movflags +faststart out/soul-tremor.mp4
rm -f out/audio.wav out/video_noaudio.mp4
