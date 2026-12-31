"""Schneidet die Item-Symbole und die Bauchrutscher aus ihren Bögen (Higgsfield, nicht im Repo).

python3 tools/build-items.py <Ordner>   erwartet items, items2, items3 (je drei nebeneinander) und items4, items5 (je eins) und bauch (2 x 2) als .png
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'assets'

def tight(im):
    a = np.array(im)[..., 3] > 30; ys, xs = np.nonzero(a); return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))

def thirds(im):
    """Drei Teile nebeneinander, getrennt an den breitesten leeren Spalten."""
    col, runs, st = (np.array(im)[..., 3] > 30).any(0), [], None
    for x, v in enumerate([*col, False]):
        if v and st is None: st = x
        if not v and st is not None: runs.append([st, x]); st = None
    while len(runs) > 3:
        g = min(range(len(runs) - 1), key=lambda i: runs[i + 1][0] - runs[i][1]); runs[g][1] = runs.pop(g + 1)[1]
    return [im.crop((a, 0, b, im.height)) for a, b in runs]

for sheet, names in (('items', ('rettung', 'startrakete', 'magnet')), ('items2', ('helm', 'pfeife', 'doppel')), ('items3', ('kanone', 'ladung', 'glueck'))):
    for n, c in zip(names, thirds(Image.open(SRC / f'{sheet}.png').convert('RGBA'))):
        c = tight(c); c.thumbnail((260, 260), Image.LANCZOS); c.save(OUT / f'item-{n}.webp', quality=88, method=6)
for sheet, n in (('items4', 'gleiter'), ('items5', 'werfer')): c = tight(Image.open(SRC / f'{sheet}.png').convert('RGBA')); c.thumbnail((260, 260), Image.LANCZOS); c.save(OUT / f'item-{n}.webp', quality=88, method=6)
im = Image.open(SRC / 'bauch.png').convert('RGBA'); w, h = im.width // 2, im.height // 2
for i, n in enumerate(('berg', 'vulkan', 'wueste', 'stadt')):
    c = tight(im.crop((i % 2 * w, i // 2 * h, i % 2 * w + w, i // 2 * h + h))); c.thumbnail((480, 480), Image.LANCZOS); c.save(OUT / f'bauch-{n}.webp', quality=88, method=6); print(n, c.size)
