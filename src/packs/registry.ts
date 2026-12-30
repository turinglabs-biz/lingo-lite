import { stored } from '../preview.ts'
import { KOREAN } from './active.ts'
import { installPack, localStore, readInstalledPack, type InstallDeps, type InstallStore } from './install.ts'
import type { PackDescriptor } from './types.ts'

/**
 * Packs that can be downloaded. Production lists none: Korean is the only pack and is built in, so there is no picker
 * to get through. A private build lists the packs it was built with (vite.config.ts, LINGO_PRIVATE_PACKS).
 */
export const downloadablePacks: PackDescriptor[] = typeof __PRIVATE_PACKS__ === 'undefined' ? [] : __PRIVATE_PACKS__

export const packName = (id: string) => (id === KOREAN ? 'Korean' : (downloadablePacks.find((p) => p.id === id)?.name ?? id))

let store: InstallStore | undefined
/** Install states on this device. */
export const installStore = () => (store ??= localStore())

export const browserDeps = (): InstallDeps => ({
  fetch: (input, init) => fetch(input, init),
  caches,
  store: installStore(),
  base: new URL(import.meta.env.BASE_URL, location.href).href,
})

export const download = (pack: PackDescriptor) => installPack(pack, browserDeps())

export const readInstalled = (id: string) => readInstalledPack(id, browserDeps())

const SELECTED = stored('lingo-lite.pack')

/** The language chosen on this device: Korean unless an installed pack was picked. */
export function selectedPackId(): string {
  try {
    return localStorage.getItem(SELECTED) ?? KOREAN
  } catch {
    return KOREAN
  }
}

/** Remembers the choice, and says whether it could. The app then restarts in that pack (the reload works offline). */
export function selectPack(id: string, reload = true): boolean {
  try {
    if (id === KOREAN) localStorage.removeItem(SELECTED)
    else localStorage.setItem(SELECTED, id)
  } catch {
    return false
  }
  if (reload) location.reload()
  return true
}
