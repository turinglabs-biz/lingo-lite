import { useSyncExternalStore } from 'react'
import { stored } from '../preview.ts'

// Voluntary usage counts (ADR 0012). Off until the learner turns them on in Settings. An event is only one of the fixed
// addresses below, which nginx.conf turns into a fixed message: nothing else can be sent, and nothing says who sent it.
// Every send reads the saved choice again, never holds up study, and is dropped if it fails. Nothing waits to be sent.

/** Raise it when more is collected: everyone is then off until they agree again. */
export const CONSENT_VERSION = 1
export const KEY = stored('lingo-lite.analytics')

export const KINDS = ['lesson', 'review'] as const
/** When practice was finished, counted in days from turning this on. Each is sent once, and `none` after that. */
export const RETURNS = ['none', 'same_day', 'days_1_6', 'days_7_29', 'days_30_plus'] as const
export const PROBLEMS = ['open_failed', 'save_failed', 'audio_failed'] as const
export type Kind = (typeof KINDS)[number]
export type Return = (typeof RETURNS)[number]
export type Problem = (typeof PROBLEMS)[number]

/** Every event there is. nginx.conf lists the same ones (analytics.test.ts). */
export const EVENTS: readonly string[] = [
  'sharing_enabled',
  ...KINDS.map((kind) => `practice_started/${kind}`),
  ...KINDS.flatMap((kind) => RETURNS.map((r) => `practice_finished/${kind}/${r}`)),
  ...PROBLEMS.map((code) => `app_problem/${code}`),
]

interface Choice {
  version: number
  /** The day it was turned on, as a day number on this device. Never sent. */
  since: number
  /** The returns already sent. */
  sent: Return[]
}

/** The day on this device, as a number that goes up by one at each local midnight. */
export const dayOf = (now: Date) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000)

export function returnAfter(days: number): Return {
  if (days < 0) return 'none' // The clock was moved back.
  if (days === 0) return 'same_day'
  return days < 7 ? 'days_1_6' : days < 30 ? 'days_7_29' : 'days_30_plus'
}

const listeners = new Set<() => void>()
const sending = new Set<AbortController>()
const reported = new Set<Problem>()
/** Turned off in this tab, so it is off here even if the saved choice couldn't be removed. */
let withdrawn = false

/** The saved choice, or nothing if it is off, out of date or can't be read. */
function read(): Choice | undefined {
  if (withdrawn) return
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Choice | null
    if (saved?.version === CONSENT_VERSION && Number.isInteger(saved.since) && Array.isArray(saved.sent)) return saved
  } catch {
    // Storage blocked or damaged: off.
  }
}

function write(choice: Choice) {
  try {
    localStorage.setItem(KEY, JSON.stringify(choice))
  } catch {
    // Read again before it is relied on.
  }
}

function stopSending() {
  for (const request of sending) request.abort()
  sending.clear()
}

const changed = () => listeners.forEach((l) => l())

// Turned on or off in another tab.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return
    if (!read()) stopSending()
    changed()
  })
}

/** Whether the server took it. */
async function send(event: string): Promise<boolean> {
  if (!read() || !EVENTS.includes(event)) return false
  const request = new AbortController()
  sending.add(request)
  try {
    const response = await fetch(`/analytics/${event}`, {
      method: 'POST', signal: request.signal, keepalive: true, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
    })
    return response.ok
  } catch {
    return false
  } finally {
    sending.delete(request)
  }
}

export const isSharing = () => !!read()

/** Turns sharing on. False if the choice couldn't be saved, and then it stays off. */
export function startSharing(now = new Date()): boolean {
  withdrawn = false
  if (!read()) {
    write({ version: CONSENT_VERSION, since: dayOf(now), sent: [] })
    if (read()) void send('sharing_enabled')
  }
  changed()
  return isSharing()
}

/** Turns sharing off in every tab, and forgets when it was turned on. */
export function stopSharing() {
  withdrawn = true
  stopSending()
  try {
    localStorage.removeItem(KEY)
  } catch {
    // `withdrawn` keeps this tab off.
  }
  changed()
}

/** A new attempt was saved. Opening it again is not a new one. */
export function practiceStarted(kind: Kind) {
  void send(`practice_started/${kind}`)
}

/** A finish was saved for the first time. */
export async function practiceFinished(kind: Kind, now = new Date()) {
  const choice = read()
  if (!choice) return
  const after = returnAfter(dayOf(now) - choice.since)
  const value = choice.sent.includes(after) ? 'none' : after
  if (!(await send(`practice_finished/${kind}/${value}`)) || value === 'none') return
  // Read again: a late answer must not bring back a choice that was withdrawn meanwhile.
  const current = read()
  if (current?.since === choice.since && !current.sent.includes(value)) write({ ...current, sent: [...current.sent, value] })
}

/** Something the server can't see went wrong. Once for each page load. */
export function reportProblem(code: Problem) {
  if (reported.has(code) || !read()) return
  reported.add(code)
  void send(`app_problem/${code}`)
}

/** Whether this server passes events on. Only a 204 says so; without a token it answers otherwise. */
export async function sharingAvailable(): Promise<boolean> {
  if (!navigator.onLine) return false
  try {
    return (await fetch('/analytics/available', { cache: 'no-store', credentials: 'omit' })).status === 204
  } catch {
    return false
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useSharing = () => useSyncExternalStore(subscribe, isSharing, () => false)
