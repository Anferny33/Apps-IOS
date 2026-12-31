// Liefert das Spiel vollständig aus dem Cache, damit es ohne Netz läuft.
// Eine geänderte VERSION lädt alle Dateien neu; nie werden zwei Versionen gemischt.
const VERSION = '1b24229ea28e';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/art.js', 'js/atlas.js', 'js/audio.js', 'js/game.js', 'js/main.js', 'js/maps.js', 'js/pose.js', 'js/progress.js', 'js/render.js', 'js/samples.js', 'js/world.js',
  'assets/far.webp', 'assets/far-dusk.webp', 'assets/far-night.webp',
  'assets/forest.webp', 'assets/forest-dusk.webp', 'assets/forest-night.webp',
  'assets/snow.webp', 'assets/snowcap.webp', 'assets/sprites.webp',
  'assets/map-berg.webp', 'assets/map-vulkan.webp', 'assets/map-wueste.webp', 'assets/map-stadt.webp',
  'assets/vulkan-far.webp', 'assets/vulkan-forest.webp', 'assets/vulkan-props.webp', 'assets/vulkan-snow.webp',
  'assets/wueste-far.webp', 'assets/wueste-forest.webp', 'assets/wueste-props.webp', 'assets/wueste-snow.webp',
  'assets/stadt-far.webp', 'assets/stadt-forest.webp', 'assets/stadt-props.webp', 'assets/stadt-snow.webp', 'assets/stadt-wall.webp',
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
