#!/bin/sh
# tools/run_render.sh [processes=3] [render.mjs options]: renders in the background, one log per process in out/render_<i>.log
cd "$(dirname "$0")/.." || exit 1
n=${1:-3}; [ $# -gt 0 ] && shift
mkdir -p out
i=1
while [ "$i" -le "$n" ]; do
  nohup node tools/render.mjs --part "$i/$n" "$@" > "out/render_$i.log" 2>&1 &
  echo "part $i/$n: pid $!, log out/render_$i.log"
  i=$((i + 1))
done
