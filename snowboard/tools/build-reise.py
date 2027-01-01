"""Baut Pizzahütten, Portal und Riesenwal: assets/reise.webp, assets/wal.webp, assets/walbauch.webp, assets/pizza.webp (Knopf) und js/reise-atlas.js.

python3 tools/build-reise.py <Ordner>   Bögen (Higgsfield, nicht im Repo): huetten, walport (5440 x 3060) und walbauch als .png
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
SRC, OUT, F = Path(sys.argv[1]), Path(__file__).resolve().parent.parent, 5.44
def load(n): a = np.array(Image.open(SRC / f'{n}.png').convert('RGBA')).astype(np.float32); a[..., 3] = np.clip(a[..., 3] * 1.6 - 50, 0, 255); return a
def tight(a, box):
    x0, y0, x1, y1 = [round(v * F) for v in box]; ys, xs = np.nonzero(a[y0:y1, x0:x1, 3] > 40); return x0 + xs.min() - 4, y0 + ys.min() - 4, x0 + xs.max() + 5, y0 + ys.max() + 5
def shrink(a, w, h):
    p = a.copy(); p[..., :3] *= p[..., 3:] / 255; p = np.stack([np.array(Image.fromarray(p[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)], -1)
    al = np.clip(p[..., 3:], 0, 255); rgb = np.where(al > 0.5, p[..., :3] * 255 / np.maximum(al, 0.5), 0); return Image.fromarray(np.clip(np.concatenate([rgb, al], -1), 0, 255).astype(np.uint8), 'RGBA')
def take(a, box, wide, px, ax=0.5, ay=1.0):
    """wide: Breite in Spieleinheiten, px: Bildpunkte je Einheit, ax/ay: Nullpunkt als Anteil."""
    x0, y0, x1, y1 = tight(a, box); k = wide * px / (x1 - x0); im = shrink(a[y0:y1, x0:x1], round((x1 - x0) * k), round((y1 - y0) * k)); return dict(im=im, u=px, ax=round(im.width * ax / px, 2), ay=round(im.height * ay / px, 2))
def pack(d, W, name):
    x = y = 2; row = 0; sheet = Image.new('RGBA', (W, 4000)); out = {}
    for n in sorted(d, key=lambda n: -d[n]['im'].height):
        s = d[n]; im = s.pop('im')
        if x + im.width + 2 > W: x, y, row = 2, y + row + 4, 0
        sheet.paste(im, (x, y)); out[n] = dict(**s, x=x, y=y, w=im.width, h=im.height, img=name); x += im.width + 4; row = max(row, im.height)
    sheet.crop((0, 0, W, y + row + 2)).save(OUT / f'assets/{name}.webp', quality=87, method=6); print(name, (W, y + row + 2), (OUT / f'assets/{name}.webp').stat().st_size // 1024, 'KB'); return out
H, P = load('huetten'), load('walport'); up = lambda x0, y0, x1, y1: (x0, y0 - 570, x1, y1 - 570)
huts = {'berg': (5, 30, 249, 275), 'vulkan': (252, 40, 492, 275), 'wueste': (516, 40, 745, 275), 'stadt': (760, 25, 990, 275), 'rummel': (110, 295, 345, 540), 'gipfel': (385, 315, 612, 540), 'ski': (640, 295, 895, 540)}
d = {f'pizza-{m}': take(H, b, 190, 2.1, 0.5, 0.985) for m, b in huts.items()}
G = load('kg_pizza'); d['pizza-globus'] = take(G, (0, 0, G.shape[1] / F, G.shape[0] / F), 190, 2.1, 0.5, 0.985)
d['portal'] = take(P, up(742, 628, 975, 862), 200, 2.1, 0.5, 0.5); d['ranzen'] = take(P, up(464, 900, 603, 1055), 62, 2.6); d['pizza'] = take(P, up(628, 925, 790, 1040), 44, 3, 0.5, 0.5)
atlas = pack(d, 1400, 'reise')
atlas |= pack({'wal': take(P, up(30, 655, 440, 1052), 470, 2, 0.5, 0.975), 'walrueck': take(P, up(440, 690, 728, 796), 330, 1.7)}, 960, 'wal')
x0, y0, x1, y1 = tight(P, up(628, 925, 790, 1040)); s = max(x1 - x0, y1 - y0); ic = Image.new('RGBA', (s, s)); im = Image.fromarray(P[y0:y1, x0:x1].astype(np.uint8), 'RGBA'); ic.paste(im, ((s - im.width) // 2, (s - im.height) // 2)); ic.resize((120, 120), Image.LANCZOS).save(OUT / 'assets/pizza.webp', quality=86, method=6)
Image.open(SRC / 'walbauch.png').convert('RGB').resize((1500, 643), Image.LANCZOS).save(OUT / 'assets/walbauch.webp', quality=82, method=6); print('walbauch', (OUT / 'assets/walbauch.webp').stat().st_size // 1024, 'KB')
(OUT / 'js/reise-atlas.js').write_text('// Von tools/build-reise.py erzeugt, nicht von Hand ändern.\nexport const REISE_ATLAS = {\n' + ',\n'.join(f'  {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(atlas.items())) + ',\n};\n')
