"""Baut die geheimen Figuren und die Heißluftballons: assets/figuren.webp, assets/ballon-<map>.webp und js/figuren-atlas.js.

python3 tools/build-figuren.py <Ordner>   Bögen (Higgsfield, nicht im Repo): f_schnee, f_lava, f_mumie, f_robo, f_clown, f_drache, f_kuh, f_ikarus (Teile wie in build-art.py),
kf_rear und kf_cool, für Drache und Kuh kg_rear und kg_cool, für Ikarus kh_rear und kh_cool, für den Nussknacker kn_rear und kn_cool (Köpfe von hinten und grinsend, Raster 3 x 2 wie in build-wear.py), ballon, kraft, kraft2 und kraft3 (Symbole und Zubehör der Superkräfte) als .png
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
SRC, OUT, B = Path(sys.argv[1]), Path(__file__).resolve().parent.parent, 27
WHO = ['schnee', 'lava', 'mumie', 'robo', 'clown', 'drache', 'kuh', 'ikarus', 'nuss']
sprites = {}

def load(n): a = np.array(Image.open(SRC / f'{n}.png').convert('RGBA')).astype(np.float32); a[..., 3] = np.clip(a[..., 3] * 2.2 - 60, 0, 255); return a
def tight(a, x0, y0, x1, y1):
    ys, xs = np.nonzero(a[y0:y1, x0:x1, 3] > 40); return x0 + xs.min(), y0 + ys.min(), x0 + xs.max() + 1, y0 + ys.max() + 1
def shrink(a, w, h):
    p = a.copy(); p[..., :3] *= p[..., 3:] / 255; p = np.stack([np.array(Image.fromarray(p[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)], -1)
    al = np.clip(p[..., 3:], 0, 255); rgb = np.where(al > 0.5, p[..., :3] * 255 / np.maximum(al, 0.5), 0); return Image.fromarray(np.clip(np.concatenate([rgb, al], -1), 0, 255).astype(np.uint8), 'RGBA')
def add(name, a, box, unit, anchor, px=3, **points):
    x0, y0, x1, y1 = [round(v) for v in (max(0, box[0] - 6), max(0, box[1] - 6), box[2] + 6, box[3] + 6)]; c, k = a[y0:y1, x0:x1], px / unit
    rel = lambda p: [round(float(p[0] - anchor[0]) / unit, 1), round(float(p[1] - anchor[1]) / unit, 1)]
    sprites[name] = dict(img=shrink(c, max(1, round(c.shape[1] * k)), max(1, round(c.shape[0] * k))), u=px, ax=round(float(anchor[0] - x0) / unit, 2), ay=round(float(anchor[1] - y0) / unit, 2), **{n: rel(p) for n, p in points.items()})
def round_top(a, cx, cy, r): b = a.copy(); yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]; b[..., 3] *= (yy >= cy) | ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r); return b
def dark(a): d = a.copy(); d[..., :3] *= np.array([0.8, 0.78, 0.86], np.float32); return d

rear, cool, same = load('kf_rear'), load('kf_cool'), {}
rear2, cool2, rear3, cool3, rear4, cool4 = (load(n) for n in ('kg_rear', 'kg_cool', 'kh_rear', 'kh_cool', 'kn_rear', 'kn_cool'))
for i, n in enumerate(WHO):
    a, look, neck = load(f'f_{n}'), n + '-', (486, 620); head = tight(a, 0, 0, 900, 760); add(look + 'head', a, head, 21.8, neck, 4)
    if n == 'lava':  # unter einer Mütze bleiben die Flammen aus
        m = Image.new('L', (a.shape[1], a.shape[0]), 255); ImageDraw.Draw(m).polygon([(150, 0), (760, 0), (760, 300), (690, 300), (640, 262), (560, 246), (470, 250), (390, 270), (320, 300), (270, 345), (150, 345)], fill=0)
        b = a.copy(); b[..., 3] *= np.array(m, np.float32) / 255; add(look + 'bare', b, tight(b, 0, 0, 900, 760), 21.8, neck, 4)
    else: same[look + 'bare'] = look + 'head'
    for sheet, kind in ((rear if i < 5 else rear2 if i < 7 else rear3 if i < 8 else rear4, 'rear'), (cool if i < 5 else cool2 if i < 7 else cool3 if i < 8 else cool4, 'cool')):
        j = i if i < 5 else i - 5 if i < 7 else 0; z = sheet.shape[1] / 3; cx, cy = round(j % 3 * z), round(j // 3 * z); add(look + kind, sheet, tight(sheet, cx, cy, round(cx + z), round(cy + z)), z / 40, (cx + z / 2, cy + z * 0.8), 4); same[f'{look}{kind}bare'] = look + kind
    add(look + 'torso', a, tight(a, 1000, 0, 1760, 760), B, (1365, 640), neck=(1372, 205), rear=(1205, 335), front=(1530, 310))
    fore, boot = round_top(a, 428, 1095, 84), round_top(a, 2245, 1185, 105); foot = tight(a, 1950, 1000, 2720, 1530)
    for k, f in (('', lambda v: v), ('2', dark)):
        add(look + 'upper' + k, f(a), tight(a, 1950, 0, 2720, 760), B, (2243, 312), end=(2243, 535))
        add(look + 'fore' + k, f(fore), tight(fore, 150, 780, 800, 1530), B, (428, 1095), end=(445, 1390))
        add(look + 'thigh' + k, f(a), tight(a, 1050, 780, 1700, 1530), B, (1360, 1035), end=(1360, 1250))
        add(look + 'shin' + k, f(a), tight(a, 1950, 860, 2720, 1170), B, (2248, 1018), end=(2248, 1200))
        add(look + 'boot' + k, f(boot), tight(boot, 1950, 1080, 2720, 1530), B, (2262, foot[3] - 14), ankle=(2245, 1195 + foot[3] - 14 - 1440))
# Superkräfte: Symbole und Zubehör, Maße in halben Bildpunkten des Bogens
K = load('kraft'); two = lambda *v: tuple(t * 2 for t in v)
for n, cx in (('kugel', 143), ('glut', 412), ('griff', 680), ('duese', 948), ('feder', 1217)): add('power-' + n, K, tight(K, *two(cx - 130, 90, cx + 130, 360)), 234 * 2 / 64, two(cx, 228))
add('schneeball', K, tight(K, *two(20, 410, 270, 660)), 104 * 2 / 50, two(143, 537), 2.4); sprites['schneeball']['rad'] = 50
add('jetpack', K, tight(K, *two(280, 420, 540, 660)), 420 / 36, two(408, 530), 4, j0=two(348, 614), j1=two(431, 638)); sprites['jetpack']['jets'] = [sprites['jetpack'].pop('j0'), sprites['jetpack'].pop('j1')]
add('feder', K, tight(K, *two(590, 410, 770, 670)), 14.6, two(680, 438), 4)
K = load('kraft2')
for n, cx in (('bahn', 515), ('glocke', 1360)): add('power-' + n, K, tight(K, cx - 400, 365, cx + 400, 1165), 743 / 64, (cx, 765))
add('glocke', K, tight(K, 1800, 100, 2640, 1420), 706 / 58, (2238, 200), 3)
K = load('kraft3'); add('power-flug', K, tight(K, 180, 120, 1180, 1400), 928 / 64, (676, 760)); add('fluegel', K, tight(K, 1320, 120, 2660, 1420), 13.5, (2390, 1045), 3)  # Nullpunkt: Schultergelenk
K = load('kraft4'); add('power-werk', K, tight(K, 120, 220, 1180, 1240), 851 / 64, (600, 729)); add('schluessel', K, tight(K, 1300, 100, 2600, 1430), 32, (1938, 1360), 4)  # Nullpunkt: Ende des Schafts
W, x, y, row, atlas = 1500, 2, 2, 0, {}
order = sorted(sprites, key=lambda n: -sprites[n]['img'].height); sheet = Image.new('RGBA', (W, 4000))
for n in order:
    d = sprites[n]; im = d.pop('img')
    if x + im.width + 2 > W: x, y, row = 2, y + row + 4, 0
    sheet.paste(im, (x, y)); atlas[n] = dict(**d, x=x, y=y, w=im.width, h=im.height, img='figuren'); x += im.width + 4; row = max(row, im.height)
sheet.crop((0, 0, W, y + row + 2)).save(OUT / 'assets/figuren.webp', quality=88, method=6); print(len(atlas), (W, y + row + 2), (OUT / 'assets/figuren.webp').stat().st_size // 1024, 'KB')
for n, o in same.items(): atlas[n] = atlas[o]
# Ballons: je Map ein Bild, Nullpunkt ist die Kuppe
al, bal = load('ballon'), {}
solid = np.nonzero((al[..., 3] > 40).any(0))[0]; cuts = [solid[0], *[v for a, b in zip(solid, solid[1:]) if b - a > 12 for v in (a, b)], solid[-1]]
for m, (x0, x1) in zip(('berg', 'vulkan', 'wueste', 'stadt', 'rummel'), zip(cuts[::2], cuts[1::2])):
    box = tight(al, x0, 0, x1 + 1, al.shape[0]); u = (box[2] - box[0]) / 118; add('b', al, box, u, ((box[0] + box[2]) / 2, box[1] + 3 * u), 2.4); d = sprites.pop('b'); im = d.pop('img')
    im.save(OUT / f'assets/ballon-{m}.webp', quality=87, method=6); bal[m] = {'ballon': dict(**d, x=0, y=0, w=im.width, h=im.height, img='ballon')}; print(m, im.size)
for m, b in (('gipfel', (100, 290, 330, 550)), ('ski', (500, 290, 740, 550)), ('globus', (110, 290, 310, 545))):
    al = load('tore3' if m == 'globus' else 'tore2'); box = tight(al, *[v * 3 for v in b]); u = (box[2] - box[0]) / 118; add('b', al, box, u, ((box[0] + box[2]) / 2, box[1] + 3 * u), 2.4); d = sprites.pop('b'); im = d.pop('img'); im.save(OUT / f'assets/ballon-{m}.webp', quality=87, method=6); bal[m] = {'ballon': dict(**d, x=0, y=0, w=im.width, h=im.height, img='ballon')}
rows = ',\n'.join(f'  {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(atlas.items()))
(OUT / 'js/figuren-atlas.js').write_text('// Von tools/build-figuren.py erzeugt, nicht von Hand ändern.\nexport const FIGUREN_ATLAS = {\n' + rows + ',\n};\nexport const BALLON_ATLAS = ' + json.dumps(bal, indent=1) + ';\n')
