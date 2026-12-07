const CACHE_NAME = 'smart-gym-v47';
const ASSETS = [
  './',
  './index.html',
  './nutrition.html',
  './tailwind.generated.css',
  './fitwithai.css',
  './manifest.json',
  './config.js?v=1',
  './icon.svg',
  './assets/hero-build-strength.jpg',
  './assets/hero-move-with-purpose.jpg',
  './assets/hero-train-your-way.jpg',
  './assets/hero-find-your-balance.jpg',
  './assets/hero-keep-progressing.jpg',
  './assets/hero-show-up-stronger.jpg',
  './js/exercises.js',
  './js/store.js',
  './js/nutrition.js',
  './js/fatigue.js',
  './js/coach.js',
  './js/fitwithai.js',
  './js/chat-fallback.mjs',
  './js/app.js?v=25',
  './js/landing.js?v=25',
  './js/chatbot.js?v=33'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.url.includes('/api/')) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
