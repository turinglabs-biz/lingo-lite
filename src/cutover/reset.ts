import Dexie from 'dexie'
import { cutoverAllowed } from './fixture.ts'
import { EPOCH, JOURNAL, MANUAL_SCHEMA } from './manifest.ts'

const key = 'manual-reset'
const lock = JOURNAL + ':' + key
const store = 'transition'
const deadline = 3_000
const shared = ['days', 'counted', 'state', 'journal', 'awards']
const path = ['runs', 'responses', 'finishes', 'introductions', 'cards']
const manual = /* @__PURE__ */ Object.keys(MANUAL_SCHEMA).filter((name) => name !== 'settings')
let generation: number | undefined
let channel: BroadcastChannel | undefined

type Reset = { epoch: typeof key; generation: number; pending: boolean }

export function resetTables(name: string): readonly string[] | undefined {
  if (name === 'lingo-lite-loop') return shared
  if (name.startsWith('lingo-lite-loop.')) return path
  if (name === 'lingo-lite-manual' || name === 'lingo-lite-manual-pre-rename' || name.startsWith('lingo-lite-manual.pack.')) return manual
}

function request<T>(operation: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result)
    operation.onerror = () => reject(operation.error)
  })
}

/** Read or clear an existing database. A queued open or transaction must not run after we report a timeout. */
async function existing<T>(
  name: string,
  stores: readonly string[],
  mode: IDBTransactionMode,
  operation: (tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let expired = false
    let tx: IDBTransaction | undefined
    const timer = setTimeout(() => {
      expired = true
      reject(new Error('Close other Lingo Lite tabs, then retry', { cause: name }))
      tx?.abort()
    }, deadline)
    const open = indexedDB.open(name)
    open.onupgradeneeded = () => open.transaction!.abort()
    open.onerror = () => {
      clearTimeout(timer)
      reject(new Error('Couldn’t open your saved progress', { cause: name }))
    }
    open.onsuccess = () => {
      const db = open.result
      try {
        if (expired) return
        tx = db.transaction(stores, mode, { durability: 'strict' })
        let value: T
        tx.oncomplete = () => {
          clearTimeout(timer)
          resolve(value)
        }
        tx.onabort = () => {
          clearTimeout(timer)
          reject(tx?.error ?? new Error('Couldn’t save your progress', { cause: name }))
        }
        const running = tx
        void Promise.resolve(operation(running)).then((result) => {
          value = result
        }, (error) => {
          reject(error)
          running.abort()
        })
      } catch (error) {
        clearTimeout(timer)
        tx?.abort()
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

async function resetRecord(change?: (before: Reset) => Reset): Promise<Reset> {
  return existing(JOURNAL, [store], change ? 'readwrite' : 'readonly', async (tx) => {
    const table = tx.objectStore(store)
    const [launch, saved] = await Promise.all([request(table.get(EPOCH)), request(table.get(key))])
    if (launch?.ready !== true) throw new Error('The saved learning-path transition is unavailable')
    if (saved && (!Number.isSafeInteger(saved.generation) || saved.generation < 1 || typeof saved.pending !== 'boolean')) {
      throw new Error('The saved reset could not be verified')
    }
    const before: Reset = saved ?? { epoch: key, generation: 0, pending: false }
    if (!change) return before
    const next = change(before)
    await request(table.put(next))
    return next
  })
}

export const resetPending = async () => (await resetRecord()).pending

function coordinated<T>(job: () => Promise<T>) {
  if (!cutoverAllowed()) throw new Error('Reset Progress may not run at this address')
  return navigator.locks.request(lock, { ifAvailable: true }, (held) => {
    if (!held) throw new Error('Another Lingo Lite tab is finishing Reset Progress. Retry here when it finishes')
    return job()
  })
}

export async function beginReset() {
  await coordinated(() => resetRecord((before) => {
    // A confirmation queued by a stale tab must never reset a newer study session.
    if (before.pending || before.generation !== generation) throw new Error('Progress changed in another tab. Reopen Lingo Lite before resetting')
    return { epoch: key, generation: before.generation + 1, pending: true }
  }))
  channel?.postMessage('reset')
  location.reload()
}

export async function resumeReset() {
  const current = await resetRecord()
  if (!current.pending) return current.generation
  return coordinated(async () => {
    const saved = await resetRecord()
    if (!saved.pending) return saved.generation
    // Clear shared rewards first. The durable pending generation already rejects old writes across every database.
    // Retry can repeat committed clears because no mounted study session may write under the pending generation.
    const names = (await indexedDB.databases()).flatMap(({ name }) => name && resetTables(name) ? [name] : []).sort()
    for (const name of names) {
      await existing(name, resetTables(name)!, 'readwrite', (tx) => {
        for (const name of tx.objectStoreNames) tx.objectStore(name).clear()
      })
    }
    await resetRecord(() => ({ ...saved, pending: false }))
    return saved.generation
  })
}

export const studyGeneration = () => generation

function assertStudy(saved: Reset) {
  if (saved.pending || saved.generation !== generation) throw new Error('Progress was reset. Reopen Lingo Lite to continue')
}

export function assertCurrentStudy() {
  return Dexie.waitFor(Dexie.ignoreTransaction(resetRecord), deadline + 500).then(assertStudy)
}

export function watchReset(opened: number) {
  generation = opened
  const verify = async () => {
    try {
      const saved = await resetRecord()
      if (!saved.pending && saved.generation === opened) return
    } catch {
      // The gate can show the storage error and offer retry/reference.
    }
    location.reload()
  }
  channel = new BroadcastChannel(lock)
  channel.onmessage = () => void verify()
  window.addEventListener('focus', () => void verify())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void verify()
  })
  // Close the window between reading the generation and subscribing to the notice.
  void verify()
}

/** Covers implicit and nested Dexie writes, including sessions, Focus and cross-pack finish reconciliation. */
export function guardProgressWrites(db: Dexie) {
  const checked = new WeakMap<object, Promise<Reset>>()
  db.use({
    stack: 'dbcore',
    name: 'fixture-reset',
    create: (core) => ({
      ...core,
      table(name) {
        const table = core.table(name)
        if (name === 'settings') return table
        return {
          ...table,
          mutate(change) {
            let check = checked.get(change.trans)
            if (!check) {
              // Keep this native transaction alive while reading the journal. If the check precedes reset intent,
              // this transaction is already ordered before the overlapping clear in this same database.
              check = Dexie.waitFor(Dexie.ignoreTransaction(resetRecord), deadline + 500)
              checked.set(change.trans, check)
            }
            return check.then((saved) => {
              assertStudy(saved)
              return table.mutate(change)
            })
          },
        }
      },
    }),
  })
  return db
}
