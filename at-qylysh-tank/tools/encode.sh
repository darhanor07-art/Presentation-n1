#!/bin/sh
# tools/encode.sh <name> [crf=17]: frames of out/frames + out/audio/mix.wav -> out/<name>.mp4 (h264 high, bt709, aac 256k, ready for phones)
cd "$(dirname "$0")/.." || exit 1
name=${1:?name}; crf=${2:-17}
ffmpeg -v error -stats -y -framerate 30 -start_number 0 -i out/frames/%05d.jpg -i out/audio/mix.wav \
  -vf "scale=1080:1920:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p" \
  -c:v libx264 -preset slow -crf "$crf" -profile:v high -level 4.2 -g 60 -bf 2 -maxrate 30M -bufsize 40M \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "out/$name.mp4"
