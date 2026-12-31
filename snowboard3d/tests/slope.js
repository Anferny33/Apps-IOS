/** Gerader Hang ohne Hindernisse, in den Tests einzelne Dinge gesetzt werden. */
export function slopeWorld(extra = {}) {
  const w = {
    rocks: [], ramps: [], rails: [], coins: [], mounts: [], gaps: [], decor: [],
    ensure() {}, trim() {}, rampAt() { return 0; },
    gapAt(x) { return this.gaps.find(g => x > g.x0 && x < g.x1) ?? null; },
    groundAt(x) { return this.gapAt(x) ? null : x * 0.32; },
    slopeAt() { return 0.32; },
    ...extra,
  };
  for (const k of ['rocks', 'rails', 'coins', 'mounts', 'decor']) for (const o of w[k]) o.z ??= 0;
  return w;
}
