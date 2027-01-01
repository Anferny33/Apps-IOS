/** Gerader Hang ohne Hindernisse, in den Tests einzelne Dinge gesetzt werden. */
export function slopeWorld(extra = {}) {
  const w = {
    rocks: [], ramps: [], rails: [], coins: [], mounts: [], gaps: [], decor: [], gates: [], slicks: [], tunnels: [],
    ensure() {}, trim() {}, rampAt() { return 0; }, roll() { return 0; }, half() { return 260; }, limit() { return 340; }, drops() { return false; }, side() { return 0; },
    slickAt(x, z) { return this.slicks.find(s => x > s.x0 && x < s.x1 && Math.abs(z - s.z) < s.w) ?? null; },
    gapAt(x) { return this.gaps.find(g => x > g.x0 && x < g.x1) ?? null; },
    levelAt(x) { return this.gapAt(x) ? null : x * 0.32; },
    groundAt(x, z = 0) { const y = this.levelAt(x); return y == null ? null : y - this.side(x, z); },
    slopeAt() { return 0.32; },
    ...extra,
  };
  for (const k of ['rocks', 'rails', 'coins', 'mounts', 'decor']) for (const o of w[k]) o.z ??= 0;
  return w;
}
