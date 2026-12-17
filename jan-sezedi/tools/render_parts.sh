#!/usr/bin/env bash
# Resumable full render: renders the film in 150-frame parts (skips parts already on disk),
# then concatenates them and muxes public/mix.wav.  Usage: tools/render_parts.sh <out.mp4>
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-out/JanSezedi_novoice_v1.mp4}"
N=1950; STEP=150; mkdir -p out/parts
for ((a=0; a<N; a+=STEP)); do
  b=$((a+STEP-1)); ((b>=N)) && b=$((N-1))
  p=$(printf 'out/parts/p_%04d.mp4' "$a")
  [[ -s "$p" ]] && { echo "skip $p"; continue; }
  echo "render $a-$b"
  npx remotion render src/index.ts Film "$p.tmp.mp4" --frames="$a-$b" --muted \
    --codec h264 --crf 17 --concurrency 3 --timeout 300000 --log=error
  mv "$p.tmp.mp4" "$p"
done
ls out/parts/p_*.mp4 | sed "s|^out/parts/|file '|; s|$|'|" > out/parts/list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i out/parts/list.txt -i public/mix.wav \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart "$OUT"
echo "DONE $OUT"
