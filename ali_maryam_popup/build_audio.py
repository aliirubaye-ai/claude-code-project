# Builds the reel soundtrack: dialogue placement, SFX, procedural music & ambiences, real-footage audio.
# Outputs: audio/mix_voice.wav, audio/mix_novoice.wav, timeline.json (lip-sync envelopes)
import numpy as np, subprocess, json, os
SR = 48000; DUR = 118.0; N = int(SR * DUR)
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'audio')
REAL = '/root/.claude/uploads/c3038306-645f-51b5-b57c-b2f098c7f06c/f0236e3d-telegram_video.mp4'
REAL_OFF = 97.3           # global = real + REAL_OFF (real 6.6 s -> 103.9)
rng = np.random.default_rng(7)

def load(path, ch=1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    a = np.frombuffer(raw, np.float32).astype(np.float64)
    return a.reshape(-1, ch) if ch > 1 else a
def T(t): return int(round(t * SR))
def fade(a, fi=0.01, fo=0.05):
    a = a.copy(); n = len(a); i = min(n, T(fi)); o = min(n, T(fo))
    sh = (-1, 1) if a.ndim > 1 else (-1,)
    if i: a[:i] *= np.linspace(0, 1, i).reshape(sh)
    if o: a[n - o:] *= np.linspace(1, 0, o).reshape(sh)
    return a
def place(bus, a, t, g=1.0, pan=0.0):
    s = T(t); a = a * g
    if s < 0: a = a[-s:]; s = 0
    e = min(N, s + len(a)); a = a[:e - s]
    if a.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        bus[s:e, 0] += a * l * 1.414; bus[s:e, 1] += a * r * 1.414
    else: bus[s:e] += a
def lp(x, fc):  # one-pole lowpass (vectorised via FFT filter)
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(x.shape[0], 1 / SR)
    H = 1 / np.sqrt(1 + (f / fc) ** 4)
    return np.fft.irfft(X * (H[:, None] if x.ndim > 1 else H), n=x.shape[0], axis=0)
def bp(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    H = 1 / np.sqrt(1 + (f / hi) ** 4) * (1 - 1 / np.sqrt(1 + (f / lo) ** 4))
    return np.fft.irfft(X * H, n=len(x))
def env_rms(a, hop=SR // 100):
    n = len(a) // hop; return np.sqrt(np.mean(a[:n * hop].reshape(n, hop) ** 2, axis=1))

# ------------------------------------------------------------------ dialogue
# (file, speaker, clip_start_global, trim_start, gain)
LINES = [
    ('v1', 'vo', 0.35, 0.0, 1.15),   # VO: بـ2006… بنية صغيرة ودّعت بغداد من هالشباك
    ('d1', 'ali', 6.50, 0.0, 1.0),   # تحبين الأكل؟
    ('n1', 'mar', 7.75, 0.0, 1.0),   # إي.
    ('d2', 'ali', 8.35, 0.0, 1.0),   # وتحبين السبلت؟
    ('n2', 'mar', 9.75, 0.0, 1.0),   # إي… ليش؟
    ('a2', 'ali', 11.15, 0.0, 1.0),  # خلص، إحنا أصدقاء
    ('m2', 'mar', 12.90, 0.0, 0.9),  # laugh
    ('v2', 'vo', 15.70, 0.0, 0.95),  # VO: هيچ بدت. صداقة بشرطين
    ('v3', 'vo', 26.45, 0.0, 0.95),  # VO: الدوام يخلص الساعة أربعة… بس إحنا ما چنا نخلص
    ('n3', 'mar', 32.20, 0.0, 1.0),  # هم أمّك دازّتلي أكل؟
    ('d4', 'vo', 34.55, 0.0, 0.95),  # VO: أمّي چانت دائماً تدزّلها أكل
    ('v4', 'vo', 45.90, 0.0, 0.95),  # VO: ما طلبت شي… بس هي انتبهت
    ('m3', 'mar', 51.30, 0.0, 1.0),  # هذا أبوك؟
    ('a3', 'ali', 51.38, 1.15, 1.0), # إي
    ('n4', 'mar', 53.20, 0.0, 1.15),  # آني أعرفه… والله شايفته. بس وين؟
    ('k1', 'mom', 56.70, 0.0, 1.0),  # البنية أهلها من بغداد… بس انتقلوا لمدينة ثانية من زمان
    ('g1', 'dad', 61.00, 0.0, 1.0),  # اسم أبوها… فلاح؟
    ('d5', 'ali', 64.00, 0.0, 1.0),  # … شلون عرفت؟
    ('g2', 'dad', 65.05, 0.0, 1.0),  # فلاح صاحبي. چنا سوا بالمركز الصحي
    ('n5', 'mar', 68.42, 0.0, 1.0),  # إي… اسم أبويه فلاح
    ('g3', 'dadvo', 79.80, 0.0, 0.95), # VO الأب: چانوا يجونا… وإنتو تلعبون سوا على هالزولية
    ('g4', 'dadvo', 84.80, 0.0, 0.95), # VO الأب: وبـ2006… طلعوا
    ('v5', 'vo', 88.60, 0.0, 0.95),  # VO: البنية اللي بالشباك… چانت مريم
    ('n6', 'mar', 94.60, 0.0, 1.45),  # (همس) يعني إحنا أصدقاء… من قبل السبلت
    ('a5', 'ali', 98.30, 0.0, 1.0),  # بس بعدنا أصدقاء؟
    ('m6', 'mar', 100.40, 0.0, 1.3), # إي… بس هالمرة بنفس البيت
]
voice = np.zeros((N, 2)); lip = {k: np.zeros(int(DUR * 100)) for k in ('ali', 'mar', 'dad', 'mom', 'vo', 'dadvo')}
cues = []
for f, spk, t, tr, g in LINES:
    a = load(f'{D}/{f}.mp3')[T(tr):]
    if f == 'm2': a = fade(a[:T(2.25)], 0.0, 0.35)
    a = a / (np.sqrt(np.mean(a[np.abs(a) > 0.02] ** 2)) + 1e-9) * 0.11 * g  # level-match speech
    a = fade(a, 0.02, 0.08)
    place(voice, a, t + tr, 1.0, {'ali': -0.12, 'mar': 0.12, 'dad': 0.15, 'mom': -0.1, 'vo': 0.0, 'dadvo': 0.05}[spk])
    e = env_rms(a); e = e / (np.percentile(e[e > 0.01], 95) + 1e-9) if (e > 0.01).any() else e
    s = int(round((t + tr) * 100)); n = min(len(e), len(lip[spk]) - s); lip[spk][s:s + n] = np.maximum(lip[spk][s:s + n], e[:n])
    on = np.where(e > 0.12)[0]; cues.append({'file': f, 'who': spk, 't0': round(t + tr + on[0] / 100, 2), 't1': round(t + tr + on[-1] / 100, 2)})
for k in lip:  # smooth & shape for the mouth
    x = np.clip(lip[k], 0, 1.2); y = np.zeros_like(x); a_ = 0
    for i, v in enumerate(x): a_ += (v - a_) * (0.55 if v > a_ else 0.3); y[i] = a_
    lip[k] = np.clip(y, 0, 1) ** 0.8

# ------------------------------------------------------------------ SFX
sfx = np.zeros((N, 2))
def sf(name, t, g=1.0, tr=0.0, dur=None, pan=0.0, fi=0.01, fo=0.3):
    a = load(f'{D}/{name}.mp3')[T(tr):]
    if dur: a = a[:T(dur)]
    place(sfx, fade(a, fi, fo), t, g, pan)
def bed(name, t0, t1, g, tr=0.0):  # loop an ambience across [t0,t1] with crossfades
    a = load(f'{D}/{name}.mp3')[T(tr):]; L = len(a); t = t0
    while t < t1:
        seg = a[:min(L, T(t1 - t + 1.0))]; place(sfx, fade(seg, 1.0, 1.0), t, g); t += L / SR - 1.0
sf('ac', 4.0, 0.6, dur=6.5, fi=0.3, fo=1.5)                 # AC over the childhood window -> match cut to the office
bed('office', 5.4, 48.8, 0.45); bed('office', 48.4, 56.6, 0.3, tr=5); bed('office', 91.4, 98.3, 0.4, tr=8)
sf('pencil', 19.0, 1.6, dur=3.6, fi=0.3, fo=0.6)          # Ali taking notes
sf('pkg', 31.75, 0.9)                                       # package set down
sf('glass', 42.32, 1.0)                                    # glass on desk
sf('tea', 56.4, 0.35, dur=12.0, fi=1.0, fo=1.5); sf('tea', 79.3, 0.7, tr=0.0, dur=5.0, fi=0.3, fo=0.8)
sf('corridor', 75.6, 0.55, dur=4.0, fi=0.5, fo=0.6)
sf('zip', 85.35, 0.8, tr=1.25, dur=3.1, fo=0.2)
sf('ac', 90.0, 0.6, dur=3.2, fi=0.8, fo=0.4)               # AC sound over the last frame before the match cut
sf('ac', 92.4, 0.3, tr=1.5, dur=5.6, fi=0.6, fo=1.2)       # hum continues in the office
for t0, d in [(6.35, 2.4), (92.5, 2.1), (95.0, 1.6), (100.4, 2.3)]:   # pencil scratch for the sketch line
    sf('pencil', t0, 1.2, tr=2.0 + t0 % 5, dur=d, fi=0.2, fo=0.4)

def noise(n): return rng.standard_normal(n)
def whoosh(t, d=0.6, g=0.25, rev=False):
    n = T(d); x = noise(n); k = np.linspace(0, 1, n); env = np.sin(np.pi * k) ** 2
    if rev: env = k ** 3 * (k < 0.97) + (k >= 0.97) * (1 - (k - 0.97) / 0.03)
    y = lp(x, 900) * env; place(sfx, y / np.max(np.abs(y)) * g, t)
# paper: page turns, pop-ups, wobble (procedural)
def crackle(n, dens):
    x = np.zeros(n); k = int(dens * n / SR); idx = rng.integers(0, n, k); x[idx] = rng.standard_normal(k) * rng.random(k) ** 2; return x
def page(t, d=1.0, g=0.3):
    n = T(d + .35); k = np.arange(n) / SR / d
    sw = bp(noise(n), 700, 5200) * np.exp(-((k - .45) / .24) ** 2); lowr = lp(noise(n), 260) * np.exp(-((k - .55) / .25) ** 2)
    cr = bp(crackle(n, 900), 900, 7000) * np.clip(np.sin(np.pi * np.clip(k, 0, 1)), 0, 1) ** .7
    th = np.zeros(n); m = T(.18); s0 = T(d * .97); tt = np.arange(m) / SR
    th[s0:s0 + m] = (np.sin(2 * np.pi * 95 * tt) * np.exp(-tt * 38) + .5 * lp(noise(m), 1400) * np.exp(-tt * 60))[:n - s0]
    nz = lambda a: a / (np.max(np.abs(a)) + 1e-9)
    place(sfx, fade(nz(sw) * .55 + nz(lowr) * .35 + nz(cr) * .5 + nz(th) * .55, .02, .1) * g, t, pan=.1)
def pop(t, g=0.13, pan=0.0):
    m = T(.16); tt = np.arange(m) / SR; f = 190 + 260 * np.exp(-tt * 45)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 34) + .7 * bp(noise(m), 1500, 6500) * np.exp(-tt * 55); place(sfx, y * g, t, pan=pan)
EV = json.load(open(os.path.join(os.path.dirname(D), 'events.json')))
for i, (t0, d) in enumerate(EV['turns']): page(t0, d, .42 if i == 0 else .32)
for t0 in EV['pops']: pop(t0)

# procedural ambiences: living room (warm room tone), child room birds, outdoor plaza
def room(t0, t1, g, fc=300):
    n = T(t1 - t0); x = lp(np.cumsum(noise(n)) * 0.02, fc); x -= lp(x, 20); x /= np.std(x) + 1e-9
    place(sfx, fade(x * g, 1.0, 1.0), t0)
def birds(t0, t1, g, dens=0.8, pan=0.5):
    t = t0
    while t < t1:
        t += rng.exponential(1 / dens); k = rng.integers(2, 6); f0 = rng.uniform(2800, 4800)
        for j in range(k):
            d = rng.uniform(0.05, 0.12); n = T(d); tt = np.arange(n) / SR
            f = f0 * (1 + 0.25 * np.sin(np.pi * tt / d) * rng.choice([-1, 1]))
            y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / d) ** 2
            if t + j * 0.13 < t1: place(sfx, y * g * rng.uniform(0.5, 1), t + j * 0.13, pan=rng.uniform(-pan, pan))
room(56.4, 70.7, 0.012); room(79.4, 84.3, 0.012)
room(84.2, 91.6, 0.008); birds(84.3, 91.2, 0.02, 0.6)
room(73.2, 75.9, 0.006)
room(0.0, 5.6, 0.008); birds(0.3, 5.2, 0.02, 0.6)
n = T(7.5); city = bp(noise(n), 150, 900); city /= np.std(city); place(sfx, fade(city * 0.012, 1.0, 1.5), 98.0)
birds(98.3, 104.5, 0.025, 1.0, 0.8)

# ------------------------------------------------------------------ music
BPM = 70; B = 60 / BPM; BAR = 4 * B
def mf(m): return 440 * 2 ** ((m - 69) / 12)
music = np.zeros((N, 2))
def piano(m, t, d=3.0, g=0.1, pan=0.0):
    n = T(d + 1.5); tt = np.arange(n) / SR; f = mf(m); y = np.zeros(n)
    for k in range(1, 8):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        if fk > 12000: break
        y += np.sin(2 * np.pi * fk * tt + k) * (1 / k ** 1.4) * np.exp(-tt * (0.6 + 0.55 * k) * (f / 440) ** 0.3)
    y *= np.minimum(1, tt / 0.004); rel = T(d); y[rel:] *= np.exp(-(tt[rel:] - d) * 6)
    place(music, y * g, t, pan=pan)
def bell(m, t, g=0.05, pan=0.0):
    n = T(2.5); tt = np.arange(n) / SR; f = mf(m)
    y = sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * dcy) for r, a, dcy in [(1, 1, 2.2), (2.76, 0.4, 5), (5.4, 0.2, 9), (2.0, 0.15, 3)])
    place(music, y * np.minimum(1, tt / 0.002) * g, t, pan=pan)
def pad(ms, t0, t1, g=0.02):
    n = T(t1 - t0 + 2.0); tt = np.arange(n) / SR; y = np.zeros((n, 2))
    for m in ms:
        for dt, side in [(-0.11, 0), (0.0, 0), (0.0, 1), (0.13, 1)]:
            f = mf(m) * 2 ** (dt / 12); ph = rng.uniform(0, 6.28)
            y[:, side] += np.sin(2 * np.pi * f * tt + ph) + 0.25 * np.sin(4 * np.pi * f * tt + ph)
    L = t1 - t0; env = np.clip(tt / 1.6, 0, 1) * np.clip((L + 1.6 - tt) / 1.6, 0, 1)
    place(music, lp(y, 1800) * env[:, None] * g / len(ms), t0)

# ---- dramatic / romantic score: piano + string orchestra
def strings(m, t, d, g=0.05, pan=0.0, att=0.22, vib=1.0, bright=2600, sect=3):
    n = T(d + 0.7); tt = np.arange(n) / SR; y = np.zeros((n, 2)); f0 = mf(m)
    for v in range(sect):
        det = (v - (sect - 1) / 2) * 0.055 + rng.uniform(-.015, .015); rate = rng.uniform(4.9, 5.8); dep = 0.0042 * vib * np.clip((tt - .25) / .6, 0, 1)
        ph = 2 * np.pi * np.cumsum(f0 * 2 ** (det / 12) * (1 + dep * np.sin(2 * np.pi * rate * tt + rng.uniform(0, 6)))) / SR + rng.uniform(0, 6)
        x = sum(np.sin(k * ph + k) / k ** 1.05 * (1 / np.sqrt(1 + (k * f0 / bright) ** 4)) for k in range(1, 15) if k * f0 < 11000)
        s = (v / max(1, sect - 1) - .5) * .9 + pan; s = np.clip(s, -1, 1); y[:, 0] += x * np.cos((s + 1) * np.pi / 4); y[:, 1] += x * np.sin((s + 1) * np.pi / 4)
    env = np.clip(tt / att, 0, 1) ** 1.4 * np.clip((d + .55 - tt) / .55, 0, 1) ** 1.3 * (.86 + .14 * np.sin(np.pi * np.clip(tt / d, 0, 1)))
    place(music, y * env[:, None] * g / sect, t)
def pizz(m, t, g=0.05, pan=0.0):
    n = T(.7); tt = np.arange(n) / SR; f = mf(m); y = sum(np.sin(2 * np.pi * f * k * tt) / k ** 1.2 * np.exp(-tt * (5 + 4 * k)) for k in range(1, 8)); place(music, y * np.minimum(1, tt / .003) * g, t, pan=pan)
def timp(m, t, g=0.2):
    n = T(2.6); tt = np.arange(n) / SR; f = mf(m) * (1 + .05 * np.exp(-tt * 30)); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 1.9) + .4 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR) * np.exp(-tt * 3.4) + .25 * lp(noise(n), 500) * np.exp(-tt * 22); place(music, y * np.minimum(1, tt / .003) * g, t)
def swell(t0, t1, g=0.05): # cymbal swell into a downbeat, then ring
    n = T(t1 - t0 + 2.4); tt = np.arange(n) / SR; L = t1 - t0; e = np.where(tt < L, (tt / L) ** 3, np.exp(-(tt - L) * 1.7)); x = bp(noise(n), 3200, 11000); place(music, x / np.std(x) * e * g, t0)
CH = {'D': [38, 62, 66, 69], 'A': [45, 61, 64, 69], 'A/C#': [37, 61, 64, 69], 'Bm': [35, 62, 66, 71], 'G': [43, 62, 67, 71], 'Em': [40, 59, 64, 67], 'F#': [42, 61, 66, 70], 'F#s': [42, 61, 66, 71], 'D/F#': [42, 62, 66, 69]}
SEQ = ['Bm', 'G', 'G A', 'D', 'D/F#', 'G', 'Bm', 'G A', 'D', 'Em A', 'G A', 'Bm', 'Em', 'F#s F#', 'Bm', 'Em F#', 'Bm', 'G', 'Em', 'F#s F#', 'G A', 'Bm A', 'G', 'D A', 'Bm', 'Em F#', 'A D', 'G A', 'Bm G', 'Em A', 'D G', 'G A', 'Bm A', 'D']
#        cold open        light romance           work              care                       mystery             suspense                 memory         farewell       reveal + love theme              finale
STY = ['cold'] * 2 + ['light'] * 2 + ['warm'] * 6 + ['tender'] * 4 + ['myst'] * 2 + ['susp'] * 5 + ['mem'] * 3 + ['grief'] * 2 + ['reveal'] + ['love'] * 6 + ['fin']
THEME = {0: [(0, 78, 1.5), (1.5, 76, .5), (2, 74, 1), (3, 73, 1)], 1: [(0, 71, 3), (3, 74, 1)], 2: [(0, 74, 1), (1, 71, 1), (2, 73, 2)], 3: [(0, 78, 2), (2, 74, 1), (3, 76, 1)],
  4: [(0, 78, 1.5), (1.5, 76, .5), (2, 74, 2)], 5: [(0, 74, 1), (1, 79, 1), (2, 78, 1), (3, 74, 1)], 6: [(0, 78, 1.5), (1.5, 76, .5), (2, 74, 2)], 7: [(0, 74, 2), (2, 76, 2)], 8: [(0, 78, 2), (2, 81, 1.5), (3.5, 79, .5)], 9: [(0, 79, 1), (1, 78, 1), (2, 76, 2)],
  10: [(0, 74, 1), (1, 79, 1), (2, 76, 2)], 11: [(0, 78, 1.5), (1.5, 76, .5), (2, 74, 2)], 12: [(0, 79, 1.5), (1.5, 78, .5), (2, 76, 2)], 13: [(0, 78, 2), (2, 73, 2)], 14: [(0, 74, 3)], 15: [(0, 76, 2), (2, 73, 2)],
  20: [(0, 74, 2), (2, 76, 2)], 21: [(0, 78, 2), (2, 76, 1), (3, 73, 1)], 22: [(0, 74, 1.5), (1.5, 78, .5), (2, 79, 2)], 23: [(0, 78, 1), (1, 81, 1), (2, 76, 2)], 24: [(0, 74, 1), (1, 78, 1), (2, 83, 2)], 25: [(0, 79, 1), (1, 83, 1), (2, 82, 1), (3, 85, 1)],
  26: [(0, 85, .9), (1, 83, .9), (2, 86, 2)], 27: [(0, 83, 1), (1, 86, 1), (2, 85, 1.5), (3.5, 81, .5)], 28: [(0, 78, 1), (1, 83, 1), (2, 86, 1.5), (3.5, 83, .5)], 29: [(0, 83, 1), (1, 79, 1), (2, 81, 1), (3, 85, 1)], 30: [(0, 86, 2), (2, 83, 1), (3, 79, 1)], 31: [(0, 83, 1), (1, 86, 1), (2, 85, 1), (3, 88, 1)], 32: [(0, 90, 1.5), (1.5, 88, .5), (2, 85, 1), (3, 88, 1)], 33: [(0, 90, 2), (2, 86, 3)]}
for i, (c, st) in enumerate(zip(SEQ, STY)):
    t0 = i * BAR; cs = c.split(); hb = 4.6 if st == 'fin' else BAR / len(cs)
    for h, cn in enumerate(cs):
        th = t0 + h * hb; ch = CH[cn]; bass, up = ch[0], ch[1:]; nb = int(8 / len(cs))
        big = {'cold': .5, 'light': .35, 'warm': .75, 'tender': .85, 'myst': .7, 'susp': .8, 'mem': .8, 'grief': 1.5, 'reveal': 1.6, 'love': 1.45, 'fin': 1.5}[st]
        for k, m in enumerate(up): strings(m, th, hb, .026 * big, (-.4, 0, .4)[k], att=.5 if st != 'grief' else .25, bright=1500 if st in ('cold', 'tender', 'myst', 'susp') else 2200)
        strings(bass + 12, th, hb, .034 * big, .25, att=.3, bright=900)
        if st in ('grief', 'reveal', 'love', 'fin'): strings(bass, th, hb, .04 * big, .1, att=.2, bright=600, sect=2); strings(up[1] + 12, th, hb, .012 * big, -.3)
        if st == 'light':
            for k in range(nb): pizz((bass + 12, up[0], up[1], up[2])[k % 4], th + k * B / 2, .06, -.2 + .1 * (k % 4))
        elif st in ('warm', 'reveal', 'love', 'grief'):
            seq = [bass + 12, up[0], up[2], up[1] + 12, up[0] + 12, up[1] + 12, up[2], up[0]]
            piano(bass, th, 3, .07)
            for k in range(nb): piano(seq[k % 8], th + k * B / 2, 1.3, .034 * (1.25 if st != 'warm' else 1), .3 * np.sin(k))
        elif st in ('tender', 'mem', 'cold'):
            piano(bass + 12, th, 3, .055)
            for k in range(0, nb, 2): piano(up[(k // 2) % 3] + (12 if k % 4 else 0), th + k * B / 2, 1.6, .03, .25)
        elif st == 'myst': piano(bass + 12, th, 3.5, .06); piano(up[2] + 12, th + 1.5 * B, 2, .025, .3)
        elif st == 'susp':
            piano(bass, th, 3.5, .06)
            for k in range(nb * 2): strings(up[k % 2], th + k * B / 4, B / 4 * .7, .010 * (1 + (i - 16) * .22), -.3 + .6 * (k % 2), att=.03, vib=0, sect=2)   # ostinato, slowly rising
        elif st == 'fin': piano(bass, th, 4, .09); [piano(m, th + k * .09, 4, .06) for k, m in enumerate([50, 57, 62, 66, 69, 74, 78, 81])]
    for bt, m, d in THEME.get(i, []):
        tm = t0 + bt * B; dd = d * B
        if st in ('cold', 'light', 'warm'): piano(m, tm, dd, .075, -.1)
        if st == 'warm' and i >= 8: strings(m, tm, dd, .032, -.2, att=.12)
        if st in ('tender', 'myst'): strings(m - 12, tm, dd, .062, .15, att=.13, bright=1700, sect=2)          # solo cello
        if st == 'susp': strings(m, tm, dd, .03, -.2, att=.2)
        if st == 'mem': bell(m + 12, tm, .05, .2); strings(m, tm, dd, .034, -.2, att=.15)
        if st in ('grief', 'reveal', 'love', 'fin'): strings(m, tm, dd, .066, -.25, att=.1, bright=3400, sect=4); strings(m - 12, tm, dd, .05, .2, att=.1, bright=2200); piano(m, tm, dd, .05, -.1)
swell(82.6, 85.7, .02); timp(35, 85.71, .16); swell(88.6, 90.86, .035); timp(38, 90.86, .24); timp(45, 92.57, .12); timp(38, 102.86, .16); swell(105.6, 107.7, .045); timp(43, 106.29, .16); timp(45, 108.0, .26); swell(111.2, 113.14, .035); timp(38, 113.14, .28)
# reverb (stereo FFT convolution)
def reverb(x, rt=2.0, mix=0.3):
    n = T(rt * 1.5); tt = np.arange(n) / SR; ir = rng.standard_normal((n, 2)) * np.exp(-tt * 6.9 / rt)[:, None]
    ir[:T(0.02)] = 0; L = 1 << int(np.ceil(np.log2(len(x) + n)))
    y = np.fft.irfft(np.fft.rfft(x, L, axis=0) * np.fft.rfft(ir, L, axis=0), L, axis=0)[:len(x)]
    y = lp(y, 5000); return x + y / np.max(np.abs(y)) * np.max(np.abs(x)) * mix
music = reverb(music, 2.6, 0.45); sfx_r = reverb(sfx, 0.6, 0.08)

# ------------------------------------------------------------------ real footage audio (pre-lap)
real = load(f'{D}/wedding.wav', 2); place(sfx_r, fade(real[T(1.2):], 0.9, 1.2) * 0.35, 107.5)
for k, tt0 in enumerate([106.95, 107.13, 107.28, 107.5, 107.7]): m = T(.4); place(sfx_r, fade(bp(noise(m), 500, 4500), .12, .2) / 3 * .12, tt0, pan=(-.4, .3, 0, .4, -.2)[k])  # paper set folding away
birds(108.0, 113.0, 0.012, .8, .6)

# ------------------------------------------------------------------ mix
t = np.arange(N) / SR
def curve(pts):
    xs, ys = zip(*pts); return np.interp(t, xs, ys)
mus_g = curve([(0, 0.75), (5, 0.8), (6.5, 0.7), (13, 1.0), (48, 0.95), (56, 0.9), (72, 1.0), (84, 1.05), (90, 1.15), (98, 1.0), (103.4, 1.0), (105.5, 0.95), (107.7, 1.15), (113.1, 1.15), (116.0, 1.0), (118, 0)])
sfx_g = curve([(0, 1), (103, 1), (104.5, 1), (117.2, 1), (118, 0)])
def duck(vbus):
    e = np.abs(vbus).max(axis=1); k = T(0.25)
    e = np.convolve(e, np.ones(k) / k, 'same'); return 1 - 0.52 * np.clip(e / 0.03, 0, 1)
def master(x):
    x = x - np.mean(x, axis=0)
    pk = np.max(np.abs(x)); x = np.tanh(x / pk * 1.15) / np.tanh(1.15) * 0.89; return x
def write(path, x):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', path], input=x.astype(np.float32).tobytes())
d = duck(voice)
# dialogue automation: pull the score down further wherever a line would sit less than ~11 dB above it
auto = np.ones(N)
for c in cues:
    s, e = T(c['t0']), T(c['t1']); rv = np.sqrt(np.mean(voice[s:e] ** 2)); rs = np.sqrt(np.mean((sfx_r[s:e] * .9) ** 2)); rm = np.sqrt(np.mean((music[s:e] * (mus_g * d)[s:e, None]) ** 2))
    tgt = np.sqrt(max((rv * 10 ** (-11 / 20)) ** 2 - rs ** 2, (rm * .25) ** 2)); g = min(1, tgt / rm)
    s0, e0 = max(0, s - T(.35)), min(N, e + T(.7)); w = np.ones(e0 - s0); w[:s - s0] = np.linspace(0, 1, s - s0); w[e - s0:] = np.linspace(1, 0, e0 - e); auto[s0:e0] = np.minimum(auto[s0:e0], 1 - (1 - g) * w)
d = d * auto
bed = sfx_r * sfx_g[:, None] * 0.9 + music * (mus_g * d)[:, None]
print('SNR', {c['file']: round(float(20 * np.log10(np.sqrt(np.mean(voice[T(c['t0']):T(c['t1'])] ** 2)) / np.sqrt(np.mean(bed[T(c['t0']):T(c['t1'])] ** 2))))) for c in cues})
write(f'{D}/mix_voice.wav', master(voice * 1.0 + sfx_r * sfx_g[:, None] * 0.9 + music * (mus_g * d)[:, None] * 1.0))
write(f'{D}/mix_novoice.wav', master(sfx_r * sfx_g[:, None] * 0.9 + music * mus_g[:, None] * 1.0))
write(f'{D}/music.wav', master(music * mus_g[:, None]))
json.dump({'rate': 100, 'lip': {k: [round(float(v), 3) for v in a] for k, a in lip.items()}, 'cues': cues}, open(os.path.join(os.path.dirname(D), 'timeline.json'), 'w'))
print(json.dumps(cues, ensure_ascii=False, indent=0))
