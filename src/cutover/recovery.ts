import { EPOCH, FENCE_VERSION, isLegacy, JOURNAL } from './manifest.ts'
import { resetPending } from './reset.ts'

/** Recovery may run against a partial transition or evicted storage. Never create or upgrade a database here. */
export async function recoveryStatus() {
  const databases = await indexedDB.databases()
  const hasFence = databases.some(({ name, version }) => name && isLegacy(name) && version === FENCE_VERSION)
  if (!databases.some(({ name }) => name === JOURNAL)) {
    return hasFence
      ? 'A legacy storage fence remains, but the transition record is missing.'
      : 'No saved transition record is available.'
  }
  const saved = await new Promise<{ ready?: boolean; acknowledged?: boolean } | undefined>((resolve, reject) => {
    const request = indexedDB.open(JOURNAL)
    request.onupgradeneeded = () => request.transaction!.abort()
    request.onblocked = () => reject(new Error('Transition record is blocked'))
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      try {
        const row = db.transaction('transition').objectStore('transition').get(EPOCH)
        row.onsuccess = () => resolve(row.result)
        row.onerror = () => reject(row.error)
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
  if (saved?.ready === true) return await resetPending()
    ? 'Reset Progress was interrupted. Open a compatible learning-path build to finish the reset.'
    : 'The saved record says the transition finished.'
  if (hasFence) return 'A legacy storage fence remains. There is no saved Ready marker.'
  if (saved?.acknowledged === true) return 'The transition was acknowledged. There is no saved Ready marker.'
  return 'No saved acknowledgement is available.'
}
