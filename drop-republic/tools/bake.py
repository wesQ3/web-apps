"""Bakes every picture in art/.  python3 tools/bake.py [part ...]   needs numpy, scipy, pillow, fonttools, brotli."""
import sys, os, json, io
from multiprocessing import Pool
from PIL import Image, ImageFont, ImageDraw
from faces import *
os.environ['OMP_NUM_THREADS'] = '1'
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'art')
FACTIONS = {'republic': ('republic', '#3f74b0'), 'vermilion': ('bug', '#c8402c'), 'ochre': ('bug', '#d99a1e'), 'viridian': ('bug', '#4c9a3c'), 'ballot': ('rebel', '#b45cc8'), 'carthage': ('rebel', '#e8dcb4'), 'quiet': ('rebel', '#2fa89a')}
HULLS = ['scout', 'frigate', 'destroyer', 'dread', 'transport', 'colony', 'fort']
ship = lambda f, k: {'republic': republic, 'rebel': rebel, 'bug': bugship}[FACTIONS[f][0]](k, FACTIONS[f][1])

# ---------- jobs: each returns (name, rgba array, anchor) ----------
def job(a):
    kind, name, args = a
    if kind == 'ship': f, k = args; return name, bake(render(*ship(f, k), 92, 68, 3.0, yaw=-22, pitch=20, ss=4), gain=1.25), (46, 34)
    if kind == 'mark': f, d = args; return name, bake(render(*ship(f, 'destroyer'), 30, 30, 2.25, yaw=d * 22.5, pitch=58, ss=4), gain=1.45, outline=(8, 10, 18)), (15, 15)
    if kind == 'man':
        who, pose, t, acc = args; m = trooper(pose, t, who, acc) if who in ('trooper', 'marauder', 'militia') else tank(pose, t, acc) if who == 'tank' else capsuleship() if who == 'capsule' else bug(who, pose, t, acc)
        big = who in ('brain',); return name, bake(render(*m, 64 if big else 48, 48, (64 if big else 48) / 22.5, yaw=24 if who in ('trooper', 'marauder', 'militia', 'tank') else -24, pitch=22, center=(0, .75), ss=4), gain=1.35, outline=(12, 11, 14)), (32 if big else 24, 41)
    if kind == 'hat': f, w = args; k, c = FACTIONS[f]; return name, bake(render(*hat(k, '#5b9bd6' if k == 'republic' else c), w, w, 2.0, yaw=-18, pitch=14, center=(0, .3), ss=5), gain=1.35), (w // 2, int(w * .65))
    if kind == 'face':
        w = args; m = bugface(FACTIONS[w][1]) if w in FACTIONS and FACTIONS[w][0] == 'bug' else head(w); y = {'marshal': -22, 'anchor': 14, 'sergeant': 20, 'boffin': -16, 'ballot': -18, 'carthage': 20, 'quiet': 12}.get(w, 16)
        return name, bake(render(*m, 88, 92, 1.75 if w not in ('vermilion', 'ochre', 'viridian') else 1.95, yaw=y, pitch=4, ss=4), gain=1.2), (44, 92)
    if kind == 'icon': return name, bake(render(*icon(args), 26, 26, 1.5, yaw=-28, pitch=24, ss=6, shadow=False), gain=1.45, outline=(12, 14, 20)), (13, 13)
    if kind == 'fx': return name, blast(*args), (args[2] // 2, args[2] // 2)
    if kind == 'hero':
        what = args
        if what == 'flag': return name, bake(render(*flag(), 150, 260, 1.62, yaw=8, pitch=2, center=(.68, -.75), ss=3), gain=1.25), (12, 260)
        return name, bake(render(*hero(what), 200, 240, 1.62, yaw={'port': -26, 'salute': -18}[what], pitch=-6, center=(0, 1.2), ss=4, key=(-.6, .7, .5), rim='#ffb070'), gain=1.35), (100, 240)

def icon(k):
    M = {1: Mat('#9aa4ac', .7, 26), 2: Mat('#3c464e', .5, 20), 3: Mat('#d23c30', .5, 24), 4: Mat('#f0bf4a', .9, 30), 5: Mat('#5b9bd6', .6, 26), 6: Mat('#8fe0ff', .3, 12, glow=.8), 7: Mat('#e9e0c6', .4, 20), 8: Mat('#7f9076', .5, 22), 9: Mat('#ff9a3a', .2, 9, glow=1.2)}
    def f(p):
        s = Scene(len(p)); q = mirror(p)
        if k == 'range': s.add(cyl(p, (0, 0, 0), .36, .52, 1, .06), 3); [s.add(torus(p, (0, y, 0), .37, .035, 1), 1) for y in (-.2, .2)]; s.add(cyl(p, (.15, .56, 0), .07, .05, 1), 2)
        if k == 'speed': s.add(cone(p, (-.1, 0, 0), (.75, 0, 0), .3), 1); s.add(cyl(p, (-.2, 0, 0), .3, .2, 0, .04), 5); s.add(cyl(p, (-.42, 0, 0), .24, .06, 0), 9); s.add(box(p, (-.3, 0, 0), (.18, .5, .04), .02), 3)
        if k == 'guns': s.add(cyl(rot(p, 2, 25), (-.2, 0, 0), .24, .34, 0, .02), 4); s.add(ellipsoid(rot(p, 2, 25), (.18, 0, 0), (.5, .23, .23)), 3)
        if k == 'shields': d = np.maximum(box(p, (0, .08, 0), (.45, .42, .1), .08), (np.abs(p[:, 0]) * .8 - (p[:, 1] + .62)) * .75); s.add(d, 5); s.add(np.maximum(d + .1, np.abs(p[:, 2]) - .15), 7)
        if k == 'mini': s.add(box(p, (0, 0, 0), (.4, .1, .4), .03), 2); s.add(box(p, (0, .1, 0), (.24, .05, .24), .02), 4); [s.add(box(p, (x, -.05, z), (.05, .06, .05)), 1) for a in (-.28, 0, .28) for x, z in ((a, .46), (.46, a), (a, -.46), (-.46, a))]
        if k == 'suits': s.add(ellipsoid(p, (0, .02, 0), (.48, .5, .46)), 8); s.add(ellipsoid(p, (.2, 0, 0), (.34, .16, .4)), 9); s.add(box(p, (-.02, .5, 0), (.36, .06, .06), .02), 5)
        if k == 'radical': s.add(sphere(p, (0, .16, 0), .4), 6); s.add(cyl(p, (0, -.32, 0), .2, .14, 1, .03), 1); s.add(torus(p, (0, -.28, 0), .2, .03, 1), 2); s.add(torus(p, (0, -.4, 0), .19, .03, 1), 2)
        if k == 'credits': [s.add(cyl(p, (x, y, z), .3, .055, 1, .02), 4) for x, y, z in ((-.1, -.36, 0), (-.06, -.24, .02), (-.12, -.12, 0), (.32, -.36, .3), (.3, -.24, .28))]; s.add(cyl(rot(p, 2, 60, (.1, .2, 0)), (.1, .2, 0), .32, .05, 1, .02), 4)
        if k == 'metal':
            for x, y, z in ((-.25, -.25, 0), (.27, -.25, 0), (.0, .05, 0)): s.add(box(p, (x, y, z), (.22, .13, .4), .05), 1)
        if k == 'honour': s.add(cyl(p, (0, -.18, 0), .34, .05, 2, .02), 4); s.add(np.maximum(ln((p - F((0, -.18, 0)))[:, :2]) - .24 * (.6 + .4 * np.cos(5 * (np.arctan2(p[:, 1] + .18, p[:, 0]) - np.pi / 2))), np.abs(p[:, 2]) - .1) * .6, 7); s.add(box(p, (0, .36, 0), (.2, .24, .03), .01), 5); s.add(box(p, (0, .36, 0), (.07, .245, .035)), 7)
        if k == 'foundry': s.add(box(p, (-.05, -.25, 0), (.5, .25, .4), .02), 2); [s.add(cyl(p, (x, .15, .1), .1, .4, 1, .02), 3) for x in (-.3, .02)]; s.add(box(p, (.2, -.3, .4), (.18, .1, .03)), 9); s.add(box(p, (.3, .05, -.1), (.16, .1, .24), .02), 1)
        if k == 'battery': s.add(cyl(p, (0, -.35, 0), .48, .14, 1, .04), 2); s.add(ellipsoid(p, (0, -.15, 0), (.34, .3, .34)), 5); s.add(capsule(q, (.05, 0, .12), (.5, .42, .12), .06), 1); s.add(capsule(q, (.45, .37, .12), (.55, .47, .12), .085), 2)
        if k == 'barracks': s.add(box(p, (0, -.3, 0), (.5, .2, .36), .02), 8); s.add(np.maximum(cyl(p, (0, -.12, 0), .4, .5, 0), -(p[:, 1] + .12)), 7); s.add(box(p, (.5, -.3, 0), (.03, .16, .12)), 2); s.add(capsule(p, (-.3, .1, .3), (-.3, .66, .3), .025), 1); s.add(box(p, (-.12, .55, .3), (.18, .1, .015)), 3)
        if k == 'nuke': r = rot(p, 2, -90 + 62); s.add(capsule(r, (0, -.35, 0), (0, .3, 0), .2, .2), 7); s.add(cone(r, (0, .3, 0), (0, .74, 0), .19), 3); s.add(box(r, (0, -.45, 0), (.38, .14, .03), .01), 3); s.add(box(r, (0, -.45, 0), (.03, .14, .38), .01), 3); s.add(cyl(r, (0, .1, 0), .215, .05, 1), 2)
        if k == 'troops': s.add(ellipsoid(p, (0, .12, 0), (.46, .42, .5)), 8); s.add(np.maximum(ellipsoid(p, (.06, -.02, 0), (.62, .12, .58)), -(p[:, 1] + .1)), 8); s.add(cyl(p, (0, .06, 0), .49, .035, 1), 5)
        if k == 'temp': s.add(capsule(p, (0, -.35, 0), (0, .5, 0), .12), 7); s.add(sphere(p, (0, -.38, 0), .24), 3); s.add(capsule(p, (.08, -.35, .1), (.08, .2, .1), .05), 3)
        if k == 'gravity': s.add(sphere(p, (0, 0, 0), .28), 5); s.add(torus(rot(p, 2, 24), (0, 0, 0), .56, .05, 1), 1); s.add(torus(rot(p, 2, -50), (0, 0, 0), .5, .03, 1), 4)
        if k == 'pop': [(s.add(sphere(p, (x, .2 + y, z), .15), 7), s.add(ellipsoid(p, (x, -.22 + y, z), (.21, .3, .18)), 5 if x else 3)) for x, y, z in ((-.32, 0, -.1), (.32, 0, -.1), (0, -.06, .16))]
        return s
    return f, M

# ---------- fire ----------
def ramp(v, stops): xs = [s[0] for s in stops]; return np.stack([np.interp(v, xs, [int(s[1][i:i + 2], 16) for s in stops]) for i in (1, 3, 5)], -1)
FIRE = [(0, '#1a0c0a'), (.25, '#5a2014'), (.45, '#c4441c'), (.65, '#f79a2c'), (.82, '#ffe27a'), (1, '#fffdf0')]
PLAS = [(0, '#06180c'), (.3, '#145a2c'), (.55, '#3fc23c'), (.8, '#c8ff5e'), (1, '#fbfff0')]
def blast(kind, t, n):
    y, x = np.mgrid[0:n, 0:n].astype(F); u = (x - n / 2 + .5) / (n / 2); v = (y - n / 2 + .5) / (n / 2); r = np.sqrt(u * u + v * v); seed = {'boom': 3, 'nuke': 9, 'plasma': 17}[kind]
    P = np.stack([u.ravel() * 2.6 + seed, v.ravel() * 2.6 + t * .8, np.full(n * n, t * 2.2 + seed)], -1).astype(F); nz = fbm(P, 4).reshape(n, n); size = .25 + .72 * (1 - (1 - t) ** 2.4); fall = np.clip(1 - r / size, 0, 1)
    heat = fall ** .6 * (.45 + nz * 1.2) * (1.25 - t * .95) + np.clip(1 - r / (size * .45), 0, 1) * (1 - t) ** 1.5
    a = (heat > .16 + .32 * t * nz + .22 * t) & (r < 1)
    if kind == 'nuke': ring = np.abs(r - min(.97, t * 1.6)) < .035 + .02 * (1 - t); heat = np.where(ring, .85 - .5 * t, heat); a |= ring & (t < .62)
    rgb = crush(ramp(np.clip(heat, 0, 1), PLAS if kind == 'plasma' else FIRE)); out = np.dstack([rgb, np.where(a, 255, 0)]); out[~a] = 0; return out.astype(np.uint8)

# ---------- worlds ----------
WORLD = {
    'ice': [(0, '#5c86a8'), (.42, '#9cc4dc'), (.55, '#dcecf4'), (1, '#ffffff')], 'tundra': [(0, '#2c4a66'), (.44, '#46708a'), (.47, '#75766a'), (.62, '#a7a795'), (.74, '#e6ebe8'), (1, '#ffffff')],
    'terran': [(0, '#12305e'), (.45, '#1f5c98'), (.485, '#4f9cb8'), (.5, '#c8b77e'), (.53, '#4d8a3c'), (.66, '#2f6630'), (.78, '#7a6a4a'), (.9, '#eeeeea')], 'ocean': [(0, '#0c2a5a'), (.5, '#1a5c9c'), (.6, '#2c86b8'), (.64, '#d8cc92'), (.67, '#4d9a4c'), (1, '#83b868')],
    'jungle': [(0, '#133a3c'), (.4, '#1c5a4e'), (.44, '#5a7a34'), (.6, '#2c6a28'), (.8, '#184a20'), (1, '#6a8a3c')], 'desert': [(0, '#7a4a2a'), (.4, '#b8793f'), (.6, '#dba75e'), (.8, '#edcf92'), (1, '#8a5a36')],
    'toxic': [(0, '#4a5216'), (.4, '#8c8a24'), (.6, '#c4b63e'), (.75, '#7a6a20'), (1, '#e4da82')], 'lava': [(0, '#fff09a'), (.36, '#ff9a2a'), (.42, '#c8341a'), (.47, '#3c1c1a'), (.7, '#241618'), (1, '#6a4a44')], 'barren': [(0, '#4a443e'), (.45, '#7a7068'), (.7, '#a59a8c'), (1, '#c9c0b2')]}
CLOUD = {'terran': .56, 'ocean': .54, 'jungle': .52, 'tundra': .6, 'toxic': .5, 'ice': .66}
def world(k):
    w, h = 192, 96; j, i = np.mgrid[0:h, 0:w].astype(F); lo = i / w * 2 * np.pi; la = (j + .5) / h * np.pi; P = np.stack([np.sin(la) * np.cos(lo), np.cos(la), np.sin(la) * np.sin(lo)], -1).reshape(-1, 3).astype(F); sd = list(WORLD).index(k) * 7.3 + 3
    warp = np.stack([fbm(P * 2 + sd + o, 3) for o in (0, 5, 9)], -1); v = fbm(P * 2.3 + sd + warp * 1.3, 5); v = (v - v.min()) / np.ptp(v)
    if k in ('barren', 'ice', 'desert'):
        rng = np.random.default_rng(int(sd * 10))
        for _ in range({'barren': 70, 'ice': 22, 'desert': 16}[k]): c = unit(rng.normal(size=3)); r = rng.uniform(.04, .2); d = np.arccos(np.clip(P @ c.astype(F), -1, 1)) / r; v += np.where(d < 1, -.16 * (1 - d ** 4), 0) + .13 * np.exp(-((d - 1.05) / .12) ** 2)
        v = np.clip(v, 0, 1)
    rgb = ramp(v, WORLD[k]); g = v.reshape(h, w); sh = 1 + 2.2 * (g - np.roll(g, 2, 1))
    if k in ('terran', 'ocean'): sh = np.where(g < .5 if k == 'terran' else g < .63, 1, sh)
    rgb = rgb.reshape(h, w, 3) * sh[..., None]
    if k in ('terran', 'tundra', 'desert', 'barren'): cap = np.abs(P[:, 1]).reshape(h, w) + .12 * (g - .5); lim = {'terran': .945, 'tundra': .8, 'desert': .95, 'barren': .97}[k]; rgb[cap > lim] = (238, 243, 246)
    if k in CLOUD: c = fbm(P * np.array([2.6, 5, 2.6], F) + sd + 31 + warp * 1.6, 4).reshape(h, w); a = np.clip((c - CLOUD[k]) * 7, 0, .85)[..., None]; rgb = rgb * (1 - a) + np.array({'toxic': (232, 226, 150)}.get(k, (246, 248, 250))) * a
    return k, np.clip(rgb, 0, 255).astype(np.uint8)

def tiled(w, h, base, seed, o=5):
    """Value noise that wraps on both edges."""
    rng = np.random.default_rng(seed); out = np.zeros((h, w)); amp = .5
    for k in range(o):
        n = base * 2 ** k; g = rng.random((n, n)); y, x = np.mgrid[0:h, 0:w]; fx = x / w * n; fy = y / h * n; ix = fx.astype(int); iy = fy.astype(int); tx = fx - ix; ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty)
        out += amp * ((g[iy % n, ix % n] * (1 - tx) + g[iy % n, (ix + 1) % n] * tx) * (1 - ty) + (g[(iy + 1) % n, ix % n] * (1 - tx) + g[(iy + 1) % n, (ix + 1) % n] * tx) * ty); amp *= .5
    return out
def nebula(name, stops, seed, w=512, h=512):
    a = tiled(w, h, 2, seed); b = tiled(w, h, 3, seed + 1); a = np.clip((a - .3) * 1.9, 0, 1) * np.clip(b * 1.7 - .35, 0, 1); rgb = ramp(np.clip(a * 1.25, 0, 1), stops); rng = np.random.default_rng(seed + 5); rgb = crush(rgb)
    for _ in range(620): x, y = rng.integers(w), rng.integers(h); l = rng.random() ** 3; rgb[y, x] = np.maximum(rgb[y, x], (np.array([(200, 215, 255), (255, 240, 220), (255, 205, 170)][rng.integers(3)]) * (.3 + .7 * l)))
    for _ in range(26):
        x, y = rng.integers(w), rng.integers(h); c = np.array([(190, 215, 255), (255, 225, 190)][rng.integers(2)])
        for d, l in ((0, 1), (1, .55), (2, .2)):
            for dx, dy in ((d, 0), (-d, 0), (0, d), (0, -d)): rgb[(y + dy) % h, (x + dx) % w] = np.maximum(rgb[(y + dy) % h, (x + dx) % w], c * l)
    return name, rgb.astype(np.uint8)
NEB = [('sky', [(0, '#04060f'), (.3, '#0a1428'), (.6, '#1c3050'), (.85, '#4a5878'), (1, '#8c8494')], 4), ('ember', [(0, '#080509'), (.3, '#1c0d18'), (.6, '#4c1c24'), (.85, '#a04a30'), (1, '#e0a060')], 14)]

LAND = {  # sky top, sky low, far hills, near hills, ground dark, ground light
    'ice': '#24406c #b8d4e8 #7c9cbc #a8c4d8 #8cacc4 #ecf6fc', 'tundra': '#3c4c60 #c0c4bc #6c7478 #8a8c80 #6a6c60 #c4c4b4', 'terran': '#2c5c9c #c4dce4 #54788c #3c6440 #38582c #84a050', 'ocean': '#2870ac #d4ecf0 #5890a8 #4c7c5c #a08c5c #e8d8a0', 'jungle': '#284838 #a8bc7c #3c5c44 #244428 #243c1c #587434',
    'desert': '#a85c34 #f4cc84 #a46844 #844c30 #945c34 #e4b06c', 'toxic': '#4c5018 #d8d070 #7c7428 #58501c #60581c #b0a444', 'lava': '#1c0c10 #b83c1c #44201c #2c1414 #241414 #6c3c30', 'barren': '#0c0c14 #44403c #54504c #3c3834 #48443c #9c9080'}
def ground(k):
    """A battlefield 320 by 760 with the horizon at row 290: enough for the tallest phone."""
    w, h, hz = 320, 760, 290; top, low, far, nearc, dk, lt = [np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], F) for c in LAND[k].split()]; sd = list(LAND).index(k) * 13 + 5; im = np.zeros((h, w, 3), F)
    y = np.arange(hz)[:, None, None] / hz; im[:hz] = top + (low - top) * y ** 1.7
    X = np.arange(w).astype(F); line = lambda f, s, o=5: fbm(np.stack([X * f + s, X * 0 + s * 3, X * 0], -1), o)
    cl = np.stack([np.tile(X, hz) * .012 + sd, np.repeat(np.arange(hz), w).astype(F) * .045, np.full(w * hz, 2.)], -1).astype(F); c = np.clip((fbm(cl, 5).reshape(hz, w, 1) - .5) * 3.4, 0, .6) * (y ** .5); im[:hz] = im[:hz] * (1 - c) + (low * .55 + 255 * .45 * (k not in ('lava', 'barren'))) * c
    if k == 'barren' or k == 'lava':
        rng = np.random.default_rng(sd)
        for _ in range(150 if k == 'barren' else 40): im[rng.integers(240), rng.integers(w)] = 235 * rng.random()
    for col, base, amp, f, s in ((far, 34, 104, .017, sd), (nearc, 8, 58, .03, sd + 40)):
        r = line(f, s); r = (r - r.min()) / np.ptp(r); H = base + amp * r ** 1.3; tex = fbm(np.stack([np.tile(X, hz) * .09 + s, np.repeat(np.arange(hz), w).astype(F) * .13, np.zeros(w * hz)], -1).astype(F), 4).reshape(hz, w); sl = np.gradient(r) * 22; rows = np.arange(hz)[:, None]; m = rows > hz - H; shade = .72 + .5 * tex + np.clip(sl, -.3, .3)[None]; fog = np.clip((rows - (hz - H)) / 90, 0, 1)[..., None] * .25; im[:hz] = np.where(m[..., None], (col * shade[..., None]) * (1 - fog) + low * fog, im[:hz])
    rows = np.arange(h - hz).astype(F) + 1; z = 3000 / (rows + 24); xx = (X[None] - w / 2) * z[:, None] / 100; zz = np.repeat(z[:, None], w, 1); P = np.stack([xx.ravel() * .16 + sd, zz.ravel() * .16, np.full(xx.size, sd * 1.)], -1).astype(F); v = fbm(P, 5).reshape(xx.shape); d = fbm(P * 7, 2).reshape(xx.shape); g = np.clip((v - .3) * 2.1, 0, 1) * .75 + d * .38
    rng = np.random.default_rng(sd + 2)
    for _ in range(60): cx, cz, r = rng.uniform(-26, 26), rng.uniform(6, 80), rng.uniform(.5, 3.4); q = np.sqrt((xx - cx) ** 2 + (zz - cz) ** 2) / r; g += np.where(q < 1, -.32 * (1 - q ** 3), 0) + .2 * np.exp(-((q - 1.08) / .13) ** 2) * (zz < cz + r) + .1 * np.exp(-((q - 1.08) / .13) ** 2)
    G = dk + (lt - dk) * np.clip(g, 0, 1.15)[..., None]
    if k == 'lava': G = np.where((g < .12)[..., None], np.array([255, 120, 30]), G)
    fog = np.exp(-rows / 26)[:, None, None] * .55; im[hz:] = G * (1 - fog) + low * fog; return k, crush(np.clip(im, 0, 255)).astype(np.uint8)

# ---------- lettering ----------
def lettering(lines, w, h, span, col='#c9cfd4', **kw):
    from fontTools.ttLib import TTFont; from scipy.ndimage import distance_transform_edt as edt, map_coordinates
    t = TTFont(os.path.join(HERE, '..', 'fonts', 'black-ops-one.woff2')); t.flavor = None; b = io.BytesIO(); t.save(b); S = 200; W, H = 1500, 260 * len(lines) + 60; im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    for i, (txt, width) in enumerate(lines):
        b.seek(0); f = ImageFont.truetype(b, 240); x0, y0, x1, y1 = d.textbbox((0, 0), txt, font=f); g = Image.new('L', (x1 - x0, y1 - y0)); ImageDraw.Draw(g).text((-x0, -y0), txt, font=f, fill=255); tw = int(width * S); hh = 200 if len(lines) > 1 else 220; g = g.resize((tw, hh)); im.paste(g, ((W - tw) // 2, 40 + i * 250))
    a = np.array(im) > 127; D = ((edt(~a) - edt(a)) / S).astype(F); M = {1: Mat('#ffffff', .35, 30, tex=lambda p: chrome(p)), 2: Mat('#8a2a22', .4, 16), 3: Mat('#e2b84c', .9, 26)}
    def chrome(p):
        # Sky above, a hard horizon, desert below: each line of type gets its own reflection.
        v = (H / 2 - p[:, 1] * S - 40) % 250 / 200; return np.stack([np.interp(v, [0, .46, .5, .54, 1], c) for c in ((.16, .92, .10, .30, .95), (.30, .95, .06, .12, .62), (.55, .98, .05, .05, .22))], -1)
    def f(p):
        s = Scene(len(p)); u = p[:, 0] * S + W / 2; v = H / 2 - p[:, 1] * S; q = map_coordinates(D, [v, u], order=1, mode='nearest').astype(F); q = q + np.maximum(np.abs(p[:, 0]) - W / S / 2, 0) + np.maximum(np.abs(p[:, 1]) - H / S / 2, 0)
        bev = smax(q, np.abs(p[:, 2]) - .16, .001); bev = np.maximum(bev, (q + np.abs(p[:, 2]) - .13) * .7); s.add(bev * .8, 1); s.add(np.maximum(q - .055, np.abs(p[:, 2] + .16) - .1) * .8, 2); return s
    return render(f, M, w, h, span, **kw)
def logo():
    return bake(lettering([('DROP', 4.4), ('REPUBLIC', 6.9)], 300, 118, 7.3, pitch=16, yaw=0, ss=4, key=(-.3, .8, .7), rim='#ffb070', steps=90), gain=1.3)

def pack(items, name, width=1024):
    """Trims, packs on shelves, writes a paletted-looking PNG plus {name:[x,y,w,h,ax,ay]}."""
    cut = []
    for n, a, (ax, ay) in items:
        m = a[..., 3] > 0; ys, xs = np.nonzero(m.any(1))[0], np.nonzero(m.any(0))[0]; 
        if not len(ys): ys = xs = np.array([0])
        y0, y1, x0, x1 = ys[0], ys[-1] + 1, xs[0], xs[-1] + 1; cut.append((n, a[y0:y1, x0:x1], ax - x0, ay - y0))
    cut.sort(key=lambda c: -c[1].shape[0]); x = y = row = 0; pos = {}
    for n, a, ax, ay in cut:
        h, w = a.shape[:2]
        if x + w > width: x = 0; y += row + 1; row = 0
        pos[n] = [int(v) for v in (x, y, w, h, ax, ay)]; x += w + 1; row = max(row, h)
    im = Image.new('RGBA', (width, y + row))
    for n, a, _, _ in cut: im.paste(Image.fromarray(a), pos[n][:2])
    im.save(os.path.join(OUT, name + '.png'), optimize=True); return pos

def main(parts):
    want = lambda k: not parts or k in parts; J = {'ships': [], 'troops': [], 'ui': []}; meta_path = os.path.join(OUT, 'atlas.json'); meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    for f in FACTIONS:
        J['ships'] += [('ship', f'{f}.{k}', (f, k)) for k in HULLS] + [('mark', f'{f}.d{d}', (f, d)) for d in range(16)]
        kind, acc = FACTIONS[f]
        for who in {'republic': ['trooper', 'marauder'], 'rebel': ['militia', 'tank'], 'bug': ['warrior', 'spitter', 'caster', 'brain']}[kind]:
            for pose, n in (('run', 6), ('shoot', 2), ('die', 3)):
                for i in range(n): J['troops'].append(('man', f'{f}.{who}.{pose}{i}', (who, pose, {'run': i / 6, 'shoot': .2 + .6 * i, 'die': (i + 1) / 3}[pose], '#2f74d0' if f == 'republic' else acc)))
        J['ui'] += [('hat', f'hat.{f}.{i}', (f, w)) for i, w in enumerate((26, 34, 44))]
        if f != 'republic': J['ui'].append(('face', f'face.{f}', f))
    J['troops'] += [('man', 'republic.trooper.drop0', ('trooper', 'drop', 0, '#2f74d0')), ('man', 'republic.marauder.drop0', ('marauder', 'drop', 0, '#2f74d0')), ('man', 'capsule', ('capsule', '', 0, ''))]
    for k, n, size in (('boom', 9, 36), ('nuke', 14, 92), ('plasma', 8, 40)): J['troops'] += [('fx', f'{k}{i}', (k, i / (n - 1), size)) for i in range(n)]
    J['ui'] += [('face', f'face.{w}', w) for w in ('marshal', 'anchor', 'sergeant', 'boffin')] + [('icon', f'icon.{k}', k) for k in 'range speed guns shields mini suits radical credits metal honour foundry battery barracks nuke troops temp gravity pop'.split()]
    J['title'] = [('hero', f'hero.{k}', k) for k in ('port', 'salute', 'flag')]
    save = lambda n, a, q=96: Image.fromarray(a).quantize(q, dither=0).save(os.path.join(OUT, n + '.png'), optimize=True)
    with Pool(4) as P:
        for k, jobs in J.items():
            if want(k): meta[k] = pack(P.map(job, jobs, 4), k, 512 if k == 'title' else 1024); print(k, len(jobs), flush=True)
        if want('worlds'):
            r = P.map(world, WORLD); im = np.concatenate([a for _, a in r]); save('worlds', im, 255); meta['worlds'] = [k for k, _ in r]
        if want('lands'): [save('land-' + k, a, 72) for k, a in P.map(ground, LAND)]
        if want('nebulae'): [save('neb-' + n, a, 64) for n, a in P.starmap(nebula, NEB)]
    if want('logo'): Image.fromarray(logo()).save(os.path.join(OUT, 'logo.png'), optimize=True)
    if want('icon'):
        n = 512; bg = np.zeros((128, 128, 3), F); y, x = np.mgrid[0:128, 0:128]; r = np.hypot(x - 64, y - 64); a = np.arctan2(y - 74, x - 64); ray = (np.floor(a / (np.pi / 10)) % 2)[..., None]; bg = np.array([178, 46, 38]) * (1 - ray) + np.array([214, 78, 52]) * ray; bg = crush(bg - r[..., None] * .35); im = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8))
        h = Image.fromarray(bake(render(*hero('port'), 128, 128, .92, yaw=-24, pitch=-6, center=(0, 1.62), ss=4, key=(-.6, .7, .5), rim='#ffd070'), gain=1.4)); im.paste(h, (0, 0), h); im.resize((n, n), 0).save(os.path.join(HERE, '..', 'icon.png'), optimize=True); im.resize((192, 192), 0).save(os.path.join(HERE, '..', 'small.png'), optimize=True)
    json.dump(meta, open(meta_path, 'w'), separators=(',', ':'))
if __name__ == '__main__': main(sys.argv[1:])
