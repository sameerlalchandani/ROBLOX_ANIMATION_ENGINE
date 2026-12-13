#!/bin/bash
# set look previews: 3 stills per set, one sheet per set
cd "$(dirname "$0")/../../../../12_AUTOMATION/engine"
D=../../08_PRODUCTION/library_tests/sets/preview
for n in "$@"; do
  timeout 600 nice node render/render.mjs --scene $D/$n.json --stills 15,45,75 --stills-dir $D/$n --scale 0.35 2>&1 | grep -i "rror" | grep -v 404 | head -3
done
