// Ausrüstung der Superkräfte aus Grundkörpern: Raketenrucksack, Rocket Launcher, Rakete, Gleitschirm, Gesteinsbrocken.
import * as THREE from '../vendor/three.min.js';
import { fuse } from './props.js';

const RED = '#d5264b', DARK = '#7a1734', CREAM = '#fff1dc', BRASS = '#d9a033', IRON = '#4a4456', GOLD = '#f2b21c';
const tube = (r0, r1, h, n = 14) => new THREE.CylinderGeometry(r1, r0, h, n), box = (x, y, z) => new THREE.BoxGeometry(x, y, z);

/** Raketenrucksack; +y zeigt zum Kopf, −z vom Rücken weg. Maße in Metern, Ursprung zwischen den Schulterblättern. */
export function jetpack() {
  const parts = [[box(0.2, 0.3, 0.09).translate(0, -0.02, 0.02), '#5b3420']];
  for (const s of [-1, 1]) {
    const at = g => g.translate(s * 0.125, 0, -0.06);
    parts.push([at(tube(0.1, 0.1, 0.36)), RED], [at(tube(0.1, 0.012, 0.16).translate(0, 0.26, 0)), CREAM], [at(tube(0.106, 0.106, 0.05).translate(0, 0.09, 0)), GOLD], [at(tube(0.106, 0.106, 0.05).translate(0, -0.1, 0)), GOLD],
      [at(tube(0.105, 0.062, 0.1).translate(0, -0.225, 0)), BRASS], [box(0.012, 0.17, 0.13).translate(s * 0.235, -0.14, -0.06), DARK]);
  }
  return fuse(parts);
}
export const NOZZLES = [[-0.125, -0.27, -0.06], [0.125, -0.27, -0.06]];

/** Rohr für die Schulter, Mündung bei −z. */
export function launcher() {
  const along = (g, z) => g.rotateX(-Math.PI / 2).translate(0, 0, z); // +y wird −z
  const parts = [[along(tube(0.125, 0.125, 1.15, 18), 0), RED], [along(tube(0.13, 0.19, 0.2, 18), -0.64), BRASS], [along(tube(0.185, 0.13, 0.16, 18), 0.62), BRASS],
    [along(tube(0.15, 0.15, 0.02, 18), -0.735), '#2b2330'], [along(tube(0.15, 0.15, 0.02, 18), 0.695), '#2b2330'], [box(0.05, 0.2, 0.07).translate(0, -0.2, -0.12), IRON], [box(0.05, 0.17, 0.07).translate(0, -0.18, 0.2), IRON],
    [box(0.035, 0.12, 0.05).translate(-0.08, 0.15, -0.2), IRON], [along(tube(0.05, 0.05, 0.16, 10), -0.2).translate(-0.08, 0.21, 0), IRON]];
  for (const z of [-0.4, 0.05, 0.42]) parts.push([along(tube(0.134, 0.134, 0.07, 18), z), GOLD]);
  return fuse(parts);
}

/** Kleine Rakete, Spitze bei −z. */
export function rocket() {
  const along = (g, z) => g.rotateX(-Math.PI / 2).translate(0, 0, z), parts = [[along(tube(0.1, 0.1, 0.42, 12), 0), CREAM], [along(tube(0.1, 0.01, 0.24, 12), -0.33), RED], [along(tube(0.104, 0.104, 0.06, 12), -0.1), RED], [along(tube(0.07, 0.09, 0.08, 12), 0.25), IRON]];
  for (let i = 0; i < 4; i++) parts.push([box(0.02, 0.17, 0.2).translate(0, 0.14, 0.17).rotateZ(i * Math.PI / 2 + 0.78), RED]);
  return fuse(parts);
}

const PATCH = ['#2f8f8b', '#e0a526', '#8e3b63', '#fff1dc'];
/** Flickenschirm aus zwölf Kammern. Ursprung in der Mitte zwischen den Händen, −z ist vorn. */
export function canopy() {
  const parts = [], N = 12, R = 2.7, HIGH = 0.55, at = (u, v, puff = 0) => { // u −1…1 über die Breite, v 0…1 von vorn nach hinten
    const a = u * 1.12, r = R + 0.24 * Math.sin(Math.PI * Math.sqrt(v)) * (1 - u * u * 0.55) + puff, chord = 1.35 * Math.sqrt(1 - u * u * 0.62);
    return [Math.sin(a) * r * 0.98, HIGH + Math.cos(a) * r * 0.84, (v - 0.42) * chord];
  };
  for (let c = 0; c < N; c++) {
    const pos = [], idx = [], A = 5, B = 6;
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const s = i / A; pos.push(...at(-1 + 2 * (c + s) / N, j / B, 0.075 * Math.sin(Math.PI * s) * Math.sin(Math.PI * Math.min(1, j / B + 0.2)))); }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const q = j * (A + 1) + i; idx.push(q, q + A + 1, q + 1, q + 1, q + A + 1, q + A + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    parts.push([g, PATCH[(c * 3 + (c > 5 ? 1 : 0)) % 4]]);
    const edge = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.5, 1].map(s => new THREE.Vector3(...at(-1 + 2 * (c + s) / N, 0, 0.04 * Math.sin(Math.PI * s))))), 4, 0.035, 5); parts.push([edge, '#5b3420']);
  }
  const line = (a, b) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), g = tube(0.011, 0.011, d.length(), 4).translate(0, d.length() / 2, 0); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(...a); };
  for (const s of [-1, 1]) {
    const hub = [s * 0.36, 0.42, 0]; parts.push([line([s * 0.36, 0, 0], hub), '#3a2130']);
    for (const u of [0.18, 0.52, 0.88]) for (const v of [0.08, 0.72]) parts.push([line(hub, at(s * u, v)), '#6b4a58']);
  }
  return fuse(parts);
}

/** Kantiger Gesteinsbrocken mit Schneerest obenauf. */
export function chunk() {
  const g = new THREE.IcosahedronGeometry(0.5, 0).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.78 + 0.34 * Math.abs(Math.sin(p.getX(i) * 7.1 + p.getY(i) * 5.3 + p.getZ(i) * 3.7)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.85, p.getZ(i) * k); }
  g.computeVertexNormals();
  const out = fuse([[g, '#847c96']]), c = out.attributes.color, n = out.attributes.normal; for (let i = 0; i < c.count; i++) if (n.getY(i) > 0.62) c.setXYZ(i, 0.95, 0.95, 1);
  return out;
}
