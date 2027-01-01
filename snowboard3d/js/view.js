// Bild: Berg, Dinge am Weg, Münzen, Lawine, Schneestaub und die Kamera hinter dem Fahrer.
import * as THREE from '../vendor/three.min.js';
import { WATCH } from './game.js';
import { Terrain, S, AHEAD, CUT } from './terrain.js';
import { Rider } from './rider.js';
import { RING, STRIP, TUBE } from './world.js';
import { LOOK, Light, Peaks, model, paint, picture, sky, cloudSea, loading } from './look.js';
import { Puffs, Powder, Gale, Rush, hue } from './effects.js';
import { Powers } from './powers.js';
import { Mounts } from './mounts.js';
import { coin, cross, gate, pole, serac, sign, snowman } from './props.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const NEAR = 430, MID = 720, FRONT = 130; // Entfernung, ab der Bäume einfacher werden; Wolken in der Lawine
const LEVELS = [[2, 2048, 1], [1.75, 2048, 1], [1.5, 1024, 1], [1.25, 1024, 1], [1, 1024, 0], [1, 0, 0]]; // Bildpunkte je Punkt, Feinheit der Schatten, Tempo-Unschärfe
const PEEK = WATCH, STILL = matchMedia('(prefers-reduced-motion: reduce)'); // Blick zurück auf die Lawine; weniger Bewegung, wenn das Gerät darum bittet
const COLD = hue('#a9e4ff'), WHITE = hue('#ffffff');
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), BACK = V(0, 0, 1);

export class View {
  constructor(canvas) {
    const gl = this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.info.autoReset = false;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog('#ffffff', 60, 760);
    this.cam = new THREE.PerspectiveCamera(56, 2, 0.3, 4200);
    this.light = new Light(this.scene); this.terrain = new Terrain(this.scene); this.place = this.terrain.place; this.rider = new Rider(this.scene, this.place);
    const dense = Math.min(window.devicePixelRatio || 1, 2); this.levels = LEVELS.map(([q, ...l]) => [Math.min(q, dense), ...l]).filter((l, i, all) => !i || l.some((v, k) => v !== all[i - 1][k])); this.rush = new Rush(); this.setLevel(0);
    this.t = 0; this.o = new THREE.Object3D(); this.q = new THREE.Quaternion();
    const fir = paint({ map: picture('tanne'), side: THREE.DoubleSide }), stone = paint({ map: picture('fels') }), hut = paint({ map: picture('huette') }, 0.35, true), tint = paint({ vertexColors: true }, 0.6), cloth = paint({ vertexColors: true, side: THREE.DoubleSide }, 0.5, false, 0.12, true);
    this.trees = [11, 80, 380].map((n, i) => this.many(model(`tanne${i}`), fir, n)); for (const m of this.trees) m.receiveShadow = false;
    this.shade = this.many(model('tanne2'), fir, 110, true); // wirft nur Schatten, gezeichnet werden die feineren Bäume
    this.shade.onBeforeShadow = () => { this.shade.count = this.shades; }; this.shade.onBeforeRender = () => { this.shade.count = 0; };
    this.rocks = this.many(model('fels'), stone, 60, true); this.stones = this.many(this.rocks.geometry, stone, 60); /* ferne Felsen ohne Schatten */ this.ice = this.many(serac(), this.terrain.snow, 60, true);
    this.huts = [this.many(model('huette'), hut, 6, true), this.many(model('huette1'), hut, 10, true)];
    this.signs = this.many(sign(), tint, 16, true); this.snowmen = this.many(snowman(), tint, 10, true); this.poles = this.many(pole(), tint, 90, true);
    this.gates = this.many(gate(92 * S), cloth, 14, true); this.top = this.many(cross(), cloth, 1, true);
    const gold = paint({ vertexColors: true, emissive: '#8a4d00' }, 1.6); this.coins = [this.many(coin(), gold, 60), this.many(coin(false), gold, 150)];
    this.front = new Puffs(this.scene, FRONT, { near: 3 }); this.powder = new Powder(this.scene); this.powers = new Powers(this.scene, this.rider, this.place); this.gale = new Gale(this.scene); this.mounts = new Mounts(this.scene, this.rider, this.place);
    this.puffSeed = Array.from({ length: FRONT }, (_, i) => [(i * 0.618) % 1, (i * 0.377) % 1, (i * 0.241) % 1]);
    this.dome = sky(); this.sea = cloudSea(); this.scene.add(this.dome, this.sea); this.peaks = new Peaks(this.scene); this.trailInit();
    this.ready = Promise.all(loading);
  }

  /** Figur wechseln; ein Schneewirbel verdeckt den Augenblick des Tauschs. */
  async wear(hero) {
    const old = this.rider.hero; await this.rider.wear(hero);
    if (old && this.rider.hero === hero && old !== hero && this.game) { const c = this.powers.center(); for (let i = 0; i < 7; i++) this.powder.cloud([c.x + Math.random() - 0.5, c.y - 0.7 + Math.random() * 0.9, c.z + Math.random() - 0.5], [(Math.random() - 0.5) * 2, 0.4 + Math.random(), (Math.random() - 0.5) * 2], 0.7 + Math.random() * 0.4, 0.5 + Math.random() * 0.3, 0.85); }
  }

  many(geo, mat, n, cast = false) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.castShadow = cast; m.receiveShadow = true; this.scene.add(m); return m; }

  /** Aufwand senken, wenn das Gerät nicht mitkommt: erst Auflösung, dann feinere Schatten, zuletzt Unschärfe und alle Schatten. */
  setLevel(n) { const [q, s, blur] = this.levels[n]; this.quality = q; this.blur = blur; this.light.detail(s); }

  resize(w, h) {
    this.w = w; this.h = h; this.gl.setPixelRatio(this.quality); this.gl.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.powder.scale.value = this.powers.dust.scale.value = h * this.quality;
  }

  reset(game) {
    this.game = game; this.course = game.course; this.terrain.reset(game.world, this.course); this.rider.reset?.();
    this.window = null; this.turn = this.turn ?? 1; this.shake = 0; this.trailN = 0; this.powder.reset(); this.powers.reset(game); this.mounts.reset(game); this.cold = 0; this.peek = 0; this.lastZ = game.rider.z; this.hold = null;
    this.c = { z: 0, y: game.rider.y, slope: 0.4, lookY: game.rider.y, fov: 56, roll: 0, look: 0, sea: null, tube: 0, lift: 0 };
  }

  // ---- Kulisse ----

  /** Lage eines Dings auf dem Gelände: y in Spielmaßen, `yaw` gegenüber der Piste; im Tunnel steht es auf der Wand. */
  put(x, y, z, yaw = 0, s = 1) {
    const o = this.o; o.position.set(...this.place.at(x, y, z)); o.quaternion.setFromAxisAngle(UP, -this.course.at(x).th);
    const roll = this.place.curl(x, z); if (roll) o.quaternion.multiply(this.q.setFromAxisAngle(BACK, roll));
    if (yaw) o.quaternion.multiply(this.q.setFromAxisAngle(UP, yaw)); o.scale.setScalar(s); o.updateMatrix(); return o.matrix;
  }

  /** Was am Weg steht, bleibt stehen; die Lage wird nur neu geschrieben, wenn sich der Ausschnitt ändert. */
  scenery(x) {
    const w = this.game.world, from = x - 700, to = x + AHEAD * 0.82, key = `${Math.floor(x / 120)}/${w.decor.length}/${w.rocks.reduce((n, k) => n + (k.hit ? 1 : 0), 0)}`;
    if (key === this.window) return;
    this.window = key;
    const all = [...this.trees, this.shade, ...this.huts, this.signs, this.snowmen, this.rocks, this.stones, this.ice, this.poles, this.gates, this.top]; for (const m of all) m.count = 0;
    const set = (m, mat) => { if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, mat); };
    const tree = (tx, y, z, size) => { const d = Math.hypot(tx - x, z * 0.8), lod = d < NEAR && tx > x - 260 && this.trees[0].count < 4 ? 0 : d < MID ? 1 : 2, m = this.put(tx, y + 15 * size, z, tx * 1.7, 5.6 * size); set(this.trees[lod], m); if (tx > x - 500 && tx < x + 1750) set(this.shade, m); };
    const block = (k, size, sink) => set(k.ice || k.kind === 'serac' ? this.ice : k.x < x + 1750 ? this.rocks : this.stones, k.ice || k.kind === 'serac' ? this.put(k.x, k.y + sink * 0.4, k.z, k.x * 0.7, size * 0.95) : this.put(k.x, k.y + sink, k.z, k.x, size));
    for (const k of w.rocks) if (!k.hit && k.x > from && k.x < to) block(k, 1.28 * k.size, 5);
    for (const d of w.decor) {
      if (d.x < from && d.kind !== 'cross') continue; if (d.x > to) break;
      if (d.kind === 'pine') tree(d.x, d.y, d.z, d.size);
      else if (d.kind === 'cross') set(this.top, this.put(d.x, d.y, d.z, 0.45, 1));
      else if (d.kind === 'warning') set(this.signs, this.put(d.x, d.y, d.z));
      else if (d.kind === 'cabin') set(this.huts[d.x > x - 200 && d.x < x + 1100 && !this.huts[0].count ? 0 : 1], this.put(d.x, d.y + 9, d.z, -Math.sign(d.z) * 0.9, 5.4));
      else if (d.kind === 'snowman') set(this.snowmen, this.put(d.x, d.y + 4, d.z, -Math.sign(d.z) * 0.6, 0.85 + d.size * 0.2));
      else block(d, 2.3 * d.size, 12);
    }
    for (const g of w.gates) if (g.x > from && g.x < to) set(this.gates, this.put(g.x, w.groundAt(g.x, g.z) ?? 0, g.z));
    // Stangen nur dort, wo es hinuntergeht: bis hierher und nicht weiter
    for (let s = Math.ceil(from / 250) * 250; s < x + 5200; s += 250) for (const e of [-1, 1]) if (w.drops(s, e)) { const z = e * (w.half(s) + 6), y = w.groundAt(s, z); if (y != null && s > -200) set(this.poles, this.put(s, y, z)); }
    for (const m of all) { m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0; }
    this.shades = this.shade.count;
  }

  /** Münzen drehen sich; verpasste verschwinden, bevor sie vor der Linse hängen. */
  gold(x) {
    const [near, far] = this.coins; near.count = far.count = 0;
    for (const c of this.game.world.coins) { if (c.taken || c.x < x - 30) continue; if (c.x > x + 3600 || near.count + far.count >= 150) break; const m = c.x < x + 620 && near.count < 60 ? near : far; m.setMatrixAt(m.count++, this.put(c.x, c.y, c.z, this.t * 3 + c.x * 0.01)); }
    for (const m of this.coins) { m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0; }
  }

  /** Lawine: eine hoch aufgetürmte, rollende Wolkenwand mit fliegenden Brocken. */
  wave(p, dt) {
    const A = this.game.avalanche, a = A.x, w = this.game.world, f = this.front, x = p.x, tint = this.cold > 0.01 ? WHITE.map((c, i) => c + (COLD[i] - c) * this.cold) : WHITE; f.begin();
    const born = A.loose ? clamp((this.game.time - A.since) / 1.3, 0.1, 1) : 0;
    if (born && x - a < 2100) this.puffSeed.forEach(([u, v, q], i) => {
      const layer = i % 3, roll = (this.t * (0.30 + q * 0.34) + v) % 1, side = this.live && x - a < 620, back = layer === 2 ? 330 : layer ? 190 : 60, s = a - back - 90 + roll * (side ? 340 : 230), hump = Math.sin(roll * Math.PI), tube = w.roll(s);
      let z = (u - 0.5) * mix(1700 - layer * 260, RING * 0.96, tube);
      // Solange man noch fährt, bleibt der Blick frei: Was die Kamera überholt, rollt links und rechts vorbei
      if (side && s > x - 380 && tube < 0.5) z = this.c.z + (u < 0.5 ? -1 : 1) * (150 + Math.max(0, s - x + 220) * 0.95 + Math.abs(u - 0.5) * 300); else if (side && s > x - 300) return;
      const size = (3.4 + q * 3.8 + hump * 2.4 + layer * 3.0) * (0.35 + 0.65 * born) * (1 - tube * 0.6), lift = (size * 0.35 + hump * (1.6 + q * 3.2) + layer * (5.6 + v * 5.4) * (1 - tube) * born), base = w.levelAt(s, z), g = base == null ? this.lastWave ?? 0 : base - clamp(w.side(s, z, false), -190, 900); this.lastWave = g;
      const [px, py, pz] = this.place.at(s, g - lift / S, z);
      f.add(px, py, pz, size, i % 4, i + this.t * (0.5 + q) * (i % 2 ? 1 : -1), Math.min(1, roll * 6, (1 - roll) * 5) * 0.97, 0.80 + 0.20 * hump + layer * 0.04 + v * 0.06, tint);
    });
    f.flush(this.cam);
    if (born && dt && x - a < 1900 && Math.random() < dt * (this.peek > 0 ? 26 : 9)) { const z = (Math.random() - 0.5) * 620, y = w.groundAt(a + 30, z), th = this.course.at(a).th; if (y != null && !w.roll(a)) this.powers.debris(V(...this.place.at(a + 30, y - 40 - Math.random() * 130, z)), th, A.speed * S); }
  }

  // ---- Schneestaub und Spur ----

  /** n Flocken und m Wolken an der Kante des Boards; `side` quer, `up` hoch, `back` nach vorn mitgerissen. */
  spray(n, side, up, back, m = 0, big = 1) {
    const b = this.rider.root.position, { right: R, up: U, fwd: F } = this.rider.axes, r = () => Math.random() - 0.5;
    const dir = (lat, y, fwd) => [R.x * lat + U.x * y + F.x * fwd, R.y * lat + U.y * y + F.y * fwd, R.z * lat + U.z * y + F.z * fwd], from = (lat, y, fwd) => { const d = dir(lat, y, fwd); return [b.x + d[0], b.y + d[1], b.z + d[2]]; };
    for (let k = 0; k < n; k++) this.powder.flake(from(r() * 0.8 + Math.sign(side) * 0.15, 0.1, -0.2 + r()), dir(side * (0.5 + Math.random() * 1.3) + r() * 1.8, up * (0.5 + Math.random() * 1.2), back * (0.4 + Math.random() * 0.6)), 0.05 + Math.random() ** 3 * 0.16, 0.45 + Math.random() * 0.5);
    const away = Math.min(1, Math.abs(side) / 2) * Math.sign(side); // in Kurven neben der Figur aufwirbeln, nicht davor
    for (let k = 0; k < m; k++) { const size = (0.4 + Math.random() * 0.5) * big; this.powder.cloud(from(away * (0.25 + size * 0.55) + r() * 0.4, 0.05, -0.5 - r() * 0.4), dir(side * (0.6 + Math.random() * 0.8) + r() * (1 - Math.abs(away) * 0.6), up * (0.12 + Math.random() * 0.4), back * (0.35 + Math.random() * 0.4)), size, 0.55 + Math.random() * 0.5, 0.74); }
  }

  trailInit() {
    this.trailMax = 190; this.trailN = 0; this.trailPts = [];
    const n = CUT.length, g = new THREE.BufferGeometry();
    for (const [name, k] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['kind', 3]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(this.trailMax * n * k), k));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.trailMax * (n - 1) * 6), 1)); g.setDrawRange(0, 0);
    this.trail = new THREE.Mesh(g, this.terrain.over); this.trail.receiveShadow = true;
    this.trail.frustumCulled = false; this.trail.renderOrder = 1; this.scene.add(this.trail);
  }

  /** Eigene Spur im Schnee, in der Kurve breiter; der Yeti hinterlässt Tritte, Schneemobil und Ente eine breite Bahn. */
  groove(p, ground) {
    if (!this.trailN) this.trailPts = [];
    const l = this.trailPts, last = l.at(-1), n = CUT.length, a = this.trail.geometry.attributes; this.trailN = 1;
    if (last && p.x - last.x < 11) return;
    const ride = this.game.rider.mount, step = Math.floor(p.x / 52), paw = ride === 'yeti'; if (paw) ground = ground && p.x % 52 < 30;
    if (ground || last?.on) {
      const b = { pos: [], nor: [], uv: [], col: [], kind: [], add(q, m, u, v, c, k) { this.pos.push(...q); this.nor.push(...m); this.uv.push(u * S, v * S); this.col.push(c.r, c.g, c.b); this.kind.push(...k); } };
      this.terrain.cut(b, p.x, p.z + (paw ? (step % 2 ? 9 : -9) : 0), p.head, paw ? 0.95 : (ride === 'snowmobile' ? 1.9 : ride === 'duck' ? 1.6 : 1.15) + Math.abs(p.head) * 0.7);
      l.push({ x: p.x, on: ground, n: b.nor.slice(0, 3), ...b }); if (l.length > this.trailMax) l.shift();
    }
    l.forEach((e, i) => { a.position.array.set(e.pos, i * n * 3); a.normal.array.set(e.nor, i * n * 3); a.uv.array.set(e.uv, i * n * 2); a.color.array.set(e.col, i * n * 3); a.kind.array.set(e.kind, i * n * 3); });
    // Hinter dem Board wächst die Spur erst zu voller Höhe an, sonst verdeckt sie es
    l.forEach((e, i) => { const flat = 1 - clamp((p.x - e.x - 20) / 40, 0, 1); if (flat) for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) a.position.array[(i * n + j) * 3 + k] -= e.n[k] * CUT[j][1] * S * flat; });
    for (const k of ['position', 'normal', 'uv', 'color', 'kind']) a[k].needsUpdate = true;
    // Unterbrochene Stücke (Flug) werden nicht verbunden
    const idx = this.trail.geometry.index; let m = 0;
    for (let i = 0; i < l.length - 1; i++) if (l[i].on && l[i + 1].on) for (let j = 0; j < n - 1; j++) { const q = i * n + j; idx.array.set([q, q + 1, q + n, q + 1, q + n + 1, q + n], m); m += 6; }
    idx.needsUpdate = true; this.trail.geometry.setDrawRange(0, m);
  }

  // ---- Ereignisse und Bild ----

  event(e) {
    this.rider.event(e); this.shake = Math.max(this.shake, this.powers.event(e)); this.mounts.event(e, this.powers);
    if (e.type === 'land') { const k = Math.min(1, e.impact / 700); this.spray(12 + k * 50, 0, 2 + k * 2.5, 6, 3 + k * 9, 0.8 + k * 0.7); this.shake = Math.max(this.shake, Math.min(0.5, e.impact / 1600)); }
    if (e.type === 'crash' || e.type === 'hit') { this.spray(80, 0, 5, 6, 16, 1.7); this.shake = 0.8; }
    if (e.type === 'lip') this.spray(18, 0, 2, 8, 3, 0.8);
    if (e.type === 'avalanche') { if (STILL.matches) this.game.avalanche.since = -9; else this.peek = PEEK; this.shake = 0.9; }
    if (e.type === 'gate') this.powers.burst(this.powers.center(), 22, 5, [hue('#ffc531', 1), hue('#ff6a8a', 1), hue('#8fe6ff', 1)], { size: 0.16, life: 0.7, fall: 3 });
    if (e.type === 'loop') { const c = this.powers.center(); this.powers.burst(c, 30, 6, [hue('#bff2ff', 2), hue('#ffffff', 2)], { size: 0.22, life: 0.8, fall: 1 }); }
  }

  camera(p, dt, running) {
    const g = this.game, r = g.rider, w = g.world, c = this.c, pl = this.place, k = rate => 1 - Math.exp(-rate * dt), fast = clamp((r.speed - 330) / 720, 0, 1);
    this.turn += ((running ? 0 : 1) - this.turn) * k(running ? 3.0 : 2.2); if (this.turn < 0.002) this.turn = 0;
    this.peek = g.over ? 0 : Math.max(0, this.peek - dt); const peek = smooth((PEEK - this.peek) / 0.45) * smooth(this.peek / 0.55);
    const f = Math.max(this.turn, peek), wing = Math.max(this.powers.open, this.mounts.fly), high = this.powers.high, big = this.mounts.big, D = mix(140, 200, fast) - this.turn * 2 + peek * 24 + wing * 100 + high * 18 + big * 42, slope = ((w.baseAt(p.x + 300) ?? NaN) - (w.baseAt(p.x - 100) ?? NaN)) / 400;
    if (Number.isFinite(slope)) c.slope += (slope - c.slope) * k(4);
    const base = pl.base(p.x), jump = p.z - this.lastZ; if (Math.abs(jump) > STRIP) c.z += Math.sign(jump) * RING; this.lastZ = p.z;
    c.z += (p.z - c.z) * k(5); c.look += (p.head - c.look) * k(3.2);
    // Höhe: folgt dem Fahrer, im Flug etwas träger, damit man den Sprung spürt
    c.y += (p.y - c.y) * k(r.state === 'air' ? 8 : 14);
    // Offene Piste: schräg hinter dem Fahrer. Im Menü und beim Blick auf die Lawine schwenkt sie nach vorn.
    const phi = Math.PI * mix(0, mix(1, 0.78, this.turn), f), s = p.x - D * Math.cos(phi), z = c.z + D * 0.85 * Math.sin(phi) - c.look * 22 * (1 - f);
    const floor = (w.levelAt(s, z) ?? pl.base(s)) - w.side(s, clamp(z, -1400, 1400), false); let y = Math.min(c.y - mix(mix(66, 76, fast) - wing * 60 + big * 26, mix(30, 62, this.turn), f) - c.slope * D * Math.cos(phi), floor - 30);
    // Steht eine Schanze oder eine Kuppe zwischen Kamera und Figur, steigt die Kamera darüber
    let over = 0; if (running && f < 0.5 && !w.roll(p.x)) for (let t = 0.1; t < 0.9; t += 0.1) { const top = w.groundAt(s + (p.x - s) * t, z + (p.z - z) * t); if (top != null) over = Math.max(over, y - (top - 16 - (p.y - 20) * t) / (1 - t)); }
    c.lift += (Math.min(over, 260) - c.lift) * k(over > c.lift ? 14 : 2.5); y -= c.lift;
    const ahead = 320 * (1 - f), pos = V(...pl.at(s, y, z)), roll0 = w.roll(s); if (roll0) { const q = this.course.at(s); pos.set((q.x + Math.cos(q.th) * z * (1 - roll0)) * S, -y * S, (q.z + Math.sin(q.th) * z * (1 - roll0)) * S); }
    c.lookY += (mix(p.y, base, 0.25) + c.slope * ahead * 0.66 - c.lookY) * k(11);
    const [lx, lz] = this.course.place(p.x + ahead, mix(c.z, p.z, 0.45) + c.look * 50 * (1 - f)), look = V(lx * S, -(mix(c.lookY - 40 - wing * 40, p.y - 34 - peek * 62, f)) * S, lz * S);
    // Im Tunnel schwebt sie nahe der Achse, der Fahrer kreist um sie herum
    const want = smooth((w.roll(p.x - 60) - 0.35) / 0.5); c.tube += (want - c.tube) * k(6); let tilt = 0;
    if (c.tube > 0.002 && f < 1) {
      const ang = pl.curl(p.x, c.z), axis = (q, off) => { const at = this.course.at(q), side = Math.sin(ang) * off * TUBE, down = pl.base(q) - TUBE * (1 - Math.cos(ang) * off); return V((at.x + Math.cos(at.th) * side) * S, -down * S, (at.z + Math.sin(at.th) * side) * S); }, t = c.tube * (1 - f);
      pos.lerp(axis(p.x - mix(205, 235, fast), 0.30), t); look.lerp(axis(p.x + 420, 0.20), t); tilt = Math.sin(ang) * 0.38 * t;
    }
    // Beim Absturz bleibt die Kamera an der Kante stehen und schaut nach
    if (g.over && g.overReason !== 'avalanche') { this.hold ??= { pos: pos.clone().add(V(0, 1.2, 0)) }; pos.copy(this.hold.pos); look.copy(this.rider.root.position); } else this.hold = null;
    // Auch am steilsten Hang bleibt der Horizont im Bild, und die Figur rutscht nie aus dem unteren Rand
    const flat = Math.hypot(look.x - pos.x, look.z - pos.z), me = this.rider.root.position, open = (1 - f) * (1 - c.tube), dip = Math.atan2(pos.y - look.y, flat), aim = Math.max(Math.min(dip, 0.42), Math.atan2(pos.y - me.y, Math.hypot(me.x - pos.x, me.z - pos.z)) - c.fov * 0.0105 * 0.62);
    look.y = pos.y - flat * Math.tan(mix(dip, aim, open));
    this.cam.position.copy(pos); this.cam.up.set(0, 1, 0); this.cam.lookAt(look);
    const near = running && g.avalanche.loose ? clamp(1 - (r.x - g.avalanche.x - 60) / 520, 0, 1) : 0; this.shake = STILL.matches ? 0 : Math.max(near * 0.26, peek * 0.3, this.shake - dt * 1.6);
    c.roll += (-g.steer * 0.035 * (1 - f) - c.roll) * k(4);
    this.cam.rotateZ(c.roll + tilt + this.shake * 0.03 * Math.sin(this.t * 41)); this.cam.position.y += this.shake * 0.12 * Math.sin(this.t * 53); this.cam.position.x += this.shake * 0.1 * Math.sin(this.t * 47);
    c.fov += (mix(55, 74, fast) + (g.boost > 0 ? 6 : 0) + this.powers.push * 9 + wing * 4 + c.tube * 6 - this.turn * 13 - peek * 8 - c.fov) * k(3.4); this.cam.fov = c.fov; // im Menü steht die Figur rechts neben der Karte
    if (this.turn) this.cam.setViewOffset(this.w, this.h, -0.215 * this.w * smooth(this.turn), 0, this.w, this.h); else if (this.cam.view?.enabled) this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    this.fast = (fast * 0.75 + (g.boost > 0 ? 0.25 : 0) + this.powers.push * 0.4) * (1 - f) * (running && !g.over ? 1 : 0);
    // Wolkenmeer: immer gleich tief unter der Piste, mit ihr nach unten
    const level = -base * S - 88; c.sea = c.sea == null || Math.abs(level - c.sea) > 60 ? level : c.sea + (level - c.sea) * k(1.6); LOOK.sea.value = c.sea;
    this.dome.position.copy(this.cam.position); this.sea.position.set(this.cam.position.x, c.sea, this.cam.position.z); this.cam.getWorldDirection(this.eye ??= V()); this.peaks.update(this.cam.position.x, this.cam.position.z, Math.atan2(this.eye.z, this.eye.x));
    const q = p.x + mix(620, 60, f), [fx, , fz] = pl.at(q, pl.base(q), p.z * 0.5); this.light.follow(fx, -pl.base(q) * S, fz);
  }

  draw(p, dt, running) {
    const g = this.game, r = g.rider; this.t += dt; LOOK.time.value = this.t % 600; this.live = running && !g.over && this.peek < 0.5; this.light.time(p.x * S);
    this.terrain.update(p.x); this.scenery(p.x); this.gold(p.x);
    this.rider.update(g, p, this.course, dt, this.t, running);
    if (running && dt && r.state === 'ground' && !g.over) { const w = g.world, turn = Math.abs(p.head), tube = w.roll(p.x) > 0.5, deep = Math.abs(r.z) > w.half(r.x) ? 1 : 0, chance = v => Math.floor(v * dt * 60 + Math.random()), k = (tube || g.gliding ? 0.35 : 1) * (r.mount === 'yeti' ? 0.3 : 1); this.spray(chance((turn * 7 + r.speed / 700 + deep * 3) * k), -Math.sign(p.head) * turn * 3.6, 1.1 + turn * 2.9, r.speed * S * 0.55, chance((turn * 1.9 + r.speed / 3000 + deep * 0.6) * k), 0.7 + turn * 0.95 + deep * 0.4); }
    this.groove(p, r.state === 'ground'); this.terrain.grow(dt); this.camera(p, dt, running); this.powder.update(dt, this.cam);
    this.cold += ((running && g.active?.kind === 'eis' ? 1 : 0) - this.cold) * (1 - Math.exp(-3 * dt)); this.powers.update(dt, p, running, this.cam); this.mounts.update(p, dt, running, this.powers); this.wave(p, dt); this.gale.update(dt, this.cam, this.fast, this.c.tube > 0.5);
    if (!this.warmed) { const { metal, wood, flag } = this.terrain; this.warmed = true; this.powers.warm(this.gl, this.cam, [metal, wood, flag], this.mounts.sample); }
    this.gl.info.reset(); this.gl.render(this.scene, this.cam); if (this.blur && !STILL.matches) { const q = this.powers.center().project(this.cam); this.rush.draw(this.gl, this.fast * 0.115, clamp(q.x, -1, 1), clamp(q.y, -1, 1)); }
  }
}
