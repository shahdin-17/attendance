/* Offline support for the attendance scanner.
 * Only the page's own files are cached. Calls to the Google script are never touched. */
var CACHE = 'att-v5';
var FILES = ['scanner.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (FILES.indexOf(url.pathname.split('/').pop()) < 0) return;
  e.respondWith(networkFirst(req));
});

// Online: always the newest copy (and keep it). Offline or slow (3 s): the saved copy.
function networkFirst(req) {
  return new Promise(function (resolve) {
    var done = false;
    function fromCache() {
      caches.match(req, { ignoreSearch: true }).then(function (r) {
        if (!done) { done = true; resolve(r || Response.error()); }
      });
    }
    var timer = setTimeout(fromCache, 3000);
    fetch(req).then(function (res) {
      clearTimeout(timer);
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      if (!done) { done = true; resolve(res); }
    }).catch(function () { clearTimeout(timer); fromCache(); });
  });
}
