// Offline support: serve from the network when online and fall back to the cache.
// Bump VERSION whenever files change so old caches are dropped.
const VERSION = 'zentriangle-v2-2';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll([
    './', 'index.html', 'manifest.json', 'css/app.css', 'css/buttons.css', 'css/index.css', 'css/page.css', 'css/zen.css', 'css/myfont.ttf',
    'js/main.js', 'js/game.js', 'js/geometry.js', 'js/levels.js', 'js/storage.js',
    'res/loop.mp3', 'res/click.mp3', 'res/succ1.mp3', 'res/succ2.mp3',
  ])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request)));
});
