# audio-driven timeline: line starts, per-word times, lip envelopes -> timeline.json + audio/lines/*.wav
import json, subprocess, numpy as np, os
SR=48000; D='audio'; os.makedirs(D+'/lines',exist_ok=True); W=json.load(open('words.json'))
W['s16']={'w':[{'text':'إي،','start':.08,'end':.56},{'text':'فَلاح…','start':.72,'end':1.56},{'text':'ليش؟','start':1.76,'end':2.56}]}
W['s25']={'w':[dict(text=a,start=b,end=c) for a,b,c in [('آني',.085,.325),('رحت',.405,.645),('أعرّف',.685,1.085),('أهلي',1.125,1.365),('عليچ…',1.445,2.325),('طلعوا',2.645,3.045),('همّه',3.165,3.392),('اللي',3.418,3.525),('ذكّروني',3.605,4.165),('بيچ.',4.245,4.885)]]}
# file, speaker, gap before (s), tempo
L=[('s01','mar',.55,1.08),('s02','ali',1.15,1.0),('n1','mar',.25,1),('s04','ali',.45,1.02),('s03','mar',.22,1),('s05','ali',.5,1.02),
 ('s06','mar',3.3,1.15),('s07','mar',.3,1.1),('s08','mar',.45,1.1),('s09','ali',.75,1.06),('s10','ali',.55,1.08),('s11','ali',.65,1.16),
 ('s12','dad',1.75,1.04),('s13','ali',.85,1),('s14','dad',.3,1),('s15','ali',1.7,1.04),('s16','mar',.75,1),('s17','dad',1.05,1.06),('s18','dad',.75,1.03),('s19','dad',1.55,1),
 ('s20','mar',1.3,1.08),('s21','mar',.35,1.1),('s22','mar',.35,1.1),('s23','ali',.75,1.03),('s24','mar',.3,1.03),('s25','ali',.55,1.03)]
def load(p,f=None):
    a=subprocess.run(['ffmpeg','-v','error','-i',p]+(['-af',f] if f else [])+['-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout; return np.frombuffer(a,np.float32).astype(float)
def env(a,h=SR//100): n=len(a)//h; return np.sqrt((a[:n*h].reshape(n,h)**2).mean(1))
t=0; cues=[]; env_={}; END=11.6
for f,who,gap,tp in L:
    src=f'{D}/{f}.mp3' if f!='n1' else '../ali_maryam_popup/audio/n1.mp3'; raw=load(src)
    if f=='n1': e=env(raw); on=np.where(e>e.max()*.12)[0]; ws=[{'text':'إي.','start':on[0]/100,'end':on[-1]/100}]
    else: ws=[w for w in W[f]['w'] if any('\u0600'<=c<='\u06ff' for c in w['text'])]
    a0=max(0,ws[0]['start']-.05); a1=min(len(raw)/SR,ws[-1]['end']+.12)
    a=load(src,f'atrim={a0}:{a1},asetpts=PTS-STARTPTS,atempo={tp}')
    a=a/(np.sqrt(np.mean(a[np.abs(a)>.02]**2))+1e-9)*.11; n=int(.02*SR); a[:n]*=np.linspace(0,1,n); n=int(.08*SR); a[-n:]*=np.linspace(1,0,n)
    np.save(f'{D}/lines/{f}.npy',a.astype(np.float32)); t+=gap; m=lambda x:round(t+(x-a0)/tp,3)
    cues.append(dict(file=f,who=who,t=round(t,3),t0=m(ws[0]['start']),t1=m(ws[-1]['end']),w=[[w['text'],m(w['start']),m(w['end'])] for w in ws])); e=env(a); env_[f]=(t,e); t+=len(a)/SR
DUR=round((t+1.3+END)*12)/12; lip={k:np.zeros(int(DUR*100)+5) for k in('ali','mar','dad')}
for c in cues:
    s,e=env_[c['file']]; e=np.clip(e/(np.percentile(e[e>.01],92)+1e-9),0,1.1); i=int(s*100); lip[c['who']][i:i+len(e)]=e
for k,x in lip.items():
    y=np.zeros_like(x); a=0
    for i,v in enumerate(x): a+=(v-a)*(.6 if v>a else .35); y[i]=a
    lip[k]=[round(float(v),2) for v in np.clip(y,0,1)**.85]
json.dump(dict(dur=DUR,cues=cues,lip=lip),open('timeline.json','w'),ensure_ascii=False); print(DUR); print('\n'.join(f"{c['file']} {c['t0']:.2f}-{c['t1']:.2f} "+' '.join(f'{w[0]}{w[1]:.1f}' for w in c['w']) for c in cues))
