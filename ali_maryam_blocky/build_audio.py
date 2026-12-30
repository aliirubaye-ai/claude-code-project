# Builds the reel soundtrack: dialogue placement, SFX, procedural music & ambiences, real-footage audio.
# Outputs: audio/mix_voice.wav, audio/mix_novoice.wav, timeline.json (lip-sync envelopes)
import numpy as np, subprocess, json, os
SR = 48000; DUR = 110.0; N = int(SR * DUR)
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
    ('v1', 'vo', 0.35, 0.0, 0.95),   # VO: بـ2006… بنية صغيرة ودّعت بغداد من هالشباك
    ('d1', 'ali', 6.50, 0.0, 1.0),   # تحبين الأكل؟
    ('n1', 'mar', 7.75, 0.0, 1.0),   # إي.
    ('d2', 'ali', 8.35, 0.0, 1.0),   # وتحبين السبلت؟
    ('n2', 'mar', 9.75, 0.0, 1.0),   # إي… ليش؟
    ('a2', 'ali', 11.15, 0.0, 1.0),  # خلص، إحنا أصدقاء
    ('m2', 'mar', 12.90, 0.0, 0.9),  # laugh
    ('v2', 'vo', 15.70, 0.0, 0.95),  # VO: هيچ بدت. صداقة بشرطين
    ('v3', 'vo', 26.45, 0.0, 0.95),  # VO: الدوام يخلص الساعة أربعة… بس إحنا ما چنا نخلص
    ('n3', 'mar', 32.30, 0.0, 1.0),  # هذا منو دازّه؟
    ('d4', 'ali', 34.00, 0.0, 1.0),  # أمي. تكول: صديقتك تحب الأكل… خلّي تاكل
    ('v4', 'vo', 45.90, 0.0, 0.95),  # VO: ما طلبت شي… بس هي انتبهت
    ('m3', 'mar', 51.30, 0.0, 1.0),  # هذا أبوك؟
    ('a3', 'ali', 51.38, 1.15, 1.0), # إي
    ('n4', 'mar', 53.20, 0.0, 1.0),  # آني أعرفه… والله شايفته. بس وين؟
    ('k1', 'mom', 56.70, 0.0, 1.0),  # البنية أهلها من بغداد… بس انتقلوا لمدينة ثانية من زمان
    ('g1', 'dad', 61.20, 0.0, 1.0),  # اسم أبوها… فلاح؟
    ('d5', 'ali', 64.00, 0.0, 1.0),  # … شلون عرفت؟
    ('g2', 'dad', 65.00, 0.0, 1.0),  # فلاح صاحبي. چنا سوا بالمركز الصحي
    ('n5', 'mar', 68.40, 0.0, 1.0),  # إي… اسم أبويه فلاح
    ('g3', 'dadvo', 79.80, 0.0, 0.95), # VO الأب: چانوا يجونا… وإنتو تلعبون سوا على هالزولية
    ('g4', 'dadvo', 84.80, 0.0, 0.95), # VO الأب: وبـ2006… طلعوا
    ('v5', 'vo', 88.60, 0.0, 0.95),  # VO: البنية اللي بالشباك… چانت مريم
    ('n6', 'mar', 94.60, 0.0, 1.0),  # (همس) يعني إحنا أصدقاء… من قبل السبلت
    ('a5', 'ali', 98.30, 0.0, 1.0),  # بس بعدنا أصدقاء؟
    ('m6', 'mar', 100.40, 0.0, 1.0), # إي… بس هالمرة بنفس البيت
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
sf('pkg', 30.05, 0.9)                                       # package set down
sf('glass', 42.32, 1.0)                                    # glass on desk
sf('tea', 56.4, 0.35, dur=12.0, fi=1.0, fo=1.5); sf('tea', 79.3, 0.7, tr=0.0, dur=5.0, fi=0.3, fo=0.8)
sf('corridor', 75.6, 0.55, dur=4.0, fi=0.5, fo=0.6)
sf('zip', 85.05, 0.9, tr=1.25, dur=3.1, fo=0.2)
sf('ac', 90.0, 0.6, dur=3.2, fi=0.8, fo=0.4)               # AC sound over the last frame before the match cut
sf('ac', 92.4, 0.3, tr=1.5, dur=5.6, fi=0.6, fo=1.2)       # hum continues in the office
for t0, d in [(6.35, 2.4), (92.5, 2.1), (95.0, 1.6), (100.4, 2.3)]:   # pencil scratch for the sketch line
    sf('pencil', t0, 1.2, tr=2.0 + t0 % 5, dur=d, fi=0.2, fo=0.4)

def noise(n): return rng.standard_normal(n)
def whoosh(t, d=0.6, g=0.25, rev=False):
    n = T(d); x = noise(n); k = np.linspace(0, 1, n); env = np.sin(np.pi * k) ** 2
    if rev: env = k ** 3 * (k < 0.97) + (k >= 0.97) * (1 - (k - 0.97) / 0.03)
    y = lp(x, 900) * env; place(sfx, y / np.max(np.abs(y)) * g, t)
whoosh(70.45, 0.35, 0.22); whoosh(70.95, 0.3, 0.18); whoosh(71.45, 0.3, 0.15)
whoosh(72.4, 1.0, 0.18, rev=True)                          # into the memory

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

CH = {'D': [50, 62, 66, 69], 'A': [45, 61, 64, 69], 'Bm': [47, 62, 66, 71], 'G': [43, 62, 67, 71], 'Em': [40, 59, 64, 67],
      'F#': [42, 61, 66, 70], 'F#m': [42, 61, 66, 69], 'A/C#': [49, 61, 64, 69], 'Gmaj7': [43, 62, 66, 71], 'Esus': [40, 59, 64, 69]}
PROG = ['D', 'A/C#', 'Bm', 'G',  'D', 'A/C#', 'Bm', 'G',  'Em', 'A',  'Bm', 'G', 'D', 'A',
        'Bm', 'F#', 'G', 'Em', 'F#', 'Bm',  'G', 'D', 'A', 'Bm', 'Gmaj7', 'A',  'D', 'A/C#',  'Bm', 'G', 'D', 'D']
STYLE = ['f'] * 2 + ['s'] * 2 + ['a'] * 6 + ['c'] * 4 + ['m'] * 7 + ['f'] * 6 + ['a'] * 1 + ['b'] * 2 + ['e'] * 2
MEL = {0: [(0, 78, 1.5), (1.5, 76, .5), (2, 74, 2)], 1: [(0, 76, 1.5), (1.5, 73, .5), (2, 69, 2)], 2: [(0, 74, 1.5), (1.5, 78, .5), (2, 76, 2)], 3: [(0, 74, 2), (2, 71, 1), (3, 74, 1)]}
for i, (c, st) in enumerate(zip(PROG, STYLE)):
    t0 = i * BAR; ch = CH[c]; bass, up = ch[0], ch[1:]
    if t0 > DUR: break
    pad(up + [bass + 12], t0, t0 + BAR, {'s': .012, 'a': .016, 'c': .02, 'm': .022, 'f': .016, 'b': .02, 'e': .016}[st])
    if st == 's':
        piano(bass, t0, 3, 0.05); piano(up[1] + 12, t0 + 2 * B, 2, 0.035, 0.2)
    elif st in ('a', 'b'):
        piano(bass, t0, 3, 0.06)
        arp = [up[0], up[1], up[2], up[1] + 12, up[2], up[1], up[0] + 12, up[2]]
        for k, m in enumerate(arp): piano(m, t0 + k * B / 2, 1.2, 0.028 + 0.006 * (k % 2 == 0), 0.25 * np.sin(k))
        if i in (4, 5, 6, 7, 28, 29, 30, 31) or st == 'b':
            for bt, m, d in MEL[i % 4]: piano(m, t0 + bt * B, d * B, 0.055, -0.1)
    elif st == 'c':
        piano(bass, t0, 3, 0.05); piano(up[0] + 12, t0 + B, 1.5, 0.025); piano(up[2] + 12, t0 + 2.5 * B, 1.5, 0.022)
    elif st == 'm':
        piano(bass - 12 if bass > 40 else bass, t0, 3.5, 0.06); piano(up[2] + 12, t0 + 3 * B, 1.0, 0.02, 0.3)
        for k in range(4): bell(up[k % 3] + 24, t0 + (k + 0.5) * B, 0.008, -0.3)
    elif st == 'f':  # flashback music-box
        piano(bass, t0, 3, 0.045)
        for k, m in enumerate([up[0], up[2], up[1], up[2], up[0] + 12, up[2], up[1], up[2]]): bell(m + 12, t0 + k * B / 2, 0.035, 0.3 * np.sin(k * 1.7))
    elif st == 'e':
        piano(bass, t0, 4, 0.06); piano(up[0] + 12, t0, 4, 0.04); piano(up[1] + 12, t0 + 0.05, 4, 0.04); piano(up[2] + 12, t0 + 0.1, 4, 0.04)
# final resolving chord under the title
for k, m in enumerate([38, 50, 62, 66, 69, 74, 78]): piano(m, 106.6 + k * 0.06, 3.2, 0.05 if m > 60 else 0.06)
pad([62, 66, 69, 74], 106.4, 109.6, 0.02)
# reverb (stereo FFT convolution)
def reverb(x, rt=2.0, mix=0.3):
    n = T(rt * 1.5); tt = np.arange(n) / SR; ir = rng.standard_normal((n, 2)) * np.exp(-tt * 6.9 / rt)[:, None]
    ir[:T(0.02)] = 0; L = 1 << int(np.ceil(np.log2(len(x) + n)))
    y = np.fft.irfft(np.fft.rfft(x, L, axis=0) * np.fft.rfft(ir, L, axis=0), L, axis=0)[:len(x)]
    y = lp(y, 5000); return x + y / np.max(np.abs(y)) * np.max(np.abs(x)) * mix
music = reverb(music, 2.6, 0.45); sfx_r = reverb(sfx, 0.6, 0.08)

# ------------------------------------------------------------------ real footage audio (pre-lap)
real = load(REAL, 2); r0 = 6.0
seg = real[T(r0):]; place(sfx_r, fade(seg, 0.8, 0.6) * 1.0, r0 + REAL_OFF)

# ------------------------------------------------------------------ mix
t = np.arange(N) / SR
def curve(pts):
    xs, ys = zip(*pts); return np.interp(t, xs, ys)
mus_g = curve([(0, 0.75), (5, 0.8), (6.5, 0.7), (13, 1.0), (48, 0.85), (56, 0.8), (72, 1.0), (98, 1.0), (103.4, 1.0), (104.4, 0.45), (106.3, 0.4), (106.8, 0.85), (109.0, 0.85), (110, 0)])
sfx_g = curve([(0, 1), (103, 1), (104.5, 1), (109.4, 1), (110, 0)])
def duck(vbus):
    e = np.abs(vbus).max(axis=1); k = T(0.25)
    e = np.convolve(e, np.ones(k) / k, 'same'); return 1 - 0.4 * np.clip(e / 0.03, 0, 1)
def master(x):
    x = x - np.mean(x, axis=0)
    pk = np.max(np.abs(x)); x = np.tanh(x / pk * 1.15) / np.tanh(1.15) * 0.89; return x
def write(path, x):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', path], input=x.astype(np.float32).tobytes())
d = duck(voice)
write(f'{D}/mix_voice.wav', master(voice * 1.0 + sfx_r * sfx_g[:, None] * 0.9 + music * (mus_g * d)[:, None] * 1.0))
write(f'{D}/mix_novoice.wav', master(sfx_r * sfx_g[:, None] * 0.9 + music * mus_g[:, None] * 1.0))
write(f'{D}/music.wav', master(music * mus_g[:, None]))
json.dump({'rate': 100, 'lip': {k: [round(float(v), 3) for v in a] for k, a in lip.items()}, 'cues': cues}, open(os.path.join(os.path.dirname(D), 'timeline.json'), 'w'))
print(json.dumps(cues, ensure_ascii=False, indent=0))
