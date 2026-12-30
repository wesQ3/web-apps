"""Every ship, trooper, bug and hat in the game, built from simple solids. +x is forward."""
from sdf import *
sin = lambda d: float(np.sin(np.radians(d))); cos = lambda d: float(np.cos(np.radians(d)))

# ---------- ships ----------
def republic(k, accent='#3f74b0'):
    M = {1: Mat('#8d97a0', .5, 30, tex=panels(6)), 2: Mat('#4c5661', .4, 20, tex=panels(9)), 3: Mat(accent, .4, 20, tex=panels(5, .15)), 4: Mat('#7fd4ff', .2, 9, glow=1.6), 5: Mat('#2a3038', .5, 14), 6: Mat('#e6dcc0', .4, 20), 7: Mat('#ffc75a', 0, 9, glow=1.8)}
    def f(p):
        s = Scene(len(p)); q = mirror(p)
        eng = lambda x, y, z, r: (s.add(cyl(q, (x, y, z), r, .13, 0, .02), 5), s.add(cyl(q, (x - .12, y, z), r * .72, .03, 0), 4))
        if k == 'scout':
            s.add(ellipsoid(p, (.1, 0, 0), (.62, .12, .13)), 1); s.add(ellipsoid(p, (.38, .07, 0), (.16, .07, .07)), 4); s.add(box(q, (-.2, 0, .27), (.2, .018, .2), .01), 3); s.add(box(p, (-.3, .16, 0), (.14, .16, .015), .01), 3); eng(-.48, 0, .1, .085); s.add(capsule(p, (.6, 0, 0), (.95, 0, 0), .012), 2)
        if k == 'frigate':
            s.add(box(p, (.05, 0, 0), (.62, .11, .13), .05), 1); s.add(smax(box(p, (.55, -.02, 0), (.36, .1, .2), .04), p[:, 0] * .5 + np.abs(p[:, 2]) - .5, .05), 2); s.add(box(p, (-.18, .17, 0), (.18, .09, .08), .02), 1); s.add(box(p, (-.08, .2, 0), (.09, .02, .085)), 7); s.add(box(q, (-.3, -.02, .22), (.28, .05, .1), .03), 3); eng(-.62, -.02, .22, .09); eng(-.62, 0, 0, .1); s.add(capsule(q, (.2, .1, .1), (.85, .1, .1), .022), 5)
        if k == 'destroyer':
            s.add(box(p, (-.05, 0, 0), (.85, .13, .15), .04), 1); s.add(box(p, (.62, -.03, 0), (.32, .17, .24), .05), 2); s.add(box(p, (.8, .04, 0), (.12, .025, .245)), 7); s.add(box(p, (-.3, .2, 0), (.26, .1, .1), .02), 1); s.add(box(p, (-.2, .33, 0), (.1, .06, .07), .015), 2); s.add(box(p, (-.13, .34, 0), (.05, .015, .075)), 7)
            s.add(box(q, (-.45, -.04, .3), (.36, .09, .1), .04), 3); eng(-.86, -.04, .3, .12); eng(-.9, .02, 0, .13); s.add(box(p, (.12, .17, 0), (.1, .05, .09), .02), 5); s.add(capsule(q, (.15, .19, .04), (.52, .19, .04), .022), 5); s.add(box(q, (.1, -.02, .2), (.2, .03, .06), .01), 6)
        if k == 'dread':
            s.add(box(p, (-.05, 0, 0), (1.05, .17, .2), .05), 1); s.add(box(p, (.8, -.05, 0), (.34, .23, .3), .06), 2); s.add(box(p, (1.02, .02, 0), (.1, .03, .31)), 7); s.add(box(p, (-.42, .27, 0), (.34, .13, .13), .03), 1); s.add(box(p, (-.34, .46, 0), (.15, .1, .1), .02), 2); s.add(box(p, (-.22, .48, 0), (.05, .02, .105)), 7); s.add(capsule(p, (-.4, .5, 0), (-.4, .78, 0), .014), 5)
            s.add(torus(p, (-.1, 0, 0), .37, .055, 0), 3); s.add(box(q, (-.7, -.06, .36), (.42, .12, .13), .05), 3); eng(-1.16, -.06, .36, .15); eng(-1.14, .1, 0, .15); eng(-1.14, -.14, 0, .1)
            for x in (.22, .5): s.add(box(p, (x, .22, 0), (.1, .06, .1), .02), 5); s.add(capsule(q, (x, .25, .045), (x + .36, .25, .045), .026), 5)
            s.add(box(q, (.15, -.05, .22), (.4, .035, .06), .01), 6)
        if k == 'transport':
            s.add(box(p, (0, .03, 0), (.7, .15, .2), .05), 1); s.add(ellipsoid(p, (.68, .03, 0), (.2, .14, .18)), 2); s.add(box(p, (.72, .09, 0), (.08, .025, .15)), 7)
            for x in (-.42, -.14, .14, .42): s.add(capsule(q, (x, -.12, .24), (x, -.3, .24), .095), 3); s.add(cone(q, (x, -.34, .24), (x, -.47, .24), .08), 6)
            s.add(box(p, (-.3, .24, 0), (.2, .07, .12), .03), 2); eng(-.76, .05, .11, .12)
        if k == 'colony':
            s.add(capsule(p, (-.7, 0, 0), (.62, 0, 0), .09), 2); s.add(sphere(p, (.42, 0, 0), .3), 1); s.add(sphere(p, (.42, 0, 0), .306) + .012 * (np.sin(p[:, 1] * 60) > .6), 6)
            for x in (-.02, -.3): s.add(torus(p, (x, 0, 0), .34, .075, 0), 3 if x < -.1 else 1); s.add(box(p, (x, 0, 0), (.03, .34, .03)), 2); s.add(box(p, (x, 0, 0), (.03, .03, .34)), 2)
            s.add(box(p, (.5, .12, 0), (.1, .02, .32), .01), 7); eng(-.74, 0, .13, .12); eng(-.74, .0, 0, .12)
        if k == 'fort':
            s.add(cyl(p, (0, 0, 0), .42, .09, 1, .03), 1); s.add(torus(p, (0, 0, 0), .56, .05, 1), 3); s.add(cyl(p, (0, .2, 0), .2, .14, 1, .04), 2); s.add(cyl(p, (0, .26, 0), .205, .025, 1), 7); s.add(cyl(p, (0, -.25, 0), .13, .2, 1, .04), 2); s.add(capsule(p, (0, .3, 0), (0, .62, 0), .016), 5)
            for a in range(0, 360, 60): c, z = cos(a), sin(a); s.add(box(p, (c * .5, 0, z * .5), (.075, .075, .075), .02), 5)
            s.add(capsule(q, (.3, .13, .1), (.86, .13, .1), .035), 5); s.add(box(p, (.28, .13, 0), (.13, .06, .16), .02), 2)
        return s
    return f, M

def rebel(k, accent='#c774d8'):
    M = {1: Mat('#a08a6c', .25, 14, tex=mottle(7, .7)), 2: Mat('#5b4d42', .3, 14, tex=panels(8, .4)), 3: Mat(accent, .3, 16, tex=mottle(6, .5)), 4: Mat('#ff9a45', .2, 9, glow=1.7), 5: Mat('#2e2a2a', .4, 12), 6: Mat('#c9bfa8', .3, 14, tex=mottle(9, .5)), 7: Mat('#ffe08a', 0, 9, glow=1.4)}
    def f(p):
        s = Scene(len(p)); q = mirror(p)
        eng = lambda x, y, z, r: (s.add(cyl(q, (x, y, z), r, .12, 0, .01), 5), s.add(cyl(q, (x - .11, y, z), r * .7, .03, 0), 4))
        if k == 'scout':
            s.add(capsule(p, (-.35, 0, 0), (.45, 0, 0), .12, .07), 6); s.add(sphere(p, (.2, .07, 0), .09), 7); s.add(box(p, (-.25, 0, 0), (.1, .02, .42), .01), 3); s.add(capsule(q, (-.35, 0, .42), (.0, 0, .42), .04), 2); eng(-.42, 0, 0, .1)
        if k == 'frigate':
            s.add(box(p, (0, 0, 0), (.5, .12, .14), .03), 1); s.add(sphere(p, (.52, .02, 0), .16), 6); s.add(box(p, (.6, .06, 0), (.1, .03, .1)), 7); s.add(box(rot(q, 2, 18), (-.1, -.05, .3), (.18, .03, .18), .01), 3); s.add(capsule(q, (-.1, -.06, .42), (.6, -.06, .42), .035), 5); eng(-.55, 0, .08, .1); s.add(cyl(p, (-.15, .17, 0), .09, .2, 0, .02), 2)
        if k == 'destroyer':
            s.add(box(p, (-.1, -.02, 0), (.8, .05, .06), .01), 2)
            for i, x in enumerate((-.45, -.1, .25)): s.add(box(q, (x, .06, .14), (.155, .12, .11), .015), (1, 3, 6)[i]); s.add(box(q, (x, -.17, .14), (.155, .09, .11), .015), (6, 1, 1)[i])
            s.add(box(p, (.66, .03, 0), (.2, .15, .17), .05), 6); s.add(box(p, (.8, .08, 0), (.08, .035, .14)), 7); s.add(cyl(p, (.05, .25, 0), .1, .05, 1, .02), 5); s.add(capsule(q, (.05, .28, .035), (.52, .28, .035), .025), 5); eng(-.86, .02, .16, .15); s.add(capsule(p, (-.5, .2, 0), (-.6, .5, 0), .012), 5)
        if k == 'dread':
            s.add(box(p, (-.05, 0, 0), (1.0, .18, .2), .05), 1); s.add(box(p, (.82, -.03, 0), (.32, .22, .28), .06), 6); s.add(box(p, (1.02, .04, 0), (.1, .03, .29)), 7); s.add(box(p, (-.42, .27, 0), (.32, .13, .13), .02), 2); s.add(box(p, (-.34, .45, 0), (.13, .08, .1), .02), 1); s.add(box(p, (.2, .02, 0), (.24, .185, .206), .02), 3); s.add(box(p, (-.72, .02, 0), (.12, .186, .21), .02), 3)
            for x in (.12, .46): s.add(cyl(p, (x, .22, 0), .1, .05, 1, .02), 5); s.add(capsule(q, (x, .26, .04), (x + .38, .26, .04), .027), 5)
            s.add(cyl(q, (-.55, -.12, .33), .13, .34, 0, .03), 6); eng(-1.1, .04, .1, .15); eng(-.95, -.12, .33, .12)
        if k == 'transport':
            s.add(box(p, (-.05, 0, 0), (.62, .2, .22), .03), 1)
            for x in (-.45, -.15, .15, .45): s.add(box(p, (x, 0, 0), (.02, .215, .235)), 2)
            s.add(box(p, (.64, -.04, 0), (.13, .13, .17), .04), 6); s.add(box(p, (.72, .02, 0), (.07, .03, .13)), 7); s.add(box(p, (-.05, .23, 0), (.3, .04, .14), .01), 3); eng(-.72, .06, .12, .11); eng(-.72, -.1, .12, .08)
        if k == 'colony':
            s.add(capsule(p, (-.6, 0, 0), (.6, 0, 0), .07), 2)
            for x in (-.35, .05): s.add(capsule(p, (x, 0, 0), (x + .22, 0, 0), .27), 6 if x < 0 else 1); s.add(torus(p, (x + .11, 0, 0), .272, .022, 0), 3)
            s.add(box(p, (.6, .03, 0), (.14, .12, .13), .03), 1); s.add(box(p, (.7, .06, 0), (.06, .03, .1)), 7); eng(-.7, 0, .1, .11)
        if k == 'fort':
            s.add(ellipsoid(p, (0, -.05, 0), (.44, .34, .4)) + .06 * (fbm(p * 5, 3) - .45), 2); s.add(cyl(p, (.02, .3, 0), .18, .07, 1, .02), 6); s.add(cyl(p, (.02, .33, 0), .185, .015, 1), 7); s.add(box(p, (.3, .02, .1), (.14, .1, .14), .02), 3); s.add(capsule(q, (.3, .14, .1), (.82, .16, .1), .04), 5); s.add(capsule(p, (-.15, .3, 0), (-.2, .66, 0), .014), 5)
            for a in (30, 150, 250): c, z = cos(a), sin(a); s.add(sphere(p, (c * .62, -.1 + z * .3, .1), .08), 5)
        return s
    return f, M

def shell(accent): return {1: Mat(accent, .55, 26, tex=mottle(6, .75)), 2: Mat('#3b2b28', .5, 18, tex=mottle(9, .6)), 3: Mat('#c9b48a', .45, 22, tex=bands(3, .35)), 4: Mat('#b8ff5a', .2, 9, glow=1.7), 5: Mat('#6b4434', .4, 16, tex=mottle(8, .6)), 6: Mat('#ff6a3a', .2, 9, glow=1.5)}
def bugship(k, accent='#c8402c'):
    M = shell(accent)
    def f(p):
        s = Scene(len(p)); q = mirror(p)
        ridge = lambda x0, x1, n, h, y=0, r=.05: [s.add(cone(p, (x0 + (x1 - x0) * i / (n - 1), y, 0), (x0 + (x1 - x0) * i / (n - 1) - .1, y + h * (1 - abs(i / (n - 1) - .45)), 0), r), 3) for i in range(n)]
        if k == 'scout':
            s.add(ellipsoid(p, (0, 0, 0), (.36, .24, .24)) + .03 * np.sin(p[:, 0] * 26), 1); s.add(sphere(p, (.3, .02, 0), .12), 4)
            for a in (100, 150, 200, 250): s.add(capsule(p, (-.2, 0, 0), (-.2 + cos(a) * .5, sin(a) * .4, .1), .035, .01), 5, .06)
        if k == 'frigate':
            s.add(ellipsoid(p, (.1, 0, 0), (.42, .14, .15)), 1); s.add(ellipsoid(p, (-.4, .02, 0), (.34, .19, .2)) + .015 * np.sin(p[:, 0] * 40), 5, .1); s.add(cone(p, (.45, -.02, 0), (1.0, -.05, 0), .075), 3, .05); s.add(sphere(q, (.4, .08, .08), .045), 6)
            wing = box(rot(q, 0, -24), (-.12, .1, .42), (.3, .008, .32), .005); s.add(smax(wing, ln((q - F((-.1, .1, .3))) * F((1, .2, .8))) - .4, .04), 3)
        if k == 'destroyer':
            s.add(ellipsoid(p, (-.15, 0, 0), (.72, .24, .26)) + .02 * np.sin(p[:, 0] * 30), 1); s.add(ellipsoid(p, (.55, .02, 0), (.3, .18, .2)), 5, .15); s.add(cone(rot(q, 1, 14, (.7, 0, .12)), (.7, -.06, .12), (1.15, -.1, .02), .07), 3); s.add(sphere(q, (.68, .1, .13), .05), 6); ridge(-.7, .45, 6, .3, .16)
            for x in (-.5, -.15, .2): s.add(capsule(q, (x, -.1, .2), (x - .1, -.32, .42), .045, .03), 5, .05); s.add(cone(q, (x - .1, -.32, .42), (x + .12, -.52, .36), .035), 3)
            s.add(sphere(p, (-.88, 0, 0), .11), 4)
        if k == 'dread':
            s.add(ellipsoid(p, (-.2, 0, 0), (1.0, .34, .38)) + .025 * np.sin(p[:, 0] * 24) + .03 * (noise(p * 9) - .5), 1); s.add(ellipsoid(p, (.72, .04, 0), (.4, .25, .28)), 5, .2)
            for z, y in ((.16, .06), (.12, -.16)): s.add(cone(q, (.98, y, z), (1.42, y - .06, .03), .085), 3, .04)
            for i in range(3): s.add(sphere(q, (.86 - i * .1, .18 + i * .03, .17 + i * .03), .045), 6)
            ridge(-1.0, .55, 8, .42, .24, .07)
            for x in (-.75, -.35, .05, .4): s.add(capsule(q, (x, -.12, .3), (x - .15, -.4, .58), .06, .035), 5, .06); s.add(cone(q, (x - .15, -.4, .58), (x + .16, -.7, .5), .045), 3)
            for x in (-.6, -.2, .2): s.add(sphere(q, (x, .08, .36), .075), 4, .03)
            s.add(cone(p, (-1.1, 0, 0), (-1.6, .16, 0), .15), 5, .12)
        if k == 'transport':
            s.add(ellipsoid(p, (0, .06, 0), (.6, .2, .26)), 1); s.add(sphere(p, (.56, .05, 0), .14), 5, .1); s.add(sphere(q, (.64, .1, .08), .035), 6)
            for i, x in enumerate((-.42, -.14, .14, .4)): s.add(ellipsoid(q, (x, -.17 - .03 * (i % 2), .15), (.13, .17, .12)), 3 if i % 2 else 5, .04)
            s.add(cone(p, (-.55, .08, 0), (-1.0, .2, 0), .09), 5, .08)
        if k == 'colony':
            s.add(ellipsoid(p, (-.05, 0, 0), (.44, .38, .38)) + .035 * np.sin(p[:, 0] * 20) * np.sin(p[:, 1] * 20 + 1), 5); s.add(ellipsoid(p, (.1, .06, 0), (.36, .34, .36)), 1)
            for a in (120, 160, 200, 240): s.add(capsule(p, (-.3, 0, 0), (-.35 + cos(a) * .45, sin(a) * .55, .1), .06, .012), 3, .08)
            for y, z in ((.12, .3), (-.12, .28), (0, .36)): s.add(sphere(p, (.22, y, z), .07), 4)
        if k == 'fort':
            s.add(ellipsoid(p, (0, -.05, 0), (.36, .36, .36)) + .04 * (noise(p * 8) - .5), 5); s.add(torus(p, (0, .12, 0), .28, .08, 1), 1, .08); s.add(sphere(p, (0, .24, 0), .18), 4)
            for a in range(0, 360, 45): c, z = cos(a), sin(a); s.add(cone(p, (c * .3, .0, z * .3), (c * .74, .18 + .14 * (a % 90 == 0), z * .74), .07), 3, .04)
            for a in (200, 250, 300, 340): s.add(capsule(p, (cos(a) * .15, -.3, 0), (cos(a) * .4, -.75, .05), .05, .01), 5, .05)
        return s
    return f, M

# ---------- figures ----------
def trooper(pose, t=0, kind='trooper', accent='#4a6f9c'):
    """pose: run, shoot, idle, die, drop. t runs 0..1 through the cycle."""
    big = kind == 'marauder'; mil = kind == 'militia'
    M = {1: Mat('#6d7a68' if not mil else '#9a7f58', .35, 18, tex=mottle(9, .4)), 2: Mat('#3d4540' if not mil else '#54453a', .35, 16), 3: Mat(accent, .35, 18), 4: Mat('#ffb63d' if not mil else '#2b2b2b', .7, 30, glow=.55 if not mil else 0), 5: Mat('#23262a', .5, 20), 6: Mat('#c79b76', .2, 9), 7: Mat('#7fd4ff', 0, 9, glow=1.5)}
    a = t * 360; sw = sin(a) if pose == 'run' else 0; bob = abs(cos(a)) * .04 if pose == 'run' else 0
    lean = {'run': -14, 'shoot': -4, 'idle': 0, 'die': 0, 'drop': 4}[pose]; fat = .75 if mil else 1.35 if big else 1
    def leg(side):
        k = sw * side; hip = (0, .52 + bob, .11 * side); lift = max(0, k) * .16 if pose == 'run' else .12 if pose == 'drop' else 0
        st = .12 * side if pose == 'shoot' else 0; knee = (k * .2 + .06 + st, .3 + lift, .12 * side); foot = (k * .3 - (.1 if k < 0 else 0) + st * 1.4, .05 + lift * .8, .13 * side); return hip, knee, foot
    def f(p):
        if pose == 'die': p = rot(p, 2, -88 * min(1, t * 1.25) * -1, (0, .06, 0)); p = p - np.array([0, .04 * t, 0], F)
        s = Scene(len(p)); r = .075 * fat
        for sd in (-1, 1):
            h, k, ft = leg(sd); s.add(capsule(p, h, k, r * 1.1, r), 2); s.add(capsule(p, k, ft, r * 1.15, r * .95), 1); s.add(box(p, (ft[0] + .04, .035 + ft[1] - .05, ft[2]), (.11 * fat, .045, .06 * fat), .02), 5)
        q = rot(p, 2, lean, (0, .5, 0)); y = .52 + bob
        s.add(box(q, (0, y + .06, 0), (.09 * fat, .08, .13 * fat), .04), 2); s.add(box(q, (.01, y + .24, 0), (.12 * fat, .15, .17 * fat), .06), 1); s.add(box(q, (-.16 * fat, y + .27, 0), (.07 * fat, .13, .13 * fat), .03), 5 if mil else 2)
        if not mil: s.add(cyl(q, (-.18, y + .1, .07), .04, .05, 1), 7 if pose in ('drop',) else 5); s.add(box(q, (.02, y + .33, .19 * fat), (.08 * fat, .06, .06), .03), 3); s.add(box(q, (.02, y + .33, -.19 * fat), (.08 * fat, .06, .06), .03), 3)
        hy = y + .5
        if mil: s.add(sphere(q, (.02, hy, 0), .09), 6); s.add(smax(sphere(q, (.0, hy + .03, 0), .11), -(q[:, 1] - hy - .02), .02), 3); s.add(box(q, (.08, hy - .04, 0), (.03, .045, .07), .02), 3)
        else: s.add(ellipsoid(q, (.02, hy, 0), (.125, .13, .12)), 1); s.add(ellipsoid(q, (.055, hy + .01, 0), (.1, .05, .115)), 4); s.add(box(q, (-.02, hy + .11, 0), (.1, .025, .025), .01), 3)
        up = -28 if pose == 'drop' else 0; kick = -.03 if pose == 'shoot' and t > .5 else 0; gy = y + .22; s.add(capsule(q, (.02, y + .33, .2 * fat), (.17, gy - .02, .17), .055 * fat, .05), 1); s.add(capsule(q, (.17, gy - .02, .17), (.34 + kick, gy + .02, .09), .05, .045), 1); s.add(capsule(q, (.02, y + .33, -.2 * fat), (.36 + kick, gy + .04, -.02), .055, .045), 1)
        if big:
            s.add(box(q, (-.12, y + .55, .2), (.2, .1, .09), .02), 2); s.add(cyl(q, (.09, y + .55, .2), .07, .02, 0), 7); s.add(cyl(q, (.36, gy, .12), .07, .3, 0, .02), 5); s.add(cyl(q, (.36, gy, -.14), .07, .3, 0, .02), 5)
        else: s.add(box(q, (.36 + kick, gy + .05, .05), (.24, .045, .03), .01), 5); s.add(capsule(q, (.55 + kick, gy + .06, .05), (.78 + kick, gy + .06, .05), .017), 5)
        return s
    return f, M

def bug(kind, pose, t=0, accent='#c8402c'):
    M = shell(accent); a = t * 360
    def legs(s, p, pts, L=.42, H=.34, r=.04):
        for i, (x, sd) in enumerate(pts):
            ph = a + (0 if (i % 2) else 180); mv = sin(ph) * .16 if pose == 'run' else 0; up = max(0, cos(ph)) * .14 if pose == 'run' else 0
            kn = (x + (x * .35) + mv * .4, H + .22 + up, sd * L * .62); ft = (x + x * .8 + mv, .01 + up, sd * L); s.add(capsule(p, (x, H, sd * .1), kn, r, r * .9), 5, .03); s.add(cone(p, kn, ft, r * 1.05), 3)
    def f(p):
        if pose == 'die':
            k = min(1, t * 1.2); p = rot(p, 0, 170 * k, (0, .3 - .12 * k, 0))
        s = Scene(len(p)); q = mirror(p); lunge = (.12 if t > .4 else -.06) if pose == 'shoot' else 0
        if kind == 'warrior':
            legs(s, p, [(-.26, -1), (-.26, 1), (.02, 1), (.02, -1), (.22, -1), (.22, 1)]); s.add(ellipsoid(p, (-.18, .42, 0), (.32, .16, .17)) + .012 * np.sin(p[:, 0] * 40), 1); h = rot(p, 2, 12 + lunge * 60, (.1, .45, 0)); hq = mirror(h); s.add(ellipsoid(h, (.26 + lunge, .52, 0), (.26, .13, .15)), 1, .08)
            s.add(cone(rot(hq, 2, 14 if t > .4 else -4, (.38, .5, 0)), (.4 + lunge, .56, .05), (.92 + lunge, .62, .015), .07), 3); s.add(cone(hq, (.38 + lunge, .45, .05), (.86 + lunge, .4, .015), .06), 3); s.add(sphere(hq, (.4 + lunge, .62, .09), .03), 6)
            for x in (-.4, -.22, -.04): s.add(cone(p, (x, .54, 0), (x - .08, .72, 0), .035), 3)
        if kind == 'spitter':
            legs(s, p, [(-.34, -1), (-.34, 1), (0, 1), (0, -1), (.3, -1), (.3, 1)], .5, .3, .055); s.add(ellipsoid(p, (-.12, .44, 0), (.5, .27, .3)) + .018 * np.sin(p[:, 0] * 28), 1); s.add(ellipsoid(p, (.42, .36, 0), (.22, .16, .19)), 5, .1); s.add(sphere(p, (.62, .34, 0), .07 + (.04 if pose == 'shoot' else 0)), 6); s.add(sphere(q, (.5, .48, .12), .035), 4)
            for x in (-.45, -.15, .15): s.add(ellipsoid(p, (x, .66, 0), (.13, .06, .14)), 3, .03)
        if kind == 'caster':
            legs(s, p, [(-.2, -1), (-.2, 1), (.1, 1), (.1, -1), (.36, -1), (.36, 1)], .5, .34, .06); s.add(ellipsoid(p, (.2, .42, 0), (.36, .2, .22)), 1); b = rot(p, 2, -8 if pose == 'shoot' else 0, (0, .4, 0)); s.add(ellipsoid(rot(b, 2, -34, (-.15, .5, 0)), (-.3, .78, 0), (.24, .5, .26)) + .02 * np.sin(p[:, 1] * 30), 5, .14); s.add(sphere(b, (.02, 1.16, 0), .15 + (.06 if pose == 'shoot' and t < .5 else 0)), 4, .05); s.add(cone(q, (.5, .4, .08), (.78, .34, .03), .05), 3); s.add(sphere(q, (.46, .52, .1), .03), 6)
        if kind == 'brain':
            w = .03 * sin(a); s.add(ellipsoid(p, (-.05, .42 + w * .3, 0), (.78, .42 + w, .5)) + .04 * np.sin(p[:, 0] * 14 + 2 * noise(p * 4)) * np.sin(p[:, 1] * 12), 5); s.add(ellipsoid(p, (.1, .62, 0), (.5, .3, .4)) + .04 * np.sin(p[:, 0] * 22 + 5 * noise(p * 5)), 3, .1); s.add(ellipsoid(p, (.66, .34, 0), (.24, .22, .28)), 1, .12)
            for i in range(4): s.add(sphere(q, (.8 - i * .05, .42 + i * .06, .1 + i * .035), .035), 6)
            s.add(cone(p, (.82, .22, 0), (1.14, .12, 0), .06), 3); [s.add(capsule(q, (x, .12, .4), (x + .1, .0, .58), .05, .02), 5) for x in (-.5, -.2, .1, .4)]
        return s
    return f, M

def tank(pose, t=0, accent='#c774d8'):
    M = rebel('scout', accent)[1]
    def f(p):
        k = -.05 if pose == 'shoot' and t < .5 else 0; tip = 12 * t if pose == 'die' else 0; p = rot(p, 2, tip); s = Scene(len(p)); q = mirror(p)
        s.add(box(q, (0, .15, .3), (.52, .13, .1), .1), 5); [s.add(cyl(q, (x, .13, .39), .085, .03, 2, .01), 2) for x in (-.36, -.12, .12, .36)]
        s.add(box(p, (0, .3, 0), (.5, .1, .28), .04), 1); s.add(box(p, (-.06, .44, 0), (.24, .09, .2), .04), 3 if pose != 'die' else 2); s.add(capsule(p, (.14 + k, .46, 0), (.82 + k, .5, 0), .04), 5); s.add(cyl(p, (.8 + k, .5, 0), .055, .05, 0), 5); s.add(capsule(p, (-.24, .5, .1), (-.34, .86, .1), .01), 5); s.add(box(p, (-.4, .43, 0), (.09, .06, .2), .02), 6)
        return s
    return f, M

def capsuleship():
    M = republic('scout')[1]
    def f(p): s = Scene(len(p)); s.add(capsule(p, (0, .18, 0), (0, -.1, 0), .2), 1); s.add(cone(p, (0, -.12, 0), (0, -.42, 0), .19), 2); s.add(torus(p, (0, .05, 0), .2, .03, 1), 3); s.add(torus(p, (0, -.28, 0), .1, .035, 1), 7); return s
    return f, M

# ---------- hats, for planets ----------
def hat(kind, accent):
    if kind == 'republic':
        M = {1: Mat('#5f7061', .5, 26, tex=mottle(5, .25)), 2: Mat('#39443c', .3, 14), 3: Mat(accent, .4, 20), 4: Mat('#f2e6c0', .3, 18)}
        def f(p): s = Scene(len(p)); d = ellipsoid(p, (0, .0, 0), (.66, .56, .7)); d = smax(d, -(p[:, 1] + .02), .03); s.add(d, 1); b = smax(ellipsoid(p, (.05, -.0, 0), (.92, .12, .86)), -(p[:, 1] + .05), .02); s.add(b, 1, .1); s.add(np.maximum(np.abs(d - .005) - .012, np.abs(p[:, 1] - .13) - .045), 3); s.add(np.maximum(sphere(p, (.0, .3, .55), .13), -9), 4); return s
    elif kind == 'rebel':
        M = {1: Mat(accent, .15, 8, tex=mottle(7, .35)), 2: Mat('#3a3030', .3, 14), 3: Mat('#ffe08a', .6, 26, glow=.3)}
        def f(p): s = Scene(len(p)); q = rot(p, 2, -9); s.add(ellipsoid(q, (.16, .24, 0), (.86, .24, .72)) + .015 * noise(p * 6), 1); s.add(cyl(p, (0, .06, 0), .6, .08, 1, .03), 2); s.add(cone(q, (.1, .44, 0), (.02, .62, 0), .05), 1); s.add(sphere(p, (-.2, .2, .62), .1), 3); return s
    else:
        M = shell(accent)
        def f(p):
            s = Scene(len(p)); s.add(smax(ellipsoid(p, (0, 0, 0), (.7, .4, .7)) + .03 * np.sin(p[:, 0] * 16) + .03 * noise(p * 6), -(p[:, 1] + .04), .04), 1)
            for x, h, l in ((-.5, .5, -.35), (-.2, .82, -.12), (.18, .9, .1), (.5, .52, .34)): s.add(cone(p, (x, .16, .1), (x + l, .16 + h, .05), .13), 3, .06)
            for x in (-.33, .02, .36): s.add(sphere(p, (x, .2, .56), .07), 4)
            return s
    return f, M
