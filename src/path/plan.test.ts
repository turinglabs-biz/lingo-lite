import { describe, expect, it } from 'vitest'
import { learnCatalog } from '../catalog/inventory.ts'
import { newDirectionCard } from '../domain/scheduler.ts'
import { firstLesson, lessonMap, showable, type LessonMap } from './lesson.ts'
import { gradeFrom, isReady, localDate, missesOf, neededToPass, nextForm, passes, pathStates, planLesson, reviewRoom, scoreOf, settle, stepsOf, type Plan, type Response } from './plan.ts'

// R02: the rules of one attempt. Storage and the screen are exercised in real browsers (scripts/loop-browser.mjs).

const NOW = Date.UTC(2027, 0, 5)
const taught = firstLesson.teach.map((t) => t.expressionId)
const plan = (over: Partial<Parameters<typeof planLesson>[0]> = {}) => planLesson({ map: firstLesson, learnable: learnCatalog, now: NOW, ...over })
const right: Response = { picked: '', correct: true, assisted: false, mode: 'sound' }
/** The primary form cut or extended to `n` checks. */
const sized = (n: number): LessonMap => {
  const map = structuredClone(firstLesson)
  const { checks } = map.forms[0]
  map.forms[0].checks = Array.from({ length: n }, (_, i) => checks[i % checks.length])
  return map
}
const due = (ids: string[], at = NOW - 1) => ids.map((id, i) => ({ ...newDirectionCard(id, 'speak', NOW), due: at - i }))

describe('planning', () => {
  it('has eight scored checks and at most three new Expressions', () => {
    const p = plan()
    expect(p.challenges.map((c) => c.kind)).toEqual(['recognition', 'recognition', 'listening', 'listening', 'recall', 'recall', 'context', 'context'])
    expect(p.teach).toEqual(['hello', 'help-me-please', 'thank-you'])
  })

  it('refuses fewer than six or more than ten scored checks', () => {
    for (const n of [0, 5, 11]) expect(() => plan({ map: sized(n) })).toThrow('6–10')
    for (const n of [6, 8, 10]) expect(plan({ map: sized(n) }).challenges).toHaveLength(n)
  })

  it('leaves room for 3, 2 and 0 reviews, most overdue first and outside the score', () => {
    expect([6, 7, 8, 9, 10].map(reviewRoom)).toEqual([3, 3, 2, 1, 0])
    const cards = due(['sorry', 'yes', 'no', 'bill-please', 'how-much'])
    const reviewsOf = (n: number) => plan({ map: sized(n), cards }).challenges.filter((c) => c.kind === 'review').map((c) => c.target)
    expect(reviewsOf(6)).toEqual(['how-much', 'bill-please', 'no'])
    expect(reviewsOf(8)).toEqual(['how-much', 'bill-please'])
    expect(reviewsOf(10)).toEqual([])
    const p = plan({ cards })
    expect(p.challenges[0].kind).toBe('review')
    expect(scoreOf(p, new Map()).total).toBe(8)
  })

  it('asks every check with the four options its form was approved with', () => {
    for (const { id, checks } of firstLesson.forms) {
      const { challenges } = plan({ formId: id })
      expect(challenges.map((c) => c.options)).toEqual(checks.map((c) => c.options))
      expect(challenges.every((c) => c.options.length === 4 && c.options.includes(c.target))).toBe(true)
    }
  })

  it('reviews only what is due, sayable, published and not about to be taught', () => {
    const reviews = (cards: ReturnType<typeof due>) => plan({ cards }).challenges.filter((c) => c.kind === 'review')
    expect(reviews(due(['sorry'], NOW + 1000))).toEqual([])
    expect(reviews(due([...taught, 'passport-heard', 'help', 'good']))).toEqual([])
    expect(reviews([{ ...due(['sorry'])[0], direction: 'listen' }])).toEqual([])
    // The options never include what this lesson is about to teach.
    const [review] = reviews(due(['sorry']))
    expect(review.options).toContain('sorry')
    expect(review.options.filter((id) => taught.includes(id))).toEqual([])
  })
})

describe('unlocking and retrying', () => {
  const fail = (lessonId: string) => ({ lessonId, passed: false })
  const pass = (lessonId: string) => ({ lessonId, passed: true })

  it('opens one lesson at a time and never takes a pass back', () => {
    const ids = ['a', 'b', 'c']
    expect(pathStates(ids, [])).toEqual(['available', 'locked', 'locked'])
    expect(pathStates(ids, [fail('a'), fail('a')])).toEqual(['retry', 'locked', 'locked'])
    expect(pathStates(ids, [fail('a'), pass('a')])).toEqual(['passed', 'available', 'locked'])
    // A revisit below 80% changes nothing.
    expect(pathStates(ids, [pass('a'), fail('a'), pass('b'), fail('b')])).toEqual(['passed', 'passed', 'available'])
    // A finish of a lesson that is still locked can't open anything past the first unpassed one.
    expect(pathStates(ids, [fail('c')])).toEqual(['available', 'locked', 'locked'])
  })

  it('rotates the forms without ever running out', () => {
    const ids = firstLesson.forms.map((f) => f.id)
    const attempts: string[] = []
    for (let i = 0; i < 8; i++) attempts.push(nextForm(ids, attempts.at(-1), attempts.at(-1)))
    expect(attempts).toEqual(['primary', 'retest-1', 'retest-2', 'primary', 'retest-1', 'retest-2', 'primary', 'retest-1'])
  })

  it('gives another form after one is left half done, and never the last finished one', () => {
    const ids = firstLesson.forms.map((f) => f.id)
    // primary finished, retest-1 left
    expect(nextForm(ids, 'retest-1', 'primary')).toBe('retest-2')
    // then retest-2 left too: primary was the last one finished
    expect(nextForm(ids, 'retest-2', 'primary')).toBe('retest-1')
    // the first attempt left
    expect(nextForm(ids, 'primary')).toBe('retest-1')
  })

  it('teaches nothing again, and never reviews a phrase the lesson tests', () => {
    const p = plan({ teaching: false, formId: 'retest-1', cards: due([...taught, 'sorry']) })
    expect(p.teach).toEqual([])
    expect(p.challenges.filter((c) => c.kind === 'review').map((c) => c.target)).toEqual(['sorry'])
    expect(scoreOf(p, new Map()).total).toBe(8)
  })

  it('reshuffles a form met before without changing its questions or choices', () => {
    const approved = plan({ formId: 'retest-2' })
    let n = 0
    const again = plan({ formId: 'retest-2', reshuffle: true, random: () => ((n += 7) % 10) / 10 })
    expect(again.challenges.map((c) => c.scene)).toEqual(approved.challenges.map((c) => c.scene))
    expect(again.challenges.map((c) => [...c.options].sort())).toEqual(approved.challenges.map((c) => [...c.options].sort()))
    expect(again.challenges.map((c) => c.options)).not.toEqual(approved.challenges.map((c) => c.options))
  })

  it('names what earned nothing, once per phrase, and leaves reviews out', () => {
    const p = plan({ cards: due(['sorry']) })
    const responses = new Map(p.challenges.map((c, i) => [i, { ...right, correct: c.kind !== 'review' && c.target !== 'thank-you', assisted: i === 1 }]))
    const misses = missesOf(p, responses)
    expect(misses.map((m) => m.target).sort()).toEqual([p.challenges[1].target, 'thank-you'].sort())
    expect(misses.find((m) => m.target === 'thank-you')!.checks).toHaveLength(p.challenges.filter((c) => c.target === 'thank-you' && c.kind !== 'review').length)
  })
})

describe('resuming', () => {
  const allowed = new Set(learnCatalog.map((e) => e.id))
  const without = (...ids: string[]) => new Set([...allowed].filter((id) => !ids.includes(id)))
  const none = new Map<number, Response>()
  const at = (p: Plan, challenge: number) => stepsOf(p).findIndex((s) => 'challenge' in s && s.challenge === challenge)
  /** An option only this check uses, so another form can stand in for it. */
  const extra = (p: Plan, i: number) => p.challenges[i].options.find((id) => !taught.includes(id))!

  it('puts due reviews, then new phrases, then the scored checks', () => {
    const p = plan({ cards: due(['sorry', 'yes']) })
    const checks = [2, 3, 4, 5, 6, 7, 8, 9].map((challenge) => ({ challenge }))
    expect(stepsOf(p)).toEqual([{ challenge: 0 }, { challenge: 1 }, ...taught.map((teach) => ({ teach })), ...checks])
  })

  it('changes nothing while every option is still published', () => {
    for (const { id } of firstLesson.forms) {
      const p = plan({ formId: id })
      stepsOf(p).forEach((_, i) => expect(settle(p, i, none, firstLesson, allowed)).toEqual({ plan: p, at: i, content: 'ok' }))
    }
  })

  it('replaces only the unanswered check, by the same skill from another form', () => {
    const p = plan()
    const result = settle(p, at(p, 2), none, firstLesson, without(extra(p, 2)))
    expect(result.content).toBe('ok')
    const swapped = result.plan.challenges[2]
    expect([swapped.kind, swapped.target, swapped.slot]).toEqual([p.challenges[2].kind, p.challenges[2].target, p.challenges[2].slot])
    expect(swapped.scene).not.toBe(p.challenges[2].scene)
    expect(result.plan.challenges.filter((_, i) => i !== 2)).toEqual(p.challenges.filter((_, i) => i !== 2))
    expect(scoreOf(result.plan, none).total).toBe(8)
  })

  it('blocks a check whose answer is withheld, and a withheld new phrase', () => {
    const p = plan()
    expect(settle(p, at(p, 2), none, firstLesson, without(p.challenges[2].target))).toEqual({ plan: p, at: at(p, 2), content: 'blocked' })
    expect(settle(p, 0, none, firstLesson, without(taught[0])).content).toBe('blocked')
    expect(settle(p, at(p, 2), none, undefined, without(extra(p, 2))).content).toBe('blocked')
  })

  it('keeps an answered question as it was, but doesn’t show withheld content', () => {
    const p = plan()
    expect(settle(p, at(p, 2), new Map([[2, right]]), firstLesson, without(extra(p, 2)))).toEqual({ plan: p, at: at(p, 2), content: 'hidden' })
  })

  it('steps over a review that can’t be shown, without counting it as missing', () => {
    const p = plan({ cards: due(['sorry']) })
    const result = settle(p, 0, none, firstLesson, without('sorry'))
    expect([result.at, result.content, result.plan.challenges[0].skipped]).toEqual([1, 'ok', true])
    const rest = new Map(p.challenges.slice(1).map((_, i) => [i + 1, right]))
    expect(scoreOf(p, rest).complete).toBe(false)
    expect(scoreOf(result.plan, rest)).toMatchObject({ complete: true, correct: 8, total: 8 })
  })
})

describe('a line to answer (R09)', () => {
  const map = lessonMap('here-or-to-go')!
  const p = planLesson({ map, now: NOW })
  const cueAt = p.challenges.findIndex((c) => c.cue)
  const { cue, target } = p.challenges[cueAt]
  const place = p.teach.length + cueAt

  it('is blocked when the line itself may not be shown', () => {
    const showing = new Set(showable)
    expect(settle(p, place, new Map(), map, showing).content).toBe('ok')
    showing.delete(cue!)
    expect(settle(p, place, new Map(), map, showing).content).toBe('blocked')
    expect(isReady(map, showing)).toBe(false)
  })

  it('never asks the line or its reply as a review in the same lesson', () => {
    const cards = [...due([target, 'sorry']), { ...newDirectionCard(cue!, 'listen', NOW), due: NOW - 9 }]
    const reviews = planLesson({ map, learnable: learnCatalog, cards, sound: true, now: NOW }).challenges.filter((c) => c.kind === 'review')
    expect(reviews.map((c) => c.target)).toEqual(['sorry'])
  })

  it('gives no Grade, heard or read', () => {
    for (const mode of ['sound', 'silent'] as const) expect(gradeFrom(p.challenges[cueAt], { correct: true, assisted: false, mode }, { heard: false, listenUnlocked: true })).toBeUndefined()
  })
})

describe('scoring', () => {
  it('passes at exactly 80%, never by rounding', () => {
    expect([[8, 10], [7, 8], [5, 6]].map(([c, t]) => passes(c, t))).toEqual([true, true, true])
    expect([[7, 10], [6, 8], [4, 6], [79, 99], [0, 0]].map(([c, t]) => passes(c, t))).toEqual([false, false, false, false, false])
    expect([6, 8, 10].map(neededToPass)).toEqual([5, 7, 8])
  })

  const answers = (p: Plan, over: Record<number, Partial<Response>> = {}) => new Map(p.challenges.map((_, i) => [i, { ...right, ...over[i] }]))

  it('keeps assisted checks in the total and gives them nothing', () => {
    const p = plan()
    expect(scoreOf(p, answers(p, { 0: { assisted: true } }))).toEqual({ correct: 7, total: 8, complete: true, passed: true })
    expect(scoreOf(p, answers(p, { 0: { assisted: true }, 1: { correct: false } }))).toMatchObject({ correct: 6, passed: false })
  })

  it('has the same total in both modes, and reviews never change it', () => {
    const p = plan({ cards: due(['sorry', 'yes']) })
    const silent = Object.fromEntries(p.challenges.map((_, i) => [i, { mode: 'silent' as const }]))
    expect(scoreOf(p, answers(p, silent))).toMatchObject({ correct: 8, total: 8 })
    expect(scoreOf(p, answers(p, { 0: { correct: false }, 1: { correct: false } }))).toMatchObject({ correct: 8, total: 8 })
    expect(scoreOf(p, answers(p, { 2: { correct: false }, 3: { correct: false } }))).toMatchObject({ correct: 6, passed: false })
  })

  it('is complete only when every challenge has an answer', () => {
    const p = plan()
    const missing = answers(p)
    missing.delete(7)
    expect(scoreOf(p, missing)).toMatchObject({ complete: false, correct: 7, total: 8 })
  })
})

describe('scheduling evidence', () => {
  const sound = { correct: true, assisted: false, mode: 'sound' } as const
  it('lets only recall grade Speak in this lesson', () => {
    expect(gradeFrom({ kind: 'recall' }, sound)).toEqual({ direction: 'speak', grade: 'good' })
    expect(gradeFrom({ kind: 'review' }, { ...sound, correct: false })).toEqual({ direction: 'speak', grade: 'missed' })
    for (const kind of ['recognition', 'context', 'listening'] as const) expect(gradeFrom({ kind }, sound)).toBeUndefined()
  })

  it('grades nothing after Help, hit or miss', () => {
    for (const correct of [true, false]) expect(gradeFrom({ kind: 'recall' }, { ...sound, correct, assisted: true })).toBeUndefined()
  })

  it('grades Listen only from a recording, for a Heard or unlocked Expression', () => {
    expect(gradeFrom({ kind: 'listening' }, sound, { heard: true })).toEqual({ direction: 'listen', grade: 'good' })
    expect(gradeFrom({ kind: 'listening' }, sound, { listenUnlocked: true })).toEqual({ direction: 'listen', grade: 'good' })
    expect(gradeFrom({ kind: 'listening' }, { ...sound, mode: 'silent' }, { heard: true })).toBeUndefined()
    expect(gradeFrom({ kind: 'recall' }, sound, { heard: true })).toBeUndefined()
  })
})

it('uses the date on the device', () => {
  expect(localDate(new Date(2027, 0, 5, 23, 59, 59))).toBe('2027-01-05')
  expect(localDate(new Date(2027, 0, 6, 0, 0, 0))).toBe('2027-01-06')
})
