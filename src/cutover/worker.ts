import { registerSW } from 'virtual:pwa-register'

let kept = false

/** Saves the app for offline use, once per page. Not for someone who is only looking at the landing page. */
export function keepOffline() {
  if (kept) return
  kept = true
  registerSW({ immediate: true, onNeedReload: () => void reloadIfUpdated() })
}

/**
 * A new worker took over, and the library takes that for an update. On a first install it may not be one: a page opened
 * while the worker was still installing can register after being claimed and before the worker is activated. That page
 * already runs this build, and a reload would only close the open lesson.
 *
 * The page now comes from the new worker. It names its entry script by a hash that covers all of the app's code, so the
 * same name means the same build. Anything else, or no answer, reloads.
 */
async function reloadIfUpdated() {
  try {
    const running = document.querySelector('script[type="module"][src]')?.getAttribute('src')
    const page = await fetch(import.meta.env.BASE_URL, { signal: AbortSignal.timeout(5000) })
    if (running && page.ok && (await page.text()).includes(`"${running}"`)) return
  } catch {
    // Unknown, so treat it as an update.
  }
  location.reload()
}
