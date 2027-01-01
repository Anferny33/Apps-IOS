"""Baut die Sticker fürs Sammelalbum aus den fertigen Spielbildern: assets/album.webp und js/album-atlas.js.

python3 tools/build-album.py   Nach jeder Änderung an Gang, Raupe, Wunder, Schatz oder Reise neu laufen lassen. Nullpunkt ist die Mitte.
"""
import json, re
from pathlib import Path
from PIL import Image, ImageDraw
OUT, PX, BOX = Path(__file__).resolve().parent.parent, 4, 46
def atlas(n): return json.loads(re.sub(r',(\s*})', r'\1', (OUT / f'js/{n}-atlas.js').read_text().split('=', 1)[1].strip().rstrip(';')))
def piece(sheet, d): im = Image.open(OUT / f'assets/{sheet}.webp').convert('RGBA').crop((d['x'], d['y'], d['x'] + d['w'], d['y'] + d['h'])); return im.crop(im.getbbox())
gang, raupe, wunder, schatz, out = atlas('gang'), atlas('raupe'), atlas('wunder'), atlas('schatz'), {}
for m in ('berg', 'vulkan', 'wueste', 'stadt', 'rummel', 'gipfel', 'ski', 'globus'):
    out[f'gang-{m}'] = piece(f'gang-{m}', gang[m]['gang1']); out[f'raupe-{m}'] = piece(f'raupe-{m}', raupe[m]['raupe0'])
    b = Image.open(OUT / f'assets/ballon-{m}.webp').convert('RGBA'); out[f'ballon-{m}'] = b.crop(b.getbbox())
    for k in ('sturm', 'gondel'): out[f'{k}-{m}'] = piece(f'wunder-{m}', wunder[m][k])
    out[f'ort-{m}'] = piece('schatz', schatz[f'tor-{m}'])
reise = atlas('reise'); ring = piece('reise', reise['portal'])
for m in ('berg', 'vulkan', 'wueste', 'stadt', 'rummel', 'gipfel', 'ski', 'globus'):
    out[f'pizza-{m}'] = piece('reise', reise[f'pizza-{m}'])
    a = Image.open(OUT / f'assets/map-{m}.webp').convert('RGBA'); s = min(a.size); a = a.crop(((a.width - s) // 2, (a.height - s) // 2, (a.width + s) // 2, (a.height + s) // 2)); d = round(ring.width * 0.72); a = a.resize((d, d), Image.LANCZOS)
    mask = Image.new('L', (d * 4, d * 4)); ImageDraw.Draw(mask).ellipse((0, 0, d * 4, d * 4), fill=255); p = Image.new('RGBA', ring.size); p.paste(a, ((ring.width - d) // 2, (ring.height - d) // 2), mask.resize((d, d), Image.LANCZOS)); p.alpha_composite(ring); out[f'portal-{m}'] = p  # im Ring ist die andere Map zu sehen
out['wal'] = piece('wal', reise['wal']); keep = OUT / 'tools/sticker-surf.png'; out['surf'] = Image.open(keep).convert('RGBA')
for k in ('bruecke', 'tor', 'riese'): out[f'kraft-{k}'] = Image.open(OUT / f'tools/sticker-kraft-{k}.png').convert('RGBA')
out['katze'] = piece('katze', atlas('globus')['katze'])
ufo = wunder['ufo']; out['ufo'] = piece('ufo', ufo.get('ufo0') or ufo.get('ufo') or next(iter(ufo.values())))
for i in range(5): out[f'gem-{i}'] = piece('schatz', schatz[f'gem{i}'])
W, x, y, row, res, sheet = 1160, 2, 2, 0, {}, Image.new('RGBA', (1160, 3200))
for n, im in out.items():
    k = (34 if n.startswith('gem') else BOX) * PX / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); out[n] = im
for n, im in sorted(out.items(), key=lambda p: -p[1].height):
    if x + im.width + 2 > W: x, y, row = 2, y + row + 4, 0
    sheet.paste(im, (x, y)); res[f'al-{n}'] = dict(u=PX, ax=round(im.width / 2 / PX, 2), ay=round(im.height / 2 / PX, 2), x=x, y=y, w=im.width, h=im.height, img='album'); x += im.width + 4; row = max(row, im.height)
sheet.crop((0, 0, W, y + row + 2)).save(OUT / 'assets/album.webp', quality=88, method=6); print(len(res), (W, y + row + 2), (OUT / 'assets/album.webp').stat().st_size // 1024, 'KB')
(OUT / 'js/album-atlas.js').write_text('// Von tools/build-album.py erzeugt, nicht von Hand ändern.\nexport const ALBUM_ATLAS = {\n' + ',\n'.join(f'  {json.dumps(n)}: {json.dumps(v)}' for n, v in sorted(res.items())) + ',\n};\n')
