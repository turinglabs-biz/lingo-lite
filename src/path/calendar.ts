// Dates and the calendar's view of them, with no storage or screen (R08). A date is a civil date, YYYY-MM-DD, counted in
// whole days: a day with 23 or 25 hours is one day.

/** What happened on a date that is over, or on one practised already. */
export type DayStatus = 'practised' | 'frozen' | 'travel' | 'missed'

const DAY_MS = 86_400_000
const utc = (date: string) => Date.parse(`${date}T00:00:00Z`)

export const addDays = (date: string, days: number) => new Date(utc(date) + days * DAY_MS).toISOString().slice(0, 10)
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY_MS)

export interface Cell {
  date: string
  /** The day of the month. */
  day: number
  /** `today`: open and not practised yet. `none`: before the first practice, so nothing is claimed about it. */
  kind: DayStatus | 'today' | 'future' | 'none'
  isToday: boolean
  /** Belongs to the month before or after. */
  outside: boolean
  /** The streak goes on from the date before, or into the date after, also across the end of a week or month. */
  joinsBefore: boolean
  joinsAfter: boolean
}

export interface MonthView {
  /** YYYY-MM */
  id: string
  /** Weeks of seven, Monday first. */
  weeks: Cell[][]
  /** The months that can be opened from here, if any. */
  previous?: string
  next?: string
}

/** Everything the calendar screen shows besides the month. */
export interface StreakSummary {
  current: number
  longest: number
  /** 0 to 5. */
  freezes: number
  practisedToday: boolean
  /** The device's clock went backward, so some practice waits to be counted. */
  checkClock: boolean
}

const inStreak = (status?: DayStatus) => status === 'practised' || status === 'frozen' || status === 'travel'

/** The week a date is in, Monday first. */
export const weekOf = (date: string, days: ReadonlyMap<string, DayStatus>, today: string): Cell[] =>
  monthView(date.slice(0, 7), days, today).weeks.find((week) => week.some((cell) => cell.date === date))!

/** One month, with whole weeks. `id` is YYYY-MM. */
export function monthView(id: string, days: ReadonlyMap<string, DayStatus>, today: string): MonthView {
  const first = `${id}-01`
  const monday = addDays(first, -((new Date(utc(first)).getUTCDay() + 6) % 7))
  const following = addDays(first, 32).slice(0, 7)
  const length = daysBetween(first, `${following}-01`)
  const weeks = Math.ceil((daysBetween(monday, first) + length) / 7)
  const start = [...days.keys()].sort()[0]
  const cell = (date: string): Cell => {
    const status = days.get(date)
    const joined = inStreak(status)
    return {
      date,
      day: Number(date.slice(8)),
      kind: status ?? (date === today ? 'today' : date > today ? 'future' : 'none'),
      isToday: date === today,
      outside: !date.startsWith(id),
      joinsBefore: joined && inStreak(days.get(addDays(date, -1))),
      joinsAfter: joined && inStreak(days.get(addDays(date, 1))),
    }
  }
  const last = [today, ...days.keys()].sort().at(-1)!
  return {
    id,
    weeks: Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => cell(addDays(monday, w * 7 + d)))),
    ...(start && start.slice(0, 7) < id ? { previous: addDays(first, -1).slice(0, 7) } : {}),
    ...(last.slice(0, 7) > id ? { next: following } : {}),
  }
}
