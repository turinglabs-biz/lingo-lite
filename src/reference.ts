import { useLayoutEffect, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { activePackId, hasPath } from './packs/active.ts'
import { stored } from './preview.ts'

// Help and every other list of phrases, beside a lesson question that waits for its first answer (R05).
// The answer may be seen there, so the question can't count as independent, in whichever tab it waits. Two rules:
//
// 1. Phrases appear only once that is saved in the lesson's database. If it can't be saved, they don't appear.
// 2. While they are on screen this tab says so in localStorage. A lesson reads that in the same transaction that shows
//    or answers a question (src/path/store.ts), so a question that arrives while they are open is covered as well.
//
// localStorage and not Web Locks, because waiting for a lock's answer would end the database transaction. A tab that dies
// can't take its note back, so each note is renewed and soon goes stale.

// Marked pure, so a build without anything that uses it can drop this call, and the name with it.
const NOTE = /* @__PURE__ */ stored('lingo-lite.reference.')
const RENEW_MS = 1000
export const STALE_MS = 3000
const SAVE_WAIT_MS = 3000

const loadStore = __LEARNING_LOOP__ ? () => import('./path/store.ts') : null

let tab = ''
/** Each language has its own notes: phrases of one say nothing about a question in another. */
const ours = () => `${NOTE}${activePackId()}.`
const mine = () => ours() + tab
const holders = new Set<symbol>()
const visible = () => document.visibilityState === 'visible'

function announce(on = holders.size > 0 && visible()) {
  try {
    if (on) localStorage.setItem(mine(), String(Date.now()))
    else localStorage.removeItem(mine())
  } catch {
    // Not announced. renew() still marks each new question directly.
  }
}

/** Whether phrases of this language are on screen now, in this tab or another one. `elsewhere` leaves this tab out. */
export function referenceOpen(elsewhere = false): boolean {
  try {
    return Object.keys(localStorage).some((name) =>
      name.startsWith(ours()) && !(elsewhere && name === mine()) && Math.abs(Date.now() - Number(localStorage.getItem(name))) < STALE_MS)
  } catch {
    return false
  }
}

function dropStaleNotes() {
  try {
    for (const name of Object.keys(localStorage)) {
      if (name.startsWith(NOTE) && Math.abs(Date.now() - Number(localStorage.getItem(name))) >= STALE_MS) localStorage.removeItem(name)
    }
  } catch {
    // They are ignored anyway.
  }
}

/** Saves that phrases are being shown. Fails if that can't be saved, or can't be known, in time. */
async function record() {
  if (!loadStore) return
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Saving took too long')), SAVE_WAIT_MS) })
  try {
    await Promise.race([loadStore().then((s) => s.markReference()), late])
  } finally {
    clearTimeout(timer)
  }
}

// ---------- A tab that comes back with phrases already on screen ----------

// It goes under a cover while it is hidden, and comes out once its use is saved for the question waiting now.
type Cover = 'off' | 'on' | 'failed'
let cover: Cover = 'off'
/** Phrases that couldn't be opened, because the save was refused. */
let refused: (() => void) | null = null
const watchers = new Set<() => void>()
const changed = () => watchers.forEach((w) => w())

function setCover(next: Cover) {
  if (next === cover) return
  cover = next
  // The attribute, not React, so it is there before the tab is painted again.
  document.documentElement.toggleAttribute('data-reference-covered', next !== 'off')
  changed()
}

let views = 0
let checking = -1
async function check() {
  if (checking === views) return
  const view = views
  checking = view
  const saved = await record().then(() => true, () => false)
  if (checking === view) checking = -1
  if (view === views && holders.size) setCover(saved ? 'off' : 'failed')
}

function onVisibility() {
  views++
  setCover('on')
  announce()
  if (visible()) void check()
}
const onLeave = () => announce(false)

/** Repeated while phrases are open. It also marks a question that arrived unnoticed, and lifts a failed cover by itself. */
function renew() {
  announce()
  if (visible()) void check()
}

let timer: ReturnType<typeof setInterval> | undefined

/** Phrases are on screen, or about to be, until the returned function runs. */
export function holdReference() {
  if (!holders.size) {
    tab ||= Math.random().toString(36).slice(2)
    dropStaleNotes()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onLeave)
    timer = setInterval(renew, RENEW_MS)
  }
  const me = Symbol()
  holders.add(me)
  announce()
  return () => {
    holders.delete(me)
    announce()
    if (holders.size) return
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', onLeave)
    setCover('off')
  }
}

/** For every screen that shows phrases outside a lesson. In a language without lessons nothing waits. */
export function useReference(showing: boolean) {
  useLayoutEffect(() => (showing && hasPath() ? holdReference() : undefined), [showing])
}

let opening = false

/** Opens such a screen once its use is saved. If that fails the screen stays closed, and ReferenceNotice offers a retry. */
export function openReference(show: () => void) {
  if (!hasPath()) return show()
  if (opening) return
  opening = true
  refused = null
  changed()
  const release = holdReference()
  void record()
    // Shown at once, so the new screen holds before this lets go.
    .then(() => flushSync(show), () => {
      refused = show
      changed()
    })
    .finally(() => {
      opening = false
      release()
    })
}

export const retryReference = () => (refused ? openReference(refused) : renew())

export function forgetRefused() {
  refused = null
  changed()
}

const problem = () => (refused ? 'refused' : cover === 'failed' ? 'covered' : null)

/** What ReferenceNotice has to say, if anything. */
export const useReferenceProblem = () =>
  useSyncExternalStore((watcher) => {
    watchers.add(watcher)
    return () => void watchers.delete(watcher)
  }, problem, () => null)
