import { streaks, totalXp } from '../domain/progress.ts'
import type { Answer, DirectionCard, Session } from '../domain/types.ts'
import { KOREAN } from './active.ts'

/** One language pack's own Progress, as read from its database. */
export interface PackProgress {
  pack: string
  cards: DirectionCard[]
  sessions: Session[]
  answers: Answer[]
  /** The Expressions this pack may count (Korean leaves out withheld ones). Every id when absent. */
  countable?: ReadonlySet<string>
}

/** The one Stats view: every pack's Progress combined. Switching packs never filters or resets it. */
export interface SharedStats {
  /** Distinct language-qualified Expressions that have ever been Learned. */
  phrasesLearned: number
  learnedByPack: Map<string, number>
  /** Active Practice time, added up across packs and sessions. */
  practiceMs: number
  /** Days with a finished session in any pack; a mixed-language day counts once. */
  streak: { current: number; longest: number }
  xp: number
  answers: Answer[]
}

/**
 * The packs Stats read besides the active one: Korean and every offered pack. Install state plays no part, so a pack
 * that lost its files or failed a retry keeps its stored Progress counted.
 */
export function statsPacks(active: string, offered: string[]): string[] {
  return [...new Set([KOREAN, ...offered])].filter((id) => id !== active)
}

export function sharedStats(packs: PackProgress[], now: number): SharedStats {
  const ordered = [...packs].sort((a, b) => a.pack.localeCompare(b.pack))
  const learnedByPack = new Map<string, number>()
  for (const p of ordered) {
    // `learnedAt` is set once, the first time the deciding Direction is Learned, and never cleared by a lapse.
    const ids = new Set(p.cards.filter((c) => c.learnedAt && (!p.countable || p.countable.has(c.expressionId))).map((c) => c.expressionId))
    learnedByPack.set(p.pack, ids.size)
  }
  const sessions = ordered.flatMap((p) => p.sessions)
  return {
    phrasesLearned: [...learnedByPack.values()].reduce((sum, n) => sum + n, 0),
    learnedByPack,
    practiceMs: sessions.reduce((sum, s) => sum + s.practiceMs, 0),
    streak: streaks(sessions, now),
    xp: ordered.reduce((sum, p) => sum + totalXp(p.answers, p.cards, p.sessions), 0),
    answers: ordered.flatMap((p) => p.answers).sort((a, b) => a.at - b.at),
  }
}
