import { cutoverAllowed } from './fixture.ts'
import { EPOCH, FENCE_VERSION, isLegacy, JOURNAL, KNOWN_LEGACY, LEGACY_STORES, PROTECTED, protectedDestination } from './manifest.ts'
import { openManual } from './manual.ts'

type Rows = Record<(typeof PROTECTED)[number], Record<string, unknown>[]>
type Group = { name: string; stores: string[]; copy?: Rows; fenced?: boolean }
type Transition = { epoch: typeof EPOCH; acknowledged: boolean; ready: boolean; groups: Group[] }

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function committed(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error('Storage transaction aborted'))
  })
}

async function journal() {
  const request = indexedDB.open(JOURNAL, 1)
  request.onupgradeneeded = () => request.result.createObjectStore('transition', { keyPath: 'epoch' })
  return result(request)
}

async function readState(): Promise<Transition | undefined> {
  const db = await journal()
  try {
    return await result(db.transaction('transition').objectStore('transition').get(EPOCH))
  } finally {
    db.close()
  }
}

async function save(state: Transition) {
  const db = await journal()
  try {
    const tx = db.transaction('transition', 'readwrite', { durability: 'strict' })
    const done = committed(tx)
    tx.objectStore('transition').put(state)
    await done
  } finally {
    db.close()
  }
}

const list = () => indexedDB.databases()
const storeNames = (db: IDBDatabase) => [...db.objectStoreNames].sort()
const empty = (): Rows => ({ settings: [], focus: [] })

// Verified protected schemas contain flat records of scalar values. Fail closed if that contract changes.
function checkRows(rows: Rows) {
  for (const table of PROTECTED) {
    for (const row of rows[table]) {
      if (!row || Object.getPrototypeOf(row) !== Object.prototype ||
        Object.values(row).some((value) => value !== null && !['string', 'number', 'boolean', 'undefined'].includes(typeof value))) {
        throw new Error(`The ${table} format is unsupported`)
      }
    }
  }
  return rows
}

function sameRows(a: Rows, b: Rows) {
  return PROTECTED.every((table) => a[table].length === b[table].length && a[table].every((row, index) => {
    const other = b[table][index]
    const keys = Object.keys(row)
    return keys.length === Object.keys(other).length &&
      keys.every((key) => Object.hasOwn(other, key) && Object.is(row[key], other[key]))
  }))
}

async function readProtected(tx: IDBTransaction): Promise<Rows> {
  const read = (table: typeof PROTECTED[number]) =>
    tx.objectStoreNames.contains(table) ? result(tx.objectStore(table).getAll()) : []
  const [settings, focus] = await Promise.all([read('settings'), read('focus')])
  return checkRows({ settings, focus })
}

function assertKnown(stores: string[], name: string) {
  const unknown = stores.find((store) => !LEGACY_STORES.has(store))
  if (unknown) throw new Error(`Unrecognized storage in ${name} (${unknown})`)
}

async function inspect(name: string) {
  if (!(await list()).some((info) => info.name === name)) return { stores: [], copy: empty(), fenced: false, exists: false }
  const request = indexedDB.open(name)
  // Enumeration can race with removal. Never create an unfenced database while inspecting.
  request.onupgradeneeded = () => request.transaction!.abort()
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    let expired = false
    // A previous tab's abandoned upgrade can still be queued ahead of this read in the browser.
    const timer = setTimeout(() => {
      expired = true
      reject(new Error('Close older Lingo Lite tabs, then retry', { cause: name }))
    }, 3_000)
    request.onerror = () => {
      clearTimeout(timer)
      reject(request.error)
    }
    request.onsuccess = () => {
      clearTimeout(timer)
      if (expired) request.result.close()
      else resolve(request.result)
    }
  })
  try {
    const stores = storeNames(db)
    if (db.version >= FENCE_VERSION && (db.version !== FENCE_VERSION || stores.length)) {
      throw new Error(`Unexpected fence in ${name}`)
    }
    assertKnown(stores, name)
    const copy = stores.length ? await readProtected(db.transaction(stores)) : empty()
    return { stores, copy, fenced: db.version === FENCE_VERSION, exists: true }
  } finally {
    db.close()
  }
}

async function destination(name: string, rows: Rows, write: boolean) {
  const target = protectedDestination(name)
  if (!write && !(await list()).some((info) => info.name === target)) throw new Error(`Missing protected copy for ${name}`)
  const db = openManual(target)
  try {
    const tables = PROTECTED.map((name) => db.table(name))
    if (write) await db.transaction('rw', tables, async () => {
      for (const table of PROTECTED) {
        await db.table(table).clear()
        await db.table(table).bulkPut(rows[table])
      }
    })
    const [settings, focus] = await db.transaction('r', tables, () => Promise.all(tables.map((table) => table.toArray())))
    if (!sameRows(checkRows({ settings, focus }), rows)) throw new Error(`Protected copy differs for ${name}`)
  } finally {
    db.close()
  }
}

function fence(group: Group): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(group.name, FENCE_VERSION)
    let blocked = false
    let changed = false
    let problem: unknown
    request.onblocked = () => {
      blocked = true
      reject(new Error('Close older Lingo Lite tabs, then retry', { cause: group.name }))
    }
    request.onupgradeneeded = () => {
      const db = request.result
      const tx = request.transaction!
      // The open request can outlive a reported blocker. It must not delete after releasing the transition lock.
      if (blocked) {
        tx.abort()
        return
      }
      const stores = storeNames(db)
      readProtected(tx).then((rows) => {
        assertKnown(stores, group.name)
        changed = stores.join(',') !== group.stores.join(',') || !sameRows(rows, group.copy!)
        if (changed) tx.abort()
        else for (const name of stores) db.deleteObjectStore(name)
      }).catch((error: unknown) => {
        problem = error
        tx.abort()
      })
    }
    request.onerror = () => {
      if (changed) resolve(false)
      else reject(problem ?? request.error)
    }
    request.onsuccess = () => {
      request.result.close()
      resolve(true)
    }
  })
}

async function inventory() {
  const found = (await list()).flatMap(({ name }) => name && isLegacy(name) ? [name] : [])
  return [...new Set([...KNOWN_LEGACY, ...found])]
}

async function verifyFences(groups: Group[]) {
  for (const group of groups) {
    if (!group.fenced || !(await inspect(group.name)).fenced) throw new Error(`Fence could not be verified for ${group.name}`)
  }
}

async function verifyDestinations(groups: Group[], ready: boolean) {
  const existing = new Set((await list()).map(({ name }) => name))
  for (const group of groups) {
    if (!existing.has(protectedDestination(group.name))) throw new Error(`Missing protected copy for ${group.name}`)
    if (!ready) {
      if (!group.copy) throw new Error(`Missing protected checkpoint for ${group.name}`)
      await destination(group.name, group.copy, false)
    }
  }
}

/** Whether someone accepted the notice here, so there was an earlier app on this device. */
export const wasAcknowledged = async () => !!(await readState())?.acknowledged

/** Only the cutover's own entry invokes this. No transition work can overlap another candidate tab. */
export async function transition(acknowledge = false): Promise<'notice' | 'ready'> {
  if (!cutoverAllowed()) throw new Error('The relaunch may not run at this address')
  if (!navigator.locks || !indexedDB.databases) throw new Error('Storage inventory or tab coordination is unavailable')
  return navigator.locks.request(JOURNAL, async () => {
    let state = await readState()
    let names = await inventory()
    if (state?.ready) {
      const complete = new Set(state.groups.map((group) => group.name))
      if (names.some((name) => !complete.has(name))) {
        throw new Error('Storage from an older Lingo Lite appeared after the update')
      }
      await verifyFences(state.groups)
      await verifyDestinations(state.groups, true)
      return 'ready'
    }

    // Record the manifest and acknowledgement before the first destructive step. An unowned fence needs recovery.
    if (!state) {
      const existing = await list()
      if (existing.some(({ name }) => name && /^(lingo-lite-manual(?:[.-]|$)|lingo-lite-loop(?:\.|$))/.test(name))) {
        throw new Error('Missing transition record for existing learning-path storage')
      }
      const groups: Group[] = []
      let legacyExists = false
      for (const name of names) {
        const source = await inspect(name)
        if (source.fenced) throw new Error(`Missing transition checkpoint for ${name}`)
        legacyExists ||= source.exists
        groups.push({ name, stores: source.stores })
      }
      if (legacyExists && !acknowledge) return 'notice'
      state = { epoch: EPOCH, acknowledged: acknowledge, ready: false, groups }
      await save(state)
    } else if (acknowledge && !state.acknowledged) {
      state.acknowledged = true
      await save(state)
    }

    for (;;) {
      const added: Group[] = []
      for (const name of names) {
        if (!state.groups.some((group) => group.name === name)) added.push({ name, stores: (await inspect(name)).stores })
      }
      if (added.length) {
        state.groups.push(...added)
        await save(state)
      }
      for (const group of state.groups) {
        if (group.fenced) continue
        for (let attempt = 0; ; attempt++) {
          const source = await inspect(group.name)
          if (source.fenced) {
            if (!group.copy) throw new Error(`Missing protected checkpoint for ${group.name}`)
            await destination(group.name, group.copy, false)
            break
          }
          if (!state.acknowledged && source.exists) return 'notice'
          if (attempt === 3) throw new Error('Close older Lingo Lite tabs, then retry', { cause: group.name })
          await destination(group.name, source.copy, true)
          group.copy = source.copy
          group.stores = source.stores
          await save(state)
          if (await fence(group)) continue // Verify the empty fence and protected copy before checkpointing.
        }
        group.fenced = true
        await save(state)
      }
      await verifyFences(state.groups)
      names = await inventory()
      if (names.every((name) => state.groups.some((group) => group.name === name))) break
    }
    // No protected snapshots are needed after Ready. New-epoch writes must never be compared or copied again.
    await verifyDestinations(state.groups, false)
    for (const group of state.groups) delete group.copy
    state.ready = true
    await save(state)
    return 'ready'
  })
}
