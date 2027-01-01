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
 * Sitz auf jedem Kopf, in Spieleinheiten ab dem Hals: [x, y, Größe, Drehung].
 * rim: Mitte des Mützenrands auf der Stirn; eyes: Mitte zwischen den Augen.
 */
export const FIT = {
  '': { rim: [0.2, -11.6, 0.82, 0.1], eyes: [4.3, -7.4, 0.89, 0.06] },
  'ice-': { rim: [1.2, -12.4, 0.86, 0.1], eyes: [4.1, -7.8, 0.87, 0.06] },
  'kid-': { rim: [0.8, -15.2, 0.8, 0.14], eyes: [3.3, -12, 0.78, 0.08] },
  'oma-': { rim: [0, -11.8, 0.84, 0.1], eyes: [2.9, -6.6, 0.84, 0.06] },
  'astro-': { rim: [0, -12, 0.82, 0.1], eyes: [3.3, -8.6, 0.87, 0.06], inside: [2.2, -8, 0.76, 0.06] },
  'spreng-': { rim: [-0.6, -13.4, 0.8, 0.1], eyes: [1.7, -9.8, 0.82, 0.06] },
  'schnee-': { rim: [0.2, -13.6, 0.84, 0.1], eyes: [2.2, -10.4, 0.84, 0.06] },
  'lava-': { rim: [0, -12.6, 0.84, 0.1], eyes: [1.9, -8, 0.84, 0.06] },
  'mumie-': { rim: [0, -13.4, 0.84, 0.1], eyes: [2, -9, 0.84, 0.06] },
  'robo-': { rim: [0.4, -14.4, 0.88, 0.08], eyes: [1.6, -9.4, 0.86, 0.06] },
  'drache-': { rim: [0, -13.4, 0.84, 0.1], eyes: [2, -9.6, 0.84, 0.06] },
  'kuh-': { rim: [0, -13.4, 0.84, 0.1], eyes: [2, -9.6, 0.84, 0.06] },
  'ikarus-': { rim: [0, -13.4, 0.84, 0.1], eyes: [2, -9.2, 0.84, 0.06] },
  'clown-': { rim: [0.2, -13, 0.84, 0.1], eyes: [2, -9.2, 0.84, 0.06] },
};
/** Feinabstimmung einzelner Mützen: Verschiebung, Größe, Drehung. */
export const TRIM = { 'hat-flocke': [-0.5, 0.4, 0.92, 0], 'hat-fuchs': [-0.6, 0.2, 0.9, 0], 'hat-cowboy': [0, -0.6, 0.9, 0], 'hat-krone': [0, -1.6, 0.8, 0], 'hat-nikolaus': [-0.5, 0.4, 0.92, 0], 'hat-panda': [-0.6, 0.2, 0.9, 0], 'hat-wikinger': [0, -1, 0.86, 0], 'hat-zauber': [0, -1, 0.9, 0], 'hat-kristall': [0, -1, 0.8, 0], 'hat-drache': [-0.6, 0.2, 0.9, 0], 'hat-pharao': [2.2, -1.6, 1.3, 0], 'hat-tirol': [-0.4, -2.6, 0.86, 0], 'hat-steinbock': [0, -0.8, 1, 0], 'hat-pirat': [0, -0.8, 0.92, 0], 'hat-flieger': [0, 0.2, 1, 0], 'hat-wal': [-0.5, 0.4, 0.92, 0], 'hat-champion': [0.5, -0.6, 0.98, 0], 'hat-juwelen': [0, -1.6, 0.8, 0] };
