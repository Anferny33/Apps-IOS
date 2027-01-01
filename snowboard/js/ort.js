// Kraftorte: kaputte Brücke, verschlossenes Burgtor und schlafender Riese. Am Eingang lädt das Symbol die Superkraft auf; wer sie dort auslöst, löst den Ort auf die Art seiner Figur.
// Drei Aufgaben je Ort: tippen, halten, wischen, steigen oder zeichnen. Ohne Superkraft fährt man einfach unten entlang oder außen herum.
import { RIDGE } from './kraft-atlas.js';

export const ORT = {
  speed: 560, open: 780, span: 300, early: 0.3, late: 0.24, lock: 0.32, hold: [0.16, 0.5, 0.26], swipe: 0.42, // Tempo; so weit vor dem Ort wirkt die Kraft; Länge einer Aufgabe; Zeitfenster in Sekunden; beim Halten: davor, danach, mindestens
  rise: 380, sink: 340, top: 300, near: 62, stars: [70, 200, 115],                                            // Steigen und Sinken, höchste Höhe, so nah zählt ein Stern, Höhen der Sterne
  coins: [3, 8, 16, 25], points: [50, 120, 300, 500], lead: 1900, back: 0.4, need: 4,                                     // Lohn je nach gelösten Aufgaben; Abstand der Lawine danach; so voll ist die Superkraft danach wieder (je gelöste Aufgabe ein Zehntel mehr); so viele Figuren braucht ein Sticker
};
/** at: Stellen der Aufgaben ab Beginn; end: hier geht es wieder hinunter. Brücke: Neigung der Planken. Tor: Stelle des Tors. Riese: wo seine Zehen liegen. */
export const PLACES = {
  bruecke: { name: 'Kaputte Brücke', at: [300, 940, 1580], end: 2215, long: 2260, grade: 0.14, piers: [130, 770, 1410, 2050] },
  tor: { name: 'Burgtor', at: [420, 920, 1420], end: 2200, long: 2240, gate: 1840 },
  riese: { name: 'Schlafender Riese', at: [430, 1010, 1540], end: 1900, long: 2100, toes: 300 },
};
const HINT = { tipp: 'Tippen, wenn der Ring zugeht!', halt: 'Halten, solange der Ring leuchtet!', wisch: 'Wische in Pfeilrichtung!', flug: 'Halten steigt, Loslassen sinkt: Hol die Sterne!', mal: 'Zeichne mit dem Finger durch die Sterne!' };
/**
 * Wie jede Superkraft einen Ort löst. act: Aufgabe; move und high: Bewegung (bogen, schwung, tauchen, gleiten); spin: Überschlag dabei; fx: was dabei entsteht; dirs: Wischrichtungen.
 * Am Tor: gate = wie es aufgeht (spreng, auf, schmelz, um) oder drueber.
 */
const solve = (act, name, move, high, fx, more) => ({ act, name, move, high, fx, ...more });
export const SOLVE = {
  bruecke: {
    rakete: solve('halt', 'Raketensatz', 'bogen', 60, 'rauch'), eis: solve('mal', 'Eisbrücke', 'frei', 0, 'eis'), bruell: solve('tipp', 'Planken-Brüller', 'gleiten', 0, 'planken'),
    schirm: solve('flug', 'Brückensegler', 'frei', 0, 'wind'), mond: solve('tipp', 'Pfeilerhüpfer', 'bogen', 210, 'staub'), werfer: solve('tipp', 'Raketensprung', 'bogen', 150, 'knall'),
    kugel: solve('tipp', 'Lückenfüller', 'gleiten', 0, 'schnee'), glut: solve('halt', 'Lavabrücke', 'gleiten', 0, 'glut'), griff: solve('tipp', 'Bandagen-Schwung', 'schwung', 120, 'binde'),
    duese: solve('flug', 'Düsenbrücke', 'frei', 0, 'rauch'), feder: solve('tipp', 'Pfeiler-Salto', 'bogen', 170, 'feder', { spin: 1 }), bahn: solve('halt', 'Nordlicht-Brücke', 'gleiten', 0, 'licht'),
    glocke: solve('tipp', 'Steine-Läuten', 'huepf', 46, 'steine'), flug: solve('wisch', 'Brückentaucher', 'tauchen', 190, 'federn', { dirs: ['down', 'right', 'down'] }), werk: solve('halt', 'Federsprung', 'bogen', 110, 'steine'),
  },
  tor: {
    rakete: solve('halt', 'Rammbock', 'gleiten', 0, 'rauch', { gate: 'spreng' }), eis: solve('mal', 'Eisrampe', 'frei', 0, 'eis', { gate: 'drueber' }), bruell: solve('tipp', 'Torbrüller', 'gleiten', 0, 'welle', { gate: 'um' }),
    schirm: solve('flug', 'Burgsegler', 'frei', 0, 'wind', { gate: 'drueber' }), mond: solve('tipp', 'Zinnenspringer', 'bogen', 190, 'staub', { gate: 'drueber' }), werfer: solve('tipp', 'Torsprenger', 'gleiten', 0, 'schuss', { gate: 'spreng' }),
    kugel: solve('tipp', 'Schneewalze', 'gleiten', 0, 'schnee', { gate: 'spreng' }), glut: solve('halt', 'Torschmelzer', 'gleiten', 0, 'glut', { gate: 'schmelz' }), griff: solve('tipp', 'Türöffner', 'gleiten', 0, 'binde', { gate: 'auf' }),
    duese: solve('flug', 'Turmflieger', 'frei', 0, 'rauch', { gate: 'drueber' }), feder: solve('tipp', 'Burg-Salto', 'bogen', 160, 'feder', { gate: 'drueber', spin: 1 }), bahn: solve('halt', 'Lichtschlüssel', 'gleiten', 0, 'licht', { gate: 'auf' }),
    glocke: solve('tipp', 'Burgglocke', 'huepf', 40, 'klang', { gate: 'auf' }), flug: solve('wisch', 'Turmlooping', 'bogen', 150, 'federn', { gate: 'drueber', spin: 1, dirs: ['up', 'right', 'up'] }), werk: solve('halt', 'Tornuss geknackt', 'gleiten', 0, 'schuss', { gate: 'spreng' }),
  },
  riese: {
    rakete: solve('halt', 'Fußkitzler', 'gleiten', 0, 'rauch'), eis: solve('mal', 'Bauchrutsche', 'frei', 0, 'eis'), bruell: solve('tipp', 'Brüll-Duett', 'huepf', 50, 'welle'),
    schirm: solve('flug', 'Schnarchsegler', 'frei', 0, 'wind'), mond: solve('tipp', 'Bauchtrampolin', 'bogen', 220, 'staub'), werfer: solve('tipp', 'Feuerwerk-Wecker', 'huepf', 70, 'knall'),
    kugel: solve('tipp', 'Riesenmassage', 'huepf', 40, 'schnee'), glut: solve('halt', 'Fußwärmer', 'gleiten', 0, 'glut'), griff: solve('tipp', 'Bartschaukel', 'bogen', 120, 'binde'),
    duese: solve('flug', 'Nasenflieger', 'frei', 0, 'rauch'), feder: solve('tipp', 'Bauch-Salto', 'bogen', 180, 'feder', { spin: 1 }), bahn: solve('halt', 'Nordlicht-Decke', 'gleiten', 0, 'licht'),
    glocke: solve('tipp', 'Riesenwecker', 'huepf', 50, 'klang'), flug: solve('wisch', 'Riesenkunstflug', 'bogen', 190, 'federn', { spin: 1, dirs: ['up', 'left', 'right'] }), werk: solve('halt', 'Spieluhr-Wecker', 'huepf', 60, 'klang'),
  },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => t * t * (3 - 2 * t), TAU = Math.PI * 2;
/** Höhe des Riesen an der Stelle x ab seinen Zehen; davor führt ein Anstieg hinauf. */
export const ridge = x => { if (x < 0) return RIDGE[0] * smooth(clamp(1 + x / 340, 0, 1)); const f = x / 20, i = Math.floor(f), a = RIDGE[i] ?? 0, b = RIDGE[i + 1] ?? 0; return a + (b - a) * (f - i); };

export class Ort {
  constructor(game) { this.game = game; this.here = null; }

  /** Der Ort, den die Kraft jetzt auslösen würde. */
  get near() {
    const g = this.game, r = g.rider; if (this.here || g.over || g.hidden || g.above || r.plunge || r.floor || r.loop || r.soar || r.ghost || !['ground', 'air', 'grind', 'crash'].includes(r.state)) return null;
    const s = g.world.shows?.find(s => s.ort && !s.used && !s.done && r.x > s.x0 - ORT.open && r.x < s.x0 + 60); return s && g.line(r.x).y - r.y < 900 && !g.world.gapAt(r.x) ? s : null;
  }
  get draws() { return this.here?.how.act === 'mal'; }
  get hint() { const h = this.here; return h ? HINT[h.how.act] : ''; }
  /** Haltung der Figur, für render.js. */
  get pose() { const h = this.here; if (!h) return 'ride'; const m = h.how; return m.act === 'mal' ? 'cast' : h.kind === 'flug' ? 'wings' : m.move === 'frei' ? h.kind === 'schirm' ? 'hang' : 'air' : m.spin && h.turn ? 'tuck' : h.lift > 24 ? 'air' : h.lift < -24 ? 'hang' : 'surf'; }

  step() {
    const g = this.game, r = g.rider;
    for (const s of g.world.shows ?? []) if (s.ort && !s.past && !s.used && r.x > s.x0 + 60) { s.past = true; if (!this.here) g.emit('ortPast', { place: s.ort }); }
    if (g.active && !g.active.ort && g.active.kind === g.ability) { const s = this.near; if (s && r.x > s.x0 - 120) this.take(); } // die Kraft lief schon: gleich hinein
  }

  take() {
    const g = this.game, r = g.rider, s = this.near; if (!s) return false;
    const kind = g.ability, how = SOLVE[s.ort][kind], place = PLACES[s.ort];
    if (r.mount) { g.emit('dismount', { kind: r.mount, by: 'ort' }); r.mount = null; r.herd = false; r.belly = 0; r.race = 0; g.taxi?.clear(); } r.wing = 0;
    s.used = s.taken = true; g.charge = 0; g.spent = true; g.stats.powers++; g.aim = null;
    this.here = { place: s.ort, kind, how, show: s, x0: s.x0, t: 0, u: r.x - s.x0, from: 0, lift: 0, vel: 0, good: 0, lock: 0, turn: 0, gate: 0, path: [], beats: place.at.map((at, i) => ({ at, i, got: null, held: 0, age: 0, star: ORT.stars[i], dir: how.dirs?.[i] })) };
    this.here.from = this.top(this.here.u) - r.y; g.board2(this); g.active = { kind, ort: true, left: 8, time: 8, next: 9 }; g.world.ensure(s.x1 + 2600); r.flips = 0; r.done = [];
    g.emit('ortStart', { place: s.ort, name: how.name }); return true;
  }

  /** Worauf man fährt, als Höhe in der Spielwelt, u ab Beginn des Orts. */
  top(u, h = this.here) {
    const w = this.game.world, x = h.x0 + u, y = w.groundAt(x) ?? this.game.line(x).y; if (u <= 0 && h.place !== 'riese') return y;
    if (h.place === 'bruecke') return Math.min(y, h.show.y0 + PLACES.bruecke.grade * u);
    return h.place === 'riese' ? y - ridge(u - PLACES.riese.toes) : y;
  }

  /** Zusätzliche Höhe über der Fläche: die Bewegung der Figur an dieser Stelle. */
  sway(h) {
    const m = h.how; let y = 0; h.turn = 0;
    for (const b of h.beats) {
      const p = (h.u - b.at) / ORT.span; if (p <= 0 || p >= 1) continue; const a = Math.sin(p * Math.PI);
      if (!b.got) { y += h.place === 'bruecke' && m.move !== 'frei' ? 34 * a : m.move === 'bogen' ? 30 * a : 0; continue; } // verpasst: ein kleiner Verlegenheitshüpfer
      if (m.move === 'bogen') y += m.high * a; else if (m.move === 'huepf') y += m.high * Math.abs(Math.sin(p * TAU)); else if (m.move === 'schwung' || m.move === 'tauchen') y -= m.high * a;
      if (m.spin) h.turn = smooth(p); if (b.dir === 'right' || b.dir === 'left') h.roll = smooth(p);
    }
    if (h.place === 'tor' && m.gate === 'drueber') { const p = clamp((h.u - 1440) / 780, 0, 1); y += 560 * Math.sin(p * Math.PI) ** 0.8; }
    return y;
  }

  ride(dt) {
    const g = this.game, r = g.rider, h = this.here, m = h.how, px = r.x, py = r.y; h.t += dt; h.lock = Math.max(0, h.lock - dt); h.roll = null;
    h.u += ORT.speed * dt; r.x = h.x0 + h.u;
    for (const b of h.beats) {
      if (b.got !== null) { b.age += dt; continue; }
      const late = (h.u - b.at) / ORT.speed; // Sekunden nach der Stelle
      if (m.act === 'halt') { if (late > -ORT.hold[0] && late < ORT.hold[1] && g.holding) b.held += dt; if (b.held >= ORT.hold[2]) this.hit(b); else if (late > ORT.hold[1]) this.fail(b); }
      else if (m.move === 'frei') { const d = h.u - b.at - ORT.span / 2; if (Math.abs(d) < 34 && Math.abs(h.lift - b.star) < ORT.near) this.hit(b); else if (d > 34) this.fail(b); }
      else if (late > (m.act === 'wisch' ? ORT.swipe * 0.6 : ORT.late)) this.fail(b);
    }
    if (m.move === 'frei') {
      if (m.act === 'mal') { const want = g.aim != null ? clamp(this.top(h.u) - g.aim - 20, 0, ORT.top) : g.holding ? ORT.top : 0; h.vel = clamp((want - h.lift) * 7, -620, 620); } else h.vel += clamp((g.holding ? ORT.rise : -ORT.sink) - h.vel, -2200 * dt, 2200 * dt);
      h.lift = clamp(h.lift + h.vel * dt, 0, ORT.top); if (h.lift <= 0 || h.lift >= ORT.top) h.vel = 0;
    }
    const s = this.sway(h), ease = 1 - smooth(clamp(h.t / 0.55, 0, 1)), gone = clamp((h.u - PLACES[h.place].end + 260) / 260, 0, 1); if (m.move !== 'frei') h.lift = s;
    r.y = this.top(h.u) - (m.move === 'frei' ? h.lift * (1 - smooth(gone)) + s : s) - h.from * ease;
    if (m.act === 'mal') { h.path.push(r.x, r.y); if (h.path.length > 1400) h.path.splice(0, 200); }
    r.vx = (r.x - px) / dt; r.vy = (r.y - py) / dt; r.speed = ORT.speed; r.invuln = Math.max(r.invuln, 0.3);
    const tilt = clamp(Math.atan2(r.vy, r.vx), -0.8, 0.8) * (m.move === 'frei' ? 0.6 : 0.85); r.angle = h.turn ? tilt * (1 - Math.sin(h.turn * Math.PI)) - TAU * h.turn : r.angle + Math.atan2(Math.sin(tilt - r.angle), Math.cos(tilt - r.angle)) * Math.min(1, dt * 12);
    for (const o of g.world.coins) { if (o.x > r.x + 50) break; if (!o.taken && o.x > r.x - 50 && Math.abs(o.y - r.y + 28) < 70) o.pulled = true; }
    if (h.place === 'tor' && !h.gate && h.u > PLACES.tor.gate - 330) { h.gate = h.good >= 2 ? 1 : 2; h.gateAge = 0; if (m.gate !== 'drueber') g.emit('ortGate', { how: m.gate, solved: h.good >= 2, x: h.x0 + PLACES.tor.gate, y: g.world.groundAt(h.x0 + PLACES.tor.gate) }); } if (h.gate) h.gateAge += dt;
    if (h.u >= PLACES[h.place].end) this.end();
  }

  /** Die nächste offene Aufgabe und wie viele Sekunden es bis dahin sind. */
  get next() { const h = this.here, b = h?.beats.find(b => b.got === null); return b ? { b, wait: (b.at - h.u) / ORT.speed } : null; }

  push() {
    const h = this.here, n = this.next; if (!n || h.how.act !== 'tipp' || h.lock) return;
    if (n.wait < ORT.early) this.hit(n.b); else if (n.wait < 0.9) { h.lock = ORT.lock; this.game.emit('ortMiss', { soft: true }); }
  }

  /** Wischen; true, damit die Eingabe als benutzt gilt. */
  swipe(dir) {
    const h = this.here, n = this.next; if (h.how.act !== 'wisch' || !n || h.lock) return false; if (n.wait > ORT.swipe) return false;
    if (dir === n.b.dir) this.hit(n.b); else { h.lock = 0.15; this.game.emit('ortMiss', { soft: true }); } return true;
  }

  hit(b) {
    const g = this.game, h = this.here; b.got = true; b.age = 0; b.high = h.lift; h.good++; g.stats.coins += 2;
    g.trickPoints += 50 * g.mult; g.emit('ortHit', { n: h.good, i: b.i, place: h.place, kind: h.kind, fx: h.how.fx });
  }
  fail(b) { b.got = false; b.age = 0; this.game.emit('ortMiss', { i: b.i }); }

  end() {
    const g = this.game, r = g.rider, h = this.here, n = h.good, k = g.line(r.x).k, vx = 680; this.here = null; g.active = null; g.aim = null; h.show.done = true;
    h.show.over = { how: h.how, kind: h.kind, good: n, beats: h.beats, path: h.path, gate: h.gate, gateAge: h.gateAge ?? 0 };
    g.leave2({ vx, vy: Math.min(k * vx, 160) - 420 }); g.avalanche.x = Math.min(g.avalanche.x, r.x - ORT.lead); g.slack = Math.max(g.slack, 2300); g.charge = Math.max(g.charge, ORT.back + n * 0.1); g.spent = false; g.safeUntil = Math.max(g.safeUntil, g.time + 3); r.invuln = Math.max(r.invuln, 2);
    for (let i = 1; i <= 4 + n * 4; i++) { const t = 0.1 + i * 0.07; g.world.coins.push({ x: r.x + vx * t, y: Math.min(r.y - 26 + r.vy * t + g.gravity * t * t / 2, (g.world.groundAt(r.x + vx * t) ?? Infinity) - 28), taken: false }); } g.world.coins.sort((a, b) => a.x - b.x);
    g.stats.coins += ORT.coins[n]; g.boost = Math.min(4, g.boost + 0.4 + n * 0.4); g.trick(h.how.name, ORT.points[n]); if (n > 1) g.stats.orte++;
    g.emit('ortDone', { place: h.place, kind: h.kind, good: n, of: 3, solved: n > 1, coins: ORT.coins[n], name: h.how.name });
  }
}
