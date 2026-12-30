"""Renders score.py to audio/*.mp3 and synthesises audio/sfx.wav.  python3 tools/bake_audio.py [track ...]
Needs fluidsynth, the FluidR3 GM bank (MIT), ffmpeg, numpy, scipy and numba."""
import sys, os, json, struct, subprocess, tempfile
from multiprocessing import Pool
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly
from numba import njit
from score import TRACKS
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'audio'); SF = os.environ.get('SF2', '/usr/share/sounds/sf2/FluidR3_GM.sf2'); SR = 37800   # the XA streaming rate

def midi(path, bpm, notes, prog, ch):
    ev = []
    for t, d, p, v in notes: v = int(min(127, max(1, v))); ev += [(round(t * 480), 1, p, v), (round((t + d) * 480), 0, p, 0)]
    ev.sort(key=lambda e: (e[0], e[1])); vl = lambda n: bytes([(n >> s & 127) | (128 if s else 0) for s in range(21, -1, -7) if n >> s or s == 0])
    b = b'\0\xff\x51\x03' + struct.pack('>I', int(6e7 / bpm))[1:] + bytes([0, 0xC0 | ch, prog]); last = 0
    for t, on, p, v in ev: b += vl(t - last) + bytes([(0x90 if on else 0x80) | ch, p, v]); last = t
    b += b'\0\xff\x2f\0'; open(path, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(b)) + b)
def stem(a):
    name, part, bpm, beats, loop, (prog, db, pan, notes) = a; kit = isinstance(prog, str); L = beats * 60 / bpm; n2 = notes + [(t + beats, d, p, v) for t, d, p, v in notes] if loop else notes
    with tempfile.TemporaryDirectory() as d:
        midi(d + '/a.mid', bpm, n2, int(prog[3:]) if kit else prog, 9 if kit else 0)
        subprocess.run(['fluidsynth', '-ni', '-q', '-r', str(SR), '-g', '.5', '-o', 'synth.reverb.active=1', '-o', 'synth.reverb.room-size=.72', '-o', 'synth.reverb.level=.55', '-o', 'synth.reverb.damp=.35', '-o', 'synth.reverb.width=.9', '-o', 'synth.chorus.active=0', '-T', 'raw', '-O', 'float', '-F', d + '/a.raw', SF, d + '/a.mid'], check=True, stderr=subprocess.DEVNULL, stdout=subprocess.DEVNULL)
        x = np.fromfile(d + '/a.raw', np.float32).reshape(-1, 2).astype(np.float64)
    n = int(((2 * L if loop else L) + 3) * SR); x = np.pad(x, ((0, max(0, n - len(x))), (0, 0)))[:n]
    # Level on the loud parts, so a sparse line is not boosted for its rests.
    w = SR // 5; r = np.sqrt((x[:len(x) // w * w].reshape(-1, w * 2) ** 2).mean(1)); loud = r[r > r.max() * .1]; x *= 10 ** (db / 20) / np.sqrt((loud ** 2).mean()); th = (pan + 1) * np.pi / 4; x = x * np.array([np.cos(th), np.sin(th)]) * 1.414
    return x

@njit(cache=False)
def xa(x):
    """Sony's 4-bit ADPCM, encoded and decoded: 28-sample blocks, four predictors, a shift."""
    K0 = np.array([0., .9375, 1.796875, 1.53125]); K1 = np.array([0., 0., -.8125, -.859375]); out = np.zeros_like(x); a = b = 0.
    for s in range(0, len(x) - 27, 28):
        best = 1e30; bf = bs = 0
        for f in range(4):
            p = a; q = b; pk = 1.
            for i in range(28): e = abs(x[s + i] - (p * K0[f] + q * K1[f])); pk = max(pk, e); q = p; p = x[s + i]
            sh = max(0, min(12, int(np.ceil(np.log2(pk / 7.)))))
            p = a; q = b; err = 0.
            for i in range(28): pr = p * K0[f] + q * K1[f]; c = min(7., max(-8., np.round((x[s + i] - pr) / 2. ** sh))); y = pr + c * 2. ** sh; err += (y - x[s + i]) ** 2; q = p; p = y
            if err < best: best = err; bf = f; bs = sh
        for i in range(28): pr = a * K0[bf] + b * K1[bf]; c = min(7., max(-8., np.round((x[s + i] - pr) / 2. ** bs))); y = min(32767., max(-32768., pr + c * 2. ** bs)); out[s + i] = y; b = a; a = y
    return out

def mp3(x, name, rate):
    p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', os.path.join(OUT, name + '.mp3')], input=(np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()); assert p.returncode == 0
def track(P, name):
    fn, loop = TRACKS[name]; bpm, beats, parts = fn(); L = beats * 60 / bpm; stems = P.map(stem, [(name, k, bpm, beats, loop, v) for k, v in parts.items()]); x = sum(stems)
    x = sosfilt(butter(2, 32, 'hp', fs=SR, output='sos'), x, axis=0); x = x + sosfilt(butter(1, 2400, 'hp', fs=SR, output='sos'), x, axis=0) * 1.1   # the old sound bank is dark; open it up
    peak = np.percentile(np.abs(x), 99.97); x = np.tanh(x / peak * .92) * .93   # glue the peaks
    lead = .3
    if loop:
        # Fade the end into the bar before the start, then repeat the start, so any decoder delay still lands on identical samples.
        a = int((L - lead) * SR); x = x[a:a + int((L + lead + .4) * SR)].copy(); i, j = int(lead * SR), int((lead + L) * SR); f = int(.12 * SR); w = np.linspace(0, 1, f)[:, None]; x[j - f:j] = x[j - f:j] * np.sqrt(1 - w) + x[i - f:i] * np.sqrt(w); t = len(x) - j; x[j:] = x[i:i + t]
    else: x = x[:int((L + 2.2) * SR)]; x[-SR:] *= np.linspace(1, 0, SR)[:, None]
    y = np.stack([xa(np.ascontiguousarray(x[:, c]) * 32767) for c in (0, 1)], -1) / 32768; mp3(y, name, '112k' if name == 'title' else '96k')
    snr = 10 * np.log10((x ** 2).sum() / ((x[:len(y)] - y) ** 2).sum()); print(f'{name}: {L:.2f}s, rms {20 * np.log10(np.sqrt((y ** 2).mean())):.1f} dB, adpcm snr {snr:.0f} dB', flush=True)
    return {'loop': [lead, lead + L]} if loop else {}

# ---------- effects, at the sample rate of a small SPU voice ----------
R = 22050; rng = np.random.default_rng(7)
def env(n, a=.002, k=6): t = np.arange(n) / n; e = np.exp(-k * t); m = max(1, int(a * R)); e[:m] *= np.linspace(0, 1, m); return e
def tone(f0, f1, d, shape='sin', k=6, vib=0): n = int(d * R); t = np.arange(n) / R; f = f0 * (f1 / f0) ** (t / d) * (1 + vib * np.sin(2 * np.pi * 27 * t)); ph = 2 * np.pi * np.cumsum(f) / R; w = {'sin': np.sin(ph), 'sq': np.sign(np.sin(ph)) * .6, 'saw': (ph / np.pi % 2 - 1) * .7}[shape]; return w * env(n, k=k)
def hiss(d, lo, hi, k=6, a=.002): n = int(d * R); return sosfilt(butter(2, [lo, min(hi, R / 2 - 200)], 'bp', fs=R, output='sos'), rng.normal(size=n)) * env(n, a, k)
def mix(*p):
    n = max(int(o * R) + len(x) for x, o, _ in p); y = np.zeros(n)
    for x, o, g in p: i = int(o * R); y[i:i + len(x)] += x * g
    return y
def room(x, s=.35, d=.5): n = int(d * R); ir = rng.normal(size=n) * np.exp(-6 * np.arange(n) / n); y = np.convolve(x, ir)[:len(x) + n] / 14; y[:len(x)] += x * (1 / s) * .35; return y
def effects():
    screech = lambda f, d: tone(f, f * .55, d, 'saw', 4, .09) * (.6 + .4 * np.sin(np.arange(int(d * R)) / R * 2 * np.pi * 43))
    E = {
        'tap': mix((tone(1500, 900, .035, 'sq', 8), 0, .5), (hiss(.02, 2000, 8000), 0, .4)), 'ok': mix((tone(660, 660, .07, 'sq', 4), 0, .5), (tone(990, 990, .13, 'sq', 5), .07, .5)), 'no': mix((tone(190, 150, .11, 'saw', 3), 0, .6), (tone(150, 120, .16, 'saw', 4), .1, .6)),
        'open': mix((hiss(.09, 700, 5000, 5, .03), 0, .7), (tone(320, 620, .08, 'sin', 4), 0, .5)), 'turn': room(mix((tone(95, 45, .32, 'sin', 5), 0, 1.3), (hiss(.07, 200, 2600), 0, .9), (hiss(.18, 1500, 7000, 7), .09, .4), (tone(440, 660, .16, 'sq', 5), .12, .22))), 'cash': mix(*[(tone(f, f, .12, 'sq', 7), i * .045, .3) for i, f in enumerate((1318, 1568, 2093))]),
        'built': room(mix((tone(1900, 1840, .3, 'sin', 9), 0, .5), (tone(2870, 2850, .22, 'sin', 10), 0, .35), (hiss(.04, 1500, 9000), 0, .9), (tone(1900, 1840, .3, 'sin', 9), .16, .5), (hiss(.04, 1500, 9000), .16, .8))), 'alarm': mix(*[(tone(620, 880, .2, 'saw', 1.2), i * .26, .45) for i in range(3)]),
        'shell': mix((tone(900, 190, .13, 'sq', 5), 0, .6), (hiss(.1, 800, 6000), 0, .7)), 'beam': mix((tone(1500, 260, .28, 'saw', 4), 0, .5), (tone(1530, 250, .28, 'saw', 4), 0, .4)), 'spit': mix((tone(420, 130, .16, 'sin', 4, .15), 0, .8), (hiss(.14, 300, 1800, 5, .02), 0, .8)), 'plasma': room(mix((tone(110, 420, .34, 'saw', 2.2, .05), 0, .6), (hiss(.4, 300, 2600, 4, .1), 0, .6))),
        'boom': room(mix((hiss(.5, 40, 900, 6), 0, 2.2), (tone(120, 34, .4, 'sin', 5), 0, 1), (hiss(.12, 900, 6000, 8), 0, .6)), .4, .4), 'nuke': room(mix((hiss(1.6, 30, 420, 3.6, .01), 0, 3.4), (tone(74, 24, 1.5, 'sin', 3), 0, 1.4), (hiss(.3, 700, 8000, 6), 0, .9)), .3, .9), 'launch': mix((hiss(.7, 500, 5000, 3, .12), 0, .9), (tone(180, 560, .6, 'saw', 2.5), 0, .35)),
        'rifle': mix(*[(hiss(.05, 500, 7500, 7), i * .075, 1.1) for i in range(3)], *[(tone(210, 70, .05, 'sin', 5), i * .075, .8) for i in range(3)]), 'rocket': mix((hiss(.35, 400, 4200, 4, .03), 0, 1), (tone(260, 90, .25, 'saw', 4), 0, .4)), 'flame': hiss(.42, 250, 2300, 3, .05) * 1.2, 'claw': mix((hiss(.06, 1800, 9000, 5), 0, .9), (hiss(.09, 400, 2400, 6), .03, 1.1)), 'screech': mix((screech(1350, .32), 0, .5), (screech(1890, .26), .03, .3), (hiss(.28, 1800, 6500, 4), 0, .3)), 'roar': room(mix((screech(260, .8), 0, .8), (screech(173, .8), .02, .7), (hiss(.7, 150, 1500, 3, .06), 0, .7))),
        'drop': mix((hiss(1.0, 300, 3800, 1.2, .5), 0, .8), (tone(1500, 260, 1.0, 'sin', 1), 0, .25)), 'land': room(mix((tone(130, 40, .22, 'sin', 5), 0, 1.3), (hiss(.16, 150, 2400, 6), 0, 1.2)), .5, .25), 'medal': room(mix(*[(tone(f, f, .5, 'sin', 6), i * .09, .45) for i, f in enumerate((880, 1109, 1319, 1760))]), .4, .5), 'type': mix((tone(1250, 1250, .018, 'sq', 3), 0, .3))}
    out = []; pos = {}; at = 0
    for k, x in E.items(): x = np.tanh(x / np.abs(x).max() * 1.5) * .8; x = np.concatenate([x[:-60], x[-60:] * np.linspace(1, 0, 60), np.zeros((28 - len(x) % 28) % 28 + 56)]); x = xa(np.pad(x * 32767, (0, 28)))[:len(x)]; pos[k] = [round(at / R, 5), round(len(x) / R, 5)]; out.append(x); at += len(x)
    d = np.concatenate(out).astype('<i2').tobytes(); open(os.path.join(OUT, 'sfx.wav'), 'wb').write(b'RIFF' + struct.pack('<I', 36 + len(d)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, R, R * 2, 2, 16) + b'data' + struct.pack('<I', len(d)) + d); print('sfx', len(E), f'{at / R:.1f}s'); return pos
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); p = os.path.join(OUT, 'audio.json'); meta = json.load(open(p)) if os.path.exists(p) else {}
    with Pool(4) as P:
        for k in (sys.argv[1:] or [*TRACKS, 'sfx']): meta[k] = effects() if k == 'sfx' else track(P, k)
    json.dump(meta, open(p, 'w'), separators=(',', ':'))
