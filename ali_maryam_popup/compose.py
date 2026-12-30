# concat 3D parts, overlay paper subtitles, mux audio (voice + novoice), small copy
import json, subprocess, glob, concurrent.futures as cf
run = lambda a: subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)
open('out1080/list.txt', 'w').write(''.join(f"file '{f.split('/')[-1]}'\n" for f in sorted(glob.glob('out1080/part_*.mp4'))))
run(['-f', 'concat', '-safe', '0', '-i', 'out1080/list.txt', '-c', 'copy', 'out1080/3d.mp4'])
caps = json.load(open('caps.json')); inp = ['-i', 'out1080/3d.mp4']; fc = '[0:v]null[v0];'
for i, c in enumerate(caps):
    d = c['b'] - c['a']; inp += ['-loop', '1', '-framerate', '24', '-t', f'{d:.2f}', '-i', f"caps/{c['f']}.png"]; f = min(.14, d / 4)
    fc += f"[{i+1}:v]format=rgba,fade=in:st=0:d={f}:alpha=1,fade=out:st={d-f:.2f}:d={f}:alpha=1,setpts=PTS+{c['a']}/TB[c{i}];[v{i}][c{i}]overlay=0:'{1560 if c['f']=='v2' else 1385}+26*pow(max(0,1-(t-{c['a']})/0.22),2)':eof_action=pass:enable='between(t,{c['a']},{c['b']})'[v{i+1}];"
run([*inp, '-filter_complex', fc.rstrip(';'), '-map', f'[v{len(caps)}]', '-t', '118', '-r', '24', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', 'out1080/cap.mp4'])
def mux(v): run(['-i', 'out1080/cap.mp4', '-i', f'audio/mix_{v}.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,afade=out:st=117.3:d=0.6', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', '118', '-movflags', '+faststart', f'ali_maryam_popup_v2_{v}.mp4'])
def small(): run(['-i', 'out1080/cap.mp4', '-i', 'audio/mix_voice.wav', '-map', '0:v', '-map', '1:a', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,afade=out:st=117.3:d=0.6', '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-maxrate', '5M', '-bufsize', '10M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-t', '118', '-movflags', '+faststart', 'ali_maryam_popup_v2_small.mp4'])
with cf.ThreadPoolExecutor(3) as ex: [x.result() for x in [ex.submit(mux, 'voice'), ex.submit(mux, 'novoice'), ex.submit(small)]]
