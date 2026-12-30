import { activatePack, KOREAN } from './active.ts'
import { recoverInterrupted } from './install.ts'
import { downloadablePacks, installStore, readInstalled, selectedPackId, selectPack } from './registry.ts'

/**
 * Runs before the app's modules load: picks the pack the app starts in. Korean needs nothing, so a Korean user (and
 * every new visitor) touches no pack cache. A downloaded pack starts only from its installed, checked files, offline
 * too; if any are gone the app falls back to Korean and offers the download again. The preview changes nothing then: it
 * returns false, and src/packs/recovery.tsx takes over under that pack's name.
 */
export async function bootPack(referenceOnly = false): Promise<boolean> {
  const store = installStore()
  if (!referenceOnly) recoverInterrupted(store, downloadablePacks.map((p) => p.id))
  const id = selectedPackId()
  if (id === KOREAN) return true
  try {
    if (!downloadablePacks.some((p) => p.id === id)) throw new Error(`Pack ${id} is not offered`)
    activatePack((await readInstalled(id)).content)
  } catch (err) {
    if (__LEARNING_LOOP__) return false
    console.warn('Pack: falling back to Korean', err)
    selectPack(KOREAN, false)
    if (store.get(id)?.state === 'ready') store.set(id, { state: 'failed', error: 'Some of its files are gone from this device. Download it again.' })
  }
  return true
}
