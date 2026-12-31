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
