import sys; from models import *; from PIL import Image
def sheet(items, cell, cols, path, zoom=3, bg=(38, 44, 60)):
    rows = -(-len(items) // cols); im = Image.new('RGB', (cell[0] * cols, cell[1] * rows), bg)
    for i, a in enumerate(items): s = Image.fromarray(a); im.paste(s, (i % cols * cell[0], i // cols * cell[1]), s)
    im.resize((im.width * zoom, im.height * zoom), 0).save(path)
