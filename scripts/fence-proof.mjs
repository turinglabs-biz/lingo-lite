// R01A: the candidate old-writer fence, as a proof only. The app does not import this. R12 owns the real cutover, its
// notice and its recovery. scripts/fence-browser.mjs runs it in throwaway browser profiles.
//
// For each legacy Progress database: copy its protected rows to a new-epoch database, then open the legacy name at
// FENCE_VERSION. In that one upgrade transaction the protected rows are read again; if they changed since the copy the
// upgrade is aborted and the copy redone, otherwise every object store is deleted. What stays is an empty database that
// Dexie 4.4.6 reopens without patching (its schema check runs only when there is at least one store).
//
// `installFence` is serialised into the page, so it must not use anything outside itself.
export function installFence() {
  const FENCE_VERSION = 1_000_000
  const EPOCH = 'learning-loop-v1'
  const SHARED = 'lingo-lite-loop'
  const PROTECTED = ['settings', 'focus', 'ignored']
  /** Every database name a shipped or private shell can open (R01A inventory). */
  const KNOWN = ['lingo-lite', 'lingo-lite.pack.lab', 'lingo-lite.pack.fr', 'lingo-lite.pack.fr-test', 'korean-made-easy']
  const isLegacy = (name) => KNOWN.includes(name) || name.startsWith('lingo-lite.pack.')
  const target = (name) =>
    `${SHARED}.${name === 'lingo-lite' ? 'ko' : name === 'korean-made-easy' ? 'pre-rename' : name.slice('lingo-lite.pack.'.length)}`

  const done = (request) =>
    new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  const committed = (tx) =>
    new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error ?? new Error('aborted'))
    })
  const open = (name, version, upgrade) => {
    const request = indexedDB.open(name, version)
    if (upgrade) request.onupgradeneeded = () => upgrade(request.result, request.transaction)
    return done(request)
  }
  const exists = async (name) => (await indexedDB.databases()).some((d) => d.name === name)
  const openShared = () => open(SHARED, 1, (db) => db.createObjectStore('transition', { keyPath: 'epoch' }))
  const openTarget = (name) =>
    open(target(name), 1, (db) => {
      db.createObjectStore('settings', { keyPath: 'id' })
      db.createObjectStore('focus', { keyPath: 'expressionId' })
      db.createObjectStore('ignored', { keyPath: 'expressionId' })
      // Stands in for every new-epoch learning store.
      db.createObjectStore('runs', { keyPath: 'id' })
    })

  /** Tests pause here to kill the browser. `spin` holds an upgrade transaction open; a promise would let it commit. */
  let pauseAt
  const point = (name) => {
    if (pauseAt !== name) return
    console.log(`fence:${name}`)
    return new Promise(() => {})
  }
  const spin = (name) => {
    if (pauseAt !== name) return
    console.log(`fence:${name}`)
    for (;;);
  }

  async function record(change) {
    const db = await openShared()
    const tx = db.transaction('transition', 'readwrite')
    const store = tx.objectStore('transition')
    const row = (await done(store.get(EPOCH))) ?? { epoch: EPOCH, fenced: [], ready: false }
    change?.(row)
    store.put(row)
    await committed(tx)
    db.close()
    return row
  }

  /** The protected rows of an open legacy database, read inside `tx`. */
  const readProtected = async (tx) => {
    const names = PROTECTED.filter((s) => tx.objectStoreNames.contains(s))
    const rows = await Promise.all(names.map((s) => done(tx.objectStore(s).getAll())))
    return Object.fromEntries(PROTECTED.map((s) => [s, names.includes(s) ? rows[names.indexOf(s)] : []]))
  }

  async function verify(name) {
    if (!(await exists(name))) return false
    const db = await open(name)
    const ok = db.version === FENCE_VERSION && db.objectStoreNames.length === 0
    db.close()
    return ok
  }

  async function copyProtected(name) {
    let rows = Object.fromEntries(PROTECTED.map((s) => [s, []]))
    if (await exists(name)) {
      const db = await open(name)
      if (db.objectStoreNames.length) rows = await readProtected(db.transaction([...db.objectStoreNames], 'readonly'))
      db.close()
    }
    const to = await openTarget(name)
    const tx = to.transaction(PROTECTED, 'readwrite')
    for (const s of PROTECTED) {
      tx.objectStore(s).clear()
      for (const row of rows[s]) tx.objectStore(s).put(row)
    }
    await committed(tx)
    const saved = await readProtected(to.transaction(PROTECTED, 'readonly'))
    to.close()
    if (JSON.stringify(saved) !== JSON.stringify(rows)) throw new Error(`${name}: protected copy differs`)
    return JSON.stringify(rows)
  }

  /** 'fenced', 'changed' (protected rows moved on since the copy) or 'blocked'. */
  function deleteAndFence(name, copied, blockedAfterMs) {
    return new Promise((resolve, reject) => {
      let outcome = 'fenced'
      const request = indexedDB.open(name, FENCE_VERSION)
      request.onblocked = () => setTimeout(() => resolve('blocked'), blockedAfterMs)
      request.onupgradeneeded = () => {
        const db = request.result
        const tx = request.transaction
        readProtected(tx).then((now) => {
          if (JSON.stringify(now) !== copied) {
            outcome = 'changed'
            return tx.abort()
          }
          for (const s of [...db.objectStoreNames]) db.deleteObjectStore(s)
          spin(`mid-delete:${name}`)
        })
      }
      request.onsuccess = () => {
        request.result.close()
        resolve(outcome)
      }
      request.onerror = (e) => {
        e.preventDefault()
        if (outcome === 'changed') resolve(outcome)
        else reject(request.error)
      }
    })
  }

  // Not `window.fence`: Chromium has a read-only one of its own.
  window.lingoFence = {
    FENCE_VERSION, KNOWN, target,
    /** Runs or resumes the transition. Never touches a database that is already fenced, nor its new-epoch copy. */
    async run(options = {}) {
      pauseAt = options.pauseAt
      const state = await record()
      if (state.ready) return { ready: true, already: true }
      await point('acknowledged')
      let recopied = 0
      const finished = new Set()
      for (;;) {
        const found = (await indexedDB.databases()).map((d) => d.name).filter(isLegacy)
        const name = [...new Set([...KNOWN, ...found])].find((n) => !finished.has(n))
        if (!name) break
        while (!(await verify(name))) {
          const copied = await copyProtected(name)
          await point(`copied:${name}`)
          await options.afterCopy?.(name)
          const outcome = await deleteAndFence(name, copied, options.blockedAfterMs ?? 1500)
          if (outcome === 'blocked') return { ready: false, blocked: name }
          if (outcome === 'changed') recopied++
        }
        await point(`fenced:${name}`)
        await record((row) => { if (!row.fenced.includes(name)) row.fenced.push(name) })
        finished.add(name)
      }
      await point('before-ready')
      for (const name of finished) if (!(await verify(name))) return { ready: false, unverified: name }
      await record((row) => { row.ready = true })
      return { ready: true, recopied, fenced: [...finished] }
    },
  }
}
