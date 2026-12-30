import { describe, expect, it } from 'vitest'
import { delayedEvidence, THRESHOLDS, type Answer, type Exposure } from '../../scripts/delayed-recall.ts'

// O5 and M14, on invented observations only.

const HOUR = 3_600_000
const DAY = 24 * HOUR
const T = Date.UTC(2027, 0, 5)
const WAIT = THRESHOLDS['48h']

const seen = (at: number | undefined, over: Partial<Exposure> = {}): Exposure => ({ type: 'teaching', pack: 'ko', phrase: 'hello', at, ...over })
const answer = (at: number | undefined, over: Partial<Answer> = {}): Answer => ({
  type: 'answer', pack: 'ko', phrase: 'hello', at, direction: 'speak', check: 'choice', first: true, deciding: true,
  correct: true, assisted: false, contextualGuess: false, retry: false, ...over,
})
const run = (...events: (Exposure | Answer)[]) => delayedEvidence({ events })
const recognised = (...events: (Exposure | Answer)[]) => run(...events).checkedRecognition

describe('the gap', () => {
  it('uses the two candidate thresholds', () => expect(THRESHOLDS).toEqual({ '48h': 48 * HOUR, '30d': 30 * DAY }))

  it.each<[number, string[]]>([
    [48 * HOUR - 1, []],
    [48 * HOUR, ['recognition:ko:hello:48h']],
    [48 * HOUR + 1, ['recognition:ko:hello:48h']],
    [30 * DAY - 1, ['recognition:ko:hello:48h']],
    [30 * DAY, ['recognition:ko:hello:48h', 'recognition:ko:hello:30d']],
    [30 * DAY + 1, ['recognition:ko:hello:48h', 'recognition:ko:hello:30d']],
  ])('of %i ms earns %j', (gap, awards) => {
    expect(recognised(seen(T), answer(T + gap))).toEqual(awards)
  })

  const between: [string, Exposure | Answer][] = [
    ['teaching', seen(T + HOUR)],
    ['a correction', seen(T + HOUR, { type: 'correction' })],
    ['Watch', seen(T + HOUR, { type: 'watch' })],
    ['an answer replay', seen(T + HOUR, { type: 'replay' })],
    ['another Direction', answer(T + HOUR, { direction: 'see' })],
    ['a wrong answer', answer(T + HOUR, { correct: false })],
    ['an assisted answer', answer(T + HOUR, { assisted: true })],
  ]
  it.each(between)('restarts after %s', (_, exposure) => {
    expect(recognised(seen(T), exposure, answer(T + HOUR + WAIT - 1))).toEqual([])
    expect(recognised(seen(T), exposure, answer(T + HOUR + WAIT))).toEqual(['recognition:ko:hello:48h'])
  })

  it('needs an earlier exposure', () => {
    expect(recognised(answer(T))).toEqual([])
  })

  it('gives nothing when the answer or any earlier exposure has no time', () => {
    expect(recognised(seen(T), answer(undefined))).toEqual([])
    expect(recognised(seen(undefined), answer(T + WAIT))).toEqual([])
    // A dated exposure before or after does not fill the hole.
    expect(recognised(seen(T), seen(undefined), answer(T + 40 * DAY))).toEqual([])
    expect(recognised(seen(undefined), seen(T), answer(T + 40 * DAY))).toEqual([])
    expect(recognised(seen(T), answer(undefined), answer(T + 40 * DAY))).toEqual([])
  })

  it('measures from the latest time when the clock has gone back', () => {
    expect(recognised(seen(T + 10 * DAY), seen(T), answer(T + 10 * DAY + HOUR))).toEqual([])
  })
})

describe('which answers count', () => {
  it.each<[string, Partial<Answer>]>([
    ['a later answer in the attempt', { first: false }],
    ['a practice answer that decides nothing', { deciding: false }],
    ['a wrong answer', { correct: false }],
    ['Help', { assisted: true }],
    ['a contextual guess', { contextualGuess: true }],
    ['a same-sitting retry', { retry: true }],
    ['listening with no record of hearing', { direction: 'listen' }],
    ['listening with an unheard recording', { direction: 'listen', heard: false }],
  ])('not %s', (_, over) => {
    for (const check of ['choice', 'unaided'] as const) {
      const out = run(seen(T), answer(T + 40 * DAY, { check, ...over }))
      expect([...out.checkedRecognition, ...out.unaidedRecall]).toEqual([])
    }
  })

  it('listening once the recording was heard', () => {
    expect(recognised(seen(T), answer(T + WAIT, { direction: 'listen', heard: true }))).toEqual(['recognition:ko:hello:48h'])
  })

  it('not the retry after a correction, however right it is', () => {
    expect(recognised(seen(T), answer(T + WAIT, { correct: false }), seen(T + WAIT, { type: 'correction' }), answer(T + WAIT + 1))).toEqual([])
  })
})

describe('awards', () => {
  it('are earned once however often the recall is repeated', () => {
    const out = recognised(seen(T), answer(T + 3 * DAY), answer(T + 6 * DAY), answer(T + 40 * DAY), answer(T + 80 * DAY))
    expect(out).toEqual(['recognition:ko:hello:48h', 'recognition:ko:hello:30d'])
  })

  it('survive a later lapse and a lower estimate', () => {
    const events = [seen(T), answer(T + 40 * DAY), answer(T + 90 * DAY, { correct: false }), seen(undefined)]
    const out = delayedEvidence({ events, estimates: { 'ko:hello': 0.1 } })
    expect(out.checkedRecognition).toEqual(['recognition:ko:hello:48h', 'recognition:ko:hello:30d'])
    expect(out.estimates).toEqual({ 'ko:hello': 0.1 })
  })

  it('keep the same phrase id in two packs apart', () => {
    const lab = { pack: 'lab' }
    // Another pack's exposure neither counts as this one's earlier look nor restarts its gap.
    expect(recognised(seen(T, lab), answer(T + WAIT))).toEqual([])
    expect(recognised(seen(T), seen(T + HOUR, lab), answer(T + WAIT))).toEqual(['recognition:ko:hello:48h'])
    expect(recognised(seen(T), seen(T, lab), answer(T + WAIT), answer(T + WAIT, lab))).toEqual(['recognition:ko:hello:48h', 'recognition:lab:hello:48h'])
  })
})

describe('four separate claims', () => {
  it('never counts recognition as unaided recall, or the reverse', () => {
    expect(run(seen(T), answer(T + WAIT))).toMatchObject({ checkedRecognition: ['recognition:ko:hello:48h'], unaidedRecall: [] })
    expect(run(seen(T), answer(T + WAIT, { check: 'unaided' }))).toMatchObject({ checkedRecognition: [], unaidedRecall: ['recall:ko:hello:48h'] })
  })

  it('gets no evidence from a lesson pass or a high model estimate', () => {
    const out = delayedEvidence({ events: [seen(T)], estimates: { 'ko:hello': 0.99 }, passes: ['ko:greet'] })
    expect(out).toEqual({ checkedRecognition: [], unaidedRecall: [], estimates: { 'ko:hello': 0.99 }, passes: ['ko:greet'] })
  })
})
