#!/bin/bash
# sheet.sh cols out files...
c=$1; o=$2; shift 2; n=$#; r=$(( (n+c-1)/c )); i=0; a=""; for f in "$@"; do a="$a -i $f"; done
f=""; l=""; for ((i=0;i<n;i++)); do f="$f[$i:v]setsar=1,scale=${SW:-480}:-2[v$i];"; l="$l[v$i]"; done
lay=""; for ((i=0;i<n;i++)); do x=$((i%c*${SW:-480})); y=$((i/c*${SW:-480}*16/9/2*2)); lay="$lay${lay:+|}${x}_${y}"; done
ffmpeg -v error -y $a -filter_complex "$f${l}xstack=inputs=$n:layout=$lay:fill=black" -frames:v 1 $o
