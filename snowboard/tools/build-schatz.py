"""Baut Edelsteine und die Tore der geheimen Orte: assets/schatz.webp und js/schatz-atlas.js.

python3 tools/build-schatz.py <Ordner>   Bögen (Higgsfield, nicht im Repo): tore.png und gems.png
Kästen in Drittelpunkten des Bogens (Breite 832); bei den Toren dazu Mitte und Boden der Öffnung, sie ist der Nullpunkt.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
TORE = {'berg': ((6, 60, 274, 228), 100, 209), 'vulkan': ((282, 46, 550, 230), 370, 212), 'wueste': ((560, 52, 828, 224), 648, 211), 'stadt': ((10, 336, 264, 500), 101, 489), 'rummel': ((280, 328, 550, 504), 370, 488)}
GEMS = [(20, 760 - 555, 162, 902 - 555), (194, 760 - 555, 314, 904 - 555), (356, 756 - 555, 476, 910 - 555), (512, 758 - 555, 644, 906 - 555), (668, 750 - 555, 814, 910 - 555)]
def tight(im, box):
    im = im.crop([v * 3 for v in box]); a = np.asarray(im)[..., 3] > 24; ys, xs = np.nonzero(a); return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)), box[0] * 3 + xs.min(), box[1] * 3 + ys.min()
NEU = {'gipfel': ((36, 24, 386, 262), 178, 252), 'ski': ((452, 24, 796, 262), 594, 244)}  # aus tore2.png
pieces, tore, gems = {}, Image.open(SRC / 'tore.png').convert('RGBA'), Image.open(SRC / 'gems.png').convert('RGBA')
for m, (box, cx, low) in TORE.items():
    im, x0, y0 = tight(tore, box); u, px = 3 / 1.15, 2; pieces[f'tor-{m}'] = (im.resize((round(im.width / u * px), round(im.height / u * px)), Image.LANCZOS), dict(u=px, ax=round((cx * 3 - x0) / u, 2), ay=round((low * 3 - y0) / u, 2)))
tore = Image.open(SRC / 'tore2.png').convert('RGBA')
for m, (box, cx, low) in NEU.items():
    im, x0, y0 = tight(tore, box); u, px = 3 * 350 / 260 / 1.15, 2; pieces[f'tor-{m}'] = (im.resize((round(im.width / u * px), round(im.height / u * px)), Image.LANCZOS), dict(u=px, ax=round((cx * 3 - x0) / u, 2), ay=round((low * 3 - y0) / u, 2)))
tore = Image.open(SRC / 'tore3.png').convert('RGBA'); im, x0, y0 = tight(tore, (40, 24, 388, 264)); u = 3 * 350 / 260 / 1.15; pieces['tor-globus'] = (im.resize((round(im.width / u * 2), round(im.height / u * 2)), Image.LANCZOS), dict(u=2, ax=round((187 * 3 - x0) / u, 2), ay=round((250 * 3 - y0) / u, 2)))
for i, box in enumerate(GEMS):
    im, _, _ = tight(gems, box); size, px = (30, 30, 34, 33, 40)[i], 4; u = im.height / size; w, h = im.width / u, im.height / u; pieces[f'gem{i}'] = (im.resize((round(w * px), round(h * px)), Image.LANCZOS), dict(u=px, ax=round(w / 2, 2), ay=round(h / 2, 2)))
canvas, x, y, row, atlas = Image.new('RGBA', (1700, 1600)), 2, 2, 0, {}
for n, (im, d) in sorted(pieces.items(), key=lambda p: -p[1][0].height):
    if x + im.width + 2 > 1700: x, y, row = 2, y + row + 4, 0
    canvas.paste(im, (x, y)); atlas[n] = dict(**d, x=x, y=y, w=im.width, h=im.height, img='schatz'); x += im.width + 4; row = max(row, im.height)
canvas.crop((0, 0, 1700, y + row + 2)).save(OUT / 'assets/schatz.webp', quality=87, method=6); print((1700, y + row + 2), (OUT / 'assets/schatz.webp').stat().st_size // 1024, 'KB')
(OUT / 'js/schatz-atlas.js').write_text('// Von tools/build-schatz.py erzeugt, nicht von Hand ändern.\nexport const SCHATZ_ATLAS = {\n' + ',\n'.join(f'  {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(atlas.items())) + ',\n};\n')
