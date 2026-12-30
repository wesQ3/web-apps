"""Turns a dressed figure into something a 1997 console could hold: a few hundred triangles and a handful of small textures."""
from dress import *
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
    f = Figure(who); H = f.neutral; hc = f.hc; B = V0; T = tris(('body',), (H[:, 1] > (-1.55 if who != 'anchor' else -1.7)) & (H[:, 1] < {'marshal': .66, 'sergeant': .5, 'anchor': .72}[who]))
    c = H[T].mean(1); T = T[~((np.hypot(c[:, 0] / .66, (c[:, 2] - hc + .12) / .72) > 1) & (c[:, 1] < -1.12) & (c[:, 2] < hc + .75))]
    uv = uv_face(H, hc); S = 900; P = np.concatenate([uv * S, np.hypot(H[:, 0], H[:, 2] - hc)[:, None]], 1); wrap = np.ptp(P[T][:, :, 0], axis=1) < S / 2
    I = raster(P, T[wrap], S, S)[1]; seen = np.zeros(len(T), bool); seen[np.nonzero(wrap)[0][np.unique(I[I >= 0])]] = True; seen |= ~wrap; T = T[seen]
    vis = np.zeros(len(H), bool); vis[T] = True; deep = ~vis & (np.abs(H[:, 0]) < .45) & (np.abs(H[:, 1] + .82) < .30) & (H[:, 2] > hc - .2)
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
    return np.array(T), extra, deep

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
    alb = paint(f, mat, p, h0, lp); kv, sky = light(f, p, n, key=(-.25, .75, .62), n=20); cav = np.clip(sky, .75 if mat == 'eye' else 0, 1.3) ** 1.25
    c = alb * (.30 + .72 * cav + .34 * kv)[:, None]; sh = np.clip(.8 - sky, 0, 1)[:, None]; return c * (1 + sh * ([.10, -.02, -.02] if mat in ('skin', 'eye') else [-.05, 0, .10]))

EXPR = {'rest': {}, 'half': dict(mouth_open=.30), 'open': dict(mouth_open=.62), 'blink': dict(blink=1)}
def crisp(im, k):
    from scipy.ndimage import gaussian_filter
    l = im @ [.3, .55, .15]; g = np.clip(1 + k * (l - gaussian_filter(l, 1.3)) / (l + .06), .35, 1.8); return np.clip(im * g[..., None], 0, 1)
def within(ring, p):
    """Which points show through the gap between the lips, seen from the front."""
    from scipy.spatial import ConvexHull
    o = np.zeros(len(p), bool); ring = ring[ConvexHull(ring).vertices]
    for (x0, y0), (x1, y1) in zip(ring, np.roll(ring, -1, 0)):
        if y0 != y1: o ^= ((y0 > p[:, 1]) != (y1 > p[:, 1])) & (p[:, 0] < x0 + (x1 - x0) * (p[:, 1] - y0) / (y1 - y0))
    return o
def build(who, head, coat, seg, tex, ctex, htex, colours, sharp):
    """Everything the viewer needs, as plain lists."""
    figs = {k: Figure(who, **e).mesh() for k, e in EXPR.items()}; f = figs['rest']; hc = f.hc; T, extra, deep = shell(who); ring = max((L for L, _ in extra if (q := f.neutral[L].mean(0))[1] < -.6 and abs(q[0]) < .1), key=len); W = {k: fill(who, g.W, extra) for k, g in figs.items()}; H = W['rest']
    wt = np.ones(len(H)); ex, ey = abs(f.eye[0][0]), f.eye[0][1]; ax = np.abs(H[:, 0]); near = lambda x, y, r: np.exp(-((ax - x) ** 2 + (H[:, 1] - y) ** 2) / r)
    wt = .25 + 1.2 * (H[:, 2] > hc + .1) + 5 * near(ex, ey, .05) + 4 * near(0, -.78, .06) + 3 * near(.05, -.45, .05); wt[(H[:, 2] < hc + .1) & (H[:, 1] > .1)] = .1; wt[(ax > .72) & (H[:, 2] < -.5)] = .5
    LT = simplify(H, T, head // 2, wt); parts = []; texs = {}
    # The skin's textures: one per mouth shape, plus the shut eyes to paste over any of them.
    full = {}
    for k, g in figs.items():
        V = np.concatenate([g.W]); TT = np.concatenate([tris(('body',), (g.neutral[:, 1] > -2.0) & (g.neutral[:, 1] < .9)), tris(EYES), tris(TEETH)]); kind = np.repeat(np.arange(3), [len(tris(('body',), (g.neutral[:, 1] > -2.0) & (g.neutral[:, 1] < .9))), len(tris(EYES)), len(tris(TEETH))])
        uv = uv_face(V, hc); d = np.hypot(V[:, 0], V[:, 2] - hc); sup = 3; Z, I, m, p, n, h0, lp, ok = bake(g, None, V, TT, uv, tex, tex, g.neutral, lips(), d, sup); kn = kind[ok][I[m]]; img = np.zeros((tex * sup, tex * sup, 3)); c = np.zeros((len(p), 3))
        for i, name in enumerate(('skin', 'eye', 'teeth')):
            s = kn == i
            if name == 'eye':
                for side in (-1, 1): q = s & (p[:, 0] * side > 0); c[q] = lit(g, 'eye', p[q], n[q], h0[q], lp[q]) if q.any() else 0; hl = q & (np.hypot(p[:, 0] - side * ex + .045, p[:, 1] - ey - .05) < .028); c[hl] = 1
            elif s.any(): c[s] = lit(g, name, p[s], n[s], h0[s], lp[s])
        tk = TT[ok][I[m]]; img[m] = c
        if k in ('half', 'open'):      # the gap between the lips, painted straight onto the sheet: darkness and a row of upper teeth
            gap = uv_face(g.W[ring], hc) * [m.shape[1], m.shape[0]]; yy, xx = np.mgrid[:m.shape[0], :m.shape[1]]; o = within(gap, np.stack([xx.ravel() + .5, yy.ravel() + .5], 1)).reshape(m.shape); up = o & (yy < gap[:, 1].min() + m.shape[0] * .06 / (Y1 - Y0)); up &= np.abs(xx - gap[:, 0].mean()) < np.ptp(gap[:, 0]) * .38
            img[o] = hexa('#2a0d0c'); img[up] = hexa('#c9bcaa'); m = m | o
        full[k] = crisp(finish(img, m, tex, tex, sup), sharp)
    er = lambda y, x: 0
    box_ = lambda x0, x1, y0, y1: (slice(max(0, int((Y1 - y1) / (Y1 - Y0) * tex)), int((Y1 - y0) / (Y1 - Y0) * tex) + 1), slice(int(warp(np.arctan2(np.array(x0), -hc))* tex), int(warp(np.arctan2(np.array(x1), -hc)) * tex) + 1))
    e = box_(-ex - .34, ex + .34, ey - .17, ey + .17); shut = full['blink'][e]
    frames = {}
    for k in ('rest', 'half', 'open'): frames[k] = full[k]; b = full[k].copy(); b[e] = shut; frames[k + '-shut'] = b
    pal = np.concatenate([v.reshape(-1, 3) for v in frames.values()])
    texs['skin'] = {k: v for k, v in frames.items()}
    face = LT.reshape(-1); pos = {k: W[k][face] for k in ('rest', 'half', 'open')}; uvs = {}
    for k in pos:
        q = uv_face(pos[k], hc).reshape(-1, 3, 2); far = np.ptp(q[:, :, 0], axis=1) > .5; q[far, :, 0] += (q[far, :, 0] < .5) * 1.; uvs[k] = q.reshape(-1, 2)
    parts.append(dict(tex='skin', pos=pos, uv=uvs, nrm={k: normals(W[k], LT)[face] for k in pos}))
    # The rest of them: cloth is simplified like the head, hats are simply turned with fewer sides.
    g = f; i = [p[0] for p in g.parts].index('coat'); _, V, TT, _, _ = g.parts[i]; keep = V[:, 1] > -3.05; TT = TT[keep[TT].all(1)]; uv = uv_coat(V); sup = 3; Z, I, m, p, n, h0, lp, ok = bake(g, None, V, TT, uv, ctex, ctex // 2, None, None, V[:, 2], sup); img = np.zeros((ctex // 2 * sup, ctex * sup, 3)); img[m] = lit(g, 'coat', p, n, h0, lp); texs['coat'] = finish(img, m, ctex, ctex // 2, sup)
    CT = simplify(V, TT, coat // 2, np.where(V[:, 2] > hc, 1., .3)); c = CT.reshape(-1); parts.append(dict(tex='coat', pos=V[c], uv=uv[c], nrm=normals(V, CT)[c]))
    L = Figure(who, seg=seg, low=True).mesh(); num = 0
    for (mat, V, TT, N, _) in L.parts:
        if mat in ('skin', 'eye', 'teeth', 'coat', 'under'): continue
        # Each gets a strip of texture laid out by angle and height.
        cc = V.mean(0); az = np.arctan2(V[:, 0] - cc[0], V[:, 2] - cc[2]); rr = np.hypot(V[:, 0], V[:, 2] - cc[2]); big = np.ptp(V[:, 0]) > .5; top = mat in ('cap', 'hat', 'hair'); s = V[:, 1] - (rr * .55 if top else 0); s = (s.max() - s) / (np.ptp(s) + 1e-9)
        if mat == 'tash': uv = np.stack([(V[:, 0] - V[:, 0].min()) / np.ptp(V[:, 0]), s], 1)
        else: uv = np.stack([.5 + az / 2 / np.pi, s], 1)
        w, h = (htex, htex // 2) if top else (htex // 2, htex // 8) if big and mat != 'tash' else (max(8, htex // 4), 8)
        q = uv[TT].copy(); far = np.ptp(q[:, :, 0], axis=1) > .5; q[far, :, 0] += (q[far, :, 0] < .5) * 1.; corner = TT.reshape(-1); vv = V[corner]; qq = q.reshape(-1, 2); t2 = np.arange(len(vv)).reshape(-1, 3); NN = normals(V, TT)[corner]
        W2, H2 = w * 3, h * 3; img = np.zeros((H2, W2, 3)); m = np.zeros((H2, W2), bool)
        for shift in (0, -1):
            P = np.stack([(qq[:, 0] + shift) * W2, .5 + qq[:, 1] * (H2 - 1), np.zeros(len(qq))], 1); Z, I, B = raster(P, t2.astype(np.int32), W2, H2); mm = I >= 0
            if not mm.any(): continue
            t = t2[I[mm]]; b = B[mm][..., None]; p = (vv[t] * b).sum(1); n = (NN[t] * b).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; img[mm] = lit(L, mat, p, n, p, np.zeros(len(p))); m |= mm
        name = f'{mat}{num}'; num += 1; texs[name] = finish(img, m, w, h, 3); parts.append(dict(tex=name, pos=vv, uv=qq, nrm=NN, two=mat in ('hair', 'peak')))
    return parts, texs, hc

def png(img, colours):
    im = Image.fromarray(srgb(img)); im = im.quantize(colours, dither=Image.Dither.NONE) if colours else im; b = io.BytesIO(); im.save(b, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
KINDS = {'codec': dict(head=520, coat=150, seg=12, tex=128, ctex=128, htex=64, colours=256, sharp=.5), 'cartridge': dict(head=190, coat=70, seg=8, tex=64, ctex=64, htex=32, colours=0, sharp=.9)}
def export(job):
    who, kind = job; k = KINDS[kind]; parts, texs, hc = build(who, **k); r3 = lambda a: [round(float(x), 3) for x in np.asarray(a).reshape(-1)]; n = 0; out = []
    for p in parts:
        n += len(p['nrm']['rest'] if isinstance(p['nrm'], dict) else p['nrm']) // 3; out.append({a: ({q: r3(v) for q, v in b.items()} if isinstance(b, dict) else r3(b) if isinstance(b, np.ndarray) else b) for a, b in p.items()})
    t = {a: ({q: png(v, k['colours']) for q, v in b.items()} if isinstance(b, dict) else png(b, k['colours'])) for a, b in texs.items()}; print(kind, who, n, 'triangles'); return f'{kind}.{who}', dict(tris=n, hc=round(float(hc), 3), parts=out, tex=t)
if __name__ == '__main__':
    from multiprocessing import Pool
    os.makedirs(sys.argv[1], exist_ok=True)
    with Pool(4) as p: D = dict(p.map(export, [(w, k) for k in KINDS for w in FACES], 1))
    json.dump(D, open(f'{sys.argv[1]}/lowpoly.json', 'w'), separators=(',', ':')); print(os.path.getsize(f'{sys.argv[1]}/lowpoly.json') // 1024, 'KB')
