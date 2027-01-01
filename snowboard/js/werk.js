// Aufziehwerk des Nussknackers: Halten zieht den Schlüssel auf, Loslassen schießt ihn dicht über der Piste los, durch Felsen hindurch und über Abgründe hinweg.
// Wer im grünen Bereich loslässt, fliegt am weitesten; wer zu lange dreht, überdreht die Feder. Beim Aufziehen steht die Lawine fast still.
export const WERK = {
  full: 0.95, green: [0.72, 1], over: 1.3, idle: 1.7, slow: 300,       // Sekunden bis voll aufgezogen, grüner Bereich als Anteil, ab wann es überdreht; so lange wartet er, bevor er von selbst losschnurrt; Tempo beim Aufziehen
  time: [0.4, 1.15], speed: [860, 1320], high: 34, hop: 300, leave: 760, // Dauer und Tempo des Schusses von kaum bis voll aufgezogen; Höhe über der Piste, Absprung und Tempo danach
  throw: 420, pull: 190, coins: 4,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
/** Wie weit aufgezogen, 0 bis 1; über 1 wird es gefährlich. */
export const wound = a => a?.wind == null ? 0 : a.wind / WERK.full;

export function startWerk(g) {
  const r = g.rider, a = g.active; if (r.mount) { g.emit('dismount', { kind: r.mount, by: 'werk' }); r.mount = null; r.herd = false; r.belly = 0; r.race = 0; g.taxi?.clear(); }
  if (r.state === 'grind') g.endGrind(); Object.assign(a, { wind: null, dash: null, wait: 0, n: 0, ticks: 0 });
}
/** Drücken: aufziehen. true, wenn der Druck damit verbraucht ist. */
export function windUp(g) { const a = g.active, r = g.rider; if (a?.kind !== 'werk' || a.ort || !['ground', 'air', 'grind'].includes(r.state) || r.plunge || r.loop) return false; if (a.dash) a.next = true; if (a.dash || a.wind != null || a.left < 0.05) return true; a.next = false; a.wind = 0; a.ticks = 0; if (r.state === 'grind') g.endGrind(); if (r.stunt) r.stunt = null; r.next = null; r.spin = 0; g.armed = false; return true; }

/** Loslassen: los geht es. slip: überdreht. */
export function letGo(g, slip = false) {
  const a = g.active, r = g.rider; if (a?.kind !== 'werk' || a.wind == null || a.dash) return; const p = clamp(a.wind / WERK.full, 0, 1), good = !slip && p >= WERK.green[0], q = slip ? 0.3 : good ? 1 : p; a.wind = null; a.wait = 0; a.n++;
  a.dash = { t: 0, time: WERK.time[0] + (WERK.time[1] - WERK.time[0]) * q, speed: WERK.speed[0] + (WERK.speed[1] - WERK.speed[0]) * q, good, high: Math.max(WERK.high, g.line(r.x).y - r.y) };
  if (r.flips) { g.scoreFlips(r.flips, false); r.flips = 0; } g.settle(); g.takeOff(); Object.assign(r, { jumped: true, floor: null, spin: 0, rot: 0 }); g.armed = false;
  g.avalanche.x = Math.min(g.avalanche.x - WERK.throw * q, r.x - 300); g.slack = Math.max(g.slack, 2000); if (good) { g.stats.coins += WERK.coins; g.mult = Math.min(10, g.mult + 1); g.stats.maxMult = Math.max(g.stats.maxMult, g.mult); g.comboTime = g.comboMax = Math.max(g.comboTime, 5); g.trick('Volle Feder', 120); }
  g.emit('werkLos', { good, slip, coins: good ? WERK.coins : 0 });
}

/** Läuft in jedem Schritt der Kraft. */
export function stepWerk(g, dt) {
  const a = g.active, r = g.rider; r.invuln = Math.max(r.invuln, 0.4); if (a.dash) return; if (a.next && a.wind == null) { a.next = false; if (g.holding) windUp(g); } // schon im Flug gedrückt: gleich weiter aufziehen
  if (a.wind != null) {
    a.wind += dt; const tick = Math.floor(a.wind / WERK.full * 8); if (tick > a.ticks && tick <= 8) { a.ticks = tick; g.emit('werkTick', { n: tick }); }
    r.speed = toward(r.speed, WERK.slow, 900 * dt); if (r.state === 'air') { r.vx = toward(r.vx, WERK.slow, 700 * dt); r.vy = Math.min(r.vy, g.line(r.x).k * r.vx + 150); }
    if (a.wind > WERK.full * WERK.over) return letGo(g, true);
    for (let d = 0; d <= 130; d += 10) if (g.world.gapAt(r.x + d)) return letGo(g); // vor einem Abgrund geht es lieber gleich los
  } else if (['ground', 'air'].includes(r.state) && (a.wait += dt) > WERK.idle) { a.wind = WERK.full * 0.45; letGo(g); }
  else if (r.state === 'ground') for (let d = 0; d <= 110; d += 10) if (g.world.gapAt(r.x + d)) { a.wind = WERK.full * 0.45; return letGo(g); }
}

/** Ein Schritt im Schuss; stepAir ruft das statt der gewöhnlichen Flugbahn auf. */
export function dash(g, dt) {
  const r = g.rider, a = g.active, d = a.dash, w = g.world, l = g.line(r.x); d.t += dt; d.high = toward(d.high, WERK.high, 620 * dt); r.vx = toward(r.vx, d.speed, 5200 * dt); r.speed = r.vx; r.x += r.vx * dt;
  const n = g.line(r.x), want = n.y - d.high; r.vy = (want - r.y) / dt; r.y = want; r.vy = clamp(r.vy, -1500, 1500); r.angle += (Math.atan(l.k) * 0.8 - r.angle) * Math.min(1, dt * 16); r.spin = r.rot = r.flips = 0; r.airTime = 0.2; r.invuln = Math.max(r.invuln, 0.3);
  for (const k of w.rocks) { if (k.x > r.x + 140) break; if (!k.hit && k.x > r.x - 50) g.smash(k); }
  if (d.t < d.time || w.gapAt(r.x) || w.gapAt(r.x + 180) || w.gapAt(r.x + 420)) return; // landet nie im Abgrund
  a.dash = null; r.vx = WERK.leave; r.speed = WERK.leave; r.vy = n.k * r.vx - WERK.hop; r.invuln = Math.max(r.invuln, 1); r.airTime = 0; g.boost = Math.max(g.boost, 0.6);
}
