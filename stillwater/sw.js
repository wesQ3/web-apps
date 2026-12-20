const cacheName='stillwater-v4'
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(['./index.html','./manifest.webmanifest','./icon.png','./small.png'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 if(event.request.method==='GET')event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(event.request.mode==='navigate'?'./index.html':event.request))||fetch(event.request)))
})
