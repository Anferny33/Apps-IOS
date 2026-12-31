// Einfacher Mitspieler: springt über Hindernisse und macht Flips, wenn die Luft reicht.
// Dient dazu, Fairness und Balance der Strecke messbar zu machen.
export function botControl(game, { flips = true } = {}) {
  const r = game.rider, w = game.world;
  const airLeft = (vy0) => {
    if (game.active?.kind === 'schirm') return game.active.left + 0.5;
    let y = r.y, x = r.x, vy = vy0, t = 0;
    while (t < 3) {
      t += 0.02; vy = r.plunge ? vy + game.gravity * 0.02 : game.falling(vy, r.vx, w.slopeAt(x) ?? 0.3, 0.02); y += vy * 0.02; x += r.vx * 0.02;
      w.ensure(x);
      const g = w.groundAt(x);
      if (g != null && y >= g) return t;
    }
    return t;
  };
  if (r.mount === 'glider') { // den Münzen am Himmel nach
    const c = w.coins.find(o => !o.taken && o.x > r.x + 60), up = c && c.y < r.y - 26;
    if (up && !game.holding) game.press(); else if (!up && game.holding) game.release();
    return;
  }
  if (r.state === 'ground' || r.state === 'grind') {
    if (game.holding) return game.release();
    const rock = !r.mount && r.state === 'ground' && w.rocks.find(o => !o.hit && o.x > r.x && o.x - r.x < r.vx * 0.26);
    const gap = w.gaps.find(g => g.x0 >= r.x && g.x0 - r.x < 14);
    const rail = w.rails.find(o => o.x0 > r.x && o.x0 - r.x < r.vx * 0.3 && o.x0 - r.x > 60);
    const glider = r.state === 'ground' && w.mounts.find(o => o.kind === 'glider' && !o.taken && o.x > r.x && o.x - r.x < r.vx * 0.3);
    if (glider) { game.press(); return game.release(); }
    if (rock || (gap && r.state === 'ground') || (rail && r.state === 'ground')) { game.press(); if (!flips) game.release(); }
    return;
  }
  if (game.skims && !game.holding && !r.mount && w.rocks.some(o => !o.hit && o.x > r.x && o.x - r.x < r.vx * 0.26)) { game.press(); return game.release(); }
  if (r.state === 'air' && flips) {
    const left = airLeft(r.vy), need = (Math.PI * 2 - (r.rot % (Math.PI * 2))) / 7;
    if (!game.holding && left > need + 0.12 && r.rot % (Math.PI * 2) < 0.6) game.press();
    else if (game.holding && (r.rot % (Math.PI * 2) > Math.PI * 2 - 0.7 || left < need - 0.1 && r.rot % (Math.PI * 2) < 0.9)) game.release();
  }
}

export function runBot(game, seconds, opts) {
  for (let i = 0; i < seconds * 120 && !game.over; i++) { botControl(game, opts); game.step(1 / 120); game.drainEvents(); }
  return game;
}
