"""Baut die Reittiere der weiteren Maps: assets/mounts-<map>.webp und js/mounts-atlas.js.

python3 tools/build-mounts.py <Ordner>   Bögen (Higgsfield, nicht im Repo): m_vulkan, m_wueste, m_stadt, m_rummel als .png
Die Namen ersetzen die vom Schneeberg: yeti0..3 (Läufer), yetiWave, duck0..2, duckCall, duckWave, sled (Fahrzeug), glider0..2.
Je Teil: Ausschnitt, Nullpunkt im Bogen (Fußpunkt, beim Flieger die Haltestange), Bogenpunkte je Einheit, Punkte.
"""
import json, sys
from pathlib import Path
from PIL import Image
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
def runner(boxes, xs, unit, **more): return {n: (b, (x, b[3] - 8), unit, 3, more if n == 'yeti0' else {}) for n, b, x in zip(('yeti0', 'yeti1', 'yeti2', 'yeti3', 'yetiWave'), boxes, xs)}
def small(boxes, unit, back): return {n: (b, ((b[0] + b[2]) / 2, b[3] - 8), unit, 3, dict(back=back)) for n, b in zip(('duck0', 'duck1', 'duck2', 'duckCall'), boxes)}
def flyer(boxes, bars, unit): return {f'glider{i}': (b, p, unit, 2.6, {}) for i, (b, p) in enumerate(zip(boxes, bars))}
MAPS = {
    'vulkan': runner([(96, 240, 944, 1032), (1072, 240, 1936, 1032), (2096, 240, 2912, 1032), (3080, 240, 3912, 1032), (4080, 232, 4904, 1040)], (560, 1550, 2560, 3540, 4460), 7.9, frames=4, waddle=0.09)
        | small([(104, 1584, 944, 1944), (1096, 1528, 1928, 1944), (2072, 1448, 2952, 1920), (3096, 1352, 3784, 2016)], 12.7, [-4, -17])
        | {'sled': ((3920, 1400, 4896, 2000), (4400, 1990), 9.6, 3, dict(seat=[-20, -41], lamp=[32, -41]))}
        | flyer([(208, 2296, 1720, 3048), (1824, 2168, 3032, 3160), (3328, 2328, 4760, 3184)], [(955, 2985), (2565, 3085), (4190, 2880)], 9.4),
    'wueste': runner([(48, 312, 976, 968), (1064, 304, 1960, 976), (2048, 296, 2944, 992), (3048, 296, 3928, 992), (4088, 256, 4888, 1000)], (490, 1465, 2415, 3400, 4350), 7.2, frames=4, waddle=0.05, seat=[0, -67])
        | small([(88, 1408, 928, 1992), (1088, 1400, 1904, 2000), (2080, 1336, 2904, 1992), (3128, 1248, 3760, 2072)], 13.2, [-6, -21])
        | {'sled': ((3880, 1504, 4944, 1920), (4410, 1954), 8.6, 3, dict(seat=[-16, -39], lamp=[42, -18], hover=1))}
        | flyer([(160, 2352, 1712, 3048), (1928, 2224, 3080, 3184), (3488, 2448, 4712, 3152)], [(850, 2998), (2515, 3130), (4100, 2900)], 9.4),
    'stadt': runner([(120, 120, 912, 1056), (1168, 128, 1872, 1048), (2096, 128, 2904, 1040), (3160, 120, 3792, 1040), (4152, 112, 4864, 1056)], (550, 1560, 2560, 3535, 4420), 8.6, frames=4, waddle=0.05)
        | small([(192, 1368, 816, 2032), (1184, 1352, 1816, 2032), (2192, 1272, 2776, 1976), (3176, 1272, 3816, 2088)], 12, [-10, -20])
        | {'sled': ((4072, 1416, 4904, 2048), (4480, 1960), 7.9, 3, dict(seat=[-24, -47], lamp=[30, -53], hover=1))}
        | flyer([(136, 2384, 1584, 3144), (1768, 2320, 3224, 3096), (3400, 2368, 4864, 3152)], [(875, 3050), (2510, 3000), (4125, 3050)], 10),
    'rummel': runner([(144, 176, 888, 1064), (1168, 192, 1872, 1064), (2128, 184, 2880, 1040), (3168, 176, 3784, 1040), (4176, 152, 4832, 1056)], (540, 1560, 2600, 3595, 4460), 8.1, frames=4, waddle=0.08)
        | small([(104, 1400, 904, 2040), (1104, 1392, 1904, 2040), (2088, 1328, 2896, 2032), (3128, 1240, 3832, 2104)], 13.5, [-6, -23])
        | {'sled': ((4080, 1256, 4896, 2088), (4488, 2076), 8.2, 3, dict(seat=[-20, -39], lamp=[40, -32]))}
        | flyer([(192, 2296, 1456, 3216), (1856, 2240, 2984, 3256), (3504, 2288, 4728, 3208)], [(849, 3160), (2521, 3205), (4158, 3160)], 8.8),
}
def six(boxes): return [tuple(v * 6 for v in b) for b in boxes]
MAPS['gipfel'] = (runner(six([(10, 22, 156, 176), (190, 22, 318, 178), (355, 22, 484, 176), (514, 22, 652, 178), (695, 20, 808, 176)]), [v * 6 for v in (92, 250, 412, 580, 750)], 6.6, frames=4, waddle=0.05, seat=[-10, -62])
    | small(six([(14, 240, 152, 340), (180, 240, 318, 340), (348, 224, 486, 338), (533, 203, 632, 352)]), 13.2, [-6, -17])
    | {'sled': (tuple(v * 6 for v in (678, 202, 822, 350)), (748 * 6, 347 * 6), 7.6, 3, dict(seat=[-14, -37], lamp=[36, -40]))}
    | flyer(six([(22, 385, 242, 538), (325, 372, 496, 545), (600, 412, 796, 536)]), [(145 * 6, 524 * 6), (424 * 6, 531 * 6), (694 * 6, 516 * 6)], 8.8))
MAPS['ski'] = (runner(six([(8, 50, 164, 168), (182, 50, 322, 176), (340, 50, 490, 176), (504, 50, 654, 176), (672, 42, 812, 178)]), [v * 6 for v in (88, 255, 415, 582, 745)], 6.3, frames=4, waddle=0.05, seat=[-14, -60])
    | small(six([(14, 238, 152, 340), (182, 238, 322, 340), (355, 228, 490, 342), (530, 206, 636, 354)]), 13.2, [-6, -18])
    | {'sled': (tuple(v * 6 for v in (672, 208, 822, 352)), (746 * 6, 346 * 6), 7.9, 3, dict(seat=[-6, -45], lamp=[30, -70]))}
    | flyer(six([(38, 385, 246, 540), (335, 372, 502, 545), (598, 412, 794, 538)]), [(142 * 6, 525 * 6), (419 * 6, 533 * 6), (693 * 6, 526 * 6)], 8.8))
MAPS['globus'] = (runner(six([(10, 24, 158, 178), (184, 22, 320, 179), (357, 21, 482, 177), (510, 22, 650, 179), (689, 17, 807, 181)]), [v * 6 for v in (88, 254, 420, 582, 748)], 7.2, frames=4, waddle=0.05, seat=[-10, -50])
    | small(six([(16, 236, 154, 340), (181, 234, 318, 340), (345, 232, 490, 340), (517, 214, 643, 353)]), 13.2, [-6, -18])
    | {'sled': (tuple(v * 6 for v in (673, 212, 820, 352)), (746 * 6, 346 * 6), 7.9, 3, dict(seat=[4, -51], lamp=[30, -60], rim=-57))}
    | flyer(six([(36, 383, 240, 540), (321, 371, 518, 547), (601, 392, 791, 540)]), [(143 * 6, 524 * 6), (424 * 6, 532 * 6), (696 * 6, 517 * 6)], 8.8))
out = {}
for m, parts in MAPS.items():
    sheet, x, y, row, atlas = Image.open(SRC / f'm_{m}.png').convert('RGBA'), 2, 2, 0, {}
    canvas = Image.new('RGBA', (1300, 1800))
    for n, (box, zero, unit, px, more) in sorted(parts.items(), key=lambda p: -(p[1][0][3] - p[1][0][1]) / p[1][2] * p[1][3]):
        b = (max(0, box[0] - 8), max(0, box[1] - 8), box[2] + 8, box[3] + 8); w, h = round((b[2] - b[0]) * px / unit), round((b[3] - b[1]) * px / unit)
        if x + w + 2 > 1300: x, y, row = 2, y + row + 4, 0
        canvas.paste(sheet.crop(b).resize((w, h), Image.LANCZOS), (x, y))
        atlas[n] = dict(u=px, ax=round((zero[0] - b[0]) / unit, 2), ay=round((zero[1] - b[1]) / unit, 2), **more, x=x, y=y, w=w, h=h, img='mounts'); x += w + 4; row = max(row, h)
    atlas['duckWave'] = atlas['duckCall']
    canvas.crop((0, 0, 1300, y + row + 2)).save(OUT / f'assets/mounts-{m}.webp', quality=86, method=6); out[m] = atlas
    print(m, (1300, y + row + 2), (OUT / f'assets/mounts-{m}.webp').stat().st_size // 1024, 'KB')
body = ',\n'.join(f'  {json.dumps(m)}: {{\n' + ',\n'.join(f'    {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(a.items())) + ',\n  }' for m, a in out.items())
(OUT / 'js/mounts-atlas.js').write_text('// Von tools/build-mounts.py erzeugt, nicht von Hand ändern.\nexport const MOUNT_ATLAS = {\n' + body + ',\n};\n')
