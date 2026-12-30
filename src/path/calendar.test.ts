import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import type { Award } from './awards.ts'
import { Calendar } from './Calendar.tsx'
import { addDays, monthView, type DayStatus, type StreakSummary } from './calendar.ts'

const days = (entries: Record<string, DayStatus>) => new Map(Object.entries(entries))
const cells = (id: string, map = days({}), today = '2027-01-10') => monthView(id, map, today).weeks.flat()
const cell = (date: string, map: Map<string, DayStatus>, today = '2027-01-10') => cells(date.slice(0, 7), map, today).find((c) => c.date === date)!

it.each([
  ['2027-02', 4, '2027-02-01', '2027-02-28'],
  ['2028-02', 5, '2028-01-31', '2028-03-05'],
  ['2027-08', 6, '2027-07-26', '2027-09-05'],
])('lays out %s in whole weeks from Monday', (id, weeks, first, last) => {
  const view = monthView(id, days({}), '2027-01-10')
  expect(view.weeks).toHaveLength(weeks)
  expect(view.weeks.every((week) => week.length === 7 && new Date(week[0].date).getUTCDay() === 1)).toBe(true)
  const all = view.weeks.flat()
  expect([all[0].date, all.at(-1)!.date]).toEqual([first, last])
  expect(all.filter((c) => !c.outside).every((c) => c.date.startsWith(id))).toBe(true)
})

it('has 29 February in a leap year', () => {
  expect(cells('2028-02').filter((c) => !c.outside)).toHaveLength(29)
})

it.each([
  ['week end', '2027-01-03', '2027-01-04'],
  ['month end', '2027-01-31', '2027-02-01'],
  ['year end', '2026-12-31', '2027-01-01'],
])('joins a streak across a %s', (_, before, after) => {
  const map = days({ [before]: 'practised', [after]: 'frozen' })
  expect(cell(before, map)).toMatchObject({ joinsBefore: false, joinsAfter: true })
  expect(cell(after, map)).toMatchObject({ joinsBefore: true, joinsAfter: false })
})

it('does not join across a missed day', () => {
  const map = days({ '2027-01-04': 'practised', '2027-01-05': 'missed', '2027-01-06': 'travel' })
  expect(cell('2027-01-05', map)).toMatchObject({ joinsBefore: false, joinsAfter: false })
  expect(cell('2027-01-04', map).joinsAfter).toBe(false)
})

it('tells today, the future and days before the first practice apart', () => {
  const map = days({ '2027-01-08': 'practised' })
  expect(cell('2027-01-10', map)).toMatchObject({ kind: 'today', isToday: true })
  expect(cell('2027-01-11', map).kind).toBe('future')
  expect(cell('2027-01-07', map).kind).toBe('none')
})

it('stops at the first practised month and at the current one', () => {
  const map = days({ '2026-12-31': 'practised' })
  expect(monthView('2026-12', map, '2027-01-10')).toMatchObject({ next: '2027-01' })
  expect(monthView('2026-12', map, '2027-01-10').previous).toBeUndefined()
  expect(monthView('2027-01', map, '2027-01-10')).toMatchObject({ previous: '2026-12' })
  expect(monthView('2027-01', map, '2027-01-10').next).toBeUndefined()
})

// ---------- What the screen says ----------

const summary: StreakSummary = { current: 3, longest: 12, freezes: 3, practisedToday: false, checkClock: false }
const render = (map = days({}), over: Partial<StreakSummary> = {}, awards: Award[] = []) =>
  renderToStaticMarkup(createElement(Calendar, { summary: { ...summary, ...over }, days: map, awards, today: '2027-01-10' }))

it('lists each achievement with its language and date, after the calendar', () => {
  expect(render()).toContain('Finish a full lesson to earn your first.')
  const html = render(undefined, {}, [
    { id: 'first-day', date: '2027-01-02' },
    { id: 'path:lab:1', date: '2027-01-09', pack: 'lab', packName: 'Lab test pack', edition: '1' },
  ])
  for (const part of ['First practice day', '2 January 2027', 'Path complete: Lab test pack, edition 1', 'You passed every lesson in this path.', '9 January 2027']) expect(html).toContain(part)
  expect(html.indexOf('Achievements')).toBeGreaterThan(html.indexOf('</table>'))
  expect(html).not.toMatch(/fluent|master|learned/i)
})

it('states the facts as text', () => {
  const html = render()
  for (const part of ['Your practice', 'Current streak', '>3 days<', '>12 days<', '3 of 5', 'You earn one for every 7 days you practise. It is used by itself when you miss a day.', 'Today’s goal: one full lesson', 'January 2027']) {
    expect(html).toContain(part)
  }
  expect(html).not.toContain('role="status"')
  expect(html).not.toContain('Streak frozen:')
})

it('says one day in the singular and when the goal is done', () => {
  const html = render(days({}), { current: 1, longest: 1, practisedToday: true })
  expect(html.match(/>1 day</g)).toHaveLength(2)
  expect(html).toContain('Daily goal complete')
})

it('warns about a clock that moved backward', () => {
  const html = render(days({}), { checkClock: true })
  expect(html).toContain('role="status"')
  expect(html).toContain('Check your device date. It moved backward, so some practice is waiting to be counted. Your lessons and passes are safe.')
})

it('says the state of every day', () => {
  const map = days({ '2027-01-04': 'practised', '2027-01-05': 'frozen', '2027-01-06': 'frozen', '2027-01-07': 'travel', '2027-01-08': 'missed' })
  const html = render(map)
  for (const part of [
    '>Monday 4 January, practised, streak starts<',
    '>Tuesday 5 January, Streak frozen, streak continues<',
    '>Thursday 7 January, Skipped during travel, streak continues<',
    '>Friday 8 January, Missed<',
    // Nothing is claimed about a day with no record.
    '>Saturday 9 January<',
    '>Sunday 10 January, Today, not practised yet<',
    '>Monday 11 January, future<',
    'Streak frozen: 5 January, 6 January',
  ]) expect(html).toContain(part)
  expect(html).toContain('dateTime="2027-01-04"')
})

it('mentions today once practised', () => {
  expect(render(days({ [addDays('2027-01-10', -1)]: 'practised', '2027-01-10': 'practised' }))).toContain('>Sunday 10 January, today, practised, streak continues<')
})

it('names the columns in full and marks a month button that leads nowhere', () => {
  const html = render(days({ '2026-12-31': 'practised' }))
  for (const name of ['Monday', 'Sunday']) expect(html).toContain(`>${name}</span></th>`)
  expect(html).toMatch(/aria-disabled="false"[^>]*>Previous month/)
  expect(html).toMatch(/aria-disabled="true"[^>]*>Next month/)
  // A date outside the month keeps its state.
  expect(html).toContain('>Thursday 31 December, practised<')
})
