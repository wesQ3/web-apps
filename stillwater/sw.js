const cacheName='stillwater-v7'
const page=new URL('index.html',self.registration.scope).href
const assets=['manifest.webmanifest','icon.png','small.png'].map(file=>new URL(file,self.registration.scope).href)

self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll([page,...assets].map(url=>new Request(url,{cache:'reload'})))
 await self.skipWaiting()
})()))

self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys()
 await Promise.all(keys.filter(key=>/^stillwater-v\d+$/.test(key)&&key!==cacheName).map(key=>caches.delete(key)))
 await self.clients.claim()
})()))

// Both the directory URL and the home-screen shortcut share one offline copy.
async function gamePage(){
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),5000)
 let response
 try{
  response=await fetch(page,{cache:'no-cache',signal:controller.signal})
  if(response.ok&&response.headers.get('Content-Type')?.includes('text/html')){
   const cache=await caches.open(cacheName)
   await cache.put(page,response.clone()).catch(()=>{})
   return response
  }
 }catch(error){
  if(!response)response=Response.error()
 }finally{clearTimeout(timer)}
 return await caches.match(page,{cacheName})||response
}

self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET')return
 const url=new URL(request.url)
 url.search=''
 if(request.mode==='navigate'&&(url.href===self.registration.scope||url.href===page)){
  event.respondWith(gamePage())
 }else if(assets.includes(url.href)){
  event.respondWith(caches.match(url.href,{cacheName}).then(hit=>hit||fetch(request)))
 }
})

self.addEventListener('message',event=>{
 if(event.data==='refresh-offline')event.waitUntil(gamePage())
})
