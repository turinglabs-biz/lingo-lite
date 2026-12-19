// Exercise the built Workbox worker against local files only, including an offline navigation
// and the byte-range requests Safari can make for Clips.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { audioFiles } from '../src/train/content.ts'

const root = '.cache/train-preview'
const scope = 'https://train.invalid/train-preview/'
const manifest = JSON.parse(readFileSync(join(root, 'manifest.webmanifest')))
assert.equal(new URL(manifest.start_url, scope).href, scope + '#phrases')
assert.equal(manifest.scope, '/train-preview/')
const files = readdirSync(root, { recursive: true }).filter(
  (f) => /\.(mp3|html|js|png|css|webmanifest)$/.test(f) && f !== 'sw.js',
)
assert.deepEqual(files.filter((f) => f.endsWith('.mp3')).sort(), audioFiles.toSorted())

const entries = new Map()
const cache = {
  keys: async () => [...entries.keys()].map((url) => new Request(url)),
  match: async (req) => entries.get(req.url)?.clone(),
  put: async (req, res) => entries.set(req.url, res.clone()),
}
const handlers = {}
let offline = false
const worker = {
  URL,
  Response,
  Headers,
  Blob,
  console,
  setTimeout,
  clearTimeout,
  FetchEvent: class {},
  Request: class extends Request {
    constructor(url, options) {
      super(typeof url === 'string' ? new URL(url, scope) : url, options)
    }
  },
  location: new URL('sw.js', scope),
  registration: { scope },
  clients: { claim() {} },
  caches: { open: async () => cache, match: cache.match },
  addEventListener(type, handler) {
    ;(handlers[type] ??= []).push(handler)
  },
  async fetch(req) {
    assert.ok(!offline && req.url.startsWith(scope), 'Unexpected fetch ' + req.url)
    return new Response(readFileSync(join(root, req.url.slice(scope.length))))
  },
}
worker.self = worker
runInNewContext(readFileSync(join(root, 'sw.js'), 'utf8'), worker)

async function dispatch(type, request) {
  const pending = []
  let response
  const event = {
    request,
    type,
    waitUntil(work) {
      pending.push(work)
    },
    respondWith(result) {
      response = result
    },
  }
  for (const handle of handlers[type]) handle(event)
  for (const task of pending) await task
  return response
}

await dispatch('install')
await dispatch('activate')
offline = true
assert.equal(await (await dispatch('fetch', new Request(scope))).text(), readFileSync(join(root, 'index.html'), 'utf8'))
for (const file of files) {
  const response = await dispatch('fetch', new Request(scope + file))
  const bytes = readFileSync(join(file.endsWith('.mp3') ? 'public' : root, file))
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes, file)
  if (file.endsWith('.mp3')) {
    const range = await dispatch('fetch', new Request(scope + file, { headers: { Range: 'bytes=0-1' } }))
    assert.equal(range.status, 206)
    assert.deepEqual(Buffer.from(await range.arrayBuffer()), bytes.subarray(0, 2))
  }
}
console.log(`Offline navigation, ${files.length} cached files, ${audioFiles.length} source Clips and byte ranges passed`)
