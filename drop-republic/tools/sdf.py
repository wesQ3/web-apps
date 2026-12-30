"""A tiny software renderer for signed-distance models, used to bake the game's sprites.

Models are functions of an (N,3) array of points returning (distance, material id). render() shoots
orthographic rays, lights them with a key, a fill and a rim, and returns linear RGBA. bake() then does what
a mid-nineties studio did to its workstation renders: shrink, dither and crush to fifteen-bit colour.
"""
import numpy as np
F = np.float32

# ---------- shapes. p is (N,3); x right, y up, z towards the viewer ----------
def ln(v): return np.sqrt((v * v).sum(-1))
def sphere(p, c, r): return ln(p - F(c)) - r
def ellipsoid(p, c, r):
    r = np.array(r, F); q = p - np.array(c, F); k0 = ln(q / r); k1 = ln(q / (r * r)); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def box(p, c, h, r=.0):
    q = np.abs(p - np.array(c, F)) - (np.array(h, F) - r); return ln(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def capsule(p, a, b, r, r2=None):
    a = np.array(a, F); b = np.array(b, F); pa = p - a; ba = b - a; h = np.clip((pa @ ba) / max(ba @ ba, 1e-9), 0, 1)
    return ln(pa - h[:, None] * ba) - (r if r2 is None else r + (r2 - r) * h)
def cyl(p, c, r, h, axis=1, rr=.0):
    q = p - np.array(c, F); o = [i for i in range(3) if i != axis]; d = np.sqrt(q[:, o[0]] ** 2 + q[:, o[1]] ** 2) - r + rr; e = np.abs(q[:, axis]) - h + rr
    return np.minimum(np.maximum(d, e), 0) + np.sqrt(np.maximum(d, 0) ** 2 + np.maximum(e, 0) ** 2) - rr
def torus(p, c, R, r, axis=1):
    q = p - np.array(c, F); o = [i for i in range(3) if i != axis]; d = np.sqrt(q[:, o[0]] ** 2 + q[:, o[1]] ** 2) - R; return np.sqrt(d * d + q[:, axis] ** 2) - r
def cone(p, a, b, r): return capsule(p, a, b, r, r * .04)
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def rot(p, axis, deg, c=(0, 0, 0)):
    """Turns the model by deg about axis (0,1,2) through c."""
    t = np.radians(-deg); s, k = np.sin(t), np.cos(t); i, j = [(1, 2), (2, 0), (0, 1)][axis]; q = p - np.array(c, F); o = q.copy(); o[:, i] = q[:, i] * k - q[:, j] * s; o[:, j] = q[:, i] * s + q[:, j] * k; return o + np.array(c, F)
def mirror(p, axis=2): q = p.copy(); q[:, axis] = np.abs(q[:, axis]); return q

class Scene:
    """Collects parts, each with a material, and keeps the nearest."""
    def __init__(s, n): s.d = np.full(n, 1e3, F); s.m = np.zeros(n, np.int16)
    def add(s, d, m, k=0):
        near = d < s.d; s.m = np.where(near, np.int16(m), s.m); s.d = (smin(s.d, d, k) if k else np.minimum(s.d, d)).astype(F); return s
    def cut(s, d, m=None):
        c = -d > s.d
        if m is not None: s.m = np.where(c, np.int16(m), s.m)
        s.d = np.maximum(s.d, -d).astype(F); return s

# ---------- materials ----------
class Mat:
    def __init__(s, col, spec=.3, gloss=24, glow=0, tex=None): s.col = np.array([int(col[i:i + 2], 16) / 255 for i in (1, 3, 5)], F) ** 2.2; s.spec = spec; s.gloss = gloss; s.glow = glow; s.tex = tex

def hash3(p):
    q = np.floor(p).astype(np.int64); h = (q[:, 0] * 374761393 + q[:, 1] * 668265263 + q[:, 2] * 1274126177) & 0xffffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; return ((h ^ (h >> 16)) & 0xffff).astype(F) / 65535
def noise(p):
    i = np.floor(p); f = p - i; f = f * f * (3 - 2 * f); out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): out = out + hash3(i + np.array([a, b, c], F)) * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
    return out
def fbm(p, o=4):
    v = 0; a = .5
    for _ in range(o): v = v + a * noise(p); p = p * 2.03 + 11.7; a *= .5
    return v
# Textures return a multiplier on the material colour.
def panels(s=5, amt=.28):
    def f(p):
        q = p * s; h = hash3(q * np.array([1, 1.6, 1.6], F)); e = np.abs((q[:, 0] % 1) - .5); return (1 - amt * h) * np.where(e > .45, .62, 1)
    return f
def mottle(s=5, amt=.6): return lambda p: 1 - amt * .5 + amt * (fbm(p * s, 3) - .1)
def bands(s=8, amt=.4, axis=0): return lambda p: 1 - amt * (.5 + .5 * np.sin(p[:, axis] * s * 6.28 + 2 * noise(p * 3)))

def unit(v): v = np.array(v, F); return v / np.linalg.norm(v)

def render(model, mats, w, h, span, yaw=0, pitch=0, roll=0, center=(0, 0), ss=3, key=(-.45, .75, .6), rim='#7fa8ff', ambient=.16, shadow=True, steps=72, far=6.0):
    """span is the world width of the picture."""
    W, H = w * ss, h * ss; px = span / W
    xs = (np.arange(W) + .5) * px - span / 2 + center[0]; ys = -((np.arange(H) + .5) * px - span * H / W / 2) + center[1]
    X, Y = np.meshgrid(xs, ys); o = np.stack([X.ravel(), Y.ravel(), np.full(X.size, far / 2)], -1).astype(F); d = np.array([0, 0, -1], F)
    def turn(v): v = rot(v, 2, -roll); v = rot(v, 0, -pitch); return rot(v, 1, -yaw)
    O = turn(o); D = turn(d[None])[0]
    t = np.zeros(len(O), F); alive = np.ones(len(O), bool); hit = np.zeros(len(O), bool)
    for _ in range(steps):
        i = np.nonzero(alive)[0]
        if not len(i): break
        dist = model(O[i] + D * t[i, None]).d; t[i] += dist * .85
        h_ = dist < px * .35; hit[i[h_]] = True; alive[i[h_ | (t[i] > far)]] = False
    img = np.zeros((len(O), 4), F); i = np.nonzero(hit)[0]
    if len(i):
        P = O[i] + D * t[i, None]; e = px * .8; g = np.zeros_like(P)
        for a in range(3): v = np.zeros(3, F); v[a] = e; g[:, a] = model(P + v).d - model(P - v).d
        N = g / np.maximum(ln(g), 1e-9)[:, None]; m = model(P).m
        L = turn(unit(key)[None])[0]; R = turn(unit((.75, .15, -.55))[None])[0]; V = -D; Hh = unit(L + V)
        dif = np.clip(N @ L, 0, 1); sh = np.ones(len(i), F)
        if shadow:
            s = np.full(len(i), px * 6, F)
            for _ in range(26): q = model(P + N * px * 2 + L * s[:, None]).d; sh = np.minimum(sh, np.clip(9 * q / s, 0, 1)); s += np.maximum(q, px * 3)
        ao = np.ones(len(i), F)
        for k in (1, 2, 3): r = .035 * k * k; ao -= np.clip(r - model(P + N * r).d, 0, None) / r * .3 / k
        ao = np.clip(ao, .15, 1); col = np.zeros((len(i), 3), F); rimc = Mat(rim).col
        up = .5 + .5 * N[:, 1]
        for k in np.unique(m):
            j = m == k; M = mats[k]; x = M.tex(P[j]) if M.tex else None; c = M.col[None] * (1 if x is None else x if x.ndim == 2 else x[:, None])
            lit = (dif[j] * sh[j] * 1.25 + ambient * (.5 + up[j]) * ao[j])[:, None]; spec = M.spec * np.clip(N[j] @ Hh, 0, 1) ** M.gloss * sh[j]
            r = np.clip(N[j] @ R, 0, 1) ** 2 * (1 - np.clip(N[j] @ V, 0, 1)) * 1.3
            col[j] = c * lit + spec[:, None] + rimc * (r * ao[j])[:, None] + M.col * M.glow
        img[i, :3] = col; img[i, 3] = 1
    img = img.reshape(H, W, 4).reshape(h, ss, w, ss, 4); a = img[..., 3].mean((1, 3)); rgb = img[..., :3].sum((1, 3)) / np.maximum(img[..., 3].sum((1, 3)), 1)[..., None]
    return np.dstack([rgb, a])

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], F) / 16 - .47
def crush(rgb, bits=5, amt=1.0):
    """8-bit sRGB floats 0..255 to dithered fifteen-bit colour, as the console's hardware dithered."""
    h, w = rgb.shape[:2]; n = 2 ** bits - 1; b = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w, None]; return np.clip(np.round(rgb / 255 * n + b * amt), 0, n) * 255 / n
def bake(img, cut=.45, gain=1.0, outline=None):
    rgb = np.clip(img[..., :3] * gain, 0, None); rgb = rgb / (1 + rgb * .18); s = 255 * np.clip(rgb, 0, 1) ** (1 / 2.2); a = img[..., 3] >= cut; out = np.dstack([crush(s), np.where(a, 255, 0)])
    if outline is not None:
        n = np.zeros_like(a); n[1:] |= a[:-1]; n[:-1] |= a[1:]; n[:, 1:] |= a[:, :-1]; n[:, :-1] |= a[:, 1:]; n &= ~a; out[n] = [*outline, 255]
    out[~(out[..., 3] > 0)] = 0
    return out.astype(np.uint8)
