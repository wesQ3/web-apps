"""'Inked': drawn straight onto the grid. No model underneath, only curves, a fat brush and one hard shadow."""
import sys
import numpy as np
from PIL import Image, ImageDraw
SIZE, M, S = 112, 24, 8     # sprite, the margin shapes may run off into, and oversampling
N = SIZE + 2 * M
RGB = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
INK = '#1a1020'
def curve(P, closed=True, n=10, sharp=()):
    P = [np.array(p, float) for p in P]; out = []; m = len(P)
    for i in range(m if closed else m - 1):
        a, b, c, d = (P[(i + k) % m] if closed else P[min(max(i + k, 0), m - 1)] for k in (-1, 0, 1, 2))
        if i in sharp: a = b
        if (i + 1) % m in sharp: d = c
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(P[-1])
    return [tuple(p) for p in out]
def sh(m, dx, dy): return np.roll(np.roll(m, dy, 0), dx, 1)
class Page:
    def __init__(s): s.c = np.zeros((N, N, 3)); s.a = np.zeros((N, N), bool)
    def mask(s, pts):
        im = Image.new('L', (N * S, N * S)); ImageDraw.Draw(im).polygon([((x + M) * S, (y + M) * S) for x, y in pts], fill=1); return np.array(im).reshape(N, S, N, S).mean((1, 3)) > .5
    def put(s, m, c): s.c[m] = RGB(c); s.a |= m
    def shape(s, P, fill, dark=None, light=None, line=2, shade=(5, 3), lit=(3, 3), clip=None, sharp=(), raw=False, ink=INK):
        m = s.mask(P if raw else curve(P, sharp=sharp)); m = m & clip if clip is not None else m
        if line:
            o = m.copy()
            for dy in range(-line, line + 1):
                for dx in range(-line, line + 1):
                    if dx * dx + dy * dy <= line * line + (line > 1): o |= sh(m, dx, dy)
            if clip is not None: o &= clip
            s.put(o, ink)
        s.put(m, fill)
        if light: s.put(m & ~sh(m, lit[0], lit[1]), light)
        if dark: s.put(m & ~sh(m, -shade[0], -shade[1]), dark)
        return m
    def oval(s, x, y, rx, ry, *a, **k): return s.shape([(x + rx * np.cos(t), y + ry * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 40, endpoint=False)], *a, raw=True, **k)
    def line(s, P, w=1.4, c=INK, clip=None, taper=True):
        im = Image.new('L', (N * S, N * S)); d = ImageDraw.Draw(im); Q = curve(P, False, 24) if len(P) > 2 else [tuple(np.array(P[0]) + (np.array(P[1]) - np.array(P[0])) * t) for t in np.linspace(0, 1, 40)]
        for i, (x, y) in enumerate(Q): t = i / (len(Q) - 1); r = w / 2 * (1 - .55 * abs(2 * t - 1) ** 2 if taper else 1) * S; x, y = (x + M) * S, (y + M) * S; d.ellipse([x - r, y - r, x + r, y + r], fill=1)
        m = np.array(im).reshape(N, S, N, S).mean((1, 3)) > .42; m = m & clip if clip is not None else m; s.put(m, c)
    def image(s): return np.dstack([s.c, s.a * 255]).astype(np.uint8)[M:-M]
mirror = lambda P, x=56: [(2 * x - a, b) for a, b in P][::-1]

def eye(g, x, y, rx, ry, iris, look=(1, 0), shut=False, lid=None, skin=None, clip=None):
    if shut: g.line([(x - rx, y), (x, y + ry * .45), (x + rx, y)], 2); return
    m = g.oval(x, y, rx, ry, '#fdf8ee', '#c9c6dd', line=1, shade=(0, -2)); g.oval(x + look[0], y + look[1], rx * .55, ry * .72, iris, line=0, clip=m); g.oval(x + look[0], y + look[1], rx * .32, ry * .48, INK, line=0, clip=m); g.oval(x + look[0] - 1.2, y + look[1] - 1.6, 1.1, 1.1, '#ffffff', line=0, clip=m)
    if lid: g.shape(lid, skin, line=0, raw=True, clip=m); g.line(lid[-2:][::-1], 2.2)
def grin(g, x, y, w, h, tongue=True):
    m = g.shape([(x - w, y), (x, y - 1), (x + w, y), (x + w * .72, y + h * .8), (x, y + h), (x - w * .72, y + h * .8)], '#4a0f20', line=1, sharp=(0, 2)); g.shape([(x - w, y - 2), (x + w, y - 2), (x + w * .8, y + 2.4), (x - w * .8, y + 2.4)], '#fdf8ee', line=0, clip=m, raw=True)
    if tongue: g.oval(x + 1, y + h, w * .55, h * .36, '#d8504e', line=0, clip=m)

def marshal(mouth=0, shut=False):
    g = Page(); blue, bd, bl, skin, sd, sl = '#3f6488', '#243c5c', '#6c93b3', '#f0b48c', '#c4745c', '#ffd9b4'
    g.shape([(-20, 116), (0, 97), (18, 88), (40, 84), (72, 84), (94, 88), (112, 97), (134, 130), (-20, 130)], blue, bd, bl, shade=(12, 0), lit=(2, 4)); g.line([(57, 92), (57, 112)], 1.6)
    for q in (0, 1): P = [(3, 95), (22, 86), (31, 89), (10, 101)]; g.shape(P if not q else mirror(P, 56), '#f2b632', '#b8701e', '#ffe58a', raw=True, line=1, shade=(2, 2), lit=(1, 2))
    g.shape([(35, 92), (36, 76), (77, 76), (79, 92), (57, 99)], blue, bd, bl, shade=(8, 2), sharp=(0, 1, 2, 3, 4)); g.line([(57, 84), (57, 98)], 1.6)
    for x in (45, 69): g.shape([(x - 4, 87), (x + 4, 87), (x + 4, 94), (x - 4, 94)], '#c8352e', line=0, raw=True); g.oval(x, 90.5, 1.7, 1.7, '#ffe58a', line=0)
    for i, c in enumerate(('#c8352e', '#f3e6c4', '#3f7fc0', '#f2b632', '#4a9a58', '#8a4a9c')): x, y = 74 + i % 3 * 7, 102 + i // 3 * 5; g.shape([(x, y), (x + 6, y), (x + 6, y + 4), (x, y + 4)], c, line=0 if i else 0, raw=True); 
    g.oval(29, 58, 5, 8, skin, sd, line=2, shade=(3, 2)); g.oval(85, 58, 4, 8, skin, sd, line=2, shade=(3, 2)); g.line([(28, 55), (30, 59), (28, 62)], 1.4, sd)
    drop = [0, 3, 6][mouth]; h = g.shape([(31, 40), (31, 58), (33, 70), (38, 80 + drop * .6), (48, 87 + drop), (66, 87 + drop), (77, 80 + drop * .6), (82, 70), (83, 58), (83, 40)], skin, sd, sl, shade=(9, 3), lit=(2, 0))
    g.shape([(30, 40), (38, 40), (37, 52), (34, 60), (30, 60)], '#e9e6dc', '#aaa9bd', line=0, clip=h, raw=True, shade=(2, 0)); g.shape([(84, 40), (78, 40), (79, 52), (81, 60), (84, 60)], '#aaa9bd', line=0, clip=h, raw=True)
    g.line([(37, 64), (42, 67), (46, 66)], 1.4, sd); g.line([(78, 64), (73, 67), (70, 66)], 1.4, '#9c5048'); g.line([(35, 72), (38, 77)], 1.4, sd); g.line([(54, 85 + drop), (58, 83.5 + drop), (61, 85 + drop)], 1.6, sd)
    eye(g, 46, 57, 5.5, 5, '#3f8fd8', (1.5, .5), shut); eye(g, 69, 57, 5, 5, '#3f8fd8', (1, .5), shut)
    if mouth: grin(g, 57, 79, 9 + mouth, 5 + mouth * 3)
    else: g.line([(50, 82), (57, 81), (65, 82)], 2)
    g.shape([(57, 72), (68, 71), (77, 75), (86, 73), (81, 81), (70, 82), (58, 78), (45, 82), (34, 81), (28, 72), (37, 75), (47, 71)], '#f6f3e8', '#b4b3c8', line=2, shade=(1, 3), sharp=(0, 3, 9)); 
    for a in ((40, 76, 44, 80), (48, 74, 51, 78), (66, 74, 64, 78), (75, 76, 71, 80)): g.line([a[:2], a[2:]], 1.2, '#b4b3c8')
    # A nose with a few campaigns in it.
    g.shape([(56, 55), (61, 55), (63, 61), (67, 66), (66, 71), (61, 73), (55, 73), (50, 70), (51, 65), (55, 61)], '#ee9c78', '#c06a54', '#ffcfaa', line=0, shade=(3, 2), lit=(2, 1)); g.line([(66, 64), (68, 69), (64, 73), (58, 74), (52, 73), (49.5, 69)], 1.6)
    g.shape([(35, 47), (45, 49), (53, 54), (51, 50), (44, 44), (36, 43)], '#f6f3e8', '#b4b3c8', line=1, shade=(0, 2)); g.shape([(80, 47), (71, 49), (62, 54), (64, 50), (71, 44), (79, 43)], '#f6f3e8', '#b4b3c8', line=1, shade=(0, 2))
    g.shape([(28, 33), (57, 30), (87, 33), (86, 44), (57, 41), (29, 44)], '#1d2438', '#10131f', '#3a4766', line=2, raw=True, shade=(10, 0), lit=(0, 2))
    g.shape([(28, 34), (13, 23), (15, 11), (34, 3), (58, 1), (82, 3), (100, 11), (102, 23), (87, 34), (57, 30)], blue, bd, bl, shade=(13, 1), lit=(3, 3), sharp=(0, 8)); g.line([(13, 20), (15, 24), (28, 33)], 1.5, '#f2b632'); g.line([(28, 33), (57, 29), (87, 33)], 2.2, '#f2b632', taper=False); g.line([(87, 33), (100, 24), (102, 20)], 1.5, '#b8701e')
    g.shape([(27, 43), (57, 39), (88, 43), (84, 50), (71, 53), (57, 54), (43, 53), (31, 50)], '#141722', None, None, line=2, sharp=(0, 2)); g.line([(33, 47), (44, 44.5), (54, 44)], 2, '#8fb0cc'); g.line([(29, 42), (57, 38), (86, 42)], 1.6, '#f2b632', taper=False)
    for q in (0, 1): P = [(57, 20), (42, 12), (40, 16), (44, 21), (57, 26)]; g.shape(P if not q else mirror(P, 57), '#f2b632', '#b8701e', '#ffe58a', raw=True, line=1, shade=(1, 2), lit=(0, 2))
    g.oval(57, 19, 5.5, 7, '#f2b632', '#b8701e', '#ffe58a', line=1, shade=(2, 2), lit=(2, 2)); g.oval(57, 19, 2.2, 3, '#c8352e', line=0); return g.image()

def sergeant(mouth=0, shut=False):
    g = Page(); cl, cd, cl2, skin, sd, sl, hat, hd, hl = '#7d8c55', '#4b5a3a', '#a8b478', '#9a5c3a', '#66342a', '#c98a5a', '#c9a862', '#8a6840', '#ecd49a'
    g.shape([(-22, 116), (-2, 96), (16, 87), (40, 83), (74, 83), (96, 87), (114, 96), (136, 116), (134, 130), (-20, 130)], cl, cd, cl2, shade=(14, 0), lit=(2, 4)); g.line([(57, 98), (57, 112)], 1.6)
    g.shape([(40, 74), (74, 74), (78, 90), (57, 98), (36, 90)], skin, sd, None, shade=(12, 0), line=2, sharp=(0, 1)); g.shape([(38, 87), (57, 94), (76, 87), (75, 95), (57, 102), (39, 95)], '#39432e', '#242c22', line=2, sharp=(0, 2, 3, 5), shade=(8, 0))
    g.shape([(36, 85), (28, 90), (36, 103), (51, 98)], cl, cd, cl2, raw=True, shade=(2, 3)); g.shape([(78, 85), (86, 90), (78, 103), (63, 98)], cd, None, None, raw=True)
    g.shape([(8, 103), (26, 103), (26, 108), (8, 108)], '#2a3222', line=1, raw=True); g.line([(11, 105.5), (23, 105.5)], 1.2, cl2)
    g.oval(30, 57, 4.5, 7, skin, sd, line=2, shade=(3, 2)); g.oval(85, 57, 4, 7, skin, sd, line=2, shade=(3, 2))
    drop = [0, 4, 8][mouth]; h = g.shape([(32, 38), (32, 58), (33, 72), (37, 81 + drop * .6), (46, 88 + drop), (68, 88 + drop), (78, 81 + drop * .6), (82, 72), (83, 58), (83, 38)], skin, sd, sl, shade=(9, 3), lit=(2, 0), sharp=(4, 5)); 
    g.shape([(31, 38), (37, 38), (36, 58), (31, 60)], '#1d1418', line=0, clip=h, raw=True); g.shape([(84, 38), (79, 38), (79, 58), (84, 60)], '#1d1418', line=0, clip=h, raw=True)
    g.shape([(30, 36), (84, 36), (84, 49), (57, 53), (30, 49)], sd, line=0, clip=h, raw=True)
    for x, q in ((46, 1), (69, -1)):       # level eyes under a heavy lid
        eye(g, x, 58, 5, 3.6, '#5a2d16', (1, .2), shut)
        if not shut: g.shape([(x - 6, 53), (x + 6, 53), (x + 6, 56.4), (x - 6, 56.4)], sd, line=0, raw=True); g.line([(x - 5.5, 56.8), (x + 5.5, 56.8)], 1.8, taper=False); g.line([(x - 3.5, 62.6), (x + 3.5, 62.6)], 1.1, sd)
    g.shape([(37, 50), (45, 49), (53, 53), (53, 55.6), (45, 52.6), (37, 53)], '#1a1014', line=0); g.shape([(79, 50), (71, 49), (63, 53), (63, 55.6), (71, 52.6), (79, 53)], '#1a1014', line=0)
    g.shape([(57, 55), (62, 58), (65, 66), (66, 70), (61, 72), (53, 72), (49, 70), (51, 66), (54, 62)], '#a9683f', sd, sl, line=0, shade=(3, 2), lit=(2, 0)); g.line([(65, 66), (66.5, 70), (62, 72)], 1.6); g.line([(49, 69), (51, 72.6), (55, 73)], 1.6)
    g.line([(42, 64), (43, 72), (41, 78)], 1.5, sd); g.line([(74, 64), (73, 72), (75, 78)], 1.5, '#4a2220')
    if mouth: grin(g, 58, 77.5, 7 + mouth * 1.2, 4 + mouth * 3); 
    else: g.line([(48, 80.4), (53, 79), (63, 79), (68, 80.8)], 2); g.line([(53, 83.6), (62, 83.6)], 1.4, sd)
    g.line([(54, 88 + drop - 2.4), (61, 88 + drop - 2.4)], 1.3, sd)
    g.shape([(29, 30), (31, 14), (39, 5), (47, 8), (56, 2), (66, 8), (75, 5), (83, 14), (86, 30)], hat, hd, hl, shade=(12, 1), lit=(3, 2), sharp=(0, 8)); g.shape([(50, 8), (56, 4), (59, 9), (58, 24), (55, 24)], hd, line=0); g.line([(40, 8), (45, 16), (45, 24)], 1.5, hd); g.line([(74, 8), (70, 16), (70, 24)], 1.5, '#6f4f34')
    g.shape([(28, 27), (57, 31), (87, 27), (87, 35), (57, 39), (28, 35)], '#5a2f20', '#361a18', '#8a5434', raw=True, line=1, shade=(12, 0), lit=(0, 1)); g.oval(57, 32, 5, 5, '#f2b632', '#b8701e', '#ffe58a', line=1, shade=(2, 2), lit=(2, 2))
    g.shape([(1, 33), (16, 36), (34, 37), (57, 40), (80, 37), (98, 36), (113, 33), (104, 43), (82, 48), (57, 50), (32, 48), (10, 43)], hat, hd, hl, sharp=(0, 6), shade=(4, 4), lit=(0, 2)); return g.image()

def anchor(mouth=0, shut=False):
    g = Page(); red, rd, rl, skin, sd, sl, hair, hd, hl = '#d2383a', '#8a1c34', '#f47a64', '#f8c8a4', '#d98a74', '#ffe6cc', '#f0b03c', '#b0661e', '#ffe488'
    # Hair behind, then shoulders, then her.
    g.shape([(57, 4), (30, 8), (15, 24), (12, 48), (13, 68), (6, 80), (20, 84), (36, 80), (78, 80), (92, 84), (106, 79), (99, 67), (101, 46), (97, 23), (82, 8)], hd, '#7c3f1c', None, shade=(10, 0), sharp=(5, 10))
    g.shape([(-6, 124), (6, 101), (22, 92), (42, 88), (72, 88), (92, 92), (108, 101), (120, 124)], red, rd, rl, shade=(12, 0), lit=(2, 4)); g.shape([(45, 76), (69, 76), (70, 88), (76, 92), (57, 114), (38, 92), (44, 88)], skin, sd, None, line=2, shade=(10, 0)); g.shape([(45, 82), (69, 82), (66, 90), (57, 93), (47, 90)], sd, line=0)
    g.shape([(36, 87), (42, 86), (57, 112), (57, 118), (46, 118)], '#fdf8ee', '#c9c6dd', line=1, raw=True, shade=(1, 1)); g.shape([(78, 87), (72, 86), (57, 112), (57, 118), (68, 118)], '#c9c6dd', line=1, raw=True); g.shape([(34, 86), (24, 95), (32, 100), (28, 104), (46, 120), (50, 114)], red, rd, rl, line=2, raw=True, shade=(2, 3)); g.shape([(80, 86), (90, 95), (82, 100), (86, 104), (68, 120), (64, 114)], rd, line=2, raw=True); g.oval(90, 107, 2.4, 2.4, '#f2b632', '#b8701e', line=1, shade=(1, 1))
    drop = [0, 2, 5][mouth]; g.shape([(33, 36), (32, 54), (35, 68), (44, 80 + drop), (57, 87 + drop), (69, 80 + drop), (79, 68), (82, 54), (81, 36)], skin, sd, sl, shade=(7, 3), lit=(2, 0))
    g.oval(39, 68, 4, 2.6, '#f29c88', line=0); g.oval(76, 68, 3.4, 2.6, '#d9786a', line=0)
    for x, s, rx in ((46, -1, 6), (69, 1, 5.5)):
        if not shut: g.oval(x, 54, rx + 1.6, 6.6, '#b8708a', line=0)
        eye(g, x, 56, rx, 6, '#2fa08c', (.8, 0), shut)
        if not shut: g.line([(x - rx - .5, 53.5), (x, 49.6), (x + rx + .5, 53.5)], 2.4)
        g.line([(x + s * rx, 53), (x + s * (rx + 3.4), 50.4)], 1.8); g.line([(x - s * 5.5, 45), (x, 41.8), (x + s * 7, 43.6)], 2.2, '#8a4a1c')
    g.line([(59, 57), (62, 65), (60, 68), (57, 68)], 1.6, '#b8604c'); 
    if mouth: grin(g, 58, 73, 7.5 + mouth, 5 + mouth * 2.4); g.line([(50 - mouth, 72.5), (55, 71.5), (58, 72.3), (61, 71.5), (66 + mouth, 72.5)], 2, '#c42c3c')
    else: g.shape([(48, 73), (54, 71.6), (58, 72.6), (62, 71.6), (68, 72.4), (63, 77.5), (57, 78.6), (52, 77)], '#d8384a', '#97203a', '#f58a80', line=0, shade=(1, 2), lit=(0, 1), sharp=(0, 4)); g.line([(47, 72.4), (54, 74.6), (62, 74.6), (69.5, 71.6)], 1.4, '#4a0f20')
    # The hair in front: one great wave from the parting.
    g.shape([(68, 11), (52, 4), (31, 8), (16, 24), (13, 46), (15, 63), (8, 77), (23, 78), (34, 66), (32, 52), (36, 40), (50, 33), (64, 24)], hair, hd, hl, shade=(3, 3), lit=(4, 4), sharp=(0, 6)); g.shape([(66, 11), (84, 10), (96, 24), (99, 46), (97, 62), (105, 76), (90, 78), (80, 64), (83, 50), (79, 36), (69, 25)], hair, hd, hl, shade=(5, 2), lit=(2, 3), sharp=(0, 5))
    for P, c in (([(60, 12), (40, 16), (25, 32), (22, 52)], hd), ([(64, 17), (46, 22), (32, 36), (28, 56), (20, 72)], hd), ([(50, 9), (32, 15), (21, 30)], hl), ([(74, 14), (87, 28), (91, 50), (95, 68)], hd), ([(70, 18), (81, 32), (86, 52), (90, 70)], '#7c3f1c')): g.line(P, 1.8, c)
    for x in (33, 82): g.oval(x, 71, 2.2, 2.8, '#f2b632', '#b8701e', '#ffe58a', line=1, shade=(1, 1), lit=(1, 1))
    return g.image()
if __name__ == '__main__':
    A = [f(m, b) for f in (marshal, sergeant, anchor) for m, b in ((0, 0), (1, 0), (2, 0), (0, 1))]
    Image.fromarray(np.vstack([np.hstack(A[i:i + 4]) for i in (0, 4, 8)])).save(sys.argv[1], optimize=True)
