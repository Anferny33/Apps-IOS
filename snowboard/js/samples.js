// Klangdateien aus `sounds/` (mit ElevenLabs erzeugt) und wann sie erklingen. Fehlt eine, springt der künstliche Ton aus audio.js ein.
/** Kurze Geräusche: Name → Lautstärke. */
export const SFX = {
  sprung: 0.5, landung: 0.6, sturz: 0.8, fels: 0.8, schiene: 0.5, schub: 0.5, yeti: 0.8, schneemobil: 0.7, ente: 0.6, glider: 0.6,
  absprung: 0.6, abwurf: 0.7, verschuettet: 0.9, absturz: 0.8, rakete: 0.8, eis: 0.7, brueller: 0.9, schirm: 0.7, mond: 0.7, werfer: 0.6,
  schuss: 0.6, explosion: 0.8, geysir: 0.8, stampfer: 0.8, gefroren: 0.6, knacken: 0.8, einbruch: 0.9, fallen: 0.8,
  kamel: 0.8, teppich: 0.7, fuchs: 0.7, falke: 0.7, golem: 0.9, buggy: 0.7, salamander: 0.7, phoenix: 0.7, roboter: 0.6, schwebe: 0.7, quietsch: 0.6, drohne: 0.6, teddy: 0.8, scooter: 0.7, pony: 0.7, steinbock: 0.7, hase: 0.6, segel: 0.7, geier: 0.7, bernhardiner: 0.7, dackel: 0.6, whirlpool: 0.7, dohle: 0.6, aufzieh: 0.7, pluesch: 0.8, tasse: 0.7, papier: 0.7, teufel: 0.8, katze: 0.9, trommel: 0.7, zug: 0.7, einhorn: 0.7, looping: 0.8, kichern: 0.8, platsch: 0.9, zerlegt: 0.9, raupe: 0.9, notaus: 0.9, wirbel: 0.9, ufo: 0.8, fangring: 0.7,
};
/** Dauergeräusche; die Lautstärke folgt dem Spiel. Jede Datei ist LOOP.pad + LOOP.len + LOOP.pad Sekunden lang und wiederholt den mittleren Teil nahtlos. */
export const LOOPS = ['wind', 'schnee', 'gleiten', 'lawine', 'lava', 'sandsturm', 'popcorn'];
export const LOOP = { pad: 0.25, len: 10 };
/** Was einen auf einer Map verfolgt. */
export const CHASE = { vulkan: 'lava', wueste: 'sandsturm', rummel: 'popcorn' };
/** Musik: `menu` und je ein Stück pro Map, mit der Länge der Schleife in Sekunden (ganze Takte, von tools/build-audio.py ausgegeben). */
export const MUSIC = { menu: 67.1971, berg: 54.8628, vulkan: 46.3427, wueste: 59.0832, stadt: 45.0098, rummel: 51.2008, gipfel: 75.0043, ski: 54.8559, globus: 45.2284 };

const BY_EVENT = {
  teufel: 'teufel', werkLos: 'schub', rampe: 'absprung', katze: 'katze', schuetteln: 'stampfer', trommel: 'trommel', landen: 'absprung', stups: 'sprung',
  jump: 'sprung', crash: 'sturz', hit: 'fels', smash: 'fels', grindStart: 'schiene', boost: 'schub', herd: 'ente', gliderEnd: 'absprung', skyUp: 'glider', loop: 'looping',
  dismount: 'abwurf', shot: 'schuss', blast: 'explosion', geyser: 'geysir', stomp: 'stampfer', freeze: 'gefroren', land: 'landung', crack: 'knacken', breakIn: 'einbruch', leap: 'absprung', plunge: 'fallen', plungeEnd: 'stampfer', raceEnd: 'absprung', flap: 'sprung', gangAhead: 'kichern', gangFlee: 'kichern', gangThrow: 'sprung', gangReturn: 'sprung', gangSplat: 'platsch', gangHit: 'platsch', gangBust: 'zerlegt', sturmIn: 'wirbel', sturmOut: 'absprung', sturmSpit: 'abwurf', gondelGrab: 'schiene', gondelSwing: 'schub', gondelDone: 'absprung', gondelDrop: 'fallen', ballonHop: 'sprung', surfOn: 'explosion', surfFlip: 'schub', surfDone: 'absprung', walAhead: 'knacken', walUp: 'stampfer', walIn: 'einbruch', walOut: 'geysir', portalIn: 'mond', portalOut: 'mond', pizzaThrow: 'sprung', pizzaLost: 'platsch', pizzaDone: 'schub', ballonDone: 'absprung', ballonSlip: 'fallen', taxiOut: 'abwurf', fever: 'schub', burst: 'explosion', iceTrack: 'gefroren', maneuver: 'schub', molten: 'fallen', skim: 'schub', thaw: 'zerlegt', dazzle: 'mond', chime: 'notaus', boing: 'quietsch', ufoAhead: 'ufo', ufoShot: 'fangring', ufoCatch: 'ufo', ufoDown: 'zerlegt', raupeAhead: 'raupe', raupeRamp: 'knacken', raupeDump: 'landung', raupeHeap: 'platsch', raupeBust: 'notaus', raupeHit: 'fels', raupeShake: 'abwurf', raupeRoof: 'schiene',
};
const BY_KIND = {
  mount: { duck: 'ente', yeti: 'yeti', snowmobile: 'schneemobil', glider: 'glider', racer: 'rakete' },
  power: { rakete: 'rakete', eis: 'eis', bruell: 'brueller', schirm: 'schirm', mond: 'mond', werfer: 'werfer', kugel: 'wirbel', glut: 'geysir', griff: 'teppich', duese: 'rakete', feder: 'quietsch', bahn: 'mond', glocke: 'notaus', flug: 'glider', werk: 'aufzieh' },
  over: { avalanche: 'verschuettet', gap: 'absturz' },
};
const BY_MAP = {
  vulkan: { duck: 'salamander', yeti: 'golem', snowmobile: 'buggy', glider: 'phoenix' },
  wueste: { duck: 'fuchs', yeti: 'kamel', snowmobile: 'teppich', glider: 'falke' },
  stadt: { duck: 'quietsch', yeti: 'roboter', snowmobile: 'schwebe', glider: 'drohne' },
  gipfel: { duck: 'hase', yeti: 'steinbock', snowmobile: 'segel', glider: 'geier' },
  ski: { duck: 'dackel', yeti: 'bernhardiner', snowmobile: 'whirlpool', glider: 'dohle' },
  globus: { duck: 'aufzieh', yeti: 'pluesch', snowmobile: 'tasse', glider: 'papier' },
  rummel: { duck: 'pony', yeti: 'teddy', snowmobile: 'scooter', glider: 'einhorn' },
};
/** Name des Geräuschs zu einem Spielereignis, sonst null. */
export const sampleFor = (e, map) => (map === 'globus' && e.type === 'grindStart' ? 'zug' : e.type === 'gliderEnd' && e.sky ? 'fallen' : e.type === 'mount' ? BY_MAP[map]?.[e.kind] : e.type === 'herd' || e.type === 'taxiIn' ? BY_MAP[map]?.duck ?? 'ente' : null) ?? BY_KIND[e.type]?.[e.kind ?? e.reason] ?? BY_EVENT[e.type] ?? null;
