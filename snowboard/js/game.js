// Spielregeln und Fahrphysik. Kein DOM; Darstellung und Ton lesen den Zustand
// und die Ereignisse aus drainEvents().
import { World, Cave, GEYSER, LEAP, STEP, PLUNGE, freeCourse, KICK, LOOP } from './world.js';
import { mapOf } from './maps.js';
import { TRICKS, trickOf, AGAIN } from './tricks.js';
import { HELP } from './pets.js';
import { GEMS } from './gems.js';
import { Gang, dice } from './gang.js';
import { Raupe } from './raupe.js';
import { Sturm } from './sturm.js';
import { Gondel } from './gondel.js';
import { Ballons } from './ballon.js';
import { Taxi } from './taxi.js';
import { Ufo } from './ufo.js';
import { Surf } from './surf.js';
import { takeWing, maneuver, fly } from './flug.js';
import { Wal } from './wal.js';
import { Ort } from './ort.js';
import { Toys, TOYS } from './globus.js';
import { startWerk, windUp, unwind, stepWerk, dash } from './werk.js';
import { Portal } from './portal.js';
import { Pizza } from './pizza.js';

export const UNITS_PER_M = 25;
const G = 1300;
const JUMP = 560;
const SLIDE = 0.55;
const DRAG = 0.45;
const MAX_SPEED = 1050;
const FLIP_RATE = 7.8;
const HOLD_DELAY = 0.13;   // so lange nach dem Absprung gilt Halten noch als Tippen
const RAIL_WAIT = 0.11;    // auf der Schiene: so lange kann aus einem Tippen noch ein Wischen werden
const LIFT_MAX = 900;     // höchster Schwung nach oben, den der zweite Wisch geben darf
const LATE = 0.08;         // so knapp vor dem Ende gilt ein Trick bei der Landung als geschafft
const COYOTE = 0.09;       // Sprung kurz nach der Schanzenkante
const BUFFER = 0.1;        // Sprung kurz vor der Landung
const COMBO_TIME = 5;
const TAU = Math.PI * 2;

const FLIP_NAMES = ['', 'Backflip', 'Doppel-Backflip', 'Dreifach-Backflip', 'Wahnsinns-Flip'];
const FLIP_POINTS = [0, 200, 500, 900, 1500];
const MOUNTS = {
  duck: { speed: 1.09, jump: 1.05, flip: 1.12 },
  yeti: { speed: 1.14, jump: 1.12, flip: 0.55 }, // schwerer Brocken: dreht träge
  belly: { speed: 1.22, jump: 0.85, flip: 0.55 }, // der Läufer rutscht auf dem Bauch
  snowmobile: { speed: 1.32, jump: 0.98, flip: 0.85 },
  glider: { speed: 1, jump: 1, flip: 1 },
  racer: { speed: 1, jump: 1, flip: 1 },
};
/** Wie die Reittiere auf jeder Map heißen; herd: wer schon reitet, bekommt sie als Gefolge. */
export const MOUNT_NAMES = {
  berg: { duck: 'Enten-Rutsche', yeti: 'Yeti-Ritt', snowmobile: 'Schneemobil', glider: 'Glider-Flug', herd: 'Enten-Gefolge' },
  vulkan: { duck: 'Salamander-Rutsche', yeti: 'Golem-Ritt', snowmobile: 'Magma-Buggy', glider: 'Phönix-Flug', herd: 'Salamander-Gefolge' },
  wueste: { duck: 'Fuchs-Rutsche', yeti: 'Kamel-Ritt', snowmobile: 'Fliegender Teppich', glider: 'Falken-Flug', herd: 'Fuchs-Gefolge' },
  stadt: { duck: 'Quietsche-Rutsche', yeti: 'Roboter-Ritt', snowmobile: 'Schwebe-Motorrad', glider: 'Drohnen-Flug', herd: 'Quietsche-Gefolge' },
  rummel: { duck: 'Pony-Rutsche', yeti: 'Teddy-Ritt', snowmobile: 'Autoscooter', glider: 'Einhorn-Flug', herd: 'Pony-Gefolge' },
  gipfel: { duck: 'Hasen-Rutsche', yeti: 'Steinbock-Ritt', snowmobile: 'Eissegler', glider: 'Bartgeier-Flug', herd: 'Hasen-Gefolge' },
  ski: { duck: 'Dackel-Rutsche', yeti: 'Bernhardiner-Ritt', snowmobile: 'Whirlpool-Fahrt', glider: 'Dohlen-Flug', herd: 'Dackel-Gefolge' },
  globus: { duck: 'Pinguin-Rutsche', yeti: 'Plüsch-Rentier', snowmobile: 'Teetassen-Fahrt', glider: 'Papierkranich-Flug', herd: 'Pinguin-Gefolge' },
};
// Glider: Flugzeit in Sekunden, höchste und tiefste Flughöhe über der Piste, Steig- und Sinktempo
// flap: Schwung und Dauer eines Flügelschlags beim Tippen
const FLY = { time: 6, speed: 720, top: 620, low: 70, climb: 300, sink: 230, flap: 560, beat: 0.24 };
/** Superkräfte der Figuren; time = Wirkdauer in Sekunden, cost = Trickpunkte (ohne Multiplikator) bis zur vollen Anzeige. */
export const POWERS = {
  rakete: { name: 'Raketenschub', time: 3.5, cost: 1000 },
  eis: { name: 'Eiszauber', time: 7, cost: 1000 },
  bruell: { name: 'Yeti-Brüller', time: 3, cost: 900 },
  schirm: { name: 'Gleitschirm', time: 5, cost: 1000 },
  mond: { name: 'Mondsprung', time: 6, cost: 900 },
  werfer: { name: 'Rocket Launcher', time: 7, cost: 850 },
  // Kräfte der geheimen Figuren
  kugel: { name: 'Riesenschneeball', time: 5, cost: 1000 },
  glut: { name: 'Goldglut', time: 6, cost: 1000 },
  griff: { name: 'Bandagen-Griff', time: 8, cost: 900 },
  duese: { name: 'Raketenrucksack', time: 5, cost: 1000 },
  feder: { name: 'Sprungfedern', time: 6, cost: 950 },
  bahn: { name: 'Polarlicht-Bahn', time: 7, cost: 850 },
  glocke: { name: 'Riesen-Kuhglocke', time: 6, cost: 1000 },
  flug: { name: 'Ikarusflug', time: 9, cost: 1000 },
  werk: { name: 'Aufziehwerk', time: 8.5, cost: 1000 },
};
/** Mit jeder Stufe der Figur wirkt die Superkraft länger und braucht weniger Punkte. */
export const powerAt = (kind, level = 1) => ({ time: POWERS[kind].time * (1 + 0.12 * (level - 1)), cost: POWERS[kind].cost * (1 - 0.07 * (level - 1)) });
const COIN_CHARGE = 14;   // auch Münzen und Fahrzeit laden auf, gerechnet in Trickpunkten
const TIME_CHARGE = 14;   // je Sekunde
const CLOSE = 600;        // ab hier sitzt die Lawine spürbar im Nacken
const GLIDE = { height: 185, speed: 640 };
const MOON_TOP = 380;     // ab hier bremst der Mondsprung den Aufstieg
const MOON = 0.3;         // Anteil der Schwerkraft beim Mondsprung
const CARRIES = ['rakete', 'eis', 'schirm', 'mond', 'kugel', 'griff', 'duese', 'feder', 'bahn', 'flug', 'werk']; // tragen weiter, als man sehen kann
const ROCKET = 900;
const DROP = 260;         // Schwung nach oben beim Absprung vom Glider
const ROLL = { speed: 800, throw: 1500, blast: 800 }; // Riesenschneeball: Tempo; so weit fliegt die Lawine zurück und so weit zerspringen Felsen, wenn er platzt
const MELT = { far: 850, pause: 0.16, coins: 4 }; // Goldglut: Reichweite, Takt, Münzen je Fels
const FROST = { speed: 760, throw: 1300, ahead: 300, low: 45, top: 6000, hold: 420, rest: 120, climb: 0.95, sink: 0.75, bend: 0.07, hop: 300 }; // Eiszauber: Tempo auf dem Eis; so weit liegt die Lawine danach zurück; so weit vor ihr entsteht die Bahn, tiefste und höchste Höhe, Höhe beim Halten ohne Ziel und ohne Finger übliche Höhe (wer hoch oben anfängt, bleibt oben); Steigung und Gefälle gegenüber der Piste, Krümmung je Stützpunkt; Absprung am Ende
const JET = { up: 400, down: 250, top: 430, low: 75, speed: 700 }; // Raketenrucksack: Steigen beim Halten, Sinken beim Loslassen, größte und kleinste Höhe
const LIGHTS = { speed: 790, high: 175, wave: 70, step: 20 }; // Polarlicht-Bahn: Tempo, mittlere Höhe über der Piste, Wellen, Abstand der Stützpunkte
const BELL = { every: 0.8, far: 560, push: 150, pull: 420 }; // Kuhglocke: Takt, so weit zerspringen Felsen, so weit weicht die Lawine, so weit fliegen Münzen heran
/** Höhe und Neigung einer Schiene; die Polarlicht-Bahn ist gekrümmt und hat Stützpunkte. */
export function railAt(rail, x) {
  if (!rail.ys) { const k = (rail.y1 - rail.y0) / (rail.x1 - rail.x0); return { y: rail.y0 + k * (x - rail.x0), k }; }
  const f = Math.max(0, Math.min(rail.ys.length - 1.001, (x - rail.x0) / LIGHTS.step)), i = Math.floor(f), a = rail.ys[i], b = rail.ys[i + 1]; return { y: a + (b - a) * (f - i), k: (b - a) / LIGHTS.step };
}
const SPRING = { lift: 640, flip: 1.3, coins: 1 }; // Sprungfedern: Schwung nach jeder Landung, Drehtempo, Münzen je Hüpfer
const RELOAD = 0.4;       // Rocket Launcher: Sekunden zwischen zwei Schüssen
const SHOW = { coins: 25, points: 300, boost: 1.6 }; // Lohn einer Paradestrecke
const SURGE = 560;        // so nah rückt die Lawine auf der Paradestrecke des Brüllers heran
const HOLD = { flug: 0.15, werk: 0.2, glut: 0.5, bahn: 0.3, griff: 0.25 }; // so zäh kommt die Lawine während dieser Kräfte voran: angetaut, geblendet, gefesselt, unter ihm verloren
const DAZZLE = 1500;      // so weit liegt sie nach der Polarlicht-Bahn zurück
const WHIP = { far: 240, speed: 660 }; // Bandagen: so weit räumen sie Felsen weg, so schnell ziehen sie
const KNOCK = 200;        // so weit wirft ein Treffer die Lawine zurück
const ROAR = 950;         // Abstand, auf den der Brüller die Lawine mindestens zurückwirft
const CRACK = 0.13;       // so lange hält eine brüchige Stelle noch
const LIFT = 1240;        // Schwung des Geysirs, der aus dem Lavatunnel führt
const HEAD = 58;          // Platz für den Kopf unter der Höhlendecke
const CALM = 560;         // Höchsttempo der Lawine, solange Gang, Raupe, Wirbelsturm, Gondel oder Ufo dran sind
const TUNNEL = 46;        // so tief im Tor verschwindet man; draußen kommt man ebenso tief darin wieder heraus
const CAVE_LEAD = 700;    // näher kommt die Lawine oben nicht, solange man unten ist
const TOWER = { coins: 15, points: 200, boost: 1.2 }; // Lohn für den Hochweg bis zum Ende
const RACE = { time: 5, speed: 1050 }; // Raketenschlitten: Sekunden und Tempo
const FREE = { jump: 1.12, push: 70, air: 0.5, tap: 1.12, leap: 0.72, sink: 560 }; // Freeride: mehr Grundtempo, halbe Schwerkraft in der Luft; tap: so viel länger fliegt, wer auf der Schanze tippt
const SOAR = 0.6;         // Anteil der Schwerkraft, solange man über einen Steilhang segelt
const FALL = { pull: 0.7, max: 480 }; // sanfter Fall: weniger Zug nach unten und höchstens so schnell auf die Piste zu
const WING = { pull: 0.5, sink: 230 }; // Gleitschirm: halbe Schwerkraft, also doppelt so lange und so weit
const PERFECT = 0.3, FEVER = 3; // so gerade muss eine Landung sein, so viele in Folge braucht der Punkterausch
const BELLY = 5;          // so viele Sekunden rutscht ein gestürzter Läufer auf dem Bauch
const HEAVY = 1.2;        // ab dieser Flugzeit zertrümmert die Landung Felsen
const PUFF = { time: 0.42, lift: 130, sink: 50, taps: 9 }; // Luftkissen mit den Enten: so lange trägt ein Tipp, so viele gibt es je Flug
const SKY = { ask: 2.2, rise: 1.3, more: 0.07, extra: 0.45, climb: 2500, vmax: 720, g: 700, vx: [500, 540, 460, 580, 420, 620] }; // hoher Flug: nur wer in den letzten `ask` Sekunden nach oben wischt; Steigen in Sekunden, je Tipp etwas länger, dann der lange Fall
const REPEAT = [1.25, 0.7, 0.45, 0.3]; // Freeride: Wert eines Tricks, je nachdem, wie oft er unter den letzten fünf war
const OVERTIME = 4;       // so lange darf der letzte Sprung noch zu Ende gehen
const NO_MODS = { speed: 1, jump: 1, flip: 1, tolerance: 1, combo: 1, magnet: 1 };

const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const toward = (v, target, d) => v < target ? Math.min(target, v + d) : Math.max(target, v - d);

export class Game {
  constructor({ seed = 1, board = {}, world, power = null, level = 1, tricks = [], pet = null, rescue = false, helmet = false, gang = false, free = null, map = free ? 'park' : 'berg' } = {}) {
    this.world = world ?? new World(seed, free ? freeCourse(mapOf(map).course) : mapOf(map).course, power, free ? false : gang);
    // Freeride: free = { time: Sekunden oder Infinity }. Keine Lawine, kein Aus; es zählen nur die Tricks.
    this.free = free; this.recent = [];
    this.gang = gang && !free ? new Gang(this, seed) : null; // die Schneeball-Gang
    this.raupe = gang && !free ? new Raupe(this, dice(seed ^ 0xBA66)) : null; // die wilde Pistenraupe
    this.sturm = gang && !free ? new Sturm(this) : null; this.gondel = gang && !free ? new Gondel(this) : null; this.ufo = gang && !free ? new Ufo(this, dice(seed ^ 0x0F0)) : null; this.ballons = gang && !free ? new Ballons(this) : null;
    this.taxi = free ? null : new Taxi(this, dice(seed ^ 0x7A1)); this.streak = 0; this.fever = false; // Tier-Taxi; perfekte Landungen in Folge und der Punkterausch danach
    this.surfer = gang && !free ? new Surf(this) : null; this.wal = gang && !free ? new Wal(this) : null; this.portal = gang && !free ? new Portal(this) : null; this.pizza = gang && !free ? new Pizza(this) : null;
    this.ort = gang && !free ? new Ort(this) : null; // Kraftorte
    this.toys = new Toys(this); // Spielzeug der Schneekugel
    this.host = null; // was den Fahrer im Zustand 'roof' gerade trägt: Raupe, Wirbelsturm, Gondel oder Ufo
    this.map = map; this.feel = { air: 1, pace: 1, rail: 1, ...(free ? { air: FREE.air } : mapOf(map).course.feel) }; // Fahrgefühl der Map
    this.mods = { ...NO_MODS, ...board };
    this.world.ensure(2400);
    this.time = 0;
    this.trickPoints = 0;
    this.mult = 1;
    this.comboTime = 0; this.rescue = rescue && !free; this.helmet = helmet && !free; this.double = false; this.counted = 0; this.magnet = false; this.safeUntil = 0; // Items: Rettungssprung dabei, Magnet an, bis wann Abgründe nichts tun
    this.boost = 0;
    this.ability = power;
    this.strength = power && powerAt(power, level);
    this.hidden = null; // geheimer Ort: { kind, outer, lead }
    this.above = null; // { world, deck }, solange man auf der unteren Ebene fährt
    this.pending = null; // Eingang gefunden, gewechselt wird am Ende des Schritts
    this.tricks = tricks; // gekaufte Tricks
    this.pet = pet; this.petWait = 0; this.petSaved = false; // Begleiter: Kennung, Pause bis zur nächsten Hilfe, Rettung verbraucht
    this.lastStunt = null;
    this.wait = 0; // Sprung von der Schiene, der noch ein Trick werden kann
    this.charge = power ? 0.5 : 0; // die erste Kraft kommt früh im Lauf
    this.active = null; // { kind, left }
    this.aim = null; // Eiszauber: Höhe, zu der der Finger zeigt
    this.spent = false;
    this.slack = 1000; // weiter bleibt die Lawine nicht zurück
    this.over = false;
    this.overReason = null;
    this.holding = false;
    this.holdTime = 0;
    this.armed = false; // Drehen erlaubt nur ein Druck, der den Sprung auslöst oder in der Luft beginnt
    this.buffer = 0;
    this.events = [];
    this.shots = []; // fliegende Raketen des Rocket Launchers
    this.avalanche = { x: -850, speed: 0 };
    this.stats = {
      distance: 0, coins: 0, flips: 0, bestFlip: 0, grind: 0, mounts: 0, ducks: 0, flights: 0, caves: 0, towers: 0, sleds: 0, plunges: 0, gangs: 0, raupen: 0, storms: 0, swings: 0, ufos: 0, balloons: 0, guests: 0, surfs: 0, whales: 0, portals: 0, pizzas: 0, splats: 0, geysers: 0, stars: 0, fevers: 0, gems: 0, combos: 0, loops: 0,
      smashed: 0, gaps: 0, maxMult: 1, crashes: 0, cleanRun: 0, powers: 0, stunts: 0, shows: 0, orte: 0, shakes: 0, secrets: 0,
    };
    this.cleanStart = 0;
    const slope = this.world.slopeAt(0);
    this.rider = {
      x: 0, y: this.world.groundAt(0), vx: 0, vy: 0, speed: 260, angle: Math.atan(slope),
      spin: 0, rot: 0, state: 'ground', mount: null, herd: false, airTime: 0, jumped: false,
      rail: null, floor: null, grindStart: 0, crashTime: 0, invuln: 0, ghost: false, rocketed: false, flips: 0, fly: 0, flap: 0, rise: 0, sky: false, more: 0, puff: 0, puffs: 0, heavy: 0, belly: 0, wing: 0, race: 0, plunge: null, loop: null, turn: 0,
      blue: false, over: null, leap: false, // Spuren der geheimen Eingänge
      saucer: false, stunt: null, done: [], // laufender Trick { id, left, time } und geschaffte, die auf die Landung warten
    };
  }

  get score() { return (this.free ? 0 : Math.floor(this.stats.distance)) + this.trickPoints; }
  /** Restzeit im Freeride. */
  get left() { return this.free ? Math.max(0, this.free.time - this.time) : Infinity; }

  drainEvents() { const e = this.events; this.events = []; return e; }
  emit(type, data) { this.events.push({ type, x: this.rider.x, y: this.rider.y, ...data }); }
  mod(name) { return this.mods[name] * (MOUNTS[this.rider.belly > 0 ? 'belly' : this.rider.mount]?.[name] ?? 1); }

  // ---- Eingabe ----

  press() {
    if (this.over || this.holding) return;
    this.holding = true;
    this.holdTime = 0;
    const r = this.rider; r.next = null;
    if (this.surfer?.open) return this.surfer.take(); // dicht vor der Lawine: hinauf auf ihren Kamm
    if (this.toys.beat()) return; // Trommel voraus: Tippen im Takt
    if (this.toys.push()) { this.grip = { angle: r.angle, rot: r.rot, at: this.time }; return; } // schwerelos: ein Stups nach oben
    if (this.drawing) return; // der Finger zeichnet, sie springt nicht ab
    if (r.mount === 'glider' && r.rise > 0) { const more = Math.min(SKY.more, SKY.extra - r.more); r.rise += more; r.more += more; r.flap = FLY.beat; this.emit('flap'); return; } // im Steigflug: jeder Tipp trägt höher
    if (r.mount === 'glider') { // Flügelschlag; nahe der größten Höhe trägt er immer weniger
      const l = this.line(r.x), up = clamp((FLY.top - (l.y - r.y)) * 4, 0, FLY.flap);
      r.flap = FLY.beat; r.vy = Math.min(r.vy, l.k * r.vx - up); this.emit('flap'); return;
    }
    if (r.state === 'roof') return this.host.push();
    if (r.state === 'loop') { if (!r.loop.star && Math.abs(r.turn - Math.PI) < 0.62) { r.loop.star = true; this.stats.coins += 3; this.emit('loopStar'); } return; }
    this.grip = { angle: r.angle, rot: r.rot, at: this.time };
    if (r.state === 'grind' && !r.mount && (r.stunt || this.tricks.includes('schiene'))) this.wait = RAIL_WAIT;
    else if (r.state === 'ground' && this.onKicker()) this.onKicker().tap = true; // die Schanze wirft selbst, nie zu früh
    else if (r.state === 'ground' || r.state === 'grind') this.jump();
    else if (r.state === 'crash') r.crashTime -= 0.22;
    else if (!r.jumped && (r.airTime < COYOTE || this.skims)) this.jump();
    else { this.holdTime = this.cushion() ? 0 : HOLD_DELAY; this.armed = true; this.buffer = BUFFER; }
  }

  /** Hebt der Fahrer nur knapp über einer Bodenwelle ab? Dann kann er trotzdem noch springen. */
  get skims() { const r = this.rider; return r.state === 'air' && !r.jumped && r.airTime < 0.8 && this.line(r.x).y - r.y < 34; }

  /** Luftkissen: Mit den Enten trägt jeder Tipp in der Luft ein Stück weiter, gegen Ende immer schwächer. */
  cushion() {
    const r = this.rider;
    if (r.state !== 'air' || r.plunge || r.airTime < 0.12 || !(r.mount === 'duck' || r.herd) || r.puffs >= PUFF.taps || r.stunt) return false;
    const weak = 1 - r.puffs / PUFF.taps, k = this.line(r.x).k; r.puffs++; r.puff = PUFF.time;
    r.vy = Math.min(r.vy, k * r.vx - PUFF.lift * weak); this.emit('cushion', { weak });
    return true;
  }

  release() {
    this.holding = false;
    if (this.wait > 0) this.leap();
  }

  /** Der Kraftknopf des Nussknackers: gedrückt und losgelassen. drop: angehalten, kein Schuss. */
  turn() { windUp(this); }
  unturn(drop) { unwind(this, drop); }

  /** Der aufgeschobene Sprung von der Schiene; er zählt auch noch, wenn sie inzwischen zu Ende ist. */
  leap() {
    const r = this.rider;
    this.wait = 0; this.holdTime = 0;
    if (!r.stunt && (r.state === 'grind' || (r.state === 'air' && !r.jumped && r.airTime < COYOTE))) this.jump();
  }

  /** Wischen: 'up', 'down', 'left' oder 'right'. true, wenn ein Trick beginnt oder vorgemerkt ist. fresh: neue Eingabe, nicht derselbe lange Wisch. */
  stunt(dir, fresh = false) {
    const r = this.rider, onRail = r.state === 'grind';
    if (this.drawing) return false;
    if (r.state === 'roof' && this.host?.swipe) return this.host.swipe(dir);
    if (this.active?.kind === 'flug' && r.state === 'air' && !this.over) return maneuver(this, dir);
    if (dir === 'up' && r.sky && r.mount === 'glider' && !this.over) { r.sky = false; r.rise = SKY.rise; r.more = 0; this.holding = false; this.emit('skyUp'); return true; }
    const one = r.stunt ?? (r.ended && this.time - r.ended.over < AGAIN ? r.ended : null); // läuft noch oder ist gerade erst zu Ende
    const big = one && !r.mount && !r.ghost && !this.over && !this.floating && (r.state === 'air' || onRail) && (fresh || this.grip?.at > one.at) && TRICKS.find(x => x.twice === one.id && (x.dir === 'rail' || x.dir === dir) && this.tricks.includes(x.id));
    if (big) { // zweimal in dieselbe Richtung: aus dem Trick wird der große; ist die Schiene zu kurz, geht er mit einem Satz in der Luft weiter
      const time = big.time; if (onRail && (r.rail.x1 - r.x) / Math.max(200, r.vx) < time + 0.03) { this.endGrind(); this.takeOff(); r.jumped = true; }
      this.holding = false; this.wait = 0; this.armed = false; this.buffer = 0;
      if (r.state === 'air' && !this.soarFor(time)) { this.emit('tooLow'); return true; }
      r.stunt = { id: big.id, left: time, time, at: this.time }; r.next = null; r.ended = null; r.spin = 0; this.emit('stuntStart', { id: big.id, big: true }); return true;
    }
    if (r.stunt && r.state === 'air' && (fresh || this.grip?.at > r.stunt.at) && this.tricks.includes(TRICKS.find(x => x.dir === dir)?.id)) { // zu früh gewischt: kommt gleich danach
      r.next = dir; this.holding = false; this.armed = false; this.buffer = 0; return true;
    }
    if (this.over || r.stunt || r.mount || r.ghost || this.floating || (r.state !== 'air' && !onRail)) return false;
    const t = TRICKS.find(x => !x.twice && x.dir === (onRail ? 'rail' : dir) && this.tricks.includes(x.id));
    if (!t) return false;
    // Die Berührung selbst hat schon eine Drehung begonnen: zurücknehmen
    if (!onRail && this.grip && this.time - this.grip.at < 0.3 && r.rot - this.grip.rot < 1.2) { r.angle = this.grip.angle; r.rot = this.grip.rot; }
    this.holding = false; this.wait = 0; this.buffer = 0; this.armed = false; r.spin = 0;
    r.stunt = { id: t.id, left: t.time, time: t.time, at: this.time };
    this.emit('stuntStart', { id: t.id });
    return true;
  }

  /** Die obere Strecke, auch wenn man gerade darunter fährt. */
  get surface() { return this.above?.world ?? this.world; }

  /** Brüchige Stellen: Berühren lässt sie knacken, kurz darauf geben sie nach. */
  stepDeck(dt) {
    const r = this.rider, w = this.world;
    if (this.above) return this.stepBelow();
    const tower = !this.hidden && w.towers?.find(t => !t.told && r.x > t.x0 - 520 && r.x < t.x0); if (tower) { tower.told = true; this.emit('towerAhead', { first: !this.toldTower }); this.toldTower = true; }
    const near = !this.hidden && w.decks.find(d => !d.told && r.x > d.x0 - 350 && r.x < d.lake); if (near) { near.told = true; this.emit('deckAhead', { first: !this.toldDeck }); this.toldDeck = true; }
    for (const d of w.decks) {
      if (r.x < d.x0) break;
      for (const t of d.thin) {
        if (t.broken || r.x < t.x0 || (r.x > t.x1 && !t.touched)) continue;
        if (!t.touched) { if (r.state !== 'ground' && r.state !== 'crash') continue; if (w.groundAt(r.x) - r.y > 3) continue; this.emit('crack'); }
        if ((t.touched += dt) < CRACK) continue;
        if (r.state !== 'ground' && r.state !== 'crash') { t.touched = Infinity; continue; } // gerade noch abgesprungen
        if (r.x < t.x1 + 60) return this.breakIn(d, t);
      }
    }
  }

  breakIn(deck, thin) {
    const r = this.rider, crashed = r.state === 'crash';
    thin.broken = { x0: r.x - 46, x1: r.x + 70 + r.vx * 0.46 };
    this.above = { world: this.world, deck, inside: false };
    this.world = deck.below; this.world.ensure(r.x + 2400);
    Object.assign(r, { state: 'air', vy: 160, spin: 0, rot: 0, flips: 0, airTime: 0, jumped: true, over: null, leap: false, blue: false, crashTime: 0 });
    if (crashed) r.angle = 0;
    r.invuln = Math.max(r.invuln, 1.1); this.armed = false; this.holding = false; this.wait = 0;
    this.stats.caves++;
    this.emit('breakIn');
  }

  stepBelow() {
    const r = this.rider, a = this.above, low = this.world, d = a.deck;
    if (d.lift && r.x > d.lift) { // der Geysir schleudert einen durch die Decke
      this.world = a.world; this.above = null;
      if (r.stunt) { r.done.push(r.stunt.id); r.stunt = null; } this.settle();
      if (r.state === 'grind') this.endGrind();
      Object.assign(r, { state: 'air', vy: -LIFT, vx: clamp(r.vx, 420, 560), ghost: true, airTime: 0, rot: 0, spin: 0, flips: 0, jumped: true, angle: 0, crashTime: 0 });
      r.speed = r.vx; r.invuln = Math.max(r.invuln, 1.4); this.armed = false;
      d.out = { x0: r.x + 60, x1: r.x + 300 };
      this.emit('geyser'); this.emit('climbOut');
      return;
    }
    if (!d.lift && r.x >= d.x1 + STEP) { this.world = a.world; this.above = null; this.emit('climbOut'); return; }
    // Die Decke begrenzt Sprünge, sobald man einmal darunter ist
    const lid = low.roofAt(r.x) + HEAD;
    if (r.y > lid) a.inside = true; else if (a.inside) { r.y = lid; r.vy = Math.max(r.vy, a.world.slopeAt(r.x) * r.vx); }
    if (r.state === 'crash') return;
    for (const s of low.spikes) {
      if (s.x > r.x + 60) break;
      if (s.hit || Math.abs(s.x - r.x) > 28 || r.y - 54 > s.tip) continue;
      if ((r.mount && r.mount !== 'duck') || (this.active && this.active.kind !== 'bruell')) { s.hit = true; this.stats.smashed++; this.emit('hit', { x: s.x, y: s.tip }); }
      else if (r.invuln <= 0) { s.hit = true; this.emit('hit', { x: s.x, y: s.tip }); this.bail(); return; }
    }
  }

  /** Hinein in den geheimen Ort der Map. Die Lawine wartet draußen. */
  enterSecret(kind) {
    this.goInside(kind, new Cave(this.rider.x, Math.round(this.rider.x))); this.stats.secrets++;
    this.emit('secret', { kind });
  }

  /** Hinein in eine andere Welt; die Strecke draußen bleibt stehen. */
  goInside(kind, cave) {
    const r = this.rider, outer = this.world;
    r.done.push(...(r.stunt ? [r.stunt.id] : [])); r.stunt = null; this.settle();
    if (r.mount === 'glider') r.mount = null;
    this.hidden = { kind, outer, lead: clamp(r.x - this.avalanche.x, 700, 1000) };
    this.world = cave; this.shots = [];
    this.drop(cave.groundAt(r.x) - 230, clamp(r.vx, 480, 620));
  }

  /** Name und Fahrgefühl der Map, auf der man gerade fährt. */
  setPlace(map) { this.map = map; this.feel = { air: 1, pace: 1, rail: 1, ...mapOf(map).course.feel }; }

  /** Eine gute Stelle ab x für die Rückkehr auf die Piste: ohne Fels, Abgrund und Kanten. */
  clearing(outer, x) {
    const clear = () => { outer.ensure(x + 2400); return outer.groundAt(x) != null && !outer.gaps.some(g => g.x1 > x - 200 && g.x0 < x + 1100) && !outer.rocks.some(k => k.x > x - 50 && k.x < x + 700) && !outer.rails.some(k => k.x1 > x - 50 && k.x0 < x + 300) && !outer.decks.some(d => d.x1 > x - 200 && d.x0 < x + 1100) && !outer.plunges.some(p => p.x > x - 200 && p.x < x + 1100); };
    const smooth = () => clear() && outer.slopeAt(x) > 0.12 && outer.slopeAt(x) < 0.46 && !outer.hangs.some(h => h.x1 > x - 200 && h.x0 < x + 700) && !outer.banks.some(b => b.x1 > x - 200 && b.x0 < x + 700) && outer.groundAt(x - 260) != null && Math.abs(outer.slopeAt(x - 120) - outer.slopeAt(x + 120)) < 0.3 && !outer.towers.some(t => t.x1 > x - 300 && t.x0 < x + 500) && !outer.loops.some(l => Math.abs(l.x - x) < 700) && !outer.huts.some(h => Math.abs(h.x - x) < 400);
    while (!smooth()) x += 60;
    for (const g of outer.gaps) if (g.x1 < x) g.counted = true; // nicht selbst übersprungen
    return x;
  }

  /** Zurück auf die Piste, an eine Stelle ohne Fels und Abgrund. */
  leaveSecret() {
    const r = this.rider, { outer, lead, kind } = this.hidden;
    const x = this.clearing(outer, r.x);
    this.hidden = null; this.world = outer; r.x = x - TUNNEL;
    // Draußen steht das Gegenstück zum Tor: Man fährt einfach aus ihm heraus auf die Piste
    outer.mouths.push({ x, y: outer.groundAt(x), kind }); outer.decor = outer.decor.filter(d => Math.abs(d.x - x) > 190); outer.mounts = outer.mounts.filter(m => Math.abs(m.x - x) > 260);
    this.drop(outer.groundAt(r.x), clamp(r.vx, 520, 660)); const th = Math.atan(outer.slopeAt(r.x)); Object.assign(r, { state: 'ground', jumped: false, angle: th, vx: r.speed * Math.cos(th), vy: r.speed * Math.sin(th) });
    this.avalanche.x = x - Math.max(lead, 900);
    this.emit('secretEnd', { kind });
  }

  drop(y, vx) {
    const r = this.rider;
    Object.assign(r, { floor: null, y, vx, vy: 0, speed: vx, state: 'air', angle: 0.3, spin: 0, rot: 0, flips: 0, rail: null, airTime: 0, jumped: true, ghost: false, blue: false, over: null, leap: false, crashTime: 0 });
    r.invuln = Math.max(r.invuln, 1.6); this.wait = 0; this.armed = false; this.holding = false;
  }

  stepSecrets() {
    const r = this.rider;
    if (this.hidden?.kind === 'portal') { if (r.x > this.world.exit) this.portal.leave(); return; }
    if (this.hidden?.kind === 'wal' && r.x > this.world.exit - 20) return this.wal.blow();
    if (this.hidden) { // kurz vor dem Tor geht es für jeden hinunter auf den Boden, damit man hineinfährt
      const w = this.world, near = w.exit - r.x; if (near < 520 && r.state === 'air') { r.stunt = null; r.vy += 2600 / 120; if (near < 120) r.y = Math.max(r.y, w.groundAt(r.x) - 70); }
      if (near < -TUNNEL) this.leaveSecret(); return;
    }
    for (const o of this.world.obelisks) if (!o.done && r.x > o.x) { o.done = true; if (r.state === 'air') r.over = o; }
    if (r.blue && r.flips > 0) this.pending = mapOf(this.map).course.secret;
    if (r.leap && r.state === 'air' && r.airTime > 0.28) this.pending = mapOf(this.map).course.secret;
    if (this.pending) { const kind = this.pending; this.pending = null; this.enterSecret(kind); }
  }

  /** Paradestrecken: Symbol einsammeln, Anfang, Belohnung am Ende. */
  stepShows() {
    const r = this.rider;
    for (const s of this.world.shows) {
      if (s.x > r.x + 60) break;
      if (!s.taken && !s.missed && Math.abs(s.x - r.x) < 60) { // reicht hoch genug, dass auch ein Sprung hindurchführt
        if (r.y < s.y - 190) continue;
        s.taken = true; s.crashes = this.stats.crashes; this.spent = false;
        if (this.active) { this.active.left = this.active.time; s.used = !s.ort; } else this.charge = 1;
        this.emit('showStart', { x: s.x, y: s.y, kind: s.kind, name: POWERS[s.kind].name, used: s.used, ort: s.ort });
      } else if (!s.taken && r.x > s.x + 60) s.missed = true;
      if (!s.begun && r.x > s.x0 - (s.kind === 'bruell' ? 320 : 0)) {
        s.begun = true;
        if (s.kind === 'bruell' && s.taken && !s.used && r.mount !== 'glider') { this.avalanche.x = Math.max(this.avalanche.x, r.x - SURGE); this.emit('surge'); }
      }
      if (!s.done && r.x > s.x1) {
        s.done = true; if (s.ort) continue;
        if (!s.used || this.stats.crashes > s.crashes || r.state === 'crash') continue;
        this.stats.shows++; this.stats.coins += SHOW.coins;
        this.boost = Math.min(4, this.boost + SHOW.boost); this.emit('boost', { flips: 0 });
        this.trick('Paradestrecke', SHOW.points);
        this.emit('showDone', { coins: SHOW.coins });
      }
    }
  }

  stepStunt(dt) {
    const r = this.rider;
    if (this.wait > 0 && (this.wait -= dt) <= 0) this.leap();
    if (r.state !== 'air') r.lifted = false;
    if (r.state !== 'air' && r.state !== 'grind') { r.stunt = null; r.ended = null; if (r.state === 'crash') r.done = []; return; }
    if (!r.stunt || (r.stunt.left -= dt) > 0) return;
    r.done.push(r.stunt.id); this.emit('stuntEnd', { id: r.stunt.id }); r.ended = { ...r.stunt, over: this.time }; r.stunt = null;
    if (r.state === 'grind') return this.settle();
    const next = r.next; r.next = null;
    if (next && this.clear(TRICKS.find(t => t.dir === next).time)) this.stunt(next);
  }

  /** Bleibt der Fahrer noch so lange in der Luft? */
  clear(time) {
    const r = this.rider;
    for (let t = 0.1; t <= time; t += 0.05) if (r.y + r.vy * t + this.gravity * t * t / 2 > (this.world.groundAt(r.x + r.vx * t) ?? Infinity)) return false;
    return true;
  }

  /** Der zweite Wisch gibt so viel Auftrieb, wie der große Trick braucht, aber nur einmal je Sprung. */
  soarFor(time) {
    const r = this.rider, vy = r.vy; if (this.clear(time)) return true;
    if (!r.lifted) for (let v = Math.min(vy, 0) - 40; v > -LIFT_MAX; v -= 40) { r.vy = v; if (this.clear(time)) { r.lifted = true; return true; } }
    r.vy = vy; return this.clear(time - LATE);
  }

  /** Geschaffte Tricks auszahlen: Boost, Münzen, Punkte. */
  settle() {
    const r = this.rider, list = r.done; r.done = [];
    for (const id of list) {
      const t = trickOf(id), coins = Math.ceil((this.lastStunt === id ? t.coins / 2 : t.coins) * (this.free ? 0.5 : 1));
      this.lastStunt = id; this.stats.stunts++; this.stats.coins += coins;
      this.boost = Math.min(4, this.boost + t.boost);
      this.emit('boost', { flips: 0 });
      this.trick(t.name, t.points);
      this.emit('stunt', { id, name: t.name, coins });
    }
  }

  /** Trägt eine Kraft den Fahrer gerade dauerhaft durch die Luft? */
  get floating() { const a = this.active; return ['schirm', 'duese', 'flug'].includes(a?.kind) || a?.kind === 'werk' && !!(a.ort || a.dash || a.wind != null); }

  get gravity() { return this.toys?.floating ? G * TOYS.katze.gravity : this.active?.kind === 'mond' ? G * MOON : G * (this.rider.soar ? Math.min(SOAR, this.feel.air) : this.feel.air) * (this.rider.wing === 2 ? WING.pull : 1); }

  /** Lohnt sich die Superkraft gerade? Dafür zeigt der Knopf „Jetzt!“. */
  get goodMoment() {
    const r = this.rider, w = this.world, near = r.x - this.avalanche.x < CLOSE;
    if (this.over || this.active || this.charge < 1) return false;
    if (near || r.state === 'crash') return true;
    if (this.ort?.near) return true;
    if (w.shows.some(s => s.taken && !s.used && !s.ort && r.x > s.x0 - (s.kind === 'bruell' ? 310 : 260) && r.x < s.x1)) return true;
    if (r.mount === 'glider') return false; // der Flug bringt einen schon über alles hinweg
    if (this.ability === 'rakete') return w.coins.filter(c => !c.taken && c.x > r.x && c.x < r.x + 1000).length >= 6;
    const big = r.mount && r.mount !== 'duck';
    return (!['bruell', 'werfer', 'glut', 'glocke'].includes(this.ability) && w.gaps.some(g => !g.ice && g.x1 > r.x && g.x0 < r.x + 800)) || (!big && w.rocks.some(k => !k.hit && k.x > r.x && k.x < r.x + (this.ability === 'werfer' ? 900 : 450)));
  }

  /** Reisetempo der Lawine, ohne das Aufholen bei großem Vorsprung: rollt langsam an, wird mit der Strecke schneller. */
  get rolling() {
    const m = this.stats.distance;
    return (430 + Math.min(300, m * 0.12) + m * 0.012) * Math.min(1, 0.55 + this.time * 0.09);
  }

  /** Tempo, auf das Superkräfte in der Luft beschleunigen: immer etwas schneller als die Lawine. */
  get airSpeed() { return Math.min(MAX_SPEED, Math.max(GLIDE.speed, this.rolling + 60)); }

  gain(points) {
    if (!this.ability || this.active || this.spent || this.charge >= 1) return;
    this.charge = Math.min(1, this.charge + points * (this.pet === 'eule' ? HELP.charge : 1) / this.strength.cost);
    if (this.charge === 1) this.emit('charged');
  }

  /** Höhe und Neigung der Piste, über Abgründen die gedachte Linie von Kante zu Kante. */
  line(x) {
    const g = this.world.gapAt(x);
    if (!g) return { y: this.world.groundAt(x), k: this.world.slopeAt(x) };
    const k = (g.y1 - g.y0) / (g.x1 - g.x0);
    return { y: g.y0 + k * (x - g.x0), k };
  }

  /** Senkrechtes Tempo nach dt in der Luft: hinauf mit voller Schwerkraft, hinunter sanfter und nie schneller als FALL.max auf die Piste zu. */
  falling(vy, vx, k, dt) {
    if (this.toys.floating) { const along = clamp(k, 0.2, 1.4) * vx; return Math.min(vy > along + TOYS.katze.sink ? vy - 900 * dt : along + TOYS.katze.sink, vy + this.gravity * dt); }
    if (this.active?.kind === 'mond') return vy + this.gravity * dt;
    const along = clamp(k, 0.2, 1.4) * vx, max = along + (this.rider.puff > 0 ? PUFF.sink : this.rider.wing === 2 ? WING.sink : this.free ? FREE.sink : FALL.max);
    if (vy > max) return toward(vy, max, 1800 * dt);
    return Math.min(max, vy + this.gravity * (vy > along && !this.free && this.rider.wing !== 2 && (this.rider.jumped || this.rider.airTime > 0.35) ? FALL.pull : 1) * dt);
  }

  /** Liegt da, wo man beim Loslassen gleich herunterkommt, überall Schnee? */
  get safeBelow() {
    const r = this.rider;
    for (let t = 0; t <= 1.1; t += 0.05) if (this.world.gapAt(r.x + r.vx * t)) return false;
    return true;
  }

  /** Rechnet den Absprung vom Glider voraus: Kommt man auf Schnee herunter, mit etwas Luft davor und dahinter? */
  get safeDrop() {
    const r = this.rider, w = this.world;
    let x = r.x, y = r.y, vy = Math.min(r.vy, 0) - DROP;
    for (let i = 0; i < 150 && y < this.line(x).y; i++) { vy = this.falling(vy, r.vx, this.line(x).k, 1 / 30); x += r.vx / 30; y += vy / 30; w.ensure(x + 600); }
    for (let d = -0.2; d <= 0.35; d += 0.05) if (w.gapAt(x + r.vx * d)) return false;
    return true;
  }

  /** Ist der Weg vor dem Glider frei von Klippen, sodass er hoch über die Wolken steigen kann? */
  get openSky() {
    const x = this.rider.x, w = this.world; w.ensure(x + 7000);
    return !(w.plunges ?? []).some(p => p.x > x && p.x < x + 7000);
  }

  /** Langer Fall: sucht ein Tempo nach vorn, mit dem man auf freier Piste landet; null, wenn es gerade keines gibt. */
  skyPath() {
    const r = this.rider, w = this.world, near = (o, a, b) => (o.x1 ?? o.x) > a && (o.x0 ?? o.x) < b;
    for (const vx of SKY.vx) {
      let x = r.x, y = r.y, vy = -DROP;
      for (let i = 0; i < 900 && y < this.line(x).y; i++) { vy = Math.min(SKY.vmax, vy + SKY.g / 30); x += vx / 30; y += vy / 30; w.ensure(x + 1500); }
      const free = (list, a, b) => !(list ?? []).some(o => near(o, x - a, x + b));
      if (free(w.gaps, 250, 1200) && free(w.rocks, 80, 650) && free(w.rails, 120, 420) && free(w.decks, 200, 900) && free(w.towers, 300, 700) && free(w.banks, 300, 700) && free(w.leaps, 500, 900) && free(w.huts, 250, 400) && free(w.plunges, r.x > x ? 0 : x - r.x, 1200)) return vx;
    }
    return null;
  }

  /** Superkraft auslösen; true, wenn sie bereit war. */
  usePower() {
    const kind = this.ability, r = this.rider;
    if (!kind || this.over || this.charge < 1 || r.loop || r.state === 'roof') return false;
    if (this.ort?.near) return this.ort.take();
    this.charge = 0;
    this.slack = 1900; // der Vorsprung aus einer Superkraft schmilzt nur langsam
    this.spent = true; // geladen wird erst wieder, wenn der Fahrer danach auf dem Boden steht
    this.active = { kind, left: this.strength.time, time: this.strength.time, next: 0.15 };
    this.stats.powers++;
    for (const s of this.world.shows) if (s.taken && !s.ort && r.x < s.x1) s.used = true;
    r.invuln = Math.max(r.invuln, 0.8);
    if (r.state === 'crash') r.crashTime = 0; // hilft sofort wieder auf
    this.emit('power', { kind, name: POWERS[kind].name });
    if (kind === 'bruell') {
      this.avalanche.x = Math.min(this.avalanche.x, r.x - ROAR);
      for (const k of this.world.rocks) if (!k.hit && k.x > r.x - 60 && k.x < r.x + 1200) this.smash(k);
    }
    if (kind === 'mond' && r.state !== 'crash') this.moonJump();
    if (kind === 'duese') this.ignite();
    if (kind === 'flug') takeWing(this);
    if (kind === 'werk') startWerk(this);
    if (kind === 'bahn') { this.lights(); this.slack = Math.max(this.slack, 1900); }
    return true;
  }

  /** Am Start angetipptes Item. true, wenn es wirkt. */
  startItem(id) {
    if (this.over || this.free || this.rider.loop || this.rider.state === 'roof') return false;
    if (id === 'magnet') { if (this.magnet) return false; this.magnet = true; }
    else if (id === 'startrakete') {
      if (this.active || this.rider.plunge) return false;
      this.active = { kind: 'rakete', left: 4, time: 4, next: 0.15 }; this.slack = Math.max(this.slack, 1900);
      if (this.rider.state === 'crash') this.rider.crashTime = 0;
    } else if (id === 'doppel') { if (this.double) return false; this.double = true; this.counted = this.stats.coins; }
    else if (id === 'ladung') { if (this.charge >= 1 || this.active || !this.ability) return false; this.charge = 1; this.spent = false; this.emit('charged'); }
    else if (id === 'gleiter') { if (this.rider.wing || this.rider.plunge || this.rider.mount === 'glider') return false; this.rider.wing = 1; }
    else if (id === 'kanone') {
      const a = this.avalanche, r = this.rider; if (this.hidden || r.x - a.x > 2200) return false; // so weit weg lohnt kein Schuss
      a.x = Math.min(a.x - 700, r.x - 1700); this.slack = Math.max(this.slack, 2100);
      this.shots.push({ x: r.x, y: r.y - 42, a: Math.PI, target: null, age: 0 }); this.emit('shot', { back: true });
    }
    else if (id === 'werfer') {
      const prey = this.gang?.prey, r = this.rider; if (!prey) return false;
      prey.aimed = true; this.shots.push({ x: r.x, y: r.y - 42, a: 0, target: prey, age: 0 }); this.emit('shot', { back: false });
    }
    else if (id === 'pfeife') {
      const r = this.rider; if (r.mount || r.plunge || r.ghost || !['ground', 'air'].includes(r.state)) return false;
      if (r.stunt) { r.stunt = null; r.next = null; }
      const kind = this.time * 120 & 1 ? 'yeti' : 'snowmobile'; r.mount = kind; r.angle = wrap(r.angle); this.armed = false;
      this.stats.mounts++; this.boost = Math.min(4, this.boost + 0.8); this.trick((MOUNT_NAMES[this.map] ?? MOUNT_NAMES.berg)[kind], 100); this.emit('mount', { kind, from: null });
    } else return false;
    this.emit('item', { id }); return true;
  }

  /** Rettungssprung: Die Lawine war schon da, jetzt geht es in hohem Bogen davon. */
  leapFree() {
    const r = this.rider;
    this.rescue = false; if (r.state === 'grind') this.endGrind();
    r.stunt = null; r.next = null; r.done = []; this.takeOff();
    Object.assign(r, { floor: null, jumped: true, ghost: true, crashTime: 0, angle: 0, spin: 0, rot: 0, flips: 0, airTime: 0, invuln: 3, vx: 980, speed: 980, vy: this.line(r.x).k * 980 - 1150 });
    this.safeUntil = this.time + 6; this.avalanche.x = r.x - 1900; this.slack = 2300; this.boost = Math.max(this.boost, 2);
    this.emit('rescue');
  }

  /** Raketenrucksack: eine Münzspur zeigt den Weg durch die Luft. */
  ignite() {
    const r = this.rider, w = this.world, from = r.x + 380, end = r.x + this.active.time * Math.max(JET.speed, this.airSpeed) * 0.92; if (r.stunt) r.stunt = null; r.next = null; w.ensure(end + 300);
    for (let x = from, i = 0; x < end; x += 54, i++) if (i % 9 < 7) w.coins.push({ x, y: this.line(x).y - 235 - Math.sin(i * 0.2) * 110, taken: false });
    w.coins.sort((a, b) => a.x - b.x);
  }

  /** Polarlicht-Bahn: ein leuchtendes Band, das vor den Füßen beginnt, sich in die Luft schwingt und wieder zur Piste führt. */
  lights() {
    const r = this.rider, w = this.world, x0 = r.x - 30, len = this.active.time * LIGHTS.speed, n = Math.round(len / LIGHTS.step); w.ensure(x0 + len + 900);
    if (r.mount === 'glider' || r.mount === 'racer') { this.emit('dismount', { kind: r.mount, by: 'bahn' }); r.mount = null; r.herd = false; r.race = 0; }
    const wide = Array.from({ length: n + 29 }, (_, i) => this.line(x0 + (i - 14) * LIGHTS.step).y), base = wide.slice(14, n + 15), lift = Math.max(0, this.line(r.x).y - r.y);
    const ys = base.map((_, i) => { let s = 0; for (let j = i; j <= i + 28; j++) s += wide[j]; // geglättet, damit Kanten der Piste nicht durchschlagen
      const u = i * LIGHTS.step, up = Math.min(1, u / 620), down = Math.min(1, (len - u) / 700), e = up * up * (3 - 2 * up), d = down * down * (3 - 2 * down);
      return Math.min(base[i] - 22 - 30 * e, (base[i] * (1 - e) + s / 29 * e) - 22 - lift * (1 - e) - ((LIGHTS.high + LIGHTS.wave * Math.sin(u / 330)) * d + 40) * e); });
    const rail = { x0, x1: x0 + len, y0: ys[0], y1: ys[n], ys, lights: true }; w.rails.push(rail); w.rails.sort((a, b) => a.x0 - b.x0);
    for (let x = x0 + 260, i = 0; x < rail.x1 - 200; x += 58, i++) if (i % 8 < 6) w.coins.push({ x, y: railAt(rail, x).y - 30 - (i % 24 > 15 ? 120 : 0), taken: false }); // mal auf dem Band, mal darüber für alle, die abspringen
    w.coins.sort((a, b) => a.x - b.x);
    if (r.state === 'grind') this.endGrind(); if (r.stunt) r.stunt = null; r.next = null; r.done = [];
    const at = railAt(rail, r.x); Object.assign(r, { state: 'grind', rail, floor: null, plunge: null, ghost: false, grindStart: r.x, y: at.y, angle: Math.atan(at.k), spin: 0, rot: 0, flips: 0, speed: Math.max(r.speed, 620) }); this.active.rail = rail; this.armed = false; this.emit('grindStart');
  }

  /** Folgt etwas gerade der Höhe des Fingers? */
  get sketching() { return this.drawing || !!this.ort?.draws; }
  /** Zeichnet sie gerade ihre Eisbahn und fährt darauf? */
  get drawing() { const a = this.active, r = this.rider; return a?.kind === 'eis' && r.state === 'grind' && !!a.rail && r.rail === a.rail; }

  /** Eiszauber: Unter ihren Füßen beginnt eine Bahn aus Eis, die vor ihr weiterwächst. */
  startTrack() {
    const r = this.rider, w = this.world, a = this.active; if (r.state === 'grind') this.endGrind();
    if (r.mount === 'glider' || r.mount === 'racer') { this.emit('dismount', { kind: r.mount, by: 'eis' }); r.mount = null; r.herd = false; r.race = 0; }
    const x0 = r.x - 20, k = clamp(r.vx > 50 ? r.vy / r.vx : this.line(r.x).k, -0.5, 1.2), rail = { x0, x1: x0 + 40, y0: r.y - 20 * k, ys: [r.y - 20 * k, r.y, r.y + 20 * k], frost: true, k }; rail.y1 = rail.ys[2];
    w.rails.push(rail); w.rails.sort((p, q) => p.x0 - q.x0); if (r.flips) this.scoreFlips(r.flips, false); this.settle();
    Object.assign(r, { state: 'grind', rail, floor: null, plunge: null, stunt: null, next: null, done: [], grindStart: r.x, angle: Math.atan(k), spin: 0, rot: 0, flips: 0, speed: Math.max(r.speed, 560) }); this.armed = false; this.wait = 0; a.rail = rail;
    if (!a.begun) { // Münzen in einer großen Welle: Wer hindurchzeichnet, bekommt sie
      const up = Math.max(0, this.line(r.x).y - r.y); a.begun = true; a.from = up > FROST.hold ? up : 0; const wave = Math.max(205, a.from); const end = r.x + a.left * FROST.speed - 200; w.ensure(end + 800);
      for (let x = r.x + 420, i = 0; x < end; x += 84, i++) { if (i % 9 > 6) continue; const l = this.line(x); if (l.y != null) w.coins.push({ x, y: l.y - wave - 130 * Math.sin((x - r.x) / 330), taken: false }); } w.coins.sort((p, q) => p.x - q.x);
    }
    this.drawTrack(); this.emit('iceTrack', {});
  }

  /** Die Bahn wächst dorthin, wohin der Finger zeigt (`aim`: Höhe in der Spielwelt); ohne Finger schwebt sie in ruhiger Höhe, Halten ohne Ziel lässt sie steigen. */
  drawTrack() {
    const r = this.rider, w = this.world, rail = this.active.rail; if (!w.rails.includes(rail)) w.rails.push(rail); w.ensure(rail.x1 + 900);
    while (rail.x1 < r.x + FROST.ahead) {
      const x = rail.x1 + LIGHTS.step, l = this.line(x), base = l.y ?? rail.y1, roof = w.roofAt ? base - w.roofAt(x) - HEAD - 30 : this.hidden ? 240 : FROST.top, top = Math.max(FROST.low + 10, Math.min(FROST.top, roof));
      const from = this.active.from ?? 0, want = this.aim != null ? base - this.aim : this.holding ? Math.min(top, Math.max(FROST.hold, from)) : Math.min(Math.max(FROST.rest, from), top), goal = base - clamp(want, FROST.low, top), slope = clamp(l.k + clamp((goal - rail.y1 - l.k * LIGHTS.step) / 130, -FROST.climb, FROST.sink), -1.1, 2);
      rail.k += clamp(slope - rail.k, -FROST.bend, FROST.bend); rail.x1 = x; rail.y1 = Math.min(rail.y1 + rail.k * LIGHTS.step, base - 14); rail.ys.push(rail.y1);
    }
  }

  /** Am Ende springt sie von der Bahn ab, hoch genug für einen letzten Salto. Das Eis der Lawine zerspringt. */
  endTrack() {
    const r = this.rider; this.avalanche.x = Math.min(this.avalanche.x, r.x - FROST.throw); this.slack = Math.max(this.slack, 1900); this.emit('thaw');
    if (this.drawing) { const k = railAt(r.rail, r.x).k; this.endGrind(); this.takeOff(); r.jumped = true; r.vx = FROST.speed; r.vy = Math.min(k, this.line(r.x).k) * r.vx - FROST.hop; r.speed = FROST.speed; }
    const fall = Math.max(0, this.line(r.x).y - r.y) / 700; this.aim = null; this.safeUntil = Math.max(this.safeUntil, this.time + 3 + fall); r.invuln = Math.max(r.invuln, 2 + fall); // von weit oben dauert der Fall länger
  }

  /** Ein Schlag der Kuhglocke. */
  chime() {
    const r = this.rider, w = this.world; let n = 0;
    for (const k of w.rocks) if (!k.hit && k.x > r.x - 60 && k.x < r.x + BELL.far) { this.smash(k); n++; }
    for (const c of w.coins) if (!c.taken && Math.abs(c.x - r.x) < BELL.pull && Math.abs(c.y - r.y) < BELL.pull) c.pulled = true;
    this.avalanche.x = Math.min(this.avalanche.x - BELL.push, r.x - 300); this.slack = Math.max(this.slack, 1900);
    this.mult = Math.min(10, this.mult + 1); this.stats.maxMult = Math.max(this.stats.maxMult, this.mult); this.comboTime = this.comboMax = COMBO_TIME * this.mods.combo; this.boost = Math.max(this.boost, 0.5);
    this.emit('chime', { n, mult: this.mult });
  }

  /** Der Schneeball platzt: Die Lawine fliegt zurück, Felsen ringsum zerspringen. */
  burst() {
    const r = this.rider; this.avalanche.x = Math.min(this.avalanche.x, r.x - ROLL.throw); this.slack = Math.max(this.slack, 1900);
    for (const k of this.world.rocks) if (!k.hit && k.x > r.x - 60 && k.x < r.x + ROLL.blast) this.smash(k);
    r.invuln = Math.max(r.invuln, 1); this.emit('burst');
  }

  /** Goldglut: Der nächste Fels schmilzt zu Münzen. */
  melt() {
    const r = this.rider, w = this.world, k = w.rocks.find(k => !k.hit && k.x > r.x + 30 && k.x < r.x + MELT.far); if (!k) return false;
    k.hit = true; this.stats.smashed++; this.gold = (this.gold ?? 0) + 1;
    for (let i = 0; i < MELT.coins; i++) { const x = k.x + (i - (MELT.coins - 1) / 2) * 30; w.coins.push({ x, y: (w.groundAt(x) ?? k.y) - 28 - Math.sin((i + 0.5) / MELT.coins * Math.PI) * 26, taken: false }); }
    w.coins.sort((a, b) => a.x - b.x); this.emit('melt', { x: k.x, y: k.y }); return true;
  }

  moonJump() {
    const r = this.rider;
    if (r.state === 'air') r.vy = Math.min(r.vy, -480); else this.jump();
    r.vx = Math.max(r.vx, 520); r.speed = Math.max(r.speed, 520);
    this.active.up = true;
  }

  stepPower(dt) {
    const a = this.active, r = this.rider;
    if (!a) return this.gain(TIME_CHARGE * dt);
    if (a.ort) { a.left = Math.max(0.5, a.left - dt); return; } // am Kraftort bestimmt ort.js, was geschieht
    if (CARRIES.includes(a.kind)) r.rocketed = true;
    if (a.kind === 'mond' && r.state === 'air' && !r.ghost) { r.vx = Math.max(r.vx, Math.min(this.airSpeed, r.vx + 900 * dt)); r.speed = Math.max(r.speed, r.vx); }
    if (a.kind === 'mond' && r.state === 'ground') r.speed = Math.max(r.speed, Math.min(this.airSpeed, r.speed + 900 * dt));
    if (a.kind === 'mond' && !a.up && r.state === 'ground') this.moonJump(); // nach einem Sturz erst aufstehen, dann springen
    if (['kugel', 'griff', 'feder', 'duese', 'bahn', 'glocke'].includes(a.kind)) r.invuln = Math.max(r.invuln, 0.3); // damit stürzt man nicht
    if (a.kind === 'kugel') {
      r.speed = Math.max(r.speed, Math.min(ROLL.speed, r.speed + 900 * dt)); if (r.state === 'air') r.vx = Math.max(r.vx, Math.min(ROLL.speed, r.vx + 700 * dt));
      if (a.left <= dt) this.burst();
    }
    if (a.kind === 'glocke' && (a.next -= dt) <= 0) { a.next = BELL.every; this.chime(); }
    if (a.kind === 'bahn' && r.state === 'grind' && r.rail === a.rail) { r.speed = toward(r.speed, LIGHTS.speed, 900 * dt); a.left = Math.max(a.left, 0.05); }
    if (a.kind === 'griff') { // die Bandagen ziehen voran und räumen Felsen aus dem Weg
      for (const o of this.world.rocks) { if (o.x > r.x + WHIP.far) break; if (!o.hit && o.x > r.x) this.smash(o); }
      if (r.state === 'ground') r.speed = Math.max(r.speed, Math.min(WHIP.speed, r.speed + 600 * dt)); else if (r.state === 'air') r.vx = Math.max(r.vx, Math.min(WHIP.speed, r.vx + 500 * dt));
    }
    if (a.kind === 'werk') { stepWerk(this, dt); if (a.left <= dt && (a.dash || a.wind != null)) return; } // der letzte Schuss darf zu Ende gehen
    if (a.kind === 'flug') { r.invuln = Math.max(r.invuln, 0.3); if (['ground', 'grind'].includes(r.state) && !r.mount) { if (r.state === 'grind') this.endGrind(); this.takeOff(); r.jumped = true; r.vy -= 380; } }
    if (a.kind === 'eis') { // sie zeichnet ihre Strecke selbst, und die Lawine steht still
      r.invuln = Math.max(r.invuln, 0.3);
      if (!this.drawing && ['ground', 'air', 'grind', 'crash'].includes(r.state) && !r.ghost && !r.plunge) this.startTrack();
      if (this.drawing) { this.drawTrack(); r.speed = toward(r.speed, FROST.speed, 900 * dt); }
      if (a.left <= dt) this.endTrack();
    }
    if (a.kind === 'glut' && (a.next -= dt) <= 0) a.next = this.melt() ? MELT.pause : 0.05;
    if (a.kind === 'feder') {
      if (r.state === 'ground' && !r.mount) { const k = this.slopeAt(r.x); r.speed = Math.max(r.speed, 540); r.vx = Math.max(r.vx, 540); this.takeOff(); r.jumped = true; r.floor = null; r.vy = Math.min(0, k * r.vx) + Math.max(0, k * r.vx) * 0.6 - SPRING.lift; this.stats.coins += SPRING.coins; this.emit('boing', { coins: SPRING.coins }); for (const o of this.world.rocks) if (!o.hit && Math.abs(o.x - r.x) < 90) this.smash(o); }
      if (r.state === 'air') { r.vx = Math.max(r.vx, Math.min(this.airSpeed, r.vx + 600 * dt)); r.speed = Math.max(r.speed, r.vx); }
    }
    if (a.kind === 'duese') {
      if (r.mount) { if (r.mount !== 'glider') { this.emit('dismount', { kind: r.mount, by: 'duese' }); r.mount = null; r.herd = false; r.belly = 0; } }
      else if (r.state === 'ground' || r.state === 'grind') { if (r.state === 'grind') this.endGrind(); this.takeOff(); r.jumped = true; r.vy -= 380; }
      if (r.state === 'air') { r.vx = Math.max(r.vx, Math.min(Math.max(JET.speed, this.airSpeed), r.vx + 900 * dt)); r.speed = Math.max(r.speed, r.vx); }
      if (a.left <= dt) { if (!this.safeBelow) return; r.invuln = 1.2; this.armed = false; }
    }
    if (a.kind === 'schirm') {
      r.invuln = Math.max(r.invuln, 0.3);
      if (r.state === 'ground' || r.state === 'grind') { if (r.state === 'grind') this.endGrind(); this.takeOff(); r.vy -= 420; this.armed = true; }
      if (r.state === 'air') { r.vx = Math.max(r.vx, Math.min(this.airSpeed, r.vx + 900 * dt)); r.speed = Math.max(r.speed, r.vx); }
      if (a.left <= dt) { // erst loslassen, wenn unten Schnee liegt
        if (!this.safeBelow) return;
        r.invuln = 1.2;
      }
    }
    if (a.kind === 'rakete') {
      r.invuln = Math.max(r.invuln, 0.3);
      if (r.state === 'air') r.vx = Math.max(r.vx, Math.min(ROCKET, r.vx + 1100 * dt));
      r.speed = Math.max(r.speed, Math.min(ROCKET, r.speed + 1300 * dt));
    }
    if (a.kind === 'werfer' && (a.next -= dt) <= 0) this.shoot();
    if (a.kind === 'eis') for (const g of this.world.gaps) if (!g.ice && g.x1 > r.x && g.x0 < r.x + 1400) { this.world.freeze(g); this.emit('freeze', { x: g.x0, y: g.y0 }); }
    if ((a.left -= dt) <= 0) { this.active = null; if (a.kind === 'flug') { const fall = Math.max(0, this.line(r.x).y - r.y) / 700; r.angle = wrap(r.angle); r.invuln = Math.max(r.invuln, 2 + fall); this.safeUntil = Math.max(this.safeUntil, this.time + 4 + fall); this.slack = Math.max(this.slack, 1900); r.airTime = 0; this.armed = false; } if (a.kind === 'bahn') { this.avalanche.x = Math.min(this.avalanche.x, r.x - DAZZLE); this.slack = Math.max(this.slack, 2100); this.boost = Math.max(this.boost, 2); r.invuln = Math.max(r.invuln, 1.5); this.emit('dazzle'); } this.emit('powerEnd', { kind: a.kind }); }
  }

  /** Feuert auf das nächste Hindernis; ist keines in Sicht, nach hinten auf die Lawine. */
  shoot() {
    const r = this.rider, w = this.world, ahead = far => o => !o.hit && !o.aimed && o.x > r.x + 40 && o.x < r.x + far;
    const prey = this.gang?.prey ?? this.raupe?.prey ?? this.ufo?.prey; // Gang und Raupe sind die beste Beute
    const target = prey ?? w.rocks.find(ahead(1100)) ?? w.decor.find(d => (d.kind === 'snowman' || d.kind === 'fence') && ahead(800)(d));
    this.active.next = RELOAD;
    if (target) target.aimed = true;
    else if (r.x - this.avalanche.x > 1500) { this.active.next = 0.1; return; }
    this.shots.push({ x: r.x, y: r.y - 42, a: target ? 0 : Math.PI, target, age: 0 });
    this.emit('shot', { back: !target });
  }

  stepShots(dt) {
    const speed = this.rider.speed + 900;
    this.shots = this.shots.filter(s => {
      if ((s.age += dt) > 3) return false;
      if (!s.target) { // zur Lawine, dicht über der Piste
        s.x -= 900 * dt; s.y += ((this.line(s.x).y ?? s.y) - 70 - s.y) * Math.min(1, dt * 8);
        if (s.x > this.avalanche.x + 70) return true;
        this.avalanche.x -= KNOCK; this.boost = Math.max(this.boost, 1.2); this.emit('blast', { x: s.x, y: s.y, back: true }); // die Druckwelle schiebt ihn an
        return false;
      }
      const dx = s.target.x - s.x, dy = s.target.y - 16 - s.y, d = Math.hypot(dx, dy), go = speed * dt;
      s.a = Math.atan2(dy, dx);
      if (d > go + 12) { s.x += dx / d * go; s.y += dy / d * go; return true; }
      if (s.target.lead == null) this.blast(s.target); else { this.emit('blast', { x: s.target.x, y: s.target.y - 30 }); s.target.owner.rocket(s.target); }
      return false;
    });
  }

  blast(t) {
    const w = this.world;
    this.emit('blast', { x: t.x, y: t.y - 16 });
    for (const k of w.rocks) if (!k.hit && (k === t || Math.abs(k.x - t.x) < 110)) this.smash(k);
    if (!t.hit) { t.hit = true; this.trickPoints += 20 * this.mult; }
    for (let i = -1; i < 2; i++) w.coins.push({ x: t.x + i * 34, y: t.y - 60 + Math.abs(i) * 16, taken: false, pulled: true });
    w.coins.sort((a, b) => a.x - b.x);
  }

  smash(k) {
    k.hit = true; this.stats.smashed++;
    this.trickPoints += 50 * this.mult;
    this.emit('smash', { x: k.x, y: k.y, points: 50 * this.mult, roar: this.active?.kind === 'bruell' });
  }

  /** Ein Geysir unter dem Board wirft hoch, auch wenn man flach darüber springt. */
  touchVents(from) {
    const r = this.rider;
    for (const v of this.world.vents) {
      if (v.x > r.x) break;
      if (v.x <= from || r.mount === 'glider' || this.floating || !['ground', 'air'].includes(r.state) || r.y < v.y - 110) continue;
      this.takeOff();
      r.vy = this.world.slopeAt(v.x) * r.vx - GEYSER; r.jumped = true; r.ghost = false; r.blue = !!v.secret;
      this.stats.geysers++; this.emit('geyser', { x: v.x, y: v.y });
    }
  }

  /** Raketenhütte: hinein, und im Raketenschlitten wieder heraus. */
  stepRace(dt) {
    const r = this.rider;
    for (const h of this.world.huts ?? []) {
      if (h.x > r.x) break;
      if (h.done) continue;
      h.done = true;
      if (r.mount === 'glider' || r.y < h.y - 130) continue;
      const from = r.mount;
      if (r.state === 'crash') { r.state = 'ground'; r.crashTime = 0; r.angle = Math.atan(this.world.slopeAt(r.x)); }
      r.stunt = null; this.settle();
      Object.assign(r, { mount: 'racer', herd: false, race: RACE.time, speed: Math.max(r.speed, 800) }); r.vx = Math.max(r.vx, 760);
      this.stats.sleds++; this.slack = Math.max(this.slack, 1700);
      this.trick('Raketenschlitten', 150); this.emit('mount', { kind: 'racer', from });
    }
    if (r.mount !== 'racer') return;
    r.invuln = Math.max(r.invuln, 0.2);
    if (r.state === 'air' && r.vx < RACE.speed * 0.9) r.vx += 900 * dt;
    if ((r.race -= dt) > 0) return;
    r.mount = null; r.invuln = 1.2; r.rocketed = true;
    this.emit('raceEnd');
  }

  /** Tiefer Fall: ab der Kante eine feste Bahn, gelandet wird immer. */
  stepPlunge() {
    const r = this.rider, w = this.world;
    for (const p of w.plunges ?? []) {
      if (p.x > r.x) break;
      if (p.done) continue;
      p.done = true;
      if (r.state === 'grind') this.endGrind();
      if (r.mount === 'glider' || r.mount === 'racer') { r.mount = null; r.herd = false; }
      Object.assign(r, { plunge: p, floor: null, state: 'air', vx: PLUNGE.vx, speed: PLUNGE.vx, vy: Math.min(r.vy, 0) * 0.3, airTime: 0, rot: 0, spin: 0, flips: 0, jumped: true, ghost: false, crashTime: 0 });
      if (Math.abs(wrap(r.angle)) > 1) r.angle = 0;
      this.stats.plunges++; this.emit('plunge');
    }
    if (!r.plunge) return;
    r.invuln = Math.max(r.invuln, 0.5); // unten geht es immer weiter
    if (r.state !== 'air') { const p = r.plunge; r.puffs = 0; r.plunge = null; r.speed = Math.max(r.speed, 480); this.avalanche.x = r.x - 1000; this.boost = Math.min(4, this.boost + 1.2); this.emit('plungeEnd', { meters: Math.round((r.y - p.y) / UNITS_PER_M) }); }
  }

  /** Absprungrampe einer großen Schlucht: trägt jeden sicher hinüber, egal wie schnell er ankommt. */
  touchLeaps() {
    const r = this.rider;
    for (const l of this.world.leaps) {
      if (l.x > r.x) break;
      if (l.done) continue;
      l.done = true;
      if (r.plunge) continue; // hoch darüber hinweg
      if (r.mount === 'glider' || this.floating) continue;
      const vy = r.y < l.y - 280 ? -LEAP.vy * 0.75 : -LEAP.vy; this.takeOff(); // wer schon hoch fliegt, braucht weniger
      if (r.state === 'air' && r.crashTime > 0) { r.crashTime = 0; r.angle = 0; r.invuln = Math.max(r.invuln, 1.2); }
      r.vy = Math.min(r.vy, vy * (this.free ? FREE.leap : 1)); r.vx = Math.max(r.vx, LEAP.vx); r.speed = Math.max(r.speed, r.vx); r.jumped = true; r.ghost = false;
      this.emit('leap', { cloud: !!l.cloud });
    }
  }

  /** Steilhang: Wer über die Kuppe fliegt, segelt bis zur Landung. */
  stepSoar() {
    const r = this.rider;
    if (r.state !== 'air' || r.mount === 'glider' || r.plunge) r.soar = false;
    else if (!r.soar) r.soar = !!this.world.hangs?.some(h => r.x > h.x0 && r.x < h.x1 - 500);
  }

  /** Freeride: die Schanze, auf der man gerade fährt. */
  onKicker() { const x = this.rider.x; return this.free ? this.world.kickers?.find(k => x > k.x0 - 130 && x <= k.x1 && !k.done) : null; }

  /** Freeride: Die Kante wirft jeden, der über sie fährt, gleich weit; Tippen auf der Schanze verlängert den Flug. */
  touchKickers() {
    const r = this.rider;
    for (const k of this.world.kickers ?? []) {
      if (k.x1 - 8 > r.x) break;
      if (k.done) continue;
      k.done = true;
      if ((r.state !== 'ground' && r.state !== 'air') || r.plunge || r.y < k.y - 140) continue;
      const vx = clamp(r.vx, KICK.min, KICK.max), time = k.air * (k.tap ? FREE.tap : 1);
      this.takeOff(); this.buffer = 0;
      Object.assign(r, { vx, vy: KICK.slope * vx - this.gravity * time / 2, jumped: true, ghost: false }); r.speed = Math.max(r.speed, vx);
      this.armed = this.holding; this.emit('jump');
    }
  }

  jump() {
    const r = this.rider;
    if (r.state === 'grind') { r.leap = !!r.rail.secret && r.x > r.rail.x1 - 190; this.endGrind(); }
    r.vy = Math.min(r.vy, 220) - JUMP * (r.floor?.tower.cloud ? (this.free ? 0.5 : 0.72) : this.free ? FREE.jump : 1) * this.mod('jump') * (this.active?.kind === 'mond' ? 1.1 : 1);
    this.takeOff();
    r.jumped = true;
    this.buffer = 0;
    this.armed = true;
    this.emit('jump');
  }

  takeOff() {
    const r = this.rider;
    if (r.state !== 'air') { r.airTime = 0; r.rot = 0; r.spin = 0; r.puffs = 0; r.puff = 0; }
    r.state = 'air';
    r.jumped = false;
  }

  /** Etwas nimmt den Fahrer mit und bestimmt ab jetzt, wo er ist; leave2 lässt ihn wieder fliegen. */
  board2(host) {
    const r = this.rider; if (r.state === 'grind') this.endGrind();
    this.host = host; this.armed = false; this.buffer = 0; this.wait = 0; Object.assign(r, { state: 'roof', stunt: null, next: null, spin: 0, rot: 0, flips: 0, floor: null, jumped: false, airTime: 0, plunge: null, crashTime: 0 });
  }
  leave2({ vx, vy }) { this.host = null; this.armed = false; Object.assign(this.rider, { state: 'air', vx, vy, speed: vx, angle: Math.atan(this.line(this.rider.x).k) * 0.5, airTime: 0, jumped: true, ghost: false, spin: 0, rot: 0, flips: 0 }); this.rider.invuln = Math.max(this.rider.invuln, 1); }

  // ---- Simulation ----

  step(dt) {
    this.time += dt;
    if (this.over) { this.avalanche.x += this.avalanche.speed * dt; return; }
    const r = this.rider;
    this.world.ensure(r.x + 2400);
    this.surface.trim(Math.min(r.x, this.avalanche.x) - 1500);
    if (this.holding) this.holdTime += dt;
    this.buffer = Math.max(0, this.buffer - dt);
    this.boost = Math.max(0, this.boost - dt);
    r.invuln = Math.max(0, r.invuln - dt);
    this.stepPower(dt);
    this.stepShots(dt);
    this.stepStunt(dt);

    const from = r.x;
    if (r.state === 'ground') this.stepGround(dt);
    else if (r.state === 'air') this.stepAir(dt);
    else if (r.state === 'grind') this.stepGrind(dt);
    else if (r.state === 'crash') this.stepCrash(dt);
    else if (r.state === 'loop') this.stepLoop(dt);
    else if (r.state === 'roof') this.host.ride(dt);

    this.touchVents(from); this.toys.step(dt, from); this.touchLeaps(); this.touchRings(from); this.stepSoar(); this.stepBelly(dt); this.stepWing(); if (this.free) this.touchKickers(); this.stepRace(dt); this.stepPlunge();
    if (!this.over) this.stepDeck(dt);
    if (!this.over) { this.stepShows(); this.stepSecrets(); }
    if (!this.over) this.touchObjects(dt);
    if (!this.over) { this.gang?.step(dt); this.raupe?.step(dt); this.sturm?.step(dt); this.gondel?.step(dt); this.ufo?.step(dt); this.ballons?.step(dt); this.taxi?.step(); this.surfer?.step(dt); this.wal?.step(dt); this.ort?.step(); this.portal?.step(dt); this.pizza?.step(dt); if (r.saucer && r.mount !== 'glider') r.saucer = false; }
    if (this.double) { this.stats.coins += this.stats.coins - this.counted; this.counted = this.stats.coins; } // Münz-Verdoppler
    if (!this.over) this.stepAvalanche(dt);

    if (r.state === 'ground' && this.comboTime > 0) {
      this.comboTime -= dt;
      if (this.comboTime <= 0) { this.comboTime = 0; if (this.mult > 1) this.emit('comboEnd'); this.mult = 1; }
    }
    this.stats.distance = Math.max(this.stats.distance, r.x / UNITS_PER_M);
    if (r.state !== 'crash') this.stats.cleanRun = Math.max(this.stats.cleanRun, (r.x - this.cleanStart) / UNITS_PER_M);
  }

  accelerate(slope, dt, extra = 0) {
    const r = this.rider, th = Math.atan(slope);
    const ramp = 1 + Math.min(0.14, this.stats.distance / 14000);
    let a = G * SLIDE * Math.sin(th) * (slope > 0 ? this.mod('speed') * ramp * this.feel.pace : 1) - DRAG * (this.world.lakeAt(r.x) ? 0.2 : 1) * r.speed + extra;
    if (this.boost > 0) a += 280;
    if (this.active?.kind === 'eis') a += 80; // auf Eis gleitet es sich leichter
    if (r.speed < 260) a += 420;
    if (this.free) a += FREE.push;
    if (r.mount === 'racer') a = (RACE.speed - r.speed) * 6;
    r.speed = clamp(r.speed + a * dt, 120, MAX_SPEED);
    r.vx = r.speed * Math.cos(th);
    r.vy = r.speed * Math.sin(th);
    return th;
  }

  /** Boden unter den Füßen: die Plattform, auf der man gerade fährt, sonst die Piste. Hinter ihrem Ende nichts. */
  groundAt(x) { const f = this.rider.floor; return f ? x > f.x1 ? null : f.y0 + (f.y1 - f.y0) * (x - f.x0) / (f.x1 - f.x0) : this.world.groundAt(x); }
  slopeAt(x) { const f = this.rider.floor; return f ? (f.y1 - f.y0) / (f.x1 - f.x0) : this.world.slopeAt(x); }

  /** Oberste Fläche unter einem Punkt, für Schatten und Kamera. */
  under(x, y) {
    let best = this.world.groundAt(x);
    for (const f of this.world.floors ?? []) { if (x < f.x0 || x > f.x1) continue; const fy = f.y0 + (f.y1 - f.y0) * (x - f.x0) / (f.x1 - f.x0); if (fy >= y - 6 && (best == null || fy < best)) best = fy; }
    return best;
  }

  /** Eine Wolke trägt und gibt Schwung; über die letzte hinaus gibt es eine Belohnung. */
  surf(f) {
    const t = f.tower; this.rider.speed = Math.min(this.rider.speed, 720); this.boost = Math.max(this.boost, 0.7); this.emit('cloudOn');
    if (!f.last || t.done) return;
    t.done = true; this.stats.coins += 10; this.boost = Math.min(4, this.boost + 1); this.emit('boost', { flips: 0 });
    this.trick('Wolken-Surfer', 250); this.emit('cloudDone', { coins: 10 });
  }

  /** Hochweg: Ankommen, und Belohnung, wer bis zum Ende oben bleibt. */
  reach(f) {
    const t = f.tower;
    if (t.cloud) return this.surf(f);
    if (!t.up) { t.up = true; this.emit('towerUp'); }
    if (f.top && !t.bonus) { t.bonus = true; this.emit('towerTop'); }
    if (!f.last || t.done) return;
    t.done = true; this.stats.towers++; this.stats.coins += TOWER.coins;
    this.boost = Math.min(4, this.boost + TOWER.boost); this.emit('boost', { flips: 0 });
    this.trick('Hochweg', TOWER.points); this.emit('towerDone', { coins: TOWER.coins });
  }

  stepGround(dt) {
    const r = this.rider, w = this;
    const th = this.accelerate(w.slopeAt(r.x), dt);
    if (r.floor?.tower.cloud && r.speed > 740) { r.speed = 740; r.vx = 740 * Math.cos(th); r.vy = 740 * Math.sin(th); } // weiche Wolken bremsen
    if ((r.speed < 650 || this.ability !== 'rakete') && !CARRIES.includes(this.active?.kind)) r.rocketed = false;
    if (!this.active) this.spent = false;
    r.angle += wrap(th - r.angle) * Math.min(1, dt * 22);
    const x = r.x + r.vx * dt, g = w.groundAt(x);
    const freeY = r.y + r.vy * dt;
    const nextVy = r.speed * Math.sin(Math.atan(w.slopeAt(x)));
    if (g == null || g - freeY > 1 || nextVy - r.vy > G * 1.25 * dt) {
      this.takeOff();
      r.x = x; r.y = g == null ? freeY : Math.min(freeY, g);
      return;
    }
    r.x = x; r.y = g;
  }

  stepAir(dt) {
    const r = this.rider, w = this.world;
    const px = r.x, py = r.y;
    r.floor = null; r.airTime += dt;
    if (r.mount === 'glider') return this.stepGlider(dt);
    if (this.active?.kind === 'flug' && !r.plunge && !r.ghost) return fly(this, dt);
    if (this.active?.dash && !r.plunge) return dash(this, dt);
    const glide = this.active?.kind === 'schirm' && !r.plunge && this.line(r.x), jet = this.active?.kind === 'duese' && !r.plunge && !r.ghost && this.line(r.x);
    if (glide) r.vy = toward(r.vy, glide.k * r.vx + clamp((glide.y - GLIDE.height - r.y) * 4, -620, 260), 3000 * dt);
    else if (jet) { const up = this.holding ? -JET.up : JET.down; r.vy = toward(r.vy, jet.k * r.vx + clamp(up, (jet.y - r.y - JET.top) * 4, (jet.y - r.y - JET.low) * 4), 2600 * dt); }
    else if (r.plunge) { const p = r.plunge.sky ? SKY : PLUNGE; r.vy = Math.min(p.vmax, r.vy + p.g * dt); }
    else r.vy = this.falling(r.vy, r.vx, this.line(r.x).k, dt);
    r.puff = Math.max(0, r.puff - dt);
    if (this.active?.kind === 'mond' && !r.plunge) { // nicht höher, als die Piste im Bild bleibt
      const l = this.line(r.x), climb = l.k * r.vx, over = l.y - r.y - MOON_TOP;
      if (over > 0 && r.vy < climb) r.vy = toward(r.vy, climb, (1500 + over * 25) * dt);
    }
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    if (r.vy >= 0) r.ghost = false;
    this.rotate(dt);
    if (jet) { r.spin = 0; r.rot = 0; r.flips = 0; this.armed = false; r.angle += wrap(clamp(Math.atan2(r.vy, r.vx) * 0.5, -0.45, 0.45) - r.angle) * Math.min(1, dt * 7); r.y = Math.min(r.y, this.line(r.x).y - 12); return; }
    if (glide) { r.y = Math.min(r.y, Math.max(this.line(r.x).y - 6, py - 700 * dt)); return; }

    for (const rail of w.rails) {
      if (r.x < rail.x0 || r.x > rail.x1 || px > rail.x1) continue;
      const { y: y1, k } = railAt(rail, r.x), y0 = railAt(rail, Math.max(px, rail.x0)).y;
      if (py <= y0 + 3 && r.y >= y1 && !r.ghost) {
        r.y = y1;
        if (this.land(Math.atan(k), true)) {
          r.state = 'grind'; r.rail = rail; r.grindStart = r.x;
          this.emit('grindStart');
        }
        return;
      }
    }

    if (!r.ghost && r.vy > 0) for (const f of w.floors ?? []) {
      if (f.x0 > r.x) break;
      if (r.x > f.x1) continue;
      const k = (f.y1 - f.y0) / (f.x1 - f.x0), y1 = f.y0 + k * (r.x - f.x0);
      if (py > f.y0 + k * (px - f.x0) + 3 || r.y < y1) continue;
      r.y = y1;
      if (this.land(Math.atan(k), false)) {
        r.state = 'ground'; r.floor = f; this.reach(f);
        if (this.buffer > 0) { this.accelerate(k, 0); this.holdTime = 0; this.jump(); }
      } else if (r.state === 'crash') r.floor = f;
      return;
    }

    const g = w.groundAt(r.x);
    if (g == null) {
      const gap = w.gapAt(r.x);
      if (gap && !r.ghost && r.y > Math.max(gap.y0, gap.y1) + 130) this.fall(gap);
      return;
    }
    if (r.y < g || r.ghost) return;
    const gap = w.gapAt(px);
    if (gap && py > g + 35) return this.fall(gap); // gegen die Wand
    r.y = g;
    if (this.land(Math.atan(w.slopeAt(r.x)), false)) {
      r.state = 'ground';
      if (this.buffer > 0) { this.accelerate(w.slopeAt(r.x), 0); this.holdTime = 0; this.jump(); }
    }
  }

  /** Im Glider: Halten steigt, Loslassen sinkt. */
  stepGlider(dt) {
    const r = this.rider, l = this.line(r.x), alt = l.y - r.y;
    if (r.rise > 0) { // Steigflug über die Wolken, danach der lange Fall
      r.rise -= dt; r.flap = Math.max(0, r.flap - dt); r.vx = toward(r.vx, 600, 500 * dt); r.speed = r.vx;
      r.vy = toward(r.vy, r.rise > 0.25 ? -SKY.climb : 0, 5200 * dt); r.x += r.vx * dt; r.y += r.vy * dt;
      r.angle += wrap(clamp(Math.atan2(r.vy, r.vx), -0.75, 0.3) - r.angle) * Math.min(1, dt * 6); r.invuln = Math.max(r.invuln, 0.3);
      if (r.rise > 0) return;
      const vx = this.skyPath(); if (vx == null) { r.rise = 0.05; return; }
      Object.assign(r, { mount: null, herd: false, rocketed: true, rise: 0, vx, speed: vx, vy: -DROP, airTime: 0, rot: 0, spin: 0, flips: 0, jumped: true, ghost: false, plunge: { sky: true, x: r.x, y: r.y, vx, done: true } });
      this.armed = false; this.emit('gliderEnd', { sky: true });
      const w = this.world; let y = r.y, vy = r.vy; // Münzketten auf der Fallbahn, immer sechs mit einer Lücke
      for (let i = 0, x = r.x; i < 170; i++) { vy = Math.min(SKY.vmax, vy + SKY.g * 0.062); y += vy * 0.062; x += vx * 0.062; if (i > 14 && i % 10 < 6 && y < this.line(x).y - 200) w.coins.push({ x: x + Math.sin(i * 0.11) * 26, y: y - 26, taken: false }); }
      w.coins.sort((a, b) => a.x - b.x); return;
    }
    const lift = clamp((r.flap = Math.max(0, r.flap - dt)) > 0 ? -FLY.flap : this.holding ? -FLY.climb : FLY.sink, (alt - FLY.top) * 4, (alt - FLY.low) * 4);
    r.vy = toward(r.vy, l.k * r.vx + lift, 2400 * dt);
    r.vx = toward(r.vx, Math.max(FLY.speed, this.airSpeed), 700 * dt);
    r.speed = r.vx;
    r.x += r.vx * dt; r.y += r.vy * dt;
    r.y = Math.min(r.y, this.line(r.x).y - 30);
    r.angle += wrap(Math.atan2(r.vy, r.vx) * 0.6 - r.angle) * Math.min(1, dt * 8);
    r.invuln = Math.max(r.invuln, 0.3);
    const was = r.fly; r.fly -= dt;
    if (was > SKY.ask && r.fly <= SKY.ask && this.openSky) { r.sky = true; this.emit('skyAsk'); }
    if (r.fly > 0) return;
    r.sky = false;
    if (!this.safeDrop) return;
    r.mount = null; r.herd = false; r.rocketed = true; r.invuln = 1.2;
    r.vy = Math.min(r.vy, 0) - DROP; r.airTime = 0; r.rot = 0; r.spin = 0; r.flips = 0;
    this.armed = false; // ein noch gehaltener Finger dreht nicht gleich los
    this.emit('gliderEnd');
  }

  board() {
    const r = this.rider;
    if (r.flips > 0) this.scoreFlips(r.flips, false); // ein fertiger Salto geht beim Einsteigen nicht verloren
    r.stunt = null; this.settle();
    if (r.state === 'grind') this.endGrind();
    r.state = 'air'; r.floor = null; r.jumped = true; r.ghost = false; r.airTime = 0; r.rot = 0; r.spin = 0; r.flips = 0;
    r.angle = wrap(r.angle); r.fly = FLY.time; r.flap = 0; r.rise = 0; r.sky = false;
    this.slack = Math.max(this.slack, 1600);
    // Eine Münzspur zeigt den Weg am Himmel
    const w = this.world, end = r.x + FLY.time * Math.max(FLY.speed, this.airSpeed) * 0.9;
    w.ensure(end + 200);
    for (let x = r.x + 420, i = 0; x < end; x += 58, i++) if (i % 11 < 8) w.coins.push({ x, y: this.line(x).y - 215 - Math.sin(i * 0.17) * 85, taken: false });
    for (const at of [0.36, 0.7]) { // hoch oben warten Bögen für alle, die fleißig tippen
      const from = r.x + 420 + (end - r.x) * at; for (let i = 0; i < 9; i++) w.coins.push({ x: from + i * 46, y: this.line(from + i * 46).y - 455 - Math.sin(i / 8 * Math.PI) * 75, taken: false });
    }
    w.coins.sort((a, b) => a.x - b.x);
  }

  rotate(dt) {
    const r = this.rider;
    if (this.holding && this.armed && !r.stunt && this.holdTime >= HOLD_DELAY) {
      r.spin = toward(r.spin, -FLIP_RATE * this.mod('flip') * (this.active?.kind === 'feder' ? SPRING.flip : 1), (r.mount === 'yeti' ? 14 : 55) * dt); // der Läufer kommt nur langsam in Schwung
    } else {
      // Loslassen: der Fahrer richtet sich gemächlich zur Piste aus.
      const diff = wrap(r.angle - Math.atan(this.world.slopeAt(r.x + r.vx * 0.2)));
      const target = Math.abs(diff) < 1.1 ? -diff * 5 : -Math.sign(diff) * 1.4;
      r.spin = toward(r.spin, target, 45 * dt);
    }
    r.angle += r.spin * dt;
    r.rot -= r.spin * dt;
    r.flips = Math.max(0, Math.floor((r.rot + 1.3) / TAU));
  }

  /** Prüft die Landung; true = gestanden. */
  scoreFlips(flips, clean) {
    const n = Math.min(flips, 4);
    this.stats.flips += flips;
    this.stats.bestFlip = Math.max(this.stats.bestFlip, flips);
    this.boost = Math.min(4, this.boost + 0.9 * flips + (clean ? 0.4 : 0));
    this.emit('boost', { flips });
    this.trick(flips > 4 ? `${flips}-fach-Backflip` : FLIP_NAMES[n], FLIP_POINTS[n] + Math.max(0, flips - 4) * 300 + (clean ? 50 : 0), clean);
  }

  land(th, onRail) {
    const r = this.rider, diff = Math.abs(wrap(r.angle - th));
    if (diff > 1.0 * this.mods.tolerance * (r.mount ? 1.15 : 1) && r.invuln <= 0) { this.bail(); return false; }
    if (r.stunt) { // mittendrin gelandet
      if (r.stunt.left <= LATE) r.done.push(r.stunt.id); else if (r.invuln <= 0) { this.bail(); return false; }
      r.stunt = null;
    }
    if (!this.free && r.airTime > 0.5 && (r.flips > 0 || r.done.length)) this.judge(diff < PERFECT);
    const impact = r.vy * Math.cos(th) - r.vx * Math.sin(th);
    const along = r.vx * Math.cos(th) + r.vy * Math.sin(th);
    r.speed = clamp(along, 220, Math.max(r.speed, 300) + (r.flips ? 90 : 15));
    const flips = r.flips, clean = diff < 0.24 && r.airTime > 0.5;
    if (r.over && (flips > 0 || r.done.length)) this.pending = mapOf(this.map).course.secret;
    r.over = null; r.blue = false; r.leap = false;
    const mix = (flips > 0 ? 1 : 0) + r.done.length; // verschiedene Kunststücke in einem Sprung
    if (flips > 0) this.scoreFlips(flips, clean);
    else if (r.airTime > 1.6) this.trick('Big Air', 100, clean);
    if (r.soar && r.airTime > 2.8) this.trick('Langflug', 200, clean);
    this.settle();
    if (this.free && mix > 1) { this.stats.combos++; this.trick(`${mix}er-Kombi`, 150 * (mix - 1) + (clean ? 50 : 0), clean); }
    if (r.airTime > HEAVY) r.heavy = this.time + 0.45;
    if (!onRail && (mix > 1 || flips > 1 || (r.airTime > 2.6 && mix > 0))) this.emit('cool');
    this.emit('land', { impact, clean, flips, onRail });
    r.angle = th + wrap(r.angle - th);
    r.rot = 0; r.flips = 0; r.spin = 0;
    this.armed = false;
    if (this.active?.kind === 'mond') {
      this.emit('stomp');
      for (const k of this.world.rocks) if (!k.hit && k.x > r.x - 80 && k.x < r.x + 320) this.smash(k);
    }
    return true;
  }

  /** Saltos und Tricks gerade gelandet? Drei in Folge bringen den Punkterausch, eine schiefe Landung oder ein Sturz beendet ihn. */
  judge(good) {
    if (!good) return this.cool();
    this.streak++; if (this.fever || this.streak < FEVER) { if (!this.fever) this.emit('perfect', { n: this.streak, of: FEVER }); return; }
    this.fever = true; this.stats.fevers++; this.emit('fever');
  }
  cool() { this.streak = 0; if (this.fever) { this.fever = false; this.emit('feverEnd'); } }

  stepGrind(dt) {
    const r = this.rider, rail = r.rail;
    const { k } = railAt(rail, r.x);
    const th = this.accelerate(k, dt, 150 * this.feel.rail);
    r.angle += wrap(th - r.angle) * Math.min(1, dt * 22);
    if (!rail.ys) this.stats.grind += r.vx * dt / UNITS_PER_M; // auf Eis und Licht zählt es nicht als Schiene
    r.x += r.vx * dt;
    r.y = railAt(rail, r.x).y;
    if (r.x >= rail.x1) { this.endGrind(); this.takeOff(); }
  }

  endGrind() {
    const r = this.rider, m = (Math.min(r.x, r.rail.x1) - r.grindStart) / UNITS_PER_M;
    const frost = r.rail.frost; r.rail = null;
    if (this.active?.kind === 'bahn' && m > 20) { this.boost = Math.min(4, this.boost + 0.5); this.trick('Polarlicht-Ritt', Math.min(400, Math.round(m) * 4)); }
    else if (frost) { if (m > 12) this.trick('Eisbahn-Ritt', Math.min(250, Math.round(m) * 4)); }
    else if (m > 4) { this.boost = Math.min(4, this.boost + 0.5); this.trick('Grind', Math.round(m) * 10); }
    this.emit('grindEnd');
  }

  stepCrash(dt) {
    const r = this.rider; if (r.floor && r.x > r.floor.x1) r.floor = null;
    const w = { groundAt: x => this.groundAt(x), slopeAt: x => this.slopeAt(x), gapAt: x => r.floor ? null : this.world.gapAt(x) };
    r.crashTime -= dt;
    r.speed = Math.max(170, r.speed - 420 * dt);
    r.angle += 9 * dt * Math.max(0, r.crashTime);
    const g = w.groundAt(r.x);
    if (g == null || r.y < g - 2) {
      r.vy += G * dt; r.x += Math.max(r.vx, 110) * dt; r.y += r.vy * dt;
      const g2 = w.groundAt(r.x), gap = w.gapAt(r.x);
      if (g2 != null) r.y = Math.min(r.y, g2);
      else if (gap && r.y > Math.max(gap.y0, gap.y1) + 130) this.fall(gap);
      return;
    }
    const th = Math.atan(w.slopeAt(r.x));
    r.vx = r.speed * Math.cos(th); r.vy = r.speed * Math.sin(th);
    r.x += r.vx * dt;
    r.y = w.groundAt(r.x) ?? r.y;
    if (r.crashTime <= 0) {
      r.state = 'ground'; r.speed = 380; r.invuln = 1.2; r.angle = th;
      this.cleanStart = r.x;
      this.emit('recover');
    }
  }

  /** Sturz; ein Reittier fängt ihn ab. */
  /** Yeti, Golem, Kamel oder Roboter stolpern und rutschen auf dem Bauch weiter; wer reitet, bleibt oben sitzen. */
  flop() {
    const r = this.rider; r.belly = BELLY; r.invuln = Math.max(r.invuln, 0.8); this.armed = false; r.stunt = null;
    Object.assign(r, { angle: Math.atan(this.slopeAt(r.x) ?? 0.3), spin: 0, rot: 0, flips: 0, state: 'air', airTime: 0, jumped: true, vy: this.line(r.x).k * r.vx - 230, vx: Math.max(r.vx, 380) }); r.speed = Math.max(r.speed, r.vx);
    this.emit('belly');
  }

  /** Unten am Looping angekommen: Es geht immer hindurch, egal wie langsam man war. */
  touchRings(from) {
    const r = this.rider;
    for (const l of this.world.loops ?? []) {
      if (l.x > r.x) break;
      if (l.done) continue;
      l.done = true;
      const low = r.state === 'ground' || (r.state === 'air' && l.y - r.y < 70);
      if (l.x <= from - 1 || !low || r.mount === 'glider' || r.floor || this.floating) continue;
      if (r.state === 'air') { if (!this.land(Math.atan(l.k), false)) continue; }
      Object.assign(r, { state: 'loop', loop: l, turn: 0, speed: clamp(r.speed, 640, 860), stunt: null, next: null, spin: 0, rot: 0, flips: 0 });
      this.armed = false; this.emit('loop', { first: l.first });
    }
  }

  /** Im Looping: oben etwas langsamer. Wer ganz oben beim Stern tippt, bekommt einen Bonus. */
  stepLoop(dt) {
    const r = this.rider, l = r.loop, was = r.turn, slow = 1 - 0.3 * (1 - Math.cos(r.turn)) / 2;
    r.turn = Math.min(TAU, r.turn + r.speed * slow * dt / l.r); const a = r.turn, on = l.x + LOOP.shift * a / TAU;
    r.x = on + Math.sin(a) * l.r; r.y = l.y + l.k * LOOP.shift * a / TAU - (1 - Math.cos(a)) * l.r; r.angle = Math.atan(l.k) - a;
    r.vx = r.speed * slow * Math.cos(a); r.vy = -r.speed * slow * Math.sin(a); r.invuln = Math.max(r.invuln, 0.3);
    for (const c of l.coins) if (!c.taken && c.a > was && c.a <= a) { c.taken = true; this.stats.coins++; this.gain(COIN_CHARGE); this.emit('coin'); }
    if (a < TAU) return;
    r.angle = wrap(r.angle); r.loop = null; r.state = 'ground'; r.speed = Math.max(r.speed, 720); r.vx = r.speed * Math.cos(r.angle); r.vy = r.speed * Math.sin(r.angle); r.y = this.world.groundAt(r.x);
    this.stats.loops++; if (l.star) this.stats.stars++; this.boost = Math.max(this.boost, l.star ? 1.8 : 0.8); this.emit('boost', { flips: 0 });
    this.trick(l.star ? 'Perfekter Looping' : 'Looping', l.star ? 300 : 120, l.star);
  }

  /** Gleitschirm: 1 heißt bereit für den nächsten Sprung, 2 heißt offen. Nach der Landung ist er verbraucht. */
  stepWing() {
    const r = this.rider; if (!r.wing) return;
    const flying = r.state === 'air' && !r.plunge && r.mount !== 'glider';
    if (r.wing === 1 && flying && r.airTime > 0.08 && (r.jumped || r.airTime > 0.3)) { r.wing = 2; this.emit('wing'); }
    else if (r.wing === 2 && !flying) { r.wing = 0; this.emit('wingEnd'); }
  }

  stepBelly(dt) {
    const r = this.rider; if (!(r.belly > 0)) return;
    if (r.mount !== 'yeti') { r.belly = 0; return; }
    if ((r.belly -= dt) > 0) return;
    if (r.state === 'ground') { r.belly = 0; this.emit('bellyUp'); } else r.belly = 0.01; // aufgestanden wird nur auf der Piste
  }

  bail() {
    const r = this.rider;
    r.stunt = null; r.done = []; this.wait = 0; r.over = null; r.blue = false; r.leap = false; this.cool();
    if (this.taxi?.save()) return;
    if (r.mount === 'yeti' && !(r.belly > 0)) return this.flop(); // erst fällt der Läufer um, abgeworfen wird man beim zweiten Mal
    if (r.mount) {
      const kind = r.mount;
      r.mount = null; r.herd = false; r.invuln = 1;
      r.vy = Math.min(r.vy, 0) * 0.2 - 480;
      r.vx = Math.max(r.vx, 320);
      r.angle = Math.atan(this.world.slopeAt(r.x)); r.spin = 0; r.rot = 0; r.flips = 0;
      r.state = 'air'; r.airTime = 0; r.jumped = true;
      this.emit('dismount', { kind });
      return;
    }
    if (this.helmet) { // ein kleiner Hüpfer statt des Sturzes, die Serie bleibt
      this.helmet = false; r.invuln = 1.6; r.vy = Math.min(r.vy, 0) * 0.2 - 380; r.vx = Math.max(r.vx, 360); r.speed = Math.max(r.speed, 360);
      Object.assign(r, { angle: Math.atan(this.world.slopeAt(r.x)), spin: 0, rot: 0, flips: 0, state: 'air', airTime: 0, jumped: true });
      this.armed = false; this.emit('helmet'); return;
    }
    this.armed = false;
    r.state = 'crash'; r.crashTime = 1.3 * (this.pet === 'husky' ? HELP.crash : 1); r.speed *= 0.55;
    r.angle = wrap(r.angle); r.rot = 0; r.flips = 0; r.spin = 0;
    this.mult = 1; this.comboTime = 0; this.boost = 0;
    this.stats.crashes++;
    this.emit('crash');
  }

  fall(gap) {
    const r = this.rider;
    gap.counted = true; // auch mit Rettung nicht überquert
    if (gap.secret) { this.pending = mapOf(this.map).course.secret; return; }
    // Raketentempo trägt weiter, als man sehen kann. Dafür soll niemand verlieren.
    const saved = !r.mount && !r.rocketed && (this.time < this.safeUntil || (this.pet === 'rentier' && !this.petSaved));
    if (!r.mount && !r.rocketed && !saved && !this.free) return this.end('gap');
    if (this.free && !saved) { this.mult = 1; this.comboTime = 0; }
    if (saved && this.time >= this.safeUntil) { this.petSaved = true; this.emit('petHelp'); }
    r.rocketed = false;
    const kind = r.mount, T = 1.1, tx = gap.x1 + 110;
    this.world.ensure(tx + 200);
    const ty = this.world.groundAt(tx) ?? gap.y1;
    r.x = Math.min(r.x, gap.x1 - 15);
    r.mount = null; r.herd = false; r.invuln = 1.6; r.ghost = true;
    r.vx = (tx - r.x) / T; r.vy = (ty - r.y) / T - this.gravity * T / 2;
    r.speed = 380; r.angle = 0; r.spin = 0; r.rot = 0; r.flips = 0;
    r.state = 'air'; r.airTime = 0; r.jumped = true;
    this.emit('dismount', { kind, by: saved ? 'rentier' : this.free ? 'free' : this.ability });
  }

  trick(name, points, clean = false) {
    if (this.free) {
      points = Math.round(points * REPEAT[Math.min(3, this.recent.filter(n => n === name).length)] / 5) * 5;
      this.recent.push(name); if (this.recent.length > 5) this.recent.shift();
    }
    this.gain(points);
    const gained = points * this.mult * (this.fever ? 2 : 1);
    this.trickPoints += gained;
    this.emit('trick', { name, points: gained, clean });
    this.mult = Math.min(10, this.mult + 1);
    this.stats.maxMult = Math.max(this.stats.maxMult, this.mult);
    this.comboTime = this.comboMax = COMBO_TIME * this.mods.combo;
  }

  /** Hilfe des Begleiters, soweit sie nicht an Ort und Stelle eingerechnet ist. */
  stepPet(dt) {
    const r = this.rider, w = this.world; this.petWait -= dt;
    if (this.petWait > 0 || r.state === 'dead') return;
    if (this.pet === 'pinguin') {
      const c = w.coins.find(c => !c.taken && !c.pulled && c.x > r.x - 150 && c.x < r.x - 45 && Math.abs(c.y - r.y + 26) < HELP.reach);
      if (!c) return;
      this.collect(c); this.petWait = HELP.fetch; this.emit('petHelp');
    } else if (this.pet === 'drache' && r.state === 'ground' && !r.mount && !r.floor) {
      const k = w.rocks.find(k => !k.hit && k.x > r.x + 90 && k.x < r.x + 380);
      if (!k) return;
      this.petWait = HELP.fire; this.emit('petHelp', { tx: k.x, ty: k.y }); this.smash(k);
    }
  }

  /** Münze oder Edelstein einsammeln. */
  collect(c) {
    c.taken = true; const g = GEMS[c.gem], value = g?.value ?? 1; this.stats.coins += value; this.gain(COIN_CHARGE * (g ? 3 : 1));
    if (g) { this.stats.gems++; this.emit('gem', { x: c.x, y: c.y, gem: c.gem, value: value * (this.double ? 2 : 1) }); } else this.emit('coin', { x: c.x, y: c.y });
  }

  touchObjects(dt) {
    if (this.pet) this.stepPet(dt);
    const r = this.rider, w = this.world, cy = r.y - 26;
    const pull = { rakete: 170, eis: 64, flug: 120, werk: 190, schirm: 260, mond: 110, kugel: 130, glut: 150, bahn: 110, griff: 430, duese: 120, feder: 110 }[this.active?.kind] ?? (this.magnet ? 210 : r.plunge ? 150 : r.mount === 'racer' ? 120 : 0), reach = Math.max(40 * this.mods.magnet, pull);
    for (const c of w.coins) {
      if (c.x > r.x + 300) break;
      if (c.taken) continue;
      let d = Math.hypot(c.x - r.x, c.y - cy);
      if (d < pull) c.pulled = true; // fliegt ab jetzt von selbst heran
      if (c.pulled) { const f = Math.min(1, (r.speed + 700) * dt / (d || 1)); c.x += (r.x - c.x) * f; c.y += (cy - c.y) * f; d *= 1 - f; }
      if (d < (pull ? 40 * this.mods.magnet : reach)) {
        this.collect(c);
      }
    }
    for (const g of w.gaps) if (!g.counted && r.x > g.x1 + 5 && r.state !== 'crash') {
      g.counted = true; this.stats.gaps++;
      this.trickPoints += 100 * this.mult;
      this.emit('gap', { points: 100 * this.mult });
    }
    if (r.state === 'crash') return;
    for (const m of w.mounts) {
      if (m.taken || r.mount === 'glider') continue;
      if (m.kind === 'glider' ? Math.abs(m.x - r.x) > 62 || cy - m.y > 84 || m.y - cy > (r.airTime > 0.9 ? 1000 : 84) : // wer im weiten Flug darüber ist, wird abgeholt
        Math.abs(m.x - r.x) > 42 || r.y < m.y - 130) continue;
      m.taken = true; this.stats[{ duck: 'ducks', glider: 'flights' }[m.kind] ?? 'mounts']++;
      const join = m.kind === 'duck' && !!r.mount; // wer schon reitet, bekommt sie als Gefolge: Punkte, aber kein Extratempo
      if (!join) this.boost = Math.min(4, this.boost + 0.8);
      if (m.kind === 'duck') r.herd = true;
      const from = r.mount;
      if (!join) r.mount = m.kind;
      if (m.kind === 'glider') this.board();
      this.trick((MOUNT_NAMES[this.map] ?? MOUNT_NAMES.berg)[join ? 'herd' : m.kind], { duck: 50, glider: 150 }[m.kind] ?? 100);
      this.emit(join ? 'herd' : 'mount', { kind: m.kind, from });
    }
    if (r.state === 'grind') return;
    for (const k of w.rocks) {
      if (k.x > r.x + 60) break;
      if (k.hit || Math.abs(k.x - r.x) > 20 * k.size || r.y < k.y - 28 * k.size) continue;
      if ((r.mount && r.mount !== 'duck') || (this.active && this.active.kind !== 'bruell') || this.time < r.heavy || (r.state === 'air' && r.jumped && r.airTime > HEAVY && r.vy > 0)) { this.smash(k); if (r.mount === 'yeti' && !this.active && !(r.belly > 0) && r.invuln <= 0 && this.time >= r.heavy && r.state === 'ground') return this.flop(); } // nach einem weiten Flug sieht man den Felsen nicht kommen; ein Läufer stolpert über ihn
      else if (r.invuln <= 0) { k.hit = true; this.emit('hit', { x: k.x, y: k.y }); this.bail(); return; }
    }
  }

  stepAvalanche(dt) {
    const a = this.avalanche, r = this.rider, d = r.x - a.x;
    if (this.free) { // sie kommt nicht; nur die Uhr läuft, und der letzte Sprung zählt noch
      a.speed = 0; a.x = r.x - 2500;
      if (this.time > this.free.time && (r.state === 'ground' || r.state === 'crash' || this.time > this.free.time + OVERTIME)) this.end('time');
      return;
    }
    if (this.surfer?.here) return; // er reitet auf ihr
    if (this.hidden) { a.speed = 0; a.x = r.x - this.hidden.lead; return; }
    // Bleibt nie weit zurück. Nach dem Brüller bleibt sie kurz fast stehen, auf Eis kommt sie nur schwer voran.
    a.speed = this.active?.kind === 'eis' ? 0 : this.active?.kind === 'bruell' ? 60 : this.rolling * (HOLD[this.active?.kind] ?? 1) + (d > this.slack ? (d - this.slack) * 0.9 : 0);
    if (!this.active) this.slack = Math.max(1000, this.slack - 45 * dt);
    if ([...(this.world.hangs ?? []), ...(this.world.banks ?? []), ...(this.world.shows ?? []).filter(s => s.ort), ...(this.world.toys ?? []).filter(o => o.kind === 'katze')].some(h => r.x > h.x0 && r.x < h.x1 + 300)) a.speed = Math.min(a.speed, r.vx); // am Steilhang und auf den Wolken geht es langsamer voran: dort holt sie nicht auf
    // In den Revieren der Überraschungen hat man anderes zu tun: Dort rollt sie gemächlich. Treffer kosten trotzdem Vorsprung.
    const w = this.world; if ((this.gang?.here && !this.gang.here.fled) || [w.gangs, w.raupen, w.storms, w.swings, w.ufos, w.balloons, w.pizzas, w.portals, w.whales].some(l => l?.some(z => r.x > z.x0 - 300 && r.x < z.x1 + 700))) { a.speed = Math.min(a.speed, CALM); this.slack = Math.max(this.slack, 1700); } // der Vorsprung daraus schmilzt danach nur langsam
    if (this.surfer) a.speed = this.surfer.pace(a.speed);
    a.x += a.speed * dt;
    if (r.plunge) a.x = Math.min(a.x, r.x - 700);
    if (r.state === 'roof' || this.raupe?.here?.phase === 'ramp') a.x = Math.min(a.x, r.x - 480);
    if (r.loop) a.x = Math.min(a.x, r.loop.x - 320); // sie wartet höflich, bis man wieder unten ist
    if (this.above) a.x = Math.min(a.x, r.x - CAVE_LEAD);
    if (r.x - a.x < 30) { if (this.rescue) this.leapFree(); else this.end('avalanche'); }
  }

  end(reason) {
    this.over = true; this.overReason = reason; this.holding = false;
    if (reason !== 'time') this.rider.state = 'dead';
    this.emit('over', { reason });
  }
}
