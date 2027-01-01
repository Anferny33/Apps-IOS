"""Blonde Haare für die Eisprinzessin: färbt auf ihren Köpfen die pflaumenfarbenen Haare um. Benutzt von build-art.py und build-wear.py (braucht scipy)."""
import numpy as np
from scipy import ndimage as nd
TONES = np.array([[0, 60, 34, 22], [26, 96, 58, 30], [44, 176, 120, 50], [60, 228, 176, 84], [84, 250, 212, 120], [120, 255, 236, 170], [200, 255, 250, 220]], np.float32)  # Helligkeit vorher, Farbe nachher

def blond(a):
    """a: RGBA als float32, 0 bis 255; nur der Kopf."""
    r, g, b, al = (a[..., i] for i in range(4)); hi, lo = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b); sat = (hi - lo) / np.maximum(hi, 1)
    white = nd.binary_closing((lo > 150) & (sat < 0.25) & (al > 120), iterations=3); glass = nd.binary_fill_holes(white) & ~white; glass = nd.binary_dilation(nd.binary_opening(glass, iterations=6), iterations=9)  # Brillengläser liegen in einem weißen Rahmen
    m = np.clip((b - g - 2) / 8, 0, 1) * np.clip((r - g + 4) / 8, 0, 1) * np.clip((b * 1.4 - r) / 12, 0, 1)  # rot und blau über grün; Haut hat kaum Blau
    m *= np.clip((sat - np.interp(hi, [60, 120, 170], [0, 0.14, 0.24])) / 0.05 + (hi < 60), 0, 1) * np.clip((225 - hi) / 20, 0, 1) * ~glass
    m = nd.gaussian_filter(m, 0.8) * (m > 0); y = r * 0.35 + g * 0.4 + b * 0.25; new = np.stack([np.interp(y * 1.14, TONES[:, 0], TONES[:, i]) for i in (1, 2, 3)], -1)
    out = a.copy(); out[..., :3] = a[..., :3] * (1 - m[..., None]) + new * m[..., None]; return out
