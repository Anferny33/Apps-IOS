// Bild: Kulisse, Münzen, Lawine, Schneestaub und die Kamera hinter dem Fahrer.
import * as THREE from '../vendor/three.min.js';
import { Terrain, S, AHEAD, CUT, nearOld } from './terrain.js';
import { Rider } from './rider.js';
import { HALF, bank } from './world.js';
import { Light, model, paint, picture, sky, loading } from './look.js';
import { Puffs, Powder, hue } from './effects.js';
import { Powers } from './powers.js';
import { coin, pole, sign, snowman } from './props.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const NEAR = 470, MID = 1040, FRONT = 84; // Entfernung, ab der Bäume einfacher werden; Wolken in der Lawine
const LEVELS = [[2, 2048], [1.75, 2048], [1.5, 1024], [1.25, 1024], [1, 1024], [1, 0]]; // Bildpunkte je Punkt, Feinheit der Schatten
const COLD = hue('#a9e4ff'), WHITE = hue('#ffffff');
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export class View {
  constructor(canvas) {
    const gl = this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog('#ffffff', 34, AHEAD * S * 0.97);
    this.cam = new THREE.PerspectiveCamera(56, 2, 0.15, 900);
    this.light = new Light(this.scene); this.terrain = new Terrain(this.scene); this.rider = new Rider(this.scene);
    const dense = Math.min(window.devicePixelRatio || 1, 2); this.levels = LEVELS.map(([q, s]) => [Math.min(q, dense), s]).filter(([q, s], i, l) => !i || q !== l[i - 1][0] || s !== l[i - 1][1]); this.setLevel(0);
    this.t = 0; this.o = new THREE.Object3D();
    const fir = paint({ map: picture('tanne'), side: THREE.DoubleSide }), stone = paint({ map: picture('fels') }), hut = paint({ map: picture('huette') }, 0.35, true), tint = paint({ vertexColors: true }, 0.6);
    this.trees = [11, 80, 460].map((n, i) => this.many(model(`tanne${i}`), fir, n)); for (const m of this.trees) m.receiveShadow = false;
    this.shade = this.many(model('tanne2'), fir, 110, true); // wirft nur Schatten, gezeichnet werden die feineren Bäume
    this.shade.onBeforeShadow = () => { this.shade.count = this.shades; }; this.shade.onBeforeRender = () => { this.shade.count = 0; };
    this.rocks = this.many(model('fels'), stone, 60, true);
    this.huts = [this.many(model('huette'), hut, 6, true), this.many(model('huette1'), hut, 10)];
    this.signs = this.many(sign(), tint, 16, true); this.snowmen = this.many(snowman(), tint, 10, true); this.poles = this.many(pole(), tint, 64);
    this.coins = this.many(coin(), paint({ vertexColors: true, emissive: '#7a4300' }, 1.6), 160);
    this.front = new Puffs(this.scene, FRONT, { near: 3 }); this.powder = new Powder(this.scene); this.powers = new Powers(this.scene, this.rider);
    this.puffSeed = Array.from({ length: FRONT }, (_, i) => [(i * 0.618) % 1, (i * 0.377) % 1, (i * 0.241) % 1]);
    this.dome = sky(); this.scene.add(this.dome); this.trailInit();
    this.ready = Promise.all(loading);
  }

  /** Figur wechseln; ein Schneewirbel verdeckt den Augenblick des Tauschs. */
  async wear(hero) {
    const old = this.rider.hero; await this.rider.wear(hero);
    if (old && this.rider.hero === hero && old !== hero && this.game) { const c = this.powers.center(); for (let i = 0; i < 7; i++) this.powder.cloud([c.x + Math.random() - 0.5, c.y - 0.7 + Math.random() * 0.9, c.z + Math.random() - 0.5], [(Math.random() - 0.5) * 2, 0.4 + Math.random(), (Math.random() - 0.5) * 2], 0.7 + Math.random() * 0.4, 0.5 + Math.random() * 0.3, 0.85); }
  }

  many(geo, mat, n, cast = false) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.castShadow = cast; m.receiveShadow = true; this.scene.add(m); return m; }

  /** Aufwand senken, wenn das Gerät nicht mitkommt: erst Auflösung, dann feinere Schatten, zuletzt alle Schatten. */
  setLevel(n) { const [q, s] = this.levels[n]; this.quality = q; this.light.detail(s); }

  resize(w, h) {
    this.w = w; this.h = h; this.gl.setPixelRatio(this.quality); this.gl.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.powder.scale.value = this.powers.dust.scale.value = h * this.quality;
  }

  reset(game) {
    this.game = game; this.course = game.course; this.terrain.reset(game.world, this.course); this.rider.reset?.();
    this.window = null; this.turn = this.turn ?? 1; this.shake = 0; this.trailN = 0; this.powder.reset(); this.powers.reset(game); this.cold = 0;
    this.c = { z: 0, y: game.rider.y, slope: 0.3, lookY: game.rider.y, fov: 56, roll: 0, look: 0 };
  }

  // ---- Kulisse ----

  put(x, y, z, yaw = 0, s = 1) {
    const [px, pz] = this.course.place(x, z), o = this.o;
    o.position.set(px * S, -y * S, pz * S); o.rotation.set(0, yaw, 0); o.scale.setScalar(s); o.updateMatrix(); return o.matrix;
  }

  /** Bäume und Felsen stehen fest; ihre Lage wird nur neu geschrieben, wenn sich der Ausschnitt ändert. */
  scenery(x) {
    const w = this.game.world, from = x - 420, to = x + AHEAD, key = `${Math.floor(x / 100)}/${w.decor.length}/${w.rocks.reduce((n, k) => n + (k.hit ? 1 : 0), 0)}`;
    if (key === this.window) return;
    this.window = key;
    const all = [...this.trees, this.shade, ...this.huts, this.signs, this.snowmen, this.rocks, this.poles]; for (const m of all) m.count = 0;
    const set = (m, mat) => { if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, mat); };
    const tree = (tx, y, z, size) => { const d = Math.hypot(tx - x, z * 0.8), lod = d < NEAR && tx > x - 260 && this.trees[0].count < 11 ? 0 : d < MID ? 1 : 2, m = this.put(tx, y + 15 * size, z, tx * 1.7, 5.6 * size); set(this.trees[lod], m); if (d < 2100) set(this.shade, m); };
    for (const d of w.decor) {
      if (d.x < from) continue; if (d.x > to) break;
      if (d.kind === 'pine') tree(d.x, d.y, d.z, d.size);
      else if (d.kind === 'warning') set(this.signs, this.put(d.x, d.y, d.z, -this.course.at(d.x).th));
      else if (d.kind === 'cabin') set(this.huts[d.x - x < 2000 ? 0 : 1], this.put(d.x, d.y + 9, d.z, -this.course.at(d.x).th - Math.sign(d.z) * 0.9, 5.4));
      else if (d.kind === 'snowman') set(this.snowmen, this.put(d.x, d.y + 4, d.z, -this.course.at(d.x).th - Math.sign(d.z) * 0.6, 0.85 + d.size * 0.2));
      else set(this.rocks, this.put(d.x, d.y + 12, d.z, d.x, 2.2 * d.size));
    }
    // Wald auf den Hügeln weiter draußen, nur fürs Auge
    for (let i = Math.ceil(from / 26); i * 26 < to; i++) { const a = hash(i), z = (hash(i + 0.3) < 0.42 ? -1 : 1) * (930 + 1100 * a ** 0.8), tx = i * 26 + hash(i + 0.7) * 24, y = w.baseAt(tx); if (y != null && Math.sin(tx * 0.0031 + Math.sign(z)) + a * 1.1 > -0.1) tree(tx, y - bank(tx, z), z, 0.8 + hash(i + 0.5) * 0.9); }
    for (const k of w.rocks) if (!k.hit && k.x > from && k.x < to) set(this.rocks, this.put(k.x, k.y + 5, k.z, k.x, 1.28 * k.size));
    for (let s = Math.ceil(from / 220) * 220; s < x + 4200; s += 220) for (const z of [-HALF - 8, HALF + 8]) { const y = w.groundAt(s, z); if (y != null) set(this.poles, this.put(s, y, z)); }
    for (const m of all) m.instanceMatrix.needsUpdate = true;
    this.shades = this.shade.count;
  }

  /** Münzen drehen sich; verpasste verschwinden, bevor sie vor der Linse hängen. */
  gold(x) {
    let n = 0;
    for (const c of this.game.world.coins) { if (c.taken || c.x < x - 30) continue; if (c.x > x + 3600 || n >= 160) break; this.coins.setMatrixAt(n++, this.put(c.x, c.y, c.z, this.t * 3 + c.x * 0.01)); }
    this.coins.count = n; this.coins.instanceMatrix.needsUpdate = true;
  }

  /** Lawine: rollende Wolkenfront über die ganze Breite. */
  wave(x) {
    const a = this.game.avalanche.x, w = this.game.world, f = this.front, tint = this.cold > 0.01 ? WHITE.map((c, i) => c + (COLD[i] - c) * this.cold) : WHITE; f.begin();
    if (x - a < 1700) this.puffSeed.forEach(([u, v, q], i) => {
      const roll = (this.t * (0.34 + q * 0.4) + v) % 1, side = this.live && x - a < 520, s = a - 190 + roll * (side ? 350 : 210), hump = Math.sin(roll * Math.PI);
      let z = (u - 0.5) * 1150;
      // Solange man noch fährt, bleibt der Blick frei: Was die Kamera überholt, rollt links und rechts vorbei
      if (side && s > x - 330) z = this.c.z + (u < 0.5 ? -1 : 1) * (135 + Math.max(0, s - x + 170) * 0.95 + Math.abs(u - 0.5) * 300);
      const g = w.groundAt(s, z) ?? w.baseAt(s) ?? this.lastWave ?? 0, size = 2.6 + q * 3.4 + hump * 1.8; this.lastWave = g;
      const [px, pz] = this.course.place(s, z);
      f.add(px * S, -g * S + size * 0.35 + hump * (2.2 + q * 4.2), pz * S, size, i % 4, i + this.t * (0.5 + q) * (i % 2 ? 1 : -1), Math.min(1, roll * 6, (1 - roll) * 5) * 0.96, 0.94 + v * 0.1, tint);
    });
    f.flush(this.cam);
  }

  // ---- Schneestaub und Spur ----

  /** n Flocken und m Wolken an der Kante des Boards; `side` quer, `up` hoch, `back` nach vorn mitgerissen. */
  spray(n, side, up, back, m = 0, big = 1) {
    const b = this.rider.root.position, th = this.course.at(this.game.rider.x).th + this.game.rider.head, c = Math.cos(th), s = Math.sin(th), r = () => Math.random() - 0.5;
    const dir = (lat, y, fwd) => [c * lat + s * fwd, y, s * lat - c * fwd], from = (lat, y, fwd) => { const d = dir(lat, y, fwd); return [b.x + d[0], b.y + d[1], b.z + d[2]]; };
    for (let k = 0; k < n; k++) this.powder.flake(from(r() * 0.8 + Math.sign(side) * 0.15, 0.1, -0.2 + r()), dir(side * (0.5 + Math.random() * 1.3) + r() * 1.8, up * (0.5 + Math.random() * 1.2), back * (0.4 + Math.random() * 0.6)), 0.05 + Math.random() ** 3 * 0.16, 0.45 + Math.random() * 0.5);
    const away = Math.min(1, Math.abs(side) / 2) * Math.sign(side); // in Kurven neben der Figur aufwirbeln, nicht davor
    for (let k = 0; k < m; k++) { const size = (0.4 + Math.random() * 0.5) * big; this.powder.cloud(from(away * (0.25 + size * 0.55) + r() * 0.4, 0.05, -0.5 - r() * 0.4), dir(side * (0.6 + Math.random() * 0.8) + r() * (1 - Math.abs(away) * 0.6), up * (0.12 + Math.random() * 0.4), back * (0.35 + Math.random() * 0.4)), size, 0.55 + Math.random() * 0.5, 0.74); }
  }

  trailInit() {
    this.trailMax = 170; this.trailN = 0; this.trailPts = [];
    const n = CUT.length, g = new THREE.BufferGeometry(), at = (name, k) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(this.trailMax * n * k), k));
    at('position', 3); at('normal', 3); at('uv', 2); at('color', 3); g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.trailMax * (n - 1) * 6), 1)); g.setDrawRange(0, 0);
    this.trail = new THREE.Mesh(g, this.terrain.over); this.trail.receiveShadow = true;
    this.trail.frustumCulled = false; this.trail.renderOrder = 1; this.scene.add(this.trail);
  }

  /** Eigene Spur: gleiche Rille wie die alten Spuren, in der Kurve breiter. */
  groove(p, ground) {
    if (!this.trailN) this.trailPts = [];
    const l = this.trailPts, last = l.at(-1), n = CUT.length, a = this.trail.geometry.attributes; this.trailN = 1;
    if (last && p.x - last.x < 11) return;
    if (ground || last?.on) {
      const b = { pos: [], nor: [], uv: [], col: [], add(q, m, u, v, c) { this.pos.push(...q); this.nor.push(...m); this.uv.push(u * S, v * S); this.col.push(c.r, c.g, c.b); } };
      this.terrain.cut(b, p.x, p.z, p.head, 1.15 + Math.abs(p.head) * 0.7);
      l.push({ x: p.x, on: ground, lift: nearOld(p.x, p.z) * 0.08, ...b }); if (l.length > this.trailMax) l.shift();
    }
    l.forEach((e, i) => { a.position.array.set(e.pos, i * n * 3); a.normal.array.set(e.nor, i * n * 3); a.uv.array.set(e.uv, i * n * 2); a.color.array.set(e.col, i * n * 3); });
    // Hinter dem Board wächst die Spur erst zu voller Höhe an, sonst verdeckt sie es
    l.forEach((e, i) => { const flat = 1 - Math.max(0, Math.min(1, (p.x - e.x - 20) / 40)); if (flat) for (let j = 0; j < n; j++) a.position.array[(i * n + j) * 3 + 1] -= CUT[j][1] * S * flat; });
    // Über alten Spuren liegt die eigene obenauf; direkt unter dem Board bleibt sie flach
    l.forEach((e, i) => { const up = e.lift * Math.min(1, (l.length - 1 - i) / 5); if (up) for (let j = 0; j < n; j++) a.position.array[(i * n + j) * 3 + 1] += up; });
    for (const k of ['position', 'normal', 'uv', 'color']) a[k].needsUpdate = true;
    // Unterbrochene Stücke (Flug) werden nicht verbunden
    const idx = this.trail.geometry.index; let m = 0;
    for (let i = 0; i < l.length - 1; i++) if (l[i].on && l[i + 1].on) for (let j = 0; j < n - 1; j++) { const q = i * n + j; idx.array.set([q, q + 1, q + n, q + 1, q + n + 1, q + n], m); m += 6; }
    idx.needsUpdate = true; this.trail.geometry.setDrawRange(0, m);
  }

  // ---- Ereignisse und Bild ----

  event(e) {
    this.rider.event(e); this.shake = Math.max(this.shake, this.powers.event(e));
    if (e.type === 'land') { const k = Math.min(1, e.impact / 700); this.spray(12 + k * 50, 0, 2 + k * 2.5, 6, 3 + k * 9, 0.8 + k * 0.7); this.shake = Math.max(this.shake, Math.min(0.5, e.impact / 1600)); }
    if (e.type === 'crash' || e.type === 'hit') { this.spray(80, 0, 5, 6, 16, 1.7); this.shake = 0.8; }
    if (e.type === 'lip') this.spray(18, 0, 2, 8, 3, 0.8);
  }

  camera(p, dt, running) {
    const g = this.game, r = g.rider, w = g.world, c = this.c, k = rate => 1 - Math.exp(-rate * dt), fast = clamp((r.speed - 300) / 700, 0, 1);
    this.turn += ((running ? 0 : 1) - this.turn) * k(running ? 3.4 : 2.2); if (this.turn < 0.002) this.turn = 0;
    const f = this.turn, wing = this.powers.open, high = this.powers.high, D = mix(132, 160, fast) - f * 6 + wing * 100 + high * 18, slope = (((w.baseAt(p.x + 300) ?? NaN) - (w.baseAt(p.x - 100) ?? NaN)) / 400);
    if (Number.isFinite(slope)) c.slope += (slope - c.slope) * k(3);
    const base = w.baseAt(p.x + 300) ?? c.base ?? p.y; c.base = base;
    c.z += (p.z - c.z) * k(4.5); c.look += (p.head - c.look) * k(3.2);
    // Höhe: folgt dem Fahrer, im Flug etwas träger, damit man den Sprung spürt
    c.y += (p.y - c.y) * k(r.state === 'air' ? 7 : 13);
    const phi = Math.PI * f, s = p.x - D * Math.cos(phi), z = c.z + D * 0.8 * Math.sin(phi) - c.look * 18 * (1 - f);
    const g0 = w.groundAt(s, clamp(z, -900, 900)) ?? Infinity;
    const y = Math.min(c.y - mix(mix(92, 22, wing), 40, f) - c.slope * D * Math.cos(phi), g0 - 40);
    const [cx, cz] = this.course.place(s, z), ahead = mix(300, 0, f), lz = mix(c.z, p.z, 0.45) + c.look * 40 * (1 - f) + f * 50, [lx, ly] = this.course.place(p.x + ahead, lz);
    c.lookY += (mix(p.y + c.slope * ahead, base, 0.3) - c.lookY) * k(10);
    this.cam.position.set(cx * S, -y * S, cz * S); this.cam.up.set(0, 1, 0);
    this.cam.lookAt(lx * S, -(mix(c.lookY - 14 - wing * 40, p.y - 34, f)) * S, ly * S);
    const near = running ? clamp(1 - (r.x - g.avalanche.x - 60) / 420, 0, 1) : 0; this.shake = Math.max(near * 0.22, this.shake - dt * 1.6);
    c.roll += (-g.steer * 0.025 * (1 - f) - c.roll) * k(4);
    this.cam.rotateZ(c.roll + this.shake * 0.03 * Math.sin(this.t * 41)); this.cam.position.y += this.shake * 0.12 * Math.sin(this.t * 53); this.cam.position.x += this.shake * 0.1 * Math.sin(this.t * 47);
    c.fov += (mix(54, 68, fast) + (g.boost > 0 ? 5 : 0) + this.powers.push * 9 + wing * 4 - f * 8 - c.fov) * k(3); this.cam.fov = c.fov; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    this.dome.position.copy(this.cam.position);
    const [fx, fz] = this.course.place(p.x + mix(760, 200, f), p.z * 0.5); this.light.follow(fx * S, -(w.baseAt(p.x + mix(760, 200, f)) ?? base) * S, fz * S);
  }

  draw(p, dt, running) {
    const g = this.game, r = g.rider; this.t += dt; this.live = running && !g.over; this.light.time(p.x * S);
    this.terrain.update(p.x); this.scenery(p.x); this.gold(p.x);
    this.rider.update(g, p, this.course, dt, this.t, running);
    if (running && dt && r.state === 'ground') { const turn = Math.abs(p.head), deep = Math.abs(r.z) > HALF ? 1 : 0, chance = v => Math.floor(v * dt * 60 + Math.random()); this.spray(chance(turn * 6 + r.speed / 900 + deep * 3), -Math.sign(p.head) * turn * 3.4, 1.1 + turn * 2.6, r.speed * S * 0.55, chance(turn * 1.5 + r.speed / 4200 + deep * 0.6), 0.65 + turn * 0.8 + deep * 0.4); }
    this.groove(p, r.state === 'ground'); this.terrain.grow(dt); this.camera(p, dt, running); this.powder.update(dt, this.cam);
    this.cold += ((running && g.active?.kind === 'eis' ? 1 : 0) - this.cold) * (1 - Math.exp(-3 * dt)); this.powers.update(dt, p, running, this.cam); this.wave(p.x);
    if (!this.warmed) { const { metal, wood, flag, glass } = this.terrain; this.warmed = true; this.powers.warm(this.gl, this.cam, [metal, wood, flag, glass]); }
    this.gl.render(this.scene, this.cam);
  }
}
