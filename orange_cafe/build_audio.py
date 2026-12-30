"""Build the final audio mix + per-frame mouth (lip-sync) envelopes.

Outputs:
  audio/mix.wav        final stereo soundtrack (48 kHz)
  timeline.json        cue times + per-frame mouth values for each character
"""
import json, subprocess
import numpy as np

SR = 48000
FPS = 30
DUR = 41.0
N = int(DUR * SR)
NF = int(DUR * FPS)
A = "audio/"

# ---- cue times (seconds) — the 3D animation uses the same numbers ----
CUE = {
    "door": 0.0,      # bell rings ~0.9s into the clip
    "L1": 4.0,        # Hiba: «عصير برتقال واحد… وخلّيه سفري.»
    "L2": 8.0,        # Banana whisper
    "zip": 11.0,      # bag zipper / rummage
    "L3": 13.4,       # Hiba: photo line
    "blenderOff": 19.6,
    "L4": 22.0,       # Sister from inside the fridge (muffled)
    "fridge": 27.8,   # door pop ~0.5s into the clip
    "receipt": 31.6,
    "L5": 33.4,       # Banana: bill line
    "sting": 37.6,
}


def load(path, filt=None):
    cmd = ["ffmpeg", "-v", "error", "-i", path]
    if filt:
        cmd += ["-af", filt]
    cmd += ["-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)


def rms_db(x):
    return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)


def norm_rms(x, target_db):
    return x * 10 ** ((target_db - rms_db(x[np.abs(x).max(axis=1) > 0.01])) / 20)


mix = np.zeros((N, 2))


def place(x, t, gain=1.0, fade_in=0.0, fade_out=0.0):
    x = x.copy() * gain
    if fade_in > 0:
        k = min(len(x), int(fade_in * SR))
        x[:k] *= np.linspace(0, 1, k)[:, None]
    if fade_out > 0:
        k = min(len(x), int(fade_out * SR))
        x[-k:] *= np.linspace(1, 0, k)[:, None]
    s = int(t * SR)
    e = min(N, s + len(x))
    mix[s:e] += x[: e - s]


def loop_to(seg, length, xf=0.35):
    """Seamless equal-power crossfade loop of seg to `length` samples."""
    k = int(xf * SR)
    out = np.zeros((length + len(seg), 2))
    pos = 0
    fin = np.sin(np.linspace(0, np.pi / 2, k))[:, None]
    fout = np.cos(np.linspace(0, np.pi / 2, k))[:, None]
    first = True
    while pos < length:
        s = seg.copy()
        if not first:
            s[:k] *= fin
        s[-k:] *= fout
        out[pos:pos + len(s)] += s
        pos += len(s) - k
        first = False
    return out[:length]


# ---------------- voices ----------------
voices = {
    "L1": norm_rms(load(A + "l1.mp3"), -19),
    "L2": norm_rms(load(A + "l2.mp3"), -21),
    "L3": norm_rms(load(A + "l3.mp3"), -19),
    # sister speaks from INSIDE the fridge: muffled + small boxy echo
    "L4": norm_rms(load(A + "l4.mp3", "lowpass=f=1300,lowpass=f=1800,highpass=f=180,aecho=0.8:0.6:18|31:0.35|0.2"), -21),
    "L5": norm_rms(load(A + "l5.mp3"), -19),
}
for k, v in voices.items():
    place(v, CUE[k], 1.0, fade_out=0.05)

# ---------------- ambience + door bell ----------------
door = load(A + "door.mp3")
place(door[: int(5.5 * SR)], CUE["door"], 5.5, fade_out=1.5)
amb = loop_to(door[int(3.5 * SR): int(11.4 * SR)], N - int(4.0 * SR))
place(amb, 4.0, 4.5, fade_in=1.5, fade_out=1.0)

# ---------------- blender: loop the running part, then the switch-off tail ----------------
bl = load(A + "blender.mp3")
run = loop_to(bl[int(0.3 * SR): int(4.0 * SR)], int(CUE["blenderOff"] * SR))
t_axis = np.arange(len(run)) / SR
duck = np.full(len(run), 0.42)
for k in ["L1", "L2", "L3"]:
    s, e = CUE[k] - 0.25, CUE[k] + len(voices[k]) / SR + 0.2
    duck = np.where((t_axis > s) & (t_axis < e), 0.16, duck)
# smooth the ducking envelope (~150ms)
kern = np.ones(int(0.15 * SR)) / int(0.15 * SR)
duck = np.convolve(duck, kern, mode="same")
run *= duck[:, None]
place(run, 0.0, 1.0, fade_in=0.05)
tail = bl[int(4.0 * SR):]
place(tail, CUE["blenderOff"], 0.42)

# ---------------- other sfx ----------------
place(load(A + "zip.mp3")[: int(3.0 * SR)], CUE["zip"], 3.0, fade_out=0.3)
place(load(A + "fridge.mp3"), CUE["fridge"], 2.2, fade_out=0.4)
place(load(A + "receipt.mp3"), CUE["receipt"], 1.6, fade_out=0.3)
place(load(A + "sting.mp3"), CUE["sting"], 0.8)

# ---------------- master ----------------
end_fade = int(1.0 * SR)
mix[-end_fade:] *= np.linspace(1, 0, end_fade)[:, None]
mix = np.tanh(mix * 1.1) / 1.1          # gentle soft clip
mix *= 10 ** (-1 / 20) / np.abs(mix).max()
pcm = (mix * 32767).astype(np.int16)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "2",
                "-i", "-", A + "mix.wav"], input=pcm.tobytes(), check=True)

# ---------------- lip sync envelopes ----------------
def mouth_env(x):
    m = x.mean(axis=1)
    hop = SR // FPS
    nfr = len(m) // hop
    env = np.array([np.sqrt(np.mean(m[i * hop:(i + 1) * hop] ** 2) + 1e-12) for i in range(nfr)])
    env = env / (np.percentile(env, 92) + 1e-9)
    env = np.clip((env - 0.12) / 0.88, 0, 1)
    # light smoothing so the jaw doesn't jitter
    env = np.convolve(env, [0.25, 0.5, 0.25], mode="same")
    return env


who = {"L1": "hiba", "L2": "banana", "L3": "hiba", "L4": "sister", "L5": "banana"}
mouth = {"hiba": np.zeros(NF), "banana": np.zeros(NF), "sister": np.zeros(NF)}
for k, ch in who.items():
    raw = load(A + f"l{k[1]}.mp3")     # use the dry voice for the mouth
    env = mouth_env(raw)
    s = int(round(CUE[k] * FPS))
    e = min(NF, s + len(env))
    mouth[ch][s:e] = np.maximum(mouth[ch][s:e], env[: e - s])

lines = {k: {"start": CUE[k], "end": CUE[k] + len(voices[k]) / SR} for k in voices}
json.dump({"fps": FPS, "duration": DUR, "frames": NF, "cue": CUE, "lines": lines,
           "mouth": {k: [round(float(v), 3) for v in arr] for k, arr in mouth.items()}},
          open("timeline.json", "w"))
print("mix ok", {k: (round(v["start"], 2), round(v["end"], 2)) for k, v in lines.items()})
