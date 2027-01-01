"""Baut die Pistenraupe jeder Map: assets/raupe-<map>.webp und js/raupe-atlas.js.

python3 tools/build-raupe.py <Ordner>   Bögen (Higgsfield, nicht im Repo): p_berg, p_vulkan, p_wueste, p_stadt, p_rummel als .png
Obere Reihe: fahrend, Rampe unten, kaputt. Untere Reihe: Fahrer kugelnd, Fahrer verdattert, kleiner und großer Haufen.
Alle Raupen werden so gestreckt, dass Dachhöhe und Dachlänge zu RAUPE in js/raupe.js passen.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from flecken import parts
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
PX, F, HEIGHT, ROOF = 3, 4, 140, 88
# Je Map in Drittelpunkten des Bogens: Dachkante oben, Ketten unten, dann linkes und rechtes Dachende der drei Bilder
MAPS = {
    'berg': (112, 265, (28, 216), (325, 510), (592, 775)), 'vulkan': (108, 283, (31, 243), (316, 530), (565, 797)),
    'wueste': (111, 278, (19, 247), (312, 541), (579, 806)), 'stadt': (116, 273, (37, 236), (326, 526), (593, 790)), 'rummel': (128, 278, (32, 227), (325, 521), (595, 786)),
    'gipfel': (127, 277, (32, 227), (325, 521), (595, 786)), 'ski': (127, 279, (33, 226), (325, 520), (594, 786)), 'globus': (127, 279, (33, 228), (327, 522), (594, 788)),
}
atlas = {}
for m, (top, low, *roofs) in MAPS.items():
    sheet = Image.open(SRC / f'p_{m}.png').convert('RGBA'); a = np.asarray(sheet)[..., 3]; h, w = a.shape[0] // F * F, a.shape[1] // F * F
    found = parts(a[:h, :w].reshape(h // F, F, w // F, F).max((1, 3)) > 40)
    split = h // F * 0.555; big = sorted((p for p in found if len(p[1]) > 2200), key=lambda p: p[0][0])
    cars, rest = [p for p in big if p[0][1] < split], [p for p in big if p[0][1] >= split]
    assert len(cars) == 3 and len(rest) == 4, (m, len(cars), len(rest))
    pieces = {}
    for i, (box, cells) in enumerate(cars + rest):
        b = list(box)
        for q, c in found:  # Rauch, Federn, Spritzer
            if len(c) <= 2200 and i != 3 and (q[1] < split) == (i < 3) and q[0] > b[0] - 16 and q[2] < b[2] + 16 and q[1] > b[1] - 40 and q[3] < b[3] + 14: cells = cells + c; b = [min(b[0], q[0]), min(b[1], q[1]), max(b[2], q[2]), max(b[3], q[3])]
        keep = np.zeros((h // F, w // F), bool); ys, xs = zip(*cells); keep[ys, xs] = True
        for _ in range(3): keep |= np.roll(keep, 1, 0) | np.roll(keep, -1, 0) | np.roll(keep, 1, 1) | np.roll(keep, -1, 1)
        x0, y0, x1, y1 = [v * F for v in (max(0, b[0] - 3), max(0, b[1] - 3), min(w // F, b[2] + 3), min(h // F, b[3] + 3))]
        if i == 1: x0 = roofs[1][0] * 3 - 5  # die zu kurze Rampe weglassen, die lange malt das Spiel
        crop = np.asarray(sheet)[y0:y1, x0:x1].copy(); crop[..., 3] = np.where(np.kron(keep, np.ones((F, F), bool))[y0:y1, x0:x1], crop[..., 3], 0)
        if i < 3: ux, uy, ax, ay = (roofs[i][1] - roofs[i][0]) * 3 / (2 * ROOF), (low - top) * 3 / HEIGHT, sum(roofs[i]) * 1.5 - x0, low * 3 - y0
        else:
            u = {3: (box[3] - box[1]) * F / 62, 4: (box[3] - box[1]) * F / 84, 5: (box[2] - box[0]) * F / 84, 6: (box[2] - box[0]) * F / 118}[i]; ux = uy = u; ax = (box[0] + box[2]) / 2 * F - x0; ay = ((box[1] + box[3]) / 2 if i == 3 else box[3] - 3) * F - y0
        im = Image.fromarray(crop).resize((round((x1 - x0) * PX / ux), round((y1 - y0) * PX / uy)), Image.LANCZOS)
        pieces[('raupe0', 'raupe1', 'raupe2', 'raupeRoll', 'raupeSit', 'heap0', 'heap1')[i]] = (im, dict(u=PX, ax=round(ax / ux, 2), ay=round(ay / uy, 2)))
    canvas, x, y, row, atlas[m] = Image.new('RGBA', (1500, 1800)), 2, 2, 0, {}
    for n, (im, d) in sorted(pieces.items(), key=lambda p: -p[1][0].height):
        if x + im.width + 2 > 1500: x, y, row = 2, y + row + 4, 0
        canvas.paste(im, (x, y)); atlas[m][n] = dict(**d, x=x, y=y, w=im.width, h=im.height, img='raupe'); x += im.width + 4; row = max(row, im.height)
    canvas.crop((0, 0, 1500, y + row + 2)).save(OUT / f'assets/raupe-{m}.webp', quality=86, method=6)
    print(m, y + row + 2, (OUT / f'assets/raupe-{m}.webp').stat().st_size // 1024, 'KB', {n: (round(d['w'] / 3), round(d['h'] / 3)) for n, d in atlas[m].items()})
body = ',\n'.join(f'  {json.dumps(m)}: {{\n' + ',\n'.join(f'    {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(a.items())) + ',\n  }' for m, a in atlas.items())
(OUT / 'js/raupe-atlas.js').write_text('// Von tools/build-raupe.py erzeugt, nicht von Hand ändern.\nexport const RAUPE_ATLAS = {\n' + body + ',\n};\n')
