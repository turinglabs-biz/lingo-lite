import { describe, expect, it } from 'vitest'
import { addDays, daysBetween } from './calendar.ts'
import { calendarDays, settleDays, streakSummary, type JournalEntry, type Practice, type Reading, type SettledDay, type StreakState } from './streak.ts'

// R08: shared dates, streak and freezes (spec M09, M10). Every clock is made of plain numbers.

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** The clock at a local date and hour, `offset` minutes ahead of UTC. */
const at = (date: string, hour = 12, offset = 60): Reading => ({ date, at: Date.parse(`${date}T00:00:00Z`) + hour * HOUR - offset * MINUTE, offset })
const finish = (now: Reading, pack = 'ko'): Practice => ({ key: `${pack}:${now.date}:${now.at}`, date: now.date, at: now.at })
const dates = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i))

/** A device that saves what `settleDays` returns and offers again whatever it has not counted. */
function learner() {
  let state: StreakState | undefined
  let waiting: Practice[] = []
  const days = new Map<string, SettledDay>()
  const journal: JournalEntry[] = []
  const open = (now: Reading, ...fresh: Practice[]) => {
    waiting.push(...fresh)
    const out = settleDays(state, days, waiting, now)
    state = out.state
    for (const date of out.reopened) days.delete(date)
    for (const day of out.changed) days.set(day.date, day)
    waiting = waiting.filter((p) => !out.counted.includes(p))
    journal.push(...out.journal)
    return out
  }
  return {
    days,
    journal,
    open,
    /** One finish at noon on each date, counted at once. */
    practise: (...on: string[]) => on.forEach((date) => open(at(date), finish(at(date)))),
    state: () => state!,
    waiting: () => waiting.map((p) => p.date),
    on: (date: string) => calendarDays(state, days).get(date),
    see: (today: string) => streakSummary(state, days, today),
    logged: (type: JournalEntry['type']) => journal.filter((e) => e.type === type).map((e) => e.date),
    practisedDates: () => [...days.values()].filter((d) => d.status === 'practised').map((d) => d.date).sort(),
  }
}
/** A learner who practised `n` dates in a row from 1 January 2027. */
const after = (n: number) => {
  const l = learner()
  l.practise(...dates('2027-01-01', n))
  return l
}
const jan = (day: number) => addDays('2027-01-01', day - 1)

describe('earning freezes', () => {
  it.each([
    [6, 0, 0],
    [7, 1, 0],
    [34, 4, 0],
    [35, 5, 0],
    [42, 5, 1],
  ])('after %i practice dates holds %i and has forfeited %i', (n, freezes, forfeited) => {
    const l = after(n)
    expect(l.see(jan(n))).toMatchObject({ current: n, longest: n, freezes })
    expect(l.logged('grant')).toHaveLength(freezes)
    expect(l.logged('grant-capped')).toHaveLength(forfeited)
  })

  it('earns one on day 35 after spending all, none on day 34', () => {
    const l = after(28)
    l.practise(...dates(jan(33), 6))
    expect(l.logged('spend')).toEqual(dates(jan(29), 4))
    expect(l.see(jan(38))).toMatchObject({ current: 34, freezes: 0 })
    l.practise(jan(39))
    expect(l.see(jan(39))).toMatchObject({ current: 35, freezes: 1 })
  })

  it('carries the count towards the next freeze across a break', () => {
    const l = after(4)
    l.practise(...dates(jan(20), 3))
    expect(l.see(jan(22))).toMatchObject({ current: 3, longest: 4, freezes: 1 })
  })

  it('counts two languages on one date once and marks both finishes counted', () => {
    const l = after(6)
    const out = l.open(at(jan(7), 20), finish(at(jan(7), 9), 'ko'), finish(at(jan(7), 10), 'fr'))
    expect(out.counted).toHaveLength(2)
    expect(l.open(at(jan(7), 21), finish(at(jan(7), 21), 'es')).counted).toHaveLength(1)
    expect(l.state().practised).toBe(7)
    expect(l.logged('grant')).toEqual([jan(7)])
    expect(l.see(jan(7))).toMatchObject({ current: 7, freezes: 1, practisedToday: true })
  })
})

describe('gaps', () => {
  it('protects a missed date automatically and adds nothing for it', () => {
    const l = after(7)
    l.open(at(jan(9)))
    expect(l.on(jan(8))).toBe('frozen')
    expect(l.see(jan(9))).toMatchObject({ current: 7, freezes: 0, practisedToday: false })
    l.practise(jan(9))
    expect(l.see(jan(9)).current).toBe(8)
  })

  it('spends one freeze for each of several missed dates', () => {
    const l = after(14)
    l.open(at(jan(17)))
    expect([l.on(jan(15)), l.on(jan(16))]).toEqual(['frozen', 'frozen'])
    expect(l.see(jan(17))).toMatchObject({ current: 14, freezes: 0 })
  })

  it('restarts at one once the freezes run out, and keeps the longest', () => {
    const l = after(7)
    l.practise(jan(10))
    expect([l.on(jan(8)), l.on(jan(9))]).toEqual(['frozen', 'missed'])
    expect(l.see(jan(10))).toMatchObject({ current: 1, longest: 7, freezes: 0 })
  })

  it('keeps freezes in stock while no streak is active', () => {
    const l = after(14)
    l.open(at(jan(30)))
    expect(l.logged('spend')).toEqual([jan(15), jan(16)])
    // Six dates, one missed with nothing left, then the seventh earns one that stays for the next streak.
    l.practise(...dates(jan(30), 7))
    l.open(at(jan(45)))
    l.open(at(jan(60)))
    expect(l.logged('spend')).toEqual([jan(15), jan(16), jan(37)])
  })

  it('never protects a date with a freeze earned after it', () => {
    const l = after(6)
    l.practise(jan(8))
    expect(l.on(jan(7))).toBe('missed')
    expect(l.see(jan(8))).toMatchObject({ current: 1, freezes: 1 })
  })

  it('lets a freeze earned earlier in one recovered batch cover a later gap', () => {
    const l = learner()
    const batch = [...dates(jan(1), 7), jan(9)].map((d) => finish(at(d)))
    l.open(at(jan(9), 13), ...batch.reverse())
    expect(l.on(jan(8))).toBe('frozen')
    expect(l.see(jan(9))).toMatchObject({ current: 8, freezes: 0 })
  })

  it('misses nothing before the first practice', () => {
    const l = learner()
    l.open(at(jan(1)))
    l.open(at(jan(20)))
    expect(calendarDays(l.state(), l.days).size).toBe(0)
    l.practise(jan(25))
    expect(l.on(jan(24))).toBeUndefined()
    expect(l.journal.map((e) => e.type)).toEqual(['practised'])
  })

  it('breaks nothing while today is still open', () => {
    const l = after(7)
    l.open(at(jan(8), 23.99))
    expect(l.on(jan(8))).toBeUndefined()
    expect(l.see(jan(8))).toMatchObject({ current: 7, freezes: 1 })
  })
})

describe('late practice on a protected date', () => {
  it('becomes practised and returns the freeze once', () => {
    const l = after(14)
    l.open(at(jan(16)))
    expect(l.see(jan(16)).freezes).toBe(1)
    l.open(at(jan(16), 13), finish(at(jan(15))))
    l.open(at(jan(16), 14), finish(at(jan(15), 13), 'fr'))
    expect(l.on(jan(15))).toBe('practised')
    expect(l.logged('return')).toEqual([jan(15)])
    expect(l.see(jan(16))).toMatchObject({ current: 15, freezes: 2 })
  })

  it('does not return a freeze above five', () => {
    const l = after(35)
    l.practise(...dates(jan(37), 7))
    expect(l.see(jan(43)).freezes).toBe(5)
    l.open(at(jan(43), 13), finish(at(jan(36))))
    expect(l.on(jan(36))).toBe('practised')
    expect(l.logged('return-capped')).toEqual([jan(36)])
    expect(l.logged('return')).toEqual([])
    expect(l.see(jan(43))).toMatchObject({ current: 43, longest: 43, freezes: 5 })
  })

  it('mends a break only where there is practice, and longest follows', () => {
    const l = after(3)
    l.practise(jan(5), jan(6))
    expect(l.see(jan(6))).toMatchObject({ current: 2, longest: 3 })
    l.open(at(jan(6), 13), finish(at(jan(4))))
    expect(l.see(jan(6))).toMatchObject({ current: 6, longest: 6 })
  })
})

describe('replay', () => {
  it('gives the same result from the same saved input and leaves that input alone', () => {
    const l = after(14)
    const saved = structuredClone(l.state())
    const days = structuredClone(l.days)
    const waiting = [finish(at(jan(17)))]
    const first = settleDays(l.state(), l.days, waiting, at(jan(17)))
    expect(settleDays(l.state(), l.days, waiting, at(jan(17)))).toEqual(first)
    expect(l.state()).toEqual(saved)
    expect(l.days).toEqual(days)
  })

  it('does nothing when run again on its own output', () => {
    const l = after(13)
    const waiting = [finish(at(jan(14))), finish(at(jan(17)))]
    l.open(at(jan(17)), ...waiting)
    for (const again of [[], waiting]) {
      const saved = structuredClone(l.state())
      const out = l.open(at(jan(17)), ...again)
      expect(out).toMatchObject({ changed: [], reopened: [], journal: [] })
      expect(l.state()).toEqual(saved)
    }
  })

  const three = [finish(at(jan(14), 9), 'ko'), finish(at(jan(14), 10), 'fr'), finish(at(jan(16)))]
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
  it.each(orders)('never grants or spends twice with finishes arriving as %i, %i, %i', (...order) => {
    const l = after(13)
    for (const i of order) l.open(at(jan(17)), three[i])
    expect(l.practisedDates()).toEqual([...dates(jan(1), 14), jan(16)])
    expect(l.state().practised).toBe(15)
    // Which date is the fourteenth counted depends on the order; that there is one grant for it does not.
    expect(l.logged('grant')).toHaveLength(2)
    for (const type of ['practised', 'grant', 'spend', 'return'] as const) expect(new Set(l.logged(type)).size).toBe(l.logged(type).length)
    expect(l.see(jan(17)).freezes).toBe(l.logged('grant').length - l.logged('spend').length + l.logged('return').length)
    expect(l.waiting()).toEqual([])
  })
})

describe('civil dates', () => {
  it.each([
    ['a 23-hour day', ['2027-03-27', '2027-03-28', '2027-03-29'], [60, 120, 120]],
    ['a 25-hour day', ['2027-10-30', '2027-10-31', '2027-11-01'], [120, 60, 60]],
    ['a month end', ['2027-04-29', '2027-04-30', '2027-05-01'], [60, 60, 60]],
    ['29 February', ['2028-02-28', '2028-02-29', '2028-03-01'], [60, 60, 60]],
    ['New Year', ['2027-12-30', '2027-12-31', '2028-01-01'], [60, 60, 60]],
  ])('counts consecutive dates and one missed date across %s', (_, [a, b, c], [oa, ob, oc]) => {
    const all = learner()
    for (const now of [at(a, 23.5, oa), at(b, 23.5, ob), at(c, 0.25, oc)]) all.open(now, finish(now))
    expect(all.see(c)).toMatchObject({ current: 3, longest: 3 })

    const gap = learner()
    gap.practise(...dates(addDays(a, -6), 6))
    gap.open(at(a, 12, oa), finish(at(a, 12, oa)))
    gap.open(at(c, 12, oc), finish(at(c, 12, oc)))
    expect(daysBetween(a, c)).toBe(2)
    expect(gap.on(b)).toBe('frozen')
    expect(gap.see(c)).toMatchObject({ current: 8, freezes: 0 })
  })
})

describe('travel', () => {
  /** Seven dates, last seen at 23:00 on the 8th with the seventh practised there. */
  const beforeFlight = () => {
    const l = learner()
    l.practise(...dates(jan(2), 7))
    l.open(at(jan(8), 23))
    return l
  }

  // From 23:00 to 01:00 two dates on is 26 hours of wall time, less what the offset gained.
  it.each([
    ['travel', 'far east', 540],
    ['travel', 'a minute under 24 hours', 181],
    ['frozen', 'exactly 24 hours', 180],
    ['frozen', 'over 24 hours', 120],
    ['frozen', 'an unchanged offset', 60],
    ['frozen', 'a smaller offset', -300],
  ])('settles a skipped date as %s with %s', (status, _, offset) => {
    const l = beforeFlight()
    l.open(at(jan(10), 1, offset))
    expect(l.on(jan(9))).toBe(status)
    expect(l.see(jan(10))).toMatchObject({ current: 7, freezes: status === 'travel' ? 1 : 0 })
    l.open(at(jan(10), 2, offset), finish(at(jan(10), 2, offset)))
    expect(l.see(jan(10)).current).toBe(8)
  })

  it('counts a date repeated after flying west only once', () => {
    const l = learner()
    l.practise(...dates(jan(1), 6))
    l.open(at(jan(7), 9, 540), finish(at(jan(7), 9, 540)))
    const saved = structuredClone(l.state())
    const again = at(jan(7), 9, -600)
    const out = l.open(again, finish(again, 'fr'))
    expect(out).toMatchObject({ changed: [], journal: [] })
    expect(out.counted).toHaveLength(1)
    expect(l.state()).toMatchObject({ practised: saved.practised, freezes: saved.freezes, longest: 7 })
    expect(l.see(jan(7))).toMatchObject({ current: 7, checkClock: false })
  })

  it('credits an earlier unpractised date reached again by flying west', () => {
    const l = beforeFlight()
    l.open(at(jan(10), 3, 540))
    l.open(at(jan(10), 1, 60))
    expect(l.on(jan(9))).toBe('travel')
    const west = at(jan(9), 20, -600)
    l.open(west, finish(west))
    expect(l.on(jan(9))).toBe('practised')
    expect(l.see(jan(9))).toMatchObject({ current: 8, freezes: 1, checkClock: false })
  })
})

describe('a clock that went backward', () => {
  /** Fourteen dates and two freezes, then a clock that claims it is the 17th. */
  const ahead = () => {
    const l = after(14)
    l.open(at(jan(17)))
    return l
  }
  const later = (now: Reading, ms: number): Reading => ({ ...now, at: now.at + ms })

  it('ignores a step back under two minutes', () => {
    const l = after(7)
    const out = l.open(later(at(jan(7)), -2 * MINUTE + 1000))
    expect(out.journal).toEqual([])
    expect(l.see(jan(7)).checkClock).toBe(false)
  })

  it('doubts a larger step, settles nothing and shows the streak unchanged', () => {
    const l = ahead()
    const shown = l.see(jan(17))
    const out = l.open(later(at(jan(17)), -3 * MINUTE))
    expect(out.journal.map((e) => e.type)).toEqual(['doubt'])
    expect(out.changed).toEqual([])
    expect(l.see(jan(17))).toEqual({ ...shown, checkClock: true })
    l.open(at(jan(15)))
    expect(l.see(jan(15))).toMatchObject({ current: 14, longest: 14, freezes: 0, checkClock: true })
    expect([l.on(jan(15)), l.on(jan(16))]).toEqual(['frozen', 'frozen'])
  })

  it('counts finishes stamped before the low reading and holds the rest until the old high is passed', () => {
    const l = after(3)
    l.open(at(jan(10)))
    const out = l.open(at(jan(6)), finish(at(jan(4))), finish(at(jan(6))))
    expect(out.counted.map((p) => p.date)).toEqual([jan(4)])
    expect(l.waiting()).toEqual([jan(6)])
    expect(l.see(jan(6)).checkClock).toBe(true)
    l.open(at(jan(10), 13))
    expect(l.see(jan(10)).checkClock).toBe(false)
    expect(l.waiting()).toEqual([])
    expect(l.practisedDates()).toEqual([...dates(jan(1), 4), jan(6)])
    expect(l.logged('cleared')).toHaveLength(1)
  })

  it('accepts the lower clock after 24 steady hours, not before', () => {
    const l = ahead()
    const low = at(jan(15))
    l.open(low, finish(low))
    l.open(later(low, 12 * HOUR))
    l.open(at(jan(16), 11.99))
    expect(l.see(jan(16)).checkClock).toBe(true)
    expect(l.waiting()).toEqual([jan(15)])

    l.open(at(jan(16), 12))
    expect(l.see(jan(16))).toMatchObject({ current: 15, freezes: 2, checkClock: false })
    expect(l.on(jan(15))).toBe('practised')
    expect(l.on(jan(16))).toBeUndefined()
    expect(l.logged('reopened')).toEqual([jan(16)])
    expect(l.logged('return').sort()).toEqual([jan(15), jan(16)])
    expect(l.waiting()).toEqual([])
    // The reopened date settles again like any other.
    l.open(at(jan(17)))
    expect(l.on(jan(16))).toBe('frozen')
    expect(l.see(jan(17))).toMatchObject({ current: 15, freezes: 1 })
  })

  it('starts the 24 hours again after another step back', () => {
    const l = ahead()
    l.open(at(jan(15)))
    l.open(at(jan(16), 11))
    l.open(at(jan(16), 8))
    // A day after the first low reading, but not after the second step back.
    l.open(at(jan(16), 13))
    expect(l.see(jan(16)).checkClock).toBe(true)
    l.open(at(jan(17), 7.99))
    expect(l.see(jan(17)).checkClock).toBe(true)
    l.open(at(jan(17), 8))
    expect(l.see(jan(17))).toMatchObject({ current: 14, checkClock: false })
  })
})
