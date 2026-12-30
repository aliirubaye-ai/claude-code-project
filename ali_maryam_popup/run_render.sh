#!/bin/bash
cd "$(dirname "$0")"; rm -f ALLDONE; mkdir -p logs out1080; CH=40
seq 0 $((CH-1)) | xargs -P 4 -I{} sh -c 'W=1080 H=1920 SAMPLES=5 OUTDIR=out1080 node render.js video {} '$CH' 0 2640 > logs/w{}.log 2>&1'
touch ALLDONE
