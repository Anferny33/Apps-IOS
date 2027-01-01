"""Baut die Kraftorte (kaputte Brücke, Burgtor, schlafender Riese): assets/kraft.webp, assets/riese.webp, js/kraft-atlas.js und die Sticker tools/sticker-kraft-*.png.

python3 tools/build-kraft.py <Ordner>   Bögen (Higgsfield, nicht im Repo): k_bruecke, k_tor, k_riese, k_wach, k_sticker als .png; danach build-album.py
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
def load(n): a = np.array(Image.open(SRC / f'{n}.png').convert('RGBA')).astype(np.float32); a[..., 3] = np.clip(a[..., 3] * 1.3 - 20, 0, 255); return a
def box(a, x0=0, y0=0, x1=None, y1=None):
    s = a[y0:y1, x0:x1, 3] > 60; ys, xs = np.nonzero(s); return x0 + xs.min(), y0 + ys.min(), x0 + xs.max() + 1, y0 + ys.max() + 1
def shrink(a, w, h):
    p = a.copy(); p[..., :3] *= p[..., 3:] / 255; p = np.stack([np.array(Image.fromarray(p[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)], -1)
    al = np.clip(p[..., 3:], 0, 255); rgb = np.where(al > 0.5, p[..., :3] * 255 / np.maximum(al, 0.5), 0); return Image.fromarray(np.clip(np.concatenate([rgb, al], -1), 0, 255).astype(np.uint8), 'RGBA')
def take(a, b, wide, px, ax, ay, ref=None):
    """wide: Breite in Einheiten von ref (sonst b); ax/ay: Nullpunkt als Stelle im Bogen."""
    x0, y0, x1, y1 = b; r = ref or b; k = wide * px / (r[2] - r[0]); im = shrink(a[y0:y1, x0:x1], round((x1 - x0) * k), round((y1 - y0) * k))
    return dict(im=im, u=px, ax=round((ax - x0) * k / px, 2), ay=round((ay - y0) * k / px, 2))
def pack(d, W, name):
    x = y = 2; row = 0; sheet = Image.new('RGBA', (W, 4000)); out = {}
    for n in sorted(d, key=lambda n: -d[n]['im'].height):
        s = d[n]; im = s.pop('im')
        if x + im.width + 2 > W: x, y, row = 2, y + row + 4, 0
        sheet.paste(im, (x, y)); out[n] = dict(**s, x=x, y=y, w=im.width, h=im.height, img=name); x += im.width + 4; row = max(row, im.height)
    sheet.crop((0, 0, W, y + row + 2)).save(OUT / f'assets/{name}.webp', quality=86, method=6); print(name, (W, y + row + 2), (OUT / f'assets/{name}.webp').stat().st_size // 1024, 'KB'); return out
Z = 2.72
B, T, R, A, K = [load(n) for n in ('k_bruecke', 'k_tor', 'k_riese', 'k_wach', 'k_sticker')]
b = box(B, 0, 0, int(520 * Z)); mid, deck = (b[0] + b[2]) // 2, int(139 * Z); cutA, cutB = int(275 * Z), int(424 * Z)
d = {'kb-deck': take(B, (b[0], b[1], b[2], cutA), 340, 2, mid, deck, b), 'kb-stein': take(B, (int(200 * Z), cutA, int(336 * Z), cutB), 340, 2, mid, cutA, b)}
t = box(T, 0, 0, int(560 * Z) if T[:, int(560 * Z), 3].max() < 60 else int(520 * Z)); tor = box(T, t[2] + 20); foot = t[3] - int(6 * Z)
d['kt-burg'] = take(T, t, 540, 1.9, (t[0] + t[2]) // 2, foot); d['kt-tuer'] = take(T, tor, 176, 2.2, (tor[0] + tor[2]) // 2, tor[3])
# Bogenöffnung der Burg ausmessen
m = T[..., 3] > 60; cx = (t[0] + t[2]) // 2; col = np.nonzero(m[:foot, cx])[0].max(); row = m[foot - 300]; l = np.nonzero(row[:cx])[0].max(); r = cx + np.nonzero(row[cx:])[0].min(); k = 540 / (t[2] - t[0]); print('Bogen', (l - cx) * k, (r - cx) * k, (foot - col) * k)
atlas = pack(d, 1060, 'kraft')
g = box(R); LONG = 1560; k = LONG / (g[2] - g[0]); low = g[3] - int(26 / k)
if A.shape != R.shape: A = np.array(shrink(A, R.shape[1], R.shape[0])).astype(np.float32)
union = lambda p, q: (min(p[0], q[0]), min(p[1], q[1]), max(p[2], q[2]), max(p[3], q[3])); print('Schlaf', g, 'wach', box(A))
atlas |= pack({'kr-schlaf': take(R, g, LONG, 1.25, g[0], low), 'kr-wach': take(A, box(A), LONG * (box(A)[2] - box(A)[0]) / (g[2] - g[0]), 1.25, g[0], low)}, 1960, 'riese')
# Umriss von oben, geglättet: darauf fährt man
top = [low - np.nonzero(R[:, min(g[2] - 1, int(g[0] + x / k)), 3] > 60)[0].min() for x in range(0, LONG + 1, 20)]; top = np.array(top) * k
wide = np.array([top[max(0, i - 2):i + 3].max() for i in range(len(top))]); ridge = np.array([np.average(wide[max(0, i - 4):i + 5]) for i in range(len(wide))]); ridge = np.maximum(ridge, top * 0.94)
ridge = np.array([np.average(ridge[max(0, i - 1):i + 2]) for i in range(len(ridge))])
for i, (x0, x1) in {'bruecke': (0, 340), 'tor': (340, 660), 'riese': (700, 1000)}.items():
    q = box(K, int(x0 * Z), 0, int(x1 * Z)); im = shrink(K[q[1]:q[3], q[0]:q[2]], round((q[2] - q[0]) * 0.28), round((q[3] - q[1]) * 0.28)); im.save(OUT / f'tools/sticker-kraft-{i}.png')
(OUT / 'js/kraft-atlas.js').write_text('// Von tools/build-kraft.py erzeugt, nicht von Hand ändern.\nexport const KRAFT_ATLAS = {\n' + ',\n'.join(f'  {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(atlas.items())) + ',\n};\n/** Höhe des liegenden Riesen alle 20 Einheiten, von den Zehen bis zum Kissen. */\nexport const RIDGE = ' + json.dumps([round(float(v)) for v in ridge]) + ';\n')
