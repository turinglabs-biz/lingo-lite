export const base = '/train-preview/'

// A successful registration can still be followed by a failed precache.
export async function savePreview(): Promise<boolean> {
  try {
    const registration = await navigator.serviceWorker.register(base + 'sw.js', { scope: base })
    const worker = registration.installing ?? registration.active
    if (!worker) return false
    if (worker.state === 'activated') return true
    return new Promise((resolve) => {
      const check = () => {
        if (worker.state === 'activated' || worker.state === 'redundant') {
          worker.removeEventListener('statechange', check)
          resolve(worker.state === 'activated')
        }
      }
      worker.addEventListener('statechange', check)
      check()
    })
  } catch {
    return false
  }
}
