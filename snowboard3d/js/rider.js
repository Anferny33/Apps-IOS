// Die Figur auf dem Board: setzt die Haltungen aus figure.js auf das 3D-Modell um, dazu Schal und Bodenschatten.
import * as THREE from '../vendor/three.min.js';
import { unpack, paint, picture } from './look.js';
import { POSES, POWER_POSE, Puppet, blend, knee, upper } from './figure.js';
import { board } from './props.js';
import { BACK, GRIP, HIGH, anchors, core } from './mounts.js';

const DECK = 0.075; // Höhe der Trittfläche in Metern
const ease = (rate, dt) => 1 - Math.exp(-rate * dt), smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const UP = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1), TAIL = 7;

export class Rider {
  constructor(scene, place) {
    this.place = place; this.root = new THREE.Group(); scene.add(this.root);
    this.axes = { right: V(1, 0, 0), up: V(0, 1, 0), fwd: V(0, 0, -1) }; // Richtungen auf dem Schnee, für Staub und Effekte
    this.tint = paint({ vertexColors: true, side: THREE.DoubleSide }, 0.6, false, 0.2); this.cloth = paint({ vertexColors: true, side: THREE.DoubleSide }, 0.25, false, 0.25);
    this.deck = new THREE.Group(); this.root.add(this.deck); this.figures = new Map();
    this.puppet = new Puppet('stand'); this.lean = 0; this.tumble = 0; this.pivot = 0; this.lay = 0; // lay: wie weit der Untergrund zur Seite gekippt ist, im Tunnel bis auf den Kopf
    this.saddle(null); this.sit = this.lift = this.hang = this.hands = 0; this.core = 0.62; this.hold = null; this.tassels(scene); this.blob(scene);
  }

  /** Netz und Bild einer Figur holen, je Figur nur einmal. Schlägt es fehl, geht der nächste Versuch von vorn los. */
  load(hero) {
    let f = this.figures.get(hero.id);
    if (!f) {
      f = (async () => {
        const map = picture(hero.id), [{ default: data }, ok] = await Promise.all([import(`../assets/${hero.id}.js`), map.ready]);
        if (!ok) throw new Error(`Bild fehlt: ${hero.id}`);
        return this.skeleton(data, map, hero);
      })();
      this.figures.set(hero.id, f); f.catch(() => this.figures.delete(hero.id));
    }
    return f;
  }

  /** Figur wechseln; zeigt am Ende nur die zuletzt gewünschte. */
  async wear(hero) {
    this.wanted = hero.id;
    const f = await this.load(hero);
    if (this.wanted !== hero.id || this.hero === hero) return;
    this.fig?.removeFromParent(); this.plank?.removeFromParent();
    Object.assign(this, f); this.hero = hero; this.root.add(f.fig); this.deck.add(f.plank); this.dye(hero.scarf);
  }

  // ---- Aufbau ----

  skeleton(data, map, hero) {
    const at = Object.fromEntries(data.bones.map(([n, ...p]) => [n, V(...p)])), bone = {}, names = data.bones.map(b => b[0]).filter(n => !n.startsWith('tip')), size = hero.size ?? 1.72, fig = new THREE.Group();
    fig.scale.setScalar(size);
    const parent = { chest: 'hips', head: 'chest', armL: 'chest', armR: 'chest', handL: 'armL', handR: 'armR' };
    for (const n of names) { const b = bone[n] = new THREE.Bone(), p = parent[n]; b.position.copy(at[n]); if (p) { b.position.sub(at[p]); bone[p].add(b); } else fig.add(b); }
    const mesh = new THREE.SkinnedMesh(unpack(data), paint({ map }, 0.9, false, 0.32)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; fig.add(mesh);
    mesh.bind(new THREE.Skeleton(names.map(n => bone[n]), names.map(n => new THREE.Matrix4().makeTranslation(-at[n].x, -at[n].y, -at[n].z))), new THREE.Matrix4());
    const dir = (a, b) => at[b].clone().sub(at[a]);
    const rest = { armL: dir('armL', 'handL').normalize(), armR: dir('armR', 'handR').normalize(), handL: dir('handL', 'tipL').normalize(), handR: dir('handR', 'tipR').normalize(), thighL: dir('thighL', 'shinL'), thighR: dir('thighR', 'shinR'), shinL: dir('shinL', 'footL'), shinR: dir('shinR', 'footR') };
    const plank = new THREE.Mesh(board(hero.board), this.tint); plank.castShadow = plank.receiveShadow = true;
    // Schal: Ring um den Hals, die flatternden Enden teilen sich alle Figuren
    const [wide, deep, up, fore, thick] = data.neck, n = 40, ring = new THREE.TorusGeometry(1, thick / wide, 7, n).rotateX(Math.PI / 2).scale(wide, wide, deep), col = [], c = new THREE.Color();
    for (let j = 0; j <= 7; j++) for (let i = 0; i <= n; i++) { c.set(hero.scarf[Math.floor(i / 4) % 2]); col.push(c.r, c.g, c.b); }
    ring.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(ring, this.cloth); m.position.set(0, at.head.y - at.chest.y + up, fore); m.rotation.x = 0.1; m.castShadow = true; bone.chest.add(m);
    const reach = Object.fromEntries(['L', 'R'].map(s => [s, [dir('arm' + s, 'hand' + s).length(), dir('hand' + s, 'tip' + s).length() * 0.72]]));
    return { fig, bone, at, rest, reach, plank, size, knot: V(wide * 0.52, at.head.y - at.chest.y + up + 0.005, fore - deep) };
  }

  /** Zwei Schalenden, die im Fahrtwind flattern. */
  tassels(scene) {
    this.tails = [[0.5, 0.0], [0.4, 0.9]].map(([len, ph], k) => {
      const g = new THREE.BufferGeometry(), idx = [];
      for (let i = 0; i < TAIL; i++) { const a = i * 6; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); } // jede Farbfläche mit eigenen Ecken, damit die Streifen scharf bleiben
      for (const n of ['position', 'normal', 'color']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(TAIL * 6 * 3), 3)); g.setIndex(idx);
      const mesh = new THREE.Mesh(g, this.cloth); mesh.frustumCulled = false; mesh.castShadow = true; scene.add(mesh);
      return { mesh, len, ph, side: k ? 1 : -1, dirs: Array.from({ length: TAIL }, () => V(0, -0.4, 1).normalize()) };
    });
  }

  dye(colors) {
    const c = new THREE.Color();
    for (const { mesh } of this.tails) { const a = mesh.geometry.attributes.color; for (let i = 0; i < a.count; i++) { c.set(colors[Math.floor(i / 6) % 2 ? 0 : 1]); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; }
  }

  /** Weicher Fleck unter der Figur: zeigt im Flug, wo man landet. */
  blob(scene) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64;
    const f = g.createRadialGradient(32, 32, 4, 32, 32, 31); f.addColorStop(0, 'rgba(48,78,138,.62)'); f.addColorStop(1, 'rgba(48,78,138,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.shadow.renderOrder = 2; scene.add(this.shadow);
  }

  // ---- Bewegung ----

  reset() { this.puppet = new Puppet('stand'); this.lean = this.tumble = this.pivot = this.lay = this.sit = this.lift = this.hang = this.hands = 0; this.saddle(null); }

  /** Auf ein Reittier steigen (siehe mounts.js); ohne `seat` stehend oder hängend, ohne `b` wieder herunter. */
  saddle(b, seat = null) {
    this.beast = b; this.seat = seat; if (!b) return;
    this.root.updateWorldMatrix(true, false); b.root.updateWorldMatrix(true, false); const m = this.root.matrixWorld.clone().invert().multiply(b.root.matrixWorld), at = V(), turn = Q(); m.decompose(at, turn, V()); // wo es gerade steht, von der Figur aus gesehen
    this.join = { at, turn, t: 0 }; this.root.add(b.root); b.root.scale.setScalar(1); if (seat) this.sit = Math.min(this.sit, 0.3);
  }

  /** Reittier unter der Figur bewegen und die Ankerpunkte für Hände, Füße und Hüfte holen. */
  carry(r, air, dt, t) {
    const b = this.beast, kind = b?.kind, step = (v, on, time) => Math.max(0, Math.min(1, v + (on ? dt : -dt) / time));
    this.sit = step(this.sit, this.seat, this.seat ? 0.3 : 0.18); this.lift = step(this.lift, kind === 'duck', 0.24); this.hang = step(this.hang, kind === 'glider', 0.2); this.core += (core(kind) - this.core) * ease(8, dt);
    if (!b) return;
    const j = this.join, k = smooth(j.t = Math.min(1, j.t + dt / 0.28)), glide = kind === 'glider', at = V(0, glide ? HIGH : kind === 'duck' ? 0.05 : 0, glide ? -0.12 : 0), turn = Q().setFromEuler(new THREE.Euler(glide ? 0.05 : 0, 0, glide ? -this.lean * 0.35 : 0));
    b.move({ v: r.speed * 0.04, steer: this.lean / 0.5, air, up: -r.vy * 0.04, t }, dt); b.root.position.lerpVectors(j.at, at, k); b.root.quaternion.copy(j.turn).slerp(turn, k); this.root.updateMatrixWorld(true);
    if (this.seat) this.hold = anchors(b, this.seat, this.root, this.size);
    if (glide) this.bar = { L: b.root.localToWorld(V(-GRIP, 0, 0)), R: b.root.localToWorld(V(GRIP, 0, 0)) };
  }

  event(e) {
    if (e.type === 'land') this.puppet.kick(Math.min(1.5, 0.35 + e.impact / 600));
    if (e.type === 'jump' || e.type === 'lip') this.puppet.kick(-0.7);
    if (e.type === 'crash' || e.type === 'hit') { this.puppet.kick(1.2); this.tumble = 1; }
  }

  target(game, running) {
    const r = game.rider, k = Math.max(-1, Math.min(1, this.lean / 0.48));
    if (!running) return POSES.stand;
    if (r.state === 'crash' || r.state === 'dead') return POSES.crash;
    const power = POSES[POWER_POSE[game.active?.kind]], fly = r.state === 'air';
    if (this.seat) return { ...POSES.sit, ...(power && upper(POSES.sit, power)), bend: this.seat.lean, yaw: Math.PI / 2, tw: 0, look: 0 };
    if (r.mount === 'glider') return POSES.dangle;
    if (r.state === 'grind') return power ? upper(POSES.grind, power) : POSES.grind;
    if (fly && Math.abs(r.spin) > 1) return POSES.grab;
    if (fly) return power ?? POSES.air;
    const legs = k > 0 ? blend(POSES.ride, POSES.toe, k) : blend(POSES.ride, POSES.heel, -k);
    return power ? { ...upper(legs, power), bend: (legs.bend + power.bend) / 2 } : legs;
  }

  /** p: Lage zwischen zwei Rechenschritten { x, y, z, angle, head }. */
  update(game, p, course, dt, t, running = true) {
    if (!this.fig) return; // die erste Figur lädt noch
    const r = game.rider, at = course.at(p.x), w = game.world, air = r.state === 'air', crash = r.state === 'crash', yaw = at.th + p.head, turn = game.steer * (air ? 0.35 : 1), root = this.root;
    this.lean += (turn * 0.56 * Math.min(1, r.speed / 480) - this.lean) * ease(8, dt);
    this.pivot += ((air || crash ? 1 : 0) - this.pivot) * ease(14, dt);
    const pl = this.place, tube = Math.min(1, w.roll(p.x) * 3), lay = air ? pl.curl(p.x, p.z) : pl.tilt(p.x, p.z), fall = Math.atan(w.slopeAt(p.x, p.z)) * tube, turned = lay - this.lay;
    this.lay += Math.atan2(Math.sin(turned), Math.cos(turned)) * (running ? ease(tube ? 30 : 9, dt) : 1);
    // Erst in Fahrtrichtung, dann auf die Fläche legen, dann lenken, drehen und neigen
    const face = Q().setFromAxisAngle(UP, -at.th).multiply(Q().setFromAxisAngle(X, -fall)).multiply(Q().setFromAxisAngle(Z, this.lay)), turnQ = Q().setFromAxisAngle(UP, -p.head);
    root.quaternion.copy(face).multiply(turnQ).multiply(Q().setFromAxisAngle(X, fall - p.angle)).multiply(Q().setFromAxisAngle(Z, -this.lean * (1 - 0.5 * this.sit))); root.updateMatrix();
    const flat = face.clone().multiply(turnQ); this.axes.right.set(1, 0, 0).applyQuaternion(flat); this.axes.up.set(0, 1, 0).applyQuaternion(flat); this.axes.fwd.set(0, 0, -1).applyQuaternion(tube ? flat : flat.clone().multiply(Q().setFromAxisAngle(X, -Math.atan(w.slopeAt(p.x, p.z)))));
    // Im Flug dreht sich die Figur um ihre Mitte, am Boden um das Board
    const mid = V(0, this.core * this.pivot, 0), off = mid.clone().applyQuaternion(face).sub(mid.clone().applyQuaternion(root.quaternion));
    root.position.set(...pl.at(p.x, p.y, p.z)).add(off).addScaledVector(this.axes.up, r.state === 'ground' ? 0.02 : 0);
    root.updateMatrixWorld(true); this.carry(r, air, dt, t);
    const free = ['schirm', 'mond', 'werfer', 'bruell'].includes(game.active?.kind) && this.beast?.kind !== 'glider'; this.hands += ((this.beast && (this.seat || this.hang) && !free ? 1 : 0) - this.hands) * ease(11, dt); // diese Kräfte brauchen die Hände
    const fast = Math.min(1, r.speed / 900), wob = crash ? 0.6 : 0, sway = Math.sin(t * 1.9);
    const pose = this.puppet.update(this.target(game, running), dt, running
      ? { hy: r.state === 'ground' ? Math.sin(t * 17) * 0.004 * fast - fast * 0.018 : 0, bend: fast * 0.12, f1: Math.sin(t * 7) * 0.05 + wob * Math.sin(t * 21), r1: Math.sin(t * 6.1 + 1) * 0.06 + wob * Math.sin(t * 19 + 2), look: r.state === 'ground' ? this.lean * 0.3 : 0 }
      : { hy: sway * 0.004, bend: sway * 0.02, f1: sway * 0.03, r1: -sway * 0.03, look: Math.sin(t * 0.7) * 0.12 });
    this.pose(pose);
    root.visible = r.invuln <= 0 || r.mount === 'glider' || crash || !running || game.over || !!game.active || // blinkt nur als Schutz nach einem Sturz
      Math.floor(t * 16) % 3 !== 0;
    root.updateMatrixWorld(true); this.flutter(game, yaw, p, dt, t);
    const g = w.groundAt(p.x, p.z), up = g == null ? 999 : g - p.y; this.shadow.visible = up < 420 && (up > 6 || tube > 0.5);
    if (this.shadow.visible) {
      this.shadow.position.set(...pl.at(p.x, g - 2, p.z)); this.shadow.quaternion.copy(flat).multiply(Q().setFromAxisAngle(X, fall - Math.atan(w.slopeAt(p.x, p.z))));
      const k = (1 + up / 330) * (1 + 0.5 * Math.max(this.sit, this.lift, this.hang)); this.shadow.scale.set(k, 1, k); this.shadow.material.opacity = Math.max(0.2, 1 - up / 420) * (tube > 0.5 ? 0.8 : Math.min(1, up / 30));
    }
  }

  /** Stellt alle Knochen. Raum: −z ist die Nase des Boards, +x die Zehenseite. */
  pose(p) {
    const b = this.bone, at = this.at, SIDE = Math.PI / 2, size = this.size, H = this.hold, sit = H ? smooth(this.sit) : 0, lift = smooth(this.lift) * BACK / size, hop = (this.seat ? Math.sin(Math.PI * this.sit) * 0.3 : 0) + (this.beast?.kind === 'duck' ? Math.sin(Math.PI * this.lift) * 0.16 : 0);
    const deck = Q().setFromEuler(new THREE.Euler(p.bp, p.bt, 0)); this.deck.position.set(0, 0, 0); this.deck.quaternion.copy(deck); this.fig.position.y = 0;
    if (sit) { this.deck.position.lerp(H.board.at, sit); this.deck.quaternion.slerp(H.board.turn, sit); }
    b.hips.position.set(p.hx, p.hy + DECK / size + lift, -p.hz); if (sit) b.hips.position.lerp(H.hip.clone().divideScalar(size), sit); b.hips.position.y += hop; b.hips.rotation.set(p.bend * 0.3, SIDE + p.yaw, 0, 'YXZ');
    b.chest.rotation.set(p.bend * 0.7, p.tw, -p.side, 'YXZ'); b.hips.updateMatrix(); b.chest.updateMatrix();
    // Der Blick bleibt fast waagerecht, egal wie weit sich der Oberkörper beugt
    const trunk = b.hips.quaternion.clone().multiply(b.chest.quaternion), level = Q().setFromEuler(new THREE.Euler(p.nod, SIDE + p.yaw + p.tw + p.look, 0, 'YXZ')), bent = trunk.clone().multiply(Q().setFromAxisAngle(UP, p.look));
    b.head.quaternion.copy(trunk).invert().multiply(bent.slerp(level, 0.78));
    const dir = (e, a, s) => V(s * Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
    for (const [s, k, sign] of [['L', 'f', 1], ['R', 'r', -1]]) {
      const d1 = dir(p[k + 1], p[k + 2], sign), d2 = dir(p[k + 3], p[k + 4], sign), g = this.hands, hold = this.beast?.kind === 'glider' ? this.bar && this.root.worldToLocal(this.bar[s].clone()) : H?.hand[s];
      if (g > 0.01 && hold) { // Hände greifen zu: Ellbogen so, dass der Handteller am Griff liegt
        const A = b['arm' + s].position, [l1, l2] = this.reach[s], G = hold.clone().divideScalar(size).applyMatrix4(b.hips.matrix.clone().multiply(b.chest.matrix).invert()), E = V(...knee(A.toArray(), G.toArray(), l1, l2, [sign, -0.5, this.hang ? 0.2 : -0.5]).knee);
        d1.lerp(E.clone().sub(A).normalize(), g).normalize(); d2.lerp(G.sub(E).normalize(), g).normalize();
      }
      const up = b['arm' + s].quaternion.setFromUnitVectors(this.rest['arm' + s], d1);
      b['hand' + s].quaternion.copy(up).invert().multiply(Q().setFromUnitVectors(this.rest['hand' + s], d2));
    }
    for (const [s, sign] of [['L', -1], ['R', 1]]) {
      const turn = SIDE - sign * 0.22, foot = Q().setFromAxisAngle(UP, turn), f = b['foot' + s], a = at['foot' + s];
      f.position.set(-0.028, DECK / size + a.y - 0.006, sign * p.feet).applyQuaternion(deck); f.position.y += lift; f.quaternion.copy(deck).multiply(foot); if (sit) { f.position.lerp(H.foot[s].clone().divideScalar(size), sit); f.quaternion.slerp(Q().setFromAxisAngle(UP, Math.PI + sign * 0.3), sit); }
      const hip = at['thigh' + s].clone().sub(at.hips).applyMatrix4(b.hips.matrix), t0 = this.rest['thigh' + s], s0 = this.rest['shin' + s];
      const pole = V(1, 0, sign * 0.75).applyQuaternion(deck).lerp(V(sign * 0.9, 0.5, -1), sit), { knee: n, stretch } = knee(hip.toArray(), f.position.toArray(), t0.length(), s0.length(), pole.toArray()), joint = V(...n), half = Q().setFromAxisAngle(UP, ((turn + SIDE + p.yaw) / 2 + p.bt * 0.6) * (1 - sit) + Math.PI * sit);
      const set = (bone, from, to, rest) => { bone.position.copy(from); const d = to.clone().sub(from).normalize(), q = rest.clone().normalize().applyQuaternion(half); bone.quaternion.setFromUnitVectors(q, d).multiply(half); bone.scale.set(1, stretch, 1); };
      set(b['thigh' + s], hip, joint, t0); set(b['shin' + s], joint, f.position, s0);
    }
  }

  /** Ort eines Gelenks in der Welt, um (x, y, z) in Figurhöhen verschoben. */
  joint(name, x = 0, y = 0, z = 0) { return this.bone[name].localToWorld(V(x, y, z)); }
  /** Ort der Hand: L vorn, R hinten. */
  hand(s) { const a = this.at[`hand${s}`], b = this.at[`tip${s}`]; return this.joint(`hand${s}`, ...b.clone().sub(a).multiplyScalar(0.7).toArray()); }

  /** Schalenden: Jedes Glied folgt träge dem Fahrtwind. */
  flutter(game, yaw, p, dt, t) {
    const r = game.rider, wind = Math.min(1, r.speed / 520), back = V(-Math.sin(yaw), 0, Math.cos(yaw)), right = V(Math.cos(yaw), 0, Math.sin(yaw)), rise = r.state === 'air' ? Math.max(-0.6, Math.min(0.8, r.vy / 700)) : 0.16;
    for (const q of this.tails) {
      const at = this.bone.chest.localToWorld(V(q.side * this.knot.x, this.knot.y, this.knot.z)), a = q.mesh.geometry.attributes, seg = q.len / TAIL, dir = V(), wide = V(), prev = at.clone(), pts = [at.clone()], ws = [];
      q.dirs.forEach((d, i) => {
        const wave = Math.sin(t * (9 + wind * 9) - i * 0.95 + q.ph * 3) * (0.16 + i * 0.075) * (0.35 + wind * 0.65), lift = Math.cos(t * (7 + wind * 7) - i * 0.9 + q.ph) * (0.16 + i * 0.05) * wind;
        dir.copy(back).multiplyScalar(0.12 + wind).addScaledVector(right, wave - 0.34 * wind).addScaledVector(UP, (rise + lift) * wind - 0.9 * (1 - wind)).normalize();
        d.lerp(dir, ease(18 - i, dt)).normalize(); prev.addScaledVector(d, seg); pts.push(prev.clone());
      });
      for (let i = 0; i <= TAIL; i++) { const d = q.dirs[Math.min(i, TAIL - 1)]; wide.crossVectors(d, right).normalize().applyAxisAngle(d, Math.sin(t * 5 + i * 0.5 + q.ph) * 0.35); ws.push(wide.clone()); }
      const w = 0.062, norm = V();
      for (let i = 0; i < TAIL; i++) { norm.crossVectors(q.dirs[i], ws[i]).normalize(); for (let e = 0; e < 2; e++) for (let j = 0; j < 3; j++) { const k = i * 6 + e * 3 + j, o = pts[i + e], l = ws[i + e]; a.position.setXYZ(k, o.x + l.x * w * (j - 1) + (j === 1 ? norm.x * 0.018 : 0), o.y + l.y * w * (j - 1) + (j === 1 ? norm.y * 0.018 : 0), o.z + l.z * w * (j - 1) + (j === 1 ? norm.z * 0.018 : 0)); a.normal.setXYZ(k, norm.x + l.x * (j - 1) * 0.5, norm.y + l.y * (j - 1) * 0.5, norm.z + l.z * (j - 1) * 0.5); } }
      a.position.needsUpdate = a.normal.needsUpdate = true; q.mesh.visible = this.root.visible;
    }
  }
}
