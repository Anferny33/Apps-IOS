// Kleine Dinge aus Grundkörpern: Münze, Schneemann, Schild, Pistenstange. Größere kommen aus Blender (assets/modelle.js).
import * as THREE from '../vendor/three.min.js';

/** Verschmilzt eingefärbte Grundkörper zu einem Netz mit Eckfarben: [[geometrie, farbe], …]. */
export function fuse(parts) {
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  for (const [g, hex] of parts) {
    const at = pos.length / 3, n = g.attributes.position.count; c.set(hex);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b);
    for (const i of g.index ? g.index.array : Array.from({ length: n }, (_, k) => k)) idx.push(at + i);
    g.dispose();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}

const ball = (r, x, y, z, s = [1, 1, 1]) => new THREE.SphereGeometry(r, 14, 10).scale(...s).translate(x, y, z);
const rod = (r0, r1, h, x, y, z, n = 7) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y, z);

/** Münze mit erhabenem Rand und Schneestern in der Mitte. */
export function coin() {
  const v = [[0, 0.035], [0.27, 0.035], [0.29, 0.075], [0.37, 0.085], [0.42, 0.06], [0.42, -0.06], [0.37, -0.085], [0.29, -0.075], [0.27, -0.035], [0, -0.035]].map(([x, y]) => new THREE.Vector2(x, y));
  const parts = [[new THREE.LatheGeometry(v.reverse(), 22).rotateX(Math.PI / 2), '#ffbe26']];
  for (let i = 0; i < 3; i++) parts.push([new THREE.BoxGeometry(0.36, 0.055, 0.12).rotateZ(i * Math.PI / 3), '#ffe48a']);
  return fuse(parts);
}

export function snowman() {
  const s = '#ffffff', k = '#3a2a2c';
  return fuse([[ball(0.62, 0, 0.5, 0, [1, 0.92, 1]), s], [ball(0.45, 0, 1.28, 0, [1, 0.92, 1]), s], [ball(0.33, 0, 1.9, 0), s],
    [new THREE.ConeGeometry(0.06, 0.38, 7).rotateX(Math.PI / 2).translate(0, 1.9, 0.48), '#f0801f'], ...[-1, 1].map(e => [ball(0.045, e * 0.12, 2.0, 0.3), k]), ...[1.1, 1.3, 1.5].map(y => [ball(0.045, 0, y, 0.45 - Math.abs(y - 1.3) * 0.2), k]),
    [rod(0.36, 0.36, 0.05, 0, 2.17, 0, 14), k], [rod(0.24, 0.22, 0.36, 0, 2.36, 0, 14), k], [rod(0.245, 0.24, 0.09, 0, 2.23, 0, 14), '#d1345b'],
    [new THREE.TorusGeometry(0.33, 0.08, 6, 16).rotateX(Math.PI / 2).translate(0, 1.62, 0), '#d1345b'], [rod(0.07, 0.07, 0.5, 0.2, 1.4, 0.36), '#d1345b'],
    ...[-1, 1].map(e => [new THREE.CylinderGeometry(0.02, 0.035, 0.8, 5).rotateZ(-e * 1.05).translate(e * 0.72, 1.5, 0), '#6b4630'])]);
}

/** Holzschild mit Warndreieck, Vorderseite zeigt zum Fahrer (+z). */
export function sign() {
  const tri = (r, z) => new THREE.CylinderGeometry(r, r, 0.04, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, 1.98 - r * 0.08, z);
  return fuse([[rod(0.08, 0.07, 2.7, 0, 1.2, -0.05), '#7a4b30'], [new THREE.BoxGeometry(1.5, 1.2, 0.1).translate(0, 1.95, 0), '#a8693f'], [new THREE.BoxGeometry(1.62, 0.16, 0.24).translate(0, 2.6, 0), '#ffffff'],
    [tri(0.56, 0.06), '#e8274f'], [tri(0.38, 0.08), '#fff6e0'], [new THREE.BoxGeometry(0.07, 0.24, 0.05).translate(0, 2.0, 0.1), '#3a2130'], [new THREE.BoxGeometry(0.07, 0.07, 0.05).translate(0, 1.79, 0.1), '#3a2130']]);
}

/** Pistenstange mit Schneehäubchen. */
export function pole() { return fuse([[rod(0.045, 0.04, 1.9, 0, 0.85, 0, 6), '#f0601c'], [rod(0.047, 0.047, 0.22, 0, 1.35, 0, 6), '#ffffff'], [ball(0.075, 0, 1.82, 0, [1, 0.7, 1]), '#ffffff']]); }

/** Board mit hochgezogenen Enden, hellem Streifen und zwei Bindungen; −z ist die Nase, y = 0 die Lauffläche. Maße in Metern. */
export function board() {
  const L = 0.86, n = 30, m = 7, pos = [], nor = [], col = [], idx = [], c = new THREE.Color(), RED = '#d5264b', DARK = '#8f1435', CREAM = '#fff1dc', BASE = '#3a2a3c';
  const lift = z => 0.16 * Math.max(0, (Math.abs(z) - 0.56) / 0.3) ** 2, wide = z => { const a = Math.abs(z), tip = Math.max(0, (a - 0.62) / 0.24); return (0.15 + 0.018 * (a / 0.6) ** 2 * (a < 0.6 ? 1 : 0) + (a >= 0.6 ? 0.018 : 0)) * Math.sqrt(Math.max(0, 1 - tip * tip)); };
  for (const top of [1, 0]) {
    const at = pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) {
      const z = -L * Math.cos(i / n * Math.PI), u = j / (m - 1) * 2 - 1, x = u * wide(z), k = lift(z);
      pos.push(x, k + (top ? 0.052 : 0.014), z); const dz = Math.sign(z) * Math.max(0, Math.abs(z) - 0.56) * 2.6, l = Math.hypot(1, dz); nor.push(0, (top ? 1 : -1) / l, (top ? -dz : dz) / l);
      c.set(top ? (Math.abs(u) > 0.85 ? DARK : Math.abs(z + 0.02 - u * 0.12) < 0.05 || (Math.abs(z) > 0.5 && Math.abs(z) < 0.56) ? CREAM : RED) : BASE); col.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = at + i * m + j, b = a + m; idx.push(...(top ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b])); }
  }
  const N = (n + 1) * m; // Kante ringsum
  for (const j of [0, m - 1]) { const at = pos.length / 3; for (let i = 0; i <= n; i++) for (const top of [0, N]) { const k = (top + i * m + j) * 3; pos.push(pos[k], pos[k + 1], pos[k + 2]); nor.push(j ? 1 : -1, 0, 0); c.set('#b9c0cf'); col.push(c.r, c.g, c.b); } for (let i = 0; i < n; i++) { const a = at + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const parts = [];
  for (const e of [-1, 1]) for (const [w, h, d, x, y] of [[0.3, 0.025, 0.17, 0, 0.066], [0.035, 0.15, 0.17, -0.13, 0.13], [0.2, 0.035, 0.18, 0.015, 0.155]]) parts.push([new THREE.BoxGeometry(w, h, d).rotateY(e * 0.22).translate(x, y, e * 0.2475), y > 0.14 ? '#4a4f60' : '#2b2433']);
  const b = fuse(parts), join = k => [...g.attributes[k].array, ...b.attributes[k].array], out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) out.setAttribute(k, new THREE.Float32BufferAttribute(join(k), 3)); out.setIndex([...idx, ...Array.from(b.index.array, i => i + pos.length / 3)]);
  return out;
}
