const scope=new URL(self.registration.scope);
const prefix='wf-weather-only:'+scope.pathname+':';
const cacheName=prefix+'film-20261222-content2';
// Install only what is needed to launch into a usable PWA. Updates wait if
// the new shell cannot be downloaded; the active version is never removed.
const shell=[
  './index.html','../wf-preferences-v1.js?v=policyfix2','../wf-polish-v1.css','./manifest.webmanifest','./icon-192.png','./icon-512.png','./install-v3.js',
  '../wf-web-update-v1.js?v=gate3','../wf-reading-v1.css',
  './wf-pwa-a9e2b965de72.css','./app-film-v1.js?v=labels1&storage=1','./view-v2.js','../wf-launch-v2.css?v=20261220',
  './regions-v3.js','./forecast-v3.js?v=allwx1','./radar-film-v1.js?v=slow1',
  './offices-v3.json'
];
const extras=[
  '../wf-preferences-v1.js?v=notice1',
  './terms.html','./privacy.html','./terms/','./privacy/','./wf-pwa-0f482d71c215.css',
  './map-view-v2.js','./sky-v1.js','./film-controls-v1.js',
  '../wf-page-comfort-v1.css','../wf-weather-detail-v1.js','../wf-weather-detail-v1.css','../wf-hazard-maps-v1.js',
  '../wf-location-v1.js?v=municipal1','../wf-location-areas-v1.json',
  './municipalities-v3.json',
  ...[0,1,2,3].map(i=>'../wf-location-municipalities-v1-'+i+'.json')
];
const urlOf=path=>new URL(path,scope).href;
const required=new Set(shell.map(urlOf));
const allowed=new Set([...required,...extras.map(urlOf)]);
const startUrl=urlOf('./index.html');
const starts=new Set([scope.pathname,new URL(startUrl).pathname]);
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll([...required].map(url=>new Request(url,{cache:'reload'})));
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type!=='WF_APPLY_UPDATE'||!event.source?.url)return;
  const client=new URL(event.source.url);
  if(client.origin===scope.origin&&client.pathname.startsWith(scope.pathname))
    event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const own=(await caches.keys()).filter(name=>name.startsWith(prefix)&&name!==cacheName);
    // Keep the immediately preceding version for any open, not-yet-reloaded tab.
    await Promise.all(own.slice(0,-1).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==scope.origin)return;
  const key=event.request.mode==='navigate'&&starts.has(url.pathname)?startUrl:url.href;
  if(!allowed.has(key))return; // Current scope /pwa/ only. Never cache APKs or third-party traffic.
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(key);
    const refreshable=event.request.mode==='navigate'||key===urlOf('../wf-page-comfort-v1.css')||url.pathname===new URL('../wf-preferences-v1.js',scope).pathname;
    if(required.has(key)&&cached&&!refreshable)return cached;
    try{
      const fallbackTimer=cached&&refreshable?new AbortController():null;
      const timer=fallbackTimer?setTimeout(()=>fallbackTimer.abort(),3500):null;
      let response;
      try{response=await fetch(event.request,refreshable?{cache:'no-cache',...(fallbackTimer?{signal:fallbackTimer.signal}:{})}:{});}finally{if(timer)clearTimeout(timer);}
      if(response.ok){
        try{await cache.put(key,response.clone());}catch{}
        return response;
      }
      if(!cached)return response;
    }catch(error){if(!cached)throw error;}
    return cached||Response.error();
  })());
});
