// Edelsteine: seltene Fundstücke zwischen den Münzen. Je wertvoller, desto seltener und desto höher hängen sie.
export const GEMS = [
  { name: 'Topas', value: 5, color: '#ffd23f', often: 45 },
  { name: 'Smaragd', value: 10, color: '#3fe08a', often: 28 },
  { name: 'Saphir', value: 15, color: '#58b4ff', often: 15 },
  { name: 'Amethyst', value: 20, color: '#c58bff', often: 8 },
  { name: 'Rubin', value: 25, color: '#ff6b7d', often: 4 },
];
/** So weit liegen zwei Edelsteine auseinander: mindestens, plus Zufall. */
export const GEM_GAP = [4500, 3500];
/** roll: Zufallszahl von 0 bis 1. */
export function pickGem(roll) { let r = roll * GEMS.reduce((s, g) => s + g.often, 0); for (let i = 0; i < GEMS.length; i++) if ((r -= GEMS[i].often) <= 0) return i; return 0; }
