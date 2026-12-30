import { useState } from 'react'
import { awardDetail, awardTitle, type Award } from './awards.ts'
import { monthView, type Cell, type DayStatus, type StreakSummary } from './calendar.ts'
import './calendar.css'

// The Stats tab: the facts as text first, then one month of them.

const format = (options: Intl.DateTimeFormatOptions) => {
  // Dates are civil dates, so UTC keeps them from sliding to a neighbour.
  const formatter = new Intl.DateTimeFormat('en', { ...options, timeZone: 'UTC' })
  return (date: string) => formatter.format(Date.parse(`${date}T00:00:00Z`))
}
const weekday = format({ weekday: 'long' })
const shortWeekday = format({ weekday: 'short' })
const monthName = format({ month: 'long' })
const heading = format({ month: 'long', year: 'numeric' })
const dayMonth = (date: string) => `${Number(date.slice(8))} ${monthName(date)}`
const count = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

const STATE: Record<Cell['kind'], string> = {
  practised: 'practised',
  frozen: 'Streak frozen',
  travel: 'Skipped during travel',
  missed: 'Missed',
  today: 'Today, not practised yet',
  future: 'future',
  // Nothing is known about days before the first practice.
  none: '',
}
const LEGEND = [
  ['practised', 'Practised'],
  ['frozen', 'Streak frozen'],
  ['travel', 'Skipped during travel'],
  ['missed', 'Missed'],
  ['today', 'Today, not practised yet'],
  ['none joins-before joins-after', 'Streak continues'],
] as const

/** A second cue under the circle, so these two don't rest on colour. */
function Mark({ kind }: { kind: string }) {
  const path = kind === 'frozen' ? 'M8 1v14M2 4.5l12 7M2 11.5l12-7M6 2l2 2 2-2M6 14l2-2 2 2' : kind === 'missed' ? 'M4 4l8 8M12 4l-8 8' : ''
  return (
    <span className="calendar-mark" aria-hidden="true">
      {path && <svg className={`calendar-${kind}-mark`} viewBox="0 0 16 16"><path d={path} /></svg>}
    </span>
  )
}

function Day({ cell }: { cell: Cell }) {
  const { date, day, kind, isToday, outside, joinsBefore, joinsAfter } = cell
  const classes = ['calendar-day', `is-${kind}`, isToday && 'now', outside && 'is-outside', joinsBefore && 'joins-before', joinsAfter && 'joins-after']
  const spoken = [
    `${weekday(date)} ${dayMonth(date)}`,
    isToday && kind !== 'today' && 'today',
    STATE[kind],
    joinsBefore ? 'streak continues' : joinsAfter && 'streak starts',
  ]
  return (
    <td className={classes.filter(Boolean).join(' ')}>
      <time dateTime={date}>
        <span className="calendar-dot" aria-hidden="true">{day}</span>
        <span className="calendar-sr">{spoken.filter(Boolean).join(', ')}</span>
      </time>
      <Mark kind={kind} />
    </td>
  )
}

export function Calendar({ summary, days, awards, today }: { summary: StreakSummary; days: ReadonlyMap<string, DayStatus>; awards: readonly Award[]; today: string }) {
  const [id, setId] = useState(today.slice(0, 7))
  const { weeks, previous, next } = monthView(id, days, today)
  const frozen = weeks.flat().filter((cell) => cell.kind === 'frozen')
  return (
    <section className="screen calendar-screen">
      <h1>Your practice</h1>
      <dl className="calendar-facts">
        <div><dt>Current streak</dt> <dd>{count(summary.current)}</dd></div>
        <div><dt>Longest streak</dt> <dd>{count(summary.longest)}</dd></div>
        <div><dt>Freezes</dt> <dd>{summary.freezes} of 5</dd></div>
      </dl>
      <p className="muted small">You earn one for every 7 days you practise. It is used by itself when you miss a day.</p>
      <p className="calendar-goal">{summary.practisedToday ? 'Daily goal complete' : 'Today’s goal: one full lesson'}</p>
      {summary.checkClock && (
        <p className="notice" role="status">
          Check your device date. It moved backward, so some practice is waiting to be counted. Your lessons and passes are safe.
        </p>
      )}

      <h2 aria-live="polite">{heading(`${id}-01`)}</h2>
      {/* aria-disabled, not disabled: a button that reaches the last month keeps the focus. */}
      <div className="calendar-nav">
        <button type="button" className="secondary-action" aria-disabled={!previous} onClick={() => previous && setId(previous)}>Previous month</button>
        <button type="button" className="secondary-action" aria-disabled={!next} onClick={() => next && setId(next)}>Next month</button>
      </div>
      <table className="calendar-table" aria-label={heading(`${id}-01`)}>
        <thead>
          <tr>
            {weeks[0].map(({ date }) => (
              <th key={date} scope="col">
                <span aria-hidden="true">{shortWeekday(date)}</span>
                <span className="calendar-sr">{weekday(date)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].date}>{week.map((cell) => <Day key={cell.date} cell={cell} />)}</tr>
          ))}
        </tbody>
      </table>

      <ul className="calendar-legend" aria-label="Legend">
        {LEGEND.map(([kind, label]) => (
          <li key={label}>
            <span className={`calendar-day calendar-key is-${kind}`} aria-hidden="true">
              <span className="calendar-time"><span className="calendar-dot" /></span>
              <Mark kind={kind} />
            </span>
            {label}
          </li>
        ))}
      </ul>
      {frozen.length > 0 && <p className="calendar-frozen-list">Streak frozen: {frozen.map((cell) => dayMonth(cell.date)).join(', ')}</p>}

      <h2>Achievements</h2>
      {awards.length > 0 ? (
        <ul className="calendar-awards" aria-label="Achievements">
          {awards.map((a) => (
            <li key={a.id}>
              <strong>{awardTitle(a)}</strong>
              <span>{awardDetail(a)}</span>
              <time className="muted small" dateTime={a.date}>{`${dayMonth(a.date)} ${a.date.slice(0, 4)}`}</time>
            </li>
          ))}
        </ul>
      ) : <p className="muted">Finish a full lesson to earn your first.</p>}
    </section>
  )
}
