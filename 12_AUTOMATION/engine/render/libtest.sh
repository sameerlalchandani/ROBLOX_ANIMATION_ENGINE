#!/bin/bash
# Library gate: auto cameras, then the shot gate with exposure against the scene's mood, for each scene given.
# Usage (from 12_AUTOMATION/engine): bash render/libtest.sh scene1.json scene2.json ...   (resolved copies: <name>_auto.json)
for f in "$@"; do
  o="${f%.json}_auto.json"
  echo "== $(basename "$f")"
  timeout 2400 nice node render/autoframe.mjs --scene "$f" --out "$o" 2>&1 | grep --line-buffered -v "serialize" | cut -c1-220
  timeout 1800 nice node render/shotcheck.mjs --scene "$o" --look 2>&1 | grep --line-buffered -E "^ok|^BLOCK|look shot|blocking\"" | cut -c1-260
done
