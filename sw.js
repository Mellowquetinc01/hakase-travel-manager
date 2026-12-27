'use strict';
const PREFIX='hakase-travel-manager-'+self.registration.scope+'-';
const CACHE=PREFIX+'0.3.0';
const ASSETS=['./','./index.html','./styles.css','./model.js','./calendar.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;e.respondWith((async()=>{const cache=await caches.open(CACHE);if(r.mode==='navigate')return (await cache.match('./index.html'))||fetch(r);return (await cache.match(r))||fetch(r);})());});
