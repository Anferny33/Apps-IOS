// Die Maps: Name und Preis, Eigenheiten der Strecke (course, für world.js; often: Faktor auf die Abstände besonderer Abschnitte, feel: Fahrgefühl) und Aussehen (look, für render.js).
// Bilder dazu: assets/<id>-far, -forest, -snow, -props und das Vorschaubild map-<id>; der Schneeberg nutzt die Namen ohne Vorsatz.
// Testphase: günstige Preise, damit Tester alle Maps schnell sehen. Danach wieder Vulkan 600, Wüste 900, Neonstadt 1200.
export const MAPS = [
  {
    id: 'berg', type: 'schnee', name: 'Schneeberg', price: 0, perk: 'Der Klassiker: Wald, Eishöhlen und Yetis',
    caught: 'Die Lawine war schneller.', fell: 'Ab in den Abgrund.', gap: 'Abgrund!',
    course: { secret: 'berg', often: { deck: 0.4, tower: 1.5, canyon: 1.3 }, hang: true, canyon: true, tower: true, huts: true, plunge: true, deck: { slots: ['rock', 'spike', 'spike', 'rock'] } },
    look: {
      tower: 'Baumwipfelpfad',
      deck: { warn: 'Dünnes Eis!', enter: 'Eishöhle!', floor: ['#e9fbff', '#7cc4e6', '#1b4f78'] },
      // Vier Tageszeiten; dazwischen wird weich übergeblendet. tint färbt am Ende das ganze Bild, Himmel und Sonne sind schon die fertigen Farben.
      times: [
        { top: '#3f97df', low: '#f1f1e4', sun: '#fff6d8', tint: '#ffffff', night: 0 },
        { top: '#8583bd', low: '#ffd596', sun: '#fff0b8', tint: '#ffe0c4', night: 0.2 },
        { top: '#101d55', low: '#5684c4', sun: '#e8f0ff', tint: '#93a9e4', night: 1 },
        { top: '#6f9ad6', low: '#ffd9cb', sun: '#ffeed0', tint: '#ffeaec', night: 0.08 },
      ],
      mist: [226, 238, 250], aurora: true, gondola: true, shadow: '62,98,160',
      dot: ['255,255,255', '240,247,255', '205,224,245'], mass: null, spray: ['snow'], rubble: '#7d8799',
      shade: '110,152,206', edge: ['rgba(136,176,220,.18)', '#ffffff'], track: 'rgba(122,164,212,.6)',
      cliff: ['70,118,186', '128,178,226', '160,200,236'], abyss: ['12,26,66', '7,14,42'],
      rail: { post: ['#3a2f48', '#7d88a8', 7], beam: [['#3a2130', 10.5, 4], ['#cf3a50', 8, 4], ['#8f2440', 2.4, 6.4], ['#ffc9c4', 2, 1.8]] },
      flakes: { color: '#ffffff', fall: 1, size: 1.9, alpha: 1 },
    },
  },
  {
    id: 'vulkan', type: 'heiss', name: 'Vulkan', price: 50, perk: 'Schnell: Geysire, Lavaschluchten, Golems und Phönixe',
    caught: 'Die Lava war schneller.', fell: 'Mitten in die Lava.', gap: 'Lavaspalte!',
    course: { secret: 'vulkan', often: { canyon: 0.35, plunge: 0.5, tower: 1.8, deck: 1.6 }, feel: { pace: 1.07 }, hang: true, canyon: true, tower: true, huts: true, plunge: true, deck: { slots: ['rock', 'spike', 'rock'], lift: true }, intro: ['kicker', 'geyser', 'rocks', 'hang', 'duck', 'rail', 'geyser', 'glider'], weights: { geyserSegment: 2.4, rollSegment: 0.7, railSegment: 0.8, gapSegment: 1.2 }, gapFrom: 4500, spacing: 1.5 },
    look: {
      tower: 'Basaltbrücken',
      deck: { warn: 'Dünne Lavakruste!', enter: 'Lavatunnel!', floor: ['#8a7280', '#4b3a46', '#1f141c'] },
      times: [
        { top: '#4b3350', low: '#f2945a', sun: '#ffd9a0', tint: '#ffffff', night: 0.1 },
        { top: '#5a2438', low: '#ff7a3c', sun: '#ffbf7a', tint: '#ffe6d6', night: 0.2 },
        { top: '#170f2b', low: '#a8392c', sun: '#ffd0b0', tint: '#d9bfd4', night: 0.75 },
        { top: '#43405e', low: '#e8a486', sun: '#ffe0c0', tint: '#fbeeea', night: 0.1 },
      ],
      mist: [226, 150, 112], shadow: '24,14,30',
      dot: ['176,168,176', '142,132,144', '110,100,114'], mass: '#d8480f', spray: ['#ffd25a', '#ff8a24', '#e8480f'], rubble: '#3c343f',
      shade: '40,28,48', edge: ['rgba(40,28,46,.3)', '#aaa0ac'], track: 'rgba(66,54,70,.6)',
      cliff: ['255,128,36', '196,60,24', '90,40,50'], abyss: ['70,16,20', '150,34,12'], lava: true, clouds: 0.4,
      rail: { post: ['#241a26', '#6a5a64', 7], beam: [['#241a26', 10.5, 4], ['#8d7f86', 8, 4], ['#4d4048', 2.4, 6.4], ['#ffb066', 2, 1.8]] },
      flakes: { color: '#ffb14f', fall: -0.7, size: 1.6, alpha: 0.9 },
    },
  },
  {
    id: 'wueste', type: 'heiss', name: 'Wüste', price: 75, perk: 'Weite Sprünge: Dünen, Kamele und fliegende Teppiche',
    caught: 'Der Sandsturm war schneller.', fell: 'Ab in die Schlucht.', gap: 'Schlucht!',
    course: { secret: 'wueste', often: { hut: 0.4, plunge: 0.7, tower: 1.8, deck: 1.2 }, feel: { air: 0.86 }, hang: true, canyon: true, tower: true, huts: true, plunge: true, deck: { slots: ['spike', 'rock', 'spike'] }, intro: ['dune', 'rocks', 'hang', 'duck', 'rail', 'dune', 'glider'], weights: { duneSegment: 3.6, rollSegment: 0, kickerSegment: 0.35, rocksSegment: 0.9, railSegment: 0.9, gapSegment: 1.3 }, gapFrom: 5500, spacing: 2 },
    look: {
      tower: 'Altes Aquädukt',
      deck: { warn: 'Treibsand!', enter: 'Tempelgänge!', floor: ['#ffe9b4', '#d2a05c', '#5a3517'] },
      times: [
        { top: '#3f9bd6', low: '#ffeec4', sun: '#fffbe0', tint: '#ffffff', night: 0 },
        { top: '#9a6aa8', low: '#ffc070', sun: '#fff0b0', tint: '#ffdcb8', night: 0.2 },
        { top: '#141a4e', low: '#7f6bb4', sun: '#f2f0ff', tint: '#9a9ee6', night: 1 },
        { top: '#7fa8d8', low: '#ffd8b8', sun: '#fff0d0', tint: '#ffeadc', night: 0.08 },
      ],
      mist: [255, 226, 176], shadow: '120,72,30',
      dot: ['255,236,190', '244,212,150', '226,184,112'], mass: '#a9742f', spray: ['snow'], rubble: '#c98f56',
      shade: '176,112,44', edge: ['rgba(170,108,44,.2)', '#ffe9b4'], track: 'rgba(178,122,58,.55)',
      cliff: ['150,82,40', '196,122,62', '220,160,92'], abyss: ['84,40,28', '44,18,20'],
      rail: { post: ['#5b3d22', '#d2ac6c', 13], beam: [['#5b3d22', 14, 5], ['#e2bf80', 11, 5], ['#b58a4c', 2.6, 8.6], ['#fff0c8', 2.2, 1.6]], every: 130 },
      flakes: { color: '#ffe7b0', fall: 0.35, size: 1.3, alpha: 0.7 },
    },
  },
  {
    id: 'stadt', type: 'trubel', name: 'Neonstadt', price: 100, perk: 'Schienen ohne Ende: Hochbahn, Roboter und Schwebe-Motorräder',
    caught: 'Die Lawine war schneller.', fell: 'Ab in die Straßenschlucht.', gap: 'Straßenschlucht!',
    course: { secret: 'stadt', often: { tower: 0.35, deck: 1.8, canyon: 1.2, plunge: 1.4 }, feel: { rail: 1.9 }, hang: true, canyon: true, tower: true, huts: true, plunge: true, deck: { slots: ['rail', 'spike', 'rail'] }, intro: ['rail', 'kicker', 'hang', 'duck', 'rocks', 'rail', 'glider'], weights: { rollSegment: 0.5, kickerSegment: 0.8, rocksSegment: 0.8, railSegment: 2.4, gapSegment: 1 }, gapFrom: 4500, rail: { min: 520, max: 940, more: 1.2, cutFrom: 0.2, cut: 0.25 }, spacing: 2.2 },
    look: {
      tower: 'Hochbahn',
      deck: { warn: 'Morsches Glasdach!', enter: 'Alter U-Bahnhof!', floor: ['#9fe8e4', '#46596a', '#17202c'] },
      times: [
        { top: '#140f3f', low: '#7a49a8', sun: '#f4ecff', tint: '#ffffff', night: 0.8 },
        { top: '#0c1440', low: '#3f63b4', sun: '#eaf2ff', tint: '#eef0ff', night: 0.95 },
        { top: '#0b0a2c', low: '#8a3f8e', sun: '#fff0fa', tint: '#f0e4fa', night: 1 },
        { top: '#241a58', low: '#c86a9a', sun: '#fff2e4', tint: '#fff2f6', night: 0.7 },
      ],
      mist: [150, 110, 200], shadow: '26,20,70',
      dot: ['240,238,255', '214,212,250', '176,176,232'], mass: '#8f92cf', spray: ['snow'], rubble: '#6f7690',
      shade: '60,56,140', edge: ['rgba(60,56,130,.3)', '#e6e6ff'], track: 'rgba(120,122,190,.6)',
      cliff: ['20,16,52', '20,16,52', '20,16,52'], abyss: ['24,14,66', '122,44,132'], wall: true,
      rail: { post: ['#1c1838', '#565a86', 6], neon: ['#ff4fd8', '#3fe6ff', '#ffc24a'] },
      flakes: { color: '#ffffff', fall: 1, size: 1.7, alpha: 0.85 },
    },
  },
  {
    id: 'rummel', type: 'trubel', name: 'Freizeitpark', price: 125, perk: 'Loopings, Achterbahn, Riesen-Teddy und eine Lawine aus Popcorn',
    caught: 'Das Popcorn war schneller.', fell: 'Ab ins Bällebad.', gap: 'Riesenlücke!',
    course: { secret: 'rummel', loops: true, often: { tower: 0.6, deck: 1.1, canyon: 1.4, plunge: 1.1, hut: 0.8 }, feel: { rail: 1.4 }, hang: true, canyon: true, tower: true, huts: true, plunge: true, deck: { slots: ['spike', 'rock', 'spike'] }, intro: ['kicker', 'loop', 'hang', 'duck', 'rocks', 'rail', 'loop', 'glider'], weights: { rollSegment: 0.6, kickerSegment: 1.2, rocksSegment: 0.7, railSegment: 1.3, gapSegment: 0.8 }, gapFrom: 6000, spacing: 1.7,
      decor: [['pine', 0.52], ['balloons', 0.18], ['cabin', 0.1], ['snowman', 0.08], ['fence', 0.12]] },
    look: {
      tower: 'Achterbahn',
      deck: { warn: 'Morscher Bretterboden!', enter: 'Geisterbahn!', floor: ['#e9b45c', '#8a3f4a', '#2a1a3a'] },
      times: [
        { top: '#3fb0ee', low: '#ffe9f4', sun: '#fffbe0', tint: '#ffffff', night: 0 },
        { top: '#9a78d0', low: '#ffc49a', sun: '#fff0b8', tint: '#ffe2d4', night: 0.2 },
        { top: '#1c1658', low: '#8a5fc4', sun: '#fff2ff', tint: '#b4a6ee', night: 1 },
        { top: '#6fb4ec', low: '#ffd6e6', sun: '#ffeed0', tint: '#fff0f2', night: 0.08 },
      ],
      mist: [255, 220, 236], shadow: '150,70,120',
      dot: ['255,250,220', '255,232,160', '244,206,110'], mass: '#e9bf5c', spray: ['snow'], rubble: '#e0709a',
      shade: '214,120,170', edge: ['rgba(214,110,165,.18)', '#ffffff'], track: 'rgba(222,130,178,.55)',
      cliff: ['190,80,140', '230,130,180', '246,176,208'], abyss: ['90,30,96', '46,14,60'],
      loop: ['#a3245c', '#ff5fa2', '#ffd6e8', '#ffe066'], loopPost: '#ffc531',
      rail: { post: ['#7a2f5a', '#ffd3e6', 7], beam: [['#4a1f4e', 11, 4], ['#35c4d6', 8.4, 4], ['#1a8fa6', 2.6, 6.6], ['#dffbff', 2, 1.8]] },
      flakes: { color: '#ffd9ec', fall: 0.7, size: 2, alpha: 0.9 },
    },
  },
  {
    id: 'gipfel', type: 'schnee', name: 'Gletscherwelt', price: 150, perk: 'Nichts als Natur: weite Hänge, Gletscher, Steinböcke und Polarlicht',
    caught: 'Die Lawine war schneller.', fell: 'Ab in die Gletscherspalte.', gap: 'Gletscherspalte!',
    // way: So ist der Eingang des geheimen Orts versteckt, wie auf der genannten Map
    course: { secret: 'gipfel', whale: true, way: 'berg', often: { canyon: 0.45, plunge: 0.45, tower: 1.9, deck: 1, hut: 1.5 }, feel: { air: 0.84, pace: 1.03 }, hang: true, canyon: true, tower: true, huts: true, plunge: true, deck: { slots: ['spike', 'rock', 'spike'] }, intro: ['roll', 'kicker', 'hang', 'duck', 'rocks', 'dune', 'glider'], weights: { rollSegment: 1.8, duneSegment: 1.5, kickerSegment: 0.9, rocksSegment: 0.7, railSegment: 0.7, gapSegment: 1.1 }, gapFrom: 6500, spacing: 2.9,
      decor: [['pine', 0.44], ['balloons', 0.22], ['cabin', 0.05], ['snowman', 0.11], ['fence', 0.18]] },
    look: {
      tower: 'Eisbrücken',
      deck: { warn: 'Dünne Gletscherdecke!', enter: 'Gletscherbach!', floor: ['#dff8ff', '#4fb3d9', '#0f3557'] },
      times: [
        { top: '#1f6fc4', low: '#dff1fa', sun: '#fffdf0', tint: '#ffffff', night: 0 },
        { top: '#4c5aa8', low: '#ffb58e', sun: '#ffe2a8', tint: '#ffdcd0', night: 0.2 },
        { top: '#081a44', low: '#2f6f9c', sun: '#eaf6ff', tint: '#8fb4e8', night: 1 },
        { top: '#4f86cc', low: '#ffd7dc', sun: '#ffeedd', tint: '#f6eef8', night: 0.06 },
      ],
      mist: [214, 236, 250], aurora: true, huge: 1.2, // huge: so viel größer stehen die Berge im Bild shadow: '34,84,150',
      dot: ['255,255,255', '232,246,255', '190,224,246'], mass: null, spray: ['snow'], rubble: '#6fb7d6',
      shade: '78,146,206', edge: ['rgba(96,166,220,.22)', '#ffffff'], track: 'rgba(96,160,212,.6)',
      cliff: ['22,104,170', '64,164,214', '150,216,238'], abyss: ['8,38,86', '4,16,44'],
      rail: { post: ['#3c4a58', '#8ea3b4', 8], beam: [['#33424f', 12, 4.5], ['#8fd6ee', 9, 4.5], ['#4a9fc4', 2.6, 7.2], ['#effcff', 2.4, 1.8]] },
      flakes: { color: '#ffffff', fall: 0.8, size: 1.7, alpha: 0.9 },
    },
  },
  {
    id: 'ski', type: 'schnee', name: 'Skigebiet', price: 175, perk: 'Urlaub im Schnee: Lifte, Hütten, Terrassen, viele Schienen und Schanzen',
    caught: 'Die Lawine war schneller.', fell: 'Ab in die Schlucht.', gap: 'Piste zu Ende!',
    course: { secret: 'ski', way: 'stadt', often: { tower: 0.5, deck: 1.3, canyon: 1.5, plunge: 1.6, hut: 0.6, hang: 1.2 }, feel: { rail: 1.5 }, hang: true, canyon: true, tower: true, huts: true, plunge: true, deck: { slots: ['rock', 'spike', 'rail'] }, intro: ['kicker', 'rail', 'hang', 'duck', 'rocks', 'kicker', 'glider'], weights: { rollSegment: 0.5, kickerSegment: 1.8, rocksSegment: 0.65, railSegment: 1.8, gapSegment: 0.6 }, gapFrom: 7000, rail: { min: 420, max: 780, more: 0.7 }, spacing: 1.15,
      decor: [['pine', 0.46], ['balloons', 0.15], ['cabin', 0.14], ['snowman', 0.08], ['fence', 0.17]] },
    look: {
      tower: 'Sonnenterrasse',
      deck: { warn: 'Morscher Hüttenboden!', enter: 'Bergbahn-Tunnel!', floor: ['#fff6e6', '#8a8f98', '#23262e'] },
      times: [
        { top: '#3f9ee4', low: '#fff3e0', sun: '#fffbe0', tint: '#ffffff', night: 0 },
        { top: '#8a70b8', low: '#ffb87a', sun: '#fff0b0', tint: '#ffe0c8', night: 0.25 },
        { top: '#14184e', low: '#6a62b0', sun: '#f4f0ff', tint: '#a4a6e8', night: 1 },
        { top: '#6cb0ec', low: '#ffe2cc', sun: '#ffeed0', tint: '#fff3ec', night: 0.06 },
      ],
      mist: [250, 240, 232], gondola: true, shadow: '90,96,150',
      dot: ['255,255,255', '250,248,250', '222,226,242'], mass: null, spray: ['snow'], rubble: '#c9803f',
      shade: '130,150,206', edge: ['rgba(140,160,214,.2)', '#ffffff'], track: 'rgba(132,152,206,.65)',
      cliff: ['104,92,104', '150,138,148', '196,186,190'], abyss: ['44,38,62', '20,18,36'],
      rail: { post: ['#3a2130', '#ffd23f', 7], beam: [['#3a2130', 11, 4], ['#ff8a2b', 8.4, 4], ['#c4561a', 2.6, 6.6], ['#ffe3c0', 2, 1.8]] },
      flakes: { color: '#ffffff', fall: 1, size: 2, alpha: 1 },
    },
  },
  {
    id: 'globus', type: 'zauber', name: 'Schneekugel', price: 200, perk: 'Winzig klein in der Spielzeugwelt, und draußen lauert eine Riesenkatze',
    caught: 'Die Lawine war schneller.', fell: 'Zwischen die Geschenke gepurzelt.', gap: 'Lebkuchen-Schlucht!',
    // toys und katze: Dinge aus globus.js; die Schienen sind hier Spielzeugzüge (train)
    course: { secret: 'globus', way: 'berg', katze: true, often: { tower: 0.5, deck: 0.8, canyon: 1.5, plunge: 1.4, hut: 1.2 }, feel: { air: 0.9, rail: 1.2 }, hang: true, canyon: true, tower: true, huts: true, plunge: true, deck: { slots: ['spike', 'rock', 'spike'] }, intro: ['box', 'duck', 'ring', 'hang', 'rail', 'drum'], weights: { rollSegment: 0.35, kickerSegment: 0.8, rocksSegment: 0.8, railSegment: 1.3, gapSegment: 2.6, boxSegment: 2.1, drumSegment: 1.8, ringSegment: 2.3 }, gapFrom: 4500, rail: { min: 420, max: 740, more: 0.4, high: 62 }, spacing: 1.25,
      decor: [['pine', 0.5], ['balloons', 0.13], ['cabin', 0.13], ['snowman', 0.09], ['fence', 0.15]] },
    look: {
      tower: 'Bauklotz-Brücken', train: true, dome: true,
      deck: { warn: 'Dünner Zuckerguss!', enter: 'In der Spieluhr!', floor: ['#fff4e6', '#c98a4b', '#4a2416'] },
      times: [
        { top: '#4b9fe0', low: '#e6f4ff', sun: '#fffbe6', tint: '#ffffff', night: 0 },
        { top: '#7b6cc0', low: '#ffc3a8', sun: '#ffeab8', tint: '#ffe2d4', night: 0.25 },
        { top: '#131c5a', low: '#5b66b8', sun: '#f4f2ff', tint: '#a3aaee', night: 1 },
        { top: '#6fb0ea', low: '#ffe0ea', sun: '#fff0dc', tint: '#fff2f6', night: 0.06 },
      ],
      mist: [226, 238, 252], aurora: true, shadow: '70,98,164',
      dot: ['255,255,255', '246,250,255', '214,228,248'], mass: null, spray: ['snow'], rubble: '#d65a5a',
      shade: '122,156,214', edge: ['rgba(140,170,222,.2)', '#ffffff'], track: 'rgba(126,160,216,.62)',
      cliff: ['120,66,38', '172,104,60', '232,190,150'], abyss: ['64,24,40', '30,10,26'],
      rail: { post: ['#3a2130', '#e04848', 7], beam: [['#3a2130', 11, 4], ['#e04848', 8.4, 4], ['#a82a3a', 2.6, 6.6], ['#ffffff', 2, 1.8]] },
      flakes: { color: '#ffffff', fall: 0.75, size: 2.3, alpha: 1 },
    },
  },
];

/** Eigene Strecke für Freeride, nicht im Shop. base: nicht vorhandene Bilder kommen vom Schneeberg. */
export const PARK = {
  id: 'park', name: 'Snowpark', caught: '', fell: '', gap: 'Schlucht!',
  course: { decor: [['pine', 0.46], ['flags', 0.17], ['cannon', 0.08], ['flood', 0.08], ['pylon', 0.07], ['stand', 0.06], ['cabin', 0.04], ['snowman', 0.04]], spacing: 1.25 },
  look: {
    ...MAPS[0].look, base: 'berg', tower: 'Hochweg', aurora: true, gondola: false,
    times: [
      { top: '#2f95ea', low: '#dff5ff', sun: '#fffbe0', tint: '#ffffff', night: 0 },
      { top: '#6a7fd0', low: '#ffc6a0', sun: '#fff0b8', tint: '#ffe3d2', night: 0.2 },
      { top: '#151a5e', low: '#6a5fc8', sun: '#e8f0ff', tint: '#a9b2f0', night: 1 },
      { top: '#58a4e4', low: '#ffe0d8', sun: '#ffeed0', tint: '#fff0f0', night: 0.05 },
    ],
    rail: { post: ['#22304a', '#7d9ac0', 7], beam: [['#1d2740', 11, 4], ['#18b6c4', 8.4, 4], ['#0d7f94', 2.6, 6.6], ['#d6fbff', 2, 1.8]] },
  },
};

/** Ordner im Shop. Eine neue Map braucht nur `type`; leere Ordner erscheinen nicht. */
export const MAP_TYPES = [
  { id: 'schnee', name: 'Schneewelten', perk: 'Berge, Gletscher und Pisten' },
  { id: 'heiss', name: 'Heiße Welten', perk: 'Lava, Dünen und viel Sonne' },
  { id: 'trubel', name: 'Stadt & Trubel', perk: 'Lichter, Loopings und Schienen' },
  { id: 'zauber', name: 'Zauberwelten', perk: 'Hier ist nichts, wie es scheint' },
];
export const mapsIn = type => MAPS.filter(m => m.type === type);
export const mapFolders = () => MAP_TYPES.filter(t => mapsIn(t.id).length);

export const mapOf = id => id === PARK.id ? PARK : MAPS.find(m => m.id === id) ?? MAPS[0];
