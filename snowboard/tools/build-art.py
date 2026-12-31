"""Baut aus den großen Bildbögen (Higgsfield) die Spielgrafik.

Aufruf: python3 tools/build-art.py <Ordner mit den Bildbögen>
Ergebnis: assets/*.webp und js/atlas.js. Braucht Pillow und NumPy.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent
PX = 3  # Bildpunkte je Spieleinheit im Atlas


def load(name):
    a = np.array(Image.open(SRC / f'{name}.png').convert('RGBA')).astype(np.float32)
    # Halb durchsichtige Stellen (blasse Stiefel, Säume) deckend machen, weiche Kanten behalten.
    if name in ('rider', 'yetirun', 'things', 'props'):
        a[..., 3] = np.clip(a[..., 3] * 2.2 - 60, 0, 255)
    return a


def shrink(a, w, h):
    """Verkleinern mit vormultipliziertem Alpha, damit keine Farbsäume entstehen."""
    p = a.copy()
    p[..., :3] *= p[..., 3:] / 255
    ch = [np.array(Image.fromarray(p[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)]
    p = np.stack(ch, -1)
    al = np.clip(p[..., 3:], 0, 255)
    rgb = np.where(al > 0.5, p[..., :3] * 255 / np.maximum(al, 0.5), 0)
    return Image.fromarray(np.clip(np.concatenate([rgb, al], -1), 0, 255).astype(np.uint8), 'RGBA')


sheets = {n: load(n) for n in ('rider', 'yetirun', 'props', 'things', 'puffs', 'clouds')}
sprites = {}


def add(name, sheet, box, per_unit, anchor, px=PX, **points):
    """box und Punkte in Bogen-Koordinaten; per_unit = Bogen-Punkte je Spieleinheit."""
    x0, y0, x1, y1 = box[0] - 6, max(0, box[1] - 6), box[2] + 6, box[3] + 6
    k = px / per_unit
    cut = sheets[sheet][y0:y1, x0:x1]
    img = shrink(cut, max(1, round(cut.shape[1] * k)), max(1, round(cut.shape[0] * k)))
    rel = lambda p: [round((p[0] - anchor[0]) / per_unit, 1), round((p[1] - anchor[1]) / per_unit, 1)]
    sprites[name] = dict(img=img, u=px, ax=round((anchor[0] - x0) / per_unit, 2), ay=round((anchor[1] - y0) / per_unit, 2),
                         **{n: rel(p) for n, p in points.items()})


R = 13.4
add('ride', 'rider', (83, 259, 751, 1181), R, (397, 1130), neck=(368, 668))
add('air', 'rider', (824, 96, 1505, 1040), R, (1120, 1030), neck=(1120, 490))
add('grab', 'rider', (1564, 217, 2226, 996), R, (2025, 985), neck=(1960, 560))
add('sit', 'rider', (2440, 235, 2943, 1167), R, (2540, 890), neck=(2560, 625))
for i, (x0, y0, x1, y1) in enumerate([(39, 382, 578, 952), (626, 384, 981, 957), (1035, 373, 1491, 948),
                                      (1542, 385, 2079, 952), (2135, 386, 2469, 957), (2548, 373, 3006, 948)]):
    top = sheets['yetirun'][y0:y0 + 110, x0:x1, 3] > 128
    head = x0 + np.nonzero(top)[1].mean()  # am Kopf ausrichten, sonst zittert der Lauf
    add(f'yeti{i}', 'yetirun', (x0, y0, x1, y1), 5.75, (float(head) - 70, 948))
add('yetiWave', 'things', (1642, 94, 2393, 838), 7.2, (1990, 832))
add('sled', 'things', (266, 197, 1432, 766), 9.9, (840, 758), seat=(890, 470), lamp=(1270, 415))
add('rock0', 'things', (150, 902, 871, 1442), 14.0, (510, 1405))
add('rock1', 'things', (1021, 1013, 1846, 1442), 14.0, (1433, 1405))
add('coin', 'things', (2039, 926, 2536, 1423), 19.0, (2287, 1174))
add('pine0', 'props', (152, 85, 585, 841), 6.6, (369, 826))
add('pine1', 'props', (715, 162, 1174, 839), 6.6, (944, 824))
add('pine2', 'props', (1302, 344, 1683, 836), 6.6, (1492, 822))
add('cabin', 'props', (1789, 235, 2594, 843), 6.6, (2190, 815), window=(2134, 662), chimney=(2325, 245))
add('snowman', 'props', (492, 928, 877, 1441), 8.2, (690, 1428))
add('fence', 'props', (1026, 1127, 1695, 1426), 8.2, (1360, 1405))
add('warning', 'props', (1891, 985, 2181, 1428), 6.8, (2008, 1415))
for i, b in enumerate([(160, 95, 1221, 709), (1520, 85, 2487, 705), (161, 834, 1244, 1474), (1511, 840, 2508, 1464)]):
    add(f'puff{i}', 'puffs', b, 3.6, (b[0] + (b[2] - b[0]) * 0.45, b[3] - 40), px=1.6)

# Wolken: vier Viertel des Bogens, auf den Inhalt zugeschnitten
cl = sheets['clouds']
H, W = cl.shape[:2]
for i in range(4):
    qy, qx = (i // 2) * H // 2, (i % 2) * W // 2
    m = cl[qy:qy + H // 2, qx:qx + W // 2, 3] > 12
    ys, xs = np.nonzero(m)
    b = (int(qx + xs.min()), int(qy + ys.min()), int(qx + xs.max()), int(qy + ys.max()))
    add(f'cloud{i}', 'clouds', b, 1, ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), px=400 / (b[2] - b[0]))

# Regalweise packen
order = sorted(sprites, key=lambda n: -sprites[n]['img'].height)
AW, x, y, row = 2048, 2, 2, 0
for n in order:
    im = sprites[n]['img']
    if x + im.width + 2 > AW:
        x, y, row = 2, y + row + 4, 0
    sprites[n].update(x=x, y=y, w=im.width, h=im.height)
    x += im.width + 4
    row = max(row, im.height)
atlas = Image.new('RGBA', (AW, y + row + 2))
for n in order:
    atlas.paste(sprites[n].pop('img'), (sprites[n]['x'], sprites[n]['y']))
atlas.save(OUT / 'assets/sprites.webp', quality=88, alpha_quality=92, method=6)


def tile_x(a, over):
    """Rechten Rand in den linken überblenden, damit sich das Bild nahtlos wiederholt."""
    p = a.astype(np.float32)
    p[..., :3] *= p[..., 3:] / 255 if p.shape[2] == 4 else 1
    t = np.linspace(0, 1, over)[None, :, None]
    t = t * t * (3 - 2 * t)
    head = p[:, :over] * t + p[:, -over:] * (1 - t)
    p = np.concatenate([head, p[:, over:-over]], 1)
    if p.shape[2] == 4:
        p[..., :3] = p[..., :3] * 255 / np.maximum(p[..., 3:], 1)
    return np.clip(p, 0, 255)


for name, top, width in (('far', 296, 2400), ('forest', 322, 2400)):
    a = tile_x(np.array(Image.open(SRC / f'{name}.png').convert('RGBA'))[top:], 420)
    shrink(a, width, round(a.shape[0] * width / a.shape[1])).save(OUT / f'assets/{name}.webp', quality=86, method=6)
s = tile_x(np.array(Image.open(SRC / 'snow.png').convert('RGB')), 400)
s = tile_x(s.transpose(1, 0, 2), 400).transpose(1, 0, 2)
Image.fromarray(s.astype(np.uint8)).resize((768, 768), Image.LANCZOS).save(OUT / 'assets/snow.webp', quality=84, method=6)

js = ',\n'.join(f'  {n}: {json.dumps(sprites[n])}' for n in sorted(sprites))
(OUT / 'js/atlas.js').write_text(f'// Erzeugt von tools/build-art.py, nicht von Hand ändern.\nexport const ATLAS = {{\n{js},\n}};\n')
