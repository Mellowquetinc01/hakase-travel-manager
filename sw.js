'use strict';
const VERSION='0.4.0';
const PREFIX='hakase-travel-manager-'+self.registration.scope+'-';
const CACHE=PREFIX+VERSION;
const ASSETS=['./','./index.html','./styles.css','./model.js','./calendar.js','./updater.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const previous=await caches.keys();
  const cache=await caches.open(CACHE);
  await cache.addAll(ASSETS.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'})));
  // One-time bridge for releases without an update button. Activate only after all assets are ready.
  if(['0.1.0','0.2.0','0.3.0'].some(v=>previous.includes(PREFIX+v)))await self.skipWaiting();
})()));
self.addEventListener('message',e=>{
  if(e.data?.type==='SKIP_WAITING')e.waitUntil(self.skipWaiting());
  if(e.data?.type==='GET_VERSION')e.ports[0]?.postMessage(VERSION);
});
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;e.respondWith((async()=>{const cache=await caches.open(CACHE);if(r.mode==='navigate')return (await cache.match('./index.html'))||fetch(r);return (await cache.match(r))||fetch(r);})());});
