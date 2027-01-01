"""Baut die Kulissen von Gletscherwelt (gipfel) und Skigebiet (ski): assets/<map>-far, -forest, -snow, -props, map-, ebene-, deck-, hoch-, huette-, secret-, bauch-<map> und js/schnee-atlas.js.

python3 tools/build-schnee.py <Ordner>   Bögen (Higgsfield, nicht im Repo): gi_* und sk_* (far, forest, props, teile, secret, bauch), e_gipfel, e_ski, huette als .png
Alles andere der beiden Maps liegt bei den übrigen: build-mounts.py (m_), build-gang.py (q_), build-raupe.py (p_), build-wunder.py (w_), build-schatz.py und build-figuren.py (tore2), build-wear.py (bauch).
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from flecken import parts
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
size = lambda n: (OUT / f'assets/{n}.webp').stat().st_size // 1024

def soften(a, r):
    """Gleitendes Mittel über die Breite."""
    c = np.cumsum(np.pad(a, ((r + 1, r),) + ((0, 0),) * (a.ndim - 1)), 0); return c[2 * r + 1:] - c[:-2 * r - 1]

def landscape(src, name, top, bottom, fade, loose, rest, wide=1, height=440):
    """Himmel freistellen: Von oben her wird seine Farbe Spalte für Spalte verfolgt; nach höchstens rest Zeilen Unterbrechung (Seile, Rauch) geht er weiter. Zwischen den Höhen fade geht er in Dunst über."""
    im = Image.open(SRC / f'{src}.png').convert('RGB'); k = height / (im.height * (bottom - top)); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    im = im.crop((0, 0, round(im.width * wide), im.height))  # am rechten Rand wird gespiegelt: Er soll in einem Tal liegen
    a = np.array(im).astype(np.float32)[round(im.height * top):round(im.height * bottom)]; h, w, _ = a.shape; alpha, gap = np.ones((h, w), np.float32), np.zeros(w)
    n = soften(np.ones(w), 40); tone = soften(np.median(a[:3], 0), 40) / n[:, None]
    for y in range(h):
        near = np.abs(a[y] - tone).max(1); live = gap < rest; ok = (near < 12) & live; n = soften(ok.astype(np.float32), 40)
        fresh = soften(a[y] * ok[:, None], 40) / np.maximum(n, 1)[:, None]; tone = np.where((n > 6)[:, None], tone * 0.5 + fresh * 0.5, tone)
        blue = a[y][:, 2] - a[y][:, 0] > 0.72 * (tone[:, 2] - tone[:, 0]); near = np.where(blue, near * 20 / loose, near)  # Rauch und Lampenschein sind noch Himmel
        sky = np.clip((np.where(gap > 9, 13, 20) - near) / 7, 0, 1) * live; gap = np.where(sky > 0.5, 0, gap + live)
        t = np.clip((y / h - fade[0]) / (fade[1] - fade[0]), 0, 1); haze = t * t * (3 - 2 * t); alpha[y] = 1 - sky * (1 - haze)
    mask = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    out = Image.fromarray(a.astype(np.uint8)).convert('RGBA'); out.putalpha(mask)
    both = Image.new('RGBA', (w * 2, h)); both.paste(out, (0, 0)); both.paste(out.transpose(Image.FLIP_LEFT_RIGHT), (w, 0))
    both.save(OUT / f'assets/{name}.webp', quality=82, method=6); return name, both.size, size(name)

F = 8
def tight(im, b):
    """Nur die Teile, deren Mitte im Kasten liegt; Nachbarn und Lichtkegel fallen weg."""
    x0, y0 = max(0, b[0] * 6 - 120), max(0, b[1] * 6 - 120); a = np.array(im.crop((x0, y0, min(im.width, b[2] * 6 + 120), min(im.height, b[3] * 6 + 120)))); h, w = a.shape[0] // F * F, a.shape[1] // F * F; a = a[:h, :w]
    keep = np.zeros((h // F, w // F), bool)
    for q, cells in parts(a[..., 3].reshape(h // F, F, w // F, F).max((1, 3)) > 110):
        cx, cy = (q[0] + q[2]) / 2 * F + x0, (q[1] + q[3]) / 2 * F + y0
        if b[0] * 6 < cx < b[2] * 6 and b[1] * 6 < cy < b[3] * 6: ys, xs = zip(*cells); keep[ys, xs] = True
    for _ in range(2): keep |= np.roll(keep, 1, 0) | np.roll(keep, -1, 0) | np.roll(keep, 1, 1) | np.roll(keep, -1, 1)
    a[..., 3] = np.where(np.kron(keep, np.ones((F, F), bool)), a[..., 3], 0); ys, xs = np.nonzero(a[..., 3] > 40)
    return Image.fromarray(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]), x0 + xs.min(), y0 + ys.min()

# Gegenstände: Kasten in Sechstelpunkten des Bogens (832 breit), Höhe in Spieleinheiten, Mitte des Fußes, so tief steckt er im Schnee, Punkte
MAPS = {
    'gipfel': dict(pre='gi', far=(0.1, 0.97, (0.5, 0.84), 24, 40, 0.735), forest=(0.26, 0.97, (0.45, 0.8), 22, 9), tone=(0.90, 0.97, 1.0), sky=('#2f7fd0', '#e8f4fb'), props={
        'pine0': ((20, 30, 198, 270), 128, 96, 6, {}), 'pine1': ((176, 60, 315, 270), 122, 245, 6, {}), 'pine2': ((680, 30, 805, 270), 130, 742, 6, {}), 'balloons': ((325, 90, 450, 270), 72, 388, 6, {}),
        'cabin': ((455, 80, 680, 270), 84, 568, 6, dict(window=(600, 205))), 'snowman': ((15, 325, 185, 520), 56, 100, 6, {}), 'warning': ((190, 305, 300, 520), 64, 244, 5, {}), 'fence': ((300, 410, 485, 520), 30, 392, 6, {}),
        'rock0': ((488, 355, 645, 520), 50, 565, 5, {}), 'rock1': ((646, 400, 815, 520), 40, 730, 5, {})}),
    'ski': dict(pre='sk', far=(0.18, 0.98, (0.45, 0.85), 20, 9), forest=(0.2, 0.96, (0.5, 0.82), 60, 60), tone=(0.97, 0.985, 1.0), sky=('#4fa8e6', '#fff4e2'), props={
        'pine0': ((20, 30, 182, 275), 130, 98, 6, {}), 'pine1': ((168, 40, 318, 270), 138, 243, 3, {}), 'pine2': ((675, 35, 800, 275), 130, 738, 6, {}), 'balloons': ((308, 80, 470, 270), 78, 388, 3, {}),
        'cabin': ((478, 65, 660, 275), 92, 570, 6, dict(window=(548, 165))), 'snowman': ((15, 325, 185, 520), 64, 104, 5, {}), 'warning': ((190, 300, 300, 520), 66, 244, 5, {}), 'fence': ((312, 360, 482, 520), 52, 400, 3, {}),
        'rock0': ((492, 390, 645, 520), 46, 568, 3, {}), 'rock1': ((650, 390, 815, 520), 46, 732, 3, {})}),
    'globus': dict(pre='kg', far=(0.15, 0.97, (0.5, 0.84), 24, 40), forest=(0.3, 0.98, (0.55, 0.85), 60, 70), tone=(0.95, 0.98, 1.0), sky=('#6db4e8', '#eaf6ff'), props={
        'pine0': ((20, 30, 182, 275), 132, 99, 6, {}), 'pine1': ((195, 40, 320, 275), 142, 231, 4, dict(window=(276, 108))), 'pine2': ((670, 35, 808, 275), 130, 740, 6, {}), 'balloons': ((345, 35, 450, 275), 104, 398, 4, {}),
        'cabin': ((470, 65, 664, 275), 96, 568, 6, dict(window=(541, 183))), 'snowman': ((15, 315, 185, 520), 66, 100, 5, {}), 'warning': ((188, 300, 302, 520), 66, 244, 5, {}), 'fence': ((305, 385, 495, 520), 44, 399, 3, {}),
        'rock0': ((498, 345, 640, 520), 56, 568, 4, {}), 'rock1': ((646, 378, 815, 520), 46, 730, 4, {})}),
}
PARTS = (((34, 110, 314, 180), (0, 0, 1080, 270)), ((352, 110, 634, 188), (0, 290, 760, 280)), ((660, 30, 810, 242), (1100, 0, 760, 640)))

def build(m):
    d, pre, done = MAPS[m], MAPS[m]['pre'], []
    for k in ('far', 'forest'): done.append(landscape(f'{pre}_{k}', f'{m}-{k}', *d[k]))
    s = np.array(Image.open(OUT / 'assets/snow.webp').convert('RGB')).astype(np.float32) * d['tone']; Image.fromarray(np.clip(s, 0, 255).astype(np.uint8)).save(OUT / f'assets/{m}-snow.webp', quality=84, method=6)
    sheet, items = Image.open(SRC / f'{pre}_props.png').convert('RGBA'), []
    for n, (b, tall, cx, sink, more) in d['props'].items():
        im, x0, y0 = tight(sheet, b); u = im.height / tall; rel = lambda v: [round((v[0] * 6 - cx * 6) / u, 1), round((v[1] * 6 - y0) / u - (tall - sink), 1)]
        items.append((n, im.resize((round(im.width * 3 / u), round(tall * 3)), Image.LANCZOS), dict(u=3, ax=round((cx * 6 - x0) / u, 2), ay=round(tall - sink, 2), **{k: rel(v) for k, v in more.items()})))
    canvas, atlas, x, y, row = Image.new('RGBA', (1300, 1600)), {}, 2, 2, 0
    for n, im, q in sorted(items, key=lambda p: -p[1].height):
        if x + im.width + 2 > 1300: x, y, row = 2, y + row + 4, 0
        canvas.paste(im, (x, y)); atlas[n] = dict(**q, x=x, y=y, w=im.width, h=im.height); x += im.width + 4; row = max(row, im.height)
    canvas.crop((0, 0, 1300, y + row + 2)).save(OUT / f'assets/{m}-props.webp', quality=86, method=6); done.append(('props', y + row, size(f'{m}-props')))
    # Zweite Ebene, Hochweg und Raketenhalle; Maße wie in tools/build-decks.py
    t = Image.open(SRC / f'{pre}_teile.png').convert('RGBA'); im = Image.new('RGBA', (1880, 640))
    for b, (x, y, w, h) in PARTS:
        p = tight(t, b)[0]
        if x: k = min(w / p.width, h / p.height); p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS); im.paste(p, (x + (w - p.width) // 2, h - p.height))
        else: im.paste(p.resize((w, h), Image.LANCZOS), (x, y))
    im.save(OUT / f'assets/deck-{m}.webp', quality=84, method=6)
    im = Image.new('RGBA', (1330, 1420)); im.paste(tight(t, (34, 365, 314, 437))[0].resize((950, 210), Image.LANCZOS), (0, 0)); p = tight(t, (350, 270, 480, 512))[0]; im.paste(p.resize((370, 1420), Image.LANCZOS), (960, 0)); im.save(OUT / f'assets/hoch-{m}.webp', quality=84, method=6)
    im = Image.new('RGBA', (760, 820)); im.paste(tight(t, (505, 312, 806, 480))[0].resize((760, 520), Image.LANCZOS), (0, 80)); im.paste(Image.open(SRC / 'huette.png').convert('RGBA').crop((1868, 1976, 4764, 3000)).resize((600, 212), Image.LANCZOS), (0, 604)); im.save(OUT / f'assets/huette-{m}.webp', quality=86, method=6)
    for src, name in ((f'e_{m}', f'ebene-{m}'), (f'{pre}_secret', f'secret-{m}')): Image.open(SRC / f'{src}.png').convert('RGB').resize((1500, 643), Image.LANCZOS).save(OUT / f'assets/{name}.webp', quality=78, method=6)
    c = Image.open(SRC / f'{pre}_bauch.png').convert('RGBA').crop((0, 400, 1215, 1180)); c = c.crop(Image.fromarray((np.asarray(c)[..., 3] > 30).astype(np.uint8) * 255).getbbox()); c.thumbnail((480, 480), Image.LANCZOS); c.save(OUT / f'assets/bauch-{m}.webp', quality=88, method=6); done.append(('bauch', c.size))
    # Vorschaubild für die Auswahl
    W, H = 480, 210; a, b = (np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) for c in d['sky']); v = np.linspace(0, 1.2, H).clip(0, 1)[:, None, None]
    im = Image.fromarray(np.broadcast_to(a * (1 - v) + b * v, (H, W, 3)).astype(np.uint8)).convert('RGBA')
    for name, h, y in (('far', 170, 6), ('forest', 120, 92)): l = Image.open(OUT / f'assets/{m}-{name}.webp').convert('RGBA'); l = l.resize((round(l.width * h / l.height), h), Image.LANCZOS); x = 0 if name == 'far' else 60; im.alpha_composite(l.crop((x, 0, x + W, h)), (0, y))
    slope = Image.new('L', (W * 2, H * 2)); ImageDraw.Draw(slope).polygon([(0, 270), (W * 2, 372), (W * 2, H * 2), (0, H * 2)], fill=255)
    im.paste(Image.open(OUT / f'assets/{m}-snow.webp').convert('RGBA').crop((0, 0, W, H)), (0, 0), slope.resize((W, H), Image.LANCZOS)); im.convert('RGB').save(OUT / f'assets/map-{m}.webp', quality=80, method=6)
    return m, atlas, done

if __name__ == '__main__':
    with ProcessPoolExecutor(1) as p: res = list(p.map(build, MAPS))
    for m, _, done in res: print(m, done)
    body = ',\n'.join(f'  {json.dumps(m)}: {{\n' + ',\n'.join(f'    {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(a.items())) + ',\n  }' for m, a, _ in res)
    (OUT / 'js/schnee-atlas.js').write_text('// Von tools/build-schnee.py erzeugt, nicht von Hand ändern.\nexport const SCHNEE_ATLAS = {\n' + body + ',\n};\n')
