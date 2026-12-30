"""The music of Drop Republic, written out as notes. All of it is original.

A part is (gm program or 'kit', target loudness in dB, pan -1..1, notes); a note is (beat, length, midi, velocity).
"""
import random
N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def m(s):
    o = 12 * (int(s[-1]) + 1); return o + N[s[0]] + s.count('#') - s[1:-1].count('b')
def line(start, text, vel=96, up=0, legato=.94):
    """'D5:1.5 A4:.5 -:1' to notes."""
    out = []; t = start
    for w in text.split():
        if w == '|': continue
        p, d = w.split(':'); d = float(d)
        if p != '-':
            for q in p.split('+'): out.append((t, d * legato, m(q) + up, vel))
        t += d
    return out
Q = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'sus': (0, 5, 7), 'm7': (0, 3, 7, 10), '5': (0, 7, 12), 'M7': (0, 4, 7, 11), 'dim': (0, 3, 6)}
def chord(c, low):
    """Pitches of a chord name, packed upward from `low`."""
    r = c[0] + (c[1] if len(c) > 1 and c[1] in '#b' else ''); q = c[len(r):]; root = (N[r[0]] + r.count('#') - r.count('b')) % 12
    return sorted(low + (root + i - low) % 12 for i in Q[q])
def root(c, low): return low + ((N[c[0]] + (c[1:2] == '#') - (c[1:2] == 'b')) - low) % 12
def pads(start, prog, low, vel=70, beats=4, up=0): return [(start + i * beats, beats * .98, p + up, vel) for i, c in enumerate(prog) for p in chord(c, low)]
def shift(notes, beats=0, up=0, vel=0): return [(t + beats, d, p + up, max(1, min(127, v + vel))) for t, d, p, v in notes]
SN, SD, BD, CR, CR2, HH, OH, RD, TH, TL = 38, 40, 36, 49, 57, 42, 46, 51, 48, 43

# ---------- the title: a recruiting-office march ----------
def title():
    bpm = 112; P = {}
    add = lambda k, n: P.setdefault(k, []).extend(n)
    A = 'D5:1.5 A4:.5 D5:1 F#5:1 | A5:2.5 G5:.5 F#5:1 | G5:1.5 F#5:.5 E5:1 B4:1 | E5:3 A4:.5 A4:.5 | D5:1.5 A4:.5 D5:1 F#5:1 | B5:2.5 A5:.5 G5:1 | F#5:1 E5:.5 D5:.5 G5:1 E5:1 | D5:3 -:1'
    A3 = 'F#4:1.5 F#4:.5 A4:1 D5:1 | F#5:2.5 E5:.5 D5:1 | E5:1.5 D5:.5 B4:1 G4:1 | C#5:3 E4:.5 E4:.5 | F#4:1.5 F#4:.5 A4:1 D5:1 | G5:2.5 F#5:.5 D5:1 | D5:1 C#5:.5 A4:.5 E5:1 C#5:1 | A4:3 -:1'
    end = 'D5:1.5 A4:.5 D5:1 F#5:1 | A5:2.5 G5:.5 F#5:1 | G5:1.5 F#5:.5 E5:1 B4:1 | E5:3 A4:.5 A4:.5 | D5:1.5 A4:.5 D5:1 F#5:1 | B5:2.5 A5:.5 G5:1 | F5:1.5 D5:.5 G5:1.5 E5:.5 | A5:4'
    end3 = 'F#4:1.5 F#4:.5 A4:1 D5:1 | F#5:2.5 E5:.5 D5:1 | E5:1.5 D5:.5 B4:1 G4:1 | C#5:3 E4:.5 E4:.5 | F#4:1.5 F#4:.5 A4:1 D5:1 | G5:2.5 F#5:.5 D5:1 | D5:1.5 Bb4:.5 E5:1.5 C5:.5 | F#5:4'
    HA = ['D', 'D', 'Em', 'A', 'D', 'G', 'A', 'D']; HE = ['D', 'D', 'Em', 'A', 'D', 'G', 'Bb', 'D']
    B = 'B4:2 F#5:1.5 E5:.5 | D5:1 C#5:1 A4:2 | G4:2 D5:1.5 C#5:.5 | A4:3 B4:1 | C5:2 G5:1.5 F5:.5 | E5:1 F5:1 G5:2 | A5:2 G5:1 E5:1 | F#5:2 B5:2'
    HB = ['Bm', 'F#m', 'G', 'D', 'C', 'Am', 'Am', 'B']
    # bars: 0 intro(4) 4 A(8) 12 A'(8) 20 B(8) 28 A''(8, up a tone) 36 out(4) = 40
    b = lambda n: n * 4
    call = 'D4:1.5 D4:.5 A4:2 | D4:1.5 D4:.5 Bb4:2 | D4:1.5 D4:.5 C5:1 Bb4:1 | A4:3 A4:.5 A4:.5'
    add('horn', line(0, call, 92)); add('bone', line(0, 'D3+A3:4 | Bb2+F3:4 | C3+G3:4 | A2+E3:4', 80)); add('timp', [(i * 4, .5, 38, 112) for i in range(4)] + [(i * 4 + 3, .5, 33, 90) for i in range(4)] + [(12 + i * .25, .25, 45 - 12, 55 + i * 4) for i in range(16)])
    add('strings', [(12 + i * .25, .24, p, 60 + i * 3) for i, p in enumerate([57, 59, 61, 62, 64, 66, 67, 69, 69, 71, 73, 74, 76, 78, 79, 81])])
    for s, mel, thr, har, up in ((4, A, A3, HA, 0), (12, A, A3, HA, 0), (28, end, end3, HE, 2)):
        loud = 0 if s == 4 else 6 if s == 12 else 12
        add('trumpet', line(b(s), mel, 98 + loud, up, .9)); add('trumpet2', line(b(s), thr, 84 + loud, up, .9)); add('horn', line(b(s), mel, 84 + loud, up - 12))
        for i, c in enumerate(har):
            two = [c, 'C'] if c == 'Bb' and s == 28 else [c, c]
            for h, cc in enumerate(two):
                t = b(s + i) + h * 2; r = root(cc, 33) + up; f = r + 7 if r + 7 < 46 else r - 5
                add('tuba', [(t, .7, r, 100), (t + 1, .7, f if h == 0 else r, 88)]); add('bass', [(t, 1.8, r, 90)])
                add('bone', [(t + o, .4, p + up, 82 + loud) for o in (.0, .75, 1.5) for p in chord(cc, 50)[:3]])
                if s != 4: add('strings', [(t, 1.95, p + up, 74 + loud) for p in chord(cc, 62)]); add('celli', [(t + k * .5, .45, p, 84) for k, p in enumerate((r + 12, r + 19, r + 24, r + 19))])
                if s == 28: add('choir', [(t, 1.95, p + up, 100) for p in chord(cc, 60)] + [(t, 1.95, r + 12, 96)])
        for i in range(8):
            t = b(s + i); roll = i % 4 == 3
            add('kit', [(t, .2, SN, 84), (t + .75, .1, SN, 52), (t + 1, .2, SN, 92), (t + 1.5, .1, SN, 60), (t + 1.75, .1, SN, 58), (t + 2, .2, SN, 84), (t + 2.75, .1, SN, 52), (t + 3, .2, SN, 94)] + ([(t + 3.25 + k * .125, .1, SN, 56 + k * 7) for k in range(6)] if roll else [(t + 3.5, .1, SN, 66)]) + [(t, .4, BD, 100), (t + 2, .4, BD, 92)])
            if s > 4: add('timp', [(t, .5, root(har[i], 36) + up, 96), (t + 3, .4, root(har[i], 36) + up, 76)])
        add('kit', [(b(s), 2, CR, 104)] + ([(b(s + 4), 2, CR2, 92)] if s > 4 else []) + ([(b(s + 2), 2, CR, 84), (b(s + 6), 2, CR, 98), (b(s + 7), 2, CR2, 112)] if s == 28 else []))
    # A': a piccolo and glockenspiel descant over the repeat
    des = 'F#6:.5 G6:.5 A6:1 -:.5 A6:.5 F#6:1 | D6:.5 E6:.5 F#6:1 A6:2 | G6:.5 F#6:.5 E6:1 -:.5 E6:.5 G6:1 | A6:1.5 G6:.5 E6:1 C#6:1 | F#6:.5 G6:.5 A6:1 -:.5 A6:.5 F#6:1 | G6:.5 A6:.5 B6:1 D6:2 | A6:.5 G6:.5 F#6:1 E6:.5 F#6:.5 G6:1 | F#6:1 D6:1 -:2'
    add('picc', line(b(12), des, 86)); add('glock', line(b(12), des, 70)); add('picc', line(b(28), des.replace('A6:.5 G6:.5 F#6:1 E6:.5 F#6:.5 G6:1', 'F6:.5 G6:.5 Bb6:1 G6:.5 A6:.5 C6:1'), 92, 2)); add('glock', line(b(28), des.replace('A6:.5 G6:.5 F#6:1 E6:.5 F#6:.5 G6:1', 'F6:.5 G6:.5 Bb6:1 G6:.5 A6:.5 C6:1'), 78, 2))
    # B: the quiet part, about home
    add('horn', line(b(20), B, 92, -12, .99)); add('strings', line(b(20), B, 88, 0, 1) + pads(b(20), HB, 57, 58)); add('celli', [(b(20) + i * 4, 3.9, root(c, 36), 84) for i, c in enumerate(HB)]); add('choir', pads(b(20), HB, 60, 76)); add('bass', [(b(20) + i * 4, 3.9, root(c, 33), 70) for i, c in enumerate(HB)])
    add('glock', [(b(20 + i) + k * .5, .5, chord(c, 74)[k % 3], 46) for i, c in enumerate(HB) for k in range(8)])
    add('timp', [(b(26) + k * .25, .25, 35, 34 + k * 2) for k in range(32)]); add('kit', [(b(24) + k, .2, SN, 40 + k * 2) for k in range(8)] + [(b(26) + k * .25, .1, SN, 36 + k * 2.2) for k in range(32)] + [(b(26), 7, 52, 60)])
    add('bone', line(b(26), 'A2+E3+C4:4 | B2+F#3+D#4:4', 92)); add('trumpet', line(b(27), '-:2 F#5:.5 F#5:.5 F#5:.5 B5:.5', 96, 0, .8))
    # Out: from E home to D, handing over to the opening call
    add('trumpet', line(b(36), 'E5:1.5 E5:.5 B5:2 | E5:1.5 E5:.5 C6:2 | D5:1.5 D5:.5 F#5:1 A5:1 | A5:3 -:1', 100, 0, .9)); add('trumpet2', line(b(36), 'B4:1.5 B4:.5 G#5:2 | C5:1.5 C5:.5 G5:2 | A4:1.5 A4:.5 D5:1 F#5:1 | E5:3 -:1', 90, 0, .9)); add('horn', line(b(36), 'E4:1.5 E4:.5 B4:2 | E4:1.5 E4:.5 C5:2 | D4:1.5 D4:.5 F#4:1 A4:1 | A4:3 -:1', 96)); HO = ['E', 'C', 'D', 'Asus']
    add('strings', pads(b(36), HO, 64, 84)); add('choir', pads(b(36), HO, 60, 98)); add('bone', pads(b(36), HO, 48, 84)); add('tuba', [(b(36) + i * 4, 3.6, root(c, 33), 98) for i, c in enumerate(HO)]); add('bass', [(b(36) + i * 4, 3.9, root(c, 33), 92) for i, c in enumerate(HO)]); add('timp', [(b(36 + i) + o, .5, root(c, 36), 104) for i, c in enumerate(HO) for o in (0, 1.5, 2)])
    for i in range(4): t = b(36 + i); add('kit', [(t, 2, CR if i % 2 else CR2, 106 - i * 8), (t, .4, BD, 104)] + [(t + o, .1, SN, v) for o, v in ((0, 96), (1, 80), (1.5, 88), (2, 96), (3, 80), (3.25, 62), (3.5, 74), (3.75, 84))])
    set_ = {'trumpet': (56, -17, .15), 'trumpet2': (56, -22, .3), 'horn': (60, -20, -.35), 'bone': (57, -23, .4), 'tuba': (58, -22, .1), 'bass': (43, -25, .25), 'celli': (48, -26, .35), 'strings': (48, -22, -.3), 'choir': (52, -21, 0), 'picc': (72, -28, -.2), 'glock': (9, -32, .45), 'timp': (47, -23, -.1), 'kit': ('kit48', -21, 0)}
    return bpm, 160, {k: (*set_[k], P[k]) for k in P}

# ---------- the star map: the long watch ----------
def watch():
    bpm = 92; P = {}; add = lambda k, n: P.setdefault(k, []).extend(n); H = ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'Asus', 'A', 'Dm', 'F', 'C', 'Gm', 'Bb', 'C', 'Dm', 'Dm']; R = random.Random(4)
    for rep in range(2):
        o = rep * 64; add('pad', pads(o, H, 55, 74)); add('sub', [(o + i * 4 + a, d, root(c, 38), v) for i, c in enumerate(H) for a, d, v in ((0, 1.4, 96), (1.5, .4, 80), (2.5, .9, 90))])
        for i, c in enumerate(H):
            t = o + i * 4; ch = chord(c, 62); arp = [0, 1, 2, 1, 2, 0, 1, 2]; add('harp', [(t + k * .5, .7, ch[arp[k] % len(ch)] + (12 if k in (2, 5) else 0), 72 - (k % 2) * 14) for k in range(8) if rep or i >= 4 or k % 2 == 0])
            if rep or i >= 8: add('beat', [(t, .3, BD, 96), (t + 1, .3, SD, 74), (t + 1.75, .2, BD, 70), (t + 2.5, .3, BD, 88), (t + 3, .3, SD, 78)] + [(t + k * .5, .1, HH, 58 if k % 2 else 40) for k in range(8)] + [(t + 2.25, .1, SD, 34), (t + 3.75, .1, SD, 40)] * (i % 2))
            if i % 4 == 0: add('drum', [(t, 1, 41, 90), (t + .75, 1, 41, 56)])
        add('choir', pads(o + 32, H[8:], 60, 70) if rep == 0 else pads(o, H, 60, 74))
    add('horn', line(32, 'D4:3 A3:1 | F4:4 | E4:2 G4:2 | D4:4 | F4:3 G4:1 | E4:3 G4:1 | A4:8', 82, 0, 1)); add('horn', line(64, '-:4 | D4:1.5 A3:.5 D4:2 | F4:4 | -:4 | D4:1.5 G3:.5 Bb4:2 | A4:4 | E4:4 | C#4:4', 84, 0, 1)); add('flute', line(96, 'A5:3 G5:1 | F5:2 C5:2 | E5:3 D5:1 | D5:4 | Bb5:3 A5:1 | G5:2 E5:2 | F5:2 E5:2 | D5:4', 76, 0, 1))
    s = {'pad': (89, -23, 0), 'sub': (38, -22, 0), 'harp': (46, -25, .35), 'beat': ('kit8', -24, 0), 'drum': (47, -27, -.2), 'choir': (52, -27, -.2), 'horn': (60, -23, -.3), 'flute': (73, -25, .25)}
    return bpm, 128, {k: (*s[k], P[k]) for k in P}

# ---------- battle: contact ----------
def contact():
    bpm = 148; P = {}; add = lambda k, n: P.setdefault(k, []).extend(n); H = ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'Am', 'B', 'Em', 'G', 'C', 'B', 'Em', 'F', 'Am', 'B'] * 2
    for i, c in enumerate(H):
        t = i * 4; r = root(c, 40); big = i >= 8
        add('ost', [(t + k * .5, .42, r + 12 + (0, 0, 3 if 'm' in c else 4, 0, 7, 0, 6 if c == 'Em' else 5, 3)[k], 100 if k % 4 == 0 else 80) for k in range(8)]); add('sub', [(t + k * .5, .4, r - 12 if r > 45 else r, 96 if k % 2 == 0 else 78) for k in range(8)])
        add('beat', [(t + o, .2, BD, 112) for o in ((0, 1.25, 2.5) if i % 2 else (0, .75, 2.5))] + [(t + 1, .2, SD, 112), (t + 3, .2, SD, 114), (t + 1.75, .1, SN, 50), (t + 2.25, .1, SN, 54)] + [(t + k * .5, .1, HH, 78 if k % 2 == 0 else 54) for k in range(8)] + ([(t + 3 + k * .25, .2, (TH, TH, TL, TL)[k], 100) for k in range(4)] if i % 8 == 7 else []) + ([(t, 2, CR, 106)] if i % 8 == 0 else []))
        add('taiko', [(t, .5, 40, 112), (t + 1.5, .5, 40, 84), (t + 2, .5, 43, 100), (t + 3.5, .5, 40, 84)]);
        if big: add('guitar', [(t + o, d, p, 96) for o, d in ((0, 1.4), (1.5, .4), (2, 1.8)) for p in (r, r + 7, r + 12)])
        add('stab', [(t + o, .35, p, 104) for o in ((0, 1.5) if i % 2 == 0 else (0, .75, 1.5, 3)) for p in chord(c, 55)])
        if i >= 16: add('choir', [(t, 3.9, p, 100) for p in chord(c, 60)])
    mel = 'E5:1.5 B4:.5 E5:1 G5:1 | F#5:2 E5:1 B4:1 | C5:1.5 G4:.5 C5:1 E5:1 | D5:3 B4:1 | E5:1.5 B4:.5 E5:1 G5:1 | B5:3 G5:1 | A5:1.5 G5:.5 E5:1 C5:1 | B4:2 D#5:2'
    mel2 = 'G5:3 F#5:1 | D5:2 G5:2 | E5:1.5 G5:.5 C6:2 | B5:4 | G5:3 E5:1 | A5:2 F5:2 | E5:1 A5:1 C6:2 | B5:4'
    add('brass', line(32, mel2, 104) + line(64, mel, 104) + line(96, mel2, 110)); add('horn', shift(line(32, mel2, 90) + line(64, mel, 94) + line(96, mel2, 98), 0, -12)); add('strings', [(i * 4 + k * .25, .24, chord(c, 71)[(k * 2 + k // 4) % 3], 70) for i, c in enumerate(H) if i >= 24 for k in range(16)])
    s = {'ost': (48, -21, -.3), 'sub': (38, -23, 0), 'beat': ('kit16', -20, 0), 'taiko': (116, -24, 0), 'guitar': (30, -26, .35), 'stab': (61, -25, .3), 'choir': (52, -24, 0), 'brass': (56, -20, .1), 'horn': (60, -22, -.3), 'strings': (48, -27, .4)}
    return bpm, 128, {k: (*s[k], P[k]) for k in P}

def won():
    P = {'trumpet': (56, -17, .1, line(0, 'D5:.5 D5:.5 D5:.5 -:.5 F#5:1 A5:1 | B5:1.5 A5:.5 G5:1 E5:1 | F5:1.5 D5:.5 G5:1.5 E5:.5 | A5:6', 108)), 'horn': (60, -19, -.3, line(0, 'A4:.5 A4:.5 A4:.5 -:.5 D4:1 F#4:1 | G4:1.5 F#4:.5 D4:1 G4:1 | D4:1.5 Bb3:.5 E4:1.5 C4:.5 | F#4:6', 100)), 'bone': (57, -21, .3, line(0, 'D3+A3:2 F#3+A3:2 | G2+D3+B3:4 | Bb2+F3+D4:2 C3+G3+E4:2 | D3+A3+F#4:6', 100)), 'choir': (52, -21, 0, pads(4, ['G', 'Bb', 'D'], 60, 100)), 'timp': (47, -20, 0, [(0, .5, 38, 110), (.5, .5, 38, 90), (1, .5, 38, 100), (4, .5, 43, 110), (8, .5, 34, 110), (10, .5, 36, 110)] + [(12 + k * .125, .1, 38, 90 - k) for k in range(32)]), 'kit': ('kit48', -20, 0, [(0, 2, CR, 110), (8, 2, CR, 100), (12, 4, CR2, 118)] + [(k * .5, .1, SN, 80 + (k % 2) * 10) for k in range(24)])}
    return 116, 20, P
def lost():
    return 58, 14, {'bugle': (56, -18, .1, line(0, 'D4:.75 D4:.25 G4:3 | D4:.75 G4:.25 Bb4:3 | -:.5 G4:.5 Bb4:.5 D5:1 Bb4:.75 G4:.25 D4:2.5', 78)), 'strings': (48, -24, 0, pads(0, ['Gm', 'Eb', 'Cm'], 50, 60) + [(12, 2, 43, 60), (12, 2, 55, 54)]), 'timp': (47, -26, 0, [(0, 1, 43, 70), (4, 1, 43, 70), (8, 1, 43, 74), (12, 1, 43, 60)])}
def news():
    return 132, 8, {'brass': (61, -17, .1, line(0, 'G4+D5+G5:.5 G4+D5+G5:.25 G4+D5+G5:.25 A4+E5+A5:.5 B4+F#5+B5:.5 | D5+A5+D6:2', 110)), 'xylo': (13, -24, -.4, [(k * .25, .2, (79, 86)[k % 2], 84) for k in range(12)]), 'timp': (47, -21, 0, [(0, .5, 43, 110), (1, .5, 45, 96), (2, .7, 38, 112)]), 'kit': ('kit48', -23, 0, [(k * .25, .1, SN, 70) for k in range(8)] + [(2, 2, CR, 100)])}
TRACKS = {'title': (title, True), 'watch': (watch, True), 'contact': (contact, True), 'won': (won, False), 'lost': (lost, False), 'news': (news, False)}
