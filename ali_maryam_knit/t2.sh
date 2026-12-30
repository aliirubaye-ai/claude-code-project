#!/bin/bash
# t.sh <samples> <w> <h> <cols> <times...> : parallel test stills -> contact sheet
S=$1 W=$2 H=$3 C=$4; shift 4; rm -rf test2; mkdir test2; A=($@); for k in 0 1 2 3; do L=(); for ((i=k;i<${#A[@]};i+=4)); do L+=(${A[i]}); done; [ ${#L[@]} -gt 0 ] && SAMPLES=$S W=$W H=$H OUT=test2 timeout 105 node render.js times ${L[@]} 2>&1 | grep -v Driver | cut -c1-900 & done; wait
cd test2; F=(); for t in ${A[@]}; do [ -f g_$t.jpg ] && F+=(g_$t.jpg); done; SW=${SW:-420} ../sheet.sh $C /tmp/claude-0/s/249174689898/scratchpad/k2.jpg ${F[@]}
