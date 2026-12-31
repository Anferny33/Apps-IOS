// Schnee, Rampen, Schienen und Abgründe als 3D-Netze. Baut die Strecke in Stücken vor dem Fahrer auf.
// Maße: die Regeln rechnen in Einheiten (25 = 1 m), Three.js in Metern mit y nach oben.
import * as THREE from '../vendor/three.min.js';
import { bank, HALF, SKIRT } from './world.js';
import { snow, paint } from './look.js';

export const S = 1 / 25;
export const AHEAD = 5200;
const LEN = 800, ROW = 40, DEPTH = 420;
const COLS = [-2100, -1700, -1350, -1080, -860, -720, -600, -500, -430, -385, -350, -320, -290, -HALF];
const OUT = COLS.length;
for (let z = -HALF + 40; z < HALF; z += 40) COLS.push(z);
COLS.push(...COLS.slice(0, OUT).reverse().map(z => -z));

const col = c => new THREE.Color(c);
const SNOW = col('#fbfaf7'), DEEP = col('#ffffff'), ICE = col('#6f9fd2'), DARK = col('#2a4f86'), RED = col('#e8274f'), FROST = col('#c4f4ff'), GLACIER = col('#57c3e6'), GROOVE = col('#c9d9f2');

/** Sammelt Ecken und Flächen und macht daraus ein Netz. uv in Metern: quer, längs. */
class Builder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  add(p, n, u, v, c) { this.pos.push(...p); this.nor.push(...n); this.uv.push(u * S, v * S); this.col.push(c.r, c.g, c.b); }
  grid(at, rows, cols) { for (let j = 0; j < cols - 1; j++) { const a = at + (rows - 1) * cols + j, b = a + cols; this.idx.push(a, a + 1, b, a + 1, b + 1, b); } }
  mesh(mat, cast = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = cast;
    return m;
  }
}

// Querschnitt einer Boardspur: aufgeworfene Kanten, dazwischen eine Mulde. [quer, Höhe, Neigung nach rechts, Farbe]
export const CUT = [[-1.9, 0.6, 0.2, SNOW], [-1.25, 2.4, 0.05, DEEP], [-0.85, 1.3, -1.1, GROOVE], [0, 1.0, 0, GROOVE], [0.85, 1.3, 1.1, GROOVE], [1.25, 2.4, -0.05, DEEP], [1.9, 0.6, -0.2, SNOW]];

/** Spuren früherer Fahrer, in weiten Schwüngen über die ganze Strecke. */
const SWAY = x => 72 * Math.sin(x * 0.0043) + 28 * Math.sin(x * 0.0017 + 2);
const OLD = [[-100, 0.0071, 1], [0, 0.0059, 4], [100, 0.0083, 2.4]].map(([z, k, p]) => x => SWAY(x) + z + 22 * Math.sin(x * k + p)); // nebeneinander, kreuzen sich nie
/** 0 bis 1: wie nah eine Stelle an einer alten Spur liegt. */
export const nearOld = (x, z) => Math.max(0, Math.min(1, (80 - Math.min(...OLD.map(f => Math.abs(z - f(x))))) / 30));

export class Terrain {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.snow = snow(); this.over = snow({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.metal = paint({ color: '#f0801f' }, 0.9); this.wood = paint({ color: '#8a5a3a' }); this.flag = paint({ color: '#e8274f', side: THREE.DoubleSide }, 0.8);
    this.glass = paint({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.93, emissive: '#0f5f86', emissiveIntensity: 0.55 }, 1.5, false, 0.2);
    this.fade = new THREE.Color(); this.parts = new Map(); // Schlüssel → { mesh, end }
  }

  reset(world, course) {
    this.world = world; this.course = course;
    for (const p of this.parts.values()) this.drop(p);
    this.parts.clear(); this.growing = [];
    this.next = -1;
    for (let i = 0; i < 12; i++) this.update(0);
  }

  drop(p) { this.group.remove(p.mesh); p.mesh.traverse(o => o.geometry?.dispose()); }

  /** Baut höchstens ein Stück je Aufruf, damit das Bild nicht ruckelt. */
  update(x) {
    const w = this.world;
    if (this.next * LEN < x + AHEAD) {
      w.ensure((this.next + 1) * LEN + 400);
      const g = new THREE.Group(), i = this.next++; g.add(this.block(i)); const t = this.tracks(i); if (t) g.add(t);
      this.parts.set(`b${i}`, this.show(g, this.next * LEN));
    }
    const built = this.next * LEN, old = x - 700;
    for (const r of w.ramps) if (r.x1 > old && r.x1 < built && !this.parts.has(r)) this.parts.set(r, this.show(this.ramp(r), r.x1));
    for (const g of w.gaps) if (g.x1 > old && g.x0 < built && !g.ice && !this.parts.has(g)) this.parts.set(g, this.show(this.line(g), g.x1));
    for (const r of w.rails) if (r.x1 > old && r.x1 < built && !this.parts.has(r)) this.parts.set(r, this.show(this.rail(r), r.x1));
    for (const g of w.gaps) if (g.ice && g.x1 > old && g.x0 < built && !this.parts.has(`eis${g.x0}`)) { this.parts.set(`eis${g.x0}`, this.show(this.ice(g), g.x1)); const l = this.parts.get(g); if (l) l.mesh.visible = false; }
    for (const [k, p] of this.parts) if (p.end <= old) { this.drop(p); this.parts.delete(k); }
  }

  show(mesh, end) { mesh.updateMatrixWorld(true); mesh.traverse(o => { o.matrixAutoUpdate = false; }); this.group.add(mesh); return { mesh, end }; }

  /** Normale des Schnees aus Steigung längs (bergab positiv) und quer (nach rechts ansteigend). */
  normal(p, slope, cross) {
    const l = Math.hypot(1, slope, cross), s = Math.sin(p.th), c = Math.cos(p.th);
    return [(slope * s - cross * c) / l, 1 / l, (-slope * c - cross * s) / l];
  }

  point(p, y, z) { return [(p.x + Math.cos(p.th) * z) * S, -y * S, (p.z + Math.sin(p.th) * z) * S]; }

  block(i) {
    const w = this.world, x0 = i * LEN, x1 = x0 + LEN, b = new Builder(), c = new THREE.Color(), xs = [];
    for (let x = x0; x <= x1; x += ROW) xs.push(x);
    const gaps = w.gaps.filter(g => g.x1 > x0 && g.x0 < x1), hole = x => gaps.some(g => x > g.x0 && x < g.x1);
    for (const g of gaps) for (const e of [g.x0, g.x1]) if (e > x0 && e < x1) xs.push(e);
    const rows = [...new Set(xs)].sort((a, d) => a - d).filter(x => !hole(x));
    const row = (x, down = 0, n = null) => {
      const p = this.course.at(x), y = w.baseAt(x), k = w.slopes[Math.round(x / 10) - w.base] ?? 0.3, at = b.n;
      for (const z of COLS) {
        const h = bank(x, z), o = Math.abs(z) - HALF;
        const cross = (bank(x, z + 8) - bank(x, z - 8)) / 16, along = (bank(x + 8, z) - bank(x - 8, z)) / 16;
        if (down) c.copy(DARK); else if (n) c.copy(ICE); else c.copy(SNOW).lerp(DEEP, Math.max(0, Math.min(1, o / 90 + 0.2)));
        b.add(this.point(p, y - h + down, z), n ? [Math.sin(p.th) * n, 0, -Math.cos(p.th) * n] : this.normal(p, k - along, cross), z, x + down, c); // + down: sonst hätte das Schneebild auf der Wand keine Richtung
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

  /** Eine Reihe Ecken quer über eine Spur; `dir` ist ihre Richtung gegenüber der Piste. */
  cut(b, x, z, dir, wide = 1, deep = 1) {
    const w = this.world, p = this.course.at(x), k = w.slopeAt(x, z), ca = Math.cos(dir), sa = Math.sin(dir), ramp = w.ramps.find(r => x >= r.x0 && x <= r.x1 && Math.abs(z - r.z) <= r.w);
    for (const [o, h, tilt, c] of CUT) {
      const q = o * 6.5 * wide, zz = z + q * ca, xx = Math.min(x - q * sa, ramp ? ramp.x1 : Infinity), // an der Absprungkante nicht hinunterhängen
         y = w.groundAt(xx, zz) ?? w.groundAt(x, z), cross = (bank(x, zz + 4) - bank(x, zz - 4)) / 8;
      const at = this.course.at(xx); b.add(this.point(at, y - h * deep - 0.5, zz), this.normal(p, k - tilt * deep * sa, cross + tilt * deep * ca), zz, xx, deep < 1 ? this.fade.copy(SNOW).lerp(c, deep) : c);
    }
  }

  tracks(i) {
    const w = this.world, b = new Builder(), n = CUT.length, x0 = i * LEN;
    for (const f of OLD) {
      const free = x => w.baseAt(x) != null && w.baseAt(x + 34) != null && w.baseAt(x - 34) != null && !w.ramps.some(r => x > r.x0 - 20 && x < r.x1 + 90 && Math.abs(f(x) - r.z) < r.w + 44) && Math.abs(f(x)) < HALF - 6;
      let on = false;
      for (let x = x0; x <= x0 + LEN; x += 32) {
        const ok = free(x);
        if (ok) { // An den Enden läuft die Spur flach und schmal aus
          let deep = 1; for (const k of [3, 2, 1]) if (!free(x - k * 32) || !free(x + k * 32)) deep = k / 4;
          this.cut(b, x, f(x), Math.atan((f(x + 5) - f(x - 5)) / 10), 0.3 + 0.7 * deep, deep); if (on) b.grid(b.n - 2 * n, 1, n);
        }
        on = ok;
      }
    }
    return b.n ? b.mesh(this.over) : null;
  }

  /** Schneeschanze mit roter Absprungkante und zwei Fähnchen, hinten eine senkrechte Wand. */
  ramp(r) {
    const w = this.world, b = new Builder(), cols = [], g = new THREE.Group();
    for (let z = 0; z <= r.w - 7; z += (r.w - 7) / 5) cols.push(z); cols.push(r.w - 6, r.w, r.w + SKIRT * 0.33, r.w + SKIRT * 0.66, r.w + SKIRT);
    const all = [...cols.slice(1).reverse().map(z => -z), ...cols], xs = [];
    for (let i = 0; i <= 11; i++) xs.push(r.x0 + (r.x1 - 15 - r.x0) * i / 11); xs.push(r.x1 - 14, r.x1 - 3, r.x1 - 2, r.x1);
    const colour = (x, z) => Math.abs(z) <= r.w - 6 && x >= r.x1 - 14 && x <= r.x1 - 3 ? RED : SNOW;
    xs.forEach((x, i) => {
      const p = this.course.at(x), y = w.baseAt(x);
      for (const z of all) {
        const h = w.rampAt(x, r.z + z), cross = (w.rampAt(x, r.z + z + 3) - w.rampAt(x, r.z + z - 3)) / 6;
        b.add(this.point(p, y - h - bank(x, r.z + z) - 0.6, r.z + z), this.normal(p, w.slopeAt(x, r.z + z), cross), r.z + z, x, colour(x, z));
      }
      if (i) b.grid((i - 1) * all.length, 1, all.length);
    });
    const p = this.course.at(r.x1), y = w.baseAt(r.x1), at = b.n, n = [Math.sin(p.th), 0, -Math.cos(p.th)];
    for (const down of [0, 1]) for (const z of all) b.add(this.point(p, y - (down ? -20 : w.rampAt(r.x1, r.z + z)), r.z + z), n, r.z + z, down * 150, ICE);
    b.grid(at, 1, all.length);
    g.add(b.mesh(this.over, true));
    for (const e of [-1, 1]) { // Fähnchen zeigen die Schanze schon von Weitem
      const z = r.z + e * (r.w + 9), [px, py, pz] = this.point(p, w.groundAt(r.x1 - 6, z) ?? y, z), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 5).translate(0, 0.95, 0), this.wood);
      const cloth = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.88, 0), new THREE.Vector3(0, 1.3, 0), new THREE.Vector3(0.78 * e, 1.56, 0.1)]), this.flag); cloth.geometry.computeVertexNormals();
      for (const m of [pole, cloth]) { m.position.set(px, py - 0.1, pz); m.rotation.y = -p.th; m.castShadow = true; g.add(m); }
    }
    return g;
  }

  /** Zugefrorener Abgrund: Eisplatte mit Zapfen, die von der Kante aus hinüberwächst (siehe grow). */
  ice(g) {
    const w = this.world, b = new Builder(), wide = [-430, -385, -350, -320, -290, -HALF]; for (let z = -HALF + 52; z < HALF; z += 52) wide.push(z); wide.push(...wide.slice(0, 6).reverse().map(z => -z));
    const n = Math.max(6, Math.round((g.x1 - g.x0) / 26)), m = wide.length, c = new THREE.Color(), noise = (i, j) => { const v = Math.sin(i * 12.9 + j * 78.2) * 43758.5; return v - Math.floor(v); }, up = [0, 1, 0];
    for (let i = 0; i <= n; i++) { // je Reihe: Oberseite, dann Unterseite mit Zapfen
      const x = g.x0 + (g.x1 - g.x0) * i / n, p = this.course.at(x), y = w.baseAt(x) ?? g.y0, k = w.slopeAt(x), end = i === 0 || i === n;
      wide.forEach((z, j) => b.add(this.point(p, y - bank(x, z) - (end ? 0.5 : 1 + noise(i, j) * 2), z), this.normal(p, k + (noise(i, j + 9) - 0.5) * 0.35, (noise(i + 5, j) - 0.5) * 0.35), z, x, c.copy(FROST).lerp(GLACIER, noise(i, j + 3) ** 1.6 * 0.85)));
      wide.forEach((z, j) => b.add(this.point(p, y - bank(x, z) + 22 + noise(j, i) ** 3 * 74, z), up, z, x, c.copy(GLACIER).lerp(DARK, 0.25)));
    }
    for (let i = 0; i < n; i++) for (const o of [0, m]) for (let j = 0; j < m - 1; j++) { const a = i * 2 * m + o + j, d = a + 2 * m; b.idx.push(a, a + 1, d, a + 1, d + 1, d); if (!o && (j === 0 || j === m - 2)) { const e = j ? j + 1 : 0, q = i * 2 * m + e, r = q + 2 * m; b.idx.push(q, r, q + m, r, r + m, q + m); } }
    const mesh = b.mesh(this.glass); mesh.renderOrder = 1; mesh.geometry.setDrawRange(0, 0); this.growing.push({ geometry: mesh.geometry, row: b.idx.length / n, n, t: 0 });
    return mesh;
  }

  grow(dt) { this.growing = this.growing.filter(q => { q.t += dt; q.geometry.setDrawRange(0, Math.min(q.n, Math.ceil(q.n * q.t / 0.45)) * q.row); return q.t < 0.5; }); }

  /** Rote Linie vor dem Abgrund: Hier spätestens abspringen. */
  line(g) {
    const b = new Builder(), n = 14;
    for (const x of [g.x0 - 44, g.x0 - 8]) { const p = this.course.at(x), y = this.world.baseAt(x) ?? g.y0, k = this.world.slopeAt(x); for (let i = 0; i < n; i++) { const z = -HALF + i * 2 * HALF / (n - 1); b.add(this.point(p, y - 2, z), this.normal(p, k, 0), z, x, RED); } }
    b.grid(0, 1, n);
    return b.mesh(this.over);
  }

  rail(r) {
    const g = new THREE.Group(), n = Math.ceil((r.x1 - r.x0) / 50), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = r.x0 + (r.x1 - r.x0) * t; pts.push(new THREE.Vector3(...this.point(this.course.at(x), r.y0 + (r.y1 - r.y0) * t + 4, r.z))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.13, 8), this.metal));
    for (const p of [pts[0], pts.at(-1)]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), this.flag); m.position.copy(p); g.add(m); }
    const geo = new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6);
    pts.filter((_, i) => i % 3 === 0).forEach((p, i) => { const x = r.x0 + (r.x1 - r.x0) * i * 3 / n; if (this.world.baseAt(x) == null) return; const m = new THREE.Mesh(geo, this.wood); m.position.copy(p); m.position.y -= 1.2; g.add(m); });
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
}
