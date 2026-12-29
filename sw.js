// Cache only the public game files. Each player saves locally, outside this cache.
const prefix = 'howya-pocket-shell-'
const version = prefix + '2'
const home = self.registration.scope
const assets = ['', 'manifest.webmanifest', 'monkey-180.png', 'monkey-192.png', 'monkey-512.png',
    'forest-day.webp','forest-sleep.webp','forest-jumper.webp','forest-sailor.webp']
    .map(name => new URL(name,home).href)

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(version)
        await cache.addAll(assets.map(url => new Request(url,{cache:'reload'})))
        await self.skipWaiting()
    })())
})
self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const keys = await caches.keys()
        await Promise.all(keys.filter(k => k.startsWith(prefix) && k!==version).map(k => caches.delete(k)))
        await self.clients.claim()
    })())
})

async function loadPage() {
    const cache = await caches.open(version)
    const local = await cache.match(home)
    const abort = new AbortController()
    const timeout = local && setTimeout(() => abort.abort(),3500)
    try {
        const response = await fetch(home,{cache:'no-cache',signal:abort.signal})
        if (response.ok && !response.redirected && response.headers.get('content-type')?.includes('text/html')) {
            const text = await response.clone().text()
            if (text.includes('howya.pocket.v1')) {
                await cache.put(home,response.clone()).catch(()=>{})
                return response
            }
        }
        return local || response
    } catch (err) {
        if (local) return local
        throw err
    } finally {
        clearTimeout(timeout)
    }
}

self.addEventListener('fetch', event => {
    const req = event.request
    if(req.method !== 'GET') return
    const url = new URL(req.url)
    const path = url.origin+url.pathname
    if (req.mode==='navigate' && (path===home || path===home+'index.html')) {
        event.respondWith(loadPage())
    } else if (assets.slice(1).includes(path)) {
        event.respondWith(caches.open(version).then(async cache => (await cache.match(path)) || fetch(req)))
    }
})
