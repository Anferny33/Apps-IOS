// Kleidung: nur Aussehen, keine Vorteile. Die Bilder stehen in `assets/wear.webp`; ein Schal besteht aus Wickel (`-wrap`) und losem Ende (`-tail`).
export const SLOTS = [
  { id: 'hat', name: 'Mütze' }, { id: 'goggles', name: 'Brille' }, { id: 'jacket', name: 'Jacke' }, { id: 'scarf', name: 'Schal' },
];
export const WEAR = [
  { id: 'hat-flocke', slot: 'hat', name: 'Flockenmütze', price: 40 },
  { id: 'hat-fuchs', slot: 'hat', name: 'Fuchsmütze', price: 90 },
  { id: 'hat-cowboy', slot: 'hat', name: 'Cowboyhut', price: 150 },
  { id: 'hat-krone', slot: 'hat', name: 'Krone', price: 250 },
  { id: 'hat-nikolaus', slot: 'hat', name: 'Nikolausmütze', price: 60 },
  { id: 'hat-panda', slot: 'hat', name: 'Pandamütze', price: 110 },
  { id: 'hat-wikinger', slot: 'hat', name: 'Wikingerhelm', price: 180 },
  { id: 'hat-zauber', slot: 'hat', name: 'Zauberhut', price: 220 },
  { id: 'goggles-neon', slot: 'goggles', name: 'Neonbrille', price: 40 },
  { id: 'goggles-herz', slot: 'goggles', name: 'Herzbrille', price: 80 },
  { id: 'goggles-cool', slot: 'goggles', name: 'Sonnenbrille', price: 120 },
  { id: 'goggles-stern', slot: 'goggles', name: 'Sternbrille', price: 200 },
  { id: 'goggles-taucher', slot: 'goggles', name: 'Taucherbrille', price: 60 },
  { id: 'goggles-bunt', slot: 'goggles', name: 'Hippiebrille', price: 100 },
  { id: 'goggles-pixel', slot: 'goggles', name: 'Pixelbrille', price: 150 },
  { id: 'goggles-feuer', slot: 'goggles', name: 'Feuerbrille', price: 220 },
  { id: 'jacket-strick', slot: 'jacket', name: 'Norwegerpulli', price: 60 },
  { id: 'jacket-leder', slot: 'jacket', name: 'Lederjacke', price: 120 },
  { id: 'jacket-dino', slot: 'jacket', name: 'Dino-Kostüm', price: 180 },
  { id: 'jacket-gold', slot: 'jacket', name: 'Goldjacke', price: 250 },
  { id: 'jacket-hawaii', slot: 'jacket', name: 'Hawaiihemd', price: 90 },
  { id: 'jacket-skelett', slot: 'jacket', name: 'Skelett-Pulli', price: 140 },
  { id: 'jacket-held', slot: 'jacket', name: 'Superheld', price: 200 },
  { id: 'jacket-ritter', slot: 'jacket', name: 'Ritterrüstung', price: 230 },
  { id: 'scarf-minze', slot: 'scarf', name: 'Minze', price: 40 },
  { id: 'scarf-hummel', slot: 'scarf', name: 'Hummel', price: 60 },
  { id: 'scarf-lila', slot: 'scarf', name: 'Zauberer', price: 90 },
  { id: 'scarf-bogen', slot: 'scarf', name: 'Regenbogen', price: 150 },
  { id: 'scarf-zucker', slot: 'scarf', name: 'Zuckerstange', price: 50 },
  { id: 'scarf-bonbon', slot: 'scarf', name: 'Bonbon', price: 80 },
  { id: 'scarf-feuer', slot: 'scarf', name: 'Flammen', price: 120 },
  { id: 'scarf-ozean', slot: 'scarf', name: 'Ozean', price: 120 },
  // Fundstücke aus den geheimen Orten (secrets.js), nicht zu kaufen
  { id: 'hat-kristall', slot: 'hat', name: 'Kristallkrone', price: Infinity, found: 'berg' },
  { id: 'hat-drache', slot: 'hat', name: 'Drachenmütze', price: Infinity, found: 'vulkan' },
  { id: 'hat-zylinder', slot: 'hat', name: 'Direktorenhut', price: Infinity, found: 'rummel' },
  { id: 'hat-steinbock', slot: 'hat', name: 'Steinbock-Mütze', price: Infinity, found: 'gipfel' },
  { id: 'hat-tirol', slot: 'hat', name: 'Tirolerhut', price: Infinity, found: 'ski' },
  { id: 'hat-nussknacker', slot: 'hat', name: 'Nussknacker-Hut', price: Infinity, found: 'globus' },
  { id: 'hat-pharao', slot: 'hat', name: 'Pharaonentuch', price: Infinity, found: 'wueste' },
  { id: 'goggles-visier', slot: 'goggles', name: 'Neon-Visier', price: Infinity, found: 'stadt' },
  // Belohnungen für volle Seiten im Sammelalbum (album.js), nicht zu kaufen
  { id: 'hat-pirat', slot: 'hat', name: 'Piratenhut', price: Infinity, album: 'gegner' },
  { id: 'hat-flieger', slot: 'hat', name: 'Fliegerkappe', price: Infinity, album: 'abenteuer' },
  { id: 'hat-wal', slot: 'hat', name: 'Walmütze', price: Infinity, album: 'reisen' },
  { id: 'hat-champion', slot: 'hat', name: 'Champion-Helm', price: Infinity, album: 'tricks' },
  { id: 'hat-juwelen', slot: 'hat', name: 'Juwelenkrone', price: Infinity, album: 'steine' },
];
WEAR.sort((a, b) => (a.price === b.price ? 0 : a.price - b.price)); // im Shop vom günstigsten zum teuersten
export const wearOf = id => WEAR.find(w => w.id === id);

/**
 * Sitz auf jedem Kopf, in Spieleinheiten ab dem Hals.
 * rim, cool, rear: wo die beiden Enden des Mützenrands am Kopf aufliegen ([links x, y, rechts x, y]), von vorn, grinsend und von hinten; eyes: Mitte zwischen den Augen [x, y, Größe, Drehung].
 */
export const FIT = {
  '': { rim: [-12.3, -10.4, 11.4, -13], cool: [-12.6, -14.2, 12.6, -14.2], rear: [-12.3, -10.6, 11.6, -13.2], eyes: [4.3, -7.4, 0.89, 0.06] },
  'ice-': { rim: [-13.6, -11.4, 10.8, -14.2], cool: [-12.4, -13.8, 12.4, -13.8], rear: [-13.2, -11.4, 10.4, -14], eyes: [4.1, -7.8, 0.87, 0.06] },
  'kid-': { rim: [-11, -13.8, 9.4, -16.4], cool: [-11.6, -17, 11.6, -17], rear: [-11.2, -13.6, 9.6, -16.2], eyes: [3.3, -12, 0.78, 0.08] },
  'oma-': { rim: [-12.2, -10.4, 9.4, -12.8], cool: [-12, -14, 12, -14], rear: [-12.6, -10.6, 9.6, -13], eyes: [2.9, -6.6, 0.84, 0.06] },
  'astro-': { rim: [-12, -10.4, 11.6, -13], cool: [-12.9, -16, 15.9, -16], rear: [-14.6, -12.4, 12.6, -15.4], eyes: [3.3, -8.6, 0.87, 0.06], inside: [2.2, -8, 0.76, 0.06] },
  'spreng-': { rim: [-11.4, -12.3, 7.4, -14.8], cool: [-10.6, -17.2, 11.3, -17.2], rear: [-12.6, -12.4, 8, -15], eyes: [1.7, -9.8, 0.82, 0.06] },
  'schnee-': { rim: [-12.6, -12, 8.6, -15], cool: [-10.2, -15, 10.2, -15], rear: [-12.8, -12, 9, -15], eyes: [2.2, -10.4, 0.84, 0.06] },
  'lava-': { rim: [-11.8, -12, 8.6, -14.8], cool: [-10.6, -14.2, 10.6, -14.2], rear: [-12.4, -12, 8.6, -14.8], eyes: [1.9, -8, 0.84, 0.06] },
  'mumie-': { rim: [-12.8, -12.2, 9.4, -15], cool: [-11, -14, 11, -14], rear: [-12.8, -12.2, 9.4, -15], eyes: [2, -9, 0.84, 0.06] },
  'robo-': { rim: [-12.8, -14, 9.2, -16.8], cool: [-11.6, -15.6, 11.6, -15.6], rear: [-12.8, -14, 9.4, -16.8], eyes: [1.6, -9.4, 0.86, 0.06] },
  'drache-': { rim: [-12, -12.8, 9.4, -15.4], cool: [-11.4, -14.4, 11.4, -14.4], rear: [-12, -12.8, 9.4, -15.4], eyes: [2, -9.6, 0.84, 0.06] },
  'kuh-': { rim: [-9.6, -13, 8.2, -15.2], cool: [-9.2, -14.6, 9.6, -14.6], rear: [-9.6, -13, 8.2, -15.2], eyes: [2, -9.6, 0.84, 0.06] },
  'nuss-': { rim: [-13.6, -12, 9.4, -14.6], cool: [-11.6, -14.6, 11.6, -14.6], rear: [-13.6, -12, 9.6, -14.6], eyes: [2, -8.6, 0.84, 0.06] },
  'ikarus-': { rim: [-14, -11.2, 10, -14], cool: [-12.4, -14.2, 12, -14.2], rear: [-14, -11.2, 10, -14], eyes: [2, -9.2, 0.84, 0.06] },
  'clown-': { rim: [-10.8, -13, 8, -15.6], cool: [-9.6, -15.2, 9.6, -15.2], rear: [-11, -13, 8.4, -15.6], eyes: [2, -9.2, 0.84, 0.06] },
};
/** Die beiden Enden des Rands an jeder Mütze, in Spieleinheiten ab ihrem Nullpunkt. Zusammen mit FIT ergeben sich Größe, Drehung und Sitz. Die fünfte Zahl: ab wo über dem Rand der Kopf weggeschnitten wird (sonst -2.5), nötig bei dünner Krempe. */
export const RIM = {
  'hat-flocke': [-15.2, 2.4, 14.4, -3.6],
  'hat-fuchs': [-15.5, 2.4, 14.8, -2.9],
  'hat-cowboy': [-10.8, 1, 15.2, -0.8],
  'hat-krone': [-14.5, 2.9, 13.6, -3.6],
  'hat-nikolaus': [-14.7, 2.9, 14.5, -3.9],
  'hat-panda': [-15.2, 2.4, 15.2, -3.3],
  'hat-wikinger': [-14.2, 2.1, 13.2, -4.4],
  'hat-zauber': [-14, 2.5, 13.5, -7, 0.8],
  'hat-kristall': [-14.5, 4, 14.7, -4.4],
  'hat-drache': [-15.5, 2.4, 14.8, -3.3],
  'hat-zylinder': [-14.2, 4.6, 14.4, 0],
  'hat-steinbock': [-15.8, 1.7, 17.3, -3.6],
  'hat-tirol': [-15, 2.6, 15, -0.6],
  'hat-nussknacker': [-14.6, 7.6, 13, 1.6],
  'hat-pharao': [-12, 1, 11.5, -0.5],
  'hat-pirat': [-14.7, 2.4, 13.3, -2.9],
  'hat-flieger': [-17.6, 1, 11.7, -2.9],
  'hat-wal': [-14.2, 3.2, 14.2, -3.6],
  'hat-champion': [-15.2, 1.7, 10.3, -2.1],
  'hat-juwelen': [-13.8, 2.4, 13.5, -5.2],
};
/** Legt den Rand einer Mütze an zwei Punkte des Kopfs an: { x, y, size, turn } für translate, rotate, scale. */
export function seat([ax, ay, bx, by], [cx, cy, dx, dy]) {
  const size = Math.hypot(dx - cx, dy - cy) / Math.hypot(bx - ax, by - ay), turn = Math.atan2(dy - cy, dx - cx) - Math.atan2(by - ay, bx - ax), cos = Math.cos(turn) * size, sin = Math.sin(turn) * size;
  return { x: cx - (ax * cos - ay * sin), y: cy - (ax * sin + ay * cos), size, turn };
}
