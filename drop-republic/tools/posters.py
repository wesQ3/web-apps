"""Figures for the title: the recruiting-poster trooper and the flag."""
from models import *

def flag():
    """The Republic's flag on a pole, for the title."""
    M = {1: Mat('#234a86', .1, 9), 2: Mat('#e9e0c6', .1, 9), 3: Mat('#b8322a', .1, 9), 4: Mat('#b9a05a', .8, 30)}
    def f(p):
        s = Scene(len(p)); w = .07 * np.sin(p[:, 0] * 5.2 + .6) * np.clip(p[:, 0] + .1, 0, 1); q = p - np.stack([0 * w, -.05 * p[:, 0] ** 2, w], -1); d = box(q, (.62, 0, 0), (.6, .38, .012), .004)
        y = q[:, 1]; x = q[:, 0]; band = np.where(np.abs(y) < .11, 2, np.where(y > 0, 1, 3)); r = np.sqrt((x - .5) ** 2 + y ** 2); star = r < .19; a = np.arctan2(y, x - .5); pt = r < .15 * (.62 + .38 * np.cos(5 * (a - np.pi / 2))); band = np.where(star, 1, band); band = np.where(pt, 2, band)
        near = d < s.d; s.m = np.where(near, band, s.m).astype(np.int16); s.d = np.minimum(s.d, d * .7).astype(F); s.add(capsule(p, (0, -3, 0), (0, .5, 0), .022), 4); s.add(sphere(p, (0, .54, 0), .05), 4); return s
    return f, M

def hero(pose='port'):
    """The recruiting-poster trooper. Faces the viewer (+z)."""
    M = {1: Mat('#75856d', .45, 24, tex=lambda p: .86 + .24 * fbm(p * 6, 3)), 2: Mat('#353c38', .4, 18), 3: Mat('#3f74b0', .5, 24, tex=lambda p: .9 + .15 * fbm(p * 9, 2)), 4: Mat('#ff9a1f', 1.4, 34, glow=.35, tex=lambda p: np.clip(.45 + 2.4 * (p[:, 1] - 1.68), .3, 1.5)), 5: Mat('#24282c', .7, 30), 6: Mat('#e9e0c6', .4, 20), 7: Mat('#7fd4ff', .2, 9, glow=1.5), 8: Mat('#b8322a', .4, 20), 9: Mat('#8b9298', .8, 34)}
    def f(p):
        s = Scene(len(p)); q = mirror(p, 0)
        # head, tilted to the horizon
        h = rot(p, 0, -8, (0, 1.6, 0)); hq = mirror(h, 0); s.add(ellipsoid(h, (0, 1.74, -.01), (.185, .205, .215)), 1); visor = np.maximum(ellipsoid(h, (0, 1.715, .02), (.178, .16, .205)), np.abs(h[:, 1] - 1.715) - .062); s.add(np.maximum(visor, -h[:, 2]), 4); s.add(np.maximum(ellipsoid(h, (0, 1.715, .02), (.19, .17, .214)), np.abs(np.abs(h[:, 1] - 1.715) - .072) - .014) + 0 * h[:, 0], 2)
        s.add(box(h, (0, 1.9, -.02), (.028, .05, .17), .02), 3, .02); s.add(box(h, (0, 1.595, .15), (.075, .05, .06), .03), 2, .02); s.add(cyl(hq, (.045, 1.59, .21), .028, .02, 2), 5); s.add(cyl(hq, (.19, 1.71, -.01), .06, .025, 0, .01), 2); s.add(capsule(h, (.21, 1.72, -.03), (.24, 2.02, -.07), .007), 5)
        # trunk
        s.add(cyl(p, (0, 1.5, -.02), .13, .06, 1, .03), 2); s.add(box(p, (0, 1.24, 0), (.27, .2, .16), .09), 1); s.add(box(q, (.125, 1.32, .13), (.115, .1, .05), .035), 1, .01); s.add(box(p, (0, 1.12, .12), (.13, .07, .05), .025), 2); s.add(ellipsoid(p, (0, .98, 0), (.2, .16, .14)), 2); s.add(box(p, (0, .87, .0), (.235, .045, .155), .03), 5); s.add(box(p, (0, .87, .16), (.05, .04, .02), .01), 9)
        for x in (.12, .19): s.add(capsule(q, (x, .82, .16), (x, .88, .165), .032), 1)
        s.add(box(q, (.17, 1.37, .185), (.035, .012, .012)), 6); s.add(sphere(p, (-.13, 1.32, .185), .022), 7)
        s.add(box(p, (0, 1.32, -.24), (.22, .24, .11), .05), 2); s.add(cyl(q, (.17, 1.12, -.27), .075, .1, 1, .02), 5); s.add(cyl(q, (.17, 1.62, -.24), .05, .08, 1, .02), 1)
        # shoulders
        s.add(ellipsoid(q, (.37, 1.41, 0), (.15, .13, .15)), 3); s.add(np.maximum(ellipsoid(q, (.37, 1.41, 0), (.158, .138, .158)), np.abs(q[:, 1] - 1.36) - .014), 6)
        # legs
        s.add(capsule(q, (.13, .8, 0), (.17, .46, .03), .115, .095), 1); s.add(box(q, (.18, .64, .09), (.07, .1, .03), .02), 2); s.add(ellipsoid(q, (.175, .42, .08), (.085, .085, .06)), 3); s.add(capsule(q, (.175, .4, .01), (.19, .1, -.01), .1, .085), 1); s.add(box(q, (.2, .05, .05), (.085, .055, .15), .04), 5)
        # arms and rifle
        R = lambda a, b, r, m=1, r2=None: s.add(capsule(p, a, b, r, r2), m)
        if pose == 'port':
            R((.4, 1.36, .02), (.44, 1.08, .12), .075); R((.44, 1.08, .12), (.2, 1.0, .3), .07, 1, .055); s.add(sphere(p, (.17, 1.0, .31), .06), 2); R((-.4, 1.36, .02), (-.46, 1.1, .12), .075); R((-.46, 1.1, .12), (-.2, 1.24, .3), .07, 1, .055); s.add(sphere(p, (-.17, 1.25, .31), .06), 2); s.add(ellipsoid(q, (.45, 1.09, .11), (.08, .08, .08)), 2)
            g = rot(p, 2, 36, (0, 1.12, .33)); s.add(box(g, (.0, 1.12, .34), (.26, .05, .035), .012), 5); s.add(box(g, (.04, 1.03, .34), (.035, .08, .025), .01), 5); s.add(box(g, (-.02, 1.19, .34), (.09, .02, .02), .01), 9); s.add(capsule(g, (-.2, 1.13, .34), (-.56, 1.13, .34), .022), 9); s.add(box(g, (.33, 1.1, .34), (.1, .045, .025), .015), 5); s.add(cyl(g, (-.56, 1.13, .34), .032, .04, 0), 5)
        if pose == 'salute':
            R((-.4, 1.38, .02), (-.66, 1.46, .1), .075); R((-.66, 1.46, .1), (-.26, 1.8, .2), .068, 1, .05); s.add(ellipsoid(rot(p, 2, 28, (-.2, 1.83, .22)), (-.19, 1.83, .22), (.09, .022, .045)), 2); s.add(ellipsoid(p, (-.67, 1.46, .1), (.085, .08, .08)), 2); R((.4, 1.36, .02), (.46, 1.05, .03), .075); R((.46, 1.05, .03), (.42, .78, .1), .07, 1, .055); s.add(sphere(p, (.42, .74, .11), .062), 2)
        return s
    return f, M
