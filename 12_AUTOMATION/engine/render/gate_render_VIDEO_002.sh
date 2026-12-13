#!/bin/bash
# gates (physics QA + shot/look) on every scene, then the full render only if all pass
cd /c/Users/Sameer/Desktop/ROBLOX_ANIMATION_ENGINE/12_AUTOMATION/engine
V=../../08_PRODUCTION/production_jobs/VIDEO_002; OUT=$1; ok=1
for s in S1 S2 S2i S3 S4 S5; do
  q=$(timeout 900 nice node render/qa.mjs --scene $V/scenes/$s.json 2>&1 | grep -o '"blocking":[0-9]*'); echo "== $s qa $q"; [ "$q" = '"blocking":0' ] || ok=0
  for try in 1 2; do r=$(timeout 1500 nice node render/shotcheck.mjs --scene $V/scenes/$s.json --look 2>&1 | grep -E "look shot|BLOCK|blocking\"" | cut -c1-260); [ -n "$r" ] && break; echo "  (blank gate output, retrying)"; done; echo "$r"; echo "$r" | grep -q '"blocking":0' || ok=0
done
echo GATES_OK=$ok
[ $ok = 1 ] || exit 1
mkdir -p $V/renders/$OUT
for s in S1 S2 S2i S3 S4 S5; do timeout 1800 nice node render/render.mjs --scene $V/scenes/$s.json --out $V/renders/$OUT/$s.mp4 --scale 0.5 2>&1 | grep -E '"seconds"|rror' | grep -v 404; done
cd $V/renders/$OUT && printf "file 'S1.mp4'\nfile 'S2.mp4'\nfile 'S2i.mp4'\nfile 'S3.mp4'\nfile 'S4.mp4'\nfile 'S5.mp4'\n" > list.txt && nice ffmpeg -loglevel error -y -f concat -safe 0 -i list.txt -c copy ../VIDEO_002_kaveri_valley_$OUT.mp4 && echo CONCAT_OK
