import { describe, expect, it } from 'vitest'
import { gradeCard, newDirectionCard } from '../domain/scheduler.ts'
import type { DirectionCard, Session } from '../domain/types.ts'
import { sharedStats, statsPacks, type PackProgress } from './stats.ts'

// Ticket 11: one Stats view across language packs. Each pack keeps its own Progress (its own database), so an
// Expression id may exist in two packs; Stats counts each language's Expression once, on its first Learned.

const DAY = 86_400_000
const noon = new Date(2026, 11, 21, 12).getTime()

function learned(id: string, at: number, direction: DirectionCard['direction'] = 'speak'): DirectionCard {
  return { ...newDirectionCard(id, direction, at), stability: 30, learnedAt: at }
}

function session(endedAt: number | undefined, practiceMs: number): Session {
  return { id: crypto.randomUUID(), type: 'review', startedAt: (endedAt ?? noon) - practiceMs, endedAt, practiceMs, lastInputAt: endedAt ?? noon }
}

const pack = (id: string, p: Partial<PackProgress>): PackProgress => ({ pack: id, cards: [], sessions: [], answers: [], ...p })

describe('shared Stats across packs', () => {
  it('counts the same local id once per language, never merged across packs', () => {
    const stats = sharedStats(
      [pack('ko', { cards: [learned('hello', noon), learned('thank-you', noon)] }), pack('lab', { cards: [learned('hello', noon)] })],
      noon,
    )
    expect(stats.phrasesLearned).toBe(3)
    expect(stats.learnedByPack).toEqual(new Map([['ko', 2], ['lab', 1]]))
  })

  it('counts an Expression once on its first Learned: a lapse, relearning or repeated review adds nothing', () => {
    // Learned through real grading, one good answer whenever it is due.
    let card = newDirectionCard('hello', 'speak', noon - 200 * DAY)
    let at = noon - 200 * DAY
    while (!card.learnedAt) {
      at = Math.max(at + 60_000, card.due)
      card = gradeCard(card, 'good', at)
    }
    const first = card.learnedAt
    // A lapse drops it below Learned; relearning and more reviews follow. learnedAt stays the first time.
    card = gradeCard(card, 'missed', card.due)
    expect(card.stability).toBeLessThan(7)
    for (let i = 0; i < 6; i++) card = gradeCard(card, 'good', Math.max(card.due, at + (i + 1) * DAY))
    expect(card.learnedAt).toBe(first)
    // Its Listen and See cards never count as a second phrase.
    const cards = [card, { ...learned('hello', noon), direction: 'listen' as const, key: 'hello:listen' }]
    expect(sharedStats([pack('ko', { cards })], noon).phrasesLearned).toBe(1)
  })

  it('does not count an Expression that was never Learned', () => {
    const fresh = newDirectionCard('hello', 'speak', noon)
    expect(sharedStats([pack('ko', { cards: [fresh] }), pack('lab', { cards: [fresh] })], noon).phrasesLearned).toBe(0)
  })

  it('leaves out what a pack does not count (withheld Korean)', () => {
    const stats = sharedStats([pack('ko', { cards: [learned('hello', noon), learned('allergy', noon)], countable: new Set(['hello']) })], noon)
    expect(stats.phrasesLearned).toBe(1)
  })

  it('counts a mixed-language day once toward one streak', () => {
    const today = sharedStats(
      [pack('ko', { sessions: [session(noon - 2 * 3600_000, 60_000)] }), pack('lab', { sessions: [session(noon, 60_000)] })],
      noon,
    )
    expect(today.streak).toEqual({ current: 1, longest: 1 })
    // Korean yesterday and the second pack today join into one streak.
    const joined = sharedStats([pack('ko', { sessions: [session(noon - DAY, 60_000)] }), pack('lab', { sessions: [session(noon, 60_000)] })], noon)
    expect(joined.streak).toEqual({ current: 2, longest: 2 })
  })

  it('adds active practice time across packs and sessions; only finished sessions make a streak day', () => {
    const stats = sharedStats(
      [
        pack('ko', { sessions: [session(noon, 3 * 60_000), session(undefined, 30_000)] }),
        pack('lab', { sessions: [session(noon, 4 * 60_000)] }),
      ],
      noon,
    )
    expect(stats.practiceMs).toBe(7 * 60_000 + 30_000)
    expect(stats.streak.current).toBe(1)
  })

  it('sums XP and answers across packs', () => {
    const answer = { at: noon, sessionId: 's', expressionId: 'hello', kind: 'speak' as const, correct: true }
    const stats = sharedStats(
      [
        pack('ko', { answers: [answer], cards: [learned('hello', noon)], sessions: [session(noon, 1000)] }),
        pack('lab', { answers: [answer, answer], sessions: [session(noon, 1000)] }),
      ],
      noon,
    )
    // 3 answers × 1 + 1 Learned × 2 + 2 finished sessions × 5.
    expect(stats.xp).toBe(3 + 2 + 10)
    expect(stats.answers).toHaveLength(3)
  })

  it('reads Korean and every offered pack besides the active one, never depending on install state', () => {
    // A pack that failed a retry, lost its cached files or lost its install record is still read: its stored Progress
    // keeps counting. Production offers no pack, so a Korean learner reads no other database.
    expect(statsPacks('ko', [])).toEqual([])
    expect(statsPacks('ko', ['lab'])).toEqual(['lab'])
    expect(statsPacks('lab', ['lab'])).toEqual(['ko'])
    expect(statsPacks('lab', ['lab', 'fr'])).toEqual(['ko', 'fr'])
    expect(statsPacks('ko', ['ko', 'lab'])).toEqual(['lab'])
  })

  it('switching packs never filters the totals: the order of packs does not matter', () => {
    const ko = pack('ko', { cards: [learned('hello', noon)], sessions: [session(noon, 1000)] })
    const lab = pack('lab', { cards: [learned('hello', noon)], sessions: [session(noon - DAY, 2000)] })
    expect(sharedStats([lab, ko], noon)).toEqual(sharedStats([ko, lab], noon))
  })
})
