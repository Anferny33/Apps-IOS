// Ikarusflug: Halten steigt, Loslassen gleitet hinab. Hoch oben hängen Sonnenmünzen, aber zu nah an der Sonne schmilzt das Wachs; dicht über dem Schnee geht es am schnellsten.
// Wischen macht Flugmanöver, die wie Tricks zählen. Jedes neue Manöver verlängert den Flug.
export const FLUG = {
  climb: 460, rush: 0.3, most: 1150, sink: 300, low: 34, top: 4300, sun: 3000, melt: 3.4, cool: 1.6, // Steigen und Sinken, je höher, desto schneller (rush), höchstens `most`; tiefste und höchste Höhe; ab `sun` wird es heiß, so viele Sekunden hält das Wachs, so schnell kühlt es
  speed: 740, skim: 110, fast: 930, slow: 660,                                  // Reisetempo; unter `skim` ist es Tiefflug mit Tempo `fast`, steil nach oben wird es langsamer
  more: 0.7, bonus: 4,                                                          // so viel länger fliegt er je neuem Manöver, höchstens so viel zusammen
};
/** Flugmanöver je Wischrichtung: Dauer, Punkte, Münzen und Schub nach oben (negativ) oder unten. */
export const MANEUVERS = {
  up: { id: 'looping', name: 'Sonnen-Looping', time: 0.95, points: 220, coins: 3, push: -260 },
  down: { id: 'sturz', name: 'Falkensturz', time: 0.8, points: 200, coins: 3, push: 760 },
  right: { id: 'rolle', name: 'Fassrolle', time: 0.65, points: 160, coins: 2, push: 0 },
  left: { id: 'schraube', name: 'Federschraube', time: 1, points: 260, coins: 4, push: -120 },
};
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);

/** Losfliegen: Münzen in drei Höhen auslegen. */
export function takeWing(g) {
  const r = g.rider, w = g.world, a = g.active;
  if (r.mount) { g.emit('dismount', { kind: r.mount, by: 'flug' }); r.mount = null; r.herd = false; r.belly = 0; r.race = 0; g.taxi?.clear(); }
  if (r.stunt) r.stunt = null; r.next = null; if (r.flips) g.scoreFlips(r.flips, false); g.settle(); if (r.state === 'grind') g.endGrind(); if (r.state !== 'air') g.takeOff();
  Object.assign(r, { state: 'air', jumped: true, floor: null, spin: 0, rot: 0, flips: 0, crashTime: 0, vx: Math.max(r.vx, 560), vy: Math.min(r.vy, 0) - 420 }); g.armed = false;
  Object.assign(a, { heat: 0, man: null, done: [], extra: 0 });
  const end = r.x + (a.time + 2) * FLUG.speed; w.ensure(end + 900);
  for (let x = r.x + 700, i = 0; x < end; x += 560, i++) for (let j = 0; j < 7; j++) { // tief, mittel und oben im Wechsel, oben jedes Mal ein ganzes Stück höher; dort hängt zwischendurch ein Edelstein
    const px = x + j * 46, y = w.groundAt(px) ?? g.line(px).y, high = [70, Math.min(FLUG.sun - 200, 620 + i * 330), 330][i % 3] + Math.sin(j / 6 * Math.PI) * (i % 3 === 0 ? 0 : 46); w.coins.push({ x: px, y: y - high, taken: false, ...(i % 6 === 1 && j === 3 ? { gem: 2 } : {}) });
  }
  w.coins.sort((p, q) => p.x - q.x);
}

/** Wischen: ein Manöver beginnen. */
export function maneuver(g, dir) {
  const a = g.active, m = MANEUVERS[dir]; if (!m || a.man || g.rider.state !== 'air') return false;
  a.man = { ...m, t: 0 }; g.emit('maneuver', { id: m.id }); return true;
}

/** Ein Schritt Flug; stepAir ruft das statt der gewöhnlichen Flugbahn auf. */
export function fly(g, dt) {
  const r = g.rider, a = g.active, l = g.line(r.x), high = l.y - r.y, m = a.man; let lift = g.holding ? -Math.min(FLUG.most, FLUG.climb + Math.max(0, high) * FLUG.rush) : Math.min(FLUG.most, FLUG.sink + Math.max(0, high - 300) * FLUG.rush); // weit oben geht beides schneller
  if (m) { m.t += dt; lift = m.id === 'sturz' ? (m.t < m.time * 0.6 ? m.push : -420) : m.push; if (m.t >= m.time) finish(g, m); }
  lift = clamp(lift, (high - FLUG.top) * 4, Math.max(0, high - FLUG.low) * 5);
  r.vy = toward(r.vy, l.k * r.vx + lift, 2300 * dt);
  const climbing = r.vy - l.k * r.vx < -150, want = high < FLUG.skim ? FLUG.fast : climbing ? FLUG.slow : m?.id === 'sturz' ? FLUG.fast : FLUG.speed; r.vx = toward(r.vx, want, 620 * dt); r.speed = r.vx;
  r.x += r.vx * dt; r.y = Math.min(r.y + r.vy * dt, g.line(r.x).y - 20); r.invuln = Math.max(r.invuln, 0.3); r.spin = r.rot = r.flips = 0;
  const tilt = clamp(Math.atan2(r.vy, r.vx) * 0.75, -0.75, 0.9), p = m ? m.t / m.time : 0, s = p * p * (3 - 2 * p); r.angle = m && m.id !== 'rolle' ? tilt + (m.id === 'looping' ? -TAU * s : m.id === 'sturz' ? 0.55 * Math.sin(p * Math.PI) : -TAU * 0.06 * Math.sin(p * TAU)) : r.angle + (Math.atan2(Math.sin(tilt - r.angle), Math.cos(tilt - r.angle))) * Math.min(1, dt * 9);
  if (high < FLUG.skim && !a.low && a.time - a.left > 1.5) { a.low = true; g.emit('skim'); } else if (high > FLUG.skim * 2) a.low = false;
  if (high > FLUG.sun) { const was = a.heat; a.heat += dt / FLUG.melt; if (was < 0.35 && a.heat >= 0.35) g.emit('sunWarn'); if (a.heat >= 1) { a.left = 0; a.molten = true; g.emit('molten'); } } else a.heat = Math.max(0, a.heat - dt / FLUG.cool);
}

function finish(g, m) {
  const a = g.active; a.man = null; const fresh = !a.done.slice(-3).includes(m.id); a.done.push(m.id); g.stats.stunts++; g.stats.coins += fresh ? m.coins : 1;
  if (fresh && a.extra < FLUG.bonus) { const more = Math.min(FLUG.more, FLUG.bonus - a.extra); a.extra += more; a.left = Math.min(a.time, a.left + more); }
  g.trick(m.name, fresh ? m.points : Math.round(m.points / 3)); g.emit('maneuverDone', { id: m.id, fresh });
}
