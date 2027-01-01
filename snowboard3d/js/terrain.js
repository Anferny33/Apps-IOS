// Der Berg als 3D-Netz: Piste, Flanken, Felswände, Eistunnel, Spalten, Schanzen, Schienen. Entsteht zeilenweise vor dem Fahrer.
// Maße: die Regeln rechnen in Einheiten (25 = 1 m), Three.js in Metern mit y nach oben; place.js rechnet um.
import * as THREE from '../vendor/three.min.js';
import { SKIRT } from './world.js';
import { Place, S } from './place.js';
import { LOOK, snow, paint, sunAt } from './look.js';

export { S };
export const AHEAD = 7200, BEHIND = 3200;
const LEN = 800, ROW = 27, DEPTH = 620;
const INNER = 24; // Spalten über die Piste, im Tunnel rundherum
const OUTER = [16, 36, 62, 95, 135, 185, 250, 330, 430, 560, 730, 960, 1280, 1750, 2500, 3600];
const COLS = INNER + 1 + OUTER.length * 2;
const SUNSTEPS = [45, 110, 210, 370, 600, 900];

const col = c => new THREE.Color(c), smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SNOW = col('#f7f8fb'), DARK = col('#14304f'), RED = col('#ff3b50'), GROOVE = col('#a9bfe6'), LIP = col('#ffffff');
const BARE = { grat: 1, wand: 1, schlucht: 1, bruch: 0.55, gletscher: 0.5, wald: 0.75 }; // wie viel Fels je Abschnitt durchbricht

/** Sammelt Ecken und Flächen und macht daraus ein Netz. uv in Metern: quer, längs. kind: Eis, Fels erlaubt, Sonne. */
class Builder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.kind = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  add(p, n, u, v, c, k = [0, 0, 1]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(u * S, v * S); this.col.push(c.r, c.g, c.b); this.kind.push(k[0], k[1], k[2]); }
  grid(at, rows, cols) { for (let i = 0; i < rows; i++) for (let j = 0; j < cols - 1; j++) { const a = at + i * cols + j, b = a + cols; this.idx.push(a, a + 1, b, a + 1, b + 1, b); } }
  mesh(mat, cast = false) {
    const g = new THREE.BufferGeometry();
    for (const [name, list, k] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.col, 3], ['kind', this.kind, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, k));
    g.setIndex(this.idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = cast;
    return m;
  }
}

const cross = (a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const diff = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

// Querschnitt der Boardspur: aufgeworfene Kanten, dazwischen eine Mulde. [quer, Höhe, Farbe]
export const CUT = [[-1.9, 0.5, SNOW], [-1.2, 2.6, LIP], [-0.8, 1.1, GROOVE], [0, 0.8, GROOVE], [0.8, 1.1, GROOVE], [1.2, 2.6, LIP], [1.9, 0.5, SNOW]];

export class Terrain {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.snow = snow(); this.over = snow({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.metal = paint({ color: '#f0801f' }, 0.9); this.wood = paint({ color: '#6d4630' }); this.flag = paint({ color: '#ff3b50', side: THREE.DoubleSide }, 0.8);
    this.parts = new Map(); this.place = new Place(); // Schlüssel → { mesh, end }
  }

  reset(world, course) {
    this.world = world; this.course = course; this.place.reset(world, course);
    for (const p of this.parts.values()) this.drop(p);
    this.parts.clear(); this.growing = []; this.job = null; this.next = -BEHIND / LEN;
    while (this.next * LEN < AHEAD || this.job) this.build(99);
    this.update(0);
  }

  drop(p) { this.group.remove(p.mesh); p.mesh.traverse(o => o.geometry?.dispose()); }

  /** Baut ein paar Zeilen weiter; so verteilt sich die Arbeit über viele Bilder und nichts ruckelt. */
  build(rows) {
    if (!this.job) { const i = this.next; this.world.ensure((i + 1) * LEN + 1000); this.job = { i, work: this.block(i) }; }
    for (let n = 0; n < rows; n++) { const r = this.job.work.next(); if (r.done) { this.parts.set(`b${this.job.i}`, this.show(r.value, (this.job.i + 1) * LEN)); this.next++; this.job = null; return; } }
  }

  update(x) {
    const w = this.world, behind = x + AHEAD - this.next * LEN;
    if (behind > AHEAD) { this.next = Math.floor((x - BEHIND) / LEN); this.job = null; } // nach einem großen Sprung nur bauen, was man noch sieht
    if (behind > 0 || this.job) do this.build(behind > 1600 ? 99 : behind > 600 ? 8 : 3); while (x + AHEAD - this.next * LEN > 1600);
    LOOK.tip.value = (x + AHEAD - 150) * S; LOOK.tail.value = (x - BEHIND) * S;
    const built = this.next * LEN, old = x - 1100, each = (list, make) => { for (const o of list) if (o.x1 > old && o.x0 < built && o.x1 < built + 400 && !this.parts.has(o)) this.parts.set(o, this.show(make(o), o.x1)); };
    each(w.ramps, r => this.ramp(r)); each(w.rails, r => this.rail(r)); each(w.slicks, s => this.slick(s)); each(w.gaps.filter(g => !g.ice), g => this.line(g));
    for (const g of w.gaps) if (g.ice && g.x1 > old && g.x0 < built && !this.parts.has(`eis${g.x0}`)) { this.parts.set(`eis${g.x0}`, this.show(this.ice(g), g.x1)); const l = this.parts.get(g); if (l) l.mesh.visible = false; }
    for (const [k, p] of this.parts) if (p.end <= (typeof k === 'string' && k[0] === 'b' ? x - BEHIND : old)) { this.drop(p); this.parts.delete(k); }
  }

  show(mesh, end) { mesh.updateMatrixWorld(true); mesh.traverse(o => { o.matrixAutoUpdate = false; }); this.group.add(mesh); return { mesh, end }; }

  /** Querstellen einer Zeile: dicht auf der Piste, nach außen immer weiter. */
  across(x) { const h = this.world.half(x), l = []; for (let i = OUTER.length - 1; i >= 0; i--) l.push(-h - OUTER[i]); for (let i = 0; i <= INNER; i++) l.push((i / INNER * 2 - 1) * h); for (const o of OUTER) l.push(h + o); return l; }

  /** Scheint die Sonne hierher, oder steht eine Wand davor? 1 = volle Sonne. */
  lit(x, z, height, sun) {
    const w = this.world, y0 = this.place.base(x) - height; let s = 0;
    for (const d of SUNSTEPS) { const px = x + sun.along * d, b = w.baseAt(px); if (b == null) continue; s = Math.max(s, (y0 - sun.tan * d - b + w.sideRaw(px, z + sun.across * d, false)) / (10 + d * 0.10)); }
    return 1 - smooth(s) * 0.94;
  }
  sunFor(x) { const d = sunAt(x * S), th = this.course.at(x).th, flat = Math.hypot(d.x, d.z) || 1; return { along: (d.x * Math.sin(th) - d.z * Math.cos(th)) / flat, across: (d.x * Math.cos(th) + d.z * Math.sin(th)) / flat, tan: d.y / flat }; }

  * block(i) {
    const w = this.world, pl = this.place, x0 = i * LEN, x1 = x0 + LEN, b = new Builder(), xs = [x0 - ROW, x1 + ROW], n = Math.round(LEN / ROW);
    for (let k = 0; k <= n; k++) xs.push(x0 + LEN * k / n);
    const gaps = w.gaps.filter(g => g.x1 > x0 && g.x0 < x1), cut = w.gaps.filter(g => g.x1 > x0 - 60 && g.x0 < x1 + 60), hole = x => cut.some(g => x > g.x0 && x < g.x1);
    for (const g of gaps) for (const e of [g.x0, g.x1]) if (e > x0 && e < x1) xs.push(e);
    const rows = [...new Set(xs)].sort((a, d) => a - d).filter(x => !hole(x)), lines = [];
    for (const x of rows) { const zs = this.across(x); lines.push({ x, zs, p: zs.map(z => pl.skin(x, z)) }); if (lines.length % 2) yield; }
    let last = null; const mid = OUTER.length;
    for (let r = 0; r < lines.length; r++) {
      const { x, zs, p } = lines[r]; if (x < x0 || x > x1) continue;
      const open = (a, c) => a && c && !hole((a.x + c.x) / 2), up = open(lines[r - 1], lines[r]) ? lines[r - 1].p : p, down = open(lines[r], lines[r + 1]) ? lines[r + 1].p : p;
      const q = w.roll(x), sun = this.sunFor(x), zone = w.zoneAt(x), bare = BARE[zone.id], half = w.half(x), frost = zone.id === 'bruch' || zone.id === 'gletscher', shut = q > 0.5, at = b.n;
      for (let j = 0; j < COLS; j++) {
        const inside = j >= mid && j <= mid + INNER, l = Math.max(0, shut && j === mid ? j : j - 1), m = Math.min(COLS - 1, shut && j === mid + INNER ? j : j + 1), z = zs[j], out = Math.abs(z) - half;
        const nor = cross(diff(p[m], p[l]), diff(down[j], up[j]));
        let blue = inside ? smooth(q * 3.5) : 0; if (frost && out > 50) blue = Math.max(blue, smooth((w.rough(x * 0.9, z * 1.3) - 0.62) * 6) * (zone.id === 'bruch' ? 0.85 : 0.5) * (1 - q));
        b.add(p[j], nor, z, x, SNOW, [blue, out > 12 ? bare * smooth((out - 12) / 40) : 0, inside && q ? 1 - smooth(q * 1.8) : this.lit(x, z, w.sideRaw(x, z, false), sun)]);
      }
      if (last !== null && open(lines[r - 1], lines[r])) b.grid(last, 1, COLS);
      last = at; if (r % 2) yield;
    }
    for (const g of gaps) for (const [e, dir] of [[g.x0, 1], [g.x1, -1]]) if (e >= x0 && e < x1) this.wall(b, e, dir); // Wände der Spalte
    return b.mesh(this.snow);
  }

  /** Eiswand einer Gletscherspalte: oben Schnee, dann leuchtend blau, nach unten dunkel. */
  wall(b, e, dir) {
    const w = this.world, th = this.course.at(e).th, n = [Math.sin(th) * dir, 0.1, -Math.cos(th) * dir], zs = this.across(e).filter(z => Math.abs(z) < 1500), at = b.n, steps = [[0, 0.25, 0.75], [26, 1, 0.5], [170, 1, 0.22], [DEPTH, 1, 0]];
    steps.forEach(([down, ice, sun], i) => { for (const z of zs) { const inn = i ? dir * (6 + 22 * w.rough(z * 2.1, e + down * 3)) * Math.min(1, i) : 0, p = this.place.at(e - inn, this.place.base(e) - w.side(e, z) + down, z); b.add(p, n, z, e + down * 1.0, i === 3 ? DARK : SNOW, [ice, 0, sun]); } });
    b.grid(at, steps.length - 1, zs.length);
  }

  /** Auflage auf dem Schnee: folgt dem Gelände. `style(x, z)` liefert [Farbe, Eis, zusätzliche Höhe]. */
  patch(b, xs, zs, style) {
    const w = this.world, at = b.n, sun = this.sunFor(xs[0]), P = (x, z) => this.place.at(x, (w.levelAt(x, z) ?? this.place.base(x)) - w.side(x, z), z);
    for (const x of xs) for (const z of zs) {
      const [c, ice = 0, lift = 0.6] = style(x, z), y = (w.levelAt(x, z) ?? this.place.base(x)) - w.side(x, z), back = w.levelAt(x + 3, z) == null || w.rampAt(x, z) - w.rampAt(x + 3, z) > 8;
      b.add(this.place.at(x, y - lift, z), cross(diff(P(x, z + 4), P(x, z - 4)), diff(P(back ? x : x + 3, z), P(x - 3, z))), z, x, c, [ice, 0, this.lit(x, z, w.sideRaw(x, z, false), sun)]);
    }
    b.grid(at, xs.length - 1, zs.length); return at;
  }

  /** Eine Reihe Ecken der Boardspur quer zur Fahrtrichtung `dir`. */
  cut(b, x, z, dir, wide = 1) {
    const w = this.world, ca = Math.cos(dir), sa = Math.sin(dir), ramp = w.ramps.find(r => x >= r.x0 && x <= r.x1 && Math.abs(z - r.z) <= r.w), tube = w.roll(x), ice = tube > 0.3 || w.slickAt(x, z) ? 0.35 : 0, lit = tube > 0.3 ? 0 : this.lit(x, z, w.sideRaw(x, z, false), this.sunFor(x));
    const P = (xx, zz, up = 0) => this.place.at(xx, (w.groundAt(xx, zz) ?? w.groundAt(x, z) ?? 0) - up, zz), n = cross(diff(P(x, z + 5), P(x, z - 5)), diff(P(x, z), P(x - 6, z)));
    for (const [o, h, c] of CUT) { const q = o * 6.2 * wide, xx = Math.min(x - q * sa, ramp ? ramp.x1 : Infinity); b.add(P(xx, z + q * ca, h + 0.5), n, z + q * ca, xx, c, [ice, 0, lit]); }
  }

  /** Schneeschanze mit roter Absprungkante und zwei Fähnchen, hinten eine senkrechte Wand. */
  ramp(r) {
    const w = this.world, b = new Builder(), cols = [], g = new THREE.Group(), pl = this.place;
    for (let z = 0; z <= r.w - 7; z += (r.w - 7) / 5) cols.push(z); cols.push(r.w - 6, r.w, r.w + SKIRT * 0.33, r.w + SKIRT * 0.66, r.w + SKIRT);
    const all = [...cols.slice(1).reverse().map(z => r.z - z), ...cols.map(z => r.z + z)], xs = [];
    for (let i = 0; i <= 11; i++) xs.push(r.x0 + (r.x1 - 15 - r.x0) * i / 11); xs.push(r.x1 - 14, r.x1 - 4, r.x1 - 3, r.x1);
    this.patch(b, xs, all, (x, z) => [Math.abs(z - r.z) <= r.w - 6 && x >= r.x1 - 14 && x <= r.x1 - 4 ? RED : SNOW, 0, 0.6]);
    const th = this.course.at(r.x1).th, at = b.n, n = [Math.sin(th), 0, -Math.cos(th)], base = pl.base(r.x1);
    for (const down of [0, 1]) for (const z of all) b.add(pl.at(r.x1, base - w.side(r.x1, z) - (down ? -20 : w.rampAt(r.x1, z)), z), n, z, r.x1 + down * 60, SNOW, [0.45, 0, 0.25]);
    b.grid(at, 1, all.length);
    g.add(b.mesh(this.over, true));
    for (const e of [-1, 1]) { // Fähnchen zeigen die Schanze schon von Weitem
      const z = r.z + e * (r.w + 9), [px, py, pz] = pl.at(r.x1 - 6, w.groundAt(r.x1 - 6, z), z), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 5).translate(0, 1.1, 0), this.wood);
      const cloth = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 2.24, 0), new THREE.Vector3(0, 1.55, 0), new THREE.Vector3(0.95 * e, 1.86, 0.1)]), this.flag); cloth.geometry.computeVertexNormals();
      for (const m of [pole, cloth]) { m.position.set(px, py - 0.1, pz); m.rotation.y = -th; m.castShadow = true; g.add(m); }
    }
    return g;
  }

  /** Blankeis: glatte blaue Bahn mit weichem Rand. */
  slick(s) {
    const b = new Builder(), zs = [-1, -0.8, -0.5, 0, 0.5, 0.8, 1], xs = [], n = Math.ceil((s.x1 - s.x0) / 30);
    for (let i = 0; i <= n; i++) xs.push(s.x0 + (s.x1 - s.x0) * i / n);
    this.patch(b, xs, zs.map(k => s.z + k * s.w), (x, z) => { const e = Math.min(1, Math.min(x - s.x0, s.x1 - x) / 90 + 0.02) * Math.min(1, (1 - Math.abs(z - s.z) / s.w) * 3.4); return [SNOW, 0.92 * smooth(e), 0.35 + 0.7 * smooth(e)]; });
    return b.mesh(this.over);
  }

  /** Zugefrorene Spalte: Eisplatte mit Zapfen, die von der Kante aus hinüberwächst (siehe grow). */
  ice(g) {
    const w = this.world, pl = this.place, b = new Builder(), H = w.half(g.x0), wide = []; for (let i = 0; i <= 14; i++) wide.push((i / 7 - 1) * (H + 90));
    const n = Math.max(6, Math.round((g.x1 - g.x0) / 26)), m = wide.length, noise = (i, j) => { const v = Math.sin(i * 12.9 + j * 78.2) * 43758.5; return v - Math.floor(v); };
    for (let i = 0; i <= n; i++) { // je Reihe: Oberseite, dann Unterseite mit Zapfen
      const x = g.x0 + (g.x1 - g.x0) * i / n, y = pl.base(x), end = i === 0 || i === n;
      wide.forEach((z, j) => b.add(pl.at(x, y - w.side(x, z, false) - (end ? 0.5 : 1 + noise(i, j) * 3), z), [(noise(i + 5, j) - 0.5) * 0.4, 1, (noise(i, j + 9) - 0.5) * 0.4], z, x, LIP, [0.9, 0, 1]));
      wide.forEach((z, j) => b.add(pl.at(x, y - w.side(x, z, false) + 22 + noise(j, i) ** 3 * 84, z), [0, 1, 0], z, x, SNOW, [1, 0, 0.2]));
    }
    for (let i = 0; i < n; i++) for (const o of [0, m]) for (let j = 0; j < m - 1; j++) { const a = i * 2 * m + o + j, d = a + 2 * m; b.idx.push(a, a + 1, d, a + 1, d + 1, d); if (!o && (j === 0 || j === m - 2)) { const e = j ? j + 1 : 0, q = i * 2 * m + e, r = q + 2 * m; b.idx.push(q, r, q + m, r, r + m, q + m); } }
    const mesh = b.mesh(this.snow); mesh.geometry.setDrawRange(0, 0); this.growing.push({ geometry: mesh.geometry, row: b.idx.length / n, n, t: 0 });
    return mesh;
  }

  grow(dt) { this.growing = this.growing.filter(q => { q.t += dt; q.geometry.setDrawRange(0, Math.min(q.n, Math.ceil(q.n * q.t / 0.45)) * q.row); return q.t < 0.5; }); }

  /** Rote Linie vor der Spalte: Hier spätestens abspringen. */
  line(g) {
    const b = new Builder(), H = this.world.half(g.x0), zs = Array.from({ length: 17 }, (_, i) => (i / 8 - 1) * H);
    this.patch(b, [g.x0 - 36, g.x0 - 12], zs, () => [RED, 0, 1.2]); return b.mesh(this.over);
  }

  rail(r) {
    const g = new THREE.Group(), n = Math.ceil((r.x1 - r.x0) / 50), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = r.x0 + (r.x1 - r.x0) * t; pts.push(new THREE.Vector3(...this.place.at(x, r.y0 + (r.y1 - r.y0) * t + 4, r.z))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.13, 8), this.metal));
    for (const p of [pts[0], pts.at(-1)]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), this.flag); m.position.copy(p); g.add(m); }
    const geo = new THREE.CylinderGeometry(0.08, 0.1, 2.6, 6);
    pts.filter((_, i) => i % 3 === 0).forEach((p, i) => { const x = r.x0 + (r.x1 - r.x0) * i * 3 / n; if (this.world.baseAt(x) == null) return; const m = new THREE.Mesh(geo, this.wood); m.position.copy(p); m.position.y -= 1.35; g.add(m); });
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
}
