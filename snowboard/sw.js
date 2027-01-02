// Liefert das Spiel vollständig aus dem Cache, damit es ohne Netz läuft.
// Eine geänderte VERSION lädt alle Dateien neu; nie werden zwei Versionen gemischt.
const VERSION = '38ff715720c7';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/art.js', 'js/atlas.js', 'js/audio.js', 'js/fullscreen.js', 'js/game.js', 'js/gems.js', 'js/surf.js', 'js/flug.js', 'js/wal.js', 'js/ort.js', 'js/globus.js', 'js/werk.js', 'js/globus-bild.js', 'js/globus-atlas.js', 'assets/globus.webp', 'assets/katze.webp', 'assets/globus-far.webp', 'assets/globus-forest.webp', 'assets/globus-snow.webp', 'assets/globus-props.webp', 'assets/map-globus.webp', 'assets/ebene-globus.webp', 'assets/deck-globus.webp', 'assets/hoch-globus.webp', 'assets/huette-globus.webp', 'assets/secret-globus.webp', 'assets/bauch-globus.webp', 'assets/mounts-globus.webp', 'assets/gang-globus.webp', 'assets/ball-globus.webp', 'assets/raupe-globus.webp', 'assets/wunder-globus.webp', 'assets/ballon-globus.webp', 'sounds/musik-globus.mp3', 'sounds/aufzieh.mp3', 'sounds/pluesch.mp3', 'sounds/tasse.mp3', 'sounds/papier.mp3', 'sounds/teufel.mp3', 'sounds/katze.mp3', 'sounds/trommel.mp3', 'sounds/zug.mp3', 'js/ort-bild.js', 'js/kraft-atlas.js', 'assets/kraft.webp', 'assets/riese.webp', 'js/portal.js', 'js/pizza.js', 'js/reise-atlas.js', 'assets/reise.webp', 'assets/wal.webp', 'assets/walbauch.webp', 'assets/pizza.webp', 'js/album.js', 'assets/album.webp', 'js/album-atlas.js', 'js/schatz-atlas.js', 'assets/schatz.webp', 'js/gang.js', 'js/gang-atlas.js', 'js/raupe.js', 'js/sturm.js', 'js/gondel.js', 'js/ballon.js', 'js/taxi.js', 'js/figuren-atlas.js', 'assets/figuren.webp', 'assets/ballon-berg.webp', 'assets/ballon-vulkan.webp', 'assets/ballon-wueste.webp', 'assets/ballon-stadt.webp', 'assets/ballon-rummel.webp', 'js/ufo.js', 'js/wunder-atlas.js', 'js/raupe-atlas.js', 'js/main.js', 'js/maps.js', 'js/items.js', 'js/mounts-atlas.js', 'js/park-atlas.js', 'js/rummel-atlas.js', 'js/pace.js', 'js/pets.js', 'js/pose.js', 'js/progress.js', 'js/render.js', 'js/samples.js', 'js/tap.js', 'js/secrets.js', 'js/tricks.js', 'js/wear-atlas.js', 'js/wear.js', 'js/world.js',
  'assets/far.webp', 'assets/far-dusk.webp', 'assets/far-night.webp',
  'assets/forest.webp', 'assets/forest-dusk.webp', 'assets/forest-night.webp',
  'assets/snow.webp', 'assets/snowcap.webp', 'assets/sprites.webp', 'assets/wear.webp',
  'assets/deck-berg.webp', 'assets/ebene-berg.webp', 'assets/deck-vulkan.webp', 'assets/ebene-vulkan.webp', 'assets/deck-wueste.webp', 'assets/ebene-wueste.webp', 'assets/deck-stadt.webp', 'assets/ebene-stadt.webp',
  'assets/huette-berg.webp', 'assets/huette-vulkan.webp', 'assets/huette-wueste.webp', 'assets/huette-stadt.webp',
  'assets/mounts-vulkan.webp', 'assets/mounts-wueste.webp', 'assets/mounts-stadt.webp',
  'assets/item-rettung.webp', 'assets/item-werfer.webp', 'assets/item-startrakete.webp', 'assets/item-magnet.webp', 'assets/item-helm.webp', 'assets/item-pfeife.webp', 'assets/item-doppel.webp', 'assets/item-kanone.webp', 'assets/item-ladung.webp', 'assets/item-glueck.webp', 'assets/item-gleiter.webp', 'assets/bauch-berg.webp', 'assets/bauch-vulkan.webp', 'assets/bauch-wueste.webp', 'assets/bauch-stadt.webp',
  'assets/gipfel-far.webp', 'assets/gipfel-forest.webp', 'assets/gipfel-snow.webp', 'assets/gipfel-props.webp', 'assets/map-gipfel.webp', 'assets/ebene-gipfel.webp', 'assets/deck-gipfel.webp', 'assets/hoch-gipfel.webp', 'assets/huette-gipfel.webp', 'assets/secret-gipfel.webp', 'assets/bauch-gipfel.webp', 'assets/mounts-gipfel.webp', 'assets/gang-gipfel.webp', 'assets/ball-gipfel.webp', 'assets/raupe-gipfel.webp', 'assets/wunder-gipfel.webp', 'assets/ballon-gipfel.webp', 'sounds/musik-gipfel.mp3', 'assets/ski-far.webp', 'assets/ski-forest.webp', 'assets/ski-snow.webp', 'assets/ski-props.webp', 'assets/map-ski.webp', 'assets/ebene-ski.webp', 'assets/deck-ski.webp', 'assets/hoch-ski.webp', 'assets/huette-ski.webp', 'assets/secret-ski.webp', 'assets/bauch-ski.webp', 'assets/mounts-ski.webp', 'assets/gang-ski.webp', 'assets/ball-ski.webp', 'assets/raupe-ski.webp', 'assets/wunder-ski.webp', 'assets/ballon-ski.webp', 'sounds/musik-ski.mp3', 'js/schnee-atlas.js', 'sounds/steinbock.mp3', 'sounds/hase.mp3', 'sounds/segel.mp3', 'sounds/geier.mp3', 'sounds/bernhardiner.mp3', 'sounds/dackel.mp3', 'sounds/whirlpool.mp3', 'sounds/dohle.mp3',
  'assets/rummel-far.webp', 'assets/rummel-forest.webp', 'assets/rummel-snow.webp', 'assets/rummel-props.webp', 'assets/map-rummel.webp', 'assets/ebene-rummel.webp', 'assets/deck-rummel.webp', 'assets/hoch-rummel.webp', 'assets/huette-rummel.webp', 'assets/secret-rummel.webp', 'assets/bauch-rummel.webp', 'assets/mounts-rummel.webp',
  'assets/pets.webp', 'assets/park-far.webp', 'assets/park-forest.webp', 'assets/park-props.webp',
  'assets/hoch-berg.webp', 'assets/hoch-vulkan.webp', 'assets/hoch-wueste.webp', 'assets/hoch-stadt.webp',
  'assets/secret-berg.webp', 'assets/secret-vulkan.webp', 'assets/secret-wueste.webp', 'assets/secret-stadt.webp',
  'assets/map-berg.webp', 'assets/map-vulkan.webp', 'assets/map-wueste.webp', 'assets/map-stadt.webp',
  'assets/vulkan-far.webp', 'assets/vulkan-forest.webp', 'assets/vulkan-props.webp', 'assets/vulkan-snow.webp',
  'assets/wueste-far.webp', 'assets/wueste-forest.webp', 'assets/wueste-props.webp', 'assets/wueste-snow.webp',
  'assets/stadt-far.webp', 'assets/stadt-forest.webp', 'assets/stadt-props.webp', 'assets/stadt-snow.webp', 'assets/stadt-wall.webp',
  'sounds/buggy.mp3', 'sounds/drohne.mp3', 'sounds/falke.mp3', 'sounds/fuchs.mp3', 'sounds/golem.mp3', 'sounds/kamel.mp3', 'sounds/phoenix.mp3', 'sounds/quietsch.mp3', 'sounds/roboter.mp3', 'sounds/salamander.mp3', 'sounds/schwebe.mp3', 'sounds/teppich.mp3',
  'sounds/einhorn.mp3', 'sounds/looping.mp3', 'sounds/musik-rummel.mp3', 'sounds/pony.mp3', 'sounds/popcorn.mp3', 'sounds/scooter.mp3', 'sounds/teddy.mp3',
  'sounds/kichern.mp3', 'sounds/wirbel.mp3', 'sounds/ufo.mp3', 'sounds/fangring.mp3', 'assets/ufo.webp', 'assets/wunder-berg.webp', 'assets/wunder-vulkan.webp', 'assets/wunder-wueste.webp', 'assets/wunder-stadt.webp', 'assets/wunder-rummel.webp', 'sounds/raupe.mp3', 'sounds/notaus.mp3', 'assets/raupe-berg.webp', 'assets/raupe-vulkan.webp', 'assets/raupe-wueste.webp', 'assets/raupe-stadt.webp', 'assets/raupe-rummel.webp', 'sounds/platsch.mp3', 'sounds/zerlegt.mp3', 'assets/gang-berg.webp', 'assets/gang-vulkan.webp', 'assets/gang-wueste.webp', 'assets/gang-stadt.webp', 'assets/gang-rummel.webp', 'assets/ball-berg.webp', 'assets/ball-vulkan.webp', 'assets/ball-wueste.webp', 'assets/ball-stadt.webp', 'assets/ball-rummel.webp',
  'sounds/absprung.mp3', 'sounds/absturz.mp3', 'sounds/abwurf.mp3', 'sounds/brueller.mp3', 'sounds/eis.mp3',
  'sounds/einbruch.mp3', 'sounds/ente.mp3', 'sounds/explosion.mp3', 'sounds/fallen.mp3', 'sounds/fels.mp3', 'sounds/gefroren.mp3', 'sounds/geysir.mp3',
  'sounds/gleiten.mp3', 'sounds/glider.mp3', 'sounds/knacken.mp3', 'sounds/landung.mp3', 'sounds/lava.mp3', 'sounds/lawine.mp3',
  'sounds/mond.mp3', 'sounds/musik-berg.mp3', 'sounds/musik-menu.mp3', 'sounds/musik-stadt.mp3', 'sounds/musik-vulkan.mp3',
  'sounds/musik-wueste.mp3', 'sounds/rakete.mp3', 'sounds/sandsturm.mp3', 'sounds/schiene.mp3', 'sounds/schirm.mp3',
  'sounds/schnee.mp3', 'sounds/schneemobil.mp3', 'sounds/schub.mp3', 'sounds/schuss.mp3', 'sounds/sprung.mp3',
  'sounds/stampfer.mp3', 'sounds/sturz.mp3', 'sounds/verschuettet.mp3', 'sounds/werfer.mp3', 'sounds/wind.mp3',
  'sounds/yeti.mp3',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
const PREFIX = 'pulverjagd-', CACHE = PREFIX + VERSION;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(e.request, { ignoreSearch: true }))
    .then(hit => hit || fetch(e.request)));
});
