"""Baut assets/wear.webp und js/wear-atlas.js: Kleidung und Köpfe ohne Mütze oder Brille.

python3 tools/build-wear.py <Ordner>   Bögen (Higgsfield, nicht im Repo): k_bare, k_hat, k_gog, hats, gogs, jack als .png
Köpfe: gleiches Raster wie die Vorlage (3 x 2 Zellen), Nullpunkt ist der Hals wie bei den Köpfen in build-art.py.
Mützen: Nullpunkt ist die Mitte des vorderen Rands, `-back` liegt hinter dem Kopf. Brillen: Nullpunkt zwischen den Augen.
Wie sie auf jedem Kopf sitzen, steht in FIT in js/wear.js.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

SRC, OUT, PX = Path(sys.argv[1]), Path(__file__).resolve().parent.parent, 4
sprites = {}

def load(n):
    a = np.array(Image.open(SRC / f'{n}.png').convert('RGBA')).astype(np.float32)
    a[..., 3] = np.clip(a[..., 3] * 1.6 - 60, 0, 255); return a

def add(name, a, box, unit, anchor, dark=False, **points):
    x0, y0, x1, y1 = [round(v) for v in (box[0] - 8, max(0, box[1] - 8), box[2] + 8, box[3] + 8)]
    c = a[y0:y1, x0:x1].copy()
    if dark: c[..., :3] *= np.array([0.8, 0.78, 0.86], np.float32)
    c[..., :3] *= c[..., 3:] / 255
    w, h = round(c.shape[1] * PX / unit), round(c.shape[0] * PX / unit)
    p = np.stack([np.array(Image.fromarray(c[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)], -1)
    al = np.clip(p[..., 3:], 0, 255); rgb = np.where(al > 0.5, p[..., :3] * 255 / np.maximum(al, 0.5), 0)
    rel = lambda q: [round((q[0] - anchor[0]) / unit, 1), round((q[1] - anchor[1]) / unit, 1)]
    sprites[name] = dict(img=Image.fromarray(np.clip(np.concatenate([rgb, al], -1), 0, 255).astype(np.uint8), 'RGBA'), u=PX,
                         ax=round((anchor[0] - x0) / unit, 2), ay=round((anchor[1] - y0) / unit, 2), **{k: rel(v) for k, v in points.items()})

def cut(a, poly):
    """Alles im Vieleck wegnehmen, mit weicher Kante."""
    m = Image.new('L', (a.shape[1], a.shape[0]), 255); ImageDraw.Draw(m).polygon(poly, fill=0)
    b = a.copy(); b[..., 3] *= np.array(m, np.float32) / 255; return b

# ---- Köpfe: 41,6 Bildpunkte je Einheit ----
U, LOOKS = 41.6, ['', 'ice-', 'kid-', 'oma-', 'astro-', 'spreng-']
for sheet, kind in (('k_bare', 'bare'), ('k_hat', 'plain'), ('k_gog', 'eyes')):
    a = load(sheet)
    for i, look in enumerate(LOOKS):
        if (look, kind) in (('astro-', 'plain'), ('astro-', 'eyes'), ('spreng-', 'eyes')): continue
        cx, cy = i % 3 * 1664, i // 3 * 1664; cell = a[cy:cy + 1664, cx:cx + 1664]
        ys, xs = np.nonzero(cell[..., 3] > 40); box = (cx + xs.min(), cy + ys.min(), cx + xs.max(), cy + ys.max())
        unit, neck = U, (cx + 832, cy + 1331)
        if look == 'astro-': unit, neck = U / 1.2, (cx + 911 - 3.7 * U / 1.2, cy + 1304 - 1.3 * U / 1.2)  # ohne Helm so groß wie die anderen
        add(look + kind, a, box, unit, neck)

# ---- Mützen ----
H = load('hats')
for name, box, rim, line, back in (
    ('hat-flocke', (744, 248, 2060, 1600), (1430, 1230), [(890, 1620), (960, 1560), (985, 1490), (1060, 1410), (1200, 1300), (1400, 1185), (1600, 1105), (1760, 1070), (1880, 1080), (1950, 1125), (1965, 1190), (2060, 1230)], False),
    ('hat-fuchs', (2864, 280, 4240, 1560), (3600, 1220), [(3040, 1570), (3085, 1500), (3110, 1430), (3220, 1345), (3420, 1240), (3620, 1155), (3820, 1098), (3990, 1080), (4080, 1100), (4125, 1160), (4110, 1230), (4240, 1300)], False),
    ('hat-cowboy', (520, 1944, 2310, 2965), (1330, 2690), [(860, 2965), (900, 2800), (1000, 2725), (1200, 2700), (1420, 2705), (1580, 2735), (1700, 2775), (1900, 2965)], True),
    ('hat-krone', (2872, 1888, 4270, 2960), (3690, 2740), [(3120, 2960), (3165, 2895), (3400, 2790), (3700, 2705), (4000, 2640), (4190, 2612), (4240, 2625), (4275, 2700)], True)):
    add(name, cut(H, line + [(line[-1][0], 3300 if box[1] > 1700 else 1650), (line[0][0], 3300 if box[1] > 1700 else 1650)]), box, U, rim)
    if back: add(name + '-back', H, box, U, rim)

# ---- Brillen: hinteres Band und hinterer Bügel verschwinden im Kopf ----
G = load('gogs')
for name, box, eyes, gone in (
    ('goggles-neon', (296, 376, 2270, 1445), (1480, 950), [(280, 300), (2020, 300), (2020, 485), (1850, 440), (1500, 480), (1100, 580), (860, 700), (780, 800), (600, 850), (440, 830), (330, 700), (280, 700)]),
    ('goggles-herz', (2648, 448, 4720, 1425), (3990, 900), [(3600, 400), (4300, 400), (4440, 555), (4250, 625), (4120, 760), (3950, 780), (3860, 690), (3600, 690)]),
    ('goggles-cool', (280, 1992, 2340, 2965), (1600, 2480), [(1200, 1950), (2100, 1950), (2320, 2105), (2130, 2130), (1900, 2230), (1700, 2310), (1200, 2290)]),
    ('goggles-stern', (2664, 1992, 4720, 2965), (4000, 2440), [(3705, 1950), (4300, 1950), (4310, 2080), (4260, 2240), (4100, 2300), (3850, 2320), (3740, 2260)])):
    add(name, cut(G, gone), box, U * 2, eyes)

# ---- Jacken: gleiche Maße wie Rumpf und Ärmel in build-art.py ----
J = load('jack'); B = 27
for (name, torso, upper, fore), unit in zip((
    ('jacket-strick', (808, 92, 1437, 859), (2171, 160, 2440, 724), (3271, 160, 3586, 842)),
    ('jacket-leder', (808, 934, 1430, 1709), (2171, 1010, 2440, 1575), (3271, 1002, 3593, 1693)),
    ('jacket-dino', (778, 1768, 1445, 2552), (2141, 1853, 2440, 2417), (3249, 1844, 3593, 2535)),
    ('jacket-gold', (808, 2628, 1445, 3436), (2171, 2720, 2440, 3285), (3271, 2712, 3593, 3402))), (38.6, 38.8, 38.8, 39.4)):
    at = lambda box, dx, dy: (box[2] - dx * unit / B, box[3] - dy * unit / B)  # Abstand zur rechten unteren Ecke
    add(name + '-torso', J, torso, unit, at(torso, 213, 40), neck=at(torso, 206, 475), rear=at(torso, 373, 345), front=at(torso, 48, 370))
    cx, cy = at(fore, 118, 358); r = 84 * unit / B
    yy, xx = np.mgrid[:J.shape[0], :J.shape[1]]; F = J.copy(); F[..., 3] *= (yy >= cy) | ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r)
    for k in ('', '2'):
        add(name + '-upper' + k, J, upper, unit, at(upper, 91, 298), dark=bool(k), end=at(upper, 91, 75))
        add(name + '-fore' + k, F, fore, unit, (cx, cy), dark=bool(k), end=at(fore, 101, 63))

# ---- Zusammenlegen ----
W, x, y, row, atlas = 1024, 2, 2, 0, {}
order = sorted(sprites, key=lambda n: -sprites[n]['img'].height)
for n in order:
    im = sprites[n]['img']
    if x + im.width + 2 > W: x, y, row = 2, y + row + 4, 0
    sprites[n].update(x=x, y=y, w=im.width, h=im.height); x += im.width + 4; row = max(row, im.height)
sheet = Image.new('RGBA', (W, y + row + 2))
for n in order: sheet.paste(sprites[n]['img'], (sprites[n]['x'], sprites[n]['y']))
sheet.save(OUT / 'assets/wear.webp', quality=88, method=6)
rows = ',\n'.join(f'  {json.dumps(n)}: {json.dumps({k: v for k, v in sprites[n].items() if k != "img"})}' for n in sorted(sprites))
(OUT / 'js/wear-atlas.js').write_text('// Von tools/build-wear.py erzeugt, nicht von Hand ändern.\nexport const WEAR_ATLAS = {\n' + rows + ',\n};\n')
print(len(sprites), 'Teile', sheet.size, (OUT / 'assets/wear.webp').stat().st_size // 1024, 'KB')
