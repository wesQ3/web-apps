"""Heads for the portrait prototypes: MakeHuman's CC0 mesh, morphed into our cast.
Needs the CC0 data that ships in the `anny` wheel: pip download anny --no-deps, unzip it, and point MH at .../anny/data/mpfb2"""
import os, gzip, functools
import numpy as np
from numba import njit
MH = os.environ.get('MH', 'mpfb2')      # anny/data/mpfb2 from the anny 0.6.2 wheel: pip download anny==0.6.2 --no-deps, then unzip

@functools.lru_cache(None)
def base():
    V, T, F, G, g = [], [], [], [], ''
    for l in open(f'{MH}/3dobjs/base.obj'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f': F.append([int(x.split('/')[0]) - 1 for x in p[1:]]); G.append(g)
    return np.array(V), F, np.array(G)

@functools.lru_cache(None)
def target(name):
    I, D = [], []
    for l in gzip.open(f'{MH}/targets/{name}.target.gz', 'rt'):
        p = l.split()
        if len(p) == 4 and p[0][0] != '#': I.append(int(p[0])); D.append([float(x) for x in p[1:]])
    return np.array(I, int), np.array(D).reshape(-1, 3)

def shape(mix):
    V = base()[0].copy()
    for n, w in mix.items():
        i, d = target(n); V[i] += d * w
    return V

def tris(groups, keep=None):
    _, F, G = base(); out = []
    for f, g in zip(F, G):
        if g in groups and (keep is None or all(keep[i] for i in f)):
            out.append(f[:3])
            if len(f) == 4: out.append([f[0], f[2], f[3]])
    return np.array(out, np.int32)

def normals(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, T[:, k], n)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)

@njit(cache=True)
def raster(P, T, w, h):
    """P: x right, y down in pixels, z towards the viewer. Returns depth, triangle and barycentrics."""
    Z = np.full((h, w), -1e9); I = np.full((h, w), -1); B = np.zeros((h, w, 3))
    for t in range(len(T)):
        a, b, c = P[T[t, 0]], P[T[t, 1]], P[T[t, 2]]
        A = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(A) < 1e-12: continue
        for y in range(max(0, int(min(a[1], b[1], c[1]))), min(h, int(max(a[1], b[1], c[1])) + 2)):
            for x in range(max(0, int(min(a[0], b[0], c[0]))), min(w, int(max(a[0], b[0], c[0])) + 2)):
                X, Y = x + .5, y + .5
                u = ((b[0] - X) * (c[1] - Y) - (c[0] - X) * (b[1] - Y)) / A; v = ((c[0] - X) * (a[1] - Y) - (a[0] - X) * (c[1] - Y)) / A; q = 1 - u - v
                if u < -1e-6 or v < -1e-6 or q < -1e-6: continue
                z = u * a[2] + v * b[2] + q * c[2]
                if z > Z[y, x]: Z[y, x] = z; I[y, x] = t; B[y, x, 0] = u; B[y, x, 1] = v; B[y, x, 2] = q
    return Z, I, B

def turn(V, yaw=0, pitch=0, roll=0, o=(0, 7.2, .4)):
    a, b, c = np.radians([yaw, pitch, roll]); o = np.array(o)
    Y = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); X = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]]); Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return (V - o) @ (Z @ X @ Y).T + o
