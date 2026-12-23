"""Pack the few Mayday dwarves the game uses into art/dwarves.png.
Usage: python3 pack_dwarves.py path/to/Mayday  (a clone of github.com/DFgraphics/Mayday)"""
import sys, pathlib
from PIL import Image
SRC = 'source/no background (transparent background)/QS_ST/QS_ST_MJR_dwarf_standard_16x16.png'
# name: (column, row) in the Mayday sheet. The order must match DWARVES in art.js.
PICK = [('peasant',0,1),('child',0,2),('drunk',0,5),('miner',0,9),('woodworker',0,10),('carpenter',2,10),('mason',2,11),('engraver',1,11),
('architect',3,11),('ranger',0,12),('hunter',1,12),('smith',0,13),('smelter',2,13),('weaponsmith',3,13),('jeweler',0,14),('gemsetter',2,14),
('craftsman',0,15),('clothier',2,15),('weaver',6,15),('potter',10,15),('fisher',0,16),('farmer',0,17),('bard',1,17),('herbalist',2,17),
('miller',5,17),('planter',6,17),('thresher',8,17),('cook',0,18),('keeper',1,18),('brewer',2,18),('mechanic',0,19),('engineer',2,19),
('soaper',4,19),('doctor',0,20),('chief',1,20),('surgeon',5,20),('scholar',0,21),('clerk',1,21),('trader',2,21),('merchant',3,21),
('liaison',5,21),('mayor',0,22),('monarch',3,22),('noble',5,22),('noblewoman',8,22),('count',7,22),('priest',0,23),('guard',0,24),
('champion',1,24),('soldier',3,24),('herald',8,24),('ghost',0,6)]
sheet = Image.open(pathlib.Path(sys.argv[1]) / SRC).convert('RGBA')
out = Image.new('RGBA', (16 * 16, 16 * -(-len(PICK) // 16)))
for i, (_, c, r) in enumerate(PICK):
    out.paste(sheet.crop((c * 16, r * 16, c * 16 + 16, r * 16 + 16)), (i % 16 * 16, i // 16 * 16))
to = pathlib.Path(__file__).resolve().parent.parent / 'art/dwarves.png'
out.save(to, optimize=True)
print([p[0] for p in PICK], out.size)
