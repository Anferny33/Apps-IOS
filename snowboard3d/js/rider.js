// Fahrer aus einfachen Klötzen, in den Farben der Rotmütze. Wird in Stufe 2 durch die richtige Figur ersetzt.
import * as THREE from '../vendor/three.min.js';
import { S } from './terrain.js';

const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export class Rider {
  constructor(scene) {
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; scene.add(this.root);
    const mat = c => new THREE.MeshLambertMaterial({ color: c });
    const red = mat('#d1345b'), jacket = mat('#eda61f'), trousers = mat('#2c3f6b'), cream = mat('#fff3dc'), skin = mat('#f2b78f'), dark = mat('#3a2130');
    const part = (parent, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    // Board längs der Fahrtrichtung (-z ist vorn)
    const board = this.board = new THREE.Group(); this.root.add(board);
    part(board, box(0.36, 0.05, 1.35), red, 0, 0.05, 0);
    for (const e of [-1, 1]) { const tip = part(board, box(0.34, 0.05, 0.28), red, 0, 0.1, e * 0.78); tip.rotation.x = e * -0.45; }
    this.legs = [-1, 1].map(e => part(this.root, box(0.2, 0.5, 0.22), trousers, 0, 0.32, e * 0.27));
    const body = this.body = new THREE.Group(); body.position.y = 0.55; this.root.add(body);
    part(body, box(0.44, 0.5, 0.34), jacket, 0, 0.24, 0);
    part(body, box(0.5, 0.13, 0.4), red, 0, 0.52, 0);
    this.arms = [-1, 1].map(e => { const a = new THREE.Group(); a.position.set(e * 0.24, 0.4, 0); body.add(a); part(a, box(0.42, 0.15, 0.15), jacket, e * 0.2, 0, 0); part(a, box(0.13, 0.15, 0.15), dark, e * 0.46, 0, 0); return a; });
    const head = this.head = new THREE.Group(); head.position.y = 0.58; body.add(head);
    part(head, new THREE.SphereGeometry(0.29, 14, 10), skin, 0, 0.25, 0);
    const hat = part(head, new THREE.SphereGeometry(0.33, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), red, 0, 0.29, 0); hat.rotation.x = 0.12;
    part(head, box(0.5, 0.12, 0.1), dark, 0, 0.25, -0.26);
    part(head, new THREE.SphereGeometry(0.12, 8, 6), cream, 0, 0.66, 0.02);
    this.scarf = part(body, box(0.13, 0.08, 0.6), red, -0.12, 0.5, 0.42);
    this.crouch = 0; this.lean = 0; this.twist = 0.7;
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64;
    const f = g.createRadialGradient(32, 32, 4, 32, 32, 31); f.addColorStop(0, 'rgba(30,55,105,.6)'); f.addColorStop(1, 'rgba(30,55,105,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.shadow.rotation.order = 'YXZ'; this.shadow.renderOrder = 2; scene.add(this.shadow);
  }

  event(e) {
    if (e.type === 'land') this.crouch = Math.min(1.5, 0.5 + e.impact / 700);
    if (e.type === 'jump' || e.type === 'lip') this.crouch = -0.5;
  }

  /** p: Lage zwischen zwei Rechenschritten { x, y, z, angle, head }. */
  update(game, p, course, dt, t) {
    const r = game.rider, at = course.at(p.x), [x, z] = course.place(p.x, p.z), air = r.state === 'air', yaw = at.th + p.head, turn = game.steer * (air ? 0.3 : 1);
    this.root.position.set(x * S, -p.y * S, z * S);
    this.lean += (turn * 0.62 * Math.min(1, r.speed / 500) - this.lean) * ease(9, dt);
    this.crouch += ((air ? 0.45 : r.state === 'grind' ? 0.6 : 0.15 + Math.abs(turn) * 0.35) - this.crouch) * ease(9, dt);
    this.root.rotation.set(-p.angle, -yaw, -this.lean);
    const down = Math.max(0, this.crouch) * 0.16 - Math.min(0, this.crouch) * -0.1;
    this.body.position.y = 0.55 - down; this.legs.forEach(l => { l.scale.y = 1 - down * 1.5; l.position.y = 0.32 - down * 0.4; });
    this.twist += ((air ? 0.5 : 0.75) - this.twist) * ease(6, dt);
    this.body.rotation.set(-0.18 - this.crouch * 0.25, -this.twist, this.lean * -0.45); this.head.rotation.y = this.twist * 0.8;
    this.arms.forEach((a, i) => { const e = i ? 1 : -1; a.rotation.z = e * ((air ? 0.55 : 0.1) + this.crouch * 0.2) + this.lean * 0.5 + (r.state === 'crash' ? Math.sin(t * 22 + i) : 0); });
    this.scarf.rotation.set(Math.sin(t * 13) * 0.16, Math.sin(t * 9) * 0.25, 0);
    this.board.rotation.y = r.state === 'grind' ? 0.75 : 0;
    this.root.visible = r.invuln <= 0 || r.state === 'crash' || Math.floor(t * 16) % 3 !== 0;
    const g = game.world.groundAt(p.x, p.z), up = g == null ? 999 : g - p.y;
    this.shadow.visible = up < 420;
    if (g != null) {
      this.shadow.position.set(x * S, -(g - 1.5) * S, z * S);
      this.shadow.rotation.set(-Math.atan(game.world.slopeAt(p.x, p.z)), -yaw, 0);
      const k = 1 + Math.max(0, up) / 330; this.shadow.scale.set(k, 1, k); this.shadow.material.opacity = Math.max(0.15, 1 - up / 420);
    }
  }
}
