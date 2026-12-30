import { cutoverAllowed } from './cutover/fixture.ts'
import { bootPack } from './packs/boot.ts'
import { isPrivateHost, PREVIEW } from './preview.ts'
import './styles.css'

if (__R12_ENABLED__) {
  // The release starts at any address. Only the test fixture checks first (src/cutover/fixture.ts), before anything is
  // stored or a service worker is registered.
  if (!__R12_FIXTURE__ || cutoverAllowed()) void import('./cutover/entry.tsx')
  else document.getElementById('root')!.textContent = 'This R12 build requires an isolated disposable browser session.'
} else if (PREVIEW && !isPrivateHost(location.hostname)) {
  // Before anything is stored or a service worker is registered (src/preview.ts).
  document.getElementById('root')!.textContent = 'This private preview only runs on a private address.'
} else {
  // The language pack is picked before any module that reads the Catalog loads (src/packs/active.ts), so the rest of the
  // app is imported only once it is in place. Korean, the default, needs no pack files.
  bootPack().then((ready) => (__LEARNING_LOOP__ && !ready ? import('./packs/recovery.tsx') : import('./start.tsx')))
}
