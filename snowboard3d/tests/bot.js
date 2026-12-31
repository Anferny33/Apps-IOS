// Einfacher Mitspieler: sucht sich eine freie Spur, nimmt Rampen und Münzen mit,
// springt über Abgründe und macht Flips, wenn die Luft reicht.
// Dient dazu, Fairness und Balance der Strecke messbar zu machen.
const SPOTS = Array.from({ length: 47 }, (_, i) => -230 + i * 10);

/** Spur, die der Bot ansteuert: weg von Felsen, hin zu Rampen, Schienen und Münzen. */
export function aim(game, { ramps = true } = {}) {
  const r = game.rider, w = game.world, near = (o, s) => (o.x ?? o.x0) > r.x && (o.x ?? o.x0) - r.x < r.vx * s;
  const rocks = w.rocks.filter(o => !o.hit && near(o, 1.25)), first = rocks[0]?.x ?? 0;
  const ramp = ramps && w.ramps.find(o => o.x1 > r.x && o.x0 - r.x < r.vx * 1.4), rail = ramps && w.rails.find(o => near(o, 1.4)), coin = w.coins.find(o => !o.taken && near(o, 0.7) && o.x - r.x > 40);
  let best = 0, score = -Infinity;
  for (const z of SPOTS) {
    let s = -Math.abs(z - r.z) * 0.6 - Math.max(0, Math.abs(z) - 200);
    for (const k of rocks) { const room = Math.abs(k.z - z) - 24 * k.size - 9; if (room < 26) s -= (k.x - first < 120 ? 900 : 250) * (1 - Math.max(0, room) / 26 * 0.8); }
    for (const o of [ramp, rail, coin]) if (o) s -= Math.min(260, Math.abs(o.z - z)) * (o === coin ? 0.5 : 1.2);
    if (s > score) { score = s; best = z; }
  }
  return best;
}

export function botControl(game, { flips = true, ...opts } = {}) {
  const r = game.rider, w = game.world;
  const to = aim(game, opts) - r.z;
  game.steer = Math.max(-1, Math.min(1, (to - r.vz * 0.12) / 55));
  const airLeft = (vy0) => {
    if (game.active?.kind === 'schirm') return game.active.left + 0.5;
    let y = r.y, x = r.x, vy = vy0, t = 0;
    while (t < 3) {
      t += 0.02; vy += game.gravity * 0.02; y += vy * 0.02; x += r.vx * 0.02;
      w.ensure(x);
      const g = w.groundAt(x, r.z);
      if (g != null && y >= g) return t;
    }
    return t;
  };
  if (r.mount === 'glider') { // den Münzen am Himmel nach
    const c = w.coins.find(o => !o.taken && o.x > r.x + 60), up = c && c.y < r.y - 26;
    if (c) game.steer = Math.max(-1, Math.min(1, (c.z - r.z) / 60));
    if (up && !game.holding) game.press(); else if (!up && game.holding) game.release();
    return;
  }
  if (r.state === 'ground' || r.state === 'grind') {
    if (game.holding) return game.release();
    const rock = !r.mount && r.state === 'ground' && w.rocks.find(o => !o.hit && o.x > r.x && o.x - r.x < r.vx * 0.2 && Math.abs(o.z - r.z - r.vz * 0.15) < 24 * o.size + 10);
    const gap = w.gaps.find(g => g.x0 >= r.x && g.x0 - r.x < 14);
    const rail = w.rails.find(o => o.x0 > r.x && o.x0 - r.x < r.vx * 0.3 && o.x0 - r.x > 60 && Math.abs(o.z - r.z) < 40);
    const glider = r.state === 'ground' && w.mounts.find(o => o.kind === 'glider' && !o.taken && o.x > r.x && o.x - r.x < r.vx * 0.3 && Math.abs(o.z - r.z) < 50);
    if (glider) { game.press(); return game.release(); }
    if (rock || (gap && r.state === 'ground') || (rail && r.state === 'ground')) { game.press(); if (!flips || rail) game.release(); }
    return;
  }
  if (r.state === 'air' && flips) {
    const left = airLeft(r.vy), need = (Math.PI * 2 - (r.rot % (Math.PI * 2))) / 7;
    const onRail = w.rails.some(o => o.x1 > r.x && o.x0 < r.x + r.vx * left && Math.abs(o.z - r.z) < 50);
    if (!game.holding && !onRail && left > need + 0.12 && r.rot % (Math.PI * 2) < 0.6) game.press();
    else if (game.holding && (r.rot % (Math.PI * 2) > Math.PI * 2 - 0.7 || left < need - 0.1 && r.rot % (Math.PI * 2) < 0.9)) game.release();
  }
}

export function runBot(game, seconds, opts) {
  for (let i = 0; i < seconds * 120 && !game.over; i++) { botControl(game, opts); game.step(1 / 120); game.drainEvents(); }
  return game;
}
