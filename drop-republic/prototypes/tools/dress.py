"""Hats, hair, uniforms, paint and light. Coordinates are decimetres from the point between the eyes: x right, y up, z out."""
from cast import *
V0, F0, G0 = base()
IDX = {g: np.unique([i for f, h in zip(F0, G0) if h == g for i in f]) for g in ('body', *EYES, *TEETH, 'helper-tights')}
hexa = lambda h: (np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255) ** 2.2
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def mix(a, b, t): return a + (b - a) * t[..., None]
def noise(p, f, seed=0):
    p = p * f + seed * 17.3; i = np.floor(p).astype(int); u = p - i; u = u * u * (3 - 2 * u); r = 0
    for c in range(8):
        k = np.array([c & 1, c >> 1 & 1, c >> 2]); q = i + k; h = (q[..., 0] * 374761393 + q[..., 1] * 668265263 + q[..., 2] * 1274126177) & 0xffffffff; h = ((h ^ (h >> 13)) * 1103515245) & 0xffffffff
        r = r + (h ^ (h >> 16)) % 65536 / 65535 * np.prod(np.where(k, u, 1 - u), -1)
    return r

@functools.lru_cache(None)
def lips():
    m = np.zeros(len(V0))
    for t in ('mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr'):
        i, d = target(t); m[i] = np.maximum(m[i], np.linalg.norm(d, axis=1))
    return m / m.max()

def lathe(prof, n, c=(0, 0, 0), sx=1, sz=1, arc=(0, 360), wob=None):
    """Spins (radius, height) round the vertical. Angle 0 faces out."""
    full = arc[1] - arc[0] >= 360; a = np.radians(np.linspace(*arc, n + (0 if full else 1), endpoint=not full)); V = []
    for j, (r, y) in enumerate(prof):
        R = np.full(len(a), r, float) if wob is None else wob(a, r, y)
        V.append(np.stack([np.sin(a) * R * sx + c[0], np.full(len(a), y) + c[1], np.cos(a) * R * sz + c[2]], 1))
    m = len(a); T = []
    for j in range(len(prof) - 1):
        for i in range(m if full else m - 1):
            p, q = j * m + i, j * m + (i + 1) % m; T += [[p, q, q + m], [p, q + m, p + m]]
    return np.concatenate(V), np.array(T, np.int32)
def box(c, s, rot=0):
    s = np.array(s) / 2; V = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * s; a = np.radians(rot); V = V @ np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]]) + c
    return V, np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]], np.int32)
def tilt(V, deg, o): a = np.radians(deg); o = np.array(o); q = V - o; return np.stack([q[:, 0], q[:, 1] * np.cos(a) - q[:, 2] * np.sin(a), q[:, 1] * np.sin(a) + q[:, 2] * np.cos(a)], 1) + o

def f_mouth(s):
    i = np.nonzero(lips() > .3)[0]; L = s.W[i]; top = L[L[:, 1] > np.median(L[:, 1])]; return np.array([0, top[:, 1].max(), top[:, 2].max()])

class Figure:
    def __init__(s, who, seg=48, low=False, **expr):
        s.who = who; s.low = low; W = person(who, **expr); N0 = person(who); s.o = np.concatenate([N0[IDX[e]] for e in EYES]).mean(0); s.o[2] = N0[IDX['body']][:, 2][np.abs(N0[IDX['body']][:, 1] - s.o[1]) < .1].max(); W = W - s.o; W[IDX[TEETH[1]]] += np.array([0, -.42, -.08]) * expr.get('mouth_open', 0); s.neutral = N0 - s.o; s.W = W; s.parts = []
        s.eye = [N0[IDX[e]].mean(0) - s.o for e in EYES]; s.er = np.ptp(N0[IDX[EYES[0]]][:, 0]) / 2
        H = s.neutral; skull = H[IDX['body']]; band = skull[np.abs(skull[:, 1] - .62) < .12]; s.hx, s.hz = np.abs(band[:, 0]).max(), np.ptp(band[:, 2]) / 2; s.hc = band[:, 2].mean() * 0 + (band[:, 2].max() + band[:, 2].min()) / 2; s.top = skull[:, 1].max()
        near = W[:, 1] > -3.3; bare = H[:, 1] < {'marshal': .64, 'sergeant': .46, 'anchor': 9}[who]
        s.add('skin', W, tris(('body',), near & bare & (H[:, 1] > -1.95)), smooth=True)
        for e in EYES: s.add('eye', W, tris((e,)))
        s.add('teeth', W, tris(TEETH)); T = tris(('helper-tights',), near)
        C = W.copy(); n = normals(C, T); C += n * .05; s.add('coat', C, T)
        getattr(s, who)(seg)
    def add(s, mat, V, T, smooth=True, sharp=False):
        used, inv = np.unique(T, return_inverse=True); V = V[used]; T = inv.reshape(-1, 3).astype(np.int32)
        if sharp: V = V[T].reshape(-1, 3); T = np.arange(len(V), dtype=np.int32).reshape(-1, 3)
        s.parts.append((mat, V, T, normals(V, T), used))
    def ring(s, prof, seg, grow=0, **k): return lathe(prof, seg, (0, 0, s.hc), s.hx + grow, s.hz + grow, **k)
    def marshal(s, seg):
        o = (0, .52, s.hc); up = lambda V: tilt(V, -7, o)
        dome = lambda a, r, y: r * (1 + .0 * a)
        def crown(V): V = V.copy(); k = (V[:, 1] - .75).clip(0); V[:, 1] += (V[:, 2] - s.hc) * .26 * np.minimum(1, k * 3); return V
        V, T = s.ring([(1.03, .5), (1.045, .8)], seg); s.add('band', up(V), T)
        V, T = s.ring([(1.045, .8), (1.09, .83), (1.045, .86)], seg); s.add('gold', up(crown(V)), T)
        V, T = s.ring([(1.045, .85), (1.2, 1.02), (1.36, 1.2), (1.385, 1.27), (1.34, 1.33), (1.0, 1.36), (.5, 1.39), (.001, 1.4)], seg); s.add('cap', up(crown(V)), T)
        V, T = s.ring([(1.385, 1.255), (1.4, 1.27), (1.385, 1.29)], seg); s.add('gold', up(crown(V)), T)
        P = [(1.02, .55), (1.02, .55), (1.2, .49), (1.36, .41), (1.48, .31), (1.47, .29), (1.02, .5)]
        V, T = s.ring(P, seg // 2, arc=(-74, 74), wob=lambda a, r, y: 1.02 + (r - 1.02) * np.cos(a * 1.18).clip(0) ** .55); s.add('peak', up(V), T)
        V, T = s.ring([(1.06, .555), (1.1, .585), (1.06, .615)], seg // 2, arc=(-74, 74)); s.add('gold', up(V), T)
        z = s.hc + (s.hz) * 1.22; b = lathe([(.001, .02), (.15, 0), (.17, -.03)], 10); B = b[0][:, [0, 2, 1]] * [1, 1.15, 1] + [0, 1.08, z + .1]; s.add('gold', up(B), b[1])
        for q in (-1, 1): V, T = box((q * .2, 1.06, z + .06), (.26, .07, .04), q * 24); s.add('gold', up(V), T, sharp=True)
        n = 5 if s.low else 15; u = np.linspace(-1, 1, n); m = f_mouth(s); G = []
        for j, (dy, dz) in enumerate([(.115, .0), (.085, .075), (.02, .095), (-.045, .06), (-.05, .0)]):
            for q in u: a = abs(q); G.append([q * .37, m[1] + .075 + dy * (1 - .5 * a) - .11 * a ** 2.2, m[2] - .02 + dz * (1 - .55 * a * a) - .20 * a ** 2])
        T = [t for j in range(4) for i in range(n - 1) for t in ([j * n + i, j * n + i + n, j * n + i + n + 1], [j * n + i, j * n + i + n + 1, j * n + i + 1])]; s.add('tash', np.array(G), np.array(T, np.int32))
        for q in (-1, 1): V, T = box((q * 1.42, -1.74, -.95), (.86, .07, .46), q * -14); s.add('board', V, T, sharp=True)
    def sergeant(s, seg):
        o = (0, .5, s.hc); up = lambda V: tilt(V, 9, o)
        def brim(a, r, y): return r
        V, T = s.ring([(1.02, .52), (1.5, .5), (1.94, .47), (1.97, .49), (1.94, .52), (1.5, .55), (1.03, .58)], seg); V[:, 1] += .10 * (np.abs(V[:, 0]) / 1.4) ** 2; s.add('hat', up(V), T)
        dent = lambda a, r, y: r * (1 - (.30 * sm(.95, 1.62, np.array(y)) * (np.abs(np.cos(2 * a)) ** 3 if 0 else np.cos(2 * a - 0) ** 8)))
        V, T = s.ring([(1.03, .56), (1.0, .9), (.94, 1.2), (.84, 1.45), (.66, 1.62), (.36, 1.7), (.001, 1.68)], seg, wob=dent); s.add('hat', up(V), T)
        V, T = s.ring([(1.05, .57), (1.055, .6), (1.04, .76), (1.02, .765)], seg); s.add('strap', up(V), T)
        b = lathe([(.001, .03), (.1, .02), (.13, -.01)], 8); s.add('gold', up(b[0][:, [0, 2, 1]] + [0, .82, s.hc + s.hz * 1.05]), b[1])
    def anchor(s, seg):
        # A newsreader's blow-dry, parted on her left: locks of hair running from the parting down.
        n = 17 if s.low else seg * 2 + 1; a = np.radians(np.linspace(-180, 180, n)); rows = 8 if s.low else 19; V = np.zeros((rows, n, 3)); ab = np.abs(a); part = np.array([.26, s.top + .20, s.hc + .10])
        open_ = 1 - sm(.70, .98, ab); fringe = .80 - .46 * sm(.35, -.85, a) - .30 * sm(.45, .95, a); lock = (0 if s.low else 1) * (.035 * np.sin(a * 13) + .02 * np.sin(a * 29 + 1))
        end = open_ * fringe + (1 - open_) * (-1.22 + .16 * sm(1.2, 3.1, ab) + 2.2 * lock); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
        for j in range(rows):
            t = j / (rows - 1); up = min(1, t / .42); dn = max(0, (t - .42) / .58); w = np.sin(up * np.pi / 2) ** .9
            puff = .13 + .10 * np.sin(up * np.pi) + lock * (.4 + .6 * w) + (1 - open_) * (.10 * np.sin(dn * np.pi * .9) - .30 * sm(.72, 1, np.array(dn))) + open_ * (.05 + .10 * np.sin(dn * np.pi))
            R = d * [s.hx, 0, s.hz] + [0, 0, s.hc] + d * puff[:, None]; V[j] = part * (1 - w) + R * w
            V[j, :, 1] = .72 + (part[1] - .72) * np.cos(up * np.pi / 2) ** 1.15 + dn * (end - .72)
        T = []
        for j in range(rows - 1):
            for i in range(n - 1): p = j * n + i; T += [[p, p + n, p + n + 1], [p, p + n + 1, p + 1]]
        T = np.array(T, np.int32); V = V.reshape(-1, 3); s.add('hair', V, T); s.add('under', V - normals(V, T) * .05, T[:, ::-1])
        for q in (-1, 1):
            V, T = lathe([(.001, .07), (.06, .035), (.07, 0), (.06, -.035), (.001, -.07)], 8, (q * .80, -.52, -.72)); s.add('gold', V, T)
    def mesh(s):
        V, T, N, M, k = [], [], [], [], 0
        for i, (m, v, t, n, u) in enumerate(s.parts): V.append(v); T.append(t + k); N.append(n); M.append(np.full(len(t), i)); k += len(v)
        s.V, s.T, s.N, s.M = map(np.concatenate, (V, T, N, M)); s.lip = np.concatenate([lips()[u] if m == 'skin' else np.zeros(len(v)) for m, v, t, n, u in s.parts]); s.H = np.concatenate([s.neutral[u] if m == 'skin' else v for m, v, t, n, u in s.parts]); return s

SKIN = {'marshal': ('#d8a183', '#b9654f', '#8d5a4a'), 'sergeant': ('#8a5638', '#7a3b28', '#3d2219'), 'anchor': ('#ecbd9c', '#dd7f69', '#a56a55')}
LIP = {'marshal': '#a8604f', 'sergeant': '#6f3a30', 'anchor': '#b8322f'}; IRIS = {'marshal': '#5b86ad', 'sergeant': '#4a2a16', 'anchor': '#3f7f6b'}
HAIR = {'marshal': '#cfcbc2', 'sergeant': '#17110f', 'anchor': '#cf9440'}
CLOTH = {'marshal': {'coat': '#33434f', 'collar': '#33434f', 'cap': '#33434f', 'band': '#171c22', 'peak': '#0e1013', 'gold': '#e0a93a', 'board': '#c08f30', 'tash': '#d5d1c7'}, 'sergeant': {'coat': '#6b7050', 'collar': '#5c6144', 'hat': '#8a7a50', 'strap': '#3a2416', 'gold': '#d8a83c'}, 'anchor': {'coat': '#a5262b', 'collar': '#e9e4d8', 'gold': '#e0b04a', 'hair': '#cf9440', 'under': '#5a3514'}}
SPEC = {'peak': (1.0, 40), 'gold': (1.1, 22), 'hair': (.35, 16), 'tash': (.1, 10), 'eye': (1.0, 90), 'skin': (.16, 12), 'strap': (.3, 20), 'band': (.12, 10)}

def paint(f, mat, P, H, lip):
    """Albedo at points of one part. P is where they are, H where they would be on a face at rest."""
    who = f.who; x, y, z = H.T; ax = np.abs(x)
    if mat == 'eye':
        c = f.eye[0] if P[:, 0].mean() * f.eye[0][0] > 0 else f.eye[1]; q = (P - c) / f.er; look = np.array([0, -.02, 0]); d = np.hypot(q[:, 0] - look[0] + (.05 if c[0] < 0 else -.05), q[:, 1] - look[1]); col = mix(hexa('#e9e0d6') * np.ones((len(P), 3)), hexa('#c98a7c'), sm(.55, 1.0, np.abs(q[:, 0])) * .6)
        ir = hexa(IRIS[who]) * (.7 + .9 * sm(.1, .4, d))[:, None]; col = np.where((d < .47)[:, None], ir, col); col = mix(col, hexa('#0a0808'), sm(.43, .47, d) * (1 - sm(.47, .53, d))); return np.where((d < .2)[:, None], hexa('#050404'), col)
    if mat == 'teeth': return np.ones((len(P), 3)) * hexa('#d8cdb8')
    if mat != 'skin':
        col = np.ones((len(P), 3)) * hexa(CLOTH[who][mat]); px, py, pz = P.T
        if mat == 'hair': a = np.arctan2(px - .1, pz - f.hc); s = noise(np.stack([a * 9, py * .5, 0 * a], 1), 1.6, 3); col = col * (.62 + .75 * s)[:, None]; col = mix(col, hexa('#7a4a1c'), sm(.35, 0, s) * .5); return col
        if mat == 'tash': return col * (.6 + .6 * noise(P * [1, .25, 1], 26, 9))[:, None]
        if mat in ('coat', 'cap', 'hat', 'collar'): col = col * (.88 + .2 * noise(P, 7, 5))[:, None]
        if mat == 'coat' and who != 'anchor':
            edge = -1.80 + .30 * np.clip(-pz - .5, 0, 1); rad = np.hypot(px / .70, (pz - f.hc + .12) / .74); neck = (py > edge - .1) & (rad < 1)
            if who == 'marshal': tab = neck & (np.abs(np.abs(px) - .27) < .13) & (pz > -.75) & (py < edge + .30) & (py > edge + .06); col = np.where(tab[:, None], hexa('#a8332b'), col); col = np.where((np.hypot(np.abs(px) - .27, py - edge - .18) < .05)[:, None] & tab[:, None], hexa('#f0c050'), col); col = np.where(((np.abs(rad - 1.03) < .035) & (py > edge - .3))[:, None], hexa('#e0a93a'), col)
            else: col = np.where(neck[:, None], hexa('#39402c'), col); v = (np.abs(px) < .30 + (py - edge) * .75) & (pz > -.9) & ~neck; col = np.where(v[:, None], hexa('#39402c'), col); lap = (np.abs(np.abs(px) - .42 - (py - edge) * .6) < .15) & (py > edge - .42) & ~neck & ~v & (pz > -.95); col = np.where(lap[:, None], hexa('#7b8060'), col)
        if mat == 'coat' and who == 'marshal':
            col = mix(col, hexa('#11161b'), (sm(.012, .0, np.abs(px + .0) - .012)) * .8)
            for i in range(3): col = np.where((np.hypot(px - .16, py + 2.12 + i * .36) < .05)[:, None], hexa('#e0a93a'), col)
            for r in range(3):
                for k in range(4): bx, by = .62 + k * .17, -2.32 - r * .1; hit = (np.abs(px - bx) < .075) & (np.abs(py - by) < .04) & (pz > -.9); c = ['#b03028', '#e4d9b8', '#2f5f96', '#d29a2e', '#3f7a4a', '#7a2f6a'][(r * 5 + k * 2) % 6]; col = np.where(hit[:, None], hexa(c), col); col = np.where((hit & (np.abs(px - bx) < .018))[:, None], hexa(['#e4d9b8', '#b03028'][(r + k) % 2]), col)
        if mat == 'coat' and who == 'sergeant':
            col = mix(col, hexa('#2f3320'), sm(.012, 0, np.abs(px) - .01) * .8); hit = (np.abs(ax_ := np.abs(px) - .85) < .27) & (np.abs(py + 2.42) < .012); col = np.where(hit[:, None], hexa('#3c4129'), col); tag = (np.abs(px + .85) < .25) & (np.abs(py + 2.3) < .065) & (pz > -.9); col = np.where(tag[:, None], hexa('#22261a'), col)
        if mat == 'coat' and who == 'anchor':
            v = .10 + (py + 2.75) * .42; inside = (np.abs(px) < v) & (pz > -.9); lap = (np.abs(px) < v + .24 - np.abs(py + 2.15) * .12) & ~inside & (pz > -.9); col = np.where(lap[:, None], hexa('#8a1c22'), col); col = np.where(((np.abs(np.abs(px) - v - .24 + np.abs(py + 2.15) * .12) < .014) & (pz > -.9))[:, None], hexa('#4d0f14'), col); col = np.where(inside[:, None], hexa('#ece6da'), col); bare = (np.abs(px) < v - .13) & (pz > -.9) & (py > -2.5) | (np.hypot(px / .74, (pz - f.hc + .12) / .78) < 1) & (py > -1.95) & ~(inside & (np.abs(px) > v - .13)); col = np.where(bare[:, None], hexa(SKIN['anchor'][0]), col)
            pin = (np.hypot(px - .74, py + 2.2) < .055) & (pz > -.9); col = np.where(pin[:, None], hexa('#e0b04a'), col)
        if mat == 'collar' and who == 'marshal': hit = (np.abs(np.abs(px) - .30) < .10) & (pz > -.4); col = np.where(hit[:, None], hexa('#a8332b'), col); col = np.where((np.hypot(np.abs(px) - .30, py + 1.5) < .04)[:, None] & hit[:, None], hexa('#e8b94a'), col)
        return col
    base_, blush, dark = map(hexa, SKIN[who]); ex, ey = abs(f.eye[0][0]), f.eye[0][1]; col = np.ones((len(P), 3)) * base_
    col = col * (.93 + .14 * noise(H, 3.2, 1) + .05 * noise(H, 16, 2))[:, None]
    nose = np.exp(-(x ** 2 / .035 + (y + .42) ** 2 / .05)) * (z > -.12); chk = np.exp(-((ax - .46) ** 2 / .05 + (y + .42) ** 2 / .05)); earm = sm(.68, .76, ax) * sm(.35, .1, np.abs(y + .2)) * (z < -.6)
    old = who == 'marshal'; col = mix(col, blush, np.clip((.42 if old else .3) * nose + (.38 if who != 'sergeant' else .2) * chk + .45 * earm, 0, .8))
    sock = np.exp(-((ax - ex) ** 2 / .06 + (y - ey) ** 2 / .022)); col = mix(col, dark, sock * (.4 if who != 'anchor' else .22))
    # Lids, brows and the shadow of a beard.
    if who == 'anchor': col = mix(col, hexa('#7d4a58'), np.exp(-((ax - ex) ** 2 / .035 + (y - ey - .10) ** 2 / .005)) * .75)
    bx = (ax - ex + .17) / .42; arch = {'marshal': .235 + .05 * np.sin(np.clip(bx, 0, 1) * 2.2), 'sergeant': .20 + .10 * np.sin(np.clip(bx, 0, 1) * 2.3), 'anchor': .285 + .055 * np.sin(np.clip(bx, 0, 1) * 2.4)}[who]; th = {'marshal': .062, 'sergeant': .05, 'anchor': .03}[who] * (1.15 - .75 * np.clip(bx, 0, 1))
    brow = sm(1.35, .75, np.abs(y - ey - arch) / th) * sm(-.06, .04, bx) * sm(1.08, .95, bx) * (z > -.75); brow = brow * (.72 + .5 * noise(H * [1, .3, 1], 30, 4)).clip(0, 1); col = mix(col, hexa({'marshal': '#d8d4ca', 'sergeant': '#120c0a', 'anchor': '#7a4f22'}[who]), brow * .95)
    if who != 'anchor':
        jaw = sm(-.55, -.72, y) * sm(-1.25, -1.05, y) * (z > -.95); up = np.exp(-((y + .63) ** 2 / .006)) * sm(.4, .3, ax) * (z > -.4); col = mix(col, hexa('#7e7370' if old else '#2a1812'), np.clip(np.maximum(jaw, up), 0, 1) * (.30 if old else .38))
    hm = {'marshal': sm(.0, .12, y - .30 + .55 * sm(-.5, -.85, z)), 'sergeant': sm(.0, .10, y - .30 + .6 * sm(-.5, -.8, z)), 'anchor': sm(.5, .62, y)}[who] * sm(-.45, -.62, z + 0 * y)
    if who != 'anchor': side = sm(-.62, -.74, z) * sm(-.42, -.25, y) * (1 - earm); col = mix(col, hexa(HAIR[who]), np.clip(np.maximum(hm, side) * 1.0, 0, 1) * (.9 if old else .8) * (ax < .80 + .4 * (y > .1)))
    col = mix(col, hexa(LIP[who]), np.clip(lip * 2.4, 0, 1) * (.85 if who == 'anchor' else .5))
    return col

def light(f, P, N, key=(-.55, .62, .62), size=220, n=26, soft=False):
    """Sky visibility from n directions plus one shadowed key light."""
    rng = np.random.default_rng(4); i = np.arange(n) + .5; ph = np.arccos(1 - i / n * 1.25); th = np.pi * (1 + 5 ** .5) * i; D = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1); D = np.concatenate([[np.array(key) / np.linalg.norm(key)], D]); out = np.zeros(len(P)); tot = 0; kv = None
    for k, d in enumerate(D):
        u = np.cross([0, 1, .01], d); u /= np.linalg.norm(u); v = np.cross(d, u); R = np.stack([u, v, d], 1); s = size * (2 if k == 0 else 1); q = f.V @ R; lo = q.min(0); sc = (s - 4) / np.ptp(q[:, :2], axis=0).max(); W = lambda A: np.stack([(A[:, 0] - lo[0]) * sc + 2, (A[:, 1] - lo[1]) * sc + 2, A[:, 2]], 1); Z = raster(W(q), f.T, s, s)[0]
        c = W((P + N * .035) @ R); xi, yi = c[:, 0].astype(int).clip(1, s - 2), c[:, 1].astype(int).clip(1, s - 2); b = .05
        if k == 0: vis = sum((Z[yi + dy, xi + dx] < c[:, 2] + b) * 1. for dx in (-1, 0, 1) for dy in (-1, 0, 1)) / 9; kv = vis * np.clip(N @ d, 0, 1)
        else: w = np.clip(N @ d, 0, 1); out += w * (Z[yi, xi] < c[:, 2] + b); tot += .27
    return kv, out / (n * .27)

def shade(f, P, N, mat, alb, kv, sky, view=(0, 0, 1), rim=1):
    v = np.array(view) / np.linalg.norm(view); k = np.array([-.55, .62, .62]); k /= np.linalg.norm(k); h = (k + v) / np.linalg.norm(k + v); sp = np.zeros(len(P)); 
    for m, (a, e) in SPEC.items(): sel = mat == m; sp[sel] = a * np.clip(N[sel] @ h, 0, 1) ** e * np.clip(kv[sel] * 3, 0, 1)
    r = np.clip(1 - N @ v, 0, 1) ** 2.2 * np.clip(N @ np.array([.85, .25, -.3]), 0, 1) * rim; bounce = np.clip(-N[:, 1], 0, 1) * .10
    L = kv[:, None] * [1.75, 1.58, 1.36] + sky[:, None] * [.40, .46, .58] + bounce[:, None] * [1.2, .8, .6]
    sk = mat == 'skin'; L[sk] += (np.exp(-((kv[sk] - .12) / .1) ** 2) * .16)[:, None] * [1.2, .25, .12]      # light bleeding through at the edge of shadow
    return alb * L + sp[:, None] * [1, .95, .85] + r[:, None] * [.5, .85, 1.5] * (.25 + alb.mean(1))[:, None]

def render(f, W, H, yaw=18, pitch=0, zoom=1, cx=0, cy=-.35, ss=1, span=3.6):
    """Returns colour (linear), material names, normals, depth and the mask."""
    f.mesh(); o = (0, -.3, f.hc); w, h = W * ss, H * ss; Q = turn(f.V, yaw, pitch, 0, o); k = w / span * zoom; P2 = np.stack([w / 2 + (Q[:, 0] - cx) * k, h / 2 - (Q[:, 1] - cy) * k, Q[:, 2] * k], 1); Z, I, B = raster(P2, f.T, w, h); m = I >= 0; t = f.T[I[m]]; b = B[m][..., None]
    P = (f.V[t] * b).sum(1); N = (f.N[t] * b).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; Hh = (f.H[t] * b).sum(1); lp = (f.lip[t] * b[..., 0]).sum(1); pid = f.M[I[m]]; names = np.array([p[0] for p in f.parts])[pid]; alb = np.zeros((len(P), 3))
    for i in np.unique(pid): s = pid == i; alb[s] = paint(f, f.parts[i][0], P[s], Hh[s], lp[s])
    vd = turn(np.array([[0, 0, 1.]]), -yaw, 0, 0, (0, 0, 0))[0]; Nv = turn(N, yaw, pitch, 0, (0, 0, 0)); key = np.array([-.55, .62, .62]) @ np.linalg.inv(turn(np.eye(3), yaw, pitch, 0, (0, 0, 0))).T if 0 else turn(np.array([[-.55, .62, .62]]), -yaw, 0, 0, (0, 0, 0))[0]
    kv, sky = light(f, P, N, key); col = shade(f, P, Nv, names, alb, kv, sky)
    out = dict(col=np.zeros((h, w, 3)), alb=np.zeros((h, w, 3)), key=np.zeros((h, w)), sky=np.zeros((h, w)), n=np.zeros((h, w, 3)), z=Z / k, m=m, pid=np.full((h, w), -1), mat=np.full((h, w), '', dtype='<U8'), p=np.zeros((h, w, 3)))
    out['col'][m] = col; out['alb'][m] = alb; out['key'][m] = kv; out['sky'][m] = sky; out['n'][m] = Nv; out['pid'][m] = pid; out['mat'][m] = names; out['p'][m] = Hh; return out
srgb = lambda c: (np.clip(c / (1 + c * .18), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
if __name__ == '__main__':
    import sys
    from PIL import Image
    S = Image.new('RGB', (1260, 1200), (38, 60, 98))
    for i, w in enumerate(FACES):
        for j, y in enumerate((18, -32)):
            r = render(Figure(w), 420, 600, yaw=y, zoom=.98); im = np.array(S.crop((i * 420, j * 600, i * 420 + 420, j * 600 + 600))); im[r['m']] = srgb(r['col'])[r['m']]; S.paste(Image.fromarray(im), (i * 420, j * 600))
    S.save(sys.argv[1])
