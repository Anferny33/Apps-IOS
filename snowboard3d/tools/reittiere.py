"""Reittiere: Yeti, Schneemobil, Ente und Glider verkleinern, nach vorn drehen und mit Knochen versehen. Wird von modelle.py aufgerufen.

Maße in Metern, Achsen wie in Three.js: y oben, vorn ist -z, L ist die linke Seite des Reittiers (-x).
Der Ursprung liegt auf dem Boden, beim Glider 45 cm unter den Stangen, wo die Haltegriffe hängen.
"""
import bpy
import numpy as np


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def cut(v, a, b):
    """0 bei a, 1 bei b, dazwischen weich."""
    return smooth((v - a) / (b - a))


# Jede Funktion bekommt die Ecken bei Höhe 1 (x, y, z) und liefert je Knochen ein Gewicht; was übrig bleibt, gehört dem ersten Knochen.

def yeti(x, y, z):
    a, W = abs(x), {}
    # Unter der Achsel trennt die Lücke zwischen Rumpf und Arm, darüber eine schräge Linie zur Schulter
    inner = np.interp(y, [.2, .27, .32, .37, .42, .47, .51, .8], [.34, .30, .28, .26, .23, .22, .205, .15])
    head = y > .69 + .5 * z
    arm = np.where(y < .5, a > inner, cut(a, inner, inner + .10)) * ~head * (y > .2)
    d = np.array([.43 - .19, .37 - .69]) / np.hypot(.24, .32)
    along = (a - .19) * d[0] + (y - .69) * d[1]
    low = cut(along, .19, .28)
    leg = cut(y, .34, .26) * (1 - arm) * np.where(y > .235, cut(a, .01, .07), 1)
    shin, foot = cut(y, .215, .165), cut(y, .095, .065)
    for s, on in (('L', x < 0), ('R', x >= 0)):
        W['arm' + s], W['hand' + s] = arm * (1 - low) * on, arm * low * on
        W['thigh' + s], W['shin' + s], W['foot' + s] = leg * (1 - shin) * on, leg * shin * (1 - foot) * on, leg * shin * foot * on
    W['head'] = head.astype(float)
    W['chest'] = cut(y, .38, .50) * ~head * (1 - arm)
    return W


def snowmobile(x, y, z):
    a, W = abs(x), {}
    ski = cut(a, .17, .25) * cut(y, .36, .24) * (z < .17)
    W['bar'] = cut(y, .66, .72) * (z > -.125) * (z < .12)
    for s, on in (('L', x < 0), ('R', x >= 0)):
        W['ski' + s] = ski * on
    W['track'] = cut(y, .36, .28) * (z > .0) * (1 - ski)
    return W


def duck(x, y, z):
    back = cut(z, .46, .56)
    W = {'head': cut(y + (z + .30) * -.25, .50, .64) * (z < -.15), 'tail': back * (y > .3)}
    for s, on in (('L', x < 0), ('R', x >= 0)):
        W['foot' + s] = back * (y <= .3) * on
    return W


def glider(x, y, z):
    a, W = abs(x), {}
    wing = cut(a, .44, .62) * (y > .58)
    tip = cut(a, .95, 1.2)
    for s, on in (('L', x < 0), ('R', x >= 0)):
        W['wing' + s], W['tip' + s] = wing * (1 - tip) * on, wing * tip * on
    return W


def pair(name, x, y, z):
    return [[name + 'L', -x, y, z], [name + 'R', x, y, z]]


# front: wohin das Rohmodell schaut · size: Höhe in Metern · at: Ursprung im Rohmodell · parent: woran ein Knochen hängt, sonst am ersten
KINDS = {
    'yeti': {'front': 'x', 'size': 2.35, 'faces': 5600, 'weights': yeti, 'picture': 768, 'stiff': ['head'],
             'bones': [['hips', 0, .36, .01], ['chest', 0, .46, .02], ['head', 0, .70, 0], *pair('arm', .19, .69, .01), *pair('hand', .325, .51, .01), *pair('thigh', .11, .31, 0), *pair('shin', .115, .19, 0), *pair('foot', .12, .075, .03)],
             'parent': {'chest': 'hips', 'head': 'chest', 'armL': 'chest', 'armR': 'chest', 'handL': 'armL', 'handR': 'armR', 'thighL': 'hips', 'thighR': 'hips', 'shinL': 'thighL', 'shinR': 'thighR', 'footL': 'shinL', 'footR': 'shinR'}},
    'snowmobile': {'front': 'x', 'size': 1.25, 'faces': 5200, 'weights': snowmobile, 'picture': 768,
                   'bones': [['body', 0, .3, .2], ['bar', 0, .66, -.08], *pair('ski', .37, .2, -.45), ['track', 0, .2, .45]], 'parent': {'bar': 'body'}},
    'duck': {'front': 'x', 'size': .9, 'faces': 1500, 'weights': duck, 'picture': 512, 'at': (0, 0, .13),
             'bones': [['body', 0, .3, .1], ['head', 0, .54, -.36], ['tail', 0, .42, .5], *pair('foot', .2, .12, .48)]},
    'glider': {'front': '-y', 'size': 1.25, 'faces': 4600, 'weights': glider, 'picture': 1024, 'at': (0, .06 - .36, 0),
               'bones': [['body', 0, .5, 0], *pair('wing', .5, .74, -.15), *pair('tip', 1.05, .76, -.2)], 'parent': {'tipL': 'wingL', 'tipR': 'wingR'}},
}


def build(name, load, picture, pack, thin, BOX):
    who = KINDS[name]
    o = load(name)
    me = o.data
    p = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', p)
    p = p.reshape(-1, 3)
    p = np.stack([-p[:, 1], p[:, 0], p[:, 2]], 1) if who['front'] == 'x' else p * [-1, -1, 1]  # Blender: vorn ist +y
    me.vertices.foreach_set('co', p.ravel())
    me.update()
    bpy.ops.mesh.customdata_custom_splitnormals_clear()  # Bildnähte verschweißen, sonst reißt das Netz beim Verkleinern auf
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=2e-4)
    bpy.ops.object.mode_set(mode='OBJECT')
    if name in ('snowmobile', 'glider'):
        bpy.ops.object.shade_smooth_by_angle(angle=.7)
    else:
        bpy.ops.object.shade_smooth()
    picture(name, who['picture'], 84)
    c = thin(o, who['faces'])
    me = c.data
    p = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', p)
    p = p.reshape(-1, 3)
    names = [b[0] for b in who['bones']]
    W = np.zeros((len(p), len(names)))
    for b, w in who['weights'](p[:, 0], p[:, 2], -p[:, 1]).items():
        W[:, names.index(b)] = w
    W[:, 0] = np.maximum(0, 1 - W.sum(1))
    e = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get('vertices', e)
    e = e.reshape(-1, 2)
    hard = np.zeros(len(p), bool)
    for b in who.get('stiff', []):
        hard |= W[:, names.index(b)] > .99
    for _ in range(2):  # Übergänge über Nachbarecken glätten
        S, n = W.copy(), np.ones(len(p))
        for i, j in ((0, 1), (1, 0)):
            np.add.at(S, e[:, i], W[e[:, j]])
            np.add.at(n, e[:, i], 1)
        W = np.where(hard[:, None], W, S / n[:, None])
    top = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, top, 1)
    w = np.round(w / w.sum(1, keepdims=True) * 255)
    w[:, 0] += 255 - w.sum(1)
    at, size = np.array(who.get('at', (0, 0, 0))), who['size']
    q = (np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1) - at) * size
    me.vertices.foreach_set('co', np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1).ravel())
    me.update()
    pack(name, c, (top, w))
    BOX[name]['bones'] = [[b[0], *(round(float(v), 4) for v in (np.array(b[1:]) - at) * size), who.get('parent', {}).get(b[0], names[0] if b[0] != names[0] else '')] for b in who['bones']]
    if name == 'snowmobile':  # Kufen und Kette bleiben im Schnee, während der Rest federt
        for b in BOX[name]['bones']:
            if b[0] in ('skiL', 'skiR', 'track'):
                b[4] = ''
    print('Ecken je Knochen', name, {b: int((W.argmax(1) == i).sum()) for i, b in enumerate(names)})
