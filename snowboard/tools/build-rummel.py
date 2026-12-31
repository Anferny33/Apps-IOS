"""Baut die Bilder des Freizeitparks: assets/rummel-*, map-rummel, ebene-, deck-, hoch-, huette-, secret-, bauch-rummel und js/rummel-atlas.js.

python3 tools/build-rummel.py <Ordner>   Bögen (Higgsfield, nicht im Repo): r_far, r_forest, r_snow, r_props, r_puffs, r_teile, r_secret, r_bauch, e_rummel, huette als .png
Reittiere: tools/build-mounts.py (m_rummel), Zylinder: tools/build-wear.py (r_bauch).
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
size = lambda n: (OUT / f'assets/{n}.webp').stat().st_size // 1024

def landscape(src, name, top, bottom, fade, height=440):
    """Himmel freistellen: Seine Farbe wird Zeile für Zeile verfolgt, auch zwischen Streben und unter Lichterketten. Zwischen den Höhen fade geht er in Dunst über."""
    im = Image.open(SRC / f'{src}.png').convert('RGB'); k = height / (im.height * (bottom - top)); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    a = np.array(im).astype(np.float32)[round(im.height * top):round(im.height * bottom)]; h, w, _ = a.shape; tone, alpha = np.median(a[0], 0), np.ones((h, w), np.float32)
    for y in range(h):
        near = np.abs(a[y] - tone).max(1)
        if (near < 9).sum() > w * 0.04: tone = tone * 0.4 + np.median(a[y][near < 9], 0) * 0.6; near = np.abs(a[y] - tone).max(1)
        t = np.clip((y / h - fade[0]) / (fade[1] - fade[0]), 0, 1); haze = t * t * (3 - 2 * t); like = np.clip((17 - near) / 7, 0, 1)  # 1: Himmel
        alpha[y] = 1 - like * (1 - haze)
    mask = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    out = Image.fromarray(a.astype(np.uint8)).convert('RGBA'); out.putalpha(mask)
    wide = Image.new('RGBA', (w * 2, h)); wide.paste(out, (0, 0)); wide.paste(out.transpose(Image.FLIP_LEFT_RIGHT), (w, 0))
    wide.save(OUT / f'assets/{name}.webp', quality=82, method=6); print(name, wide.size, size(name), 'KB')

landscape('r_far', 'rummel-far', 0.36, 0.94, (0.3, 0.72))
landscape('r_forest', 'rummel-forest', 0.33, 0.93, (0.36, 0.7))

def tile(a, n):  # nahtlos: der Anfang wird ins Ende geblendet
    w = np.linspace(0, 1, n)[None, :, None]; b = a[:, :-n].copy(); b[:, :n] = a[:, :n] * w + a[:, -n:] * (1 - w); return b
s = np.array(Image.open(SRC / 'r_snow.png').convert('RGB')).astype(np.float32); s = tile(tile(s, 400).transpose(1, 0, 2), 400).transpose(1, 0, 2)
Image.fromarray(np.clip(s, 0, 255).astype(np.uint8)).resize((768, 768), Image.LANCZOS).save(OUT / 'assets/rummel-snow.webp', quality=84, method=6)

# Gegenstände: Ausschnitt, Höhe in Spieleinheiten, Mitte des Fußes, Punkte
PROPS = {
    'pine0': ((192, 272, 1040, 1576), 126, 590, {}), 'pine1': ((1256, 288, 1816, 1584), 118, 1376, {}), 'pine2': ((4000, 264, 4848, 1576), 116, 4424, {}),
    'balloons': ((1984, 248, 2776, 1576), 122, 2376, {}), 'cabin': ((2904, 408, 3872, 1584), 96, 3400, dict(window=(3324, 1010))),
    'snowman': ((184, 1840, 1056, 3080), 66, 620, {}), 'warning': ((1168, 1848, 1760, 3080), 64, 1464, {}), 'fence': ((1920, 2384, 2872, 3048), 50, 2396, {}),
    'rock0': ((3040, 2024, 3792, 3072), 50, 3420, {}), 'rock1': ((3888, 2376, 4864, 3056), 44, 4376, {}),
}
PUFFS = [(80, 112, 1184, 772), (1312, 148, 2416, 752), (76, 956, 1180, 1552), (1304, 932, 2412, 1560)]
props, puffs, parts = Image.open(SRC / 'r_props.png').convert('RGBA'), Image.open(SRC / 'r_puffs.png').convert('RGBA'), []
for n, (b, tall, cx, more) in PROPS.items():
    u = (b[3] - b[1]) / tall; im = props.crop(b).resize((round((b[2] - b[0]) * 3 / u), round(tall * 3)), Image.LANCZOS); ay = tall - 11 / u
    parts.append((n, im, dict(u=3, ax=round((cx - b[0]) / u, 2), ay=round(ay, 2), **{k: [round((v[0] - cx) / u, 1), round((v[1] - b[1]) / u - ay, 1)] for k, v in more.items()})))
for i, b in enumerate(PUFFS):
    im = puffs.crop(b).resize((round((b[2] - b[0]) * 1.6 / 3.6), round((b[3] - b[1]) * 1.6 / 3.6)), Image.LANCZOS)
    parts.append((f'puff{i}', im, dict(u=1.6, ax=round((b[2] - b[0]) * 0.45 / 3.6, 2), ay=round((b[3] - b[1] - 40) / 3.6, 2))))
canvas, atlas, x, y, row = Image.new('RGBA', (1300, 1600)), {}, 2, 2, 0
for n, im, d in sorted(parts, key=lambda p: -p[1].height):
    if x + im.width + 2 > 1300: x, y, row = 2, y + row + 4, 0
    canvas.paste(im, (x, y)); atlas[n] = dict(**d, x=x, y=y, w=im.width, h=im.height); x += im.width + 4; row = max(row, im.height)
canvas.crop((0, 0, 1300, y + row + 2)).save(OUT / 'assets/rummel-props.webp', quality=86, method=6); print('props', y + row, size('rummel-props'), 'KB')
(OUT / 'js/rummel-atlas.js').write_text('// Von tools/build-rummel.py erzeugt, nicht von Hand ändern.\nexport const RUMMEL_ATLAS = {\n' + ',\n'.join(f'  {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(atlas.items())) + ',\n};\n')

# Zweite Ebene, Hochweg und Raketenhalle; Maße wie in tools/build-decks.py
t = Image.open(SRC / 'r_teile.png').convert('RGBA'); im = Image.new('RGBA', (1880, 640))
for box, (x, y, w, h) in (((206, 662, 1882, 1066), (0, 0, 1080, 270)), ((2118, 656, 3786, 1112), (0, 290, 760, 280)), ((4008, 200, 4792, 1456), (1100, 0, 760, 640))):
    p = t.crop(box)
    if x: k = min(w / p.width, h / p.height); p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS); im.paste(p, (x + (w - p.width) // 2, h - p.height))
    else: im.paste(p.resize((w, h), Image.LANCZOS), (x, y))
im.save(OUT / 'assets/deck-rummel.webp', quality=84, method=6)
im = Image.new('RGBA', (1330, 1420)); im.paste(t.crop((206, 2222, 1882, 2610)).resize((950, 210), Image.LANCZOS), (0, 0)); p = t.crop((2192, 1664, 2800, 3056)); im.paste(p.resize((370, 1420), Image.LANCZOS), (960, 0))
im.save(OUT / 'assets/hoch-rummel.webp', quality=84, method=6)
im = Image.new('RGBA', (760, 820)); hall = t.crop((3064, 1904, 4816, 2864)).resize((760, 520), Image.LANCZOS); im.paste(hall, (0, 80)); im.paste(Image.open(SRC / 'huette.png').convert('RGBA').crop((1868, 1976, 4764, 3000)).resize((600, 212), Image.LANCZOS), (0, 604))
im.save(OUT / 'assets/huette-rummel.webp', quality=86, method=6)
for src, name in (('e_rummel', 'ebene-rummel'), ('r_secret', 'secret-rummel')): Image.open(SRC / f'{src}.png').convert('RGB').resize((1500, 643), Image.LANCZOS).save(OUT / f'assets/{name}.webp', quality=78, method=6)
c = Image.open(SRC / 'r_bauch.png').convert('RGBA').crop((68, 588, 1188, 1116)); c.thumbnail((480, 480), Image.LANCZOS); c.save(OUT / 'assets/bauch-rummel.webp', quality=88, method=6); print('bauch', c.size)

# Vorschaubild für die Auswahl
W, H = 480, 210; a, b = (np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) for c in ('#4fb8ec', '#ffe6f2')); v = np.linspace(0, 1.2, H).clip(0, 1)[:, None, None]
im = Image.fromarray(np.broadcast_to(a * (1 - v) + b * v, (H, W, 3)).astype(np.uint8)).convert('RGBA')
for name, h, y in (('far', 150, 22), ('forest', 120, 92)): l = Image.open(OUT / f'assets/rummel-{name}.webp').convert('RGBA'); l = l.resize((round(l.width * h / l.height), h), Image.LANCZOS); im.alpha_composite(l.crop((60, 0, 60 + W, h)), (0, y))
slope = Image.new('L', (W * 2, H * 2)); ImageDraw.Draw(slope).polygon([(0, 270), (W * 2, 372), (W * 2, H * 2), (0, H * 2)], fill=255)
im.paste(Image.open(OUT / 'assets/rummel-snow.webp').convert('RGBA').crop((0, 0, W, H)), (0, 0), slope.resize((W, H), Image.LANCZOS)); im.convert('RGB').save(OUT / 'assets/map-rummel.webp', quality=80, method=6)
