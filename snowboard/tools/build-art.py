"""Baut aus den großen Bildbögen (Higgsfield) die Spielgrafik.

Aufruf: python3 tools/build-art.py <Ordner mit den Bildbögen>
Ergebnis: assets/*.webp und js/atlas.js. Jede weitere Map (vulkan, wueste, stadt) hat eigene Bögen mit ihrem Namen davor. Braucht Pillow und NumPy.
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
    if name not in ('puffs', 'clouds'):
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


sheets = {n: load(n) for n in ('parts', 'duck', 'gliderA', 'boards', 'yetirun', 'props', 'things', 'puffs', 'clouds',
                               'ice', 'yetikid', 'fx', 'emblems',
                               'oma', 'astro', 'fx2', 'emblems2', 'spreng', 'fx3', 'emblems3')}
sheets['flames'] = np.array(Image.open(SRC / 'fx.png').convert('RGBA')).astype(np.float32)  # Glut bleibt weich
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


# Körperteile: Drehpunkt ist das obere Gelenk, `end` das untere. Teile mit 2 am Ende liegen hinten und sind dunkler.
B = 27


def round_top(name, sheet, cx, cy, r):
    """Alles oberhalb des Gelenks bis auf einen Halbkreis wegnehmen, damit das Teil sauber unter das nächste rutscht."""
    a = sheets[sheet].copy()
    yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]
    a[..., 3] *= (yy >= cy) | ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r)
    sheets[name] = a


round_top('fore', 'parts', 428, 1095, 84)
round_top('boot', 'parts', 2245, 1185, 105)
for n in ('parts', 'fore', 'boot'):
    d = sheets[n].copy()
    d[..., :3] *= np.array([0.8, 0.78, 0.86], np.float32)
    sheets[n + '2'] = d
add('head', 'parts', (195, 80, 715, 690), 21.8, (462, 655))
add('torso', 'parts', (1145, 130, 1578, 680), B, (1365, 640), neck=(1372, 205), rear=(1205, 335), front=(1530, 310))
for k in ('', '2'):
    add('upper' + k, 'parts' + k, (2152, 226, 2334, 610), B, (2243, 312), end=(2243, 535))
    add('fore' + k, 'fore' + k, (334, 1011, 546, 1453), B, (428, 1095), end=(445, 1390))
    add('thigh' + k, 'parts' + k, (1248, 926, 1473, 1350), B, (1360, 1035), end=(1360, 1250))
    add('shin' + k, 'parts' + k, (2130, 919, 2360, 1170), B, (2248, 1018), end=(2248, 1200))
    add('boot' + k, 'boot' + k, (2130, 1080, 2441, 1455), B, (2262, 1440), ankle=(2245, 1195))

# Weitere Figuren: gleicher Bogenaufbau, nur kleiner gemalt
Q = 2048 / 2720
q = lambda *v: tuple(round(i * Q) for i in v)
for look, sheet, neck, sole in (('ice-', 'ice', (372, 470), 1084), ('kid-', 'yetikid', (358, 492), 1052),
                                ('oma-', 'oma', (380, 470), 1084), ('astro-', 'astro', (376, 484), 1084), ('spreng-', 'spreng', (366, 474), 1072)):
    round_top(sheet + 'fore', sheet, *q(428, 1095, 84))
    round_top(sheet + 'boot', sheet, *q(2245, 1185, 105))
    for n in ('', 'fore', 'boot'):
        d = sheets[sheet + n].copy()
        d[..., :3] *= np.array([0.8, 0.78, 0.86], np.float32)
        sheets[sheet + n + '2'] = d
    if look != 'ice-': add(look + 'head', sheet, {'ice': (119, 53, 544, 517), 'yetikid': (153, 89, 528, 518),
                               'oma': (129, 82, 532, 511), 'astro': (135, 65, 547, 518), 'spreng': (136, 74, 514, 528)}[sheet], 21.8 * Q, neck)
    add(look + 'torso', sheet, (849, 100, 1197, 513), B * Q, q(1365, 640), neck=q(1372, 205), rear=q(1205, 335), front=q(1530, 310))
    for k in ('', '2'):
        add(look + 'upper' + k, sheet + k, (1617, 170, 1759, 459), B * Q, q(2243, 312), end=q(2243, 535))
        add(look + 'fore' + k, sheet + 'fore' + k, (248, 761, 413, 1094), B * Q, q(428, 1095), end=q(445, 1390))
        add(look + 'thigh' + k, sheet + k, (939, 693, 1112, 1016), B * Q, q(1360, 1035), end=q(1360, 1250))
        add(look + 'shin' + k, sheet + k, (1604, 690, 1777, 881), B * Q, q(2248, 1018), end=q(2248, 1200))
        add(look + 'boot' + k, sheet + 'boot' + k, (1595, 813, 1838, 1094), B * Q, (1703, sole), ankle=(1690, 900 - 1084 + sole))
add('rocket', 'fx', (216, 98, 692, 689), 27, (400, 400), nozzle=(410, 672))
add('flame0', 'flames', (1194, 105, 1523, 684), 24, (1358, 150))
add('flame1', 'flames', (2136, 93, 2374, 709), 24, (2262, 135))
add('icebridge', 'fx', (153, 1071, 1692, 1378), 6, (160, 1096), end=(1684, 1096))
add('crystals', 'fx', (1986, 880, 2535, 1425), 13, (2260, 1405))
for n, x in (('rakete', 129), ('eis', 985), ('bruell', 1841)):
    add('power-' + n, 'emblems', (x, 390, x + 750, 1140), 750 / 64, (x + 375, 765))
# Gleitschirm: Anker ist der Punkt, an dem die Leinen zusammenlaufen, l0 bis l5 sind ihre Enden am Stoff
add('canopy', 'fx2', (171, 334, 1507, 1126), 8.4, (880, 1420), l0=(300, 1105), l1=(489, 858), l2=(655, 712), l3=(1084, 516), l4=(1243, 632), l5=(1402, 780))
add('moon', 'fx2', (1780, 150, 2440, 800), 6.24, (2110, 471))
for n, x in (('schirm', 158), ('mond', 1446)):
    add('power-' + n, 'emblems2', (x, 225, x + 1116, 1321), 1106 / 64, (x + 558, 773))
for i, n in enumerate(('klassik', 'pulver', 'magnet', 'feder', 'blitz')):
    y = [82, 373, 665, 956, 1248][i]
    add('board-' + n, 'boards', (392, y, 2329, y + 208), 24.2, (1360, y + 196), px=5)
for i, (box, x, y, back) in enumerate((((60, 208, 668, 436), 350, 424, (320, 266)), ((728, 172, 1332, 436), 1010, 424, (990, 272)),
                                       ((1408, 156, 1976, 456), 1670, 444, (1650, 282)))):
    add(f'duck{i}', 'duck', box, 9.2, (x, y), back=back)
add('duckCall', 'duck', (156, 576, 512, 1064), 10.0, (366, 1050))
add('duckWave', 'duck', (812, 580, 1228, 1060), 10.0, (1012, 1050))
# Glider: Anker ist die Mitte der Haltestange
for i, (box, x, y) in enumerate((((48, 428, 672, 708), 405, 687), ((752, 312, 1280, 712), 1072, 690), ((1400, 504, 1996, 804), 1751, 684))):
    add(f'glider{i}', 'gliderA', box, 3.9, (x, y), px=2.6, jet=(x - 118, y - 46))
add('launcher', 'fx3', (228, 184, 1140, 680), 19, (470, 420), muzzle=(1120, 350))
add('shell', 'fx3', (1720, 224, 2348, 568), 19, (2034, 396), tail=(1735, 396))
add('boom', 'fx3', (336, 816, 1032, 1452), 6, (700, 1140), px=2)
add('smoke', 'fx3', (1756, 896, 2288, 1412), 6, (2016, 1130), px=2)
add('power-werfer', 'emblems3', (129, 389, 879, 1139), 750 / 64, (504, 764))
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


def pack(sprites, file, AW):
    """Regalweise packen; die Bilder werden durch ihre Lage im Bogen ersetzt."""
    order = sorted(sprites, key=lambda n: -sprites[n]['img'].height)
    x, y, row = 2, 2, 0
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
    atlas.save(OUT / f'assets/{file}.webp', quality=88, alpha_quality=92, method=6)


pack(sprites, 'sprites', 2048)
base = sprites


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


# Abend- und Nachtbilder werden durch die Tönung aus render.js geteilt, weil das ganze Bild am Ende damit multipliziert wird.
TINT = {'': (255, 255, 255), '-dusk': (255, 224, 196), '-night': (147, 169, 228)}


def landscape(src, out, top, tint=(255, 255, 255), width=2400):
    a = np.array(Image.open(SRC / f'{src}.png').convert('RGBA'))[top:].astype(np.float32)
    a[..., :3] = np.clip(a[..., :3] * 255 / np.array(tint, np.float32), 0, 255)
    a = tile_x(a, 420)
    shrink(a, width, round(a.shape[0] * width / a.shape[1])).save(OUT / f'assets/{out}.webp', quality=82, method=6)


def ground(src, out, tint=(1, 1, 1), size=768):
    s = tile_x(np.array(Image.open(SRC / f'{src}.png').convert('RGB')), 400)
    s = tile_x(s.transpose(1, 0, 2), 400).transpose(1, 0, 2) * np.array(tint)
    Image.fromarray(np.clip(s, 0, 255).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(OUT / f'assets/{out}.webp', quality=84, method=6)


for name, top in (('far', 296), ('forest', 322)):
    for time, tint in TINT.items():
        landscape(name + time, name + time, top, tint)
a = load('trim')[156:441, 130:2930]
shrink(a, 1200, 122).save(OUT / 'assets/snowcap.webp', quality=88, method=6)
ground('snow', 'snow')

# ---- Weitere Maps: gleiche Namen wie am Schneeberg, damit das Spiel sie einfach austauschen kann ----
# je Gegenstand: Ausschnitt, Höhe oder Breite in Spieleinheiten, dazu wahlweise Mitte und Punkte
PROPS = {
    'vulkan': dict(
        pine0=((72, 128, 560, 776), 112), pine1=((568, 176, 1072, 776), 104), pine2=((1104, 288, 1496, 768), 78),
        cabin=((1584, 216, 2048, 776), 92, dict(window=(1726, 601))), geyser=((2112, 536, 2648, 776), 38),
        snowman=((120, 920, 504, 1384), 60), warning=((1184, 952, 1528, 1384), 64), fence=((592, 1048, 1104, 1384), 52),
        rock0=((1624, 1088, 1960, 1392), 43), rock1=((2040, 1072, 2640, 1392), 33)),
    'wueste': dict(
        pine0=((96, 96, 744, 896), 126, dict(cx=381)), pine1=((800, 272, 1256, 896), 82, dict(cx=1036)), pine2=((1392, 112, 1688, 904), 114),
        cabin=((1792, 392, 2624, 920), 76, dict(window=(2058, 571))),
        snowman=((136, 1000, 432, 1432), 60, dict(cx=310)), warning=((1072, 1024, 1368, 1416), 62), fence=((520, 1112, 992, 1424), 50),
        rock0=((1432, 1112, 1840, 1432), 40), rock1=((1912, 1056, 2600, 1440), 35)),
    'stadt': dict(
        pine0=((184, 112, 624, 885), 118), pine1=((880, 80, 1180, 885), 128), pine2=((1464, 120, 1752, 885), 106, dict(cx=1592)),
        cabin=((1950, 312, 2572, 885), 86, dict(window=(2426, 626))),
        snowman=((136, 984, 544, 1440), 60), warning=((1232, 992, 1488, 1432), 64), fence=((664, 1080, 1112, 1432), 48),
        rock0=((1584, 1136, 1912, 1432), 40), rock1=((1984, 1104, 2640, 1432), 31)),
}
# Schneiden der Landschaft oben, damit sie in der gleichen Höhe steht wie am Schneeberg
TOPS = {'vulkan': (300, 292), 'wueste': (300, 322), 'stadt': (300, 292)}
PUFFS = {'vulkan': [(152, 184, 1256, 704), (1456, 88, 2568, 704), (152, 816, 1256, 1424), (1456, 808, 2568, 1424)],
         'wueste': [(152, 152, 1248, 664), (1464, 168, 2560, 656), (152, 880, 1264, 1384), (1464, 832, 2560, 1384)],
         'stadt': [(152, 192, 1264, 696), (1456, 144, 2568, 696), (152, 880, 1264, 1432), (1456, 856, 2568, 1432)]}
maps = {}
for m, props in PROPS.items():
    sprites = maps[m] = {}
    sheets[m] = load(f'{m}-props')
    if m == 'stadt':  # das Geländer ist schräg gemalt: Spalte für Spalte geraderücken
        x0, y0, x1, y1 = props['fence'][0]
        s = sheets[m]
        for x in range(x0 - 8, x1 + 8):
            s[y0 - 160:y1 + 8, x] = np.roll(s[y0 - 160:y1 + 8, x], round((x - x0) * 0.27), 0)
        s[y1 + 8:, x0 - 8:x1 + 8, 3] = 0
        props['fence'] = ((x0, y0 + 90, x1, y1 + 2), 42)
    for n, (box, tall, *more) in props.items():
        o = dict(more[0]) if more else {}
        add(n, m, box, (box[3] - box[1]) / tall, (o.pop('cx', (box[0] + box[2]) / 2), box[3] - 10), **o)
    p = np.array(Image.open(SRC / f'{m}-puffs.png').convert('RGBA')).astype(np.float32)
    for i, (x0, y0, x1, y1) in enumerate(PUFFS[m]):  # die harten Schnittkanten links und unten ausblenden
        ramp = np.clip(np.arange(x1 - x0) / 150, 0, 1)[None, :] * np.clip((y1 - y0 - 6 - np.arange(y1 - y0)) / 60, 0, 1)[:, None]
        p[y0:y1, x0:x1, 3] *= ramp
    sheets[m + 'puffs'] = p
    for i, b in enumerate(PUFFS[m]):
        add(f'puff{i}', m + 'puffs', b, 3.6, (b[0] + (b[2] - b[0]) * 0.45, b[3] - 40), px=1.6)
    pack(sprites, f'{m}-props', 1400)
    for name, top in zip(('far', 'forest'), TOPS[m]):
        landscape(f'{m}-{name}', f'{m}-{name}', top)
ground('vulkan-snow', 'vulkan-snow')
ground('wueste-snow', 'wueste-snow')
ground('snow', 'stadt-snow', (0.76, 0.78, 0.98))
ground('stadt-wall', 'stadt-wall')

# Vorschaubilder für die Auswahl: Himmel, Ferne, Mittelgrund und Boden übereinander
SKY = {'': ('#3f97df', '#f1f1e4'), 'vulkan': ('#4b3350', '#f2945a'), 'wueste': ('#3f9bd6', '#ffeec4'), 'stadt': ('#140f3f', '#7a49a8')}
for m, colors in SKY.items():
    W, H = 480, 210
    a, b = (np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) for c in colors)
    t = np.linspace(0, 1.2, H).clip(0, 1)[:, None, None]
    im = Image.fromarray(np.broadcast_to(a * (1 - t) + b * t, (H, W, 3)).astype(np.uint8)).convert('RGBA')
    pre = m + '-' if m else ''
    for name, h, y in (('far', 150, 30), ('forest', 120, 95)):
        l = Image.open(OUT / f'assets/{pre}{name}.webp').convert('RGBA')
        l = l.resize((round(l.width * h / l.height), h), Image.LANCZOS)
        im.alpha_composite(l.crop((60, 0, 60 + W, h)), (0, y))
    slope = Image.new('L', (W * 2, H * 2))
    from PIL import ImageDraw
    ImageDraw.Draw(slope).polygon([(0, 270), (W * 2, 372), (W * 2, H * 2), (0, H * 2)], fill=255)
    im.paste(Image.open(OUT / f'assets/{pre}snow.webp').convert('RGBA').crop((0, 0, W, H)), (0, 0), slope.resize((W, H), Image.LANCZOS))
    im.convert('RGB').save(OUT / f"assets/map-{m or 'berg'}.webp", quality=80, method=6)

table = lambda t, pad: ',\n'.join(f'{pad}"{n}": {json.dumps(t[n])}' for n in sorted(t))
more = ',\n'.join(f'  "{m}": {{\n{table(t, "    ")},\n  }}' for m, t in maps.items())
(OUT / 'js/atlas.js').write_text(f'// Erzeugt von tools/build-art.py, nicht von Hand ändern.\nexport const ATLAS = {{\n{table(base, "  ")},\n}};\n\n// Gegenstände der weiteren Maps; gleiche Namen ersetzen die vom Schneeberg.\nexport const MAP_ATLAS = {{\n{more},\n}};\n')
