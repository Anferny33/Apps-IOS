// Effekte der sechs Superkräfte: Ausrüstung an der Figur, Flammen, Druckwellen, Raketen, Trümmer, Sternenstaub.
// Die Wirkung selbst steht in game.js; hier wird nur gezeichnet.
import * as THREE from '../vendor/three.min.js';
import { S } from './place.js';
import { paint } from './look.js';
import { Powder, hue } from './effects.js';
import { jetpack, launcher, rocket, canopy, chunk, NOZZLES } from './gear.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = (rate, dt) => 1 - Math.exp(-rate * dt), rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
const FIRE = hue('#ffb02e', 1), HOT = hue('#fff0a8', 1), EMBER = hue('#ff6a2b', 1), SMOKE = hue('#b9aeb8'), SOOT = hue('#8d8496');
const LOOKS = { // Funken beim Auslösen, Schein um die Figur (Farbe, Stärke), Farbe der Druckwelle
  rakete: { sparks: [FIRE, HOT, EMBER], halo: ['#ff9a3c', 0.45], ring: '#ffc15a' },
  eis: { sparks: [hue('#ffffff', 2), hue('#8df0ff', 2), hue('#c9b8ff', 2)], halo: ['#8be8ff', 0.3], ring: '#aef3ff' },
  bruell: { sparks: [hue('#ffffff', 1), hue('#ffe9a8', 1)], halo: ['#ffffff', 0.35], ring: '#ffffff' },
  schirm: { sparks: [hue('#ffd36a', 1), hue('#6fd0c6', 1), hue('#e58ab2', 1)], halo: ['#ffe2a0', 0.2], ring: '#ffe2a0' },
  mond: { sparks: [hue('#fff3b8', 2), hue('#d9c8ff', 2), hue('#ffffff', 2)], halo: ['#cbb4ff', 0.6], ring: '#d9c8ff' },
  werfer: { sparks: [FIRE, HOT], halo: ['#ffc15a', 0.15], ring: '#ffc15a' },
};
const SHOTS = 8, CHUNKS = 48;

function flameMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying float vY; varying vec3 vN, vP; uniform float t;
      void main() { vY = -position.y; vec3 p = position; p.xz *= 1.0 + 0.16 * sin(vY * 14.0 - t * 46.0); vec4 q = modelViewMatrix * vec4(p, 1.0); vN = normalMatrix * normal; vP = q.xyz; gl_Position = projectionMatrix * q; }`,
    fragmentShader: `varying float vY; varying vec3 vN, vP;
      void main() { float core = abs(dot(normalize(vN), normalize(vP))), k = clamp(vY + (1.0 - core) * 0.45, 0.0, 1.0);
        gl_FragColor = vec4(k < 0.4 ? mix(vec3(1.0, 0.98, 0.82), vec3(1.0, 0.80, 0.25), k / 0.4) : mix(vec3(1.0, 0.80, 0.25), vec3(0.98, 0.34, 0.12), (k - 0.4) / 0.6), smoothstep(1.0, 0.45, vY) * smoothstep(0.02, 0.4, core)); }` });
}

/** Wand aus Luft, die sich vom Mittelpunkt nach außen schiebt. */
function ringMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color() }, alpha: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vU; uniform vec3 color; uniform float alpha; void main() { float w = 0.72 + 0.28 * sin(vU.x * 113.0) * sin(vU.x * 47.0 + 1.0); gl_FragColor = vec4(mix(color, vec3(1.0), pow(max(1.0 - vU.y, 0.0), 3.0)), pow(max(1.0 - vU.y, 0.0), 1.7 / w) * alpha); }' });
}

/** Weicher Lichtschein, der sich zur Kamera dreht. */
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.55)'); r.addColorStop(0.65, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class Powers {
  constructor(scene, rider, place) {
    this.scene = scene; this.rider = rider; this.place = place; this.dust = new Powder(scene, 110, 320, 1.6); this.t = 0;
    const tint = paint({ vertexColors: true, side: THREE.DoubleSide }, 0.7, false, 0.25), add = (o, cast = true) => { o.traverse(m => { m.castShadow = cast && !!m.isMesh; }); o.visible = false; scene.add(o); return o; };
    this.pack = add(new THREE.Mesh(jetpack(), tint)); this.gun = add(new THREE.Mesh(launcher(), tint)); this.wing = add(new THREE.Mesh(canopy(), tint));
    const cone = new THREE.LatheGeometry([[0.001, 0], [0.62, -0.03], [1, -0.14], [0.9, -0.34], [0.55, -0.66], [0.2, -0.9], [0.001, -1]].map(([x, y]) => new THREE.Vector2(x, y)), 14); this.fire = flameMaterial();
    this.flames = NOZZLES.map(() => { const m = add(new THREE.Mesh(cone, this.fire), false); m.renderOrder = 7; return m; });
    this.rockets = new THREE.InstancedMesh(rocket(), tint, SHOTS); this.chunks = new THREE.InstancedMesh(chunk(), paint({ vertexColors: true }, 0.6), CHUNKS);
    for (const m of [this.rockets, this.chunks]) { m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); }
    const band = new THREE.CylinderGeometry(1, 1, 1, 56, 1, true).translate(0, 0.5, 0);
    this.rings = Array.from({ length: 5 }, () => { const m = add(new THREE.Mesh(band, ringMaterial()), false); m.renderOrder = 4; m.frustumCulled = false; return { m, left: 0 }; });
    const map = glowTexture(), glow = order => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false })); m.renderOrder = order; m.visible = false; scene.add(m); return m; };
    this.halo = glow(3); this.flashes = Array.from({ length: 4 }, () => ({ m: glow(8), left: 0 }));
    this.o = new THREE.Object3D();
  }

  /** Vor dem ersten Bild alles einmal mitzeichnen, samt Schatten; sonst ruckelt es beim ersten Auslösen. `extra`: weitere Materialien, die erst unterwegs auftauchen. */
  warm(gl, cam, extra = [], more = []) {
    const spare = extra.map(m => { const o = new THREE.Mesh(this.rings[0].m.geometry, m); o.castShadow = true; this.scene.add(o); return o; });
    const all = [this.pack, this.gun, this.wing, ...this.flames, this.rings[0].m, this.halo, this.rider.shadow, ...spare, ...more], was = all.map(m => [m.visible, m.frustumCulled]);
    for (const m of all) { m.visible = true; m.frustumCulled = false; } this.rockets.count = this.chunks.count = 1; for (const m of more) if (m.isInstancedMesh) m.count = 1;
    gl.render(this.scene, cam); gl.render(this.scene, cam); // zweimal: Schatten kennen die Lichter erst ab dem zweiten Bild
    all.forEach((m, i) => { [m.visible, m.frustumCulled] = was[i]; }); this.rockets.count = this.chunks.count = 0; for (const m of more) if (m.isInstancedMesh) m.count = 0; for (const o of spare) this.scene.remove(o);
  }

  reset(game) {
    this.game = game; this.course = game.course; this.kind = null; this.open = 0; this.push = 0; this.high = 0; this.haloA = 0; this.bits = []; this.trails = new Map(); this.kickback = 0; this.dust.reset();
    for (const r of [...this.rings, ...this.flashes]) { r.left = 0; r.m.visible = false; }
    for (const m of [this.pack, this.gun, this.wing, this.halo, ...this.flames]) m.visible = false;
    this.rockets.count = this.chunks.count = 0;
  }

  /** Von Spielmaßen in die Welt. */
  at(x, y, z) { return V(...this.place.at(x, y, z)); }
  center() { return this.rider.root.position.clone().addScaledVector(this.rider.axes.up, 0.9); }

  burst(p, n, speed, tints, { size = 0.16, life = 0.8, fall = 3, up = 1 } = {}) {
    for (let i = 0; i < n; i++) { const d = V(rnd(), rnd() * 0.7 + 0.35 * up, rnd()).normalize().multiplyScalar(speed * (0.35 + Math.random() * 0.8)); this.dust.flake([p.x, p.y, p.z], d.toArray(), size * (0.5 + Math.random()), life * (0.5 + Math.random() * 0.7), tints[i % tints.length], fall); }
  }
  ring(p, color, to, height, time, alpha = 0.8, wait = 0) {
    const r = this.rings.find(q => q.left <= 0); if (!r) return;
    r.m.position.copy(p); r.m.quaternion.setFromUnitVectors(V(0, 1, 0), this.rider.axes.up); const x = this.game.rider.x; if (!this.game.world.roll(x)) r.m.rotation.set(-Math.atan(this.game.world.slopeAt(x)), -this.course.at(x).th, 0, 'YXZ');
    r.m.material.uniforms.color.value.set(color).convertLinearToSRGB(); Object.assign(r, { left: time + wait, time, to, height, alpha });
  }
  flash(p, color, size, time) { const f = this.flashes.find(q => q.left <= 0) ?? this.flashes[0]; f.m.position.copy(p); f.m.material.color.set(color); Object.assign(f, { left: time, time, size }); }

  /** Fels zerspringt: Brocken fliegen in Fahrtrichtung davon, dazu Schnee. */
  shatter(p, th, hard = 1) {
    const v = this.game.rider.speed * S * 0.75;
    for (let i = 0; i < 9; i++) {
      const s = Math.random(), f = v * (0.5 + Math.random() * 0.8) * hard, l = rnd(5.5), size = 0.16 + s * s * 0.42;
      this.bits.push({ p: p.clone().add(V(rnd(0.5), Math.random() * 0.9, rnd(0.5))), v: V(Math.sin(th) * f + Math.cos(th) * l, 3 + Math.random() * 6.5, -Math.cos(th) * f + Math.sin(th) * l), r: V(rnd(3), rnd(3), 0), w: V(rnd(9), rnd(9), 0), size, left: 1.5 });
    }
    if (this.bits.length > CHUNKS) this.bits.splice(0, this.bits.length - CHUNKS);
    for (let i = 0; i < 5; i++) this.dust.cloud([p.x + rnd(0.6), p.y + 0.3 + Math.random() * 0.8, p.z + rnd(0.6)], [Math.sin(th) * v * 0.5 + rnd(2), 1.4 + Math.random() * 1.6, -Math.cos(th) * v * 0.5 + rnd(2)], 0.8 + Math.random() * 0.6, 0.6 + Math.random() * 0.4, 0.8);
  }

  /** Ein Brocken, den die Lawine hochschleudert. */
  debris(p, th, v) {
    const f = v * (0.9 + Math.random() * 0.5), l = rnd(6); if (this.bits.length >= CHUNKS) this.bits.shift();
    this.bits.push({ p, v: V(Math.sin(th) * f + Math.cos(th) * l, 2 + Math.random() * 7, -Math.cos(th) * f + Math.sin(th) * l), r: V(rnd(3), rnd(3), 0), w: V(rnd(7), rnd(7), 0), size: 0.3 + Math.random() ** 2 * 1.1, left: 1.7 });
  }

  /** Liefert, wie stark das Bild beben soll. */
  event(e) {
    const g = this.game, r = g.rider, look = LOOKS[e.kind ?? this.kind], th = this.course.at(e.x ?? r.x).th;
    if (e.type === 'power') {
      this.kind = e.kind; const c = this.center(), foot = this.rider.root.position.clone();
      this.burst(c, 46, 6, look.sparks, { size: 0.2, life: 0.9, fall: 2 }); this.flash(c, look.halo[0], 5, 0.35); this.ring(foot, look.ring, 7, 0.9, 0.5);
      if (e.kind === 'bruell') { for (const [i, w] of [0, 0.16, 0.34].entries()) this.ring(foot, look.ring, 30 + i * 6, 3.4, 0.9, 0.95, w); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; this.dust.cloud([c.x + Math.cos(a), c.y - 0.6, c.z + Math.sin(a)], [Math.cos(a) * 15, 1.5, Math.sin(a) * 15 - r.speed * S * 0.6], 1.1, 0.8, 0.8); } return 1.1; }
      if (e.kind === 'rakete') { for (let i = 0; i < 12; i++) this.dust.cloud([c.x + rnd(0.6), c.y - 0.5, c.z + rnd(0.6)], [rnd(3), 0.6 + Math.random(), rnd(3)], 0.8, 0.9, 0.9, FIRE, SMOKE); return 0.6; }
      return 0.25;
    }
    if (e.type === 'powerEnd') { this.burst(this.center(), 16, 3, look.sparks, { life: 0.6 }); return 0; }
    if (e.type === 'smash') { this.shatter(this.at(e.x, e.y, e.z), th, e.roar ? 1.5 : 1); return 0.2; }
    if (e.type === 'stomp') { const p = this.rider.root.position.clone(); this.ring(p, look?.ring ?? '#ffffff', 11, 1.6, 0.6, 0.9); this.burst(p, 30, 6, LOOKS.mond.sparks, { size: 0.24, life: 1, fall: 5 }); return 0.5; }
    if (e.type === 'freeze') { const w = g.world, gap = w.gaps.find(q => q.x0 === e.x); for (let i = 0; i < 40; i++) { const p = this.at(e.x + Math.random() * ((gap?.x1 ?? e.x + 300) - e.x), e.y, rnd(240)); this.dust.flake([p.x, p.y + 0.3, p.z], [rnd(1), 1 + Math.random() * 3, rnd(1)], 0.2 + Math.random() * 0.3, 0.8 + Math.random(), LOOKS.eis.sparks[i % 3], 1.5); } return 0.1; }
    if (e.type === 'shot') { this.kickback = 1; const p = this.muzzle(e.back); this.flash(p, '#ffd36a', 1.7, 0.12); this.rider.puppet.v.bend -= 1.6; for (let i = 0; i < 2; i++) this.dust.cloud(p.toArray(), [rnd(1) + Math.sin(th) * r.speed * S, 0.8, rnd(1) - Math.cos(th) * r.speed * S], 0.24, 0.3, 0.6, HOT, SMOKE); return 0.12; }
    if (e.type === 'blast') {
      const p = this.at(e.x, e.y, e.z ?? r.z), big = e.back ? 1.6 : 1; this.flash(p, '#ffe08a', 7 * big, 0.28); this.burst(p, 34, 10 * big, [FIRE, HOT, EMBER], { size: 0.2, life: 0.7, fall: 9 });
      for (let i = 0; i < 9; i++) this.dust.cloud([p.x + rnd(0.7), p.y + rnd(0.5) + 0.4, p.z + rnd(0.7)], [rnd(4) * big, 1 + Math.random() * 3.4, rnd(4) * big], (0.8 + Math.random() * 0.7) * big, 0.55 + Math.random() * 0.5, 0.95, i % 3 ? FIRE : HOT, i % 2 ? SMOKE : SOOT);
      if (!e.back) this.ring(this.at(e.x, e.y + 16, e.z), '#ffd98a', 5, 0.8, 0.35, 0.8);
      return e.back ? 0.25 : 0.45;
    }
    return 0;
  }

  muzzle(back = false) { return this.gun.localToWorld(V(0, 0, back ? 0.8 : -0.85)); }

  update(dt, p, running, cam) {
    const g = this.game, r = g.rider, a = running && !g.over ? g.active : null, R = this.rider; this.t += dt; this.fire.uniforms.t.value = this.t;
    if (!R.fig) return;
    const yaw = this.course.at(p.x).th + p.head, fwd = R.axes.fwd.clone(), kind = a?.kind, v = r.speed * S, c = this.center(), per = n => Math.floor(n * dt * 60 + Math.random());
    const look = LOOKS[kind ?? this.kind];
    // Blick der Kamera: weiter bei Schub, tiefer und weiter weg unter dem Schirm
    this.push += ((kind === 'rakete' ? 1 : 0) - this.push) * ease(5, dt); this.open += ((kind === 'schirm' ? 1 : 0) - this.open) * ease(kind === 'schirm' ? 7 : 5, dt); if (this.open < 0.01) this.open = 0;
    this.high += ((kind === 'mond' ? Math.max(0, Math.min(1, ((g.world.baseAt(p.x) ?? p.y) - p.y - 60) / 300)) : 0) - this.high) * ease(3, dt);

    // Schein um die Figur, hinter ihr
    this.haloA += ((kind ? look.halo[1] : 0) - this.haloA) * ease(6, dt); const h = this.halo; h.visible = this.haloA > 0.02;
    if (h.visible) { h.material.color.set(look.halo[0]); h.material.opacity = this.haloA * (0.88 + 0.12 * Math.sin(this.t * 7)); h.position.copy(c).addScaledVector(c.clone().sub(cam.position).normalize(), 1.1); h.scale.setScalar(kind === 'mond' ? 4.6 : 3.6); }

    // Raketenrucksack
    const pack = this.pack.visible = kind === 'rakete' && R.root.visible;
    if (pack) { const b = R.bone.chest; b.updateWorldMatrix(true, false); this.pack.position.copy(R.joint('chest', 0, 0.062, -0.148)); b.getWorldQuaternion(this.pack.quaternion); this.pack.updateMatrixWorld(true); }
    this.flames.forEach((f, i) => {
      f.visible = pack; if (!pack) return;
      f.position.copy(this.pack.localToWorld(V(...NOZZLES[i]))); const q = V(0, -1, 0).applyQuaternion(this.pack.quaternion).addScaledVector(fwd, -0.75).normalize();
      f.quaternion.setFromUnitVectors(V(0, -1, 0), q); const l = 0.95 + 0.22 * Math.sin(this.t * 39 + i * 2) + 0.12 * Math.sin(this.t * 71 + i); f.scale.set(0.12, l, 0.12);
      const tip = f.position.clone().addScaledVector(q, l * 0.8);
      for (let n = per(0.55); n--;) this.dust.cloud(tip.toArray(), [-fwd.x * v * 0.1 + rnd(0.5), 0.1 + Math.random() * 0.4, -fwd.z * v * 0.1 + rnd(0.5)], 0.3 + Math.random() * 0.2, 0.4 + Math.random() * 0.3, 0.6, FIRE, SMOKE);
      for (let n = per(0.5); n--;) this.dust.flake(tip.toArray(), [rnd(1.4) + fwd.x * v * 0.3, rnd(1.2), rnd(1.4) + fwd.z * v * 0.3], 0.07 + Math.random() * 0.07, 0.4, HOT, 4);
    });

    // Rocket Launcher auf der hinteren Schulter
    this.kickback = Math.max(0, this.kickback - dt * 6); this.gun.visible = kind === 'werfer' && R.root.visible;
    if (this.gun.visible) { const up = V(0, 1, 0).applyQuaternion(R.root.quaternion), side = V(Math.cos(yaw), 0, Math.sin(yaw)); this.gun.position.copy(R.joint('armR')).addScaledVector(up, 0.2).addScaledVector(side, 0.05).addScaledVector(fwd, 0.12 - this.kickback * 0.16); this.gun.quaternion.copy(R.root.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1 + this.kickback * 0.12, -0.05, 0))); this.gun.updateMatrixWorld(true); }

    // Gleitschirm: entfaltet sich über den Händen und fliegt am Ende davon
    const w = this.wing; w.visible = this.open > 0;
    if (w.visible) {
      if (kind === 'schirm') { const l = R.hand('L'), q = R.hand('R'); this.hold = l.add(q).multiplyScalar(0.5); } else if (this.hold) this.hold.add(V(fwd.x * v * 0.55, 3.4, fwd.z * v * 0.55).multiplyScalar(dt));
      if (this.hold) w.position.copy(this.hold); const k = this.open * (1 + 0.35 * Math.sin(Math.min(1, this.open) * Math.PI) * (kind ? 1 : 0)); w.scale.set(k, 0.35 + 0.65 * k, k);
      this.bank = (this.bank ?? 0) + (-g.steer * 0.3 - (this.bank ?? 0)) * ease(4, dt); w.rotation.set(0.08 + Math.sin(this.t * 1.7) * 0.04, -yaw, this.bank + Math.sin(this.t * 1.3) * 0.03, 'YXZ');
    }

    if (kind === 'eis' && r.state === 'ground') { const b = R.root.position; for (let n = per(1.6); n--;) this.dust.flake([b.x + rnd(0.5) - fwd.x * 0.8, b.y + 0.1, b.z + rnd(0.5) - fwd.z * 0.8], [rnd(1.2) + fwd.x * v * 0.35, 0.8 + Math.random() * 2, rnd(1.2) + fwd.z * v * 0.35], 0.12 + Math.random() * 0.2, 0.7 + Math.random() * 0.5, LOOKS.eis.sparks[n % 3], 2.2); }
    if (kind === 'mond') for (let n = per(1.5); n--;) this.dust.flake([c.x + rnd(0.9) - fwd.x, c.y + rnd(0.9), c.z + rnd(0.9) - fwd.z], [rnd(0.6) + fwd.x * v * 0.4, rnd(0.6) + 0.2, rnd(0.6) + fwd.z * v * 0.4], 0.12 + Math.random() * 0.24, 0.9 + Math.random() * 0.6, LOOKS.mond.sparks[n % 3], 0.6);
    if (kind === 'schirm') for (let n = per(0.35); n--;) this.dust.flake([c.x + rnd(2.4), c.y + 2 + rnd(0.6), c.z + rnd(2.4)], [fwd.x * v * 0.5, rnd(0.4), fwd.z * v * 0.5], 0.08 + Math.random() * 0.08, 0.8, LOOKS.schirm.sparks[n % 3], 1);

    this.fly(dt, yaw); this.tumble(dt);
    for (const q of this.rings) { q.m.visible = q.left > 0 && q.left <= q.time; if (q.left <= 0) continue; q.left -= dt; const t = Math.max(0, Math.min(1, 1 - q.left / q.time)), k = 1 - (1 - t) ** 2.2; q.m.scale.set(0.4 + q.to * k, q.height * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2)), 0.4 + q.to * k); q.m.material.uniforms.alpha.value = q.alpha * (1 - t) ** 1.2; }
    for (const q of this.flashes) { q.m.visible = q.left > 0; if (q.left <= 0) continue; q.left -= dt; const t = 1 - Math.max(0, q.left) / q.time; q.m.scale.setScalar(q.size * (0.5 + 0.6 * Math.sqrt(t))); q.m.material.opacity = (1 - t) ** 1.4; }
    this.dust.update(dt, cam);
  }

  /** Fliegende Raketen mit Rauchfahne. */
  fly(dt, yaw) {
    const o = this.o, seen = new Set(); let n = 0;
    for (const s of this.game.over ? [] : this.game.shots) { // nach dem Ende steht die Zeit still
      if (n >= SHOTS) break; seen.add(s);
      const at = this.at(s.x, s.y, s.z), k = Math.min(1, s.age / 0.16), from = this.muzzle(!s.target); at.lerp(from, 1 - k);
      const last = this.trails.get(s), th = this.course.at(s.x).th, d = last && last.distanceToSquared(at) > 1e-4 ? at.clone().sub(last).normalize() : s.target ? V(Math.sin(yaw), 0, -Math.cos(yaw)) : V(-Math.sin(th), 0, Math.cos(th));
      if (last && dt && s.age > 0.09) for (let i = 0; i < 2; i++) { const q = last.clone().lerp(at, (i + Math.random()) / 2); this.dust.cloud(q.toArray(), [rnd(0.4), 0.3, rnd(0.4)], 0.22 + Math.random() * 0.14, 0.45 + Math.random() * 0.25, 0.8, i ? HOT : FIRE, SMOKE); }
      this.trails.set(s, at.clone()); o.position.copy(at); o.quaternion.setFromUnitVectors(V(0, 0, -1), d); o.scale.setScalar(1.25); o.updateMatrix(); this.rockets.setMatrixAt(n++, o.matrix);
    }
    for (const s of this.trails.keys()) if (!seen.has(s)) this.trails.delete(s);
    this.rockets.count = n; this.rockets.instanceMatrix.needsUpdate = true;
  }

  tumble(dt) {
    const o = this.o; let n = 0; this.bits = this.bits.filter(b => (b.left -= dt) > 0);
    for (const b of this.bits) { b.v.y -= 16 * dt; b.p.addScaledVector(b.v, dt); b.r.addScaledVector(b.w, dt); o.position.copy(b.p); o.rotation.set(b.r.x, b.r.y, 0); o.scale.setScalar(b.size * Math.min(1, b.left * 4)); o.updateMatrix(); this.chunks.setMatrixAt(n++, o.matrix); }
    this.chunks.count = n; this.chunks.instanceMatrix.needsUpdate = true;
  }
}
