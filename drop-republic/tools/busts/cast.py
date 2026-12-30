"""Who they are: a face mix for every person in the game. Nobody real."""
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
    'boffin': {'macrodetails/caucasian-male-old': .45, 'macrodetails/asian-male-old': .55, U + 'male-old-averagemuscle-averageweight': 1, 'head/head-invertedtriangular': .4, 'head/head-scale-vert-incr': .25, 'nose/nose-scale-vert-incr': .3, 'nose/nose-volume-incr': .4, **cheek('bones-incr', .7), **ear('scale-incr', .5), 'mouth/mouth-angles-up': .5, **pair('scale-incr', .4), 'eyebrows/eyebrows-angle-up': .4},
    'ballot': {'macrodetails/caucasian-female-young': .4, 'macrodetails/asian-female-young': .25, 'macrodetails/african-female-young': .35, U + 'female-young-averagemuscle-averageweight': 1, **cheek('bones-incr', 1), **cheek('volume-decr', .4), **pair('scale-incr', .35), 'chin/chin-prominent-incr': .3, 'eyebrows/eyebrows-angle-down': .5, 'mouth/mouth-lowerlip-volume-incr': .4, 'nose/nose-width2-decr': .3, **ear('scale-decr', 1)},
    'carthage': {'macrodetails/caucasian-male-young': .5, 'macrodetails/african-male-young': .2, 'macrodetails/caucasian-male-old': .3, U + 'male-young-averagemuscle-averageweight': 1, 'head/head-round': .35, 'nose/nose-hump-incr': .5, 'nose/nose-width2-decr': .3, 'mouth/mouth-angles-up': .6, **cheek('bones-incr', .4), **pair('scale-incr', .35), 'eyebrows/eyebrows-angle-up': .3, 'chin/chin-width-incr': .3},
    'quiet': {'macrodetails/african-male-young': .55, 'macrodetails/asian-male-young': .2, 'macrodetails/african-male-old': .25, U + 'male-young-averagemuscle-averageweight': 1, 'head/head-oval': .5, **cheek('bones-incr', .9), **cheek('volume-decr', .5), **pair('scale-incr', .35), 'nose/nose-width2-decr': .4, 'nose/nose-scale-depth-incr': .2, 'expression/units/african/eye-left-closure': .22, 'expression/units/african/eye-right-closure': .22},
}
WOMEN = ('anchor', 'ballot')
def person(who): return shape(FACES[who])
EYES = ('helper-l-eye', 'helper-r-eye'); TEETH = ('helper-upper-teeth', 'helper-lower-teeth')
