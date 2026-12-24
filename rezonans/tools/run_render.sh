#!/bin/bash
# Final frames of several slides one after another in one browser process:   tools/run_render.sh <log name> s01 s02 ...
# Several of these may share one list: a slide belongs to whoever makes its lock first (out/lock/<slide>; delete the folder out/lock before a new render).
# A slide that stops is started again (frames that exist are kept), at most five times.
cd "$(dirname "$0")/.." || exit 1
log=out/log/$1.log; shift; mkdir -p out/log out/lock; : > "$log"
for s in "$@"; do
  mkdir "out/lock/$s" 2>/dev/null || continue
  for try in 1 2 3 4 5; do
    node tools/render.mjs "$s" >> "$log" 2>&1 && break
    echo "$s again ($try)" >> "$log"; sleep 3
  done
done
echo "DONE $*" >> "$log"
