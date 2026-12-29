/* ============================================================
   LifeOS — service worker
   Caches the app shell on install; serves cache-first for
   same-origin GETs, network-first for external requests
   (RSS feeds, weather API) with a cache fallback.
   ============================================================ */

var CACHE = 'lifeos-shell-v3';
var SHELL = [
  'index.html',
  'manifest.json',
  'css/style.css',
  'css/dashboard.css',
  'css/responsive.css',
  'css/wave2.css',
  'js/storage.js',
  'js/data.js',
  'js/profile.js',
  'js/widgets.js',
  'js/gamify.js',
  'js/weather.js',
  'js/news.js',
  'js/tasks.js',
  'js/calendar.js',
  'js/lifestyle.js',
  'js/features.js',
  'js/customization.js',
  'js/badges2.js',
  'js/skilltree.js',
  'js/cosmetics.js',
  'js/quests.js',
  'js/companion.js',
  'js/app.js',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(SHELL);
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  var sameOrigin = url.origin === self.location.origin;

  if (sameOrigin) {
    // App shell: cache-first, then network, then cache fallback
    event.respondWith(
      caches.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.status === 200 && res.type === 'basic') {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        });
      })
    );
  } else {
    // External (RSS, weather API): network-first, fall back to cache
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'cors') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req);
      })
    );
  }
});
