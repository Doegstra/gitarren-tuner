// Liefert die App immer als ganze Version aus dem Cache. Eine neue Version wird erst
// vollständig geladen und dann auf einmal übernommen, damit sich nie Dateien mischen.

/** Prüfsumme über alle Dateien. Stimmt sie nicht, nennt `node --test` den neuen Wert. */
const VERSION = '9be6a013ec77';
const CACHE = `gitarren-tuner-${VERSION}`;
const FILES = [
  './',
  'css/app.css',
  'js/app.js',
  'js/audio.js',
  'js/awake.js',
  'js/capture-worklet.js',
  'js/pitch.js',
  'js/scope.js',
  'js/settings.js',
  'js/strobe.js',
  'js/tracker.js',
  'js/tunings.js',
  'fonts/archivo.woff2',
  'fonts/chakra-petch-500.woff2',
  'fonts/chakra-petch-600.woff2',
  'fonts/chakra-petch-700.woff2',
  'fonts/orbitron-900.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Mit der Version in der Adresse kann kein Zwischenspeicher eine alte Datei liefern.
    await cache.addAll(FILES.map((file) => new Request(`${file}?v=${VERSION}`, { cache: 'reload' })));
  })());
});

// Die App schickt das, sobald sie gefahrlos neu laden kann.
self.addEventListener('message', (event) => {
  if (event.data === 'übernehmen') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('gitarren-tuner-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(request, { ignoreSearch: true })) ?? fetch(request);
  })());
});
