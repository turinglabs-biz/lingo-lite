// Exercise the generated production worker, including its imported Workbox runtime.
// The browser smoke separately checks navigation, Dexie and media decoding.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { essentials } from '../catalog/conversations.ts'
import { expressionsOf } from '../src/domain/conversation.ts'
import { course } from '../src/foundations/course.ts'
import { units } from '../src/foundations/units.ts'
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
let skippedWaiting = false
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
  skipWaiting() { skippedWaiting = true },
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
assert.ok(skippedWaiting, 'the relaunch worker replaces an open old copy')
offline = true
const manifest = JSON.parse(file('manifest.webmanifest'))
assert.equal(url(manifest.start_url).href, scope)
const entry = await dispatch('fetch', new Request(scope))
const html = await entry.text()
assert.equal(html, file('index.html').toString())
const bundle = html.match(/src="([^"]*\/app-[^"]+\.js)"/)[1]
// The entry picks the language pack first, then loads the app's chunks (src/main.tsx): follow them, offline.
const chunks = new Set([url(bundle).pathname])
let js = ''
for (const path of chunks) {
  const code = await (await dispatch('fetch', new Request(url(path)))).text()
  js += code
  for (const [, name] of code.matchAll(/["/]([\w.-]+\.js)"/g)) if (existsSync('dist/assets/' + name)) chunks.add('/assets/' + name)
}
assert.ok(chunks.size > 1, 'the app chunk loads offline from the entry')
assert.match(js, /Say these first/)
assert.doesNotMatch(js, /train-preview/)
const additions = publishedFoundations()
if (!additions.length) assert.doesNotMatch(js, /칠월 십오일|토요일 오전 열 시/)
const ids = new Set()
for (const lesson of [...course(additions), ...units]) {
  for (const { term } of lesson.examples) ids.add(term.id)
  for (const group of lesson.groups) for (const term of group.items) ids.add(term.id)
}
// Every Essentials Conversation line, Reply, distractor and Repair, playable with no lesson done.
for (const c of essentials) {
  for (const id of expressionsOf(c)) ids.add(id)
  for (const t of Object.values(c.turns)) if (t.kind === 'reply') for (const id of t.distractors ?? []) ids.add(id)
}
for (const id of ['pardon', 'slowly-please', 'speak-english']) ids.add(id)
for (const id of ['to-this-address', 'stop-here', 'how-long', 'where-to-heard']) assert.ok(ids.has(id), id)
for (const id of ['have-reservation', 'checkout-time', 'keep-luggage', 'passport-heard', 'room-heard', 'checkout-heard']) assert.ok(ids.has(id), id)
for (const id of ['pharmacy-where', 'help-me-please', 'headache', 'since-yesterday', 'once-more', 'problem-heard', 'since-when-heard']) assert.ok(ids.has(id), id)
const paths = [...ids].flatMap(clipPaths)
for (const path of paths) {
  const response = await dispatch('fetch', new Request(url(path)))
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), readFileSync('public/' + path), path)
}
console.log(`Offline app entry, ${entries.size} cached files and ${paths.length} Start Here and Essentials Clips passed`)
