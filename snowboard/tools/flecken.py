"""Zusammenhängende Teile in einem Bilderbogen finden (für build-gang.py und build-raupe.py)."""
import numpy as np

def parts(mask):
    """Zusammenhängende Flecken im groben Raster: Kasten und Größe."""
    m, out = mask.copy(), []
    for sy, sx in zip(*np.nonzero(m)):
        if not m[sy, sx]: continue
        todo, cells = [(sy, sx)], []; m[sy, sx] = False
        while todo:
            y, x = todo.pop(); cells.append((y, x))
            for v, u in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= v < m.shape[0] and 0 <= u < m.shape[1] and m[v, u]: m[v, u] = False; todo.append((v, u))
        ys, xs = zip(*cells); out.append(((min(xs), min(ys), max(xs) + 1, max(ys) + 1), cells))
    return out
