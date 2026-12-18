const scope = new URL(self.registration.scope);
const prefix = 'wf-weather-only:' + scope.pathname + ':';
const cacheName = prefix + 'daylight-v1';
const source = ['./', './index.html', './app-v3-daylight.css', './app-daylight.css', './breeze-v2-daylight.css', './readable-quick-v1-daylight.css', './atlas-pwa-aligned-v1-daylight.css', './map-view-v2.css', './map-view-v2.js', './sky-v1-daylight.css', './sky-v1.js', './app-daylight-v1.js', './daylight-v1.css', './forecast-v3.js', './regions-v3.js',
  './radar-sky-v1.js', './offices-v3.json', './municipalities-v3.json', './manifest.webmanifest',
  './terms.html', './privacy.html', './icon-192.png', './icon-512.png'];
const paths = new Map(source.map(item => {
  const u = new URL(item, scope);
  return [u.pathname, u.href];
}));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(source)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(
    names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  const cachedUrl = paths.get(url.pathname);
  if (event.request.method !== 'GET' || url.origin !== scope.origin || !cachedUrl) return;
  // The whitelist deliberately excludes the publicity site, third-party requests and APK files.
  event.respondWith(fetch(event.request).catch(async () =>
    (await (await caches.open(cacheName)).match(cachedUrl)) || Response.error()));
});
