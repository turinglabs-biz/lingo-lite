import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// How a tab says that Help or other phrases are on its screen. The saves behind it are in scripts/loop-browser.mjs.

/** Like the real one: its names are its own enumerable keys. */
const storage = (): Record<string, string> =>
  Object.create({
    getItem(this: Record<string, string>, k: string) { return Object.hasOwn(this, k) ? this[k] : null },
    setItem(this: Record<string, string>, k: string, v: string) { this[k] = v },
    removeItem(this: Record<string, string>, k: string) { delete this[k] },
  })

let saved: Record<string, string>
let page: EventTarget & { visibilityState: string }

beforeEach(() => {
  vi.useFakeTimers()
  vi.resetModules()
  saved = storage()
  page = Object.assign(new EventTarget(), { visibilityState: 'visible', documentElement: { toggleAttribute() {} } })
  vi.stubGlobal('localStorage', saved)
  vi.stubGlobal('document', page)
  vi.stubGlobal('window', new EventTarget())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const show = (visibilityState: string) => {
  page.visibilityState = visibilityState
  page.dispatchEvent(new Event('visibilitychange'))
}

it('counts phrases as open only while they are on the screen', async () => {
  const { holdReference, referenceOpen, STALE_MS } = await import('./reference.ts')
  expect(referenceOpen()).toBe(false)
  const closePhrasebook = holdReference()
  expect(referenceOpen()).toBe(true)
  expect(referenceOpen(true), 'this tab is not another one').toBe(false)
  vi.advanceTimersByTime(STALE_MS * 3)
  expect(referenceOpen(), 'renewed while it stays open').toBe(true)

  show('hidden')
  expect(referenceOpen()).toBe(false)
  vi.advanceTimersByTime(STALE_MS)
  expect(referenceOpen(), 'a hidden tab does not renew it').toBe(false)
  show('visible')
  expect(referenceOpen()).toBe(true)

  const closeHelp = holdReference()
  closePhrasebook()
  expect(referenceOpen(), 'Help is still open').toBe(true)
  closeHelp()
  expect(Object.keys(saved)).toEqual([])
})

it('sees another tab, until that tab is gone', async () => {
  const { holdReference, referenceOpen, STALE_MS } = await import('./reference.ts')
  saved['lingo-lite.reference.lab.other'] = String(Date.now())
  expect(referenceOpen(), 'another language’s phrases say nothing about this one').toBe(false)
  saved['lingo-lite.reference.ko.other'] = String(Date.now())
  expect([referenceOpen(), referenceOpen(true)]).toEqual([true, true])
  vi.advanceTimersByTime(STALE_MS)
  expect(referenceOpen(), 'a tab that died can’t cost anything for long').toBe(false)
  holdReference()()
  expect(Object.keys(saved), 'its note is cleared').toEqual([])
})
