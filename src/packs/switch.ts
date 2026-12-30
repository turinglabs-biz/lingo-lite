import { KOREAN } from './active.ts'
import { installStore, readInstalled, selectPack } from './registry.ts'

// Changing language in the preview (R06). The choice is saved only once the other pack is known to work and the lesson
// here is safely paused, so nothing half done is left behind on either side.

const loadStore = __LEARNING_LOOP__ ? () => import('../path/store.ts') : null

/** `unavailable`: its files are gone. `unsaved`: the pause or the choice couldn't be saved. `cancelled`: no longer wanted. */
export type SwitchProblem = 'unavailable' | 'unsaved' | 'cancelled'

/** Whether a pack can start now, offline too. One that can't stops being offered as ready. */
export async function packWorks(id: string): Promise<boolean> {
  if (id === KOREAN) return true
  try {
    await readInstalled(id)
    return true
  } catch {
    const store = installStore()
    if (store.get(id)?.state === 'ready') store.set(id, { state: 'failed', error: 'Some of its files are gone from this device. Download it again.' })
    return false
  }
}

/** Waits for every save of the open lesson, and proves its place is on the disk. */
async function holdPlace() {
  if (loadStore) await (await loadStore()).holdPlace()
}

/**
 * Opens another language and restarts the app in it. Returns only when it did not. `wanted` is asked again right before
 * the choice is saved, so a language the learner has since turned away from can't take over.
 */
export async function switchPack(id: string, wanted: () => boolean = () => true, hold: () => Promise<void> = holdPlace): Promise<SwitchProblem | undefined> {
  if (!(await packWorks(id))) return 'unavailable'
  try {
    await hold()
  } catch {
    return 'unsaved'
  }
  if (!wanted()) return 'cancelled'
  if (!selectPack(id, false)) return 'unsaved'
  location.reload()
  return undefined
}
