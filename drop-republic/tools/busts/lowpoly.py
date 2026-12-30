"""Turns a dressed figure into something a 1997 cartridge could hold: a few hundred triangles and a handful of tiny textures.
    MH=.../mpfb2 python3 lowpoly.py          writes ../../art/heads.json, then run shoot.js for the little pictures"""
from bugs import *
import heapq, json, sys, base64, io
from collections import defaultdict
from PIL import Image

def cyl(P, hc): return np.arctan2(P[:, 0], P[:, 2] - hc), P[:, 1]
GA = 1.45   # how much of the texture's width the face gets
def warp(az): t = np.abs(az) / np.pi; return .5 + .5 * np.sign(az) * (1 - (1 - np.minimum(t, 1)) ** GA)
Y0, Y1 = -1.95, .78
def uv_face(P, hc): az, y = cyl(P, hc); return np.stack([warp(az), (Y1 - y) / (Y1 - Y0)], 1)
CX, CY0, CY1 = 2.1, -3.2, -1.2
def uv_coat(P): return np.stack([.5 + P[:, 0] / CX / 2, (CY1 - P[:, 1]) / (CY1 - CY0)], 1)

@functools.lru_cache(None)
def shell(who):
    """The head as one closed skin: mouth, eyes and nostrils sealed with a point in the middle. Half of it, and the rule for its mirror image."""
    f = Figure(who); H = f.neutral; hc = f.hc; B = V0; T = tris(('body',), (H[:, 1] > (-1.55 if who != 'anchor' else -1.7)) & (H[:, 1] < {'marshal': .66, 'sergeant': .5, 'boffin': 9}.get(who, .72)))
    c = H[T].mean(1); T = T[~((np.hypot(c[:, 0] / .66, (c[:, 2] - hc + .12) / .72) > 1) & (c[:, 1] < -1.12) & (c[:, 2] < hc + .75))]
    uv = uv_face(H, hc); S = 900; P = np.concatenate([uv * S, np.hypot(H[:, 0], H[:, 2] - hc)[:, None]], 1); wrap = np.ptp(P[T][:, :, 0], axis=1) < S / 2
    I = raster(P, T[wrap], S, S)[1]; seen = np.zeros(len(T), bool); seen[np.nonzero(wrap)[0][np.unique(I[I >= 0])]] = True; seen |= ~wrap | (H[T][:, :, 1].max(1) > Y1 - .08); T = T[seen]
    # loose islands go, the largest sheet stays
    par = list(range(len(H)))
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for t in T: par[find(t[0])] = find(t[1]); par[find(t[1])] = find(t[2])
    root = np.array([find(t[0]) for t in T]); T = T[root == np.bincount(root).argmax()]
    ed = defaultdict(int)
    for t in T:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): ed[(a, b)] += 1
    nxt = defaultdict(list)
    for (a, b) in ed:
        if (b, a) not in ed: nxt[a].append(b)
    loops = []
    while any(nxt.values()):
        a = next(k for k, v in nxt.items() if v); L = [a]; b = nxt[a].pop()
        while b != L[0] and nxt[b]: L.append(b); b = nxt[b].pop()
        loops.append(L)
    extra = []; T = T.tolist()
    for L in loops:
        c = H[L].mean(0)
        if c[1] > .3 or c[1] < -1.35: continue
        k = len(H) + len(extra); extra.append((L, 'eye' if c[1] > -.2 and abs(c[0]) < .6 else ''))
        for i in range(len(L)): T.append([L[(i + 1) % len(L)], L[i], k])
    return np.array(T), extra

def fill(who, W, extra):
    f = Figure(who); out = [W]
    for L, kind in extra: c = W[L].mean(0); mouth = c[1] < -.6 and abs(c[0]) < .1; c = c * [abs(c[0]) > .1, 1, 1] if mouth else c; out.append((c + [0, 0, .07 if kind else .06 if mouth else 0])[None])
    return np.concatenate(out)

def simplify(V, T, want, weight, plane=True):
    """Half-edge collapses by quadric error, so survivors keep their identity. Works on the x >= 0 half and mirrors."""
    n = len(V)
    if plane:
        key = {tuple(np.round(p, 3)): i for i, p in enumerate(V)}; from scipy.spatial import cKDTree; tr = cKDTree(V); mir = tr.query(V * [-1, 1, 1])[1]; mid = np.abs(V[:, 0]) < .012; keep = np.all((V[T][:, :, 0] > -.012), 1); T = T[keep]
    else: mid = np.zeros(n, bool)
    Q = np.zeros((n, 4, 4)); F = {i: list(t) for i, t in enumerate(T)}; vf = defaultdict(set)
    for i, t in F.items():
        a, b, c = V[t]; m = np.cross(b - a, c - a); A = np.linalg.norm(m)
        if A < 1e-12: continue
        p = np.append(m / A, -m @ a / A); K = np.outer(p, p) * A
        for v in t: Q[v] += K; vf[v].add(i)
    ec = defaultdict(int)
    for t in F.values():
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): ec[tuple(sorted((a, b)))] += 1
    rimv = set(v for e, c in ec.items() if c == 1 for v in e)
    for (a, b), c in ec.items():      # hold open edges in place
        if c == 1 and not (mid[a] and mid[b]):
            d = V[b] - V[a]; m = np.cross(d, [0, 0, 1.] if abs(d[2]) < abs(d).max() else [0, 1., 0]); m /= np.linalg.norm(m) + 1e-9; p = np.append(m, -m @ V[a]); K = np.outer(p, p) * (d @ d) * 3; Q[a] += K; Q[b] += K
    def cost(u, v): h = np.append(V[v], 1); return float(h @ (Q[u] + Q[v]) @ h) * weight[u] + 1e-5 * weight[u] * np.sum((V[u] - V[v]) ** 2)
    def nb(v): return {w for i in vf[v] for w in F[i]} - {v}
    heap = [(cost(u, v), u, v) for e in ec for u, v in (e, e[::-1])]; heapq.heapify(heap); ver = {}
    while len(F) > want and heap:
        c, u, v = heapq.heappop(heap)
        if not vf[u] or not vf[v] or v not in nb(u) or abs(c - cost(u, v)) > 1e-9 + 1e-6 * c: continue
        if mid[u] and not mid[v] or u in rimv and v not in rimv: continue
        if len(nb(u) & nb(v)) > 2: continue
        bad = False
        for i in vf[u]:
            t = F[i]
            if v in t: continue
            a, b, d = V[t]; q = [V[v] if w == u else V[w] for w in t]; m0 = np.cross(b - a, d - a); m1 = np.cross(q[1] - q[0], q[2] - q[0])
            if m0 @ m1 < .25 * np.linalg.norm(m0) * np.linalg.norm(m1) or np.linalg.norm(m1) < 1e-5: bad = True; break
        if bad: continue
        Q[v] += Q[u]
        for i in list(vf[u]):
            t = F[i]
            if v in t:
                for w in t: vf[w].discard(i)
                del F[i]
            else: F[i] = [v if w == u else w for w in t]; vf[v].add(i)
        vf[u] = set()
        for w in nb(v): heapq.heappush(heap, (cost(v, w), v, w)); heapq.heappush(heap, (cost(w, v), w, v))
    T = np.array(list(F.values()))
    return np.concatenate([T, mir[T][:, ::-1]]) if plane else T

def bake(f, mat, V, T, uv, w, h, H=None, lip=None, depth=None, sup=3):
    """Paints and softly lights one part into a texture. Everything but the live vertex light ends up in here."""
    W_, H_ = w * sup, h * sup; P = np.stack([uv[:, 0] * W_, uv[:, 1] * H_, depth if depth is not None else np.zeros(len(V))], 1); ok = np.ptp(P[T][:, :, 0], axis=1) < W_ * .5; T = T[ok]; N = normals(V, T)
    Z, I, B = raster(P, T, W_, H_); m = I >= 0; t = T[I[m]]; b = B[m][..., None]; p = (V[t] * b).sum(1); n = (N[t] * b).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    h0 = (H[t] * b).sum(1) if H is not None else p; lp = (lip[t] * b[..., 0]).sum(1) if lip is not None else np.zeros(len(p)); mats = mat[I[m]] if False else None
    return Z, I, m, p, n, h0, lp, ok
def finish(img, m, w, h, sup):
    for _ in range(24):      # bleed colour past the edges of the islands
        if m.all(): break
        a = np.zeros_like(img); c = np.zeros(m.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): s = np.roll(np.roll(m, dy, 0), dx, 1); a += np.roll(np.roll(img, dy, 0), dx, 1) * s[..., None]; c += s
        g = (c > 0) & ~m; img[g] = a[g] / c[g][:, None]; m = m | g
    img[~m] = img[m].mean(0) if m.any() else 0
    return img.reshape(h, sup, w, sup, 3).mean((1, 3))
def lit(f, mat, p, n, h0, lp):
    if mat in ('lamp', 'glow'): return paint(f, mat, p, h0, lp)
    alb = paint(f, mat, p, h0, lp); kv, sky = light(f, p, n, key=(-.25, .75, .62), n=20); cav = np.clip(sky, .75 if mat == 'eye' else 0, 1.3) ** 1.25
    c = alb * (.30 + .72 * cav + .34 * kv)[:, None]; sh = np.clip(.8 - sky, 0, 1)[:, None]; return c * (1 + sh * ([.10, -.02, -.02] if mat in ('skin', 'eye') else [-.05, 0, .10]))

def crisp(im, k):
    from scipy.ndimage import gaussian_filter
    l = im @ [.3, .55, .15]; g = np.clip(1 + k * (l - gaussian_filter(l, 1.3)) / (l + .06), .35, 1.8); return np.clip(im * g[..., None], 0, 1)
HEAD, COAT, TEX, SHARP = 190, 70, 64, .9
BARE = ('anchor', 'carthage')
COLLAR = {'marshal': '#33434f', 'sergeant': '#39402c', 'boffin': '#93aabb', 'ballot': '#3f2350', 'quiet': '#1d625d'}
def throat(f): return hexa(COLLAR.get(f.who, SKIN[f.who][0])) * .86
def person_parts(who):
    f = Figure(who).mesh(); hc = f.hc; T, extra = shell(who); H = fill(who, f.W, extra); ex, ey = abs(f.eye[0][0]), f.eye[0][1]; ax = np.abs(H[:, 0]); near = lambda x, y, r: np.exp(-((ax - x) ** 2 + (H[:, 1] - y) ** 2) / r)
    wt = .25 + 1.2 * (H[:, 2] > hc + .1) + 5 * near(ex, ey, .05) + 4 * near(0, -.78, .06) + 3 * near(.05, -.45, .05); wt[(H[:, 2] < hc + .1) & (H[:, 1] > .1)] = .1 if who != 'boffin' else .5; wt[(ax > .72) & (H[:, 2] < -.5)] = .5
    if who == 'ballot': H = np.concatenate([np.clip(H[:, :1], -.66, .66), H[:, 1:]], 1)      # ears under the hair
    LT = simplify(H, T, HEAD // 2, wt); parts = []; texs = {}
    # The face, eyes and all, unrolled on to one small sheet.
    body = tris(('body',), (H[:len(f.neutral), 1] > -2.0) & (H[:len(f.neutral), 1] < .9)); sheets = [body, tris(EYES), tris(TEETH)]; TT = np.concatenate(sheets); kind = np.repeat(np.arange(3), [len(t) for t in sheets]); V = f.W; sup = 3
    Z, I, m, p, n, h0, lp, ok = bake(f, None, V, TT, uv_face(V, hc), TEX, TEX, f.neutral, lips(), np.hypot(V[:, 0], V[:, 2] - hc), sup); kn = kind[ok][I[m]]; img = np.zeros((TEX * sup, TEX * sup, 3)); c = np.zeros((len(p), 3))
    for i, name in enumerate(('skin', 'eye', 'teeth')):
        s = kn == i
        if name == 'eye':
            for side in (-1, 1): q = s & (p[:, 0] * side > 0); c[q] = lit(f, 'eye', p[q], n[q], h0[q], lp[q]) if q.any() else 0; hl = q & (np.hypot(p[:, 0] - side * ex + .045, p[:, 1] - ey - .05) < .028); c[hl] = 1
        elif s.any(): c[s] = lit(f, name, p[s], n[s], h0[s], lp[s])
    img[m] = c
    # Where the neck goes into the clothes both sheets agree on a colour, so nothing shows at the join
    lo = {'anchor': (-.98, -1.10), 'carthage': (-1.10, -1.26), 'ballot': (-1.04, -1.12)}.get(who, (-1.24, -1.31)); y = Y1 - (np.arange(TEX * sup) + .5) / (TEX * sup) * (Y1 - Y0); img = mix(img, throat(f), np.repeat(sm(*lo, y)[:, None], TEX * sup, 1))
    texs['skin'] = crisp(finish(img, m, TEX, TEX, sup), SHARP); face = LT.reshape(-1); q = uv_face(H[face], hc).reshape(-1, 3, 2); far = np.ptp(q[:, :, 0], axis=1) > .5; q[far, :, 0] += (q[far, :, 0] < .5) * 1.
    parts.append(dict(tex='skin', pos=H[face], uv=q.reshape(-1, 2), nrm=normals(H, LT)[face]))
    # Cloth is simplified like the head, hats are simply turned with fewer sides.
    V, TT = next((v, t) for m_, v, t, _, _ in f.parts if m_ == 'coat'); keep = V[:, 1] > -3.05; TT = TT[keep[TT].all(1)]; uv = uv_coat(V); Z, I, m, p, n, h0, lp, ok = bake(f, None, V, TT, uv, TEX, TEX // 2, None, None, V[:, 2], sup); img = np.zeros((TEX // 2 * sup, TEX * sup, 3)); img[m] = lit(f, 'coat', p, n, h0, lp)
    if who in BARE: raw = np.zeros_like(img); raw[m] = paint(f, 'coat', p, h0, lp); y = np.full(m.shape, -9.); y[m] = p[:, 1]; bare = np.abs(raw - hexa(SKIN[who][0])).sum(-1) < .02; img = mix(img, throat(f), bare * sm(-2.35, -1.75, y))
    texs['coat'] = finish(img, m, TEX, TEX // 2, sup)
    CT = simplify(V, TT, COAT // 2, np.where(V[:, 2] > hc, 1., .3)); c = CT.reshape(-1); parts.append(dict(tex='coat', pos=V[c], uv=uv[c], nrm=normals(V, CT)[c]))
    L = Figure(who, seg=8, low=True).mesh()
    for (mat, V, TT, N, _) in L.parts:
        if mat in ('skin', 'eye', 'teeth', 'coat', 'under'): continue
        # Each gets a strip of texture laid out by angle and height.
        cc = V.mean(0); az = np.arctan2(V[:, 0] - cc[0], V[:, 2] - cc[2]); rr = np.hypot(V[:, 0], V[:, 2] - cc[2]); big = np.ptp(V[:, 0]) > .5; top = big and mat in ('cap', 'hat', 'hair', 'hood', 'beret'); s = V[:, 1] - (rr * .55 if top else 0); s = (s.max() - s) / (np.ptp(s) + 1e-9)
        uv = np.stack([(V[:, 0] - V[:, 0].min()) / np.ptp(V[:, 0]) if mat == 'tash' else .5 + az / 2 / np.pi, s], 1); q = uv[TT].copy(); far = np.ptp(q[:, :, 0], axis=1) > .5; q[far, :, 0] += (q[far, :, 0] < .5) * 1.; c = TT.reshape(-1)
        prop(L, mat, V[c], q.reshape(-1, 2), normals(V, TT)[c], *((32, 16) if top else (16, 4) if big and mat != 'tash' else (8, 8)), parts, texs, two=mat in ('hair', 'hood', 'peak', 'wire'))
    return parts, texs, hc
def prop(f, mat, V, uv, N, w, h, parts, texs, two=False, **more):
    """One loose piece, corner by corner, with its own scrap of texture. Pieces that say `share` use the first one's."""
    share = more.pop('share', None); name = share or f'{mat}{len(texs)}'
    if name not in texs:
        t2 = np.arange(len(V)).reshape(-1, 3); W2, H2 = w * 3, h * 3; img = np.zeros((H2, W2, 3)); m = np.zeros((H2, W2), bool)
        for shift in (0, -1):
            Z, I, B = raster(np.stack([(uv[:, 0] + shift) * W2, .5 + uv[:, 1] * (H2 - 1), np.zeros(len(uv))], 1), t2.astype(np.int32), W2, H2); mm = I >= 0
            if not mm.any(): continue
            t = t2[I[mm]]; b = B[mm][..., None]; p = (V[t] * b).sum(1); n = (N[t] * b).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; img[mm] = lit(f, mat, p, n, p, np.zeros(len(p))); m |= mm
        texs[name] = finish(img, m, w, h, 3)
    old = next((p for p in parts if p['tex'] == name and p.get('hinge') == more.get('hinge')), None)
    if old and (np.mean(V[:, 1]) < -1.5) == (np.mean(old['pos'][:, 1]) < -1.5):
        for k, v in (('pos', V), ('uv', uv), ('nrm', N)): old[k] = np.concatenate([old[k], v])
    else: parts.append(dict(tex=name, pos=V, uv=uv, nrm=N, two=two, **more))
def bug_parts(who):
    f = Bug(who).mesh(); parts, texs = [], {}
    for (mat, V, T, N, uv), more in zip(f.parts, f.more):
        c = T.reshape(-1); w = {'shell': (64, 32), 'pale': (32, 32), 'plate': (64, 32)}.get(mat, (16, 16)); prop(f, mat, V[c], uv[c], N[c], *w, parts, texs, **more)
    return parts, texs, f.hc

def png(img): b = io.BytesIO(); Image.fromarray(srgb(img)).save(b, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
def export(who):
    parts, texs, hc = (person_parts if who in FACES else bug_parts)(who); r = lambda a, k: [round(float(x), k) + 0. for x in np.asarray(a).reshape(-1)]
    # Corners that agree on everything are written once.
    out = []; n = 0
    for p in parts:
        rows = np.concatenate([np.round(p['pos'], 3), np.round(p['uv'], 3), np.round(p['nrm'], 2)], 1); u, inv = np.unique(rows, axis=0, return_inverse=True); n += len(rows) // 3; body = p['pos'][:, 1].mean() < -1.5
        out.append(dict(tex=p['tex'], v=r(np.round(u, 3), 3), i=[int(x) for x in np.asarray(inv).reshape(-1)], **({'two': 1} if p.get('two') else {}), **({'body': 1} if body else {}), **({'hinge': p['hinge']} if p.get('hinge') else {})))
    print(who, n, 'triangles'); return who, dict(tris=n, hc=round(float(hc), 3), parts=out, tex={k: png(v) for k, v in texs.items()})
if __name__ == '__main__':
    from multiprocessing import Pool
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../art/heads.json')
    with Pool(4) as p: D = dict(p.map(export, [*FACES, *BUGS], 1))
    open(out, 'w').write('{\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(v, separators=(',', ':')) for k, v in D.items()) + '\n}\n'); print(os.path.getsize(out) // 1024, 'KB')
