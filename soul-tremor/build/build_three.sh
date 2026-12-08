#!/usr/bin/env bash
# Bundle the pinned three.js subset into soul-tremor/vendor/three.min.js (IIFE, window.THREE).
# node_modules live in a scratch dir (NODE_SCRATCH), never in the repo.
set -euo pipefail
cd "$(dirname "$0")"
THREE_V=0.181.2; ESB_V=0.28.2
NODE_SCRATCH="${NODE_SCRATCH:-/tmp/soul-tremor-node}"
mkdir -p "$NODE_SCRATCH"
[ -d "$NODE_SCRATCH/node_modules/three" ] || (cd "$NODE_SCRATCH" && npm init -y >/dev/null && npm install --no-audit --no-fund "three@$THREE_V" "esbuild@$ESB_V")
mkdir -p ../vendor
"$NODE_SCRATCH/node_modules/.bin/esbuild" "$PWD/three_entry.js" --bundle --minify --format=iife --global-name=__THREE_NS \
  --footer:js='window.THREE=__THREE_NS;' --legal-comments=none --target=es2019 --outfile=../vendor/three.min.js --alias:three="$NODE_SCRATCH/node_modules/three"
cp "$NODE_SCRATCH/node_modules/three/LICENSE" ../vendor/three.LICENSE.txt
ls -l ../vendor/three.min.js
