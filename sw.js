// Zuerst Netz, damit Updates sofort ankommen. Offline oder bei lahmem Netz aus dem Cache.
const CACHE = 'gitarren-tuner-v2';
const TIMEOUT_MS = 3000;
const FILES = [
  './',
  'css/app.css',
  'js/app.js',
  'js/audio.js',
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
    await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
    await self.skipWaiting();
  })());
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

  const network = fetch(request, { cache: 'no-cache' }).then(async (response) => {
    if (response.ok) {
      const copy = response.clone();
      const cache = await caches.open(CACHE);
      await cache.put(request, copy);
    }
    return response;
  });
  event.waitUntil(network.catch(() => {}));

  event.respondWith((async () => {
    const timeout = new Promise((resolve) => setTimeout(resolve, TIMEOUT_MS));
    const response = await Promise.race([network.catch(() => null), timeout]);
    return response ?? (await caches.match(request, { ignoreSearch: true })) ?? network;
  })());
});
