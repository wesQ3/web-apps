"""The three broods. No skeleton to start from here: they are assembled from shells, horns and bad intentions."""
from dress import *
def weld(V, T):
    """Normals that ignore the seam where a surface meets itself."""
    _, k = np.unique(np.round(V, 4), axis=0, return_inverse=True); k = k.reshape(-1); W = np.zeros((k.max() + 1, 3)); W[k] = V; return normals(W, k[T].astype(np.int32))[k]
def grid(P, flip=False):
    r, c = P.shape[:2]; T = np.array([t for j in range(r - 1) for i in range(c - 1) for p in (j * c + i,) for t in ([p, p + c, p + c + 1], [p, p + c + 1, p + 1])], np.int32)
    uv = np.stack(np.meshgrid(np.linspace(0, 1, c), np.linspace(0, 1, r)), -1).reshape(-1, 2); return P.reshape(-1, 3), T[:, ::-1] if flip else T, uv
def blob(c, r, rows=6, cols=10, bend=None):
    t = np.linspace(0, np.pi, rows)[:, None]; a = np.radians(np.linspace(-180, 180, cols + 1))[None]; U = np.stack([np.sin(t) * np.sin(a), np.cos(t) * np.ones_like(a), np.sin(t) * np.cos(a)], -1); U = bend(U) if bend else U; return grid(U * r + c)
def horn(P, r, sides=5):
    """A tapering horn through the points P."""
    P = np.array(P, float); n = len(P); out = np.zeros((n, sides + 1, 3)); a = np.linspace(0, 2 * np.pi, sides + 1)
    for j in range(n): d = P[min(j + 1, n - 1)] - P[max(j - 1, 0)]; d /= np.linalg.norm(d); u = np.cross(d, [0, 0, 1.] if abs(d[2]) < .8 else [1., 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u); out[j] = P[j] + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) * max(.004, r * (1 - j / (n - 1)) ** .8)
    return grid(out[::-1])
BUGS = {'vermilion': '#c23a26', 'ochre': '#d4972a', 'viridian': '#4c9a3c'}
class Bug:
    def __init__(s, who): s.who = who; s.hc = -.95; s.parts = []; s.more = []; getattr(s, who)()
    def add(s, mat, m, both=False, **k):
        V, T, uv = m
        for q in (1, -1) if both else (1,):
            W = V * [q, 1, 1]; t = T if q > 0 else T[:, ::-1]; e = dict(k)
            if 'hinge' in e: e['hinge'] = [round(e['hinge'][0] * q, 2), *e['hinge'][1:3], q]
            s.parts.append((mat, W, t, weld(W, t), uv)); s.more.append(e)
    def thorax(s, spikes):
        s.add('shell', blob((0, -2.55, -1.35), (1.85, .95, .95), 5, 9, lambda U: U * (1 + .05 * np.cos(7 * np.arctan2(U[..., 0], U[..., 2])))[..., None]), share='back'); s.add('pale', blob((0, -1.75, -.95), (.62, .55, .62), 5, 8), share='neck')
        for P, r in spikes: s.add('horn', horn(P, r), True, share='horn')
    def vermilion(s):
        # The warrior: all mouth and crown.
        def brow(U): y = U[..., 1]; return U * (1 + .10 * np.sin(y * 9) * (1 - np.abs(y)) + .16 * np.exp(-((y - .15) / .22) ** 2) * (U[..., 2] > .2))[..., None]
        s.add('shell', blob((0, .28, -1.0), (1.02, .74, 1.0), 8, 12, brow), share='skull'); s.add('pale', blob((0, -.42, -.55), (.64, .56, .74), 6, 9), share='jaw'); s.add('maw', blob((0, -.62, -.02), (.33, .36, .24), 5, 7))
        s.add('horn', horn([(.52, -.30, .05), (.74, -.70, .30), (.52, -1.10, .52), (.10, -1.26, .58)], .20, 6), True, share='horn', hinge=[.52, -.3, 0]); s.add('horn', horn([(.24, -.30, .16), (.27, -.62, .36), (.14, -.86, .40)], .09, 4), True, share='horn')
        for x, y, r in ((.30, .20, .145), (.60, .34, .12), (.17, .52, .09), (.80, .10, .085)): s.add('lamp', blob((x, y, -.98 + 1.06 * np.sqrt(max(.05, 1 - (x / 1.1) ** 2 - ((y - .28) / .86) ** 2))), (r, r, r * .8), 4, 5), True, share='lamp')
        for x, y, X, Y, r in ((.24, .85, .34, 1.52, .13), (.62, .72, 1.02, 1.30, .14), (.90, .36, 1.52, .72, .14)): s.add('horn', horn([(x, y, -1.05), ((x + X) / 2 + .05, (y + Y) / 2 - .02, -1.05), (X, Y, -.95)], r), True, share='horn')
        s.thorax([([(1.05, -1.95, -1.0), (1.32, -1.35, -.85), (1.30, -.95, -.65)], .19)])
    def ochre(s):
        # The hopper: a long face, a great deal of eye and two feelers.
        def face(U): y = U[..., 1:2]; k = np.where(y > 0, 1.0, 1 + .38 * y); return np.concatenate([U[..., :1] * k, y, U[..., 2:] * (1 + .22 * np.minimum(0, y))], -1)
        s.add('shell', blob((0, -.02, -.95), (.78, 1.10, .80), 8, 11, face), share='skull'); s.add('shell', blob((0, .42, -1.75), (1.12, .92, .55), 6, 10), share='back')
        s.add('lamp', blob((.66, .32, -.62), (.32, .46, .42), 6, 8), True, share='lamp'); s.add('plate', blob((0, -.62, -.30), (.34, .34, .20), 5, 7), share='plate')
        s.add('horn', horn([(.20, -.80, -.12), (.34, -1.10, .08), (.16, -1.34, .16)], .12, 5), True, share='horn', hinge=[.2, -.8, 0]); s.add('horn', horn([(.44, -.62, -.36), (.66, -.98, -.10), (.50, -1.30, .08)], .085, 4), True, share='horn', hinge=[.44, -.62, 0])
        s.add('horn', horn([(.20, .82, -.40), (.46, 1.22, -.10), (.98, 1.42, .05), (1.55, 1.26, .10)], .055, 4), True, share='horn')
        for x, y in ((0, .56), (.20, .70)): s.add('lamp', blob((x, y, -.27 - x * .4), (.07, .07, .05), 4, 5), x > 0, share='lamp')
        s.thorax([([(1.10, -2.0, -1.1), (1.55, -1.55, -1.0), (1.72, -1.02, -.95)], .16), ([(.72, -1.85, -.9), (.95, -1.50, -.7), (.98, -1.22, -.6)], .12)])
    def viridian(s):
        # The plasma caster: a gun with a shield round it.
        n = 14; a = np.radians(np.linspace(-118, 118, n)); R = 1.62 + .20 * np.cos(a * 6); P = np.stack([np.stack([np.sin(a) * R * k, .02 + np.cos(a) * R * k * .92, 0 * a - 1.25 - .30 * k + .34 * k * k], -1) for k in (.35, .72, 1.0)]); s.add('plate', grid(P, True), two=True, share='frill')
        s.add('shell', blob((0, -.02, -.95), (.84, .70, .92), 7, 11, lambda U: U * (1 + .14 * np.exp(-((U[..., 1] - .35) / .2) ** 2) * (U[..., 2] > 0))[..., None]), share='skull'); s.add('pale', blob((0, -.62, -.62), (.52, .46, .62), 5, 8), share='jaw')
        # the muzzle, lit from inside
        a = np.radians(np.linspace(-180, 180, 9)); ring = lambda r, z: np.stack([np.sin(a) * r, -.62 + np.cos(a) * r, 0 * a + z], -1); s.add('pale', grid(np.stack([ring(.46, -.35), ring(.42, .16), ring(.30, .22), ring(.24, .02)])), two=True, share='neck'); s.add('glow', blob((0, -.62, .0), (.29, .29, .10), 4, 8), share='glow')
        s.add('lamp', blob((.36, .12, -.14), (.17, .11, .11), 5, 7), True, share='lamp'); s.add('lamp', blob((.64, .02, -.40), (.10, .08, .08), 4, 6), True, share='lamp')
        s.add('horn', horn([(.0, .46, -.28), (0, .86, .02), (0, 1.32, .10)], .17, 6), share='horn'); s.add('horn', horn([(.62, -.55, -.35), (.92, -.90, .05), (.72, -1.22, .40), (.42, -1.28, .56)], .17, 6), True, share='horn', hinge=[.62, -.55, 0])
        s.thorax([([(1.10, -2.0, -1.0), (1.52, -1.60, -.8), (1.72, -1.20, -.6)], .22)])
    def mesh(s):
        V, T, N, k = [], [], [], 0
        for m, v, t, n, _ in s.parts: V.append(v); T.append(t + k); N.append(n); k += len(v)
        s.V, s.T, s.N = map(np.concatenate, (V, T, N)); return s
    def paint(s, mat, P):
        x, y, z = P.T; one = np.ones((len(P), 3)); acc = hexa(BUGS[s.who]); n = noise(P, 3.4, 1); f = noise(P, 11, 2)
        if mat in ('shell', 'plate'):
            c = one * acc * (.62 + .62 * n)[:, None]; c = mix(c, hexa('#2a120e') * .8 + acc * .12, sm(.62, .72, noise(P * [1, 2.2, 1], 2.6, 5)) * .75)      # dark blotches
            c = mix(c, acc * .4 + hexa('#ffe9b0') * .6, sm(.70, .80, noise(P * [2.2, 1, 1], 3.1, 9)) * .45); rib = np.sin((y * 11 if mat == 'shell' else np.hypot(x, y) * 13) + n * 2.5); c = c * (.86 + .20 * rib)[:, None]
            if mat == 'plate' and s.who == 'viridian': q = np.hypot(x, y); c = mix(c, hexa('#e2d28a'), sm(1.34, 1.52, q) * .85); c = mix(c, hexa('#1c2c14'), np.exp(-((q - 1.24) / .07) ** 2) * .8)
            return c * (.9 + .2 * f)[:, None]
        if mat == 'pale': return mix(one * hexa('#c39a80'), acc * .7, .35 + .3 * n) * (.72 + .5 * f)[:, None] * (.88 + .18 * np.sin(y * 24))[:, None]
        if mat == 'horn': h = np.abs(y - y.min()) / (np.ptp(y) + 1e-6); return one * hexa('#dccb9e') * (.62 + .5 * noise(P * [1, .3, 1], 9, 3))[:, None] * (.75 + .35 * h)[:, None]
        if mat == 'maw': return mix(one * hexa('#4a0f12'), hexa('#0a0304'), np.exp(-(x / .24) ** 2 - ((y + .62) / .26) ** 2))
        c0 = P.mean(0); q = np.sqrt(((P[:, :2] - c0[:2]) ** 2 / (np.ptp(P[:, :2], axis=0) / 2 + 1e-6) ** 2).sum(1))
        if mat == 'glow': return mix(one * hexa('#f4ffd0'), hexa('#5fd63a'), sm(.1, .95, q)) * 1.1
        if s.who == 'ochre': cell = .72 + .5 * (np.sin(y * 42) * np.sin(z * 42 + x * 30) > 0); return mix(one * hexa('#a3261c'), hexa('#ff9a3a'), sm(.1, .5, y - c0[1] + .1)) * cell[:, None]
        return mix(one * hexa('#fff2a0'), hexa('#e87a12' if s.who == 'vermilion' else '#b7e02a'), sm(.15, .95, q)) * 1.1
