"""Baut, was es nur in der Schneekugel gibt: assets/globus.webp, assets/katze.webp und js/globus-atlas.js.

python3 tools/build-globus.py <Ordner>   Bögen (Higgsfield, nicht im Repo): kg_neu (Schachtelteufel, Trommel, Glocke, Zug, Zuckerring) und kg_katze als .png
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
# Kasten im Bogen, Breite in Spieleinheiten, Bildpunkte je Einheit, Nullpunkt als Anteil
NEU = {'box0': ((200, 416, 1290, 1290), 116, 2.4, (0.42, 0.97)), 'box1': ((1480, 160, 2592, 1440), 124, 2.4, (0.45, 0.975)), 'trommel': ((2896, 360, 3952, 1304), 132, 2.4, (0.5, 0.97)), 'glocke2': ((4264, 304, 5256, 1296), 50, 3.4, (0.5, 0.55)),
       'lok': ((112, 1904, 1248, 2760), 168, 2.2, (0.5, 0.985)), 'wagen0': ((1472, 1944, 2608, 2760), 168, 2.2, (0.5, 0.985)), 'wagen1': ((2832, 1944, 3968, 2760), 168, 2.2, (0.5, 0.985)), 'zuckerring': ((4272, 1808, 5248, 2784), 190, 2, (0.5, 0.5))}
def shrink(im, w, h):
    a = np.array(im).astype(np.float32); a[..., 3] = np.clip(a[..., 3] * 1.3 - 20, 0, 255); a[..., :3] *= a[..., 3:] / 255; a = np.stack([np.array(Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)], -1)
    al = np.clip(a[..., 3:], 0, 255); rgb = np.where(al > 0.5, a[..., :3] * 255 / np.maximum(al, 0.5), 0); return Image.fromarray(np.clip(np.concatenate([rgb, al], -1), 0, 255).astype(np.uint8), 'RGBA')
def sheet(src, boxes, W, name):
    big, x, y, row, can, out = Image.open(SRC / f'{src}.png').convert('RGBA'), 2, 2, 0, Image.new('RGBA', (W, 3000)), {}
    for n, (b, wide, px, (ax, ay)) in sorted(boxes.items(), key=lambda p: -(p[1][0][3] - p[1][0][1]) * p[1][1] * p[1][2] / (p[1][0][2] - p[1][0][0])):
        im = big.crop(b); im = im.crop(Image.fromarray((np.asarray(im)[..., 3] > 30).astype(np.uint8) * 255).getbbox()); w = round(wide * px); im = shrink(im, w, round(im.height * w / im.width))
        if x + w + 2 > W: x, y, row = 2, y + row + 4, 0
        can.paste(im, (x, y)); out[n] = dict(u=px, ax=round(w * ax / px, 2), ay=round(im.height * ay / px, 2), x=x, y=y, w=w, h=im.height, img=name); x += w + 4; row = max(row, im.height)
    can.crop((0, 0, W, y + row + 2)).save(OUT / f'assets/{name}.webp', quality=86, method=6); print(name, (W, y + row + 2), (OUT / f'assets/{name}.webp').stat().st_size // 1024, 'KB'); return out
atlas = sheet('kg_neu', NEU, 1200, 'globus') | sheet('kg_katze', {'katze': ((80, 150, 1290, 1362), 420, 1.7, (0.5, 1)), 'pfote': ((1740, 330, 2340, 1362), 190, 1.7, (0.5, 1))}, 1060, 'katze')
(OUT / 'js/globus-atlas.js').write_text('// Von tools/build-globus.py erzeugt, nicht von Hand ändern.\nexport const GLOBUS_ATLAS = {\n' + ',\n'.join(f'  {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(atlas.items())) + ',\n};\n')
