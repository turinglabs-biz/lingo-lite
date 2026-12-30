import { addDays, type DayStatus, type StreakSummary } from './calendar.ts'

// Practice dates, streaks and freezes for every language together (R08; spec "Shared dates, streak and freezes"). Pure:
// `settleDays` takes what is saved, the finishes not counted yet and one live reading of the clock, and returns what to
// save. The store runs it in one transaction. A date once settled is never replayed, so a reload, a second tab or a clock
// that went backward can't grant or spend anything twice. Only practice on that very date can still change it.

export const MAX_FREEZES = 5
export const DAYS_PER_FREEZE = 7
const DAY_MS = 86_400_000
/** Clocks are corrected by a moment all the time. Only a step back larger than this is a contradiction. */
export const CLOCK_SLACK_MS = 2 * 60_000

/** A live reading of this device's clock, taken while the app is open. */
export interface Reading {
  /** The local civil date. */
  date: string
  at: number
  /** Local time minus UTC, in minutes. */
  offset: number
}

export interface StreakState {
  /** The last reading that fits the ones before it. */
  last: Reading
  /** Every date before this one is settled. Missing until the first practice: nothing is missed before that. */
  frontier?: string
  /** The date each freeze was earned on, oldest first. One can't protect a date before it was earned. */
  freezes: string[]
  /** Distinct practice dates ever, across breaks. Every seventh earns a freeze. */
  practised: number
  /** Never goes down. */
  longest: number
  /** The clock went backward from `last`, down to `low`. It has only moved forward `since`, up to `latest`. */
  doubt?: { low: Reading; since: Reading; latest: Reading }
}

/** A missed date has no record of its own: it is any settled one without. */
export interface SettledDay {
  date: string
  status: Exclude<DayStatus, 'missed'>
  /** When a freeze protects the date: the date that freeze was earned on, to give it back. */
  freeze?: string
}

export interface Practice {
  /** Identifies the finish, so it is counted once. */
  key: string
  date: string
  at: number
}

/** What was applied, in order. `capped`: a freeze that couldn't be kept or given back, because five were held. */
export type JournalEntry = {
  type: 'practised' | 'grant' | 'grant-capped' | 'spend' | 'return' | 'return-capped' | 'travel' | 'reopened' | 'doubt' | 'cleared'
  date: string
  /** The finish behind it, for practice and what follows from it. */
  finish?: string
}

export interface Settlement {
  state: StreakState
  /** Dates whose status changed. */
  changed: SettledDay[]
  /** Dates settled under a wrong clock that are open again. */
  reopened: string[]
  /** Finishes counted now, on a new date or one already practised. The rest wait until the clock makes sense. */
  counted: Practice[]
  journal: JournalEntry[]
}

/** Practised dates in the unbroken run that includes `date`, looking back only, or both ways. */
function runLength(days: ReadonlyMap<string, SettledDay>, date: string, bothWays = false): number {
  let practised = 0
  for (let d = date; days.has(d); d = addDays(d, -1)) if (days.get(d)!.status === 'practised') practised++
  if (bothWays) for (let d = addDays(date, 1); days.has(d); d = addDays(d, 1)) if (days.get(d)!.status === 'practised') practised++
  return practised
}

export function settleDays(saved: StreakState | undefined, before: ReadonlyMap<string, SettledDay>, waiting: readonly Practice[], now: Reading): Settlement {
  const days = new Map(before)
  const state: StreakState = saved ? { ...saved, freezes: [...saved.freezes] } : { last: now, freezes: [], practised: 0, longest: 0 }
  const journal: JournalEntry[] = []
  const changed = new Set<string>()
  const reopened: string[] = []
  const counted: Practice[] = []
  const put = (day: SettledDay) => {
    days.set(day.date, day)
    changed.add(day.date)
  }

  // ---------- Can this clock be believed? ----------

  const back = (from: Reading) => now.at < from.at - CLOCK_SLACK_MS
  let from = state.last
  if (!state.doubt && back(state.last)) {
    state.doubt = { low: now, since: now, latest: now }
    journal.push({ type: 'doubt', date: now.date })
  } else if (state.doubt) {
    const { low, since, latest } = state.doubt
    if (!back(state.last)) {
      // It has passed the highest reading again: the step back was the mistake.
      delete state.doubt
    } else if (back(latest)) {
      state.doubt = { low: now.at < low.at ? now : low, since: now, latest: now }
    } else if (now.at - since.at >= DAY_MS) {
      // A whole day of steady readings on the lower clock: the high reading was the mistake. What it settled from today
      // on hasn't happened yet, so those dates open again and give back what they cost.
      delete state.doubt
      for (const date of [...days.keys()].filter((d) => d >= now.date).sort()) {
        const day = days.get(date)!
        if (day.status === 'practised') continue
        giveBack(day)
        days.delete(date)
        changed.delete(date)
        reopened.push(date)
        journal.push({ type: 'reopened', date })
      }
      if (state.frontier && state.frontier > now.date) state.frontier = now.date
      from = now
    } else {
      state.doubt = { low, since, latest: now }
    }
    if (!state.doubt) journal.push({ type: 'cleared', date: now.date })
  }
  const doubt = state.doubt

  function giveBack(day: SettledDay, finish?: string) {
    if (day.status !== 'frozen' || !day.freeze) return
    const kept = state.freezes.length < MAX_FREEZES
    if (kept) state.freezes = [...state.freezes, day.freeze].sort()
    journal.push({ type: kept ? 'return' : 'return-capped', date: day.date, ...(finish ? { finish } : {}) })
  }

  function practise({ key, date }: Practice) {
    const day = days.get(date)
    if (day?.status === 'practised') return
    if (day) giveBack(day, key)
    put({ date, status: 'practised' })
    state.practised++
    journal.push({ type: 'practised', date, finish: key })
    if (state.practised % DAYS_PER_FREEZE === 0) {
      const kept = state.freezes.length < MAX_FREEZES
      if (kept) state.freezes = [...state.freezes, date].sort()
      journal.push({ type: kept ? 'grant' : 'grant-capped', date, finish: key })
    }
    state.longest = Math.max(state.longest, runLength(days, date, true))
  }

  function close(date: string, travelled: boolean) {
    if (days.has(date)) return
    if (travelled) {
      put({ date, status: 'travel' })
      journal.push({ type: 'travel', date })
      return
    }
    // Without a streak to protect, or a freeze to do it, the date is simply missed.
    const freeze = runLength(days, addDays(date, -1)) > 0 ? state.freezes.find((earned) => earned < date) : undefined
    if (!freeze) return
    state.freezes.splice(state.freezes.indexOf(freeze), 1)
    put({ date, status: 'frozen', freeze })
    journal.push({ type: 'spend', date })
  }

  // ---------- Practice and gaps, in civil order ----------

  // While the clock is in doubt, a finish stamped between its two readings could belong to either of them.
  const believed = waiting
    .filter((p) => !doubt || p.at < doubt.low.at - CLOCK_SLACK_MS)
    .sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at || a.key.localeCompare(b.key))
  counted.push(...believed)
  if (believed.length) state.frontier ??= believed[0].date

  // Flying east can skip a date: the clock's offset grew, and less than a day really passed.
  const elapsed = now.at - from.at
  const flewEast = now.offset > from.offset && elapsed > 0 && elapsed < DAY_MS
  // Nothing is settled while the clock is in doubt, and today is never over.
  const until = doubt ? '' : now.date
  let next = 0
  const practiseUpTo = (limit: string) => {
    while (next < believed.length && believed[next].date <= limit) practise(believed[next++])
  }
  if (state.frontier) {
    for (let date = state.frontier; date < until; date = addDays(date, 1)) {
      practiseUpTo(date)
      close(date, flewEast && date > from.date)
    }
    practiseUpTo('9999-12-31')
    if (state.frontier < until) state.frontier = until
  }
  if (!doubt && (now.at >= state.last.at || from === now)) state.last = now

  return { state, changed: [...changed].sort().map((d) => days.get(d)!), reopened, counted, journal }
}

/** The calendar's dates: every record, and each settled date without one as missed. */
export function calendarDays(state: StreakState | undefined, days: ReadonlyMap<string, SettledDay>): Map<string, DayStatus> {
  const out = new Map<string, DayStatus>([...days].map(([date, { status }]) => [date, status]))
  const first = [...days.keys()].sort()[0]
  if (first && state?.frontier) for (let d = first; d < state.frontier; d = addDays(d, 1)) if (!out.has(d)) out.set(d, 'missed')
  return out
}

/** What the learner sees, as of the open date `today`. */
export function streakSummary(state: StreakState | undefined, days: ReadonlyMap<string, SettledDay>, today: string): StreakSummary {
  const practisedToday = days.get(today)?.status === 'practised'
  // While the clock is in doubt, the streak stays what it was at the last reading that made sense.
  const asOf = state?.doubt ? state.last.date : today
  return {
    // Today still being open breaks nothing.
    current: runLength(days, days.get(asOf)?.status === 'practised' ? asOf : addDays(asOf, -1)),
    longest: state?.longest ?? 0,
    freezes: state?.freezes.length ?? 0,
    practisedToday,
    checkClock: !!state?.doubt,
  }
}
