const CACHE = 'guzheng-v2';
const FILES = [
  './',
  './index.html',
  './style.css',
  './audio.js',
  './songs.js',
  './guzheng-board.js',
  './scene3d.js',
  './main.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(
      hit =>
        hit ||
        fetch(e.request).then(res => {
          if (res.ok && e.request.url.startsWith(self.location.origin)) {
            caches.open(CACHE).then(c => c.put(e.request, res.clone()));
          }
          return res;
        })
    )
  );
});
