"""Probemodell: eine verschneite Tanne aus Blender, als GLB mit WebP-Textur.

Aufruf: python tanne.py ausgabe.glb   (Python-Paket bpy 5.3)
Klärt, ob 3D-Modelle im privaten Link auf dem iPhone laden. Wird später durch richtige Modelle ersetzt.
"""
import math, random, sys
import bpy

random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
N, RINGS = 11, []


def paint(size=256):
    """Links Nadelgrün, in der Mitte Schnee, rechts Rinde. Leicht gemalt wirkendes Rauschen."""
    img = bpy.data.images.new('tanne', size, size)
    px, bands = [], [((.05, .23, .22), (.13, .40, .33)), ((.72, .80, .95), (.97, .98, 1.0)), ((.25, .14, .10), (.44, .27, .18))]
    noise = [[random.random() for _ in range(17)] for _ in range(17)]
    for y in range(size):
        for x in range(size):
            a, b = bands[min(2, x * 3 // size)]
            u, v = x / size * 16, y / size * 16
            i, j, f, g = int(u), int(v), u % 1, v % 1
            n = (noise[j][i] * (1 - f) + noise[j][i + 1] * f) * (1 - g) + (noise[j + 1][i] * (1 - f) + noise[j + 1][i + 1] * f) * g
            t = min(1, max(0, y / size * .75 + (n - .5) * .7))
            px += [a[k] + (b[k] - a[k]) * t for k in range(3)] + [1]
    img.pixels = px
    img.pack()
    return img


verts, faces, uvs = [], [], []


def cone(z0, z1, r0, r1, band, wobble=0.0, turn=0.0):
    """Kegelstumpf; `band` wählt den Farbstreifen der Textur."""
    b, u = len(verts), (band + .5) / 3
    for ring, (z, r) in enumerate(((z0, r0), (z1, r1))):
        for i in range(N):
            a = i / N * math.tau + turn
            k = r * (1 + wobble * (1 if i % 2 else -1)) if ring == 0 else r
            verts.append((math.cos(a) * k, math.sin(a) * k, z + (wobble * .35 * (-1 if i % 2 else 1) if ring == 0 else 0)))
    for i in range(N):
        j = (i + 1) % N
        faces.append((b + i, b + j, b + N + j, b + N + i))
        uvs.append(((u - .12, .08), (u + .12, .08), (u + .12, .92), (u - .12, .92)))


cone(-.6, .9, .26, .2, 2)
for n, (z, r, h) in enumerate(((.55, 1.5, 1.5), (1.5, 1.2, 1.35), (2.4, .9, 1.2), (3.2, .58, 1.1))):
    cone(z, z + h, r, r * .16, 0, .13, n * .3)
    cone(z + h * .34, z + h * 1.04, r * .76, r * .1, 1, .16, n * .3 + .28)

mesh = bpy.data.meshes.new('Tanne')
mesh.from_pydata(verts, [], faces)
layer = mesh.uv_layers.new(name='UVMap')
for poly in mesh.polygons:
    for c, li in enumerate(poly.loop_indices):
        layer.data[li].uv = uvs[poly.index][c]
    poly.use_smooth = True
obj = bpy.data.objects.new('Tanne', mesh)
bpy.context.scene.collection.objects.link(obj)

mat = bpy.data.materials.new('Tanne')
mat.use_nodes = True
mat.use_backface_culling = False
tree = mat.node_tree
bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
tex = tree.nodes.new('ShaderNodeTexImage')
tex.image = paint()
tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 1
mesh.materials.append(mat)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_image_format='WEBP', export_image_quality=85, export_animations=False)
