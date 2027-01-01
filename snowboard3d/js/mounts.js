// Reittiere: wartende am Weg, das gerittene unter der Figur, Enten im Gefolge und die, die nach einem Sturz davonlaufen.
// Wann man auf- und absitzt, steht in game.js; hier wird nur gezeichnet. Maße in Metern, vorn ist -z, L ist links.
import * as THREE from '../vendor/three.min.js';
import DATA from '../assets/reittiere.js';
import { LOOK, paint, picture, unpack } from './look.js';
import { hue } from './effects.js';
import { S } from './place.js';
import { RING } from './world.js';
import { fuse } from './props.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt), rnd = (a = 1) => (Math.random() - 0.5) * 2 * a, max0 = v => Math.max(0, v), smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const POOL = { yeti: 2, snowmobile: 2, duck: 7, glider: 2 }, FAR = 3200, REACH = 66 * S; // so viele je Art zugleich, Sichtweite, Fangweite
const GOLD = hue('#ffd75e', 2), FIRE = [hue('#8ff3ff', 1), hue('#ffffff', 1)], SMOKE = hue('#a9a3b4'), FEATHER = [hue('#ffffff'), hue('#d8c7b4'), hue('#8a97d8')];
const TRAIN = [[6, 62], [-14, -60], [-44, 92]]; // Plätze im Gefolge: neben der Figur, damit die Kamera sie sieht
export const NOZZLES = [[-0.28, 0.87, 1.72], [0.28, 0.87, 1.72]], HIGH = 1.3, GRIP = 0.45; // Düsen des Gliders; Höhe seiner Griffe über dem Board

/** Haltegriffe an Gurten unter den beiden Stangen des Gliders. */
function straps() {
  const parts = [], rod = (r, a, b, c) => { const d = V(...b).sub(V(...a)); parts.push([new THREE.CylinderGeometry(r, r, d.length(), 7).translate(0, d.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())).translate(...a), c]); };
  for (const e of [-1, 1]) { const x = e * GRIP; rod(0.03, [x, 0, -0.14], [x, 0, 0.14], '#f2762e'); for (const z of [-0.13, 0.13]) rod(0.014, [x, 0, z], [x, 0.44, z * 0.3], '#2b2433'); }
  return fuse(parts);
}

/** Ein Reittier mit eigenem Skelett. */
class Beast {
  constructor(kind, geometry, material) {
    const list = DATA[kind].bones, at = Object.fromEntries(list.map(([n, x, y, z]) => [n, V(x, y, z)])); this.kind = kind; this.root = new THREE.Group(); this.bone = {}; this.rest = {}; this.run = Math.random() * 6; this.air = 0; this.lean = 0; this.hop = 0; this.go = 0;
    for (const [n, , , , p] of list) { const b = this.bone[n] = new THREE.Bone(), r = this.rest[n] = at[n].clone(); if (p) r.sub(at[p]); b.position.copy(r); b.rotation.order = 'YXZ'; (p ? this.bone[p] : this.root).add(b); }
    const m = this.mesh = new THREE.SkinnedMesh(geometry, material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.root.add(m);
    m.bind(new THREE.Skeleton(list.map(([n]) => this.bone[n]), list.map(([n]) => new THREE.Matrix4().makeTranslation(-at[n].x, -at[n].y, -at[n].z))), new THREE.Matrix4());
  }

  /** Schatten nur in der Nähe: Er kostet das ganze Tier ein zweites Mal. */
  cast(on) { if (on !== this.casts) { this.casts = on; for (const c of this.root.children) if (c.isMesh) c.castShadow = on; } }

  /** s: { v: Tempo in m/s, steer: -1…1, air: in der Luft, up: Steigen in m/s, t: Zeit, wait: steht und wartet } */
  move(s, dt) {
    const b = this.bone, run = this.go += ((s.wait ? 0 : Math.min(1, s.v / 9)) - this.go) * ease(6, dt); this.air += ((s.air ? 1 : 0) - this.air) * ease(s.air ? 14 : 9, dt); this.lean += (s.steer - this.lean) * ease(7, dt);
    for (const n in b) { b[n].rotation.set(0, 0, 0); b[n].position.copy(this.rest[n]); }
    this[this.kind](b, s, run, this.air, this.lean, dt);
  }

  yeti(b, s, run, air, lean, dt) {
    this.run += dt * (8 + Math.min(34, s.v) * 0.33) * run * (1 - air * 0.7); const a = Math.sin(this.run), c = Math.cos(this.run), g = run * (1 - air), calm = 1 - run, t = s.t, wave = calm * (0.5 + 0.5 * Math.sin(t * 1.1)); // winkt ab und zu
    b.hips.position.y += 0.11 * Math.abs(c) * g - 0.05 * g + air * 0.05 + Math.sin(t * 2.4) * 0.012 * calm; b.hips.rotation.set(-0.16 * run + air * 0.1, a * 0.13 * g, -lean * 0.12);
    b.chest.rotation.set(-0.13 * run + air * 0.12 + Math.sin(t * 2.4) * 0.02 * calm, -a * 0.24 * g - lean * 0.15, -lean * 0.1);
    b.head.rotation.set(0.24 * run - 0.12 * air + Math.abs(c) * 0.05 * g, a * 0.1 * g - lean * 0.35 + Math.sin(t * 0.8) * 0.3 * calm, Math.sin(t * 1.6) * 0.07 * calm);
    for (const [k, e] of [['L', 1], ['R', -1]]) {
      const u = e * a, v = e * c; // u: Bein vorn, v: Bein hebt sich
      b['thigh' + k].rotation.set((0.22 + u * 0.85) * g + air * (e > 0 ? 0.9 : 0.25), 0, -e * 0.16 * air); b['shin' + k].rotation.x = -(0.3 + max0(v) * 1.15) * g - air * (e > 0 ? 1.15 : 0.8); b['foot' + k].rotation.x = (0.1 - u * 0.35 + max0(v) * 0.3) * g - air * 0.35;
      const up = e < 0 ? wave : 0;
      b['arm' + k].rotation.set(-u * 0.75 * g + 0.12 * calm, 0, e * (0.34 * (1 - up) - air * 0.75 - up * 1.25 - 0.05)); b['hand' + k].rotation.set((0.75 - u * 0.25) * g + 0.25 * calm + air * 0.3, 0, -e * (air * 0.5 + up * (0.55 + 0.45 * Math.sin(t * 9))));
    }
  }

  snowmobile(b, s, run, air, lean) {
    const t = s.t, hum = Math.sin(t * 61) * 0.006, bump = (Math.sin(t * 13.7) + Math.sin(t * 21.3)) * 0.016 * run * (1 - air);
    b.body.position.y += hum + bump + air * 0.05; b.body.rotation.set(bump * 1.1 + 0.03 * run + air * 0.07, 0, lean * 0.13 + bump * 0.6); // legt sich wie ein Auto nach außen
    b.bar.rotation.set(0, -lean * 0.45, 0); for (const k of ['L', 'R']) { const e = k === 'L' ? 1 : -1; b['ski' + k].rotation.set(-air * 0.2 + bump * e, -lean * 0.42, 0); b['ski' + k].position.y += max0(bump * e) * 0.9 - air * 0.06; }
    b.track.position.y += max0(-bump) * 0.5 - air * 0.05;
  }

  duck(b, s, run, air, lean, dt) {
    this.run += dt * (5 + run * 6 + air * 9); const a = Math.sin(this.run), t = s.t, calm = 1 - run, peck = calm * max0(Math.sin(t * 1.3 + 1)) ** 8;
    b.body.rotation.set(0.05 * a * run + air * 0.14, 0, -lean * 0.2 + a * 0.05 * calm); b.body.position.y += Math.abs(a) * 0.03 * run;
    b.head.rotation.set(0.1 * Math.sin(this.run - 0.9) * run + air * 0.25 - peck * 0.7, Math.sin(t * 0.9) * 0.7 * calm - lean * 0.45, a * 0.06 + lean * -0.1); b.tail.rotation.set(0.12 * a, Math.sin(this.run * 1.7) * 0.28, 0);
    b.footL.rotation.x = a * 0.5; b.footR.rotation.x = -a * 0.5;
  }

  glider(b, s, run, air, lean) {
    const t = s.t, flap = Math.sin(t * (s.wait ? 3.2 : 4.2 + max0(s.up) * 0.5)), late = Math.sin(t * (s.wait ? 3.2 : 4.2 + max0(s.up) * 0.5) - 0.9), big = s.wait ? 0.17 : 0.1 + Math.min(0.2, max0(s.up) * 0.02);
    b.body.position.y += Math.sin(t * 2.1) * 0.035; b.body.rotation.set(0, 0, 0);
    for (const [k, e] of [['L', -1], ['R', 1]]) { const w = 0.03 + flap * big; b['wing' + k].rotation.set(e * lean * 0.16, 0, e * w); b['tip' + k].rotation.set(e * lean * 0.1, 0, e * (0.05 + late * big * 1.3)); }
  }

  /** Punkt an einem Knochen in der Welt. */
  spot(name, x, y, z) { return this.bone[name].localToWorld(V(x, y, z)); }
}

// Wo die Figur sich festhält: Knochen und Abstand dazu. hip: Hüfte, foot/hand: je Seite gespiegelt, board: wohin das Snowboard kommt
const SEAT = {
  yeti: { hip: ['chest', 0, 0.28, 0.66], foot: ['hips', 0.40, 0.16, 0.16], hand: ['chest', 0.27, 0.66, 0.30], board: ['handR', [0.16, -0.38, 0.1], [0.25, 0.1, 1.35]], lean: 0.2 },
  snowmobile: { hip: ['body', 0, 0.60, 0.07], foot: ['body', 0.32, 0.10, -0.30], hand: ['bar', 0.33, 0.18, 0.06], board: ['body', [0.38, 0.27, 0.42], [0.1, 0, 1.42]], lean: 0.62 },
};
const DUCK = 0.475, CORE = { yeti: 1.3, snowmobile: 0.8, duck: 0.9, glider: 1.0 }; // Höhe des Entenrückens über dem Board; um diese Höhe dreht sich ein Salto

export class Mounts {
  constructor(scene, rider, place) {
    this.scene = scene; this.rider = rider; this.place = place; this.o = new THREE.Object3D(); this.pool = {};
    for (const kind in POOL) {
      const geo = unpack(DATA[kind]), mat = paint({ map: picture(`ritt-${kind}`) }, kind === 'yeti' ? 1.0 : 0.7, false, 0.26);
      this.pool[kind] = Array.from({ length: POOL[kind] }, () => { const b = new Beast(kind, geo, mat); if (kind === 'glider') { const s = new THREE.Mesh(straps(), this.tint ??= paint({ vertexColors: true }, 0.6)); s.castShadow = true; b.root.add(s); } b.root.visible = false; scene.add(b.root); return b; });
    }
    // Ring im Schnee: So weit daneben darf man noch sein
    const ring = new THREE.PlaneGeometry(REACH * 2, REACH * 2).rotateX(-Math.PI / 2);
    this.mark = new THREE.InstancedMesh(ring, new THREE.ShaderMaterial({ uniforms: { time: LOOK.time }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -40,
      vertexShader: 'varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform float time;
        void main() { float r = length(vP), rim = smoothstep(0.74, 0.84, r) * smoothstep(1.0, 0.94, r), wave = fract(time * 0.9), run = smoothstep(wave - 0.16, wave, r) * smoothstep(wave + 0.02, wave, r) * (1.0 - wave);
          float a = rim * (0.9 + 0.1 * sin(time * 6.0)) + run * 0.5 + 0.10 * smoothstep(1.0, 0.9, r); if (a < 0.01) discard; gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.12), vec3(1.0, 0.95, 0.65), rim), a); }` }), 4);
    this.mark.frustumCulled = false; this.mark.renderOrder = 2; this.mark.count = 0; scene.add(this.mark); this.q = new THREE.Quaternion(); this.reset();
  }

  /** Je ein Exemplar sichtbar, um beim Start alles einmal mitzuzeichnen. */
  get sample() { return [this.mark, ...Object.values(this.pool).map(l => l[0].root)]; }

  reset(game) {
    this.game = game; this.waiting = new Map(); this.train = []; this.strays = []; this.past = []; this.ridden = null; this.t = 0; this.fly = 0; this.big = 0; this.rider.saddle?.(null);
    for (const l of Object.values(this.pool)) for (const b of l) this.free(b);
    this.mark.count = 0;
  }

  free(b) { b.used = false; b.root.visible = false; b.root.scale.setScalar(1); if (b.root.parent !== this.scene) this.scene.add(b.root); }
  take(kind) { const b = this.pool[kind].find(q => !q.used); if (b) { b.cast(true); b.used = true; b.go = b.air = b.lean = 0; b.root.visible = true; } return b; }

  /** Stellt ein Tier auf die Piste: x, y, z wie in den Regeln, `nose` hebt die Nase, `yaw` dreht es zur Seite. */
  stand(b, x, y, z, nose = 0, yaw = 0, roll = 0) { const d = x - this.game.rider.x; b.cast(d > -450 && d < 1700); // weiter weg sieht man den Schatten ohnehin nicht
   
    b.root.position.set(...this.place.at(x, y, z)); const q = b.root.quaternion.setFromAxisAngle(V(0, 1, 0), -this.game.course.at(x).th), lay = this.place.tilt(x, z); if (lay) q.multiply(this.q.setFromAxisAngle(V(0, 0, 1), lay));
    q.multiply(Q(nose, yaw, roll));
  }
  pitch(x, z) { return -Math.atan(this.game.world.slopeAt(x, z)); }

  event(e, powers) {
    const g = this.game, r = g.rider;
    if (e.type === 'mount') {
      const old = this.ridden; if (old) this.lose(old); // umsteigen: das alte läuft weiter
      const m = [...this.waiting.keys()].filter(k => k.kind === e.kind && k.taken).at(-1), b = m ? this.waiting.get(m) : this.take(e.kind); if (!b) return;
      this.waiting.delete(m); this.ridden = b; b.cast(true); this.rider.saddle(b, e.kind === 'glider' ? null : SEAT[e.kind]); b.hop = 1;
      const c = powers.center(); powers.burst(c, 26, 5, [GOLD, hue('#ffffff', 2)], { size: 0.2, life: 0.8, fall: 3 }); if (e.kind === 'duck') powers.burst(c, 16, 4, FEATHER, { size: 0.13, life: 1.1, fall: 1.4 });
    }
    if (e.type === 'dismount' && this.ridden) { powers.burst(this.ridden.root.getWorldPosition(V()).add(V(0, 0.8, 0)), 24, 5, this.ridden.kind === 'duck' ? FEATHER : [hue('#ffffff')], { size: 0.18, life: 1, fall: 2 }); this.lose(this.ridden); }
    if (e.type === 'gliderEnd' && this.ridden) this.lose(this.ridden);
  }

  /** Das Reittier macht allein weiter: Yeti und Schneemobil zur Seite, der Glider in den Himmel. */
  lose(b) {
    const r = this.game.rider, side = Math.abs(r.vz) > 60 ? -Math.sign(r.vz) : Math.sign(-r.z) || 1; this.rider.saddle(null); this.ridden = null; b.root.getWorldPosition(this.o.position);
    const wing = b.kind === 'glider', lift = wing ? HIGH / S : 0; this.scene.add(b.root); b.root.scale.setScalar(1);
    this.strays.push({ b, x: r.x, y: r.y - lift, z: r.z, vx: Math.max(wing ? 900 : 340, r.speed * (wing ? 1.05 : 0.6)), vy: wing ? r.vy : 0, vz: side * (wing ? 130 : 400), turn: 0, age: 0 });
  }

  /** Wartende Tiere am Weg. Die Mitte der Piste im Blick, nur was nah genug ist. */
  wait(p, dt) {
    const g = this.game, near = new Set(); let n = 0;
    for (const m of g.world.mounts) {
      if (m.x > p.x + FAR) break; if (m.taken || m.x < p.x - 130) continue;
      let b = this.waiting.get(m); if (!b) { b = this.take(m.kind); if (!b) continue; this.waiting.set(m, b); b.born = 0; }
      near.add(m); b.born = Math.min(1, b.born + dt * 2.5); const wing = m.kind === 'glider', far = m.x - p.x, look = Math.atan2(m.z - p.z, Math.max(200, far));
      // Der Yeti schaut dem Fahrer entgegen und dreht sich erst kurz vorher um, die übrigen stehen schon in Fahrtrichtung
      const yaw = m.kind === 'yeti' ? Math.PI * 0.86 * smooth((far - 260) / 500) : m.kind === 'duck' ? Math.sin(this.t * 0.7 + m.x) * 0.25 : 0;
      this.stand(b, m.x, m.y, m.z, this.pitch(m.x, m.z) * (m.kind === 'yeti' ? 0.25 : 1), yaw + look * 0.3); b.root.scale.setScalar(smooth(b.born));
      b.move({ v: 0, steer: 0, air: false, up: 0, t: this.t + (m.x % 7), wait: true }, dt); if (m.kind === 'duck') b.root.position.y += max0(Math.sin(this.t * 5 + m.x)) * 0.09;
      if (n < 4) {
        const y = g.world.groundAt(m.x, m.z) ?? m.y, k = 1 + 0.05 * Math.sin(this.t * 4), o = this.o; o.position.set(...this.place.at(m.x, y - 7, m.z)); o.quaternion.setFromAxisAngle(V(0, 1, 0), -g.course.at(m.x).th).multiply(this.q.setFromAxisAngle(V(0, 0, 1), this.place.tilt(m.x, m.z))).multiply(Q(this.pitch(m.x, m.z))); o.scale.setScalar(k * smooth(b.born)); o.updateMatrix(); this.mark.setMatrixAt(n++, o.matrix);
        if (wing && Math.random() < dt * 9) this.puff?.cloud([b.root.position.x + rnd(0.5), b.root.position.y - 0.1, b.root.position.z + rnd(0.5)], [rnd(0.5), -2.4, rnd(0.5)], 0.28, 0.5, 0.5);
      }
    }
    for (const [m, b] of this.waiting) if (!near.has(m)) { this.waiting.delete(m); this.free(b); }
    this.mark.count = n; this.mark.instanceMatrix.needsUpdate = true;
  }

  /** Enten im Gefolge watscheln die Spur der Figur nach. */
  follow(p, dt) {
    const g = this.game, r = g.rider, want = r.herd && !g.over ? (r.mount === 'duck' ? 2 : 3) : 0, w = g.world;
    while (this.train.length < want) { const b = this.take('duck'); if (!b) break; const [dx, dz] = TRAIN[this.train.length]; this.train.push({ b, x: p.x + dx - 150, lag: 150, z: p.z + dz * 1.6, y: 0, up: 0, dx, dz, born: 0 }); }
    this.train.forEach((d, i) => {
      const keep = i < want; d.born = Math.max(0, Math.min(1, d.born + (keep ? 3 : -1.2) * dt)); if (g.tube) d.z += RING * Math.round((p.z - d.z) / RING); const old = { x: d.x, z: d.z }; // an der Naht des Eistunnels zählt der kurze Weg
      d.lag *= 1 - ease(3.4, dt);
      d.x = keep ? p.x + d.dx - d.lag + Math.sin(this.t * 1.3 + i * 2) * 9 : d.x + r.speed * 0.8 * dt; if (keep) { const e = (d.z - p.z - d.dz) * (1 - ease(3.2, dt)); d.z = p.z + d.dz + Math.max(-60, Math.min(60, e)); } else d.z += Math.sign(d.dz) * 160 * dt; // schwenken etwas später ein, verlieren aber nie den Anschluss
      const ground = w.groundAt(d.x, d.z) ?? d.ground ?? p.y, top = p.y - 4, air = r.state === 'air' && ground - top > 26; d.ground = ground;
      d.up += ((air ? ground - top : 0) - d.up) * ease(air ? 9 : 7, dt); d.y = ground - d.up; // im Sprung flattern sie mit
      const s = 0.62 * smooth(d.born); this.stand(d.b, d.x, d.y, d.z, this.pitch(d.x, d.z) * (air ? 0.3 : 1), Math.atan2(-(d.z - old.z), Math.max(1, d.x - old.x)) * 0.7); d.b.root.scale.setScalar(Math.max(0.01, s));
      d.b.move({ v: r.speed * S, steer: 0, air, up: 0, t: this.t + i * 1.7 }, dt);
    });
    while (this.train.length && !this.train.at(-1).born) this.free(this.train.pop().b);
    this.train = this.train.filter((d, i) => i < want || d.born || (this.free(d.b), false));
  }

  stray(p, dt) {
    const w = this.game.world, over = this.game.over;
    this.strays = this.strays.filter(s => {
      const { b } = s, wing = b.kind === 'glider'; s.age += dt; s.x += s.vx * dt; s.z += s.vz * dt; s.turn += (Math.atan2(s.vz, s.vx) - s.turn) * ease(4, dt);
      const ground = w.groundAt(s.x, s.z), q = w.roll(s.x); let air = true;
      if (wing) { s.vy += (-260 - s.vy) * ease(1.6, dt); s.y += s.vy * dt; s.vx += 260 * dt; if (q > 0.3 || w.roll(s.x + 400) > 0.3) s.age = 9; }
      else { s.vy += 1300 * dt; s.y += s.vy * dt; if (ground != null && s.y >= ground && s.y < ground + 90) { s.y = ground; s.vy = s.vx * w.slopeAt(s.x, s.z); air = false; } s.vx += (430 - s.vx) * ease(0.5, dt); s.vz += (Math.sign(s.vz) * 70 - s.vz) * ease(2.4, dt); }
      const gone = s.age > (wing ? 3.4 : 4.2) || s.x < p.x - 260 || s.x > p.x + 2600 || s.y > p.y + 1600; if (gone || (over && s.age > 6)) { this.free(b); return false; }
      this.stand(b, s.x, s.y, s.z, wing ? -Math.atan2(s.vy, s.vx) * 0.8 : this.pitch(s.x, s.z) * (b.kind === 'yeti' ? 0.3 : air ? 0.5 : 1), -s.turn, wing ? -s.turn * 1.8 : 0); b.root.scale.setScalar(smooth((wing ? 3.4 : 4.2) - s.age));
      b.move({ v: s.vx * S, steer: 0, air: air && !wing, up: -s.vy * S, t: this.t }, dt); return true;
    });
  }

  /** Nach der Figur aufrufen. */
  update(p, dt, running, powers) {
    const g = this.game, r = g.rider, b = this.ridden, R = this.rider; this.t += dt; this.puff = powers.dust;
    if (b && r.mount !== b.kind && running) this.lose(b); // nur zur Sicherheit, falls ein Ereignis fehlt
    this.wait(p, dt); this.follow(p, dt); this.stray(p, dt);
    this.fly += ((b?.kind === 'glider' ? 1 : 0) - this.fly) * ease(b?.kind === 'glider' ? 4 : 2.5, dt); this.big += ((b?.kind === 'yeti' ? 1 : b?.kind === 'snowmobile' ? 0.45 : 0) - this.big) * ease(4, dt); if (this.fly < 0.004) this.fly = 0;
    if (!b || !dt || !running) return;
    const { fwd, right, up } = R.axes, v = r.speed * S, per = n => Math.floor(n * dt * 60 + Math.random()), ground = r.state === 'ground', at = b.root.getWorldPosition(V());
    if (b.kind === 'yeti' && ground) { const step = Math.floor(b.run / Math.PI); if (step !== this.step) { this.step = step; const e = step % 2 ? 0.28 : -0.28; for (let i = 0; i < 3; i++) this.puff.cloud([at.x + right.x * e + rnd(0.15), at.y + 0.08, at.z + right.z * e + rnd(0.15)], [rnd(1) + fwd.x * v * 0.3, 0.8 + Math.random(), rnd(1) + fwd.z * v * 0.3], 0.34 + Math.random() * 0.2, 0.45, 0.75); } }
    if (b.kind === 'snowmobile' && ground) for (let n = per(0.5); n--;) { const w = rnd(0.25); this.puff.cloud([at.x - fwd.x * 1.15 + right.x * w, at.y + 0.15, at.z - fwd.z * 1.15 + right.z * w], [fwd.x * v * 0.45 + rnd(0.7), 1.5 + Math.random() * 1.6, fwd.z * v * 0.45 + rnd(0.7)], 0.3 + Math.random() * 0.25, 0.5 + Math.random() * 0.25, 0.72); }
    if (b.kind === 'snowmobile' && ground) for (let n = per(1.2); n--;) this.puff.flake([at.x - fwd.x * 1.1 + rnd(0.2), at.y + 0.15, at.z - fwd.z * 1.1 + rnd(0.2)], [fwd.x * v * 0.4 + rnd(1.5), 2 + Math.random() * 2.6, fwd.z * v * 0.4 + rnd(1.5)], 0.05 + Math.random() * 0.1, 0.6);
    if (b.kind === 'duck' && Math.random() < dt * 1.6) this.puff.flake([at.x + rnd(0.4), at.y + 0.7, at.z + rnd(0.4)], [fwd.x * v * 0.6 + rnd(), 1 + Math.random(), fwd.z * v * 0.6 + rnd()], 0.1, 1.1, FEATHER[Math.random() * 3 | 0], 1.2);
    if (b.kind === 'glider') {
      const weak = r.fly < 1.6 && Math.sin(this.t * 23) * Math.sin(this.t * 9.1) > -0.1; b.root.updateMatrixWorld(true); this.weak = weak; // kurz vor Schluss stottert der Antrieb
      for (const q of NOZZLES) { const c = b.spot('body', q[0], q[1] - b.rest.body.y, q[2]); for (let n = per(weak ? 0.5 : 0.25); n--;) this.puff.cloud(c.toArray(), [fwd.x * v * 0.25 + rnd(0.4), rnd(0.4), fwd.z * v * 0.25 + rnd(0.4)], weak ? 0.34 : 0.18, weak ? 0.8 : 0.4, 0.6, weak ? SMOKE : FIRE[0], SMOKE); for (let n = per(0.5); n--;) this.puff.flake(c.toArray(), [fwd.x * v * 0.3 + rnd(), rnd(), fwd.z * v * 0.3 + rnd()], 0.08, 0.4, FIRE[n % 2], 1); }
    }
  }
}

/** Sitzhaltung für rider.js: Ankerpunkte im Raum der Figur. */
export function anchors(b, seat, root, size) {
  const inv = root.matrixWorld.clone().invert(), to = ([bone, x, y, z], e = 1) => b.spot(bone, x * e, y, z).applyMatrix4(inv), [bone, at, turn] = seat.board, q = b.bone[bone].getWorldQuaternion(new THREE.Quaternion());
  const mine = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  return { hip: to(seat.hip).add(V(0, size * 0.05, 0)), foot: { L: to(seat.foot, -1), R: to(seat.foot) }, hand: { L: to(seat.hand, -1), R: to(seat.hand) }, board: { at: b.spot(bone, ...at).applyMatrix4(inv), turn: mine.multiply(q).multiply(Q(...turn)) } };
}
/** Höhe des Entenrückens und Körpermitte je Reittier, für rider.js. */
export const BACK = DUCK, core = kind => CORE[kind] ?? 0.62;
