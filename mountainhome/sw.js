// Bump the version with every release: a new cache is filled completely before it replaces the old one,
// so the game never runs with a mixture of old and new files.
const cacheName = 'mountainhome-v10'
const files = ['./', 'style.css', 'main.js', 'data.js', 'sim.js', 'render.js', 'art.js', 'sound.js', 'pwa.js', 'manifest.webmanifest', 'icon.png', 'small.png', 'mask.png', 'art/dwarves.png', 'art/manifest.json']

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName)
  await cache.addAll(files.map(f => new Request(f, { cache: 'reload' })))
  // Replacement room art is optional and must never stop an install.
  try {
    const { rooms = {} } = await (await cache.match(new URL('art/manifest.json', self.registration.scope))).json()
    await Promise.all(Object.values(rooms).map(f => cache.add(new Request('art/' + f, { cache: 'reload' })).catch(() => {})))
  } catch { /* placeholders will do */ }
  await self.skipWaiting()
})()))

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (/^mountainhome-v\d+$/.test(key) && key !== cacheName) await caches.delete(key)
  await self.clients.claim()
})()))

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const hit = request.mode === 'navigate' ? await cache.match('./') : await cache.match(request, { ignoreSearch: true })
    return hit || fetch(request)
  })())
})
