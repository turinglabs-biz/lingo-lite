// Exercise the generated production worker, including its imported Workbox runtime.
// The browser smoke separately checks navigation, Dexie and media decoding.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { course } from '../src/foundations/course.ts'
import { clipPaths, publishedFoundations } from './foundation-review.ts'

const scope = 'https://lingo.invalid/'
const url = value => new URL(value, scope)
const file = value => readFileSync('dist' + url(value).pathname)
const entries = new Map()
const cache = {
  keys: async () => [...entries.keys()].map(key => new Request(key)),
  match: async req => entries.get(req.url ?? req)?.clone(),
  put: async (req, res) => entries.set(req.url, res.clone()),
}
const handlers = {}
let offline = false
const worker = createContext({
  URL, Response, Headers, Blob, console, setTimeout, clearTimeout,
  FetchEvent: class {},
  Request: class extends Request {
    constructor(input, options) {
      super(typeof input === 'string' ? url(input) : input, options)
    }
  },
  location: url('sw.js'),
  registration: { scope },
  clients: { claim() {} },
  caches: { open: async () => cache, match: cache.match, keys: async () => [] },
  addEventListener(type, handler) {
    ;(handlers[type] ??= []).push(handler)
  },
  importScripts(path) {
    assert.equal(url(path).origin, url(scope).origin)
    runInContext(file(path).toString(), worker)
  },
  async fetch(req) {
    assert.ok(!offline && req.url.startsWith(scope), 'Unexpected fetch ' + req.url)
    return new Response(file(req.url))
  },
})
worker.self = worker
runInContext(file('sw.js').toString(), worker)
await new Promise(resolve => setImmediate(resolve))

async function dispatch(type, request) {
  const pending = []
  let response
  const event = {
    request, type,
    waitUntil(work) { pending.push(work) },
    respondWith(result) { response = result },
  }
  for (const handle of handlers[type]) handle(event)
  for (const task of pending) await task
  return response
}

await dispatch('install')
await dispatch('activate')
offline = true
const manifest = JSON.parse(file('manifest.webmanifest'))
assert.equal(url(manifest.start_url).href, scope)
const entry = await dispatch('fetch', new Request(scope))
const html = await entry.text()
assert.equal(html, file('index.html').toString())
const bundle = html.match(/src="([^"]*\/app-[^"]+\.js)"/)[1]
const js = await (await dispatch('fetch', new Request(url(bundle)))).text()
assert.match(js, /Say these first/)
assert.doesNotMatch(js, /train-preview/)
const additions = publishedFoundations()
if (!additions.length) assert.doesNotMatch(js, /칠월 십오일|토요일 오전 열 시/)
const ids = new Set()
for (const lesson of course(additions)) {
  for (const { term } of lesson.examples) ids.add(term.id)
  for (const group of lesson.groups) for (const term of group.items) ids.add(term.id)
}
const paths = [...ids].flatMap(clipPaths)
for (const path of paths) {
  const response = await dispatch('fetch', new Request(url(path)))
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), readFileSync('public/' + path), path)
}
console.log(`Offline app entry, ${entries.size} cached files and ${paths.length} foundation Clips passed`)
