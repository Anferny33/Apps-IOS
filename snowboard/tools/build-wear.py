"""Baut assets/wear.webp und js/wear-atlas.js: Kleidung und Köpfe ohne Mütze oder Brille.

python3 tools/build-wear.py <Ordner>   Bögen (Higgsfield, nicht im Repo): k_bare, k_hat, k_gog, k_hinten, k_hintenbar, k_cool, k_coolbar, ice, hats, hats2, hats3, hats4, hats5, schal1, schal2, gogs, gogs2, jack, jack2 als .png
Köpfe: gleiches Raster wie die Vorlage (3 x 2 Zellen), Nullpunkt ist der Hals wie bei den Köpfen in build-art.py.
Mützen: Nullpunkt ist die Mitte des vorderen Rands, `-back` liegt hinter dem Kopf. Brillen: Nullpunkt zwischen den Augen.
Wie sie auf jedem Kopf sitzen, steht in FIT in js/wear.js.
"""
import json, sys
from pathlib import Path
import numpy as np
from blond import blond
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
def heads(n): a = load(n); a[:1664, 1664:3328] = blond(a[:1664, 1664:3328]); return a  # zweite Zelle: die Eisprinzessin
ice = load('ice'); ice[:560, :600] = blond(ice[:560, :600]); add('ice-head', ice, (119, 53, 544, 517), 21.8 * 2048 / 2720, (372, 470))
for sheet, kind in (('k_bare', 'bare'), ('k_hat', 'plain'), ('k_gog', 'eyes')):
    a = heads(sheet)
    for i, look in enumerate(LOOKS):
        if (look, kind) in (('astro-', 'plain'), ('astro-', 'eyes'), ('spreng-', 'eyes')): continue
        cx, cy = i % 3 * 1664, i // 3 * 1664; cell = a[cy:cy + 1664, cx:cx + 1664]
        ys, xs = np.nonzero(cell[..., 3] > 40); box = (cx + xs.min(), cy + ys.min(), cx + xs.max(), cy + ys.max())
        unit, neck = U, (cx + 832, cy + 1331)
        if look == 'astro-': unit, neck = U / 1.2, (cx + 911 - 3.7 * U / 1.2, cy + 1304 - 1.3 * U / 1.2)  # ohne Helm so groß wie die anderen
        add(look + kind, a, box, unit, neck)

# von hinten, für Drehungen: rear mit der eigenen Kopfbedeckung, rearbare ohne; cool und coolbare grinsen in die Kamera
for sheet, kind in (('k_hinten', 'rear'), ('k_hintenbar', 'rearbare'), ('k_cool', 'cool'), ('k_coolbar', 'coolbare')):
    a = heads(sheet)
    for i, look in enumerate(LOOKS):
        cx, cy = i % 3 * 1664, i // 3 * 1664; cell = a[cy:cy + 1664, cx:cx + 1664]
        ys, xs = np.nonzero(cell[..., 3] > 40); box = (cx + xs.min(), cy + ys.min(), cx + xs.max(), cy + ys.max())
        unit, neck = U, (cx + 832, cy + 1331)
        if look == 'astro-' and kind in ('rearbare', 'coolbare'): unit, neck = U / 1.2, (cx + 911 - 3.7 * U / 1.2, cy + 1304 - 1.3 * U / 1.2)
        add(look + kind, a, box, unit, neck)

# ---- Mützen ----
S1, S2, S3, S4 = (load(n) for n in ('hats', 'hats2', 'hats3', 'hats4'))
for H, name, box, rim, line, back in (
    (S1, 'hat-flocke', (744, 248, 2060, 1600), (1430, 1230), [(890, 1620), (960, 1560), (985, 1490), (1060, 1410), (1200, 1300), (1400, 1185), (1600, 1105), (1760, 1070), (1880, 1080), (1950, 1125), (1965, 1190), (2060, 1230)], False),
    (S1, 'hat-fuchs', (2864, 280, 4240, 1560), (3600, 1220), [(3040, 1570), (3085, 1500), (3110, 1430), (3220, 1345), (3420, 1240), (3620, 1155), (3820, 1098), (3990, 1080), (4080, 1100), (4125, 1160), (4110, 1230), (4240, 1300)], False),
    (S1, 'hat-cowboy', (520, 1944, 2310, 2965), (1330, 2690), [(860, 2965), (900, 2800), (1000, 2725), (1200, 2700), (1420, 2705), (1580, 2735), (1700, 2775), (1900, 2965)], True),
    (S1, 'hat-krone', (2872, 1888, 4270, 2960), (3690, 2740), [(3120, 2960), (3165, 2895), (3400, 2790), (3700, 2705), (4000, 2640), (4190, 2612), (4240, 2625), (4275, 2700)], True),
    (S2, 'hat-nikolaus', (368, 352, 2060, 1590), (1430, 1230), [(870, 1640), (960, 1580), (1000, 1480), (1080, 1400), (1200, 1310), (1400, 1200), (1600, 1110), (1760, 1075), (1880, 1080), (1950, 1140), (1940, 1200), (2060, 1240)], False),
    (S2, 'hat-panda', (2824, 328, 4240, 1552), (3600, 1220), [(3030, 1560), (3090, 1490), (3130, 1420), (3240, 1340), (3420, 1240), (3620, 1160), (3820, 1105), (3990, 1095), (4100, 1100), (4150, 1160), (4120, 1240), (4240, 1300)], False),
    (S2, 'hat-wikinger', (600, 1792, 2050, 2970), (1480, 2740), [(890, 2970), (930, 2912), (1000, 2862), (1200, 2782), (1400, 2722), (1640, 2664), (1662, 2770), (1645, 2885), (1810, 2950), (1870, 2805), (1805, 2650), (1950, 2622), (2015, 2622), (2050, 2660)], True),
    (S2, 'hat-zauber', (2784, 1784, 4540, 3040), (3620, 2690), [(2780, 2985), (2880, 2940), (3000, 2893), (3200, 2832), (3500, 2722), (3700, 2605), (3900, 2505), (4200, 2440), (4450, 2412), (4545, 2400)], True),
    (S3, 'hat-kristall', (600, 232, 2075, 1580), (1440, 1230), [(860, 1620), (900, 1500), (960, 1430), (1100, 1322), (1300, 1202), (1500, 1112), (1700, 1062), (1850, 1050), (1950, 1062), (2080, 1130)], True),
    (S3, 'hat-drache', (2912, 272, 4240, 1560), (3600, 1220), [(3030, 1560), (3080, 1490), (3130, 1420), (3240, 1330), (3420, 1222), (3620, 1150), (3820, 1095), (3990, 1085), (4110, 1100), (4150, 1160), (4120, 1240), (4240, 1300)], False)):
    add(name, cut(H, line + [(line[-1][0], 3300 if box[1] > 1700 else 1650), (line[0][0], 3300 if box[1] > 1700 else 1650)]), box, U, rim)
    if back: add(name + '-back', H, box, U, rim)

# Belohnungen aus dem Sammelalbum; Kästen und Schnitte in Drittelpunkten des Bogens
for name, box, rim, gone in (
    ('hat-pirat', (106, 108, 750, 504), (500, 375), [(330, 520), (340, 470), (360, 440), (410, 405), (480, 380), (560, 363), (620, 360), (652, 368), (657, 385), (690, 410), (700, 520)]),
    ('hat-flieger', (980, 74, 1408, 610), (1235, 348), [(1146, 620), (1146, 475), (1130, 455), (1128, 388), (1165, 378), (1215, 353), (1280, 337), (1330, 330), (1346, 345), (1350, 435), (1342, 620)]),
    ('hat-champion', (196, 610, 674, 1024), (520, 836), [(434, 1040), (430, 945), (413, 915), (411, 880), (420, 856), (450, 841), (500, 833), (550, 838), (585, 847), (615, 822), (650, 804), (654, 900), (642, 1040)]),
    ('hat-juwelen', (974, 630, 1426, 990), (1230, 908), [(1035, 1000), (1050, 968), (1062, 962), (1100, 943), (1200, 912), (1300, 888), (1395, 870), (1412, 872), (1430, 900), (1430, 1000)])):
    box, rim, gone = [v * 3 for v in box], [v * 3 for v in rim], [(x * 3, y * 3) for x, y in gone]
    add(name, cut(S4, gone), box, U, rim); add(name + '-back', S4, box, U, rim)

add('hat-wal', cut(load('hats5'), [(x * 3, y * 3) for x, y in [(320, 560), (333, 508), (358, 476), (400, 449), (450, 416), (500, 393), (550, 380), (600, 372), (638, 371), (652, 380), (650, 398), (664, 404), (700, 400), (700, 560)]]), (345, 165, 2046, 1608), U, (1430, 1230))

add('hat-pharao', cut(S3, [(1195, 2470), (1240, 2400), (1310, 2302), (1420, 2247), (1560, 2220), (1700, 2214), (1745, 2237), (1715, 2330), (1690, 2360), (1705, 2500), (1755, 2690), (1600, 2650), (1400, 2650), (1255, 2690), (1215, 2560)]), (728, 1768, 2070, 3165), U, (1480, 2300))
add('hat-pharao-back', S3, (728, 1768, 2070, 3165), U, (1480, 2300))

# ---- Brillen: hinteres Band und hinterer Bügel verschwinden im Kopf ----
G1, G2 = load('gogs'), load('gogs2')
for G, name, box, eyes, gone in (
    (G1, 'goggles-neon', (296, 376, 2270, 1445), (1480, 950), [(280, 300), (2020, 300), (2020, 485), (1850, 440), (1500, 480), (1100, 580), (860, 700), (780, 800), (600, 850), (440, 830), (330, 700), (280, 700)]),
    (G1, 'goggles-herz', (2648, 448, 4720, 1425), (3990, 900), [(3600, 400), (4300, 400), (4440, 555), (4250, 625), (4120, 760), (3950, 780), (3860, 690), (3600, 690)]),
    (G1, 'goggles-cool', (280, 1992, 2340, 2965), (1600, 2480), [(1200, 1950), (2100, 1950), (2320, 2105), (2130, 2130), (1900, 2230), (1700, 2310), (1200, 2290)]),
    (G1, 'goggles-stern', (2664, 1992, 4720, 2965), (4000, 2440), [(3705, 1950), (4300, 1950), (4310, 2080), (4260, 2240), (4100, 2300), (3850, 2320), (3740, 2260)]),
    (G2, 'goggles-feuer', (296, 304, 2320, 1488), (1480, 950), [(390, 560), (540, 560), (540, 840), (430, 800), (350, 740)]),
    (G2, 'goggles-bunt', (2664, 464, 4720, 1400), (3990, 900), [(3600, 400), (4250, 400), (4330, 515), (4200, 640), (4140, 760), (3990, 760), (3880, 655), (3700, 605), (3600, 660)]),
    (G2, 'goggles-pixel', (280, 1992, 2344, 2976), (1600, 2480), [(1200, 1950), (2100, 1950), (2330, 2100), (2130, 2130), (1900, 2200), (1760, 2250), (1700, 2320), (1550, 2280), (1200, 2290)]),
    (G2, 'goggles-taucher', (2728, 1880, 4688, 3040), (3950, 2400), [(2960, 1995), (3390, 1995), (3230, 2110), (3150, 2280), (3130, 2350), (2990, 2340), (2880, 2290), (2840, 2130)]),
    (S3, 'goggles-visier', (2720, 2000, 4390, 2975), (3750, 2480), [(2800, 1985), (4060, 1985), (4070, 2180), (3990, 2250), (3800, 2320), (3300, 2370), (3100, 2400), (3030, 2470), (2870, 2405), (2800, 2330)])):
    add(name, cut(G, gone), box, U * 2, eyes)

# ---- Jacken: gleiche Maße wie Rumpf und Ärmel in build-art.py ----
B, ROWS = 27, (
    ('jacket-strick', (808, 92, 1437, 859), (2171, 160, 2440, 724), (3271, 160, 3586, 842)),
    ('jacket-leder', (808, 934, 1430, 1709), (2171, 1010, 2440, 1575), (3271, 1002, 3593, 1693)),
    ('jacket-dino', (778, 1768, 1445, 2552), (2141, 1853, 2440, 2417), (3249, 1844, 3593, 2535)),
    ('jacket-gold', (808, 2628, 1445, 3436), (2171, 2720, 2440, 3285), (3271, 2712, 3593, 3402)))
MORE = ('jacket-hawaii', 'jacket-skelett', 'jacket-held', 'jacket-ritter')  # zweiter Bogen, gleiche Plätze
for J, i, name in [(j, i, n) for j, names in ((load('jack'), [r[0] for r in ROWS]), (load('jack2'), MORE)) for i, n in enumerate(names)]:
    _, torso, upper, fore = ROWS[i]; unit = (38.6, 38.8, 38.8, 39.4)[i]
    if name in MORE: torso, upper = [(808, 92, 1437, 859), (808, 926, 1435, 1709), (808, 1768, 1430, 2552), (800, 2628, 1445, 3436)][i], (upper[0] - 38 * (i == 3), upper[1] - 34 * (i == 3), upper[2], upper[3])
    at = lambda box, dx, dy: (box[2] - dx * unit / B, box[3] - dy * unit / B)  # Abstand zur rechten unteren Ecke
    add(name + '-torso', J, torso, unit, at(torso, 213, 40), neck=at(torso, 206, 475), rear=at(torso, 373, 345), front=at(torso, 48, 370))
    cx, cy = at(fore, 118, 358); r = 84 * unit / B
    yy, xx = np.mgrid[:J.shape[0], :J.shape[1]]; F = J.copy(); F[..., 3] *= (yy >= cy) | ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r)
    for k in ('', '2'):
        add(name + '-upper' + k, J, upper, unit, at(upper, 91, 298), dark=bool(k), end=at(upper, 91, 75))
        add(name + '-fore' + k, F, fore, unit, (cx, cy), dark=bool(k), end=at(fore, 101, 63))

# ---- Schals: links der Wickel, rechts das lose Ende mit Fransen; je Bogen sieben Zeilen ----
WRAP, LONG = 33, 34.5  # Bildpunkte je Einheit
for sheet, names in (('schal1', 'kind eis yeti oma astro spreng minze'), ('schal2', 'hummel lila bogen zucker bonbon feuer ozean')):
    a = load(sheet)
    for i, n in enumerate(names.split()):
        y = 340 + i * 447.5
        def part(x0, x1):
            ys, xs = np.nonzero(a[round(y - 215):round(y + 215), x0:x1, 3] > 60); return x0 + xs.min(), round(y - 215) + ys.min(), x0 + xs.max(), round(y - 215) + ys.max()
        w = part(800, 1700); add(f'scarf-{n}-wrap', a, w, WRAP, ((w[0] + w[2]) / 2, w[3] - 7.6 * WRAP))
        t = part(2040, 4200); end = 4120 if n == 'bogen' else 3500  # beim Regenbogen alle Farben
        add(f'scarf-{n}-tail', a, (t[0], t[1], end, t[3]), LONG, (end, y))

# Zylinder aus der Süßigkeitenfabrik, vom Bogen des Freizeitparks
add('hat-zylinder', load('r_bauch'), (1556, 548, 2212, 1084), 16.5, (1880, 990))

# Mützen aus Eiskathedrale und Hüttenkeller, aus den Bögen der Bauchrutscher
K1, K2 = load('gi_bauch'), load('sk_bauch')
add('hat-steinbock', cut(K1, [(1660, 1010), (1700, 960), (1800, 920), (1950, 885), (2100, 850), (2165, 855), (2165, 1010), (1900, 1100), (1660, 1110)]), (1538, 538, 2180, 1100), 16.5, (1900, 905)); add('hat-steinbock-back', K1, (1538, 538, 2180, 1100), 16.5, (1900, 905))
add('hat-tirol', K2, (1506, 618, 2230, 1070), 16.5, (1890, 1000))
add('hat-nussknacker', load('kg_bauch'), (1570, 410, 2174, 1126), 16.5, (1880, 1000))  # aus der Spielzeugwerkstatt

# ---- Zusammenlegen ----
W, x, y, row, atlas = 1400, 2, 2, 0, {}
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
