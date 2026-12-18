const CACHE_NAME = 'philosophy-v2';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './data.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './images/philosophers/1.jpg',
  './images/philosophers/2.jpg',
  './images/philosophers/3.jpg',
  './images/philosophers/4.jpg',
  './images/philosophers/5.jpg',
  './images/philosophers/6.jpg',
  './images/philosophers/7.jpg',
  './images/philosophers/8.jpg',
  './images/philosophers/9.jpg',
  './images/philosophers/10.jpg',
  './images/philosophers/11.jpg',
  './images/philosophers/12.jpg',
  './images/philosophers/13.jpg',
  './images/philosophers/14.jpg',
  './images/philosophers/16.png',
  './images/philosophers/17.jpg',
  './images/philosophers/18.jpg',
  './images/philosophers/19.jpg',
  './images/philosophers/20.jpg',
  './images/philosophers/21.jpg',
  './images/philosophers/22.jpg',
  './images/philosophers/23.jpg',
  './images/philosophers/24.jpg',
  './images/philosophers/25.jpg',
  './images/philosophers/26.jpg',
  './images/philosophers/27.jpg',
  './images/philosophers/28.jpg',
  './images/philosophers/29.jpg',
  './images/philosophers/30.jpg',
  './images/philosophers/31.jpg',
  './images/philosophers/32.jpg',
  './images/philosophers/33.jpg',
  './images/philosophers/34.jpg',
  './images/philosophers/35.jpg',
  './images/philosophers/36.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html'))),
  );
});
