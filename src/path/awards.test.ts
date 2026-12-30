import { describe, expect, it } from 'vitest'
import { labContent } from '../../scripts/lab-pack.ts'
import { awardDetail, awardTitle, completesPath, newAwards, pathAward, type Award, type Evidence } from './awards.ts'
import { checkPath } from './check.ts'
import { pathStates } from './plan.ts'
import { settleDays, type JournalEntry, type SettledDay } from './streak.ts'

const none: Evidence = { days: [], journal: [], finishes: [] }
const lab = { edition: '1', packName: 'Lab test pack' }
const finish = (key: string, over: Partial<Evidence['finishes'][number]> = {}) => ({ key, pack: 'lab', date: '2027-01-05', at: 5, passed: true, ...over })
const have = (awards: Award[]) => new Set(awards.map((a) => a.id))
const ids = (evidence: Partial<Evidence>, held = new Set<string>()) => newAwards({ ...none, ...evidence }, held).map((a) => a.id)

/** What settling these practice dates leaves behind, as the store keeps it. */
function practised(dates: string[]) {
  const at = (date: string) => Date.parse(`${date}T12:00:00Z`)
  const last = [...dates].sort().at(-1)!
  const out = settleDays(undefined, new Map(), dates.map((date) => ({ key: date, date, at: at(date) })), { date: last, at: at(last), offset: 0 })
  return { days: out.changed as SettledDay[], journal: out.journal as JournalEntry[] }
}
const january = (n: number) => Array.from({ length: n }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`)

describe('practice', () => {
  it('earns nothing before the first full lesson', () => expect(newAwards(none, new Set())).toEqual([]))

  it('earns the first day once, on the first date practised', () => {
    const [first] = newAwards({ ...none, ...practised(january(3)) }, new Set())
    expect(first).toMatchObject({ id: 'first-day', date: '2027-01-01' })
    expect(ids(practised(january(4)), new Set(['first-day']))).toEqual([])
  })

  it('earns the first freeze on the seventh day, not the sixth, and never another', () => {
    expect(ids(practised(january(6)))).toEqual(['first-day'])
    expect(newAwards({ ...none, ...practised(january(7)) }, new Set())).toContainEqual({ id: 'first-freeze', date: '2027-01-07', finish: '2027-01-07' })
    expect(ids(practised(january(28)))).toEqual(['first-day', 'first-freeze'])
  })

  it('gives a frozen or skipped day nothing', () => {
    expect(ids({ days: [{ date: '2027-01-01', status: 'frozen' }, { date: '2027-01-02', status: 'travel' }, { date: '2027-01-03' }] })).toEqual([])
  })

  it('has no award for a streak, a score or a number of lessons', () => {
    const many = Array.from({ length: 40 }, (_, i) => finish(`r${i}`))
    expect(ids({ ...practised(january(31)), finishes: many })).toEqual(['first-day', 'first-freeze'])
  })
})

describe('a path', () => {
  it('is earned from the finish that completed it, with its language', () => {
    expect(newAwards({ ...none, finishes: [finish('a'), finish('b', { at: 6, completes: lab })] }, new Set()))
      .toEqual([{ id: 'path:lab:1', date: '2027-01-05', finish: 'b', pack: 'lab', ...lab }])
  })

  it('is earned with no counted date, because a wrong clock only delays the date', () => {
    expect(ids({ finishes: [finish('a', { completes: lab })] })).toEqual(['path:lab:1'])
  })

  it('is earned once, by the earliest finish, however often a lesson is revisited', () => {
    const finishes = [finish('later', { at: 9, completes: lab }), finish('first', { completes: lab })]
    const awards = newAwards({ ...none, finishes }, new Set())
    expect(awards.map((a) => a.finish)).toEqual(['first'])
    expect(newAwards({ ...none, finishes }, have(awards))).toEqual([])
  })

  it('is apart for each language and each edition', () => {
    const finishes = [
      finish('a', { completes: lab }), finish('b', { at: 6, completes: { ...lab, edition: '2' } }),
      finish('c', { at: 7, pack: 'mock', completes: { edition: '1', packName: 'Mock test pack' } }),
    ]
    expect(ids({ finishes })).toEqual([pathAward('lab', '1'), pathAward('lab', '2'), pathAward('mock', '1')])
  })

  it('is never earned by a finish that did not pass, or one without an edition', () => {
    expect(ids({ finishes: [finish('a', { passed: false, completes: lab }), finish('b')] })).toEqual([])
  })
})

describe('what completes a path', () => {
  const path = ['one', 'two', 'three']
  it('is the pass that leaves none unpassed', () => {
    expect(completesPath(path, new Set(['one', 'two']), 'three')).toBe(true)
    expect(completesPath(path, new Set(['one']), 'two')).toBe(false)
    // A lesson that can't be shown now stays on the path, so it still has to be passed.
    expect(completesPath(path, new Set(['one', 'three']), 'three')).toBe(false)
  })
  it('is not a lesson from outside it, and an empty path has nothing to complete', () => {
    expect(completesPath(path, new Set(path), 'recall')).toBe(false)
    expect(completesPath([], new Set(), 'one')).toBe(false)
  })
  it('opens a lesson added in the middle or at the end first, and keeps every pass', () => {
    const passes = path.map((lessonId) => ({ lessonId, passed: true }))
    expect(pathStates(['one', 'added', 'two', 'three', 'last'], passes)).toEqual(['passed', 'available', 'passed', 'passed', 'locked'])
    expect(completesPath(['one', 'added', 'two', 'three', 'last'], new Set(path), 'added')).toBe(false)
  })
  it('needs the edition to have a name and a path', () => {
    expect(checkPath(labContent)).toEqual([])
    expect(checkPath({ ...labContent, edition: undefined })).toEqual([])
    expect(checkPath({ ...labContent, edition: ' ' })).toEqual(['an edition needs a name and a path'])
    expect(checkPath({ ...labContent, path: undefined })).toEqual(['an edition needs a name and a path'])
  })
})

it('says what was done, never what was learned', () => {
  const awards: Award[] = [{ id: 'first-day', date: '' }, { id: 'first-freeze', date: '' }, { id: 'path:lab:1', date: '', ...lab }]
  const said = awards.map((a) => `${awardTitle(a)} ${awardDetail(a)}`)
  expect(said[2]).toBe('Path complete: Lab test pack, edition 1 You passed every lesson in this path.')
  expect(said.join()).not.toMatch(/fluen|master|learned|remember|undefined/i)
})
