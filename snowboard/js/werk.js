// Aufziehwerk des Nussknackers: Der Kraftknopf gehört dabei ihm: Halten zieht den Schlüssel auf, Loslassen schießt ihn dicht über der Piste los, durch Felsen hindurch und über Abgründe hinweg.
// Wer im grünen Bereich loslässt, fliegt am weitesten; wer zu lange dreht, überdreht die Feder. Beim Aufziehen steht die Lawine fast still.
export const WERK = {
  full: 0.95, green: [0.72, 1], over: 1.3, idle: 3, slow: 300, least: 0.15, clear: 760, // Sekunden bis voll aufgezogen, grüner Bereich als Anteil, ab wann es überdreht; so lange wartet er, bevor er von selbst losschnurrt; Tempo beim Aufziehen; darunter zählt es als Antippen; so weit muss die Piste nach dem Schuss heil sein
  time: [0.4, 1.15], speed: [860, 1320], high: 34, hop: 300, leave: 760, // Dauer und Tempo des Schusses von kaum bis voll aufgezogen; Höhe über der Piste, Absprung und Tempo danach
  throw: 420, pull: 190, coins: 4,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
/** Wie weit aufgezogen, 0 bis 1; über 1 wird es gefährlich. */
export const wound = a => a?.wind == null ? 0 : a.wind / WERK.full;

const ready = g => g.active?.kind === 'werk' && !g.active.ort;
function dismount(g) { const r = g.rider; if (!r.mount) return; g.emit('dismount', { kind: r.mount, by: 'werk' }); r.mount = null; r.herd = false; r.belly = 0; r.race = 0; g.taxi?.clear(); }
const offRail = g => { if (g.rider.state === 'grind') { g.endGrind(); g.takeOff(); g.rider.jumped = true; } };
export function startWerk(g) { dismount(g); offRail(g); Object.assign(g.active, { wind: null, dash: null, key: false, wait: 0, n: 0, ticks: 0 }); }

/** Kraftknopf gedrückt: aufziehen, sobald es geht. Das Tippen auf die Piste bleibt davon frei und springt wie immer. */
export function windUp(g) {
  const a = g.active, r = g.rider; if (!ready(g) || g.over) return; a.key = true; if (a.dash || a.wind != null || !(a.left > 0.05) || !['ground', 'air', 'grind'].includes(r.state) || r.plunge || r.loop) return;
  a.wind = 0; a.ticks = 0; dismount(g); offRail(g); r.stunt = null; r.next = null;
}
/** Kraftknopf losgelassen: los geht es. Wer ihn nur antippt oder anhält (drop), verschenkt keinen Schuss. */
export function unwind(g, drop = false) { const a = g.active; if (!ready(g)) return; a.key = false; if (a.wind == null) return; if (drop || wound(a) < WERK.least) a.wind = null; else letGo(g); }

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
  const a = g.active, r = g.rider, gap = far => { for (let d = 0; d <= far; d += 10) if (g.world.gapAt(r.x + d)) return true; return false; }, self = () => { a.wind = WERK.full * 0.45; letGo(g); };
  r.invuln = Math.max(r.invuln, 0.4); if (a.dash) return; if (a.key && a.wind == null) windUp(g); // schon im Flug gedrückt: gleich weiter aufziehen
  if (a.wind != null) {
    a.wind += dt; const tick = Math.floor(a.wind / WERK.full * 8); if (tick > a.ticks && tick <= 8) { a.ticks = tick; g.emit('werkTick', { n: tick }); }
    r.speed = toward(r.speed, WERK.slow, 900 * dt); if (r.state === 'air') { r.vx = toward(r.vx, WERK.slow, 700 * dt); r.vy = Math.min(r.vy, g.line(r.x).k * r.vx + 150); }
    if (a.wind > WERK.full * WERK.over) { a.key = false; return letGo(g, true); }
    if (['ground', 'air'].includes(r.state) && gap(130)) { a.key = false; letGo(g); } // vor einem Abgrund geht es lieber gleich los
  } else if (r.state === 'ground' ? gap(20) : r.state === 'air' && r.y > g.line(r.x).y - 24 && r.vy > 0 && g.world.gapAt(r.x)) self(); // nicht oder zu kurz gesprungen: die Feder rettet ihn
  else if (!a.n && (a.wait += dt) > WERK.idle && r.state === 'ground') self(); // wer den Knopf noch gar nicht benutzt hat, sieht einmal, was passiert
}

/** Ein Schritt im Schuss; stepAir ruft das statt der gewöhnlichen Flugbahn auf. */
export function dash(g, dt) {
  const r = g.rider, a = g.active, d = a.dash, w = g.world, l = g.line(r.x); d.t += dt; d.high = toward(d.high, WERK.high, 620 * dt); r.vx = toward(r.vx, d.speed, 5200 * dt); r.speed = r.vx; r.x += r.vx * dt;
  const n = g.line(r.x), want = n.y - d.high; r.vy = (want - r.y) / dt; r.y = want; r.vy = clamp(r.vy, -1500, 1500); r.angle += (Math.atan(l.k) * 0.8 - r.angle) * Math.min(1, dt * 16); r.spin = r.rot = r.flips = 0; r.airTime = 0.2; r.invuln = Math.max(r.invuln, 0.3);
  for (const k of w.rocks) { if (k.x > r.x + 140) break; if (!k.hit && k.x > r.x - 50) g.smash(k); }
  if (d.t < d.time) return; for (let q = 0; q <= WERK.clear; q += 40) if (w.gapAt(r.x + q)) return; // landet nie im Abgrund und auch nicht kurz davor
  a.dash = null; r.vx = WERK.leave; r.speed = WERK.leave; r.vy = n.k * r.vx - WERK.hop; r.invuln = Math.max(r.invuln, 1); r.airTime = 0; g.boost = Math.max(g.boost, 0.6);
}
