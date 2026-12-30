import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App.tsx'
import { keepOffline } from './cutover/worker.ts'
import { db } from './db.ts'
import { EchoProvider } from './echo/EchoProvider.tsx'
import { activePack } from './packs/active.ts'
import { stored } from './preview.ts'
import { FocusProvider } from './progress/focus.tsx'

const STARTED = stored('lingo-lite.started')

/**
 * Someone new to this phone sees the landing page first. The installed app, anyone who pressed "Start learning"
 * (which opens /?start), anyone using a downloaded pack and anyone with Progress go straight in.
 */
async function showLandingPage(): Promise<boolean> {
  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  if (installed || activePack()) return false
  const starting = new URLSearchParams(location.search).has('start')
  try {
    if (starting) {
      localStorage.setItem(STARTED, '1')
      history.replaceState(null, '', location.pathname)
    }
    if (localStorage.getItem(STARTED)) return false
  } catch {
    // Storage blocked: fall back to the Progress check.
  }
  return !starting && (await db.introductions.count()) === 0
}

showLandingPage().then((landing) => {
  if (landing) return location.replace(`${import.meta.env.BASE_URL}welcome/`)
  if (__R12_ENABLED__) keepOffline()
  else registerSW({ immediate: true })
  // Ask the browser not to evict Progress under storage pressure (installed PWAs are usually granted this).
  navigator.storage?.persist?.()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <FocusProvider>
        <EchoProvider>
          <App />
        </EchoProvider>
      </FocusProvider>
    </StrictMode>,
  )
})
