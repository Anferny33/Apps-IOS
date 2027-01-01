"""Baut Wirbelsturm, Gondel und Ufo: assets/wunder-<map>.webp, assets/ufo.webp und js/wunder-atlas.js.

python3 tools/build-wunder.py <Ordner>   Bögen (Higgsfield, nicht im Repo): w_berg, w_vulkan, w_wueste, w_stadt, w_rummel und ufo als .png
Kästen in Drittelpunkten des Bogens (Breite 832). Die Gondeln werden gespiegelt, damit ihr Seilstück zur abfallenden Piste passt.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
N = ('sturm', 'gondel', 'treib0', 'treib1', 'treib2', 'treib3', 'treib4', 'schaukel')
B = {
    'berg': [(18, 40, 342, 525), (350, 135, 485, 345), (493, 40, 656, 170), (520, 196, 632, 362), (664, 238, 812, 332), (365, 378, 470, 528), (520, 388, 630, 525), (680, 385, 796, 522)],
    'vulkan': [(25, 70, 244, 500), (231, 188, 377, 422), (396, 203, 526, 326), (545, 178, 652, 338), (676, 208, 808, 330), (394, 383, 522, 498), (556, 372, 646, 500), (688, 368, 796, 490)],
    'wueste': [(22, 78, 252, 475), (232, 180, 398, 384), (404, 158, 545, 272), (553, 146, 672, 282), (685, 174, 812, 266), (438, 310, 512, 438), (576, 312, 644, 438), (688, 322, 802, 414)],
    'stadt': [(26, 108, 250, 448), (262, 170, 420, 388), (444, 158, 556, 270), (588, 168, 670, 270), (720, 156, 798, 274), (450, 308, 552, 408), (568, 322, 690, 408), (708, 316, 806, 406)],
    'rummel': [(22, 122, 228, 440), (236, 138, 410, 426), (430, 136, 568, 266), (586, 134, 674, 266), (702, 138, 794, 266), (445, 318, 540, 424), (572, 294, 674, 434), (696, 318, 804, 402)],
    'gipfel': [(18, 120, 224, 436), (230, 138, 414, 426), (426, 150, 560, 268), (574, 134, 686, 270), (704, 142, 796, 268), (438, 320, 552, 424), (572, 308, 680, 440), (696, 312, 804, 402)],
    'ski': [(18, 120, 226, 436), (236, 138, 414, 426), (424, 138, 560, 266), (580, 134, 680, 268), (694, 162, 804, 262), (446, 296, 552, 424), (572, 312, 668, 424), (696, 312, 804, 402)],
    'globus': [(18, 122, 232, 438), (232, 138, 412, 426), (413, 138, 582, 286), (586, 155, 678, 256), (694, 145, 807, 262), (438, 323, 551, 423), (574, 302, 674, 426), (694, 318, 805, 405)],
    'ufo': [(26, 78, 264, 260), (298, 70, 532, 262), (570, 60, 808, 262), (48, 358, 194, 492), (258, 344, 378, 502), (434, 374, 594, 472), (632, 374, 792, 472)],
}
FREE = {'vulkan': (229, 188), 'wueste': (230, 175)}  # ab hier gehört das Bild neben dem Sturm schon zur Gondel
UFO = {'ufo0': ('w', 150), 'ufo1': ('w', 150), 'ufo2': ('w', 150), 'ufoRoll': ('h', 46), 'ufoSit': ('h', 66), 'ringLow': ('w', 62), 'ringHigh': ('w', 62)}
def tight(im):
    a = np.asarray(im)[..., 3] > 24; ys, xs = np.nonzero(a); return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
def pack(name, pieces, wide):
    canvas, x, y, row, atlas = Image.new('RGBA', (wide, 2400)), 2, 2, 0, {}
    for n, (im, d) in sorted(pieces.items(), key=lambda p: -p[1][0].height):
        if x + im.width + 2 > wide: x, y, row = 2, y + row + 4, 0
        canvas.paste(im, (x, y)); atlas[n] = dict(**d, x=x, y=y, w=im.width, h=im.height, img='ufo' if name == 'ufo' else 'wunder'); x += im.width + 4; row = max(row, im.height)
    f = OUT / ('assets/ufo.webp' if name == 'ufo' else f'assets/wunder-{name}.webp'); canvas.crop((0, 0, wide, y + row + 2)).save(f, quality=86, method=6); print(name, (wide, y + row + 2), f.stat().st_size // 1024, 'KB'); return atlas
out = {}
for m, boxes in B.items():
    sheet = Image.open(SRC / (f'w_{m}.png' if m != 'ufo' else 'ufo.png')).convert('RGBA'); pieces = {}
    for n, b in zip(UFO if m == 'ufo' else N, boxes):
        im = sheet.crop([v * 3 for v in b])
        if n == 'sturm' and m in FREE: a = np.array(im); a[(FREE[m][1] - b[1]) * 3:, (FREE[m][0] - b[0]) * 3:] = 0; im = Image.fromarray(a)
        im = tight(im)
        if n == 'gondel': im = im.transpose(Image.FLIP_LEFT_RIGHT)
        px = 1.6 if n == 'sturm' else 3 if m == 'ufo' or n in ('gondel', 'schaukel') else 2.4
        how, size = UFO[n] if m == 'ufo' else {'sturm': ('h', 540), 'gondel': ('h', 122), 'schaukel': ('w', 62)}.get(n, ('m', 74))
        u = {'w': im.width, 'h': im.height, 'm': max(im.size)}[how] / size; w, h = im.width / u, im.height / u; im = im.resize((round(w * px), round(h * px)), Image.LANCZOS)
        ax, ay = w / 2, {'sturm': h - 4, 'gondel': 0 if m in ('wueste', 'stadt', 'gipfel') else 9, 'schaukel': h - 7, 'ufo0': h * 0.62, 'ufo1': h * 0.62, 'ufo2': h - 34, 'ufoSit': h - 2}.get(n, h / 2)
        if n == 'sturm': a = np.asarray(im)[-14:, :, 3].max(0); ax = float(np.nonzero(a > 60)[0].mean()) / px
        pieces[n] = (im, dict(u=px, ax=round(ax, 2), ay=round(ay, 2)))
    out[m] = pack(m, pieces, 960 if m == 'ufo' else 1100)
body = ',\n'.join(f'  {json.dumps(m)}: {{\n' + ',\n'.join(f'    {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(a.items())) + ',\n  }' for m, a in out.items())
(OUT / 'js/wunder-atlas.js').write_text('// Von tools/build-wunder.py erzeugt, nicht von Hand ändern.\nexport const WUNDER_ATLAS = {\n' + body + ',\n};\n')
