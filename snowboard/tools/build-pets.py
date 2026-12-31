"""Baut assets/pets.webp: fünf Begleiter (Spalten, Reihenfolge wie PET_ROW in js/art.js) in je drei Bildern (Zeilen), Zellen 240 x 240.

python3 tools/build-pets.py <Ordner>   Bogen (Higgsfield, nicht im Repo): tiere.png
"""
import sys
from pathlib import Path
from PIL import Image
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'assets'
S, K, FOOT = Image.open(SRC / 'tiere.png').convert('RGBA'), 240 / 1080, 218
BOXES = [ # je Tier: Ausschnitte im Bogen, dazu die Höhe, die auf der Fußlinie liegt
    [(112, 352, 896, 888, 888), (120, 1408, 928, 1960, 1960), (144, 2336, 872, 3112, 3112)],
    [(1120, 224, 1872, 944, 1090), (1080, 1328, 1928, 2064, 2010), (1040, 2384, 1960, 3032, 3100)],  # an der Brille ausgerichtet
    [(2080, 264, 2904, 968, 968), (2096, 1304, 2888, 2024, 2024), (2104, 2304, 2880, 3120, 3120)],
    [(3064, 288, 3896, 936, 936), (3056, 1344, 3880, 1992, 1992), (3016, 2376, 3976, 3072, 3072)],
    [(4072, 176, 4864, 992, 992), (4080, 1224, 4848, 2040, 2040), (4168, 2208, 4800, 3184, 3184)],
]
im = Image.new('RGBA', (1200, 720))
for col, frames in enumerate(BOXES):
    for row, (x0, y0, x1, y1, foot) in enumerate(frames):
        part = S.crop((x0 - 8, y0 - 8, x1 + 8, y1 + 8)); part = part.resize((round(part.width * K), round(part.height * K)), Image.LANCZOS)
        cell = Image.new('RGBA', (240, 240)); cell.paste(part, ((240 - part.width) // 2, FOOT - round((foot - y0 + 8) * K))); im.paste(cell, (col * 240, row * 240))
im.save(OUT / 'pets.webp', quality=88, method=6); print((OUT / 'pets.webp').stat().st_size // 1024, 'KB')
