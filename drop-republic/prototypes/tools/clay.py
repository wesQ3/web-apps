from cast import *
from PIL import Image
import sys
def clay(V, W=300, H=360, yaw=20, zoom=1):
    top = V[:, 1].max() if 0 else V[base_head][:, 1].max(); keep = V[:, 1] > top - 3.4
    T = np.concatenate([tris(('body',), keep), tris(EYES + TEETH, keep)]); nb = len(tris(('body',), keep))
    c = V[EY].mean(0); Q = turn(V, yaw, 4, 0, c - [0, 0, 1]); N = normals(Q, T); k = W / 3.1 * zoom
    P = np.stack([W / 2 + (Q[:, 0] - c[0]) * k, H * .47 - (Q[:, 1] - c[1]) * k, Q[:, 2] * k], 1)
    Z, I, B = raster(P, T, W, H); m = I >= 0; n = (N[T[I]] * B[..., None]).sum(2); n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-9
    l = np.array([-.45, .5, .75]); l /= np.linalg.norm(l); d = np.clip(n @ l, 0, 1); r = np.clip(1 - n[..., 2], 0, 1) ** 2 * np.clip(n[..., 0], 0, 1)
    col = np.where((I >= nb)[..., None], [235, 235, 230], [205, 160, 130]) * (.18 + .85 * d)[..., None] + r[..., None] * [60, 90, 150]
    return Image.fromarray(np.where(m[..., None], np.clip(col, 0, 255), [40, 50, 70]).astype(np.uint8))
V0, F, G = base(); base_head = np.unique([i for f, g in zip(F, G) if g == 'body' for i in f]); EY = np.unique([i for f, g in zip(F, G) if g in EYES for i in f])
if __name__ == '__main__':
    ex = [dict(), dict(mouth_open=.7), dict(blink=1, brows=.6)]
    S = Image.new('RGB', (900 + 600, 1080))
    for r, w in enumerate(FACES):
        for i, e in enumerate(ex): S.paste(clay(person(w, **e)), (i * 300, r * 360))
        S.paste(clay(person(w), yaw=0), (900, r * 360)); S.paste(clay(person(w), yaw=80), (1200, r * 360))
    S.save(sys.argv[1])
