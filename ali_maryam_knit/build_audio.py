# soundtrack: dialogue, wool-world foley, dramatic-romantic score, silences where the script asks for them
import numpy as np, subprocess, json, os, re
SR=48000; TL=json.load(open('timeline.json')); C={c['file']:c for c in TL['cues']}; DUR=float(os.environ.get('DUR',150.6)); N=int(SR*DUR); D='../ali_maryam_popup/audio'; rng=np.random.default_rng(11)
src=open('../ali_maryam_popup/build_audio.py').read()
def grab(*names):
    out=''
    for n in names: m=re.search(r'^def '+n+r'\(.*?(?=^\S)',src,re.S|re.M); out+=m.group(0)+'\n'
    return out
exec(grab('load','T','fade','place','lp','bp','env_rms','mf','noise'))
sfx=np.zeros((N,2)); music=np.zeros((N,2)); voice=np.zeros((N,2))
exec(grab('sf','bed','whoosh','room','birds','piano','bell','strings','pizz','timp','swell','reverb','crackle'))
for c in TL['cues']: place(voice,np.load(f"audio/lines/{c['file']}.npy").astype(float)*(1.05 if c['who']=='mar' else 1),c['t'],1,{'ali':-.12,'mar':.12,'dad':.1}[c['who']])
nz=lambda a:a/(np.max(np.abs(a))+1e-9)
def soft(t,g=.12,pan=0,f=140):  # felted thump: things put down on wool
    m=T(.22); tt=np.arange(m)/SR; place(sfx,(np.sin(2*np.pi*f*np.exp(-tt*6)*tt)*np.exp(-tt*26)+.5*lp(noise(m),900)*np.exp(-tt*45))*g,t,pan=pan)
def knit(t0,t1,g=.06,rate=22): # needles + yarn running while a picture is re-knitted
    t=t0; n=T(t1-t0); x=bp(noise(n),900,5200)*(.6+.4*np.sin(np.arange(n)/SR*2*np.pi*rate/2)); place(sfx,fade(nz(x)*g*.5,.15,.25),t0)
    while t<t1:
        m=T(.05); tt=np.arange(m)/SR; f=rng.uniform(1700,2600); place(sfx,(np.sin(2*np.pi*f*tt)+.5*np.sin(2*np.pi*f*2.4*tt))*np.exp(-tt*95)*g,t,pan=rng.uniform(-.5,.5)); t+=1/rate*rng.uniform(.7,1.3)
def roll(t0,t1,g=.1):
    n=T(t1-t0); k=np.linspace(0,1,n); x=lp(noise(n),420)*(.55+.45*np.sin(2*np.pi*np.cumsum(9*(1-k*.6))/SR))*np.sin(np.pi*k)**.5; place(sfx,nz(x)*g,t0)
def click(t,g=.12):
    m=T(.05); tt=np.arange(m)/SR; place(sfx,np.sin(2*np.pi*2100*tt)*np.exp(-tt*140)*g+bp(noise(m),1500,6000)*np.exp(-tt*170)*g*.4,t)
bed('office',0,53.6,.3); bed('office',116.9,120,.25); bed('office',121,124.3,.3); bed('office',125.5,140.8,.24,3)
click(6.86); click(15.05); sf('ac',15.1,.55,dur=4.2,fi=.2,fo=.6); sf('ac',125.4,.4,dur=1.4,fi=.05,fo=.4)
roll(16.2,17.25); soft(17.25,.14,.2); soft(25.0,.1,.2); roll(24.0,25.2,.05); sf('pkg',36.05,.28); soft(36.25,.06); soft(42.35,.1); sf('glass',42.32,.8)
for i in range(9): soft(43.0+i*.145,.09,0,110+20*(i%2))
soft(44.85,.12); soft(46.0,.06); sf('pencil',28.1,.5,dur=1.2); sf('pencil',45.6,.4,dur=1.2,tr=1)
knit(54.7,56.4); sf('tea',56.2,.35,dur=9,fi=.6,fo=1.5); room(56.2,91.8,.008); sf('glass',76.4,.35)
def ring(t):
    n=T(1.05); tt=np.arange(n)/SR; f=np.where((tt*16).astype(int)%2==0,880,1108); y=np.sin(2*np.pi*np.cumsum(f)/SR)+.3*np.sin(4*np.pi*np.cumsum(f)/SR); place(sfx,fade(lp(y,2400),.02,.25)*.05,t)
ring(81.15)   # one ring only
knit(91.75,93.1); sf('corridor',92.6,.4,dur=6.5,fi=.6,fo=1.2); sf('corridor',101.0,.4,dur=4.2,fi=.4,fo=.5); roll(96.95,98.15); soft(98.15,.14,.2); roll(124.4,125.2,.08); soft(125.25,.14,.2)
for t0 in np.arange(102.7,105.1,.31): soft(t0,.028,rng.uniform(-.5,.5),160)
for t0 in (105.45,107.35): sf('zip',t0,.0); whoosh(t0-.1,.6,.09); soft(t0+.5,.1)
birds(105.2,112.2,.018,.8)
n=T(3.4); k=np.linspace(0,1,n); eng=lp(np.cumsum(noise(n))*.02,220); eng-=lp(eng,40); place(sfx,fade(nz(eng)*(1-k*.75)*.11,.3,.8),108.95); whoosh(108.95,.9,.1)
knit(115.3,116.65); knit(119.7,120.55); knit(138.35,140.1,.04,26); whoosh(140.2,1.3,.12,True); soft(133.4,.1)
for t0 in (0.05,): knit(t0,.5,.04)
def laugh(name,t,g,tr=0,dur=1.6): a=load(f'{D}/{name}.mp3')[T(tr):T(tr+dur)]; a=a/(np.sqrt(np.mean(a[np.abs(a)>.02]**2))+1e-9)*.1*g; place(sfx,fade(a,.02,.35),t,1,.12)
laugh('m2',17.85,.75); laugh('m2',32.5,.4,.2,1.1)
# ---------------- score: 72 bpm feel, bars follow the scenes
CH={'D':[38,62,66,69],'A':[45,61,64,69],'Ac':[37,61,64,69],'Bm':[35,62,66,71],'G':[43,62,67,71],'Em':[40,59,64,67],'F#':[42,61,66,70],'Df':[42,62,66,69],'Gm':[43,62,67,70]}
# (start,end,style,chords) – chords share the span equally
SEG=[(.4,6.8,'light',['D','G','Em','A']),(6.9,14.0,'light',['Bm','G','Em','A']),(14.0,19.2,'warm',['D','Df','G','A']),
(19.2,28,'warm',['D','A','Bm','G']),(28,37.7,'warm',['G','D','Em','A','Bm','G']),(37.8,46,'tender',['Bm','G','Em','F#']),(46,53.2,'tender',['Bm','G','D','A']),(53.3,61.0,'swellup',['G','A','Bm','G']),
(61.1,69.9,'susp',['Em','G','Em','F#']),(77.0,80.9,'myst',['Bm','Em']),(82.4,85.0,'myst',['Em']),(85.4,89.0,'susp',['G','F#']),(89.1,94.8,'mem',['D','G','Em','A']),(94.8,98.2,'mem',['Bm','G']),
(100.3,102.5,'love',['D']),(102.5,108.9,'mem2',['G','D','Em','A']),(108.9,116.9,'grief',['Bm','G','Em','F#']),(117,121,'myst',['Bm','G']),(121,126.6,'grief',['Em','A','F#']),
(126.7,134.4,'tender',['D','Bm','G','A']),(134.5,141.3,'love',['Bm','G','Em','A']),(141.4,DUR-.2,'fin',['D','A','Bm','G','D'])]
MEL={'light':[78,76,74,73,71,74,76,73],'warm':[78,76,74,71,74,79,78,76],'tender':[78,74,79,78,76,74,73,71],'swellup':[74,79,81,83],'mem':[81,78,83,79,78,76],'mem2':[78,81,83,86,85,81],'grief':[78,79,78,74,76,73],'love':[78,83,86,85,83,81],'fin':[86,85,83,81,83,86,90,88,86]}
for t0,t1,st,cs in SEG:
    hb=(t1-t0)/len(cs); beat=hb/max(2,round(hb/.42)); big={'light':.35,'warm':.7,'tender':.8,'swellup':1.0,'susp':.75,'myst':.6,'mem':.75,'mem2':.95,'grief':1.4,'love':1.4,'fin':1.55}[st]
    for ci,cn in enumerate(cs):
        th=t0+ci*hb; bass,up=CH[cn][0],CH[cn][1:]
        for k,m in enumerate(up): strings(m,th,hb,.026*big,(-.4,0,.4)[k],att=.45,bright=1500 if st in('tender','myst','susp','mem') else 2200)
        strings(bass+12,th,hb,.034*big,.25,att=.3,bright=900)
        if st in('grief','love','fin'): strings(bass,th,hb,.04*big,.1,att=.2,bright=600,sect=2); strings(up[1]+12,th,hb,.012*big,-.3)
        nb=int(round(hb/beat)); arp=[bass+12,up[0],up[2],up[1]+12,up[0]+12,up[1]+12,up[2],up[0]]
        for k in range(nb):
            tk=th+k*beat
            if st=='light': pizz(arp[k%4],tk,.055,-.2+.1*(k%4))
            elif st in('warm','grief','love','fin','swellup','mem2'): piano(arp[k%8],tk,1.3,.036*(1.2 if st in('love','fin') else 1),.3*np.sin(k))
            elif st in('tender','mem') and k%2==0: piano(arp[(k//2)%4]+12*(k%4>0),tk,1.6,.03,.25)
            elif st=='susp': [strings(up[j%2],tk+j*beat/2,beat*.35,.009*(1+.35*ci),-.3+.6*(j%2),att=.03,vib=0,sect=2) for j in range(2)]
        if st not in('light',): piano(bass+(0 if big>.9 else 12),th,3,.06)
    mel=MEL.get(st)
    if mel:
        d=(t1-t0)/len(mel)
        for i,m in enumerate(mel):
            tm=t0+i*d
            if st in('light','warm','swellup'): piano(m,tm,d,.07,-.1)
            if st=='swellup': strings(m,tm,d,.04,-.2,att=.12)
            if st=='tender': strings(m-12,tm,d,.06,.15,att=.14,bright=1700,sect=2)
            if st in('mem','mem2'): bell(m+12,tm,.05,.2); strings(m,tm,d,.032*big*1.2,-.2,att=.15)
            if st in('grief','love','fin'): strings(m,tm,d,.066,-.25,att=.1,bright=3400,sect=4); strings(m-12,tm,d,.05,.2,att=.1,bright=2200); piano(m,tm,d,.05,-.1)
piano(35,80.0,3,.05); bell(90,100.35,.07); [piano(m,100.3+k*.08,2,.05) for k,m in enumerate([50,62,66,69,74])]; swell(106.9,108.95,.02); timp(35,108.95,.18); swell(139.2,141.4,.05); timp(38,141.45,.3); timp(45,145.2,.12); swell(144.7,146.7,.035); timp(38,146.7,.26); [piano(m,DUR-3.4+k*.12,4,.06) for k,m in enumerate([38,50,57,62,66,74,78,86])]; strings(62,DUR-3.4,2.6,.05); strings(74,DUR-3.4,2.6,.05)
music=reverb(music,2.6,.45); sfx_r=reverb(sfx,.6,.08); t=np.arange(N)/SR
def curve(p): xs,ys=zip(*p); return np.interp(t,xs,ys)
# music stops dead on «بالبيّاع» and stays out until after the question; again for the single ring and the beat before «هاي مريم»
mg=curve([(0,.8),(14,.9),(37,.9),(53,1),(69.4,1),(70.05,.9),(70.75,0),(76.9,0),(77.4,1),(80.6,.8),(81.05,0),(82.4,0),(82.9,1),(98.0,1),(98.6,0),(100.2,0),(100.32,1),(117,1.1),(141,1.1),(DUR-1.6,1.1),(DUR,0)])
sg=curve([(0,1),(69.9,1),(70.8,.35),(76.8,.35),(77.4,1),(140.6,1),(141.6,.25),(DUR-1.2,.0),(DUR,0)])
v=np.abs(voice).max(axis=1); k=T(.25); v=np.convolve(v,np.ones(k)/k,'same'); d=1-.5*np.clip(v/.03,0,1); auto=np.ones(N)
for c in TL['cues']:
    s,e=T(c['t0']),T(c['t1']); rv=np.sqrt(np.mean(voice[s:e]**2)); rs=np.sqrt(np.mean((sfx_r[s:e]*.9)**2)); rm=np.sqrt(np.mean((music[s:e]*(mg*d)[s:e,None])**2))+1e-9
    g=min(1,np.sqrt(max((rv*10**(-11.5/20))**2-rs**2,(rm*.25)**2))/rm); s0,e0=max(0,s-T(.35)),min(N,e+T(.7)); w=np.ones(e0-s0); w[:s-s0]=np.linspace(0,1,s-s0); w[e-s0:]=np.linspace(1,0,e0-e); auto[s0:e0]=np.minimum(auto[s0:e0],1-(1-g)*w)
bedm=sfx_r*sg[:,None]*.9+music*(mg*d*auto)[:,None]
print('SNR',{c['file']:round(float(20*np.log10(np.sqrt(np.mean(voice[T(c['t0']):T(c['t1'])]**2))/np.sqrt(np.mean(bedm[T(c['t0']):T(c['t1'])]**2))))) for c in TL['cues']})
def master(x): x=x-x.mean(0); pk=np.abs(x).max(); return np.tanh(x/pk*1.15)/np.tanh(1.15)*.89
def write(p,x): subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','pcm_s16le',p],input=x.astype(np.float32).tobytes())
A=master(voice+bedm); write('audio/mix_voice.wav',A); write('audio/mix_novoice.wav',master(sfx_r*sg[:,None]*.9+music*mg[:,None]))
r=[round(float(20*np.log10(np.sqrt(np.mean(A[T(a):T(a+1)]**2))+1e-9))) for a in range(int(DUR))]; print('RMS/s',r)
