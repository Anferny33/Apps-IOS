"""Macht aus den Rohmodellen (GLB) kleine Spielmodelle.

Aufruf: python modelle.py rohordner ../assets [figur …]     (Python-Pakete bpy 5.3 und pillow)
Mit Namen werden nur diese Figuren neu gebaut; „reittiere“ steht für Yeti, Schneemobil, Ente und Glider zusammen.

Ergebnis:
  assets/modelle.js   Netze der Kulisse als gepackte Zahlen, dazu reittiere.js und je Figur eine eigene Datei (kind.js, eis.js …). Bewusst kein GLB: Der geteilte Link liefert
                      GLB-Dateien nur als Download aus, und nicht an jeden.
  assets/*.webp       die Farbbilder dazu
"""
import base64, json, os, sys
import bpy
import numpy as np
from PIL import Image

raw, out, *only = sys.argv[1:]
BOX = {}      # Name → gepacktes Netz


def load(name):
    """Rohmodell laden, auf dem Boden abstellen, Höhe 1, Mitte in der Achse."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(raw, name + '.glb'))
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in bpy.context.scene.objects:
        o.select_set(o in obs)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    p = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get('co', p)
    p = p.reshape(-1, 3)
    lo, hi = p.min(0), p.max(0)
    p = (p - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) / (hi[2] - lo[2])
    o.data.vertices.foreach_set('co', p.ravel())
    o.data.update()
    return o


def picture(name, size, quality=88):
    img = max((i for i in bpy.data.images if i.size[0]), key=lambda i: i.size[0])
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    a = (px.reshape(h, w, 4)[::-1, :, :3].clip(0, 1) * 255).round().astype(np.uint8)
    Image.fromarray(a).resize((size, size), Image.LANCZOS).save(os.path.join(out, name + '.webp'), quality=quality, method=6)


def thin(o, faces):
    """Kopie mit weniger Dreiecken."""
    c = o.copy()
    c.data = o.data.copy()
    bpy.context.scene.collection.objects.link(c)
    n = sum(len(p.vertices) - 2 for p in c.data.polygons)
    if faces < n:
        m = c.modifiers.new('weniger', 'DECIMATE')
        m.ratio = faces / n
        bpy.context.view_layer.objects.active = c
        for x in bpy.context.scene.objects:
            x.select_set(x == c)
        bpy.ops.object.modifier_apply(modifier=m.name)
    return c


def pack(name, o, skin=None):
    """Netz als Ganzzahlen: Lage 16 Bit im Kasten, Normale 8 Bit, Bildlage 16 Bit; Achsen wie in Three.js (y oben)."""
    me = o.data
    me.calc_loop_triangles()
    n = len(me.loops)
    vi, no, uv, tri = np.empty(n, np.int32), np.empty(n * 3, np.float32), np.empty(n * 2, np.float32), np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loops.foreach_get('vertex_index', vi)
    me.corner_normals.foreach_get('vector', no)
    me.uv_layers.active.data.foreach_get('uv', uv)
    me.loop_triangles.foreach_get('loops', tri)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co, no, uv = co.reshape(-1, 3)[vi], no.reshape(-1, 3), uv.reshape(-1, 2)
    turn = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
    co, no = turn(co), turn(no)
    lo, hi = co.min(0), co.max(0)
    P = np.round((co - lo) / (hi - lo) * 65535).astype(np.uint16)
    N = np.round(no * 127).astype(np.int8)
    U = np.round((uv % 1.0000001).clip(0, 1) * 65535).astype(np.uint16)
    U[:, 1] = 65535 - U[:, 1]  # Bilder beginnen im Browser oben
    parts = [P, U, N]
    if skin is not None:
        parts += [skin[0][vi].astype(np.uint8), skin[1][vi].astype(np.uint8)]
    key = np.concatenate([a.astype(np.int32) for a in parts], 1)
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    order = np.argsort(first)               # Reihenfolge der Entstehung: hilft dem Zwischenspeicher der Grafik
    rank = np.empty_like(order)
    rank[order] = np.arange(len(order))
    pick, idx = first[order], rank[back.ravel()][tri]
    assert len(pick) < 65536
    enc = lambda a: base64.b64encode(a.tobytes()).decode()
    BOX[name] = {'lo': [round(float(v), 5) for v in lo], 'hi': [round(float(v), 5) for v in hi], 'n': len(pick), 'p': enc(P[pick]), 'u': enc(U[pick]), 'd': enc(N[pick]), 'i': enc(idx.astype(np.uint16))}
    if skin is not None:
        BOX[name].update(b=enc(parts[3][pick]), w=enc(parts[4][pick]))
    print(f'{name}: {len(idx) // 3} Dreiecke, {len(pick)} Ecken')


def write(name, data):
    with open(os.path.join(out, name + '.js'), 'w') as f:
        f.write('// Erzeugt von tools/modelle.py, nicht von Hand ändern.\nexport default ' + json.dumps(data, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    import figuren, reittiere
    os.makedirs(out, exist_ok=True)
    if not only:
        o = load('tanne'); picture('tanne', 512)
        for i, faces in enumerate((3200, 620, 170)):
            pack(f'tanne{i}', thin(o, faces))
        o = load('fels'); picture('fels', 512); pack('fels', o)
        o = load('huette'); picture('huette', 1024, 84); pack('huette', o); pack('huette1', thin(o, 1100))
        write('modelle', BOX)
    if not only or 'reittiere' in only:
        BOX.clear()
        for name in reittiere.KINDS:
            reittiere.build(name, load, lambda n, *how: picture('ritt-' + n, *how), pack, thin, BOX)
        write('reittiere', BOX)
    for name in [n for n in only if n != 'reittiere'] if only else figuren.FIGURES:  # je Figur eine eigene Datei: Geladen wird nur die gewählte
        figuren.build(name, load, picture, pack, thin, BOX)
        write(name, BOX[name])
    print({f: os.path.getsize(os.path.join(out, f)) // 1024 for f in sorted(os.listdir(out))})
