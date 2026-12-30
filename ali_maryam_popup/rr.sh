#!/bin/bash
# re-render only the chunks touched by v2 (66-frame chunks 11-14, 17-26)
one(){ W=1080 H=1920 SAMPLES=5 OUTDIR=out1080 node render.js video $1 40 0 2640 > logs/w$1.log 2>&1; grep -q done logs/w$1.log && echo ok $1; }; export -f one
for i in 11 12 13 14 17 18 19 20 21 22 23 24 25 26; do echo $i; done | xargs -P 4 -I{} bash -c 'one {}'
