"""Bergkulisse und Lawinenwolken fürs Spiel zuschneiden. Aufruf: python bilder.py rohordner ../assets"""
import os, sys
import numpy as np
from PIL import Image

raw, out = sys.argv[-2:]


def bleed(a):
    """Farbe unter durchsichtigen Stellen fortsetzen, sonst entstehen dunkle Säume."""
    rgb, al = a[..., :3].astype(float), a[..., 3:].astype(float) / 255
    small, k = Image.fromarray(a), 2
    fill, wsum = np.zeros_like(rgb), np.zeros_like(al)
    while min(small.size) > 2:
        small = small.resize((max(1, small.width // 2), max(1, small.height // 2)), Image.BOX)
        s = np.asarray(small.convert('RGBa').resize((a.shape[1], a.shape[0]), Image.BILINEAR)).astype(float)
        w = s[..., 3:] / 255
        new = (wsum == 0) & (w > .02)
        fill = np.where(new, s[..., :3] / np.maximum(w, .02), fill)
        wsum = np.where(new, 1, wsum)
    fill = np.where(wsum == 0, 235, fill)
    return np.dstack([(rgb * al + fill * (1 - al)).clip(0, 255), a[..., 3]]).astype(np.uint8)


im = Image.open(os.path.join(raw, 'berge.png')).convert('RGBA').resize((2048, 512), Image.LANCZOS)
a = np.asarray(im).copy()
y = np.arange(512)[:, None] / 511
a[..., 3] = (a[..., 3] * (1 - ((y - .8) / .2).clip(0, 1) ** 1.5)).astype(np.uint8)  # unten in den Dunst auslaufen
Image.fromarray(bleed(a)).save(os.path.join(out, 'berge.webp'), quality=88, method=6)

im = Image.open(os.path.join(raw, 'wolken.png')).convert('RGBA')
sheet = Image.new('RGBA', (1024, 1024))
for i in range(4):
    x, z = i % 2 * 1024, i // 2 * 1024
    c = im.crop((x, z, x + 1024, z + 1024))
    c = c.crop(c.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
    c.thumbnail((488, 488), Image.LANCZOS)
    sheet.paste(c, (i % 2 * 512 + (512 - c.width) // 2, i // 2 * 512 + (512 - c.height) // 2))
Image.fromarray(bleed(np.asarray(sheet))).save(os.path.join(out, 'wolken.webp'), quality=88, method=6)
print({f: os.path.getsize(os.path.join(out, f)) // 1024 for f in ('berge.webp', 'wolken.webp')})
