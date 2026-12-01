const CACHE_NAME='mcm-impulsion-pwa-v2-6';
const BASE='/mcm-impulsion-offline/';
const INDEX=BASE+'index.html';

const APP_SHELL=[
  BASE,
  INDEX,
  BASE+'manifest.webmanifest',
  BASE+'icon-192.png',
  BASE+'icon-512.png'
];

self.addEventListener('install',event=>{
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache=>cache.addAll(APP_SHELL))
      .then(()=>self.skipWaiting())
  );
});

self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(
        keys
          .filter(key=>key!==CACHE_NAME)
          .map(key=>caches.delete(key))
      ))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);

  if(url.origin!==self.location.origin) return;
  if(request.method!=='GET') return;

  if(request.mode==='navigate'){
    // Abrir desde el shell local primero, incluso si internet es lento.
    // Se actualiza la copia en segundo plano para próximas aperturas.
    event.respondWith((async()=>{
      const cached=(
        await caches.match(request,{ignoreSearch:true}) ||
        await caches.match(INDEX,{ignoreSearch:true}) ||
        await caches.match(BASE,{ignoreSearch:true})
      );

      if(cached){
        if(!self.navigator || self.navigator.onLine!==false){
          event.waitUntil(
            fetch(request).then(async response=>{
              if(response&&response.ok){
                const cache=await caches.open(CACHE_NAME);
                await cache.put(INDEX,response.clone());
              }
            }).catch(()=>{})
          );
        }
        return cached;
      }

      // Primera instalación: todavía no hay shell para abrir.
      return fetch(request);
    })());
    return;
  }

  event.respondWith((async()=>{
    const cached=await caches.match(request,{ignoreSearch:true});
    if(cached) return cached;

    try{
      const response=await fetch(request);

      if(response&&response.ok){
        const copy=response.clone();
        const cache=await caches.open(CACHE_NAME);
        await cache.put(request,copy);
      }

      return response;
    }catch(e){
      return caches.match(request,{ignoreSearch:true});
    }
  })());
});
