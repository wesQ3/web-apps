"""Who they are: face mixes for the three people every technique has to draw."""
from heads import *
def both(d): return {k.replace('*', s): v for k, v in d.items() for s in ('l', 'r')} 
def pair(k, v): return {f'eyes/{s}-eye-{k}': v for s in 'lr'}
def cheek(k, v): return {f'cheek/{s}-cheek-{k}': v for s in 'lr'}
def ear(k, v): return {f'ears/{s}-ear-{k}': v for s in 'lr'}
U = 'macrodetails/universal-'
FACES = {
    'marshal': {'macrodetails/caucasian-male-old': .85, 'macrodetails/caucasian-male-young': .15, U + 'male-old-averagemuscle-averageweight': 1, 'head/head-rectangular': .4, 'chin/chin-width-incr': .5, 'chin/chin-prominent-incr': .4, 'chin/chin-cleft-incr': .8, 'nose/nose-hump-incr': .5, 'nose/nose-scale-depth-decr': .25, **cheek('bones-incr', .7), **cheek('volume-decr', .4), **pair('scale-incr', .5), **pair('bag-incr', .3), 'mouth/mouth-angles-down': .3, **ear('scale-incr', .3), 'eyebrows/eyebrows-angle-up': .3},
    'sergeant': {'macrodetails/african-male-young': .8, 'macrodetails/african-male-old': .2, U + 'male-young-maxmuscle-averageweight': 1, 'head/head-rectangular': .3, 'chin/chin-width-incr': .4, 'chin/chin-prominent-incr': .5, 'chin/chin-jaw-drop-decr': .3, **cheek('bones-incr', .8), **cheek('volume-decr', .5), **pair('scale-incr', .35), 'eyebrows/eyebrows-angle-down': .35, 'nose/nose-width2-decr': .3, 'nose/nose-scale-depth-incr': .3, 'mouth/mouth-angles-down': .2, 'neck/neck-scale-horiz-incr': .5},
    'anchor': {'macrodetails/caucasian-female-young': 1, U + 'female-young-averagemuscle-averageweight': 1, 'head/head-oval': .5, **cheek('bones-incr', .9), **cheek('volume-decr', .3), **pair('scale-incr', .35), 'nose/nose-point-up': .3, 'nose/nose-width2-decr': .4, 'chin/chin-triangle': .3, 'mouth/mouth-upperlip-volume-incr': .5, 'mouth/mouth-lowerlip-volume-incr': .5, 'mouth/mouth-scale-horiz-incr': .3},
}
RACE = {'marshal': 'caucasian', 'sergeant': 'african', 'anchor': 'caucasian'}
def unit(who, **k):
    e = f'expression/units/{RACE[who]}/'; out = {}
    for n, v in k.items():
        n = n.replace('_', '-')
        if n == 'blink': out |= {e + 'eye-left-closure': v, e + 'eye-right-closure': v}
        elif n == 'brows': out |= {e + f'eyebrows-{s}-{"up" if v > 0 else "down"}': abs(v) for s in ('left', 'right')}
        else: out[e + n] = v
    return out
def person(who, **expr): return shape({**FACES[who], **unit(who, **expr)})
EYES = ('helper-l-eye', 'helper-r-eye'); TEETH = ('helper-upper-teeth', 'helper-lower-teeth')
