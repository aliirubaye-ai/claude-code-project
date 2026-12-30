#!/bin/bash
# full render: 28 chunks of 64 frames over 4 workers; finished chunks are skipped on re-run
mkdir -p out1080; one(){ f=$(printf "out1080/part_%05d.mp4" $1); [ -f out1080/ok_$1 ] && exit 0; e=$(( $1+64 > 1767 ? 1767 : $1+64 )); SAMPLES=5 W=1080 H=1920 OUTDIR=out1080 node render.js video 0 1 $1 $e 2>&1 | grep -v Driver && [ -s $f ] && touch out1080/ok_$1; }; export -f one
seq 0 64 1766 | xargs -P 4 -I{} bash -c 'one {}'; ls out1080/ok_* | wc -l
