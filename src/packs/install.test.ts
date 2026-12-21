import { describe, expect, it } from 'vitest'
import { labDescriptor, labFiles, labManifest } from '../../scripts/lab-pack.ts'
import { cacheName, installPack, memoryStore, readInstalledPack, recoverInterrupted, type InstallDeps } from './install.ts'
import type { InstallState } from './types.ts'

// The browser's Cache Storage, in memory.
class FakeCache {
  entries = new Map<string, Response>()
  async match(req: RequestInfo) {
    return this.entries.get(typeof req === 'string' ? req : req.url)?.clone()
  }
  async put(req: RequestInfo, res: Response) {
    this.entries.set(typeof req === 'string' ? req : req.url, res.clone())
  }
  async delete(req: RequestInfo) {
    return this.entries.delete(typeof req === 'string' ? req : req.url)
  }
  async keys() {
    return [...this.entries.keys()].map((url) => new Request(url))
  }
}

class FakeCaches {
  stores = new Map<string, FakeCache>()
  async open(name: string) {
    if (!this.stores.has(name)) this.stores.set(name, new FakeCache())
    return this.stores.get(name)!
  }
  async keys() {
    return [...this.stores.keys()]
  }
  async delete(name: string) {
    return this.stores.delete(name)
  }
}

const ORIGIN = 'https://lingo.test'

/** A local pack server: serves the Lab pack, and can fail or corrupt one file to simulate a bad connection. */
function server() {
  const files = labFiles()
  const manifest = labManifest(files)
  const requests: string[] = []
  const faults = new Map<string, 'drop' | 'corrupt'>()
  const fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input instanceof Request ? input.url : input))
    requests.push(url.pathname)
    const path = url.pathname
    const fault = faults.get(path)
    if (fault === 'drop') throw new TypeError('Failed to fetch')
    if (path === '/packs/lab/manifest.json') return new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/json' } })
    const file = files.get(path.replace('/packs/lab/1/', ''))
    if (!file) return new Response('missing', { status: 404 })
    const body = fault === 'corrupt' ? Buffer.concat([file, Buffer.from([0])]) : file
    return new Response(new Uint8Array(body), { headers: { 'Content-Type': path.endsWith('.wav') ? 'audio/wav' : 'application/json' } })
  }) as typeof globalThis.fetch
  return { fetch, files, manifest, requests, faults }
}

function setup() {
  const s = server()
  const caches = new FakeCaches()
  const store = memoryStore()
  const seen: InstallState['state'][] = []
  store.subscribe(() => {
    const state = store.get('lab')?.state
    if (state && seen.at(-1) !== state) seen.push(state)
  })
  const deps: InstallDeps = { fetch: s.fetch, caches: caches as unknown as CacheStorage, store, base: `${ORIGIN}/` }
  return { ...s, caches, store, deps, seen }
}

describe('pack download', () => {
  it('reports ready offline only after every file and the content pass their checks', async () => {
    const t = setup()
    const states: InstallState[] = []
    t.store.subscribe(() => states.push(t.store.get('lab')!))
    await installPack(labDescriptor, t.deps)
    expect(t.seen).toEqual(['downloading', 'ready'])
    // Every progress update before the last says downloading, with a growing count.
    const downloading = states.filter((s) => s.state === 'downloading')
    expect(downloading.at(-1)).toMatchObject({ done: t.files.size, total: t.files.size })
    expect(t.store.get('lab')).toEqual({ state: 'ready', version: '1', bytes: [...t.files.values()].reduce((n, b) => n + b.length, 0) })
    // Ready means installed: content and Clips come from the cache, with no network.
    const offline = { ...t.deps, fetch: (() => Promise.reject(new TypeError('offline'))) as typeof fetch }
    const installed = await readInstalledPack('lab', offline)
    expect(installed.content.expressions.find((e) => e.id === 'hello')?.text).toBe('LAB·HELLO')
  })

  it('shows a failure, never ready, when the download is interrupted, and recovers on retry without starting over', async () => {
    const t = setup()
    t.faults.set('/packs/lab/1/audio/male/thank-you.slow.wav', 'drop')
    await installPack(labDescriptor, t.deps)
    expect(t.seen).toEqual(['downloading', 'failed'])
    expect(t.store.get('lab')).toEqual({ state: 'failed', error: expect.stringMatching(/connection/i) })
    await expect(readInstalledPack('lab', t.deps)).rejects.toThrow()

    t.faults.clear()
    const before = t.requests.length
    await installPack(labDescriptor, t.deps)
    expect(t.store.get('lab')?.state).toBe('ready')
    // The retry fetched the manifest and only the files that were still missing.
    const fetched = t.requests.slice(before)
    expect(fetched).toContain('/packs/lab/1/audio/male/thank-you.slow.wav')
    expect(fetched).not.toContain('/packs/lab/1/audio/female/hello.wav')
    expect(fetched.length).toBeLessThan(t.files.size)
  })

  it('fails its check, and keeps no bad file, when a file arrives damaged', async () => {
    const t = setup()
    t.faults.set('/packs/lab/1/audio/female/hello.slow.wav', 'corrupt')
    await installPack(labDescriptor, t.deps)
    expect(t.store.get('lab')).toEqual({ state: 'failed', error: expect.stringMatching(/check/i) })
    const cache = await t.caches.open(cacheName('lab', '1'))
    expect(await cache.match(`${ORIGIN}/packs/lab/1/audio/female/hello.slow.wav`)).toBeUndefined()
    t.faults.clear()
    await installPack(labDescriptor, t.deps)
    expect(t.store.get('lab')?.state).toBe('ready')
  })

  it('treats a download cut off by closing the app as interrupted, with a retry', async () => {
    const t = setup()
    t.store.set('lab', { state: 'downloading', version: '1', done: 3, total: 77 })
    recoverInterrupted(t.store, ['lab'])
    expect(t.store.get('lab')).toEqual({ state: 'failed', error: 'The download was interrupted. Retry to finish it.' })
  })

  it('notices when an installed pack has lost files, so it is never used half-working', async () => {
    const t = setup()
    await installPack(labDescriptor, t.deps)
    const cache = await t.caches.open(cacheName('lab', '1'))
    await cache.delete(`${ORIGIN}/packs/lab/1/audio/male/hello.wav`)
    await expect(readInstalledPack('lab', t.deps)).rejects.toThrow(/missing/i)
  })

  it('fails clearly when there is no connection at all', async () => {
    const t = setup()
    t.faults.set('/packs/lab/manifest.json', 'drop')
    await installPack(labDescriptor, t.deps)
    expect(t.store.get('lab')).toEqual({ state: 'failed', error: expect.stringMatching(/connection/i) })
  })
})
