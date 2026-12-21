// Imported into the app's service worker (vite.config.ts, workbox.importScripts). It serves a downloaded language
// pack's files from that pack's own cache (src/packs/install.ts), so an installed pack plays offline. Korean is not
// affected: its Clips stay in the app's precache, as before. Downloads ask for `no-store` and always go to the network,
// so a damaged copy is never served back to the check that replaces it.
const PACK_CACHES = 'lingo-lite-pack-'

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || request.cache === 'no-store') return
  const url = new URL(request.url)
  const scope = new URL(self.registration.scope)
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname + 'packs/')) return
  event.respondWith(fromPackCache(request))
})

async function fromPackCache(request) {
  for (const name of await caches.keys()) {
    if (!name.startsWith(PACK_CACHES)) continue
    const hit = await (await caches.open(name)).match(request.url)
    if (hit) return ranged(request, hit)
  }
  return fetch(request)
}

// Safari asks for audio in byte ranges and plays only a 206 answer.
async function ranged(request, response) {
  const range = request.headers.get('range')
  if (!range) return response
  const body = await response.arrayBuffer()
  const size = body.byteLength
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim())
  let start = m && m[1] !== '' ? Number(m[1]) : NaN
  let end = m && m[2] !== '' ? Math.min(Number(m[2]), size - 1) : size - 1
  if (m && m[1] === '' && m[2] !== '') {
    start = Math.max(0, size - Number(m[2]))
    end = size - 1
  }
  if (!m || !(start <= end) || start >= size) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
  }
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': response.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  })
}
