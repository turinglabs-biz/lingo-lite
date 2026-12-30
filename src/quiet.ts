import { useSyncExternalStore } from 'react'
import { hasSound } from './packs/active.ts'
import { PREVIEW, stored } from './preview.ts'

// Quiet (R05): one setting for the whole app and every language. While it is on nothing makes a sound by itself; Play
// and Slow still do. It is in localStorage because each language has its own settings database, and because it must be
// known before the first Clip could play.
const KEY = stored('lingo-lite.quiet')
const listeners = new Set<() => void>()

function read(): boolean {
  if (!PREVIEW) return false
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

let quiet = read()

function change(on: boolean) {
  if (on === quiet) return
  quiet = on
  listeners.forEach((l) => l())
}

// Another tab changed it.
if (PREVIEW && typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) change(read())
  })
}

/** Whether everything must work without sound: Quiet is on, or this language has no recordings. */
export const isQuiet = () => quiet || !hasSound()

export function setQuiet(on: boolean) {
  if (!PREVIEW) return
  try {
    localStorage.setItem(KEY, on ? '1' : '0')
  } catch {
    // Storage blocked: it still holds until the app closes.
  }
  change(on)
}

/** Runs when Quiet is turned on or off. */
export function onQuietChange(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useQuiet = () => useSyncExternalStore(onQuietChange, isQuiet, isQuiet)

const setting = () => quiet
/** The learner's own choice, for the controls that change it. */
export const useQuietSetting = () => useSyncExternalStore(onQuietChange, setting, setting)
