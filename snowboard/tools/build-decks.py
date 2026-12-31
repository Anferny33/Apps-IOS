"""Baut die Bilder der zweiten Ebene: assets/ebene-<map>.webp (Höhle) und assets/deck-<map>.webp (Decke, brüchige Stelle, Hindernis).

python3 tools/build-decks.py <Ordner>   Bögen (Higgsfield, nicht im Repo): e_berg, e_vulkan, e_wueste, e_stadt, deck als .png
deck-<map>: 4 Bildpunkte je Einheit; Maße der drei Ausschnitte stehen als DECK in js/art.js.
"""
import sys
from pathlib import Path
from PIL import Image
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'assets'
sheet = Image.open(SRC / 'deck.png').convert('RGBA')
PARTS = { # Decke, brüchig, Hindernis: Ausschnitte im Bogen
    'berg': ((210, 318, 1880, 732), (2350, 312, 3470, 744), (4024, 204, 4760, 864)),
    'vulkan': ((210, 1094, 1880, 1488), (2350, 1088, 3470, 1490), (4072, 980, 4712, 1600)),
    'wueste': ((210, 1856, 1880, 2264), (2350, 1864, 3470, 2300), (4160, 1756, 4632, 2352)),
    'stadt': ((560, 2650, 1560, 3034), (2280, 2648, 3620, 3080), (4032, 2532, 4760, 3232)),
}
for name, (slab, thin, spike) in PARTS.items():
    im = Image.new('RGBA', (1880, 640))
    for box, (x, y, w, h) in ((slab, (0, 0, 1080, 270)), (thin, (0, 290, 760, 280)), (spike, (1100, 0, 760, 640))):
        part = sheet.crop(box)
        if x: k = min(w / part.width, h / part.height); w2, h2 = round(part.width * k), round(part.height * k); im.paste(part.resize((w2, h2), Image.LANCZOS), (x + (w - w2) // 2, h - h2))
        else: im.paste(part.resize((w, h), Image.LANCZOS), (x, y))
    im.save(OUT / f'deck-{name}.webp', quality=84, method=6)
    Image.open(SRC / f'e_{name}.png').convert('RGB').resize((1500, 643), Image.LANCZOS).save(OUT / f'ebene-{name}.webp', quality=78, method=6)
    print(name, *[(OUT / f'{k}-{name}.webp').stat().st_size // 1024 for k in ('deck', 'ebene')], 'KB')

# Hochweg: hoch-<map>.webp mit Balken (5 Bildpunkte je Einheit) und Stütze (4 je Einheit), Maße als HIGH in js/art.js
if (SRC / 'hoch.png').exists():
    high = Image.open(SRC / 'hoch.png').convert('RGBA')
    for name, beam, post in (('berg', (206, 316, 2492, 822), (2610, 304, 3270, 3030)), ('vulkan', (206, 1088, 2492, 1594), (3340, 328, 3756, 3030)),
                             ('wueste', (206, 1866, 2492, 2372), (3844, 332, 4324, 3030)), ('stadt', (206, 2636, 2492, 3142), (4420, 332, 4828, 3030))):
        im = Image.new('RGBA', (1330, 1420)); im.paste(high.crop(beam).resize((950, 210), Image.LANCZOS), (0, 0))
        part = high.crop(post); w = round(part.width * 1420 / part.height); im.paste(part.resize((w, 1420), Image.LANCZOS), (960 + (370 - w) // 2, 0))
        im.save(OUT / f'hoch-{name}.webp', quality=84, method=6); print('hoch', name, (OUT / f'hoch-{name}.webp').stat().st_size // 1024, 'KB')

# Raketenhütte: huette-<map>.webp mit Hütte (190 x 150 Einheiten, 4 Bildpunkte je Einheit) und Raketenschlitten (120 x 42,4, 5 je Einheit), Maße als RACE in js/art.js
if (SRC / 'huette.png').exists():
    huts = Image.open(SRC / 'huette.png').convert('RGBA'); sled = huts.crop((1868, 1976, 4764, 3000)).resize((600, 212), Image.LANCZOS)
    for name, (x0, x1, base) in {'berg': (110, 1644, 1512), 'vulkan': (1736, 3260, 1500), 'wueste': (3310, 4890, 1500), 'stadt': (116, 1628, 2996)}.items():
        w = x1 - x0; im = Image.new('RGBA', (760, 820)); im.paste(huts.crop((x0, base - round(w * 600 / 760), x1, base)).resize((760, 600), Image.LANCZOS), (0, 0)); im.paste(sled, (0, 604))
        im.save(OUT / f'huette-{name}.webp', quality=86, method=6); print('huette', name, (OUT / f'huette-{name}.webp').stat().st_size // 1024, 'KB')
