#!/bin/bash
# t.sh <samples> <w> <h> <cols> <times...> : parallel test stills -> contact sheet
S=$1 W=$2 H=$3 C=$4; shift 4; A=($@); rm -f test/g_*.jpg; for k in 0 1 2 3; do L=(); for ((i=k;i<${#A[@]};i+=4)); do L+=(${A[i]}); done; [ ${#L[@]} -gt 0 ] && SAMPLES=$S W=$W H=$H OUT=test timeout 110 node render.js times ${L[@]} 2>&1 | cut -c1-600 & done; wait
I=(); for t in ${A[@]}; do I+=(-i test/g_$t.jpg); done; n=${#A[@]}; R=$(( (n+C-1)/C )); D=/tmp/claude-0/s/249174689898/scratchpad; rm -rf $D/seq; mkdir -p $D/seq; j=0; for t in ${A[@]}; do cp test/g_$t.jpg $D/seq/$(printf %03d $j).jpg; j=$((j+1)); done
ffmpeg -v error -y -i $D/seq/%03d.jpg -vf "scale=${SW:-400}:-1,tile=${C}x$R" -frames:v 1 $D/k.jpg
