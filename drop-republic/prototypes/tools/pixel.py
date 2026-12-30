"""'Painted': the dressed figure redrawn as a sprite. Every material gets a short ramp of picked colours whose hue turns
cool in shadow and warm in light; features are placed by hand on the pixel grid; then the stray pixels are swept up."""
from dress import *
from PIL import Image
import sys, json
from scipy.ndimage import label, gaussian_filter
RGB = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
# dark to light
R = {'marshal': {'skin': '#3d1f2b #6b3336 #985145 #c27a5c #e0a47c #f4cda4 #ffecd0', 'coat': '#0d1424 #18263a #263d52 #375469 #4d7084 #73959f', 'cap': '#0d1424 #18263a #263d52 #375469 #4d7084 #73959f', 'band': '#07090f #10141f #1c2433 #303c4e', 'peak': '#05060b #0d1019 #1b2130 #45536a #a8c0cf', 'white': '#4b4a63 #77778c #a5a6b0 #d0d0cd #f3f0e2'},
     'sergeant': {'skin': '#1e0f1a #3a1a21 #5b2c29 #7e4433 #a26342 #c58a5c #e6b687', 'coat': '#171d1b #283027 #3f4a34 #5a6644 #7a8558 #a3a878', 'hat': '#2b2220 #4a3b2b #6f5a3a #967c4c #bda267 #e0cb93', 'strap': '#150a0c #2c1514 #4a271c #774528', 'dark': '#0c080c #1a1114 #2c1e1e #463230'},
     'anchor': {'skin': '#4f2536 #83404a #b56a60 #dc967c #f3c09e #fee1c4 #fff4e2', 'coat': '#2d0a1e #550f24 #861a2a #b52a31 #d9493f #f07c5e', 'hair': '#3b1a1c #6b3418 #a05a1d #cf8a2a #efb846 #fce07f #fff6c0', 'under': '#2a1218 #4a2318 #6b3418', 'white': '#6d6783 #a29fb3 #d2cfd2 #f4f0e6'}}
GOLD = '#4a2412 #8a4d17 #c98a24 #f0c044 #fff0a0'
def ramp(who, m): return np.array([RGB(h) for h in (GOLD if m in ('gold', 'board') else R[who].get({'eye': 'skin', 'teeth': 'skin', 'tash': 'white', 'strap': 'strap'}.get(m, m), GOLD)).split()])
ZOOM = {'marshal': .93, 'sergeant': .93, 'anchor': 1.02}; CY = {'marshal': -.05, 'sergeant': -.05, 'anchor': -.36}
BAY = np.array([[0, 2], [3, 1]]) / 4 - .375

def sprite(who, W=160, H=112, yaw=22, **expr):
    S = 4; f = Figure(who, **expr); r = render(f, W, H, yaw=yaw, pitch=2, zoom=ZOOM[who], cy=CY[who], ss=S, span=3.7 * W / 112)
    small = lambda a: a.reshape(H, S, W, S, -1).mean((1, 3)); m4 = r['m'].astype(float); cov = small(m4[..., None])[..., 0]; on = cov > .5
    # each pixel belongs to whichever part covers most of it
    ids = np.unique(r['pid'][r['m']]); share = np.stack([small((r['pid'] == i)[..., None].astype(float))[..., 0] for i in ids], -1); pid = np.where(on, ids[share.argmax(-1)], -1); names = np.array([p[0] for p in f.parts] + ['']); mat = names[pid]
    own = np.repeat(np.repeat(pid, S, 0), S, 1) == r['pid']; w = small((own & r['m'])[..., None].astype(float)) + 1e-6; avg = lambda a: small(a * own[..., None]) / w
    key, sky, n, alb, p = avg(r['key'][..., None])[..., 0], avg(r['sky'][..., None])[..., 0], avg(r['n']), avg(r['alb']), avg(r['p']); z = avg(np.where(r['m'], r['z'], 0)[..., None])[..., 0]
    L = .10 + .62 * key + .42 * np.clip(sky, 0, 1.2) ** 1.1; out = np.zeros((H, W, 3)); yy, xx = np.mgrid[:H, :W]
    for m in np.unique(mat[on]):
        s = on & (mat == m); C = ramp(who, m); l = L.copy(); k = len(C)
        if m in ('peak', 'gold', 'board', 'hair', 'band', 'strap'): h = np.array([-.42, .5, .75]); l = l * .75 + {'peak': .9, 'gold': .8, 'board': .6, 'hair': .42}.get(m, .2) * np.clip(n @ (h / np.linalg.norm(h)), 0, 1) ** {'peak': 16, 'hair': 9}.get(m, 7) + (.02 if m != 'gold' else .16)
        if m in ('hair', 'tash'): l = l * (.62 + .95 * (alb.mean(-1) / alb[s].mean()).clip(.5, 1.5) - .55 * (m == 'hair') * .3)
        if m == 'skin': ref = hexa(SKIN[who][0]).mean(); l = l * (.35 + .65 * (alb.mean(-1) / ref).clip(.3, 1.25))
        lo, hi = np.percentile(l[s], [2, 98]) if s.sum() > 40 else (.1, 1); t = ((l - lo) / (hi - lo + 1e-6)).clip(0, 1) if m != 'gold' else l.clip(0, 1)
        q = t ** .92 * (k - 1); q = q + BAY[yy % 2, xx % 2] * (.0 if m in ('gold', 'skin') else .22); i = np.floor(q + .5).astype(int).clip(0, k - 1); out[s] = C[i[s]]
        if m == 'coat' or m == 'skin':      # painted cloth details, beard, brows and hair keep their own colours
            for (hx, C2, tol) in marks(who, m): d = np.linalg.norm(np.log(alb + .02) - np.log(hexa(hx) + .02), axis=-1); g = s & (d < tol); j = (t * (len(C2) - 1) * .95 + .3).astype(int).clip(0, len(C2) - 1); out[g] = C2[j[g]]
    # Reflected blue along the far edge, the way airbrush covers of the time did it.
    rim = on & (n[..., 0] > np.where(mat == 'skin', .86, .62)) & (n[..., 2] < .62) & (key < .15) & (np.isin(mat, ['skin', 'cap', 'hat', 'hair']) | (mat == 'coat') & (n[..., 2] < .35)); kk = np.where(mat[rim] == 'skin', .30, .55)[:, None]; out[rim] = out[rim] * (1 - kk) + np.array([92, 128, 200]) * kk * (.55 + .6 * np.clip(sky[rim], 0, 1))[:, None]
    out, mat = sweep(out, on, mat)
    features(who, f, out, on, mat, W, H, yaw, expr, r, S)
    outline(out, on, pid, z, mat); return np.dstack([out.clip(0, 255), on * 255]).astype(np.uint8)

def marks(who, m):
    G = np.array([RGB(h) for h in GOLD.split()]); w = np.array([RGB(h) for h in '#4b4a63 #77778c #a5a6b0 #d0d0cd #f3f0e2'.split()]); red = np.array([RGB(h) for h in '#3f0f1c #741c26 #a92d2e #d2503f'.split()])
    if m == 'skin': return {'marshal': [('#cfcbc2', w, .55)], 'sergeant': [('#17110f', np.array([RGB(h) for h in R['sergeant']['dark'].split()]), .9)], 'anchor': [('#b8322f', np.array([RGB(h) for h in '#5a1424 #8f1f2c #c43a38 #e8705c'.split()]), .62)]}[who]
    return {'marshal': [('#e0a93a', G, .45), ('#a8332b', red, .5)], 'sergeant': [('#39402c', np.array([RGB(h) for h in '#0f1512 #1c241c #2c3728 #435039'.split()]), .28), ('#22261a', np.array([RGB('#141812')] * 2), .35)], 'anchor': [('#ece6da', np.array([RGB(h) for h in R['anchor']['white'].split()]), .30), ('#ecbd9c', np.array([RGB(h) for h in R['anchor']['skin'].split()]), .32), ('#8a1c22', np.array([RGB(h) for h in '#2d0a1e #550f24 #861a2a #a3232c'.split()]), .25)]}[who]

def sweep(out, on, mat):
    """Lone pixels are noise, clusters are drawing: anything matching none of its neighbours takes the commonest colour next to it."""
    H, W = on.shape
    for _ in range(3):
        code = (out[..., 0].astype(int) << 16) + (out[..., 1].astype(int) << 8) + out[..., 2].astype(int); code[~on] = -1; new = out.copy()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if not on[y, x]: continue
                nb = [(code[y + dy, x + dx], y + dy, x + dx) for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)) if code[y + dy, x + dx] >= 0]
                if sum(c == code[y, x] for c, _, _ in nb) == 0 and len(nb) > 2:
                    cs = [c for c, _, _ in nb]; c = max(set(cs), key=cs.count); _, Y, X = nb[cs.index(c)]; new[y, x] = out[Y, X]
        out = new
    return out, mat

def outline(out, on, pid, z, mat):
    """Outside edge nearly black, inside edges a dark version of what they border."""
    H, W = on.shape; src = out.copy()
    for y in range(H):
        for x in range(W):
            if not on[y, x]: continue
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                Y, X = y + dy, x + dx
                if not (0 <= Y < H and 0 <= X < W): continue
                if not on[Y, X]: out[y, x] = src[y, x] * .22 + np.array([14, 10, 26]) * .78; break
                if pid[Y, X] != pid[y, x] and z[Y, X] > z[y, x] + .10 and mat[y, x] not in ('eye', 'teeth'): out[y, x] = src[y, x] * .42 + np.array([20, 10, 30]) * .30; break

def features(who, f, out, on, mat, W, H, yaw, expr, r, S):
    """Eyes, brows and mouth, set pixel by pixel where the head says they are."""
    o = (0, -.3, f.hc); k = 112 / 3.7 * ZOOM[who]; cy = CY[who]
    at = lambda p: (lambda q: (int(np.floor(W / 2 + q[0] * k)), int(np.floor(H / 2 - (q[1] - cy) * k))))(turn(np.array([p], float), yaw, 2, 0, o)[0])
    C = [RGB(h) for h in R[who]['skin'].split()]; put = lambda x, y, c: on[y, x] and out.__setitem__((y, x), RGB(c) if isinstance(c, str) else c)
    ex, ey = abs(f.eye[0][0]), f.eye[0][1]; iris = {'marshal': '#4f8fd0', 'sergeant': '#5a2d16', 'anchor': '#2f9a86'}[who]; ink = '#170c16'
    for side in (-1, 1):
        x, y = at((side * ex, ey, f.eye[0][2] + f.er)); far = side > 0; half = 3 if not far else 2; brow = {'marshal': 5, 'sergeant': 4, 'anchor': 6}[who]
        for i in range(-half, half + 1):
            for j in (-1, 0, 1): put(x + i, y + j, C[3] if who != 'anchor' else C[4])
        if expr.get('blink'):
            for i in range(-half, half + 1): put(x + i, y + 1, ink if abs(i) < half else C[1])
            for i in range(-half, half + 1): put(x + i, y - 1, C[2])
        else:
            for i in range(-half, half + 1): put(x + i, y - 1, ink)
            for i in range(-half + 1, half): put(x + i, y, '#efe6dc' if who != 'sergeant' else '#e8d9c8'); put(x + i, y + 1, '#b9a6ab' if abs(i) == half - 1 else '#efe6dc')
            put(x - half, y, ink if who == 'anchor' else C[1]); put(x + half, y, C[1]); g = 0
            for i in (0, 1) if not far else (0, 1): put(x + i + g, y, iris); put(x + i + g, y + 1, iris)
            put(x + 1 + g, y, ink); put(x + 1, y + 1, ink); put(x + g, y, '#ffffff')
            if who == 'anchor':
                for i in range(-half + 1, half): put(x + i, y + 2, '#efe6dc')
                put(x, y + 2, iris); put(x + 1, y + 2, iris); put(x - half - 1, y - 2, ink); put(x - half, y - 2, ink)
            for i in range(-half + 1, half): put(x + i, y + (3 if who == 'anchor' else 2), C[2])
            for i in range(-half, half + 1): put(x + i, y - 2, C[2] if who != 'anchor' else '#a8606a')
        up = 1 if expr.get('brows', 0) > 0 else 0; bc = {'marshal': ['#f3f0e2', '#a5a6b0'], 'sergeant': ['#0c080c', '#1a1114'], 'anchor': ['#6b3418', '#a05a1d']}[who]
        for i in range(-half - 1, half + 2):
            t = (i + half + 1) / (2 * half + 2); t = t if side > 0 else 1 - t; dy = {'marshal': int(round(1.2 * t)) * -1 + 1, 'sergeant': -int(round(1.6 * t)) + 1, 'anchor': -int(round(1.4 * np.sin(t * 2.2)))}[who]
            put(x + i, y - brow + dy - up, bc[0])
            if who != 'anchor' and .1 < t < .8: put(x + i, y - brow + dy + 1 - up, bc[1])
def job(a): return sprite(a[0], **a[1])
def sheet(A, path):
    H, W = A[0].shape[:2]; S = np.zeros((3 * H, 4 * W, 4), np.uint8)
    for i, a in enumerate(A): y, x = i // 4 * H, i % 4 * W; S[y:y + H, x:x + W] = a
    Image.fromarray(S).save(path, optimize=True)
FRAMES = ({}, dict(mouth_open=.3), dict(mouth_open=.62), dict(blink=1))
if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(4) as p: sheet(p.map(job, [(w, e) for w in FACES for e in FRAMES], 1), sys.argv[1])
