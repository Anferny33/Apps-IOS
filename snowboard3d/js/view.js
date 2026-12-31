// Bild: Himmel, Bäume, Felsen, Münzen, Lawine, Schneestaub und die Kamera hinter dem Fahrer.
import * as THREE from '../vendor/three.min.js';
import { Terrain, S, AHEAD } from './terrain.js';
import { Rider } from './rider.js';
import { HALF } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const FOG = '#cfe3f6', DUST = 260, PUFFS = 46;

export class View {
  constructor(canvas) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(FOG, 60, AHEAD * S * 0.96); this.scene.background = new THREE.Color(FOG);
    this.cam = new THREE.PerspectiveCamera(56, 2, 0.1, 900);
    this.scene.add(new THREE.HemisphereLight('#dff0ff', '#8fa9cf', 1.9));
    const sun = new THREE.DirectionalLight('#fff0d2', 2.1); sun.position.set(-3, 4, 1.5); this.scene.add(sun);
    this.terrain = new Terrain(this.scene); this.rider = new Rider(this.scene);
    this.quality = Math.min(window.devicePixelRatio || 1, 2);
    this.t = 0; this.m = new THREE.Matrix4(); this.o = new THREE.Object3D();
    const lambert = (c, more) => new THREE.MeshLambertMaterial({ color: c, ...more });
    const flat = { flatShading: true };
    this.trees = this.many(new THREE.ConeGeometry(1.35, 4.6, 7).translate(0, 2.4, 0), lambert('#2d6a5c', flat), 260);
    this.others = this.many(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), lambert('#a8623c'), 40);
    this.signs = this.many(new THREE.BoxGeometry(0.16, 2.4, 0.9).translate(0, 1.2, 0), lambert('#d1345b'), 16);
    this.rocks = this.many(new THREE.DodecahedronGeometry(1.05, 0).translate(0, 0.45, 0), lambert('#6d6f80', flat), 60);
    this.coins = this.many(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14).rotateX(Math.PI / 2), lambert('#ffc531', { emissive: '#a86400' }), 160);
    this.puffs = this.many(new THREE.IcosahedronGeometry(1, 1), lambert('#ffffff', { emissive: '#7d97bd', fog: false }), PUFFS);
    this.poles = this.many(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 5).translate(0, 0.85, 0), lambert('#e2571e', { emissive: '#7a2200' }), 64);
    this.puffSeed = Array.from({ length: PUFFS }, (_, i) => [(i * 0.618) % 1, (i * 0.377) % 1, (i * 0.241) % 1]);
    this.sky(); this.dustInit(); this.trailInit();
  }

  many(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; this.scene.add(m); return m; }

  /** Setzt das geladene Modell anstelle der einfachen Kegel ein. */
  useTree(geo, mat) { const old = this.trees; this.trees = this.many(geo, mat, 260); this.scene.remove(old); old.geometry.dispose(); this.window = null; }

  resize(w, h) {
    this.w = w; this.h = h; this.gl.setPixelRatio(this.quality); this.gl.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }

  reset(game) {
    this.game = game; this.course = game.course; this.terrain.reset(game.world, this.course);
    this.window = null; this.turn = this.turn ?? 1; this.shake = 0; this.trailN = 0; this.dust.life.fill(0);
    this.c = { z: 0, y: game.rider.y, slope: 0.3, lookY: game.rider.y, fov: 56, roll: 0, look: 0 };
  }

  // ---- Kulisse ----

  sky() {
    const pos = [], col = [], idx = [], c = new THREE.Color(), stops = [[-0.4, FOG], [0.0, FOG], [0.12, '#a9d2f3'], [0.45, '#5fa8e6'], [1, '#2f7fd0']];
    const n = 24; for (const [y, h] of stops) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = Math.sqrt(Math.max(0.0001, 1 - Math.min(1, y * y))); pos.push(Math.cos(a) * r * 600, y * 600, Math.sin(a) * r * 600); c.set(h); col.push(c.r, c.g, c.b); }
    for (let j = 0; j < stops.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const ridge = (dist, base, amp, low, high, seed) => {
      const at = pos.length / 3, k = 72, height = i => { i %= k; return base + amp * (0.5 + 0.32 * Math.sin(i * 1.7 + seed) + 0.3 * Math.sin(i * 0.61 * seed) + (i % 2 ? 0.28 : 0)); };
      for (let i = 0; i <= k; i++) { const a = i / k * Math.PI * 2, x = Math.cos(a) * dist, z = Math.sin(a) * dist; pos.push(x, base - 70, z, x, height(i), z); c.set(low); col.push(c.r, c.g, c.b); c.set(high); col.push(c.r, c.g, c.b); }
      for (let i = 0; i < k; i++) { const a = at + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    };
    ridge(560, -52, 88, FOG, '#8fb4de', 2.3); ridge(500, -92, 66, FOG, '#b3cfec', 4.1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    this.dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, depthWrite: false })); this.dome.renderOrder = -1; this.dome.frustumCulled = false;
    this.scene.add(this.dome);
  }

  put(x, y, z, yaw = 0, s = 1) {
    const [px, pz] = this.course.place(x, z), o = this.o;
    o.position.set(px * S, -y * S, pz * S); o.rotation.set(0, yaw, 0); o.scale.setScalar(s); o.updateMatrix(); return o.matrix;
  }

  /** Bäume und Felsen stehen fest; ihre Lage wird nur neu geschrieben, wenn sich der Ausschnitt ändert. */
  scenery(x) {
    const w = this.game.world, from = x - 500, to = x + AHEAD, key = `${Math.floor(x / 120)}/${w.decor.length}/${w.rocks.reduce((n, k) => n + (k.hit ? 1 : 0), 0)}`;
    if (key === this.window) return;
    this.window = key;
    const n = { t: 0, o: 0, s: 0, r: 0, p: 0 }, size = m => m.instanceMatrix.count;
    for (const d of w.decor) {
      if (d.x < from) continue; if (d.x > to) break;
      if (d.kind === 'pine') { if (n.t < size(this.trees)) this.trees.setMatrixAt(n.t++, this.put(d.x, d.y + 6, d.z, d.x, d.size * 1.15)); }
      else if (d.kind === 'warning') { if (n.s < size(this.signs)) this.signs.setMatrixAt(n.s++, this.put(d.x, d.y, d.z, 0, 1)); }
      else if (n.o < size(this.others)) this.others.setMatrixAt(n.o++, this.put(d.x, d.y + 6, d.z, d.x, d.kind === 'cabin' ? 4 : 1.4 * d.size));
    }
    for (const k of w.rocks) if (!k.hit && k.x > from && k.x < to && n.r < size(this.rocks)) this.rocks.setMatrixAt(n.r++, this.put(k.x, k.y, k.z, k.x, k.size));
    for (let s = Math.ceil(from / 220) * 220; s < x + 4200; s += 220) for (const z of [-HALF - 8, HALF + 8]) { const y = w.groundAt(s, z); if (y != null && n.p < size(this.poles)) this.poles.setMatrixAt(n.p++, this.put(s, y, z)); }
    for (const [m, c] of [[this.poles, n.p], [this.trees, n.t], [this.others, n.o], [this.signs, n.s], [this.rocks, n.r]]) { m.count = c; m.instanceMatrix.needsUpdate = true; }
  }

  /** Münzen drehen sich; verpasste verschwinden, bevor sie vor der Linse hängen. */
  gold(x) {
    let n = 0;
    for (const c of this.game.world.coins) { if (c.taken || c.x < x - 30) continue; if (c.x > x + 3600 || n >= 160) break; this.coins.setMatrixAt(n++, this.put(c.x, c.y, c.z, this.t * 3 + c.x * 0.01)); }
    this.coins.count = n; this.coins.instanceMatrix.needsUpdate = true;
  }

  /** Lawine: rollende Wolkenfront über die ganze Breite. */
  wave(x) {
    const a = this.game.avalanche.x, w = this.game.world;
    this.puffs.visible = x - a < 1500;
    if (!this.puffs.visible) return;
    this.puffSeed.forEach(([u, v, q], i) => {
      const roll = (this.t * (0.5 + q * 0.6) + v) % 1, side = this.live && x - a < 520, s = a - 150 + roll * (side ? 330 : 200);
      let z = (u - 0.5) * 900;
      // Solange man noch fährt, bleibt der Blick frei: Was die Kamera überholt, rollt links und rechts vorbei
      if (side && s > x - 330) z = this.c.z + (u < 0.5 ? -1 : 1) * (120 + Math.max(0, s - x + 170) * 0.9 + Math.abs(u - 0.5) * 260);
      const g = w.groundAt(s, z) ?? w.baseAt(s) ?? this.lastWave ?? 0;
      this.lastWave = g; this.puffs.setMatrixAt(i, this.put(s, g - 30 - Math.sin(roll * Math.PI) * 95 * (0.5 + q), z, i + this.t, 1.6 + q * 2.6 + Math.sin(roll * Math.PI) * 1.4));
    });
    this.puffs.count = PUFFS; this.puffs.instanceMatrix.needsUpdate = true;
  }

  // ---- Schneestaub und Spur ----

  dustInit() {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(DUST * 3).fill(-999), c = document.createElement('canvas'), k = c.getContext('2d'); c.width = c.height = 32;
    const f = k.createRadialGradient(16, 16, 1, 16, 16, 16); f.addColorStop(0, 'rgba(255,255,255,.95)'); f.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = f; k.fillRect(0, 0, 32, 32);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = { pos, vel: new Float32Array(DUST * 3), life: new Float32Array(DUST), i: 0, mesh: new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.55, transparent: true, opacity: 0.8, depthWrite: false })) };
    this.dust.mesh.frustumCulled = false; this.scene.add(this.dust.mesh);
  }

  spray(n, side, up, back) {
    const d = this.dust, b = this.rider.root.position, th = this.course.at(this.game.rider.x).th, c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < n; k++) {
      const i = d.i = (d.i + 1) % DUST, r = () => Math.random() - 0.5, lat = side * (1 + Math.random() * 2) + r() * 1.6, fwd = back * Math.random() + r() * 2;
      d.pos.set([b.x + r() * 0.7, b.y + 0.12, b.z + r() * 0.7], i * 3); d.vel.set([c * lat + s * fwd, up * (0.4 + Math.random()), s * lat - c * fwd], i * 3); d.life[i] = 0.4 + Math.random() * 0.45;
    }
  }

  powder(dt) {
    const d = this.dust;
    for (let i = 0; i < DUST; i++) {
      if (d.life[i] <= 0) { d.pos[i * 3 + 1] = -99999; continue; }
      d.life[i] -= dt; d.vel[i * 3 + 1] -= 6 * dt; for (let k = 0; k < 3; k++) d.pos[i * 3 + k] += d.vel[i * 3 + k] * dt;
    }
    d.mesh.geometry.attributes.position.needsUpdate = true;
  }

  trailInit() {
    this.trailMax = 220; this.trailN = 0;
    const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.trailMax * 6), 3));
    for (let i = 0; i < this.trailMax - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx); this.trailPts = [];
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#9dbbe2', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    this.trail.frustumCulled = false; this.trail.renderOrder = 1; this.scene.add(this.trail);
  }

  groove(p, ground) {
    if (!this.trailN) this.trailPts = [];
    const l = this.trailPts, last = l.at(-1); this.trailN = 1;
    if (last && p.x - last[0] < 9) return;
    if (ground || last?.[2]) {
      const w = this.game.world, y = z => (w.groundAt(p.x, z) ?? p.y) - 1, a = p.z - 5, b = p.z + 5, h = ground ? 0 : 9999, [ax, az] = this.course.place(p.x, a), [bx, bz] = this.course.place(p.x, b);
      l.push([p.x, [ax * S, -(y(a) + h) * S, az * S, bx * S, -(y(b) + h) * S, bz * S], ground]);
      if (l.length > this.trailMax) l.shift();
    }
    const arr = this.trail.geometry.attributes.position; l.forEach((e, i) => arr.array.set(e[1], i * 6)); arr.needsUpdate = true;
    // Unterbrochene Stücke (Flug) werden nicht verbunden
    const idx = this.trail.geometry.index; let n = 0; for (let i = 0; i < l.length - 1; i++) if (l[i][2] && l[i + 1][2]) { const q = i * 2; idx.array.set([q, q + 1, q + 2, q + 1, q + 3, q + 2], n); n += 6; }
    idx.needsUpdate = true; this.trail.geometry.setDrawRange(0, n);
  }

  // ---- Ereignisse und Bild ----

  event(e) {
    this.rider.event(e);
    if (e.type === 'land') { this.spray(Math.min(60, 12 + e.impact / 12), 0, 3, 3); this.shake = Math.max(this.shake, Math.min(0.5, e.impact / 1600)); }
    if (e.type === 'crash' || e.type === 'hit') { this.spray(70, 0, 5, 5); this.shake = 0.8; }
    if (e.type === 'lip') this.spray(16, 0, 2, 4);
  }

  camera(p, dt, running) {
    const g = this.game, r = g.rider, w = g.world, c = this.c, k = rate => 1 - Math.exp(-rate * dt), fast = clamp((r.speed - 300) / 700, 0, 1);
    this.turn += ((running ? 0 : 1) - this.turn) * k(running ? 3.4 : 2.2); if (this.turn < 0.002) this.turn = 0;
    const f = this.turn, D = mix(165, 190, fast) + f * 10, slope = (((w.baseAt(p.x + 300) ?? NaN) - (w.baseAt(p.x - 100) ?? NaN)) / 400);
    if (Number.isFinite(slope)) c.slope += (slope - c.slope) * k(3);
    const base = w.baseAt(p.x + 300) ?? c.base ?? p.y; c.base = base;
    c.z += (p.z - c.z) * k(4.5); c.look += (p.head - c.look) * k(3.2);
    // Höhe: folgt dem Fahrer, im Flug etwas träger, damit man den Sprung spürt
    c.y += (p.y - c.y) * k(r.state === 'air' ? 7 : 13);
    const phi = Math.PI * f, s = p.x - D * Math.cos(phi), z = c.z + D * 0.8 * Math.sin(phi) - c.look * 50 * (1 - f);
    const g0 = w.groundAt(s, clamp(z, -900, 900)) ?? Infinity;
    const y = Math.min(c.y - mix(108, 46, f) - c.slope * D * Math.cos(phi), g0 - 40);
    const [cx, cz] = this.course.place(s, z), ahead = mix(300, 0, f), lz = mix(c.z, p.z, 0.45) + c.look * 90 * (1 - f) + f * 62, [lx, ly] = this.course.place(p.x + ahead, lz);
    c.lookY += (mix(p.y + c.slope * ahead, base, 0.3) - c.lookY) * k(10);
    this.cam.position.set(cx * S, -y * S, cz * S); this.cam.up.set(0, 1, 0);
    this.cam.lookAt(lx * S, -(mix(c.lookY - 14, p.y - 34, f)) * S, ly * S);
    const near = running ? clamp(1 - (r.x - g.avalanche.x - 60) / 420, 0, 1) : 0; this.shake = Math.max(near * 0.22, this.shake - dt * 1.6);
    c.roll += (-g.steer * 0.05 * (1 - f) - c.roll) * k(4);
    this.cam.rotateZ(c.roll + this.shake * 0.03 * Math.sin(this.t * 41)); this.cam.position.y += this.shake * 0.12 * Math.sin(this.t * 53); this.cam.position.x += this.shake * 0.1 * Math.sin(this.t * 47);
    c.fov += (mix(54, 68, fast) + (g.boost > 0 ? 5 : 0) - f * 8 - c.fov) * k(3); this.cam.fov = c.fov; this.cam.updateProjectionMatrix();
    this.dome.position.copy(this.cam.position);
  }

  draw(p, dt, running) {
    const g = this.game, r = g.rider; this.t += dt; this.live = running && !g.over;
    this.terrain.update(p.x); this.scenery(p.x); this.gold(p.x); this.wave(p.x);
    this.rider.update(g, p, this.course, dt, this.t);
    if (running && r.state === 'ground') { const turn = Math.abs(p.head), n = turn * 5 + r.speed / 900 + (Math.abs(r.z) > HALF ? 3 : 0); this.spray(Math.floor(n + Math.random()), -Math.sign(p.head) * turn * 3, 1.2 + turn * 2.4, r.speed * S * 0.35); }
    this.groove(p, r.state === 'ground'); this.powder(dt); this.camera(p, dt, running);
    this.gl.render(this.scene, this.cam);
  }
}
