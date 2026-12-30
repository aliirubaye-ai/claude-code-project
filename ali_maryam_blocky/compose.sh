#!/bin/bash
# Final assembly: 3D parts -> upscale -> crossfade into real footage -> title -> audio
set -e
cd "$(dirname "$0")"
REAL=/root/.claude/uploads/c3038306-645f-51b5-b57c-b2f098c7f06c/f0236e3d-telegram_video.mp4
(cd out1080 && ls part_*.mp4) | sort | sed "s/^/file '/; s/$/'/" > out1080/list.txt
ffmpeg -v error -y -f concat -safe 0 -i out1080/list.txt -c copy out1080/3d.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 out1080/3d.mp4
OFF=103.9   # 3D -> real crossfade start (real footage from 6.6 s)
for V in voice novoice; do
  ffmpeg -v error -y -i out1080/3d.mp4 -ss 6.6 -t 6.1 -i "$REAL" -loop 1 -t 3.6 -i title.png -i audio/mix_$V.wav -filter_complex "
    [0:v]scale=1080:1920:flags=lanczos,setsar=1,fps=24,format=yuv420p[a];
    [1:v]scale=1080:1920:flags=lanczos,setsar=1,fps=24,eq=saturation=1.05,format=yuv420p[b];
    [a][b]xfade=transition=fade:duration=0.8:offset=$OFF[x];
    [2:v]format=rgba,fade=in:st=0:d=1.1:alpha=1,setpts=PTS+106.4/TB[t];
    [x][t]overlay=0:0:eof_action=pass,fade=out:st=109.5:d=0.5[v];
    [3:a]loudnorm=I=-14:TP=-1.5:LRA=11,afade=out:st=109.4:d=0.6[au]" \
    -map "[v]" -map "[au]" -t 110 -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -r 24 -c:a aac -b:a 192k -ar 48000 -movflags +faststart \
    ali_maryam_blocky_$V.mp4
  echo built ali_maryam_blocky_$V.mp4
done
# smaller copy for sharing (messaging apps / quick preview)
ffmpeg -v error -y -i ali_maryam_blocky_voice.mp4 -c:v libx264 -preset slow -crf 24 -maxrate 6M -bufsize 12M -pix_fmt yuv420p -c:a copy -movflags +faststart ali_maryam_blocky_voice_small.mp4
echo built ali_maryam_blocky_voice_small.mp4
