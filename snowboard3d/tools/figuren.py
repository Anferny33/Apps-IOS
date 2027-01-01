"""Figuren: Netz verkleinern und jede Ecke den Knochen zuordnen. Wird von modelle.py aufgerufen.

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


def gap(p, low, high):
    """Mitte der Lücke zwischen Rumpf und Arm in jeder Höhe, von unten nach oben: [(Höhe, Abstand zur Mitte), …]"""
    out = []
    for y in np.arange(low, high, .008):
        x = np.sort(p[np.abs(p[:, 1] - y) < .01, 0])
        x = x[(x > .05) & (x < .36)]
        if len(x) > 1 and np.diff(x).max() > .014:
            i = np.diff(x).argmax()
            out.append((y, (x[i] + x[i + 1]) / 2))
    return out


def weights(o, J, who):
    co = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    p = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)
    rgb = colours(o)
    hsv = np.array([colorsys.rgb_to_hsv(*c) for c in rgb])
    # Die Jacke erkennt man an ihrer Farbe; unterhalb des Saums gehört alles zu den Beinen
    coat = np.zeros(len(p), bool)
    for h0, h1, s0, s1, v0 in who.get('coat', []):
        coat |= (hsv[:, 0] >= h0) & (hsv[:, 0] <= h1) & (hsv[:, 1] >= s0) & (hsv[:, 1] <= s1) & (hsv[:, 2] >= v0)
    coat &= p[:, 1] > who.get('hem', .28)
    n, W = len(p), np.zeros((len(p), len(BONES)))
    k = {b: i for i, b in enumerate(BONES)}
    neck = J['head'][1]
    if 'coat' in who:
        head = (p[:, 1] > neck + .035) | ((p[:, 1] > neck - .05) & ~coat)
    else:  # ohne Farbunterschied: schräger Schnitt, vorn (Kinn, Bart) tiefer als im Nacken
        head = p[:, 1] > neck - who.get('tilt', 0) * p[:, 2]
    if 'hair' in who:  # Zöpfe hängen am Kopf, auch wenn sie auf der Schulter liegen
        h0, h1, v1, low = who['hair']
        head |= (hsv[:, 0] >= h0) & (hsv[:, 0] <= h1) & (hsv[:, 2] <= v1) & (p[:, 1] > low)
    # Rumpf: unten Hüfte, oben Brust
    t = smooth((p[:, 1] - J['hips'][1] - .03) / .10)
    W[:, k['hips']], W[:, k['chest']] = 1 - t, t
    for s, sx in (('L', 1), ('R', -1)):
        a, e, h = (np.array(J[b + s]) for b in ('arm', 'hand', 'tip'))
        d, y = (h - a) / np.linalg.norm(h - a), p[:, 1]
        along, elbow = (p - a) @ d, (e - a) @ d
        side = np.linalg.norm(p - a - along[:, None] * d, axis=1)
        inner = abs(a[0]) - .013 + .022 * smooth((a[1] - .02 - y) / .05)
        gaps = gap(p[(p[:, 0] * sx > 0) & ~head] * [sx, 1, 1], h[1] - .07, a[1])
        if len(gaps):  # unterhalb der Achsel trennt die Lücke zwischen Rumpf und Arm
            inner = np.where(y <= gaps[-1][0] + .006, np.interp(y, *np.transpose(gaps)), inner)
        arm = (along > -.02) & (side < .13) & (p[:, 0] * sx > inner) & ~head
        t, u = smooth((along + .02) / .07), smooth((along - elbow + .025) / .05)
        for b, v in (('arm' + s, t * (1 - u)), ('hand' + s, t * u)):
            W[arm, k[b]] = v[arm]
        W[arm, k['hips']] *= (1 - t)[arm]
        W[arm, k['chest']] *= (1 - t)[arm]
        leg = (p[:, 1] < J['thigh' + s][1] + .03) & (p[:, 0] * sx > 0) & ~coat & ~arm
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


def build(name, load, picture, pack, thin, BOX):
    who = FIGURES[name]
    o = load(name)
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
    picture(name, 1024, 90)
    c = thin(o, FACES)
    J = who['joints']
    pack(name, c, weights(c, J, who))
    BOX[name]['bones'] = [[b, *J[b]] for b in BONES] + [['tipL', *J['tipL']], ['tipR', *J['tipR']]]
    BOX[name]['neck'] = who['neck']


def pair(name, x, y, z):
    return {name + 'L': (x, y, z), name + 'R': (-x, y, z)}


def joints(hips, chest, head, arm, hand, tip, thigh, shin, foot):
    return {'hips': (0, hips, 0), 'chest': (0, chest, 0), 'head': (0, head, 0), **pair('arm', *arm), **pair('hand', *hand), **pair('tip', *tip), **pair('thigh', *thigh), **pair('shin', *shin), **pair('foot', *foot)}


# joints: Gelenke · coat: Jackenfarben als (Farbton von, bis, Sättigung von, bis, Helligkeit ab) · hem: Saum
# neck: Schalring als [halbe Breite, halbe Tiefe, Höhe über dem Kopfgelenk, nach vorn, Dicke]
FIGURES = {
    'kind': {'coat': [(.07, .17, .5, 1, .35)], 'neck': [.098, .087, -.012, .004, .03],
             'joints': joints(.315, .42, .585, (.118, .50, -.018), (.205, .43, -.014), (.325, .338, 0), (.064, .30, -.004), (.07, .226, .002), (.078, .152, -.004))},
    'eis': {'coat': [(.70, .78, .25, 1, .45), (.44, .56, .25, 1, .35), (0, 1, 0, .16, .6)], 'hair': (.70, .95, .36, .45), 'neck': [.098, .087, -.012, .004, .03],
            'joints': joints(.315, .42, .583, (.112, .505, -.012), (.205, .425, -.012), (.32, .338, 0), (.062, .30, -.004), (.068, .226, .002), (.076, .152, -.004))},
    'yeti': {'neck': [.122, .109, -.02, .0, .032],
             'joints': joints(.32, .43, .60, (.118, .52, -.01), (.225, .435, -.006), (.345, .35, .004), (.07, .30, 0), (.08, .19, .002), (.085, .085, -.012))},
    'oma': {'coat': [(.85, 1, .2, 1, .15), (.44, .54, .25, 1, .2)], 'neck': [.093, .084, -.014, .0, .03],
            'joints': joints(.32, .43, .598, (.115, .53, -.01), (.225, .445, -.008), (.36, .35, 0), (.062, .31, -.004), (.068, .235, .002), (.077, .162, -.006))},
    'astro': {'neck': [.122, .109, -.03, .0, .028],
              'joints': joints(.32, .43, .598, (.112, .515, -.008), (.215, .435, -.006), (.345, .345, 0), (.062, .305, -.004), (.07, .23, .002), (.078, .158, -.006))},
    'spreng': {'tilt': .5, 'neck': [.152, .128, .0, .004, .033],
               'joints': joints(.335, .46, .655, (.135, .585, -.008), (.25, .465, -.006), (.385, .355, .002), (.066, .315, -.002), (.072, .238, .002), (.08, .165, -.004))},
}
