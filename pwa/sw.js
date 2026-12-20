const scope = new URL(self.registration.scope);
const prefix = 'wf-weather-only:' + scope.pathname + ':';
const cacheName = prefix + 'film-20261220-municipal1';
const source = ["./","./index.html","./map-view-v2.js","./sky-v1.js","./film-controls-v1.js","./app-film-v1.js?v=municipal1","../wf-weather-detail-v1.js","../wf-weather-detail-v1.css","../wf-hazard-maps-v1.js","../wf-location-v1.js?v=municipal1","../wf-location-areas-v1.json","./forecast-v3.js?v=allwx1","./regions-v3.js","./radar-film-v1.js?v=slow1","./offices-v3.json","./municipalities-v3.json","./manifest.webmanifest","./terms.html","./privacy.html","./icon-192.png","./icon-512.png","./wf-pwa-0f482d71c215.css","./wf-pwa-a9e2b965de72.css"];
const paths = new Map(source.map(item => {
  const u = new URL(item, scope);
  return [u.pathname, u.href];
}));
// City boundaries are loaded and cached one shard at a time, not at install.
const cityPaths = new Map([0,1,2,3].map(i => {
  const u = new URL('../wf-location-municipalities-v1-'+i+'.json', scope);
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
  if (event.request.method === 'GET' && url.origin === scope.origin && cityPaths.has(url.pathname)) {
    event.respondWith((async()=>{
      const key=cityPaths.get(url.pathname);
      try {
        const response=await fetch(event.request);
        if(response.ok){
          try{await (await caches.open(cacheName)).put(key,response.clone());}catch{}
          return response;
        }
      } catch {}
      return (await (await caches.open(cacheName)).match(key))||Response.error();
    })());
    return;
  }
  const cachedUrl = paths.get(url.pathname);
  if (event.request.method !== 'GET' || url.origin !== scope.origin || !cachedUrl) return;
  // Shared scripts and styles can be cached here; the worker still controls only /pwa/.
  // Publicity pages, third-party requests and APK files are outside this whitelist.
  event.respondWith(fetch(event.request).catch(async () =>
    (await (await caches.open(cacheName)).match(cachedUrl)) || Response.error()));
});
