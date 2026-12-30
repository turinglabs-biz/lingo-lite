import { describe, expect, it } from 'vitest'
import { learnCatalog } from '../catalog/inventory.ts'
import { gradeCard, newDirectionCard } from '../domain/scheduler.ts'
import type { Direction, DirectionCard } from '../domain/types.ts'
import { drawn, expression, firstLesson, siblings, type LessonMap } from './lesson.ts'
import { finishedAs, gradeFrom, isReady, planLesson, planRecall, RATINGS, reviewOf, scoreOf, settle, stepsOf, type Plan, type Response } from './plan.ts'
import { buildQueue, EXTRA_REST_MS, FOCUS_HEAD_START_MS, isEligible, pick, recallOffer, recommend, UNLOCK_MS, type QueueInput, type RecallOffer } from './queue.ts'

// R07: what is due, what is offered, and what a set of reviews counts for (spec lines 84–114, M02 and M04).

const HOUR = 3_600_000
const DAY = 24 * HOUR
const NOW = Date.UTC(2027, 0, 5)
const random = () => 0.5
const right: Response = { picked: '', correct: true, assisted: false, mode: 'sound' }
const taught = firstLesson.teach.map((t) => t.expressionId)
const allowed = new Set(learnCatalog.map((e) => e.id))

/** Pictured, sayable phrases outside the first lesson, no two sharing an Illustration. */
const IDS = learnCatalog
  .filter((e) => !e.heard && drawn(e.id) && !taught.includes(e.id) && !siblings(e.id).some((s) => taught.includes(s)))
  .map((e) => e.id)
  .filter((id, i, all) => !siblings(id).some((s) => all.indexOf(s) >= 0 && all.indexOf(s) < i))

const card = (id: string, direction: Direction = 'speak', over: Partial<DirectionCard> = {}): DirectionCard => ({ ...newDirectionCard(id, direction, NOW), ...over })
/** `n` due Speak cards, the first the most overdue. */
const dueCards = (n: number, over: Partial<DirectionCard> = {}) => IDS.slice(0, n).map((id, i) => card(id, 'speak', { due: NOW - (n - i), ...over }))
/** Said correctly two days ago and not due: a Speak card, and the Listen card that answer unlocked. */
const learned = (id: string, over: Partial<DirectionCard> = {}) => [
  card(id, 'speak', { reps: 2, state: 2, stability: 10, lastReview: NOW - 2 * DAY, due: NOW + 8 * DAY, ...over }),
  card(id, 'listen', { due: NOW + 8 * DAY }),
]
const learnedCards = (n: number) => IDS.slice(40, 40 + n).flatMap((id) => learned(id))

const queue = (cards: DirectionCard[], over: Partial<QueueInput> = {}) => buildQueue({ cards, phrases: learnCatalog, now: NOW, sound: true, drawn, ...over })
const offerOf = (cards: DirectionCard[], over: Partial<QueueInput> = {}) => recallOffer(queue(cards, over), siblings)
const asked = (o: RecallOffer | undefined) => [...(o?.due ?? []), ...(o?.extra ?? [])].map((c) => c.expressionId)
const recallPlan = (cards: DirectionCard[]) => planRecall(offerOf(cards)!, { cards, phrases: learnCatalog, random })
const answers = (p: Plan, over: Partial<Response> = {}) => new Map(p.challenges.map((_, i) => [i, { ...right, ...over }]))

describe('what is offered', () => {
  it('has enough distinct phrases to test with', () => expect(IDS.length).toBeGreaterThanOrEqual(55))

  it.each<[number, number, 'recall' | 'short' | undefined, number, number]>([
    [0, 0, undefined, 0, 0],
    [0, 3, 'short', 0, 3],
    [0, 5, 'short', 0, 5],
    [0, 6, 'recall', 0, 6],
    [0, 12, 'recall', 0, 6],
    [1, 0, 'short', 1, 0],
    [1, 4, 'short', 1, 0],
    [1, 5, 'recall', 1, 5],
    [3, 2, 'short', 3, 0],
    [3, 3, 'recall', 3, 3],
    [3, 12, 'recall', 3, 3],
    [5, 0, 'short', 5, 0],
    [5, 1, 'recall', 5, 1],
    [6, 0, 'recall', 6, 0],
    [6, 12, 'recall', 6, 0],
    [10, 12, 'recall', 10, 0],
    [31, 12, 'recall', 10, 0],
    [40, 0, 'recall', 10, 0],
  ])('with %i due and %i learned extras offers %s: %i due and %i extra', (due, extra, kind, dueAsked, extraAsked) => {
    const offer = offerOf([...dueCards(due), ...learnedCards(extra)])
    expect([offer?.kind, offer?.due.length ?? 0, offer?.extra.length ?? 0]).toEqual([kind, dueAsked, extraAsked])
    expect(new Set(asked(offer)).size).toBe(dueAsked + extraAsked)
    if (!offer) return
    const p = planRecall(offer, { cards: [], phrases: learnCatalog, random })
    expect(p.kind).toBe(kind)
    expect(p.teach).toEqual([])
    expect(p.challenges.map((c) => !!c.extra)).toEqual([...Array(dueAsked).fill(false), ...Array(extraAsked).fill(true)])
  })

  it('never asks a phrase twice to make up the number', () => {
    const both = IDS.slice(0, 3).flatMap((id) => [card(id, 'speak', { due: NOW - 2 }), card(id, 'see', { due: NOW - 1 })])
    const offer = offerOf(both)!
    expect([offer.kind, asked(offer)]).toEqual(['short', IDS.slice(0, 3)])
    // Nor is a due phrase repeated as extra practice.
    const [speak, listen] = learned(IDS[0])
    const again = offerOf([speak, { ...listen, due: NOW - 1 }, { ...card(IDS[0], 'see'), reps: 1, lastReview: NOW - DAY, due: NOW + DAY }])!
    expect(asked(again)).toEqual([IDS[0]])
  })

  it('never asks two phrases that share an Illustration, due or extra', () => {
    expect(siblings('thank-you')).toContain('thank-you-2')
    const phrases = [...learnCatalog, { id: 'thank-you-2', topic: 'greetings' }]
    const due = [card('thank-you', 'speak', { due: NOW - 2 }), card('thank-you-2', 'speak', { due: NOW - 1 })]
    expect(asked(offerOf(due, { phrases }))).toEqual(['thank-you'])
    expect(asked(offerOf([due[0], ...learned('thank-you-2')], { phrases }))).toEqual(['thank-you'])
    expect(asked(offerOf([...learned('thank-you'), ...learned('thank-you-2')], { phrases }))).toHaveLength(1)
    expect(pick(due, 10, siblings, new Set(['thank-you-2', ...siblings('thank-you-2')]))).toEqual([])
  })

  it('takes extra practice only from phrases already recalled and rested for an hour', () => {
    const extras = (cards: DirectionCard[]) => queue(cards).extra.map((c) => c.key)
    const id = IDS[0]
    expect(extras(learned(id, { lastReview: NOW - EXTRA_REST_MS }))).toEqual([`${id}:speak`])
    expect(extras(learned(id, { lastReview: NOW - EXTRA_REST_MS + 1 }))).toEqual([])
    // Introduced and missed, but never said correctly.
    expect(extras([card(id, 'speak', { reps: 1, state: 1, lastReview: NOW - DAY, due: NOW + DAY })])).toEqual([])
  })

  it('rests the whole phrase for an hour, whichever Direction was answered', () => {
    const [speak] = learned(IDS[0], { lastReview: NOW - 10 * 60_000 })
    const listen = card(IDS[0], 'listen', { reps: 1, state: 2, lastReview: NOW - 2 * DAY, due: NOW + DAY })
    expect(queue([speak, listen]).extra).toEqual([])
  })
})

describe('reviews beside a lesson', () => {
  const sized = (n: number): LessonMap => {
    const map = structuredClone(firstLesson)
    const { checks } = map.forms[0]
    map.forms[0].checks = Array.from({ length: n }, (_, i) => checks[i % checks.length])
    return map
  }
  const lessonIds = new Set([...taught, ...Object.values(firstLesson.slots).map((s) => s.target)])
  const banned = [...lessonIds].flatMap((id) => [id, ...siblings(id)])
  const phrases = [...learnCatalog, { id: 'thank-you-2', topic: 'greetings' }]
  // The lesson's own phrases and their siblings are the most overdue of all.
  const cards = [...banned.map((id) => card(id, 'speak', { due: NOW - DAY, stability: 30, reps: 3 })), ...dueCards(31, { stability: 30, reps: 3 })]

  it.each([[6, 3], [8, 2], [10, 0]])('beside %i checks takes %i of 31 due, none of the lesson’s own', (checks, room) => {
    const p = planLesson({ map: sized(checks), cards, learnable: phrases, now: NOW, random })
    const reviews = p.challenges.filter((c) => c.kind === 'review')
    expect(reviews.map((c) => c.target)).toEqual(IDS.slice(0, room))
    expect(p.challenges).toHaveLength(checks + room)
    expect(reviews.flatMap((c) => c.options).filter((id) => banned.includes(id))).toEqual([])
    expect(reviews.some((c) => c.selfRated)).toBe(false)
    expect(reviews.every((c) => c.options.length === 4)).toBe(true)
  })
})

describe('when a Direction can be asked', () => {
  it.each<['listen' | 'see', number]>([['listen', 24], ['see', 72]])('asks %s no earlier than %i hours after unlock', (direction, hours) => {
    expect(UNLOCK_MS[direction]).toBe(hours * HOUR)
    const unlocked = card(IDS[0], direction, { due: NOW + UNLOCK_MS[direction] })
    for (const [now, due] of [[NOW + hours * HOUR - 1, false], [NOW + hours * HOUR, true]] as const) {
      expect(isEligible(unlocked, now)).toBe(due)
      expect(queue([unlocked], { now }).due).toEqual(due ? [unlocked] : [])
      expect(queue([unlocked], { now }).extra).toEqual([])
    }
  })

  it('asks a Heard phrase’s Listen from introduction, and nothing else of it', () => {
    const cards = (['speak', 'listen', 'see'] as const).map((d) => card('passport-heard', d))
    expect(isEligible(cards[1], NOW)).toBe(true)
    expect(queue(cards, { drawn: () => true }).due.map((c) => c.direction)).toEqual(['listen'])
  })

  it('counts a missing card as not eligible, and a graded one as eligible before it is due', () => {
    expect(isEligible(undefined, NOW)).toBe(false)
    expect(isEligible(gradeCard(card(IDS[0]), 'good', NOW), NOW)).toBe(true)
  })

  it('defers due Listen without sound, and keeps the counts adding up', () => {
    const cards = [card(IDS[0], 'listen'), card(IDS[1]), card(IDS[2], 'see'), card('passport-heard', 'listen')]
    const loud = queue(cards)
    const quiet = queue(cards, { sound: false })
    expect([loud.due.length, loud.deferred.length]).toEqual([4, 0])
    expect(quiet.due.map((c) => c.expressionId).sort()).toEqual([IDS[1], IDS[2]].sort())
    expect(quiet.deferred.map((c) => c.expressionId).sort()).toEqual([IDS[0], 'passport-heard'].sort())
    const [speak, listen] = learned(IDS[3])
    expect(queue([speak, { ...listen, reps: 1, lastReview: NOW - 3 * DAY }], { sound: false }).extra).toEqual([speak])
  })

  it('leaves out See without an Illustration, and withheld phrases', () => {
    const cards = [card(IDS[0], 'see'), card(IDS[1]), card(IDS[2])]
    const q = queue(cards, { drawn: () => false, phrases: learnCatalog.filter((e) => e.id !== IDS[2]) })
    expect([...q.due, ...q.deferred, ...q.extra].map((c) => c.expressionId)).toEqual([IDS[1]])
  })
})

describe('ageing', () => {
  it('asks Focus phrases as if 48 hours older', () => {
    expect(FOCUS_HEAD_START_MS).toBe(48 * HOUR)
    const plain = card(IDS[0], 'speak', { due: NOW - 47 * HOUR })
    const focused = card(IDS[1], 'speak', { due: NOW })
    const order = (due: number) => queue([{ ...plain, due }, focused], { focus: new Set([IDS[1]]) }).due.map((c) => c.expressionId)
    expect(order(NOW - 47 * HOUR)).toEqual([IDS[1], IDS[0]])
    expect(order(NOW - 49 * HOUR)).toEqual([IDS[0], IDS[1]])
  })

  it.each<Direction>(['speak', 'see'])('reaches an old non-Focus %s card under a steady stream of Focus', (direction) => {
    const old = { id: 'old', topic: 't' }
    const phrases = [old]
    const focus = new Set<string>()
    let cards = [card(old.id, direction)]
    let start = 0
    for (; start < 30; start++) {
      const now = NOW + start * 12 * HOUR
      // Twice as many Focus phrases fall due as one lesson can take.
      for (let i = 0; i < 20; i++) {
        const id = `f${start}-${i}`
        phrases.push({ id, topic: 't' })
        focus.add(id)
        cards.push(card(id, 'speak', { due: now }))
      }
      const offer = recallOffer(buildQueue({ cards, phrases, focus, now, sound: true, drawn: () => true }), () => [])!
      if (asked(offer).includes(old.id)) break
      cards = cards.filter((c) => !offer.due.includes(c))
    }
    expect(start).toBeGreaterThan(0)
    expect(start).toBeLessThanOrEqual(10)
  })
})

describe('what to do next', () => {
  const lesson = (id: string, state: 'locked' | 'available' | 'retry' | 'passed', ready = true) => ({ id, state, ready })
  const due = offerOf(dueCards(2))
  const optional = offerOf(learnedCards(6))
  const toppedUp = offerOf([...dueCards(5), ...learnedCards(1)])
  const six = offerOf(dueCards(6))

  it.each<[string, Parameters<typeof recommend>[0], ReturnType<typeof recommend>]>([
    ['resumes an open run first', { open: true, path: [lesson('a', 'retry')], offer: due }, { next: { kind: 'resume' } }],
    ['offers a pending retest', { open: false, path: [lesson('a', 'retry'), lesson('b', 'locked')], offer: due }, { next: { kind: 'retest', lessonId: 'a' } }],
    ['offers the first open lesson', { open: false, path: [lesson('a', 'passed'), lesson('b', 'available')], offer: due }, { next: { kind: 'lesson', lessonId: 'b' } }],
    ['five due and a top-up still offer the lesson', { open: false, path: [lesson('b', 'available')], offer: toppedUp }, { next: { kind: 'lesson', lessonId: 'b' } }],
    ['six due offer recall before the lesson', { open: false, path: [lesson('b', 'available')], offer: six }, { next: { kind: 'detour', lessonId: 'b' } }],
    ['a saved detour finish makes the lesson next even with debt', { open: false, path: [lesson('b', 'available')], offer: six, recalledFor: new Set(['b']) }, { next: { kind: 'lesson', lessonId: 'b' } }],
    ['another lesson’s detour does not use this one', { open: false, path: [lesson('b', 'available')], offer: six, recalledFor: new Set(['a']) }, { next: { kind: 'detour', lessonId: 'b' } }],
    ['a full queue does not interrupt a retest', { open: false, path: [lesson('b', 'retry')], offer: six }, { next: { kind: 'retest', lessonId: 'b' } }],
    ['a full queue does not interrupt resume', { open: true, path: [lesson('b', 'available')], offer: six }, { next: { kind: 'resume' } }],
    ['offers review while a lesson is blocked', { open: false, path: [lesson('a', 'available', false), lesson('b', 'locked')], offer: due }, { next: { kind: 'recall' }, blocked: 'a' }],
    ['keeps a blocked lesson’s place with nothing due', { open: false, path: [lesson('a', 'retry', false), lesson('b', 'locked')] }, { next: { kind: 'caught-up', optional: false }, blocked: 'a' }],
    ['offers due recall after the path', { open: false, path: [lesson('a', 'passed')], offer: due }, { next: { kind: 'recall' } }],
    ['is caught up with optional recall', { open: false, path: [lesson('a', 'passed')], offer: optional }, { next: { kind: 'caught-up', optional: true } }],
    ['is caught up with nothing', { open: false, path: [lesson('a', 'passed')] }, { next: { kind: 'caught-up', optional: false } }],
  ])('%s', (_, input, expected) => expect(recommend(input)).toEqual(expected))

  it('uses the selectable due questions after sibling, content and Quiet filtering', () => {
    const phrases = [...learnCatalog, { id: 'thank-you-2', topic: 'greetings' }]
    const cards = [...dueCards(4), card('thank-you'), card('thank-you-2'), card(IDS[4], 'listen'), card('unpublished')]
    const path = [lesson('a', 'available')]
    const next = (sound: boolean) => recommend({ open: false, path, offer: offerOf(cards, { phrases, sound }) }).next
    expect(next(false)).toEqual({ kind: 'lesson', lessonId: 'a' })
    expect(next(true)).toEqual({ kind: 'detour', lessonId: 'a' })
  })

  it('waits for every phrase a lesson teaches or tests', () => {
    expect(isReady(firstLesson, allowed)).toBe(true)
    for (const id of [...taught, ...Object.values(firstLesson.slots).map((s) => s.target)]) {
      expect(isReady(firstLesson, new Set([...allowed].filter((a) => a !== id)))).toBe(false)
    }
  })
})

describe('self-rating', () => {
  const review = (direction: Direction, stability: number, selfRate = true, id = IDS[0]) =>
    reviewOf(card(id, direction, { stability }), { phrases: learnCatalog, known: new Set(), random, selfRate })

  it.each<[Direction, number, boolean, boolean]>([
    ['speak', 7, true, true],
    ['speak', 6.99, true, false],
    ['speak', 30, false, false],
    ['listen', 30, true, false],
    ['see', 30, true, false],
  ])('for %s at stability %f, allowed %s, is %s', (direction, stability, selfRate, rated) => {
    const c = review(direction, stability, selfRate)
    expect(!!c.selfRated).toBe(rated)
    expect(c.options).toHaveLength(rated ? 1 : 4)
    expect([c.kind, c.direction, c.target]).toEqual(['review', direction, IDS[0]])
    expect(c.optionsAs).toBe(direction === 'listen' ? 'english' : 'korean')
  })

  it('is offered in a full recall, extras included, and never in a short one', () => {
    const strong = { stability: 30, reps: 3 }
    const full = recallPlan([...dueCards(3, strong), ...learnedCards(3)])
    expect([full.kind, full.challenges.every((c) => c.selfRated)]).toEqual(['recall', true])
    const short = recallPlan(dueCards(5, strong))
    expect([short.kind, short.challenges.some((c) => c.selfRated)]).toEqual(['short', false])
  })

  it('never offers a Heard phrase as something to say', () => {
    const c = review('speak', 1)
    expect(c.options.filter((id) => expression(id).heard)).toEqual([])
  })
})

describe('what a set of reviews counts for', () => {
  it('never passes, and never counts a self-rating as correct', () => {
    const p = recallPlan(dueCards(6))
    expect(scoreOf(p, answers(p))).toEqual({ correct: 6, total: 6, complete: true, passed: false })
    const rated = recallPlan(dueCards(6, { stability: 30, reps: 3 }))
    expect(scoreOf(rated, answers(rated, { picked: RATINGS.recalled }))).toEqual({ correct: 0, total: 6, complete: true, passed: false })
    expect(finishedAs(rated, 6)).toBe('recall')
  })

  it('leaves skipped reviews out of the total, and is then short if under six', () => {
    const p = recallPlan(dueCards(6))
    const lost: Plan = { ...p, challenges: p.challenges.map((c, i) => (i === 0 ? { ...c, skipped: true } : c)) }
    const rest = answers(lost)
    rest.delete(0)
    expect(scoreOf(lost, rest)).toEqual({ correct: 5, total: 5, complete: true, passed: false })
    expect(finishedAs(lost, 5)).toBe('short')
    expect(finishedAs(recallPlan(dueCards(5)), 5)).toBe('short')
    expect(finishedAs(planLesson({ map: firstLesson, now: NOW }), 8)).toBeUndefined()
  })

  it('leaves the path score alone, whatever the reviews were answered', () => {
    const p = planLesson({ map: firstLesson, cards: dueCards(2), learnable: learnCatalog, now: NOW, random })
    for (const review of [right, { ...right, correct: false }, { ...right, assisted: true }]) {
      const responses = new Map(p.challenges.map((c, i) => [i, c.kind === 'review' ? review : right]))
      expect(scoreOf(p, responses)).toEqual({ correct: 8, total: 8, complete: true, passed: true })
    }
  })
})

describe('resuming reviews', () => {
  const none = new Map<number, Response>()
  const without = (id: string) => new Set([...allowed].filter((a) => a !== id))

  it('ends at the result when the last review can’t be shown', () => {
    const p = recallPlan(dueCards(6))
    const last = stepsOf(p).length - 1
    // Its target is no other review's option, or that one would go too.
    const result = settle(p, last, none, undefined, without(p.challenges[last].target))
    expect([result.at, result.content, result.plan.challenges[last].skipped]).toEqual([last, 'hidden', true])
    const before = answers(result.plan)
    before.delete(last)
    expect(scoreOf(result.plan, before)).toMatchObject({ total: 5, complete: true })
    expect(finishedAs(result.plan, 5)).toBe('short')
    expect(settle(result.plan, last, none, undefined, allowed).content).toBe('hidden')
  })

  it('needs no lesson map for a set of reviews', () => {
    const p = recallPlan(dueCards(6))
    stepsOf(p).forEach((_, i) => expect(settle(p, i, none, undefined, allowed)).toEqual({ plan: p, at: i, content: 'ok' }))
  })

  it('still shows a lesson’s opening review without its map, but nothing of the lesson', () => {
    const p = planLesson({ map: firstLesson, cards: dueCards(1), learnable: learnCatalog, now: NOW, random })
    expect(settle(p, 0, none, undefined, allowed).content).toBe('ok')
    expect(settle(p, 1, none, undefined, allowed).content).toBe('blocked')
    expect(settle(p, stepsOf(p).length - 1, none, undefined, allowed).content).toBe('blocked')
  })
})

describe('what one answer may grade', () => {
  type Flags = Parameters<typeof gradeFrom>[2]
  const all = { listenUnlocked: true, seeUnlocked: true }
  const locked = { listenUnlocked: false, seeUnlocked: false }
  const heard = { heard: true, ...locked }

  it.each<[Parameters<typeof gradeFrom>[0]['kind'], Direction | undefined, Response['mode'], Flags, Direction | undefined]>([
    ['recall', undefined, 'silent', locked, 'speak'],
    ['review', 'speak', 'silent', locked, 'speak'],
    ['review', undefined, 'silent', locked, 'speak'],
    ['listening', undefined, 'sound', all, 'listen'],
    ['review', 'listen', 'sound', all, 'listen'],
    ['review', 'see', 'silent', all, 'see'],
    ['listening', undefined, 'silent', all, undefined],
    ['review', 'listen', 'silent', all, undefined],
    ['listening', undefined, 'sound', locked, undefined],
    ['review', 'listen', 'sound', locked, undefined],
    ['review', 'see', 'sound', locked, undefined],
    ['recognition', undefined, 'sound', all, undefined],
    ['context', undefined, 'sound', all, undefined],
    ['listening', undefined, 'sound', heard, 'listen'],
    ['review', 'listen', 'sound', heard, 'listen'],
    ['review', 'listen', 'silent', heard, undefined],
    ['recall', undefined, 'sound', heard, undefined],
    ['review', 'speak', 'sound', heard, undefined],
    ['review', 'see', 'sound', { ...heard, seeUnlocked: true }, undefined],
  ])('%s %s in %s with %o grades %s', (kind, direction, mode, flags, graded) => {
    const check = { kind, direction }
    for (const [correct, grade] of [[true, 'good'], [false, 'missed']] as const) {
      expect(gradeFrom(check, { correct, assisted: false, mode }, flags)).toEqual(graded && { direction: graded, grade })
      expect(gradeFrom(check, { correct, assisted: true, mode }, flags)).toBeUndefined()
    }
  })
})
