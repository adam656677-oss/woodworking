// The web version works offline: every file of the app is kept the first time it loads, and the page itself is
// fetched fresh when there's a connection (so updates arrive) and from the cache when there isn't.
const CACHE = 'aa-woodworking-v1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  const page = req.mode === 'navigate'
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    if (page) {
      try { const res = await fetch(req); cache.put(req, res.clone()); return res } catch { return (await cache.match(req)) || (await cache.match('./')) || Response.error() }
    }
    const hit = await cache.match(req)
    if (hit) return hit
    const res = await fetch(req)
    if (res.ok) cache.put(req, res.clone())
    return res
  })())
})
