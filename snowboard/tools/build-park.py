"""Baut die Bilder des Snowparks (Freeride): assets/park-far.webp, park-forest.webp, park-props.webp und js/park-atlas.js.

python3 tools/build-park.py <Ordner>   Bögen (Higgsfield, nicht im Repo): park-far, park-forest (Himmel wird freigestellt), park-props als .png
"""
import json, sys
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent

def landscape(name, top, bottom, height=440):
    im = Image.open(SRC / f'{name}.png').convert('RGB'); im = im.resize((round(im.width * height / (im.height * (bottom - top))),) * 1 + (round(height / (bottom - top)),), Image.LANCZOS)
    a = np.array(im).astype(int); h, w, _ = a.shape; sky = np.zeros((h, w), bool); q = deque((0, x) for x in range(w)); sky[0] = True
    while q: # vom oberen Rand aus: ähnliche Nachbarn gehören zum Himmel
        y, x = q.popleft()
        for v, u in ((y + 1, x), (y, x - 1), (y, x + 1), (y - 1, x)):
            if 0 <= v < h and 0 <= u < w and not sky[v, u] and np.abs(a[v, u] - a[y, x]).max() <= 3 and a[v, u, 2] - a[v, u, 0] >= SKY[name]: sky[v, u] = True; q.append((v, u))
    mask = Image.fromarray((~sky * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    out = im.convert('RGBA'); out.putalpha(mask); out = out.crop((0, round(h * top), w, round(h * bottom)))
    wide = Image.new('RGBA', (w * 2, out.height)); wide.paste(out, (0, 0)); wide.paste(out.transpose(Image.FLIP_LEFT_RIGHT), (w, 0))  # gespiegelt anfügen: nahtlos und seltener dasselbe Motiv
    wide.save(OUT / f'assets/{name}.webp', quality=82, method=6); print(name, wide.size, (OUT / f'assets/{name}.webp').stat().st_size // 1024, 'KB', f'Himmel {sky.mean():.0%}')

SKY = {'park-far': 34, 'park-forest': 60}
landscape('park-far', 0.27, 0.82)
landscape('park-forest', 0.33, 0.88)

# Gegenstände: Ausschnitt, Höhe in Spieleinheiten, Abstand der Standfläche vom unteren Rand, 3 Bildpunkte je Einheit
PROPS = {'pylon': ((128, 200, 1232, 1584), 158, 30), 'flags': ((1288, 384, 2288, 1584), 100, 40), 'cannon': ((2432, 640, 3320, 1560), 50, 20), 'cabin': ((3448, 576, 4888, 1584), 92, 40),
         'snowman': ((160, 2096, 1024, 3136), 66, 40), 'flood': ((2664, 1800, 3352, 3144), 160, 40), 'stand': ((3448, 2264, 4872, 3128), 66, 40)}
sheet, atlas, x, y, row = Image.open(SRC / 'park-props.png').convert('RGBA'), {}, 2, 2, 0
canvas = Image.new('RGBA', (1100, 1100))
for n, (box, tall, foot) in sorted(PROPS.items(), key=lambda p: -p[1][1]):
    unit = (box[3] - box[1]) / tall; w, h = round((box[2] - box[0]) * 3 / unit), round(tall * 3); im = sheet.crop(box).resize((w, h), Image.LANCZOS)
    if x + w + 2 > 1100: x, y, row = 2, y + row + 4, 0
    canvas.paste(im, (x, y)); atlas[n] = dict(u=3, ax=round(w / 6, 2), ay=round(tall - foot / unit, 2), x=x, y=y, w=w, h=h); x += w + 4; row = max(row, h)
atlas['cabin']['window'] = [-8, -44]
canvas.crop((0, 0, 1100, y + row + 2)).save(OUT / 'assets/park-props.webp', quality=88, method=6)
(OUT / 'js/park-atlas.js').write_text('// Von tools/build-park.py erzeugt, nicht von Hand ändern.\nexport const PARK_ATLAS = {\n' + ',\n'.join(f'  {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(atlas.items())) + ',\n};\n')
