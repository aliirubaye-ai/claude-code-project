#!/bin/bash
# render all 3D frames at 1080x1920 in chunks, 3 in parallel
cd "$(dirname "$0")"
TOTAL=2514; CH=24
seq 0 $((CH-1)) | xargs -P 3 -I{} sh -c 'W=1080 H=1920 SAMPLES=5 OUTDIR=out1080 node render.js video {} '$CH' 0 '$TOTAL' > logs1080/w{}.log 2>&1'
echo ALLDONE
