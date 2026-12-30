import { checkPath } from '../path/check.ts'
import { PREVIEW, stored } from '../preview.ts'
import type { InstallState, PackContent, PackDescriptor, PackManifest } from './types.ts'
import { validatePack } from './validate.ts'

const fixture = typeof __R12_ENABLED__ !== 'undefined' && __R12_ENABLED__

// Per-pack download and cache boundary (spec: Fresh start, persistence and downloads). Each pack version gets its own
// Cache Storage cache. A pack is reported ready offline only after every file arrived, matched its manifest byte for
// byte and the content passed its checks. Any failure leaves a clear failed state; a retry keeps the files that
// already passed and fetches the rest. Korean is not downloaded here: it is installed with the app, as before.

/** Where install states live. Small and synchronous, so the app can pick its pack before it starts. */
export interface InstallStore {
  get(id: string): InstallState | undefined
  set(id: string, state: InstallState | undefined): void
  subscribe(listener: () => void): () => void
}

export interface InstallDeps {
  fetch: typeof fetch
  caches: CacheStorage
  store: InstallStore
  /** The app's absolute base URL, e.g. https://example.com/ */
  base: string
}

/** The preview's caches keep this prefix, because public/pack-sw.js serves packs by it, but never share a name. */
export const cacheName = (id: string, version: string) => `lingo-lite-pack-${PREVIEW && !fixture ? 'preview.' : ''}${id}-${version}`
export const packFileUrl = (base: string, id: string, version: string, path: string) => new URL(`packs/${id}/${version}/${path}`, base).href

const INSTALLS = stored('lingo-lite.packs')

/** Install states in localStorage, shared by every tab of the app. */
export function localStore(): InstallStore {
  const listeners = new Set<() => void>()
  const read = (): Record<string, InstallState> => {
    try {
      return JSON.parse(localStorage.getItem(INSTALLS) ?? '{}')
    } catch {
      return {}
    }
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', (e) => e.key === INSTALLS && listeners.forEach((l) => l()))
  return {
    get: (id) => read()[id],
    set(id, state) {
      const all = read()
      if (state) all[id] = state
      else delete all[id]
      try {
        localStorage.setItem(INSTALLS, JSON.stringify(all))
      } catch {
        // Storage blocked: the pack can't be remembered as installed, so it is never offered as ready.
      }
      listeners.forEach((l) => l())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export function memoryStore(): InstallStore {
  const states = new Map<string, InstallState>()
  const listeners = new Set<() => void>()
  return {
    get: (id) => states.get(id),
    set(id, state) {
      if (state) states.set(id, state)
      else states.delete(id)
      listeners.forEach((l) => l())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

async function sha256(bytes: ArrayBuffer) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

class PackError extends Error {}

const NO_CONNECTION = 'The download stopped: check your connection and retry.'

async function get(deps: InstallDeps, url: string): Promise<Response> {
  let res: Response
  try {
    res = await deps.fetch(url, { cache: 'no-store' })
  } catch {
    throw new PackError(NO_CONNECTION)
  }
  if (!res.ok) throw new PackError(`The download failed (${res.status}). Retry later.`)
  return res
}

const running = new Set<string>()

/**
 * Downloads a pack, checks it and records it ready. Never throws: the outcome is the pack's install state. A second
 * call while one runs does nothing.
 */
export async function installPack(desc: PackDescriptor, deps: InstallDeps): Promise<void> {
  if (running.has(desc.id)) return
  running.add(desc.id)
  try {
    deps.store.set(desc.id, { state: 'downloading', done: 0, total: 0 })
    const manifest: PackManifest = await (await get(deps, new URL(desc.manifest, deps.base).href)).json()
    if (manifest.id !== desc.id) throw new PackError(`The download is not the ${desc.name}.`)
    const cache = await deps.caches.open(cacheName(desc.id, manifest.version))
    const total = manifest.files.length
    let done = 0
    let bytes = 0
    for (const file of manifest.files) {
      const url = packFileUrl(deps.base, desc.id, manifest.version, file.path)
      const kept = await cache.match(url)
      // A file kept from an earlier try counts only if it still passes its check.
      if (!kept || (await sha256(await kept.arrayBuffer())) !== file.sha256) {
        if (kept) await cache.delete(url)
        const res = await get(deps, url)
        let body: ArrayBuffer
        try {
          body = await res.arrayBuffer()
        } catch {
          throw new PackError(NO_CONNECTION)
        }
        if (body.byteLength !== file.bytes || (await sha256(body)) !== file.sha256) {
          await cache.delete(url)
          throw new PackError(`A file failed its check (${file.path}). Retry the download.`)
        }
        const type = res.headers.get('Content-Type') ?? 'application/octet-stream'
        await cache.put(url, new Response(body, { headers: { 'Content-Type': type, 'Content-Length': String(body.byteLength) } }))
      }
      bytes += file.bytes
      deps.store.set(desc.id, { state: 'downloading', version: manifest.version, done: ++done, total })
    }
    // The pack's own checks, on what is now on the device.
    const content: PackContent = await (await cache.match(packFileUrl(deps.base, desc.id, manifest.version, 'content.json')))!.json()
    const problems = [...validatePack(content, manifest), ...(__LEARNING_LOOP__ ? checkPath(content) : [])]
    if (problems.length) throw new PackError(`The pack failed its check: ${problems[0]}`)
    await cache.put(packFileUrl(deps.base, desc.id, manifest.version, 'manifest.json'), new Response(JSON.stringify(manifest)))
    deps.store.set(desc.id, { state: 'ready', version: manifest.version, bytes })
    // Only now is an older version of this pack let go.
    for (const name of await deps.caches.keys()) {
      if (name.startsWith(cacheName(desc.id, '')) && name !== cacheName(desc.id, manifest.version)) await deps.caches.delete(name)
    }
  } catch (err) {
    console.warn(`Pack ${desc.id}: download failed`, err)
    deps.store.set(desc.id, { state: 'failed', error: err instanceof PackError ? err.message : 'The download failed. Retry it.' })
  } finally {
    running.delete(desc.id)
  }
}

/** A download that was still running when the app closed can't resume by itself: it is shown as failed, with a retry. */
export function recoverInterrupted(store: InstallStore, ids: string[]) {
  for (const id of ids) {
    if (store.get(id)?.state === 'downloading' && !running.has(id)) {
      store.set(id, { state: 'failed', error: 'The download was interrupted. Retry to finish it.' })
    }
  }
}

export interface InstalledPack {
  content: PackContent
  manifest: PackManifest
}

/** An installed pack, read from its cache with no network. Throws if it isn't ready or any file has gone. */
export async function readInstalledPack(id: string, deps: Pick<InstallDeps, 'caches' | 'store' | 'base'>): Promise<InstalledPack> {
  const state = deps.store.get(id)
  if (state?.state !== 'ready') throw new Error(`Pack ${id} is not installed`)
  const cache = await deps.caches.open(cacheName(id, state.version))
  const read = async (path: string) => {
    const res = await cache.match(packFileUrl(deps.base, id, state.version, path))
    if (!res) throw new Error(`Pack ${id} is missing ${path}`)
    return res
  }
  const manifest: PackManifest = await (await read('manifest.json')).json()
  const kept = new Set((await cache.keys()).map((r) => r.url))
  const missing = manifest.files.find((f) => !kept.has(packFileUrl(deps.base, id, state.version, f.path)))
  if (missing) throw new Error(`Pack ${id} is missing ${missing.path}`)
  return { content: await (await read('content.json')).json(), manifest }
}
