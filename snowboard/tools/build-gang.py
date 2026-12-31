"""Baut die Schneeball-Gang jeder Map: assets/gang-<map>.webp, assets/ball-<map>.webp (Knopf) und js/gang-atlas.js.

python3 tools/build-gang.py <Ordner>   Bögen (Higgsfield, nicht im Repo): q_berg, q_vulkan, q_wueste, q_stadt, q_rummel als .png
Obere Reihe: ausholen, lachen, getroffen. Untere Reihe: kugelnd, drei verdatterte Gesichter, Ball.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
PX, F = 3, 4   # Bildpunkte je Spieleinheit; Raster beim Suchen der Teile
def parts(mask):
    """Zusammenhängende Flecken im groben Raster: Kasten und Größe."""
    m, out = mask.copy(), []
    for sy, sx in zip(*np.nonzero(m)):
        if not m[sy, sx]: continue
        todo, cells = [(sy, sx)], []; m[sy, sx] = False
        while todo:
            y, x = todo.pop(); cells.append((y, x))
            for v, u in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= v < m.shape[0] and 0 <= u < m.shape[1] and m[v, u]: m[v, u] = False; todo.append((v, u))
        ys, xs = zip(*cells); out.append(((min(xs), min(ys), max(xs) + 1, max(ys) + 1), cells))
    return out
atlas = {}
for m in ('berg', 'vulkan', 'wueste', 'stadt', 'rummel'):
    sheet = Image.open(SRC / f'q_{m}.png').convert('RGBA'); a = np.asarray(sheet)[..., 3]
    h, w = a.shape[0] // F * F, a.shape[1] // F * F
    found = parts((a[:h, :w].reshape(h // F, F, w // F, F).max((1, 3)) > 40)); big = sorted((p for p in found if len(p[1]) > 2500), key=lambda p: p[0][0])
    mid = max(p[0][3] for p in found if p[0][1] < h // F * 0.4) + 2
    top, low = [p for p in big if p[0][1] < h // F * 0.4], [p for p in big if p[0][1] >= h // F * 0.4]
    assert len(top) == 3 and len(low) == 5, (m, len(top), len(low))
    pieces, wide = {}, np.median([p[0][2] - p[0][0] for p in top]) * F
    unit = wide / {'stadt': 158, 'vulkan': 168}.get(m, 172)
    for i, (box, cells) in enumerate(top + low):
        car = i < 3; b = list(box)
        if i in (2, 4, 5):  # Spritzer rundherum gehören dazu
            for q, c in found:
                if len(c) <= 2500 and q[0] > b[0] - 14 and q[2] < b[2] + 14 and q[1] > b[1] - 14 and q[3] < b[3] + 14: cells = cells + c; b = [min(b[0], q[0]), min(b[1], q[1]), max(b[2], q[2]), max(b[3], q[3])]
        keep = np.zeros((h // F, w // F), bool); ys, xs = zip(*cells); keep[ys, xs] = True
        for _ in range(3): keep |= np.roll(keep, 1, 0) | np.roll(keep, -1, 0) | np.roll(keep, 1, 1) | np.roll(keep, -1, 1)
        x0, y0, x1, y1 = [v * F for v in (max(0, b[0] - 3), max(0, b[1] - 3), b[2] + 3, min(h // F, b[3] + 3))]
        crop = np.asarray(sheet)[y0:y1, x0:x1].copy(); crop[..., 3] = np.where(np.kron(keep, np.ones((F, F), bool))[y0:y1, x0:x1], crop[..., 3], 0)
        u = unit if car else (box[3] - box[1]) * F / 42 if i == 7 and m != 'rummel' else (low[1][0][3] - low[1][0][1]) * F / 58
        size = (round((x1 - x0) * PX / u), round((y1 - y0) * PX / u)); im = Image.fromarray(crop).resize(size, Image.LANCZOS)
        name = ('gang0', 'gang1', 'gang2', 'gangRoll', 'gangSit0', 'gangSit1', 'gangSit2', 'gangBall')[i]
        ax = (box[2] * F - x0) / u - 84 if car else ((box[0] + box[2]) / 2 * F - x0) / u
        ay = ((box[3] if i not in (3, 7) else (box[1] + box[3]) / 2) * F - y0) / u + (7 if car and m == 'stadt' else -3 if i not in (3, 7) else 0)
        pieces[name] = (im, dict(u=PX, ax=round(ax, 2), ay=round(ay, 2)))
        if i == 7: s = max(im.size); icon = Image.new('RGBA', (s, s)); icon.paste(im, ((s - im.width) // 2, (s - im.height) // 2)); icon.resize((120, 120), Image.LANCZOS).save(OUT / f'assets/ball-{m}.webp', quality=86, method=6)
    canvas, x, y, row, atlas[m] = Image.new('RGBA', (1100, 1400)), 2, 2, 0, {}
    for n, (im, d) in sorted(pieces.items(), key=lambda p: -p[1][0].height):
        if x + im.width + 2 > 1100: x, y, row = 2, y + row + 4, 0
        canvas.paste(im, (x, y)); atlas[m][n] = dict(**d, x=x, y=y, w=im.width, h=im.height, img='gang'); x += im.width + 4; row = max(row, im.height)
    canvas.crop((0, 0, 1100, y + row + 2)).save(OUT / f'assets/gang-{m}.webp', quality=86, method=6)
    print(m, y + row + 2, (OUT / f'assets/gang-{m}.webp').stat().st_size // 1024, 'KB', {n: (round(d['w'] / 3), round(d['h'] / 3)) for n, d in atlas[m].items()})
body = ',\n'.join(f'  {json.dumps(m)}: {{\n' + ',\n'.join(f'    {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(a.items())) + ',\n  }' for m, a in atlas.items())
(OUT / 'js/gang-atlas.js').write_text('// Von tools/build-gang.py erzeugt, nicht von Hand ändern.\nexport const GANG_ATLAS = {\n' + body + ',\n};\n')
