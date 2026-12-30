import json, subprocess, glob, concurrent.futures as cf
KE=146.8; DUR=150.6; X=.45
run=lambda a: (lambda r: r.returncode==0 or (print(r.stderr[:700]),exit(1)))(subprocess.run(['ffmpeg','-v','error','-y',*a],capture_output=True,text=True))
fs=sorted(glob.glob('out1080/part_*.mp4')); assert len(fs)==31,len(fs)
open('out1080/list.txt','w').write(''.join(f"file '{f.split('/')[-1]}'\n" for f in fs))
run(['-f','concat','-safe','0','-i','out1080/list.txt','-c','copy','out1080/3d.mp4'])
caps=json.load(open('caps.json'))
def seg(cap): # cap=True: with labels
    inp=['-i','out1080/3d.mp4','-i','real_slow.mp4']; fc=f"[0:v]fps=24,setsar=1,format=yuv420p,trim=0:{KE+.3},setpts=PTS-STARTPTS,settb=1/24[a];[1:v]fps=24,setsar=1,format=yuv420p,trim=0:{DUR-KE+X-.3},setpts=PTS-STARTPTS,settb=1/24[r];[a][r]xfade=transition=fade:duration={X}:offset={KE+.3-X},fade=t=out:st={DUR-.9}:d=0.85[v0];"; n=0
    if cap:
        for i,c in enumerate(caps):
            d=c['b']-c['a']; inp+=['-loop','1','-framerate','24','-t',f'{d:.2f}','-i',f"caps/{c['f']}.png"]; f=min(.14,d/4); n=i+1
            fc+=f"[{i+2}:v]format=rgba,fade=in:st=0:d={f}:alpha=1,fade=out:st={d-f:.2f}:d={f}:alpha=1,setpts=PTS+{c['a']}/TB[c{i}];[v{i}][c{i}]overlay=0:'1400+26*pow(max(0,1-(t-{c['a']})/0.22),2)':eof_action=pass:enable='between(t,{c['a']},{c['b']})'[v{i+1}];"
    o='out1080/cap.mp4' if cap else 'out1080/clean.mp4'
    run([*inp,'-filter_complex',fc.rstrip(';'),'-map',f'[v{n}]','-t',str(DUR),'-r','24','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p',o])
with cf.ThreadPoolExecutor(2) as ex: list(ex.map(seg,[True,False]))
A=['-af',f'loudnorm=I=-14:TP=-1.5:LRA=11,afade=out:st={DUR-.7}:d=0.65','-c:a','aac','-ar','48000','-t',str(DUR),'-movflags','+faststart']
def mux(j): v,a,o=j; run(['-i',f'out1080/{v}.mp4','-i',f'audio/mix_{a}.wav','-map','0:v','-map','1:a','-c:v','copy','-b:a','192k',*A,o])
def small(_): run(['-i','out1080/cap.mp4','-i','audio/mix_voice.wav','-map','0:v','-map','1:a','-c:v','libx264','-preset','medium','-b:v','3300k','-maxrate','5M','-bufsize','8M','-pix_fmt','yuv420p','-b:a','160k',*A,'ali_maryam_knit_small.mp4'])
with cf.ThreadPoolExecutor(3) as ex: [f.result() for f in [ex.submit(mux,('cap','voice','ali_maryam_knit.mp4')),ex.submit(mux,('clean','voice','ali_maryam_knit_nocaptions.mp4')),ex.submit(mux,('clean','novoice','ali_maryam_knit_novoice.mp4')),ex.submit(small,0)]]
