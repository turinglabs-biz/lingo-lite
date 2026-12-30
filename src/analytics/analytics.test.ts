import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi, type Mock } from 'vitest'

// The client's half. What nginx makes of it, and the real app, are in scripts/analytics-browser.mjs.

type AnyFetch = (...args: any[]) => any
const day = (n: number) => new Date(2027, 0, 1 + n, 12)
let saved: Map<string, string>
let fetched: Mock<AnyFetch>
let tell: (e: { key: string | null }) => void
const sent = () => fetched.mock.calls.map(([url]) => String(url).replace('/analytics/', ''))
/** The module as a new page load gets it. */
const load = () => {
  vi.resetModules()
  return import('./analytics.ts')
}

beforeEach(() => {
  saved = new Map()
  fetched = vi.fn<AnyFetch>(async () => ({ ok: true, status: 200 }))
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
    removeItem: (k: string) => void saved.delete(k),
  })
  vi.stubGlobal('window', { addEventListener: (_: string, l: typeof tell) => { tell = l } })
  vi.stubGlobal('fetch', fetched)
})
afterEach(() => vi.unstubAllGlobals())

it('lists exactly the events nginx passes on', async () => {
  const { EVENTS } = await load()
  const conf = readFileSync('nginx.conf', 'utf8')
  const listed = [...conf.matchAll(/^\s+\/analytics\/(\S+)\s+'/gm)].map((m) => m[1])
  expect(listed.sort()).toEqual([...EVENTS].sort())
  expect(EVENTS).toHaveLength(16)
})

it('sends nothing until it is turned on', async () => {
  const a = await load()
  a.practiceStarted('lesson')
  await a.practiceFinished('lesson')
  a.reportProblem('save_failed')
  expect(a.isSharing()).toBe(false)
  expect(fetched).not.toHaveBeenCalled()
  expect(saved.size).toBe(0)
})

it('sends only a fixed address, with no body, cookies or referrer', async () => {
  const a = await load()
  expect(a.startSharing(day(0))).toBe(true)
  a.practiceStarted('review')
  a.practiceStarted('hello' as never)
  expect(sent()).toEqual(['sharing_enabled', 'practice_started/review'])
  for (const [, init] of fetched.mock.calls) {
    expect(init).toMatchObject({ method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer' })
    expect(init).not.toHaveProperty('body')
    expect(init).not.toHaveProperty('headers')
  }
})

it('sends each return once, counted in days from turning it on', async () => {
  const a = await load()
  a.startSharing(day(0))
  fetched.mockClear()
  for (const n of [0, 0, 1, 6, 7, 29, 30, 400, -1]) await a.practiceFinished('lesson', day(n))
  expect(sent().map((e) => e.split('/')[2])).toEqual(['same_day', 'none', 'days_1_6', 'none', 'days_7_29', 'none', 'days_30_plus', 'none', 'none'])
})

it('keeps a return for the next finish when it did not arrive, and queues nothing', async () => {
  const a = await load()
  a.startSharing(day(0))
  fetched.mockClear()
  fetched.mockRejectedValueOnce(new TypeError('offline'))
  await a.practiceFinished('lesson', day(1))
  expect(fetched).toHaveBeenCalledTimes(1)
  await a.practiceFinished('lesson', day(2))
  expect(sent()).toEqual(['practice_finished/lesson/days_1_6', 'practice_finished/lesson/days_1_6'])
})

it('stops at once when turned off, and a late answer does not turn it on again', async () => {
  const a = await load()
  a.startSharing(day(0))
  let answer!: (r: unknown) => void
  fetched.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve }))
  const late = a.practiceFinished('lesson', day(0))
  const { signal } = fetched.mock.calls.at(-1)![1]
  a.stopSharing()
  expect(signal.aborted).toBe(true)
  answer({ ok: true })
  await late
  a.practiceStarted('lesson')
  expect(fetched).toHaveBeenCalledTimes(2)
  expect(saved.size).toBe(0)
  expect(a.isSharing()).toBe(false)
})

it('follows another tab that turned it off', async () => {
  const a = await load()
  a.startSharing(day(0))
  fetched.mockImplementationOnce(() => new Promise(() => {}))
  a.practiceStarted('lesson')
  const { signal } = fetched.mock.calls.at(-1)![1]
  saved.clear()
  // Even before the browser says so, nothing new is sent.
  a.practiceStarted('lesson')
  expect(fetched).toHaveBeenCalledTimes(2)
  tell({ key: a.KEY })
  expect(signal.aborted).toBe(true)
})

it('stays off when the choice cannot be saved, removed or understood', async () => {
  const a = await load()
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() { throw new Error('full') }, removeItem() {} })
  expect(a.startSharing()).toBe(false)

  const held = JSON.stringify({ version: a.CONSENT_VERSION, since: 1, sent: [] })
  vi.stubGlobal('localStorage', { getItem: () => held, setItem() {}, removeItem() { throw new Error('blocked') } })
  a.stopSharing()
  expect(a.isSharing()).toBe(false)

  for (const bad of ['{', '1', 'null', JSON.stringify({ version: 0, since: 1, sent: [] }), JSON.stringify({ version: 1 })]) {
    vi.stubGlobal('localStorage', { getItem: () => bad })
    expect((await load()).isSharing(), bad).toBe(false)
  }
  expect(fetched).not.toHaveBeenCalled()
})

it('reports a problem once for each page load', async () => {
  const a = await load()
  a.startSharing(day(0))
  fetched.mockClear()
  for (const code of ['save_failed', 'save_failed', 'audio_failed'] as const) a.reportProblem(code)
  expect(sent()).toEqual(['app_problem/save_failed', 'app_problem/audio_failed'])
})

it('is offered only when the server says it can pass events on', async () => {
  const { sharingAvailable } = await load()
  vi.stubGlobal('navigator', { onLine: true })
  for (const [status, yes] of [[204, true], [200, false], [404, false]] as const) {
    fetched.mockResolvedValueOnce({ ok: true, status })
    expect(await sharingAvailable()).toBe(yes)
  }
  fetched.mockRejectedValueOnce(new TypeError('offline'))
  expect(await sharingAvailable()).toBe(false)
})
