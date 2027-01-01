import { weekOf, type Cell, type DayStatus } from '../calendar.ts'
import { DAYS_PER_FREEZE, MAX_FREEZES } from '../streak.ts'

const MARK: Partial<Record<Cell['kind'], string>> = {
  practised: 'M5 12.5l4.5 4.5L19 7.5',
  frozen: 'M12 4v16M5 8l14 8M5 16l14-8',
  travel: 'M6 12h11M13 7l5 5-5 5',
  missed: 'M8 8l8 8M16 8l-8 8',
}
const SAID: Partial<Record<Cell['kind'], string>> = { practised: 'practised', frozen: 'streak frozen', travel: 'skipped during travel', missed: 'missed' }
const name = (date: string, weekday: 'long' | 'narrow') => new Intl.DateTimeFormat('en', { weekday, timeZone: 'UTC' }).format(Date.parse(`${date}T00:00:00Z`))

/** One calendar week, Monday first. `stamp`: the date whose stamp comes down now. */
export function Week({ days, date, today, stamp }: { days: ReadonlyMap<string, DayStatus>; date: string; today: string; stamp?: string }) {
  const week = weekOf(date, days, today)
  const said = week.flatMap((c) => (SAID[c.kind] ? [`${name(c.date, 'long')} ${SAID[c.kind]}`] : []))
  return (
    <div className="week" role="img" aria-label={`This week: ${said.join(', ') || 'no practice yet'}`}>
      {week.map((c) => (
        <span key={c.date} className={`week-day is-${c.kind} ${c.isToday ? 'now' : ''} ${c.joinsAfter ? 'joins' : ''} ${c.date === stamp ? 'stamping' : ''}`}>
          <small>{name(c.date, 'narrow')}</small>
          <b>{MARK[c.kind] && <svg viewBox="0 0 24 24"><path d={MARK[c.kind]} /></svg>}</b>
        </span>
      ))}
    </div>
  )
}

/** How far the next freeze is, and how many are held. `earned`: this finish brought one, or would have with room for it. */
export function FreezeMeter({ toward, freezes, earned }: { toward: number; freezes: number; earned?: 'kept' | 'full' }) {
  const filled = earned ? DAYS_PER_FREEZE : toward
  const held = `${freezes} of ${MAX_FREEZES} freezes held`
  const text = earned === 'kept' ? `Freeze earned. ${held}.`
    : earned === 'full' ? `7 more days done. You already hold all ${MAX_FREEZES} freezes.`
    : `${toward} of ${DAYS_PER_FREEZE} days to ${freezes ? 'another' : 'a'} freeze`
  return (
    <div className={`freeze-meter ${earned ? 'earned' : ''}`}>
      <span className="freeze-gem" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 3 3-3M9 20l3-3 3 3" /></svg></span>
      <span className="freeze-steps" aria-hidden="true">{Array.from({ length: DAYS_PER_FREEZE }, (_, i) => <i key={i} className={i < filled ? 'on' : ''} />)}</span>
      <span className="freeze-text">{text}</span>
    </div>
  )
}
