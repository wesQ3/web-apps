// Bump the version with every release: a new cache is filled completely before it replaces the old one,
// so the game never runs with a mixture of old and new files.
const cacheName = 'drop-republic-v6'
const lands = ['ice', 'tundra', 'terran', 'ocean', 'jungle', 'desert', 'toxic', 'lava', 'barren'].map(k => `art/land-${k}.png`)
const files = ['./', 'style.css', 'main.js', 'title.js', 'data.js', 'names.js', 'sim.js', 'ai.js', 'battle.js', 'campaign.js', 'news.js', 'facts.js', 'art.js', 'heads.js', 'view.js', 'stage.js', 'sound.js', 'pwa.js', 'manifest.webmanifest', 'icon.png', 'small.png', 'fonts/jersey-20.woff2', 'fonts/black-ops-one.woff2',
  'art/atlas.json', 'art/ships.png', 'art/troops.png', 'art/ui.png', 'art/faces.png', 'art/heads.json', 'art/title.png', 'art/logo.png', 'art/worlds.png', 'art/neb-sky.png', 'art/neb-ember.png', ...lands,
  'audio/audio.json', 'audio/sfx.wav', 'audio/title.mp3', 'audio/watch.mp3', 'audio/contact.mp3', 'audio/won.mp3', 'audio/lost.mp3', 'audio/news.mp3']

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName)
  await cache.addAll(files.map(f => new Request(f, { cache: 'reload' })))
  await self.skipWaiting()
})()))

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (/^drop-republic-v\d+$/.test(key) && key !== cacheName) await caches.delete(key)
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
