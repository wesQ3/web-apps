"""Portraits: heads and shoulders in the uncanny manner of a 1997 cutscene."""
from models import *
SKIN = {'a': '#d9a27c', 'b': '#8a5a3c', 'c': '#c08a5e', 'd': '#e6b596'}

def head(who):
    skin = {'marshal': 'a', 'anchor': 'd', 'sergeant': 'b', 'boffin': 'c', 'ballot': 'c', 'carthage': 'a', 'quiet': 'b'}[who]
    M = {1: Mat(SKIN[skin], .12, 14, tex=lambda p: .93 + .14 * fbm(p * 7, 3)), 2: Mat('#f4efe4', .6, 40), 3: Mat('#2a2018', .5, 40), 4: Mat({'marshal': '#c9c4ba', 'anchor': '#c98a3a', 'sergeant': '#1d1a18', 'boffin': '#e4ddd0', 'ballot': '#3a1f3e', 'carthage': '#5a3a22', 'quiet': '#22302e'}[who], .35, 18, tex=lambda p: .7 + .5 * noise(p * np.array([34, 8, 34], F))), 5: Mat('#9b4a40' if who != 'anchor' else '#b83a34', .3, 24),
         6: Mat({'marshal': '#46565f', 'anchor': '#a8322c', 'sergeant': '#5c6650', 'boffin': '#d9dcd8', 'ballot': '#7a4a88', 'carthage': '#e0d3ae', 'quiet': '#2c8a80'}[who], .15, 12, tex=lambda p: .85 + .25 * noise(p * 9)), 7: Mat('#e8bb4a', .9, 30), 8: Mat('#22262c', .8, 40), 9: Mat('#7fd4ff', .5, 30, glow=.5), 10: Mat('#39434a', .3, 18), 11: Mat('#efe6cc', .2, 14)}
    male = who not in ('anchor', 'ballot')
    def f(p):
        s = Scene(len(p)); q = mirror(p, 0); j = .0 if male else -.035
        # skull, jaw, cheeks, brow, nose
        s.add(ellipsoid(p, (0, .18, -.06), (.36, .42, .42)), 1); s.add(box(p, (0, -.16, .06), (.17 + j, .13, .17), .1), 1, .22); s.add(ellipsoid(p, (0, -.27, .2), (.1 + j * .6, .07, .08)), 1, .1); s.add(ellipsoid(q, (.2, .0, .22), (.09, .07, .07)), 1, .12)
        s.add(capsule(q, (.05, .2, .33), (.22, .22, .25), .035 if male else .02), 1, .07); s.add(capsule(p, (0, .16, .35), (0, .01, .45), .03, .05), 1, .05); s.add(ellipsoid(q, (.05, -.0, .41), (.035, .03, .04)), 1, .03)
        s.cut(ellipsoid(q, (.145, .12, .38), (.095, .055, .06))); s.add(sphere(q, (.14, .115, .27), .083), 2); s.add(sphere(q, (.14, .115, .318), .042), 3); s.add(smax(sphere(q, (.14, .115, .268), .095), -(q[:, 1] - (.145 if male else .15)), .01), 1); s.add(smax(sphere(q, (.14, .115, .268), .093), (q[:, 1] - .075), .01), 1)
        s.add(ellipsoid(p, (0, -.125, .345), (.105 if male else .09, .022, .04)), 5, .01); s.add(ellipsoid(p, (0, -.16, .34), (.085, .026, .04)), 5, .01); s.add(capsule(q, (.07, .235, .36), (.23, .25, .27), .02 if male else .012), 4); s.add(ellipsoid(q, (.37, .08, -.05), (.045, .1, .07)), 1, .03)
        s.add(capsule(p, (0, -.2, -.08), (0, -.55, -.1), .17 if male else .13), 1, .05)
        # shoulders and collar
        s.add(ellipsoid(p, (0, -.86, -.1), (.8 if male else .66, .36, .36)), 6, .02); s.add(smax(torus(rot(p, 0, 14, (0, -.5, -.08)), (0, -.5, -.08), .2 if male else .17, .055, 1), -(p[:, 1] + .62), .02), 6)
        if who == 'marshal':
            c = rot(p, 0, -6, (0, .4, 0)); s.add(cyl(c, (0, .44, -.05), .41, .07, 1, .03), 8); s.add(ellipsoid(c, (0, .6, -.08), (.56, .13, .52)), 10); s.add(cyl(c, (0, .52, -.05), .42, .012, 1), 7); s.add(smax(ellipsoid(c, (0, .36, .28), (.36, .045, .3)), -(c[:, 2] - .2), .02), 8); s.add(sphere(c, (0, .56, .43), .055), 7); s.add(box(rot(q, 2, 24, (.08, .55, .4)), (.13, .56, .41), (.08, .02, .015), .01), 7)
            s.add(ellipsoid(q, (.075, -.085, .39), (.085, .032, .05)), 4, .02); s.add(ellipsoid(q, (.34, .12, -.02), (.06, .2, .16)), 4)
            for x in (0, .1, .2): s.add(box(p, (.2 + x, -.68 - x * .15, .22 - x * .25), (.04, .035, .03), .01), (7, 9, 5)[int(x * 10)])
            s.add(box(q, (.58, -.6, -.05), (.14, .03, .16), .02), 7)
        if who == 'anchor':
            s.add(smax(ellipsoid(p, (0, .3, -.12), (.45, .4, .42)), -ellipsoid(p, (.03, .06, .4), (.31, .33, .46)), .04), 4); s.add(capsule(q, (.4, .2, -.02), (.36, -.24, -.02), .11, .08), 4, .08); s.add(capsule(p, (-.24, .44, .22), (.26, .4, .22), .1), 4, .08); s.add(sphere(q, (.35, -.05, .06), .03), 7); s.add(sphere(p, (0, -.56, .2), .04), 7)
        if who == 'sergeant':
            c = rot(p, 0, -9, (0, .3, 0)); s.add(cyl(c, (0, .33, -.03), .74, .012, 1, .01) , 6); s.add(smin(ellipsoid(c, (0, .42, -.04), (.36, .36, .38)), cyl(c, (0, .38, -.04), .37, .05, 1, .02), .05), 6); s.add(cyl(c, (0, .38, -.04), .385, .03, 1), 8); s.add(sphere(c, (0, .46, .36), .05), 7); s.add(capsule(q, (.36, .3, .0), (.22, -.24, .16), .013), 8)
            s.add(box(q, (.5, -.66, .12), (.1, .02, .1), .01), 7)
        if who == 'boffin':
            s.add(ellipsoid(q, (.36, .3, -.12), (.14, .2, .26)) + .06 * (noise(p * 11) - .5), 4); s.add(ellipsoid(p, (0, .5, -.22), (.3, .16, .28)) + .06 * (noise(p * 11) - .5), 4); s.add(torus(q, (.15, .115, .4), .1, .016, 2), 8); s.add(capsule(p, (-.05, .13, .41), (.05, .13, .41), .014), 8); s.add(capsule(q, (.25, .13, .4), (.37, .12, .0), .012), 8); s.add(box(p, (.3, -.72, .24), (.02, .08, .02), .01), 5)
        if who == 'ballot':
            s.add(smax(ellipsoid(p, (0, .32, -.14), (.41, .38, .42)), -ellipsoid(p, (0, .04, .4), (.31, .34, .46)), .04), 4); s.add(ellipsoid(rot(p, 2, -12), (.06, .52, -.06), (.5, .14, .44)), 6); s.add(cyl(p, (0, .42, -.06), .41, .05, 1, .02), 8); s.add(sphere(p, (-.2, .46, .32), .05), 7); s.add(capsule(q, (.38, .2, -.1), (.42, -.4, -.12), .09, .05), 4, .06); s.add(capsule(p, (.12, .06, .37), (.2, -.08, .33), .009), 5)
        if who == 'carthage':
            s.add(smax(ellipsoid(p, (0, .34, -.12), (.4, .34, .42)), -ellipsoid(p, (0, .06, .42), (.36, .32, .46)), .04), 4); s.add(ellipsoid(p, (0, -.24, .24), (.17, .12, .14)) + .02 * noise(p * 20), 4, .03); s.add(ellipsoid(q, (.07, -.085, .38), (.08, .026, .045)), 4, .02); s.add(torus(p, (0, .4, -.06), .4, .025, 1), 7); s.add(torus(rot(p, 0, 24, (0, -.55, 0)), (0, -.56, 0), .27, .04, 1), 7); s.add(sphere(p, (0, -.72, .27), .07), 5); s.add(sphere(q, (.38, -.05, .0), .028), 7)
        if who == 'quiet':
            h = smax(ellipsoid(p, (0, .18, -.12), (.5, .58, .5)), -ellipsoid(p, (0, .06, .3), (.33, .42, .36)), .04); s.add(h, 6); s.add(ellipsoid(p, (0, -.22, .22), (.16, .1, .14)) + .02 * noise(p * 22), 4, .03); s.add(sphere(p, (0, .4, .345), .05), 7); s.add(np.maximum(torus(p, (0, .4, .345), .09, .012, 2), -1), 7)
        return s
    return f, M

def bugface(accent):
    M = shell(accent); M[7] = Mat('#1a1210', .9, 40); M[8] = Mat('#ffd24a', .5, 30, glow=.7)
    def f(p):
        s = Scene(len(p)); q = mirror(p, 0)
        s.add(ellipsoid(p, (0, .2, -.2), (.6, .46, .5)) + .03 * np.sin(p[:, 1] * 22 + 3 * noise(p * 4)), 1); s.add(ellipsoid(p, (0, -.14, .1), (.36, .3, .34)), 5, .16)
        s.cut(ellipsoid(p, (0, -.24, .42), (.16, .2, .2)), 7); s.add(cone(q, (.3, -.2, .3), (.05, -.62, .5), .12), 3, .03); s.add(cone(q, (.2, -.02, .4), (.05, -.3, .52), .06), 3)
        for x, y, r in ((.17, .2, .085), (.32, .3, .065), (.1, .36, .05), (.42, .14, .045)): s.add(sphere(q, (x, y, .3 - x * .35), r), 8)
        for a in (20, 48, 76): s.add(cone(q, (cos(a) * .5, .25 + sin(a) * .38, -.25), (cos(a) * .95, .3 + sin(a) * .75, -.4), .09), 3, .04)
        s.add(ellipsoid(p, (0, -.9, -.4), (.8, .4, .4)), 1); [s.add(cone(q, (.55, -.6, -.1), (.7, -.1 + i * .0, .2), .1), 3) for i in (0,)]
        return s
    return f, M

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
