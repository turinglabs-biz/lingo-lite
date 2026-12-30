import { registerSW } from 'virtual:pwa-register'

let kept = false

/** Saves the app for offline use, once per page. Not for someone who is only looking at the landing page. */
export function keepOffline() {
  if (kept) return
  kept = true
  registerSW({ immediate: true })
}
