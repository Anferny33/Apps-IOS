// Schnee, Rampen, Schienen und Abgründe als 3D-Netze. Baut die Strecke in Stücken vor dem Fahrer auf.
// Maße: die Regeln rechnen in Einheiten (25 = 1 m), Three.js in Metern mit y nach oben.
import * as THREE from '../vendor/three.min.js';
import { bank, HALF, SKIRT } from './world.js';

export const S = 1 / 25;
export const AHEAD = 5200;
const LEN = 800, ROW = 40, DEPTH = 420;
const COLS = [-1000, -860, -720, -600, -500, -430, -385, -350, -320, -290, -HALF];
for (let z = -HALF + 40; z < HALF; z += 40) COLS.push(z);
COLS.push(...COLS.slice(0, 11).reverse().map(z => -z));

const SNOW = new THREE.Color('#e9f1fb'), DEEP = new THREE.Color('#ffffff'), ICE = new THREE.Color('#3d6da3'), DARK = new THREE.Color('#16335c');

/** Gewalzter Schnee: feine Rillen in Fahrtrichtung und Flecken, damit man das Tempo sieht. */
function snowTexture() {
  const n = 256, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n;
  g.fillStyle = '#f6f9fd'; g.fillRect(0, 0, n, n);
  for (let x = 0; x < n; x += 16) { g.fillStyle = 'rgba(120,150,200,.13)'; g.fillRect(x, 0, 6, n); }
  let a = 7; const rnd = () => (a = a * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) {
    const x = rnd() * n, y = rnd() * n, w = 2 + rnd() * 9, h = 14 + rnd() * 60;
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.6)' : 'rgba(105,140,200,.13)';
    for (const [dx, dy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) { g.beginPath(); g.ellipse(x + dx, y + dy, w / 2, h / 2, 0, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Sammelt Ecken und Flächen und macht daraus ein Netz. */
class Builder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  add(p, n, u, v, c) { this.pos.push(...p); this.nor.push(...n); this.uv.push(u, v); this.col.push(c.r, c.g, c.b); }
  grid(at, rows, cols) { for (let j = 0; j < cols - 1; j++) { const a = at + (rows - 1) * cols + j, b = a + cols; this.idx.push(a, a + 1, b, a + 1, b + 1, b); } }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx); g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }
}

export class Terrain {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.snow = new THREE.MeshLambertMaterial({ map: snowTexture(), vertexColors: true, side: THREE.DoubleSide });
    this.plain = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.metal = new THREE.MeshLambertMaterial({ color: '#f08a24' });
    this.parts = new Map(); // Schlüssel → { mesh, end }
  }

  reset(world, course) {
    this.world = world; this.course = course;
    for (const p of this.parts.values()) this.drop(p);
    this.parts.clear();
    this.next = -1;
    for (let i = 0; i < 12; i++) this.update(0);
  }

  drop(p) { this.group.remove(p.mesh); p.mesh.traverse(o => o.geometry?.dispose()); }

  /** Baut höchstens ein Stück je Aufruf, damit das Bild nicht ruckelt. */
  update(x) {
    const w = this.world;
    if (this.next * LEN < x + AHEAD) {
      w.ensure((this.next + 1) * LEN + 400);
      this.parts.set(`b${this.next}`, this.show(this.block(this.next++), this.next * LEN));
    }
    const built = this.next * LEN, old = x - 700;
    for (const r of w.ramps) if (r.x1 > old && r.x1 < built && !this.parts.has(r)) this.parts.set(r, this.show(this.ramp(r), r.x1));
    for (const g of w.gaps) if (g.x1 > old && g.x0 < built && !this.parts.has(g)) this.parts.set(g, this.show(this.line(g), g.x1));
    for (const r of w.rails) if (r.x1 > old && r.x1 < built && !this.parts.has(r)) this.parts.set(r, this.show(this.rail(r), r.x1));
    for (const [k, p] of this.parts) if (p.end <= old) { this.drop(p); this.parts.delete(k); }
  }

  show(mesh, end) { mesh.matrixAutoUpdate = false; this.group.add(mesh); return { mesh, end }; }

  /** Normale des Schnees aus Steigung längs (bergab positiv) und quer (nach rechts ansteigend). */
  normal(p, slope, cross) {
    const l = Math.hypot(1, slope, cross), s = Math.sin(p.th), c = Math.cos(p.th);
    return [(slope * s - cross * c) / l, 1 / l, (-slope * c - cross * s) / l];
  }

  point(p, y, z) { return [(p.x + Math.cos(p.th) * z) * S, -y * S, (p.z + Math.sin(p.th) * z) * S]; }

  block(i) {
    const w = this.world, x0 = i * LEN, x1 = x0 + LEN, b = new Builder(), col = new THREE.Color(), xs = [];
    for (let x = x0; x <= x1; x += ROW) xs.push(x);
    const gaps = w.gaps.filter(g => g.x1 > x0 && g.x0 < x1), hole = x => gaps.some(g => x > g.x0 && x < g.x1);
    for (const g of gaps) for (const e of [g.x0, g.x1]) if (e > x0 && e < x1) xs.push(e);
    const rows = [...new Set(xs)].sort((a, c) => a - c).filter(x => !hole(x));
    const row = (x, down = 0, n = null) => {
      const p = this.course.at(x), y = w.baseAt(x), k = w.slopes[Math.round(x / 10) - w.base] ?? 0.3, at = b.n;
      for (const z of COLS) {
        const h = bank(x, z), o = Math.abs(z) - HALF;
        const cross = (bank(x, z + 8) - bank(x, z - 8)) / 16, along = (bank(x + 8, z) - bank(x - 8, z)) / 16;
        if (down) col.copy(DARK); else if (n) col.copy(ICE); else col.copy(SNOW).lerp(DEEP, Math.max(0, Math.min(1, o / 90 + 0.2)));
        b.add(this.point(p, y - h + down, z), n ? [Math.sin(p.th) * n, 0, -Math.cos(p.th) * n] : this.normal(p, k - along, cross), z / 160, x / 160, col);
      }
      return at;
    };
    let last = null;
    for (const x of rows) {
      const at = row(x);
      if (last !== null && !hole((last + x) / 2)) b.grid(at - COLS.length, 1, COLS.length);
      last = x;
    }
    for (const g of gaps) for (const [e, n] of [[g.x0, 1], [g.x1, -1]]) if (e >= x0 && e < x1) { // Wände des Abgrunds
      const at = row(e, 0, n); row(e, DEPTH, n); b.grid(at, 1, COLS.length);
    }
    return b.mesh(this.snow);
  }

  /** Rampe: rundes Podest mit bunten Kanten, hinten eine senkrechte Wand. */
  ramp(r) {
    const w = this.world, b = new Builder(), cols = [], top = new THREE.Color('#dcecff'), edge = new THREE.Color('#d1345b'), blue = new THREE.Color('#7fb2e6');
    for (let z = -r.w - SKIRT; z <= r.w + SKIRT + 0.1; z += (r.w + SKIRT) / 9) cols.push(z);
    const steps = 12, colour = (x, z) => Math.abs(z) > r.w ? blue : x > r.x1 - 16 || Math.abs(z) > r.w - 12 ? edge : top;
    for (let i = 0; i <= steps; i++) {
      const x = r.x0 + (r.x1 - r.x0) * i / steps, p = this.course.at(x), y = w.baseAt(x);
      for (const z of cols) {
        const h = w.rampAt(x, r.z + z), cross = (w.rampAt(x, r.z + z + 3) - w.rampAt(x, r.z + z - 3)) / 6;
        b.add(this.point(p, y - h - bank(x, r.z + z) - 0.6, r.z + z), this.normal(p, w.slopeAt(x, r.z + z), cross), z / 160, x / 160, colour(x, z));
      }
      if (i) b.grid((i - 1) * cols.length, 1, cols.length);
    }
    const p = this.course.at(r.x1), y = w.baseAt(r.x1), at = b.n, n = [Math.sin(p.th), 0, -Math.cos(p.th)];
    for (const down of [0, 1]) for (const z of cols) b.add(this.point(p, y - (down ? -20 : w.rampAt(r.x1, r.z + z)), r.z + z), n, 0, 0, ICE);
    b.grid(at, 1, cols.length);
    return b.mesh(this.plain);
  }

  /** Rote Linie vor dem Abgrund: Hier spätestens abspringen. */
  line(g) {
    const b = new Builder(), red = new THREE.Color('#d1345b'), n = 14;
    for (const x of [g.x0 - 44, g.x0 - 8]) { const p = this.course.at(x), y = this.world.baseAt(x) ?? g.y0; for (let i = 0; i < n; i++) b.add(this.point(p, y - 2, -HALF + i * 2 * HALF / (n - 1)), [0, 1, 0], 0, 0, red); }
    b.grid(0, 1, n);
    return b.mesh(this.plain);
  }

  rail(r) {
    const g = new THREE.Group(), n = Math.ceil((r.x1 - r.x0) / 50), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = r.x0 + (r.x1 - r.x0) * t; pts.push(new THREE.Vector3(...this.point(this.course.at(x), r.y0 + (r.y1 - r.y0) * t + 4, r.z))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.13, 6), this.metal));
    const posts = pts.filter((_, i) => i % 3 === 0), geo = new THREE.BoxGeometry(0.12, 1, 0.12);
    posts.forEach((p, i) => { const x = r.x0 + (r.x1 - r.x0) * i * 3 / n; if (this.world.baseAt(x) == null) return; const m = new THREE.Mesh(geo, this.metal); m.position.copy(p); m.position.y -= 1.1; m.scale.y = 2.2; g.add(m); });
    g.updateMatrixWorld(true);
    return g;
  }
}
