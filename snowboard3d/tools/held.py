"""Rotmütze: Netz verkleinern und jede Ecke den Knochen zuordnen. Wird von modelle.py aufgerufen.

Die Knochen liegen ungedreht in ihren Gelenken; die Posen entstehen im Spiel (js/figure.js).
"""
import colorsys
import bpy
import numpy as np

FACES = 11000
# Gelenke in Figurhöhe 1, Achsen wie in Three.js: x links von der Figur aus, y oben, z nach vorn
BONES = ['hips', 'chest', 'head', 'armL', 'handL', 'armR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def colours(o):
    """Farbe des Bildes an jeder Ecke."""
    img = max((i for i in bpy.data.images if i.size[0]), key=lambda i: i.size[0])
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)[..., :3]
    me = o.data
    vi, uv = np.empty(len(me.loops), np.int32), np.empty(len(me.loops) * 2, np.float32)
    me.loops.foreach_get('vertex_index', vi)
    me.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2) % 1
    c, n = np.zeros((len(me.vertices), 3)), np.zeros(len(me.vertices))
    np.add.at(c, vi, px[(uv[:, 1] * (h - 1)).astype(int), (uv[:, 0] * (w - 1)).astype(int)])
    np.add.at(n, vi, 1)
    return c / np.maximum(n, 1)[:, None]


def weights(o, J):
    co = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    p = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)
    rgb = colours(o)
    hsv = np.array([colorsys.rgb_to_hsv(*c) for c in rgb])
    yellow = (hsv[:, 0] > .07) & (hsv[:, 0] < .17) & (hsv[:, 1] > .5) & (hsv[:, 2] > .35)
    n, W = len(p), np.zeros((len(p), len(BONES)))
    k = {b: i for i, b in enumerate(BONES)}
    neck = J['head'][1]
    head = (p[:, 1] > neck + .035) | ((p[:, 1] > neck - .05) & ~yellow)
    # Rumpf: unten Hüfte, oben Brust
    t = smooth((p[:, 1] - J['hips'][1] - .03) / .10)
    W[:, k['hips']], W[:, k['chest']] = 1 - t, t
    for s, sx in (('L', 1), ('R', -1)):
        a, e, h = (np.array(J[b + s]) for b in ('arm', 'hand', 'tip'))
        d, y = (h - a) / np.linalg.norm(h - a), p[:, 1]
        along, elbow = (p - a) @ d, (e - a) @ d
        side = np.linalg.norm(p - a - along[:, None] * d, axis=1)
        arm = (along > -.02) & (side < .13) & (p[:, 0] * sx > abs(a[0]) - .013 + .022 * smooth((a[1] - .02 - y) / .05)) & ~head
        t, u = smooth((along + .02) / .07), smooth((along - elbow + .025) / .05)
        for b, v in (('arm' + s, t * (1 - u)), ('hand' + s, t * u)):
            W[arm, k[b]] = v[arm]
        W[arm, k['hips']] *= (1 - t)[arm]
        W[arm, k['chest']] *= (1 - t)[arm]
        leg = (p[:, 1] < J['thigh' + s][1] + .03) & (p[:, 0] * sx > 0) & ~yellow & ~arm
        foot = J['foot' + s][1]
        t, u = smooth((J['thigh' + s][1] + .03 - y) / .05), smooth((J['shin' + s][1] + .02 - y) / .04)
        f = (y < foot + .004).astype(float)
        W[leg] = 0
        W[leg, k['hips']] = (1 - t)[leg]
        W[leg, k['thigh' + s]] = (t * (1 - u))[leg]
        W[leg, k['shin' + s]] = (t * u * (1 - f))[leg]
        W[leg, k['foot' + s]] = (t * u * f)[leg]
    W[head] = 0
    W[head, k['head']] = 1
    # Übergänge über Nachbarecken glätten, Kopf und Stiefel bleiben starr
    e = np.empty(len(o.data.edges) * 2, np.int32)
    o.data.edges.foreach_get('vertices', e)
    e = e.reshape(-1, 2)
    hard = head | (W[:, k['footL']] + W[:, k['footR']] > .99)
    for _ in range(3):
        S, c = W.copy(), np.ones(n)
        for i, j in ((0, 1), (1, 0)):
            np.add.at(S, e[:, i], W[e[:, j]])
            np.add.at(c, e[:, i], 1)
        S /= c[:, None]
        W = np.where(hard[:, None], W, S)
    top = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, top, 1)
    w = np.round(w / w.sum(1, keepdims=True) * 255)
    w[:, 0] += 255 - w.sum(1)
    print('Ecken je Knochen', {b: int((W.argmax(1) == i).sum()) for b, i in k.items()})
    return top, w


def build(load, picture, pack, thin, BOX):
    o = load('held')
    p = np.empty(len(o.data.vertices) * 3)  # das Rohmodell schaut zur Seite: nach vorn drehen
    o.data.vertices.foreach_get('co', p)
    p = p.reshape(-1, 3)[:, [1, 0, 2]] * [1, -1, 1]
    o.data.vertices.foreach_set('co', p.ravel())
    o.data.update()
    # Doppelte Ecken an den Bildnähten verschweißen, sonst reißt die Figur beim Beugen auf
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=2e-4)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth()
    print('verschweißt:', len(o.data.vertices), 'Ecken')
    picture('held', 1024, 90)
    c = thin(o, FACES)
    J = JOINTS
    pack('held', c, weights(c, J))
    BOX['held']['bones'] = [[b, *J[b]] for b in BONES] + [['tipL', *J['tipL']], ['tipR', *J['tipR']]]


def pair(name, x, y, z):
    return {name + 'L': (x, y, z), name + 'R': (-x, y, z)}


JOINTS = {'hips': (0, .315, 0), 'chest': (0, .42, 0), 'head': (0, .585, 0), **pair('arm', .118, .50, -.018), **pair('hand', .205, .43, -.014), **pair('tip', .325, .338, 0), **pair('thigh', .064, .30, -.004), **pair('shin', .07, .226, .002), **pair('foot', .078, .152, -.004)}
